import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";

export const assetRoot = new URL(import.meta.env.BASE_URL + "assets/", window.location.href).href;

export function makePbr(scene, name, colour, roughness, metallic = 0) {
  const material = new PBRMaterial(name, scene);
  material.albedoColor = new Color3(...colour);
  material.roughness = roughness;
  material.metallic = metallic;
  return material;
}

export function applyMaps(material, path, { maps = "dnr", repeat = 1, normal = .65 } = {}) {
  const scene = material.getScene();
  const make = (suffix, gamma = false) => {
    const texture = new Texture(assetRoot + "materials/" + path + "-" + suffix + ".webp", scene);
    texture.gammaSpace = gamma;
    texture.uScale = repeat;
    texture.vScale = repeat;
    texture.anisotropicFilteringLevel = 8;
    return texture;
  };
  if (maps.includes("d")) material.albedoTexture = make("albedo", true);
  if (maps.includes("n")) {
    material.bumpTexture = make("normal");
    material.bumpTexture.level = normal;
    material.invertNormalMapX = true;
    material.invertNormalMapY = true;
  }
  if (maps.includes("r")) {
    material.metallicTexture = make("arm");
    material.useRoughnessFromMetallicTextureAlpha = false;
    material.useRoughnessFromMetallicTextureGreen = true;
    material.useMetallnessFromMetallicTextureBlue = true;
    material.useAmbientOcclusionFromMetallicTextureRed = true;
  }
  return material;
}

export function refineCityMaterials(meshes) {
  const updated = new Set();
  for (const mesh of meshes) {
    const material = mesh.material;
    if (!material || updated.has(material) || !(material instanceof PBRMaterial)) continue;
    updated.add(material);
    const name = material.name.toLowerCase();
    let mapped;
    if (name.includes("road asphalt")) {
      mapped = ["asphalt", { normal: .42 }, [.67, .69, .69]];
    } else if (/hill grass|pale grass|coastal meadow/.test(name)) {
      mapped = ["meadow", { repeat: .48, normal: .40 }, name.includes("pale") ? [.91, .96, .74] : [.75, .84, .66]];
    } else if (/exposed limestone|rock crevice/.test(name)) {
      mapped = ["rock", { normal: .59 }, [.95, .91, .79]];
    } else if (/limestone paving|ivory limestone|courtyard travertine|concrete plinth|paver joint/.test(name)) {
      mapped = ["concrete", { normal: .32 }, [.99, .95, .88]];
    }
    if (!mapped || !mesh.isVerticesDataPresent("uv")) continue;
    const [path, settings, tint] = mapped;
    material.albedoColor.set(...tint);
    material.roughness = 1;
    material.metallic = 0;
    applyMaps(material, path, settings);
  }
}
