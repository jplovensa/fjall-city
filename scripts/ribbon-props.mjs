import { cloneDocument, dequantize, prune, quantize, reorder, simplify, weld } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { ribbonPropIds } from "../src/ribbon-furniture-layout.js";

export async function packRibbonProps(model,io){
  const copy=cloneDocument(model);
  const ids=new Set(Object.values(ribbonPropIds));
  const keep=new Set();
  for(const node of copy.getRoot().listNodes()){
    if(!ids.has(node.getExtras().itemId))continue;
    node.traverse(child=>keep.add(child));
    for(let parent=node;parent;parent=parent.getParentNode())keep.add(parent);
  }
  for(const node of copy.getRoot().listNodes())if(!keep.has(node))node.dispose();
  await MeshoptSimplifier.ready;
  await copy.transform(prune({keepLeaves:true,keepExtras:true}),dequantize(),weld(),
    simplify({simplifier:MeshoptSimplifier,ratio:.42,error:.006}),
    reorder({encoder:MeshoptEncoder,target:"size"}),
    quantize({quantizePosition:16,quantizeNormal:8,quantizeTexcoord:13}));
  return io.writeBinary(copy);
}
