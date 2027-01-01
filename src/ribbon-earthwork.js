import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { coastalGroundPattern, surveyCoastalGround } from "./coastal-ground.js";
import { hills } from "./harbor-sites.js";
import { estateFittingMaterial, isReplacedEstateFitting } from "./ribbon-estate-plans.js";
import { cliffGardenContains, cliffGardenPlanes, ribbonWalk, ribbonOverlooks } from "./ribbon-walk.js";

// The uphill side of the Cliff Suites was buried in the imported ground
// mesh. Cut around the glazed footprint and the exterior stair approach.
const fillY=4.01;
const clearedPaths=[...ribbonWalk,...ribbonOverlooks.map(view=>view.deck)].map(quad=>{
  const xs=quad.map(p=>p[0]),zs=quad.map(p=>p[2]);
  return [Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)];
});

function split(polygon,distance){
  const inside=[], outside=[];
  let previous=polygon.at(-1),before=distance(previous);
  for(const point of polygon){
    const after=distance(point);
    if((before<0)!==(after<0)){
      const t=before/(before-after);
      const cross=previous.map((value,i)=>value+(point[i]-value)*t);
      inside.push(cross);
      outside.push(cross);
    }
    (after<0?outside:inside).push(point);
    previous=point;
    before=after;
  }
  return [inside,outside];
}

function maskedScrub([x,y,z]){
  return (x>29&&x<76&&z>-441&&z<-424&&cliffGardenContains(x,z)) ||
    clearedPaths.some(([a,b,c,d])=>x>a-.48&&x<c+.48&&z>b-.48&&z<d+.48);
}

// The SketchUp landscape includes palms planted before the hillside
// buildings were placed. Leave a full crown's clearance around their shells.
const villaPlantingClearance=([x,y,z])=>hills.some(villa=>
  x>villa.x-7.75&&x<villa.x+10.9&&Math.abs(z-villa.z)<7.95&&Math.abs(y-villa.y)<7.4);

export function shapeEstateGround(meshes){
  const retaining=[], originalHeight=surveyCoastalGround(meshes);
  const point=new Vector3();
  for(const mesh of meshes){
    const material=mesh.material?.name??"";
    const ground=coastalGroundPattern.test(material);
    const scrub=/^Scrub/.test(material);
    const palm=/^Palm/.test(material);
    const fitting=estateFittingMaterial(material);
    if(!ground&&!scrub&&!palm&&!fitting)continue;
    const positions=mesh.getVerticesData("position"),normals=mesh.getVerticesData("normal"),indices=mesh.getIndices();
    if(!positions||!indices)continue;
    const matrix=mesh.computeWorldMatrix(true);
    const points=Array.from({length:positions.length/3},(_,i)=>{
      point.fromArray(positions,3*i);
      Vector3.TransformCoordinatesToRef(point,matrix,point);
      return [point.x,point.y,point.z,...(normals?.slice(3*i,3*i+3)??[0,1,0])];
    });
    if(!ground){
      const out=[];
      for(let i=0;i<indices.length;i+=3){
        const verts=[points[indices[i]],points[indices[i+1]],points[indices[i+2]]];
        const middle=verts[0].map((v,k)=>(v+verts[1][k]+verts[2][k])/3);
        if(scrub||palm){
          if(villaPlantingClearance(middle)||(scrub&&maskedScrub(middle)))continue;
        }else if(isReplacedEstateFitting(middle,material,Math.max(verts[0][1],verts[1][1],verts[2][1])))continue;
        out.push(indices[i],indices[i+1],indices[i+2]);
      }
      if(out.length!==indices.length)mesh.setIndices(out);
      continue;
    }
    const out=Array.from(indices),verts=Array.from(positions),nrm=Array.from(normals??[]);
    const inverse=matrix.clone().invert();
    function emit(poly){
      const at=verts.length/3;
      for(const [x,y,z,nx,ny,nz] of poly){
        point.set(x,y,z);
        Vector3.TransformCoordinatesToRef(point,inverse,point);
        verts.push(point.x,point.y,point.z);
        if(normals)nrm.push(nx,ny,nz);
      }
      for(let i=2;i<poly.length;i++)out.push(at,at+i-1,at+i);
    }
    let changed=false;
    for(let i=indices.length-3;i>=0;i-=3){
      const tri=[points[indices[i]],points[indices[i+1]],points[indices[i+2]]];
      if(tri.every(p=>p[0]<30.6)||tri.every(p=>p[0]>75.2)||tri.every(p=>p[2]<-440.3)||tri.every(p=>p[2]>-424.25))continue;
      const pieces=[];
      let inside=tri;
      for(const side of cliffGardenPlanes){
        const [next,outside]=split(inside,side);
        if(outside.length>=3)pieces.push(outside);
        inside=next;
        if(inside.length<3)break;
      }
      if(inside.length<3||inside.every(p=>p[1]<=fillY))continue;
      changed=true;
      // Degenerate the original triangle in place. Appended fragments keep
      // the original mesh and material while preserving exterior normals.
      out[i+1]=out[i+2]=out[i];
      for(const poly of pieces)emit(poly);
      const lowered=inside.map(p=>[p[0],Math.min(p[1],fillY),...p.slice(2)]);
      emit(lowered);
      for(let j=0;j<inside.length;j++){
        const k=(j+1)%inside.length;
        const a=inside[j],b=inside[k];
        if(a[1]<=fillY&&b[1]<=fillY)continue;
        if(!cliffGardenPlanes.some(side=>Math.abs(side(a))<.0001&&Math.abs(side(b))<.0001))continue;
        retaining.push([a.slice(0,3),b.slice(0,3),lowered[k].slice(0,3),lowered[j].slice(0,3)]);
      }
    }
    if(!changed)continue;
    mesh.setVerticesData("position",Float32Array.from(verts));
    if(normals)mesh.setVerticesData("normal",Float32Array.from(nrm));
    mesh.setIndices(out);
    mesh.refreshBoundingInfo();
  }
  return {retaining,originalHeight};
}
