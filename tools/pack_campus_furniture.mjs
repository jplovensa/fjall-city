// node tools/pack_campus_furniture.mjs veil.glb task-chair.glb desks.glb output.glb
import { NodeIO, Document, getBounds } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { dedup, mergeDocuments, prune, reorder, unpartition } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { campusPoint } from "../src/campus-site.js";
import { furnitureLayout, furnitureModels } from "../src/campus-furniture.js";

const [villa, officeChair, desks, target] = process.argv.slice(2);
if(!target) throw new Error("Pass the three source GLBs and the output path.");
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "meshopt.decoder":MeshoptDecoder,"meshopt.encoder":MeshoptEncoder,
});
const output=new Document();
const scene=output.createScene("Fjäll office and GreenShift interiors");
output.getRoot().setDefaultScene(scene);
const sources={};
for(const [key,file] of [["villa",villa],["office-chair",officeChair],["desks",desks]]) {
  const doc=await io.read(file);
  const mapping=mergeDocuments(output,doc);
  sources[key]={doc,mapping};
}
const definitions=new Map();
for(const [id,{source,id:entry}] of Object.entries(furnitureModels)) {
  const {doc,mapping}=sources[source];
  const root=doc.getRoot();
  const selection=entry
    ? root.listNodes().find(n=>source==="villa" ? n.getExtras().itemId===entry : n.getName()===entry)
    : root.listScenes()[0];
  if(!selection) throw new Error("Missing source prop: "+id);
  const pieces=[];
  function read(node) {
    if(node.getMesh()) {
      const copy=mapping.get(node);
      pieces.push({name:node.getName(),matrix:node.getWorldMatrix(),mesh:copy.getMesh()});
    }
    node.listChildren().forEach(read);
  }
  if(selection.getName && entry) read(selection);
  else selection.listChildren().forEach(read);
  const {min,max}=getBounds(selection);
  const fix=[-(min[0]+max[0])/2,-min[1],-(min[2]+max[2])/2];
  definitions.set(id,{pieces,fix});
  console.log(id,max.map((v,i)=>(v-min[i]).toFixed(2)).join(" × "));
}

const textiles=new Map();
function variation(mesh,style){
  if(style!=="teal") return mesh;
  if(!textiles.has(mesh)) {
    const copy=output.createMesh(mesh.getName()+" in Fjäll teal");
    for(const primitive of mesh.listPrimitives()){
      const part=primitive.clone();
      const mat=primitive.getMaterial();
      if(/linen|boucle|olive|rug/i.test(mat?.getName()??"")) {
        const shade=mat.clone().setName("Fjäll teal woven upholstery");
        shade.setBaseColorFactor([.087,.226,.200,1]);
        part.setMaterial(shade);
      }
      copy.addPrimitive(part);
    }
    textiles.set(mesh,copy);
  }
  return textiles.get(mesh);
}
for(const [id,layout] of Object.entries(furnitureLayout)) {
  const room=output.createNode(id+" furnished interior");
  scene.addChild(room);
  for(const [asset,x,z,yaw,scale,,style="default",y=.032] of layout){
    const {pieces,fix}=definitions.get(asset);
    const anchor=output.createNode(asset+" / "+id).setTranslation(campusPoint(id,[x,y,z]))
      .setRotation([0,Math.sin(yaw/2),0,Math.cos(yaw/2)]).setScale([scale,scale,scale]);
    room.addChild(anchor);
    const align=output.createNode(asset+" floor alignment").setTranslation(fix);
    anchor.addChild(align);
    for(const {name,matrix,mesh} of pieces){
      align.addChild(output.createNode(name).setMatrix(matrix).setMesh(variation(mesh,style)));
    }
  }
}
for(const {doc,mapping} of Object.values(sources)) {
  for(const item of doc.getRoot().listScenes())mapping.get(item).dispose();
}
await output.transform(prune(),dedup(),unpartition(),reorder({encoder:MeshoptEncoder,target:"size"}));
output.createExtension(EXTMeshoptCompression).setRequired(true);
await io.write(target,output);
