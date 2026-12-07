import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { assetRoot } from "./render-materials.js";

export function buildHallMark(scene, x, y, z, scale = 1, yaw = 0) {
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
    const sign = CreatePlane("Fjäll City centre hall logo", { width:4.49*scale,height:1.025*scale }, scene);
    const offset=direction*.085*scale;
    sign.position.set(x+Math.cos(yaw)*offset,y,z-Math.sin(yaw)*offset);
    sign.rotation.y = direction * -Math.PI/2+yaw;
    sign.material = finish;
    sign.isPickable = false;
  }
}
