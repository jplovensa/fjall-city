import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader.js";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { assetRoot } from "./render-materials.js";
import { crowdSites, placeCrowdActor } from "./crowd-sites.js";
import { createCrowdMotion, createRoadsideMotion } from "./crowd-motion.js";

const wardrobe = {
  maya: { height: 1.67, clothing: /full-length top/i,
    colours: [[.22, .075, .15], [.075, .21, .19], [.34, .16, .10]] },
  sam: { height: 1.79, clothing: /original top/i,
    colours: [[.15, .22, .18], [.12, .19, .33], [.32, .24, .16]] },
  harper: { height: 1.74, clothing: /business fabric/i,
    colours: [[1, 1, 1], [.74, .86, 1], [1, .86, .70]] },
  jordan: { height: 1.81, clothing: /business fabric|original.*(?:suit|top)/i,
    colours: [[.85, 1, .95], [.93, .84, .70], [.70, .84, .98]] },
  worker: { height: 1.78, clothing: /high visibility workwear/i,
    colours: [[.66, .78, .18], [.86, .43, .095], [.48, .74, .30]] },
  hiker: { height: 1.76 },
};
const skin = [[1, 1, 1], [.76, .66, .58], [.53, .42, .35]];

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

export function buildCrowds(world, city, loadZone) {
  const { scene, camera, lowDetail, shadows } = world;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const localForward = Vector3.Forward(scene.useRightHandedSystem);
  const cameraAt = new Vector3();
  const models = new Map(), finishes = new Map();
  let roadsideLease=0, roadsideActor;
  const contactMaterial = lowDetail ? makeContactMaterial(scene) : null;
  const sites = crowdSites.map(site => ({ ...site, pending: false }));
  const population = [];
  let visible = [];
  let elapsed = 0, selectionTime = 1, nextGreeting = 0;

  function modelFor(name) {
    if (!models.has(name)) {
      const load = file => LoadAssetContainerAsync(assetRoot + file, scene, {
        pluginOptions: { gltf: { animationStartMode: 0 } },
      });
      const file = name === "hiker" ? "hall-guest.glb" : `crowd-${name}.glb`;
      const requested = lowDetail && !import.meta.env.DEV && name !== "hiker"
        ? load(`crowd-${name}-mobile.glb`).catch(() => load(file)) : load(file);
      const promise = requested.catch(error => {
        models.delete(name);
        throw error;
      });
      models.set(name,promise);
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
        if (!skinMaterial && !["harper","jordan"].includes(actor.model)) variant.albedoColor.copyFrom(colour);
        else variant.albedoColor.multiplyInPlace(colour);
      }
      finishes.set(key, variant);
    }
    return finishes.get(key);
  }

  function instantiate(actor, roadside = false) {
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
      if (actor.factory) for (const light of world.factoryLights) light.includedOnlyMeshes.push(mesh);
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
    Object.assign(actor, { root, copy, contact, offset, clock: 0, nextGreeting: 0 });
    if (roadside) {
      actor.pose=createRoadsideMotion(actor,copy.animationGroups);
      root.setEnabled(false);
      contact?.setEnabled(false);
    } else {
      actor.motion = createCrowdMotion(actor, copy.animationGroups);
      actor.motion.pose(0, false);
    }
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
      site.actors=cast.filter(Boolean);
      population.push(...site.actors);
      selectionTime = 1;
    } catch (error) {
      site.pending = false;
      site.retryAt = elapsed + 8;
      console.warn("Could not load crowd at " + site.name, error);
    }
  }

  function releaseSite(site){
    const actors=new Set(site.actors);
    for(let i=population.length-1;i>=0;i--)if(actors.has(population[i]))population.splice(i,1);
    visible=visible.filter(({actor})=>!actors.has(actor));
    const possibleModels=new Set(site.actors.map(actor=>actor.model));
    for(const actor of site.actors){
      if(!actor.root)continue;
      const meshes=new Set(actor.root.getChildMeshes());
      for(const mesh of meshes)shadows?.removeShadowCaster(mesh);
      for(const light of world.factoryLights)light.includedOnlyMeshes=light.includedOnlyMeshes.filter(mesh=>!meshes.has(mesh));
      actor.copy.dispose();
      actor.root.dispose();
      actor.contact?.dispose();
    }
    site.actors=undefined;
    site.pending=false;
    for(const model of possibleModels) disposeUnusedModel(model);
  }

  function disposeUnusedModel(model) {
    if (model==="sam" && roadsideLease) return;
    if (sites.some(site=>site.pending && site.cast.some(actor=>actor.model===model))) return;
    const pending=models.get(model);
    models.delete(model);
    pending?.then(container=>{
      const prefixes=new Set(container.materials.map(mat=>String(mat.uniqueId)));
      for(const [key,material] of finishes){
        if(prefixes.has(key.split(":")[0])){material.dispose(false,false);finishes.delete(key);}
      }
      container.dispose();
    }).catch(()=>{});
  }

  world.createRoadsideDriver=async(stop)=>{
    roadsideLease++;
    try {
      const container=await modelFor("sam");
      const actor={model:"sam",container,id:"Traffic driver on foot",phase:.48,look:2,
        point:[stop.x,stop.y,stop.z],heights:[stop.y],yaw:stop.yaw};
      instantiate(actor,true);
      roadsideActor=actor;
      return {
        pose(state){
          actor.pose(state);
          actor.contact?.setEnabled(state.visible);
          actor.contact?.position.set(state.x,state.y+.016,state.z);
        },
        dispose(){
          if (roadsideActor===actor) roadsideActor=undefined;
          for(const mesh of actor.root.getChildMeshes()) shadows?.removeShadowCaster(mesh);
          actor.copy.dispose();
          actor.root.dispose();
          actor.contact?.dispose();
          roadsideLease--;
          disposeUnusedModel("sam");
        },
      };
    } catch(error) {
      roadsideLease--;
      disposeUnusedModel("sam");
      throw error;
    }
  };

  world.streetPeople=visit=>{
    for (const {actor} of visible) {
      if (actor.root.isEnabled()) visit(actor.root.position,actor.offset);
    }
    if (roadsideActor?.root.isEnabled()) visit(roadsideActor.root.position,roadsideActor.offset);
  };

  world.crowdContact = () => {
    camera.getDirectionToRef(localForward,cameraAt);
    let best, bestScore = Infinity;
    for (const { actor } of visible) {
      if (!actor.host || !actor.root.isEnabled()) continue;
      const dx=actor.root.position.x-camera.position.x, dz=actor.root.position.z-camera.position.z;
      const distance=Math.hypot(dx,dz);
      if (distance > 3.25 || distance < .38 || Math.abs(camera.position.y-actor.root.position.y-1.66) > .64) continue;
      const look=(dx*cameraAt.x+dz*cameraAt.z)/distance;
      if (look < .74) continue;
      const score=distance + (1-look)*4;
      if (score < bestScore) { best=actor.host; bestScore=score; }
    }
    return best;
  };

  world.crowdWave = ({ x, y, z, yaw }) => {
    if (reducedMotion.matches || elapsed < nextGreeting) return false;
    for (const { actor } of visible) {
      if (!actor.motion.canGreet || actor.wasTalking || actor.greeting || elapsed < actor.nextGreeting) continue;
      const dx = actor.root.position.x - x, dz = actor.root.position.z - z;
      const distance = Math.hypot(dx, dz);
      if (distance < 3 || distance > 17 || Math.abs(actor.root.position.y - y) > 1.8
          || (Math.sin(yaw) * dx + Math.cos(yaw) * dz) < distance * .35) continue;
      const angle = Math.atan2(-dx, -dz) - actor.root.rotation.y;
      const look = Math.atan2(Math.sin(angle), Math.cos(angle));
      if (Math.abs(look) > 1.65) continue;
      actor.greeting = { start: actor.clock + .2, look };
      actor.attention = look;
      actor.nextGreeting = elapsed + 16;
      nextGreeting = elapsed + 3;
      return true;
    }
    return false;
  };

  const viewDistance = lowDetail ? 58 : 82;
  return function updateCrowds(dt, onFoot) {
    elapsed += dt;
    selectionTime += dt;
    if (selectionTime >= .28) {
      selectionTime = 0;
      const { x, y, z } = camera.position;
      for(const site of sites){
        const near=site.cast.some(({point:[a,b,c]})=>Math.hypot(a-x,b-y,c-z)<viewDistance+22);
        if(near){
          site.lastNear=elapsed;
          if(!site.pending&&elapsed>=(site.retryAt??0))void loadSite(site);
        }else if(site.actors&&elapsed-site.lastNear>(lowDetail?10:24))releaseSite(site);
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
      let spawnBudget=lowDetail?1:2;
      visible=closest.filter(({actor})=>{
        if(!actor.root){
          if(spawnBudget<=0)return false;
          spawnBudget--;
          instantiate(actor);
        }
        actor.root.setEnabled(true);
        actor.contact?.setEnabled(true);
        return true;
      });
    }
    if (reducedMotion.matches) return;
    for (const [i, { actor, range }] of visible.entries()) {
      const close = range < (lowDetail ? 25 : 40) ** 2 && i < (lowDetail ? 6 : 12);
      if (!close) continue;
      const next=actor.motion.location(actor.clock+dt);
      if (!next || !world.streetVehicleObstruction?.(next,actor.root.position,actor.offset)) actor.clock+=dt;
      if (actor.host) {
        const dx=camera.position.x-actor.root.position.x, dz=camera.position.z-actor.root.position.z;
        const angle=Math.atan2(dx,dz)-actor.yaw;
        const active=world.talkingTo===actor.host.id;
        const target=active ? Math.atan2(Math.sin(angle),Math.cos(angle)) : 0;
        actor.talkTurn=(actor.talkTurn??0)+(target-(actor.talkTurn??0))*(1-Math.exp(-dt*5));
        if (active && !actor.wasTalking && actor.motion.canGreet) {
          actor.greeting={start:actor.clock+.12,look:0};
        }
        actor.wasTalking=active;
      }
      if (actor.greeting && actor.clock - actor.greeting.start > 1.86) actor.greeting = null;
      if (onFoot && !actor.wasTalking && !actor.greeting && actor.motion.canGreet && elapsed >= nextGreeting && elapsed >= actor.nextGreeting) {
        const { x, y, z } = actor.root.position;
        const dx = camera.position.x - x, dz = camera.position.z - z, distance = Math.hypot(dx, dz);
        camera.getDirectionToRef(localForward, cameraAt);
        const visibleToPlayer = dx * cameraAt.x + dz * cameraAt.z < -.48 * distance;
        const height = camera.position.y - y;
        const angle = Math.atan2(dx, dz) - actor.root.rotation.y;
        const look = Math.atan2(Math.sin(angle), Math.cos(angle));
        if (distance > 2.1 && distance < 8 && height > .5 && height < 2.6 && visibleToPlayer && Math.abs(look) < 1.04) {
          actor.greeting = { start: actor.clock + .14 + actor.phase * .48, look };
          actor.nextGreeting = elapsed + 23 + 12 * actor.phase;
          nextGreeting = elapsed + 5.6;
        }
      }
      const { x, y, z } = actor.root.position;
      const dx = camera.position.x - x, dz = camera.position.z - z;
      const key = Math.atan2(dx,dz) - actor.root.rotation.y;
      const angle = Math.atan2(Math.sin(key),Math.cos(key));
      const canSee = onFoot && Math.abs(camera.position.y-y-1.65) < .95
        && dx*dx+dz*dz < 70 && Math.abs(angle) < 1.25;
      const attention = actor.greeting ? actor.greeting.look : canSee && !actor.wasTalking ? angle : 0;
      actor.attention = (actor.attention ?? 0) + (attention-(actor.attention ?? 0)) * (1-Math.exp(-4*dt));
      actor.motion.pose(actor.clock, true, actor.greeting);
    }
  };
}
