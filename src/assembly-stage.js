import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder.js";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { applyMaps } from "./render-materials.js";

export function addAssemblyLighting(world, root, meshes) {
  const { scene } = world;
  const key = new DirectionalLight("Workshop key", new Vector3(-.57, -.83, -.69).normalize(), scene);
  key.diffuse.set(1, .88, .76);
  key.intensity = 1.43;
  const rim = new DirectionalLight("Workshop rim", new Vector3(.73, -.47, .54).normalize(), scene);
  rim.diffuse.set(.66, .82, 1);
  rim.intensity = .64;
  for (const light of [key, rim]) light.includedOnlyMeshes = meshes;
  for (const light of world.factoryLights) light.includedOnlyMeshes.push(...meshes);
  for (const material of new Set(meshes.map(mesh => mesh.material).filter(Boolean))) {
    if ("maxSimultaneousLights" in material) material.maxSimultaneousLights = 6;
    if (/Matte board facings/i.test(material.name)) applyMaps(material,"concrete",{maps:"n",repeat:2,normal:.28});
    if (/EPS cut core/i.test(material.name)) applyMaps(material,"eps",{maps:"n",repeat:2,normal:.43});
  }

  const texture = new DynamicTexture("Assembly floor contact", { width: 64, height: 64 }, scene, true);
  const ctx = texture.getContext();
  const gradient = ctx.createRadialGradient(32,32,2,32,32,31);
  gradient.addColorStop(0,"rgba(12,19,22,.84)");
  gradient.addColorStop(.52,"rgba(17,22,24,.39)");
  gradient.addColorStop(1,"rgba(17,22,24,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0,0,64,64);
  texture.hasAlpha = true;
  texture.update();
  const material = new StandardMaterial("Assembly contact shadows", scene);
  material.diffuseTexture = texture;
  material.useAlphaFromDiffuseTexture = true;
  material.disableLighting = true;
  material.emissiveColor.set(.15,.17,.18);
  material.backFaceCulling = false;
  const shadows = Array.from({ length: 5 }, (_, index) => {
    const base = index === 4;
    const patch = CreatePlane("Assembly contact shadow", { width:base ? 3.86 : .45, height:base ? .76 : .55 }, scene);
    patch.rotation.x = Math.PI / 2;
    patch.material = material;
    patch.parent = root;
    patch.isPickable = false;
    return patch;
  });
  shadows[4].position.set(.29,.004,.016);
  return (index, location) => {
    const lift = Math.max(0, location.y - .068);
    const patch = shadows[index];
    patch.position.set(location.x, .007, location.z - .048);
    patch.visibility = Math.max(.18, .72 - 5 * lift);
    patch.scaling.setAll(1 + lift * 2.4);
  };
}
