import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { ownSceneAssets, stageModels } from "./scene-assets.js";
import { addAssemblyLighting } from "./assembly-stage.js";
import { factory, gx100AssemblyDuration } from "./factory-site.js";
import { assetRoot } from "./render-materials.js";

export async function loadLiveAssembly(world) {
  const { scene } = world;
  const [exhibit] = await stageModels(scene, [assetRoot + "gx100-assembly.glb?v=grip-contact"]);
  const scope = ownSceneAssets(world, () => {
    exhibit.addAllToScene();
    const root = new TransformNode("GX-100 roller assembly", scene);
    root.position.set(factory.x + 5.65, factory.y + .034, factory.z + 9.15);
    for (const node of exhibit.rootNodes) node.parent = root;

    const timelines = exhibit.animationGroups;
    const feet = ["Foreman rig", "Panel installer rig"].flatMap(name => {
      const rig = exhibit.transformNodes.find(node => node.name === name);
      return ["foot_l", "foot_r"].map(foot => rig?.getDescendants().find(node => node.name === foot));
    });
    if (!timelines.length || feet.some(foot => !foot)) {
      throw new Error("The GX-100 animation couldn’t load.");
    }
    const meshes = exhibit.meshes.filter(mesh => mesh.getTotalVertices());
    for (const mesh of meshes) {
      mesh.receiveShadows = true;
      mesh.isPickable = false;
      if (!world.lowDetail && !mesh.material?.needAlphaBlending()) world.shadows?.addShadowCaster(mesh);
    }
    const placeContactShadows = addAssemblyLighting(world, root, meshes);
    const location = new Vector3();
    for (const track of timelines) track.start(false).pause();

    function draw(time) {
      const seconds = Math.min(gx100AssemblyDuration, Math.max(0, time));
      for (const track of timelines) {
        const fps = track.targetedAnimations[0].animation.framePerSecond;
        track.goToFrame(Math.min(track.to, seconds * fps));
      }
      for (const [index, foot] of feet.entries()) {
        location.copyFrom(foot.computeWorldMatrix(true).getTranslation()).subtractInPlace(root.position);
        placeContactShadows(index, location);
      }
    }

    root.setEnabled(false);
    return { root, draw };
  }, [exhibit]);
  return { ...scope.value, dispose: scope.dispose };
}
