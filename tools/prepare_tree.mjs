import { writeFile } from "node:fs/promises";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt, prune } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const [input, trunkFile, crownFile] = process.argv.slice(2);
if (!input || !trunkFile || !crownFile) throw new Error("Pass the Island Tree glTF, trunk GLB, and crown JSON paths.");
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const tree = await io.read(input);
const model = tree.getRoot().listMeshes()[0];
const [trunk, canopy, branches] = model.listPrimitives();
const points = canopy.getAttribute("POSITION").getArray();
const cells = new Map();
for (let index = 0; index < points.length; index += 69) {
  const x = points[index], y = points[index + 1], z = points[index + 2];
  if (y < 1.65) continue;
  const key = [x, y, z].map((value) => Math.floor(value / .18)).join(",");
  cells.set(key, [x, y, z].map((value) => Math.round(value * 1000) / 1000));
}
const volumes = [...cells.values()];
const count = Math.min(volumes.length, 420);
const crown = Array.from({ length: count }, (_, i) => volumes[Math.floor(i * volumes.length / count)]);
await writeFile(crownFile, JSON.stringify(crown) + "\n");
model.removePrimitive(canopy).removePrimitive(branches);
canopy.dispose();
branches.dispose();
const indices = trunk.getIndices();
const positions = trunk.getAttribute("POSITION").getArray();
const [reduced] = MeshoptSimplifier.simplify(Uint32Array.from(indices.getArray()), positions, 3, 3240, .012, ["Permissive"]);
indices.setArray(reduced);
trunk.getMaterial().setName("Photogrammetry bark");
await tree.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
await io.write(trunkFile, tree);
console.log(reduced.length / 3, "tree trunk triangles;", count, "crown patches");
