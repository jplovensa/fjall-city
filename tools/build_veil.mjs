// node tools/build_veil.mjs <Veil dist/assets> <pristine city GLB> <output assets>
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { compactPrimitive, mergeDocuments, prune, unpartition } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { veilPoint, veilSite } from "../src/veil-site.js";

const [source, originalCity, output] = process.argv.slice(2);
if (!output) throw new Error("Pass the native viewer assets, the unmodified city GLB, and the output folder.");
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder,
});
const city = await io.read(originalCity);
const district = city.getRoot().listNodes().find(node => node.getName() === "District 09");
if (!district) throw new Error("Signature Villas are missing from the city asset.");
// Both signature villas share one district. The old Veil faces are east of the
// city origin, Shelter of Sky is entirely to its west.
let removed = 0;
for (const primitive of district.getMesh().listPrimitives()) {
  const positions = primitive.getAttribute("POSITION");
  const indices = primitive.getIndices();
  const values = indices.getArray(), kept = [];
  for (let i = 0; i < values.length; i += 3) {
    if (positions.getElement(values[i], [])[0] <= 0) kept.push(values[i], values[i+1], values[i+2]);
  }
  if (kept.length === values.length) continue;
  removed += (values.length - kept.length) / 3;
  if (!kept.length) primitive.dispose();
  else {
    primitive.setIndices(indices.clone().setArray(new values.constructor(kept)));
    compactPrimitive(primitive);
  }
}
if (removed < 12000) throw new Error("The original Veil geometry was already removed or did not match.");
await city.transform(prune());
await io.write(join(output, "fjall-city.glb"), city);

const model = new Document();
const scene = model.createScene("Furnished Veil of Light");
model.getRoot().setDefaultScene(scene);
const root = model.createNode("Veil of Light | native architecture and furnishings");
const anchor = veilPoint([0,0,0]), yaw = veilSite.yaw / 2;
root.setTranslation(anchor).setRotation([0,Math.sin(yaw),0,Math.cos(yaw)]);
scene.addChild(root);

for (const [name, category] of [["villa-shell","shell"],["canopy","interior"],["doors/main-bath","service"],["doors/guest-bath","service"]]) {
  const doc = await io.read(join(source, "optimized", name + ".glb"));
  const copied = mergeDocuments(model, doc);
  for (const oldScene of doc.getRoot().listScenes()) {
    for (const oldNode of oldScene.listChildren()) {
      const node = copied.get(oldNode);
      const extras = node.getExtras();
      const travel = extras.facadeDoor?.travel;
      if (travel) node.setTranslation(node.getTranslation().map((position, axis) => position + travel[axis]));
      node.setExtras({ ...extras, category });
      root.addChild(node);
    }
    copied.get(oldScene).dispose();
  }
}
const addMaps = async (material, color, normal) => {
  const texture = async file => {
    const existing = model.getRoot().listTextures().find(item => item.getName() === file);
    if (existing) return existing;
    return model.createTexture(file).setImage(await readFile(join(source,"surfaces",file))).setMimeType("image/jpeg");
  };
  if (color) material.setBaseColorTexture(await texture(color));
  if (normal) material.setNormalTexture(await texture(normal)).setNormalScale(.20);
};
for (const material of model.getRoot().listMaterials()) {
  const name = material.getName();
  if (/^MT \| teak(Dark)?$/.test(name)) {
    const dark = name.endsWith("Dark");
    material.setBaseColorFactor([1,1,1,1]);
    await addMaps(material, `native/canopy-teak${dark ? "Dark" : ""}.jpg`, "teak-normal.jpg");
  }
  if (/^MT \| (linen|boucle|olive|rug)$/.test(name)) await addMaps(material, null, "linen-normal.jpg");
  if (/^MT \| (limewash|clay|stone)$/.test(name)) await addMaps(material, null, "plaster-normal.jpg");
}
const floors = [], walls = [];
const unique = new Set();
const put = (array, triangle) => {
  const xyz = triangle.map(([x,y,z])=>[Math.round(x*100),Math.round(-z*100),Math.round(y*100)]);
  const key = xyz.map(p=>p.join(",")).sort().join("|");
  if (unique.has(key)) return;
  unique.add(key);
  array.push(...xyz.flat());
};
for (const node of root.listChildren()) {
  const matrix = node.getWorldMatrix();
  const { category, itemId, movable } = node.getExtras();
  for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
    const positions = primitive.getAttribute("POSITION");
    const indices = primitive.getIndices().getArray();
    const points = [];
    for (let i=0;i<positions.getCount();i++) {
      const [x,y,z] = positions.getElement(i, []);
      points.push([
        matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12],
        matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13],
        matrix[2]*x+matrix[6]*y+matrix[10]*z+matrix[14],
      ]);
    }
    for (let i=0;i<indices.length;i+=3) {
      const a=points[indices[i]], b=points[indices[i+1]], c=points[indices[i+2]];
      const [u,v,w]=b.map((p,j)=>p-a[j]), [x,y,z]=c.map((p,j)=>p-a[j]);
      const normal=[v*z-w*y,w*x-u*z,u*y-v*x];
      const area=Math.hypot(...normal), slope=Math.abs(normal[1])/area;
      if (!(area>.009)) continue;
      const low=Math.min(a[1],b[1],c[1])-veilSite.origin[1];
      const high=Math.max(a[1],b[1],c[1])-veilSite.origin[1];
      const authoredFloor=category==="interior" && /(?:finish|floor|deck)$/.test(itemId ?? "");
      const shellFloor=category==="shell" && [0,2.90,2.95].some(level=>Math.abs(low-level)<.09 && high-low<.08);
      const stair=category==="shell" && low>.07 && high<2.95 && high-low<.03 &&
        [a,b,c].every(p=>p[0]>18.5 && p[0]<20.9 && p[2]>65.7 && p[2]<68.3);
      if (slope>.7 && (authoredFloor||shellFloor||stair)) put(floors,[a,b,c]);
      const belowHead=low<1.65 || (high>2.95 && low<4.6) || (high-low>1.5);
      const solidArchitectural = category==="shell" || category==="service" || /glazing|door|wall|vanity|panel/.test(itemId ?? "");
      const furniture = movable || /console|shelves|headwall|storage/.test(itemId ?? "");
      if (belowHead && (slope<.82 && solidArchitectural || furniture)) put(walls,[a,b,c]);
    }
  }
}
if (floors.length < 1000 || walls.length < 3000) throw new Error("Incomplete source navigation.");
const packed = Buffer.alloc(8 + 2*(floors.length+walls.length));
packed.writeUInt32LE(floors.length,0); packed.writeUInt32LE(walls.length,4);
for(const [index, value] of [...floors,...walls].entries()) packed.writeInt16LE(value,8+2*index);
await writeFile(join(output,"walk","veil.bin"),packed);

await model.transform(unpartition(), prune({ keepLeaves:true }));
model.createExtension(EXTMeshoptCompression).setRequired(true);
await io.write(join(output, "veil-of-light.glb"), model);
console.log({ replacedFaces:removed, floors:floors.length/9, blockers:walls.length/9 });
