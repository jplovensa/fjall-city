import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dequantize } from "@gltf-transform/functions";
import { MeshoptDecoder } from "meshoptimizer";

const [source, target] = process.argv.slice(2);
if (!source || !target) throw new Error("Pass the CC0 worker source and the unpacked Blender input paths.");
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const model = await io.read(source);
for (const extension of model.getRoot().listExtensionsUsed()) {
  if (extension.extensionName === "EXT_meshopt_compression") extension.dispose();
}
await model.transform(dequantize());
await io.write(target, model);
