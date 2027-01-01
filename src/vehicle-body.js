import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import { dentPoint } from "./vehicle-dents.js";

export function makeVehicleBody(body, trim) {
  const originalTrim=trim.map(node=>({node,x:node.position.x,y:node.position.y,z:node.position.z}));
  const result=[0,0,0];
  let geometry,dented=false,door,openSide=0;

  function prepare() {
    if (geometry || !body) return;
    body.makeGeometryUnique();
    const source=Float32Array.from(body.getVerticesData("position"));
    const normals=Float32Array.from(body.getVerticesData("normal"));
    const indices=body.getIndices().slice();
    const recomputed=new Float32Array(normals.length);
    VertexData.ComputeNormals(source,indices,recomputed,{useRightHandedSystem:true});
    const flip=normals.reduce((dot,n,i)=>dot+n*recomputed[i],0)<0;
    body.setVerticesData("position",source.slice(),true);
    body.setVerticesData("normal",normals.slice(),true);
    geometry={source,normals,indices,recomputed,flip,positions:source.slice()};
  }

  function moveDoor(side,amount) {
    const next=amount>.001 ? side : 0;
    if (!next && !openSide) return;
    if (next!==openSide) {
      prepare();
      const {indices,source,positions}=geometry;
      if (!next) {
        body.setIndices(indices,null,true);
        door.setEnabled(false);
      } else {
        const keep=[],leaf=[],hingeX=side*.91,hingeZ=.48;
        for (let i=0;i<indices.length;i+=3) {
          const tri=[indices[i],indices[i+1],indices[i+2]];
          const inDoor=tri.every(index=>side*source[index*3]>.71 &&
            source[index*3+2]>=-.39 && source[index*3+2]<=.49);
          if (inDoor) leaf.push(...tri);
          else keep.push(...tri);
        }
        if (!leaf.length) return;
        const doorPositions=[],doorNormals=[],uvs=[];
        const currentNormals=body.getVerticesData("normal");
        for (const index of leaf) {
          const j=index*3;
          doorPositions.push(positions[j]-hingeX,positions[j+1],positions[j+2]-hingeZ);
          doorNormals.push(currentNormals[j],currentNormals[j+1],currentNormals[j+2]);
          uvs.push((positions[j+2]+.4)*.92,positions[j+1]);
        }
        if (!door) {
          door=new Mesh("Opening traffic car door",body.getScene());
          door.parent=body.parent;
          door.material=body.material;
          door.isPickable=false;
        }
        const data=new VertexData();
        data.positions=doorPositions;data.normals=doorNormals;data.uvs=uvs;
        data.indices=leaf.map((_,i)=>i).concat(leaf.flatMap((_,i)=>i%3===0?[i,i+2,i+1]:[]));
        data.applyToMesh(door,true);
        door.position.set(hingeX,0,hingeZ);
        door.setEnabled(true);
        body.setIndices(keep,null,true);
      }
      openSide=next;
    }
    if (next) door.rotation.y=-side*amount;
  }

  function apply(dents) {
    if (!body || (!dents.size && !dented)) return;
    prepare();
    const {source,normals,indices,recomputed,flip,positions}=geometry;
    for (let i=0;i<source.length;i+=3) {
      dentPoint(dents,source[i],source[i+1],source[i+2],result);
      positions.set(result,i);
    }
    body.updateVerticesData("position",positions);
    if (dents.size) {
      VertexData.ComputeNormals(positions,indices,recomputed,{useRightHandedSystem:true});
      if (flip) for(let i=0;i<recomputed.length;i++) recomputed[i]*=-1;
      body.updateVerticesData("normal",recomputed);
    } else body.updateVerticesData("normal",normals);
    for (const {node,x,y,z} of originalTrim) {
      dentPoint(dents,x,y,z,result);
      node.position.set(...result);
    }
    dented=Boolean(dents.size);
  }

  return {apply,moveDoor};
}
