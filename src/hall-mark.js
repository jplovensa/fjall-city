import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { assetRoot } from "./render-materials.js";

export function buildHallMark(scene) {
  const mark = new Texture(assetRoot + "fjall-city-hall-mark.webp", scene);
  mark.hasAlpha = true;
  mark.uScale = -1;
  mark.uOffset = 1;
  const finish = new StandardMaterial("Fjäll City suspended mark", scene);
  finish.diffuseTexture = mark;
  finish.useAlphaFromDiffuseTexture = true;
  finish.disableLighting = true;
  finish.emissiveColor.set(.85,.91,.88);
  for (const direction of [-1,1]) {
    const sign = CreatePlane("Fjäll City centre hall logo", { width:4.49,height:1.025 }, scene);
    sign.position.set(-4.15 + direction*.085,9.59,0);
    sign.rotation.y = direction * -Math.PI/2;
    sign.material = finish;
    sign.isPickable = false;
  }
}
