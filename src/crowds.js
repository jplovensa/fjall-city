import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader.js";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { assetRoot } from "./render-materials.js";
import { crowdSites, placeCrowdActor } from "./crowd-sites.js";

const wardrobe = {
  maya: { height: 1.67, stride: 1.24, clothing: /full-length top/i,
    colours: [[.22, .075, .15], [.075, .21, .19], [.34, .16, .10]] },
  sam: { height: 1.79, stride: 1.36, clothing: /original top/i,
    colours: [[.15, .22, .18], [.12, .19, .33], [.32, .24, .16]] },
  harper: { height: 1.74, stride: 1.30, clothing: /business fabric/i,
    colours: [[1, 1, 1], [.74, .86, 1], [1, .86, .70]] },
  worker: { height: 1.78, stride: 1.36, clothing: /high visibility workwear/i,
    colours: [[.66, .78, .18], [.86, .43, .095], [.48, .74, .30]] },
  hiker: { height: 1.76 },
};
const skin = [[1, 1, 1], [.76, .66, .58], [.53, .42, .35]];
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

function makeContactMaterial(scene) {
  const texture = new DynamicTexture("Crowd contact shadows", 64, scene, true);
  const ctx = texture.getContext();
  const gradient = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  gradient.addColorStop(0, "rgba(14,19,20,.46)");
  gradient.addColorStop(.46, "rgba(14,19,20,.23)");
  gradient.addColorStop(1, "rgba(14,19,20,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  texture.hasAlpha = true;
  texture.update();
  const material = new StandardMaterial("Crowd contact shadows", scene);
  material.diffuseTexture = texture;
  material.useAlphaFromDiffuseTexture = true;
  material.disableLighting = true;
  material.backFaceCulling = false;
  return material;
}

function trackList(groups) {
  const idle = groups.find(({ name }) => /idle$/i.test(name));
  const walk = groups.find(({ name }) => /walk$/i.test(name));
  const byTarget = new Map();
  for (const { target, animation } of walk?.targetedAnimations ?? []) {
    if (!byTarget.has(target)) byTarget.set(target, new Map());
    byTarget.get(target).set(animation.targetProperty, animation);
  }
  const sample = animation => {
    const keys = animation.getKeys();
    const first = keys[0].frame;
    const last = keys.at(-1).frame;
    return (phase) => animation.evaluate(mix(first, last, phase));
  };
  return (idle?.targetedAnimations ?? []).map(({ target, animation }) => {
    const key = animation.targetProperty;
    const moving = byTarget.get(target)?.get(key);
    return { target, key, rest: sample(animation), step: moving ? sample(moving) : null };
  });
}

function setPose(actor, seconds, distance, pace) {
  const idle = (seconds * actor.idleSpeed / 6 + actor.phase) % 1;
  const gait = actor.stride ? (distance / actor.stride) % 1 : 0;
  for (const { target, key, rest, step } of actor.tracks) {
    const base = rest(idle);
    const value = step && pace > 0
      ? (key === "rotationQuaternion" ? Quaternion.Slerp(base, step(gait), pace) : Vector3.Lerp(base, step(gait), pace))
      : base;
    target[key].copyFrom(value);
  }
}

function moveActor(actor, seconds, walking) {
  const { root, contact, point, to, yaw, length, heights, offset, phase } = actor;
  let travel = 0, pace = 0, angle = yaw;
  if (length) {
    const speed = 1.02 + phase * .16;
    const duration = length / speed;
    const pause = 2.3 + 1.4 * phase;
    const half = duration + pause;
    const time = (seconds + half * 2 * phase) % (half * 2);
    const reverse = time >= half;
    const leg = time % half;
    const fraction = Math.min(1, leg / duration);
    const progress = reverse ? 1 - fraction : fraction;
    const floorIndex = progress * (heights.length - 1);
    const floor = mix(heights[Math.floor(floorIndex)], heights[Math.ceil(floorIndex)], floorIndex % 1);
    const x = mix(point[0], to[0], progress), z = mix(point[2], to[2], progress);
    root.position.set(x, floor + offset, z);
    contact?.position.set(x, floor + .016, z);
    angle += (reverse ? Math.PI : 0) + Math.PI * smooth((leg - duration - .5) / 1.05);
    travel = fraction * length;
    pace = smooth(leg / .32) * smooth((duration - leg) / .35);
  }
  root.rotation.y = angle;
  setPose(actor, seconds, travel, walking ? pace : 0);
}

export function buildCrowds(world, city, loadZone) {
  const { scene, camera, lowDetail, shadows, factoryLights } = world;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const models = new Map(), finishes = new Map();
  const contactMaterial = lowDetail ? makeContactMaterial(scene) : null;
  const sites = crowdSites.map(site => ({ ...site, pending: false }));
  const population = [];
  let visible = [];
  let elapsed = 0, selectionTime = 1;

  function modelFor(name) {
    if (!models.has(name)) {
      const file = name === "hiker" ? "hall-guest.glb" : `crowd-${name}.glb`;
      const promise = LoadAssetContainerAsync(assetRoot + file, scene, {
        pluginOptions: { gltf: { animationStartMode: 0 } },
      }).catch(error => {
        models.delete(name);
        throw error;
      });
      models.set(name, promise);
    }
    return models.get(name);
  }

  function appearance(material, actor, outfit) {
    if (!material?.albedoColor) return material;
    const skinMaterial = /anatomical body\.body/i.test(material.name);
    const tailoredTrousers = actor.model === "maya" && /tailored trousers/i.test(material.name);
    if (!skinMaterial && !tailoredTrousers && !outfit.clothing?.test(material.name)) return material;
    const key = material.uniqueId + ":" + actor.look;
    if (!finishes.has(key)) {
      const variant = material.clone(material.name + " · " + actor.look);
      if (tailoredTrousers) {
        variant.roughness = .84;
        variant.metallic = 0;
        variant.sheen.isEnabled = false;
      } else {
        const colour = Color3.FromArray(skinMaterial ? skin[actor.look] : outfit.colours[actor.look]);
        if (!skinMaterial && actor.model !== "harper") variant.albedoColor.copyFrom(colour);
        else variant.albedoColor.multiplyInPlace(colour);
      }
      finishes.set(key, variant);
    }
    return finishes.get(key);
  }

  function instantiate(actor) {
    const { model, container, id, point, heights, phase } = actor;
    const outfit = wardrobe[model];
    const root = new TransformNode(id, scene);
    const copy = container.instantiateModelsToScene(name => id + " · " + name, false, { doNotInstantiate: true });
    for (const node of copy.rootNodes) node.parent = root;
    for (const mesh of root.getChildMeshes()) {
      mesh.isPickable = false;
      mesh.receiveShadows = true;
      if (!mesh.getTotalVertices()) continue;
      mesh.material = appearance(mesh.material, actor, outfit);
      if (actor.factory) for (const light of factoryLights) light.includedOnlyMeshes.push(mesh);
      if (!lowDetail && !mesh.material?.needAlphaBlending()) shadows.addShadowCaster(mesh);
    }
    const { min, max } = root.getHierarchyBoundingVectors();
    const scale = (outfit.height + (phase - .5) * .085) / (max.y - min.y);
    root.scaling.setAll(scale);
    const offset = -min.y * scale;
    root.position.set(point[0], heights[0] + offset, point[2]);
    const contact = contactMaterial ? CreatePlane(id + " shadow", { width: .68, height: .59 }, scene) : null;
    if (contact) {
      contact.material = contactMaterial;
      contact.position.set(point[0], heights[0] + .016, point[2]);
      contact.rotation.x = Math.PI / 2;
      contact.isPickable = false;
    }
    Object.assign(actor, {
      root, contact, offset, tracks: trackList(copy.animationGroups),
      stride: (outfit.stride ?? 0) * scale, clock: 0, idleSpeed: .86 + phase * .23,
    });
    moveActor(actor, 0, false);
  }

  async function loadSite(site) {
    site.pending = true;
    try {
      const zone = site.zone ? await loadZone(site.zone) : null;
      const cast = await Promise.all(site.cast.map(async (actor, i) => {
        const placement = placeCrowdActor(actor, site, city, zone);
        if (!placement) return null;
        const container = await modelFor(actor.model);
        const [x, , z] = actor.point;
        return {
          ...actor, ...placement, container, id: `Crowd · ${site.name} · ${i + 1}`,
          phase: (i * .38197 + Math.abs(x + z) * .011) % 1,
          centre: new Vector3(x, placement.heights[0], z),
          yaw: actor.to ? Math.atan2(actor.to[0] - x, actor.to[2] - z) : actor.yaw,
          factory: site.name === "EPS factory visitor route",
        };
      }));
      population.push(...cast.filter(Boolean));
      selectionTime = 1;
    } catch (error) {
      site.pending = false;
      site.retryAt = elapsed + 8;
      console.warn("Could not load crowd at " + site.name, error);
    }
  }

  const viewDistance = lowDetail ? 58 : 82;
  return function updateCrowds(dt) {
    elapsed += dt;
    selectionTime += dt;
    if (selectionTime >= .28) {
      selectionTime = 0;
      const { x, y, z } = camera.position;
      for (const site of sites) {
        if (site.pending || elapsed < (site.retryAt ?? 0)) continue;
        if (site.cast.some(({ point: [a, b, c] }) => Math.hypot(a - x, b - y, c - z) < viewDistance + 22)) {
          void loadSite(site);
        }
      }
      const closest = population.map(actor => ({ actor, range: Vector3.DistanceSquared(camera.position, actor.centre) }))
        .filter(({ range }) => range < viewDistance ** 2)
        .sort((a, b) => a.range - b.range)
        .slice(0, lowDetail ? 14 : 25);
      const enabled = new Set(closest.map(({ actor }) => actor));
      for (const { actor } of visible) {
        if (enabled.has(actor)) continue;
        actor.root.setEnabled(false);
        actor.contact?.setEnabled(false);
      }
      visible = closest;
      for (const { actor } of visible) {
        if (!actor.root) instantiate(actor);
        actor.root.setEnabled(true);
        actor.contact?.setEnabled(true);
      }
    }
    if (reducedMotion.matches) return;
    for (const [i, { actor, range }] of visible.entries()) {
      const close = range < (lowDetail ? 25 : 40) ** 2 && i < (lowDetail ? 6 : 12);
      if (close) {
        actor.clock += dt;
        moveActor(actor, actor.clock, true);
        actor.moving = true;
      } else if (actor.moving) {
        // Keep the last position while the crowd is distant.
        setPose(actor, actor.clock, 0, 0);
        actor.moving = false;
      }
    }
  };
}
