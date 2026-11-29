import { execFileSync } from "node:child_process";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, listTextureSlots, meshopt, prune, resample } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error("Pass the Blender exhibit GLB and the runtime GLB paths.");
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const model = await io.read(input);
for (const texture of model.getRoot().listTextures()) {
  const source = texture.getImage();
  if (!source || source.length < 150000) continue;
  const normal = listTextureSlots(texture).includes("normalTexture");
  const hasAlpha = model.getRoot().listMaterials().some(material =>
    material.getBaseColorTexture() === texture && material.getAlphaMode() !== "OPAQUE");
  const format = hasAlpha ? "png" : "jpg";
  const resized = execFileSync("convert", ["-", "-resize", "1024x1024>", "-sampling-factor",
    normal ? "4:4:4" : "4:2:0", "-quality", normal ? "91" : "87", format + ":-"],
    {input:source, maxBuffer:16 * 1024 * 1024});
  if (resized.length < source.length) {
    texture.setImage(resized).setMimeType(hasAlpha ? "image/png" : "image/jpeg");
  }
}
await model.transform(resample(), dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
await io.write(output, model);
