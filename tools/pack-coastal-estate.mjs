import { mkdir, writeFile } from "node:fs/promises";
import { join as pathJoin } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { join, prune, quantize, reorder, weld } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";

const [source, assets] = process.argv.slice(2);
if (!source || !assets) throw Error("Pass the source SKP and the output assets directory.");
const { SkpFile, toGLB, getSurfacePrimitives } = await import(process.env.COASTAL_SKP_READER ?? "openskp");
const scene = SkpFile.open(source).buildScene();
const floor = [], walls = [];
const walkway = /(?:Stone tread|landing|(?:Ground|Upper|structural|interior) slab|Terrace deck|Exterior terrace|threshold|access road|Arrival court|arrival terrace|contoured ground)/i;

for (const p of getSurfacePrimitives(scene)) {
  const path = scene.meshIndex[p.geomName].path;
  if (!/EPS assembly study|Roof shells|Interior ceilings|Coastal planting|\/ Ocean \//.test(path)) {
    const back = new Set(p.backTriangles);
    for (let i = 0; i < p.indices.length; i += 3) {
      if (back.has(i)) continue;
      const a = p.indices[i] * 3, b = p.indices[i+1] * 3, c = p.indices[i+2] * 3;
      const v = p.positions;
      const u = [v[b]-v[a],v[b+1]-v[a+1],v[b+2]-v[a+2]];
      const w = [v[c]-v[a],v[c+1]-v[a+1],v[c+2]-v[a+2]];
      const n = [u[1]*w[2]-u[2]*w[1], u[2]*w[0]-u[0]*w[2], u[0]*w[1]-u[1]*w[0]];
      const size = Math.hypot(...n);
      if (size < .0001) continue;
      const slope = n[1]/size;
      let buffer;
      if (slope > .66 && walkway.test(path)) buffer = floor;
      else if (Math.abs(slope)<.78 && !/contoured ground|solar arrays/i.test(path)) buffer = walls;
      if (buffer) for (const j of [a,b,c]) {
        buffer.push(Math.round(v[j]*100),Math.round(-v[j+2]*100),Math.round(v[j+1]*100));
      }
    }
  }
}

scene.glbPrimitives = getSurfacePrimitives(scene).filter(p=>{
  const path=scene.meshIndex[p.geomName].path;
  return !/EPS assembly study|\/ Ocean surface$/.test(path);
});
const sourceBytes=toGLB(scene,{textures:true});
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({"meshopt.encoder":MeshoptEncoder});
await MeshoptEncoder.ready;
const estate=await io.readBinary(sourceBytes);
for(const mesh of estate.getRoot().listMeshes()) {
  for(const primitive of mesh.listPrimitives()) {
    if(!primitive.getMaterial()?.getBaseColorTexture()) primitive.setAttribute("TEXCOORD_0",null);
  }
}
for(const material of estate.getRoot().listMaterials()) {
  const name=material.getName();
  material.setDoubleSided(true);
  if(name==="Glazing" || name==="Bath glass") {
    material.setAlphaMode("BLEND").setRoughnessFactor(.17).setMetallicFactor(.08);
  } else if(/PV blue|PV cell/.test(name)) {
    material.setRoughnessFactor(.33).setMetallicFactor(.26);
  } else if(/Dark bronze|Parapet coping/.test(name)) {
    material.setRoughnessFactor(.43).setMetallicFactor(.33);
  } else if(name==="Warm lighting") {
    material.setEmissiveFactor([.63,.38,.18]);
  } else material.setRoughnessFactor(.78);
}
await estate.transform(join({keepNamed:false}), weld(), prune(),
  reorder({encoder:MeshoptEncoder,target:"size"}),
  quantize({quantizePosition:16,quantizeNormal:8,quantizeTexcoord:13}));
estate.createExtension(EXTMeshoptCompression).setRequired(true)
  .setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE});
await mkdir(pathJoin(assets,"walk"),{recursive:true});
await io.write(pathJoin(assets,"coastal-ribbon-estate.glb"),estate);
const header=Buffer.alloc(8);
header.writeUInt32LE(floor.length,0);
header.writeUInt32LE(walls.length,4);
await writeFile(pathJoin(assets,"walk/coastal-estate.bin"),
  Buffer.concat([header,Buffer.from(Int16Array.from([...floor,...walls]).buffer)]));
console.log("Exported estate,",floor.length/9,"walk triangles,",walls.length/9,"wall triangles");
