import { Vector3, Quaternion } from "@babylonjs/core/Maths/math.vector.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder.js";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder.js";
import { CreateTube } from "@babylonjs/core/Meshes/Builders/tubeBuilder.js";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";

export function architecturalModel(scene,shadows,name) {
  const root=new TransformNode(name,scene);
  const batches=new Map();
  const part=(mesh,mat,x=0,y=0,z=0,parent=root)=>{
    mesh.parent=parent;
    mesh.position.set(x,y,z);
    mesh.material=mat;
    mesh.isPickable=false;
    mesh.receiveShadows=Boolean(shadows);
    if(parent===root && !mat.needAlphaBlending() && !mat.disableLighting) {
      if(!batches.has(mat)) batches.set(mat,[]);
      batches.get(mat).push(mesh);
    }
    return mesh;
  };
  const box=(mat,x,y,z,width,height,depth,parent)=>
    part(CreateBox(mat.name,{width,height,depth},scene),mat,x,y,z,parent);
  const cylinder=(mat,x,y,z,rx,rz,height,parent)=>{
    const mesh=part(CreateCylinder(mat.name,{diameter:2,height,tessellation:48},scene),mat,x,y,z,parent);
    mesh.scaling.set(rx,1,rz);
    return mesh;
  };
  function beam(mat,a,b,w,d=w,parent) {
    const from=Vector3.FromArray(a),to=Vector3.FromArray(b),delta=to.subtract(from);
    const centre=from.add(to).scale(.5);
    const mesh=box(mat,...centre.asArray(),w,delta.length(),d,parent);
    mesh.rotationQuaternion=Quaternion.FromUnitVectorsToRef(Vector3.Up(),delta.normalize(),new Quaternion());
    return mesh;
  }
  function tube(mat,path,radius,parent) {
    return part(CreateTube(mat.name,{path:path.map(p=>Vector3.FromArray(p)),radius,tessellation:8,cap:Mesh.CAP_ALL},scene),mat,0,0,0,parent);
  }
  function face(mat,points,triangles,parent) {
    // Babylon's right-handed scene uses clockwise front-face indices.
    const indices=triangles.map((value,i)=>i%3===0?value:triangles[i+(i%3===1?1:-1)]);
    const positions=points.flat(), normals=[], data=new VertexData();
    VertexData.ComputeNormals(positions,indices,normals);
    Object.assign(data,{positions,indices,normals,uvs:points.flatMap(([x,,z])=>[x*.33,z*.33])});
    const mesh=new Mesh(mat.name,scene);
    data.applyToMesh(mesh);
    return part(mesh,mat,0,0,0,parent);
  }
  function sign(label,heading,lines,x,y,z,w,h,yaw=0,parent=root) {
    const longest=1024;
    const width=Math.round(longest*Math.min(1,w/h)), height=Math.round(longest*Math.min(1,h/w));
    const texture=new DynamicTexture(label,{width,height},scene,true);
    const ctx=texture.getContext();
    ctx.fillStyle="#101d1c";
    ctx.fillRect(0,0,width,height);
    const inset=Math.min(width*.075,height*.24), usable=width-2*inset;
    ctx.fillStyle="#c6a775";
    ctx.fillRect(inset,height*.09,Math.min(height*.18,usable*.16),Math.max(1,height*.015));
    function fit(line,maxSize,weight,colour,y) {
      ctx.font=weight+" "+maxSize+"px Arial";
      const size=Math.min(maxSize,maxSize*usable/(ctx.measureText(line).width || 1));
      ctx.font=weight+" "+size+"px Arial";
      ctx.fillStyle=colour;
      ctx.fillText(line,inset,y);
    }
    fit(label,height*.106,600,"#a9d6c8",height*.27);
    fit(heading,height*.235,600,"#f1ead8",height*.52);
    lines.forEach((line,i)=>fit(line,Math.min(height*.106,height*.21/lines.length),400,
      "#e1ddd1",height*(.73+i*.19/Math.max(1,lines.length-1))));
    texture.update();
    texture.uScale=-1;
    texture.uOffset=1;
    const mat=new StandardMaterial(heading,scene);
    mat.diffuseTexture=texture;
    mat.disableLighting=true;
    mat.emissiveColor.set(.98,.98,.98);
    mat.backFaceCulling=false;
    const face=CreatePlane(heading,{width:w,height:h,sideOrientation:Mesh.DOUBLESIDE},scene);
    face.rotation.y=Math.PI+yaw;
    return part(face,mat,x,y,z,parent);
  }
  function finish() {
    for(const [mat,meshes] of batches) {
      const mesh=meshes.length===1?meshes[0]:Mesh.MergeMeshes(meshes,true,true);
      mesh.parent=root;
      mesh.material=mat;
      mesh.isPickable=false;
      mesh.receiveShadows=Boolean(shadows);
      if(mat.emissiveColor.toLuminance() < .4) shadows?.addShadowCaster(mesh);
    }
    batches.clear();
  }
  return {root,box,cylinder,beam,tube,face,sign,finish};
}
