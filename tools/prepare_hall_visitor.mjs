import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt, prune } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

const [input, output, decodedTextures] = process.argv.slice(2);
if (!input || !output) throw new Error("Pass the source GLB, destination GLB and optional decoded texture directory.");
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder,
});
const model = await io.read(input);
for (const clip of model.getRoot().listAnimations()) {
  if (!/^idle/i.test(clip.getName())) clip.dispose();
}
for (const node of model.getRoot().listNodes()) {
  if (node.getName().startsWith("Phone")) node.dispose();
}
// Re-embed decoded JPEGs for sources that used Basis textures, so the
// browser does not have to initialise a second decoder for the courtyard.
for (const texture of model.getRoot().listTextures()) {
  if (texture.getMimeType() !== "image/ktx2") continue;
  if (!decodedTextures) throw new Error("Pass decoded JPEGs named after the source textures.");
  const file = join(decodedTextures, texture.getName() + ".jpg");
  texture.setImage(await readFile(file)).setMimeType("image/jpeg");
}
model.getRoot().listExtensionsUsed().find((ext) => ext.extensionName === "KHR_texture_basisu")?.dispose();
// Preserve the existing compression when the source is already quantized.
await model.transform(prune());
if (!model.getRoot().listExtensionsUsed().some((ext) => ext.extensionName === "EXT_meshopt_compression")) {
  await model.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
}
await io.write(output, model);
