import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, resample } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error("Pass the Blender exhibit GLB and the runtime GLB paths.");
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const model = await io.read(input);
await model.transform(resample(), dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
await io.write(output, model);
