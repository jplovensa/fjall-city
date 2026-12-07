import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial.js";
import { applyMaps, setArchitecturalGlass } from "./render-materials.js";

const groundName=/^(Ground(?: pale)?|Cliff (?:ochre|pale|shadow))$/;
const isEstate=mesh=>{
  for(let node=mesh.parent;node;node=node.parent) if(node.name.startsWith("coastal-ribbon-estate ·"))return true;
  return false;
};

export function finishCoastalEstate(meshes,shadows) {
  const finished=new Set(), point=new Vector3();
  const ground=[];
  for(const mesh of meshes) {
    const mat=mesh.material;
    if(!(mat instanceof PBRMaterial)||!isEstate(mesh))continue;
    const name=mat.name;
    if(name==="Glazing"||name==="Bath glass"){
      if(!finished.has(mat)){
        const facade=name==="Glazing";
        setArchitecturalGlass(mat,facade?[.27,.40,.40]:[.62,.73,.70],facade?.33:.15);
        mat.roughness=facade?.24:.27;
        mat.environmentIntensity=facade?.76:.69;
        mat.directIntensity=.68;
        if(facade){
          mat.useAlphaFresnel=false;
          mat.useLinearAlphaFresnel=false;
        }
      }
      shadows?.removeShadowCaster(mesh);
      mesh.alphaIndex=name==="Bath glass"?10:20;
    }
    if(groundName.test(name)){
      if(!finished.has(mat)){
        const rock=name.startsWith("Cliff");
        const tone=rock?(name==="Cliff shadow"?[.34,.29,.21]:[.42,.36,.24])
          :name==="Ground pale"?[.29,.33,.19]:[.255,.297,.165];
        mat.albedoColor.set(...tone);
        applyMaps(mat,rock?"rock":"meadow",{maps:"dn",normal:rock?.33:.28});
        mat.roughness=.89;
      }
      const positions=mesh.getVerticesData(VertexBuffer.PositionKind);
      const normals=mesh.getVerticesData(VertexBuffer.NormalKind);
      if(positions&&normals){
        const matrix=mesh.computeWorldMatrix(true),uv=new Float32Array(positions.length/3*2);
        const keys=[];
        for(let i=0;i<positions.length;i+=3){
          point.fromArray(positions,i);
          Vector3.TransformCoordinatesToRef(point,matrix,point);
          const {x,y,z}=point,steep=name.startsWith("Cliff");
          uv[i/3*2]=x*(steep?.23:.14)+z*.035;
          uv[i/3*2+1]=z*(steep?.11:.14)+y*(steep?.23:.025);
          keys.push([x,y,z].map(v=>Math.round(v*90)).join(","));
        }
        mesh.setVerticesData(VertexBuffer.UVKind,uv);
        ground.push({mesh,normals,keys});
      }
    }
    if(!finished.has(mat)){
      if(name==="Ivory mineral shell") {
        mat.albedoColor.set(.83,.79,.70);
        mat.roughness=.72;
      } else if(name==="Parapet coping"){
        mat.albedoColor.set(.88,.82,.70);
        mat.roughness=.58;
      } else if(name==="Roof ballast"||name==="Sand limestone"){
        mat.roughness=.85;
      } else if(name==="PV blue"||name==="PV cell line"){
        mat.environmentIntensity=.71;
        mat.roughness=.42;
      }
      finished.add(mat);
    }
  }
  // Smooth only imported ground normals. Building edges and the authored
  // elevations are preserved, including the separate roof and trim meshes.
  const sums=new Map();
  for(const {normals,keys} of ground)for(const [j,key] of keys.entries()){
    const n=sums.get(key)??[0,0,0];
    for(let k=0;k<3;k++)n[k]+=normals[j*3+k];
    sums.set(key,n);
  }
  for(const {mesh,normals,keys} of ground){
    const next=new Float32Array(normals.length);
    for(const [j,key] of keys.entries()){
      const n=sums.get(key), length=Math.hypot(...n);
      for(let k=0;k<3;k++)next[j*3+k]=length ? (n[k]/length*.70+normals[j*3+k]*.30) : normals[j*3+k];
    }
    mesh.setVerticesData(VertexBuffer.NormalKind,next);
  }
}
