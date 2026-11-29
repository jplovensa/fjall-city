import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { assetRoot } from "./render-materials.js";

// Positions are on the original courtyard slab. The centre aisle and the
// arrivals from both ends stay clear of the actors.
const guests = [
  { point: [-18.8,6.41,1.0], yaw: 1.0, height: 1.73, tint: [.53,.70,.66] },
  { point: [-17.3,6.41,.66], yaw: -1.2, height: 1.77, model: "guest" },
  { point: [-10.3,6.41,4.68], yaw: .9, height: 1.67, tint: [.62,.51,.41] },
  { point: [-8.95,6.41,4.48], yaw: -1.9, height: 1.78, model: "guest" },
  { point: [6.2,6.41,-3.5], yaw: .25, height: 1.72, tint: [.54,.64,.78] },
  { point: [9.3,6.41,-4.4], yaw: -1.1, height: 1.74, model: "guest" },
];

export function buildHallVisitors(world) {
  const { scene, camera, shadows, lowDetail } = world;
  const actors = [];
  const courtyard = new Vector3(-3, 8, 0);
  let started = false;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  async function load(model) {
    const container = await LoadAssetContainerAsync(assetRoot + "hall-" + model + ".glb", scene);
    for (const [i, guest] of guests.entries()) {
      if ((guest.model ?? "visitor") !== model) continue;
      const id = "Courtyard visitor " + (i + 1);
      const root = new TransformNode(id, scene);
      const copy = container.instantiateModelsToScene((name) => id + " · " + name, Boolean(guest.tint));
      const idle = copy.animationGroups.find((clip) => /idle|look_around/i.test(clip.name));
      for (const node of copy.rootNodes) node.parent = root;
      for (const mesh of root.getChildMeshes()) {
        mesh.isPickable = false;
        mesh.receiveShadows = true;
        if (guest.tint && /satin full-length/i.test(mesh.material?.name ?? "")) {
          mesh.material.albedoColor.multiplyInPlace(Color3.FromArray(guest.tint));
        }
        if (!lowDetail && mesh.getTotalVertices() && !mesh.material?.needAlphaBlending()) {
          shadows.addShadowCaster(mesh);
        }
      }
      if (idle) {
        idle.start(true, .86 + i * .044);
        idle.goToFrame(idle.from + (idle.to - idle.from) * i / guests.length);
        idle.pause();
      }
      const { min, max } = root.getHierarchyBoundingVectors();
      const scale = guest.height / (max.y - min.y);
      root.scaling.setAll(scale);
      root.position.set(...guest.point);
      root.position.y -= min.y * scale;
      root.rotation.y = guest.yaw;
      root.setEnabled(false);
      actors.push({ root, idle, active: false, animated: false });
    }
  }

  return function updateHallVisitors() {
    const distance = Vector3.DistanceSquared(camera.position, courtyard);
    if (!started && distance < 110 ** 2) {
      started = true;
      for (const model of ["visitor", "guest"]) {
        load(model).catch((error) => console.warn("Courtyard visitors could not be loaded", error));
      }
    }
    const visible = distance < 87 ** 2;
    const animate = distance < 47 ** 2 && !reducedMotion.matches;
    for (const actor of actors) {
      if (actor.active !== visible) {
        actor.active = visible;
        actor.root.setEnabled(visible);
      }
      if (actor.animated !== animate) {
        actor.animated = animate;
        if (animate) actor.idle?.restart();
        else actor.idle?.pause();
      }
    }
  };
}
