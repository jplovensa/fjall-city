import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { prune, quantize, reorder, weld } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error("Pass the Blender city GLB and the output GLB paths.");
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const city = await io.read(input);
// The renderer replaces these SketchUp trees with the scanned landscape.
for (const mesh of city.getRoot().listMeshes()) {
  for (const primitive of mesh.listPrimitives()) {
    const material = primitive.getMaterial()?.getName() ?? "";
    if (/^City \| Tree (canopy|bark)/i.test(material)) primitive.dispose();
  }
}
// Crowd actors are loaded separately so they animate and remain intact up close.
city.getRoot().listNodes().find((node) => node.getName() === "District 15")?.dispose();
await city.transform(weld());
// Reflections keep glazing legible without rendering a second view of the city.
for (const extension of city.getRoot().listExtensionsUsed()) {
  if (extension.extensionName === "KHR_materials_transmission") extension.dispose();
}
// A district mesh spans tens or hundreds of metres. Snapping every position
// to that grid collapses the fine edges of its lights, furniture and joinery.
// Keep position coordinates at their authored precision and compress the
// underlying bytes. Normals, UVs and colours can still use compact formats.
await city.transform(prune(), reorder({ encoder: MeshoptEncoder, target: "size" }),
  quantize({ pattern: /^(NORMAL|TANGENT|TEXCOORD|COLOR)(_|$)/ }));
city.createExtension(EXTMeshoptCompression).setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(output, city);
