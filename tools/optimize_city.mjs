import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt, prune, weld } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error("Pass the Blender city GLB and the output GLB paths.");
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const city = await io.read(input);
await city.transform(weld());
const people = city.getRoot().listNodes().find((node) => node.getName() === "District 15");
for (const primitive of people?.getMesh().listPrimitives() ?? []) {
  const indices = primitive.getIndices();
  const positions = primitive.getAttribute("POSITION").getArray();
  const target = Math.max(3, Math.floor(indices.getCount() * .12 / 3) * 3);
  const [simplified] = MeshoptSimplifier.simplify(
    Uint32Array.from(indices.getArray()), positions, 3, target, .0004, ["Permissive"],
  );
  indices.setArray(simplified);
}
// Reflections keep glazing legible without rendering a second view of the city.
for (const extension of city.getRoot().listExtensionsUsed()) {
  if (extension.extensionName === "KHR_materials_transmission") extension.dispose();
}
await city.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
await io.write(output, city);
