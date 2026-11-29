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

export function setArchitecturalGlass(material, tint, opacity = .42) {
  material.albedoColor.set(...tint);
  material.roughness = .13;
  material.metallic = 0;
  material.alpha = Math.min(material.alpha, opacity);
  material.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND;
  material.useAlphaFresnel = true;
  material.useLinearAlphaFresnel = true;
  material.backFaceCulling = false;
  material.indexOfRefraction = 1.46;
  material.environmentIntensity = 1.22;
}

export function refineCityMaterials(meshes, shadows) {
  const updated = new Set();
  for (const mesh of meshes) {
    const material = mesh.material;
    if (!(material instanceof PBRMaterial)) continue;
    const name = material.name.toLowerCase();
    if (/^glass \||clarity glazing|low-iron glass|observation glazing|reed glass|glass canopy/.test(name)) {
      if (!updated.has(material)) {
        const opacity = name === "glass | c0d5d4" ? .11 : name.includes("reed") ? .32 : .23;
        setArchitecturalGlass(material, [.74, .85, .86], opacity);
        updated.add(material);
      }
      shadows?.removeShadowCaster(mesh);
      continue;
    }
    if (/^city \| (bronze|dark frame|solar anodised rails|solar cells)/.test(name)) {
      if (!updated.has(material)) {
        material.metallic = .63;
        material.roughness = .38;
        updated.add(material);
      }
      continue;
    }
    if (!mesh.isVerticesDataPresent("uv") || updated.has(material)) continue;
    updated.add(material);
    let mapped;
    if (name.includes("architecture | ")) {
      if (/timber|teak|soffit|walnut/.test(name)) mapped = ["oak", { normal: .29 }];
      else if (/mineral render|lime plaster/.test(name)) mapped = ["concrete", { normal: .28, maps: "n" }];
      else if (/island meadow/.test(name)) mapped = ["meadow", { normal: .35, maps: "dn" }];
      else if (/limestone|plaster|render|basalt|clay roof/.test(name)) mapped = ["concrete", { normal: .28, maps: "dn" }];
      else if (/zinc roof|solara standing-seam roof/.test(name)) mapped = ["roof-seam", { normal: .76, maps: "n" }];
      else if (/pool water/.test(name)) {
        material.environmentIntensity = 1.21;
        material.bumpTexture = new Texture(assetRoot + "water-normal.png", mesh.getScene());
        material.bumpTexture.level = .18;
      }
      if (mapped) applyMaps(material, ...mapped);
      continue;
    }
    if (name.includes("road asphalt")) {
      mapped = ["asphalt", { normal: .38 }, [.75, .75, .74]];
    } else if (/hill grass|pale grass|coastal meadow|coastal grass ribbon|dark sedge bed/.test(name)) {
      mapped = ["meadow", { repeat: .59, normal: .34 }, name.includes("pale") ? [.91, .96, .74] : [.81, .88, .73]];
    } else if (/exposed limestone|rock crevice/.test(name)) {
      mapped = ["rock", { normal: .53 }, [.95, .91, .79]];
    } else if (/limestone paving|ivory limestone|courtyard travertine|concrete plinth|paver joint|wall finish|rammed|textured cream|canopy ivory|light sand paving|stone pavers|edge stone|oxide paving|dry sand/.test(name)) {
      const wall = name.includes("wall finish");
      const original = material.albedoColor;
      const wallTint = [original.r, original.g, original.b].map((channel) => Math.min(1, .59 + channel * .51));
      mapped = ["concrete", { normal: wall ? .23 : .30 }, wall || /oxide|sand/.test(name) ? wallTint : [.99, .95, .88]];
    } else if (/timber|teak|soffit|glulam/.test(name)) {
      mapped = ["oak", { repeat: .85, normal: .29 }, [.89, .76, .60]];
    }
    if (!mapped) continue;
    const [path, settings, tint] = mapped;
    material.albedoColor.set(...tint);
    material.roughness = 1;
    material.metallic = 0;
    applyMaps(material, path, settings);
  }
}
