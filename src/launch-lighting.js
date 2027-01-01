import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial.js";
import { applyMaps, setArchitecturalGlass } from "./render-materials.js";
import { coastalGroundPattern } from "./coastal-ground.js";

const stoneFaces={
  "Ivory mineral shell":["campus-mineral","n",.17],
  "Parapet coping":["campus-mineral","n",.13],
  "Concrete":["concrete","dn",.29],
  "Sand limestone":["campus-mineral","dn",.26],
  "Travertine":["campus-mineral","dn",.27],
  "Cane":["oak","n",.22],
  "Linen":["campus-mineral","n",.19],
  "Sage textile":["campus-mineral","n",.19],
  "Roof ballast":["rock","dn",.24],
  "Natural teak":["oak","dn",.30],
  "Road":["asphalt","dn",.22],
};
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
        setArchitecturalGlass(mat,facade?[.41,.56,.55]:[.62,.73,.70],facade?.29:.15);
        mat.roughness=facade?.18:.27;
        mat.environmentIntensity=facade?.94:.69;
        mat.directIntensity=.68;
        if(facade){
          mat.useAlphaFresnel=false;
          mat.useLinearAlphaFresnel=false;
        }
      }
      shadows?.removeShadowCaster(mesh);
      mesh.alphaIndex=name==="Bath glass"?10:20;
    }
    if(coastalGroundPattern.test(name)){
      if(!finished.has(mat)){
        const rock=name.startsWith("Cliff");
        const tone=rock?(name==="Cliff shadow"?[.57,.49,.37]:[.73,.63,.49])
          :name==="Ground pale"?[.65,.68,.47]:[.51,.58,.38];
        mat.albedoColor.set(...tone);
        applyMaps(mat,rock?"rock":"meadow",{maps:"dn",normal:rock?.33:.28});
        mat.roughness=.89;
      }
      const positions=mesh.getVerticesData(VertexBuffer.PositionKind);
      const normals=mesh.getVerticesData(VertexBuffer.NormalKind);
      if(positions&&normals){
        const matrix=mesh.computeWorldMatrix(true),uv=new Float32Array(positions.length/3*2);
        const keys=[],tint=[];
        for(let i=0;i<positions.length;i+=3){
          point.fromArray(positions,i);
          Vector3.TransformCoordinatesToRef(point,matrix,point);
          const {x,y,z}=point,steep=name.startsWith("Cliff");
          uv[i/3*2]=x*(steep?.23:.14)+z*.035;
          uv[i/3*2+1]=z*(steep?.11:.14)+y*(steep?.23:.025);
          keys.push([x,y,z].map(v=>Math.round(v*90)).join(","));
          const patch=Math.sin(x*.119+Math.cos(z*.131))*Math.cos(z*.174)+.36*Math.sin((x-z)*.421);
          tint.push(.91+.10*patch,.92+.055*patch,.82+.12*patch,1);
        }
        mesh.setVerticesData(VertexBuffer.UVKind,uv);
        mesh.setVerticesData(VertexBuffer.ColorKind,tint);
        ground.push({mesh,normals,keys});
      }
    }
    const finish=stoneFaces[name];
    if(finish){
      const [surface,maps,normal]=finish;
      if(!finished.has(mat))applyMaps(mat,surface,{maps,normal});
      const vertices=mesh.getVerticesData(VertexBuffer.PositionKind);
      const normals=mesh.getVerticesData(VertexBuffer.NormalKind);
      if(vertices&&normals){
        const matrix=mesh.computeWorldMatrix(true), uv=new Float32Array(vertices.length/3*2);
        const scale=name==="Road"?.46:name==="Natural teak"?.77:.91;
        for(let i=0;i<vertices.length;i+=3){
          point.fromArray(vertices,i);
          Vector3.TransformCoordinatesToRef(point,matrix,point);
          const facing=Math.abs(normals[i+1])<.58;
          const k=i/3*2;
          uv[k]=(facing?point.x*.70+point.z*.70:point.x)*scale;
          uv[k+1]=(facing?point.y:point.z)*scale;
        }
        mesh.setVerticesData(VertexBuffer.UVKind,uv);
      }
    }
    if(!finished.has(mat)){
      if(name==="Ivory mineral shell") {
        mat.albedoColor.set(.91,.86,.78);
        mat.roughness=.72;
      } else if(name==="Parapet coping"){
        mat.albedoColor.set(.88,.82,.70);
        mat.roughness=.58;
      } else if(name==="Roof ballast"||name==="Sand limestone"){
        mat.roughness=.85;
      } else if(name==="Travertine"){
        mat.albedoColor.set(.90,.85,.76);
        mat.roughness=.71;
      } else if(name==="Linen"||name==="Sage textile"||name==="Cane"){
        const tint=name==="Linen"?[.84,.78,.67]:name==="Cane"?[.67,.49,.30]:[.32,.41,.30];
        mat.albedoColor.set(...tint);
        mat.roughness=.89;
      } else if(name==="PV blue"||name==="PV cell line"){
        mat.environmentIntensity=.71;
        mat.roughness=.42;
      } else if(name.startsWith("Scrub")){
        mat.albedoColor.scaleInPlace(.73);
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
