import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder.js";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder.js";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { applyMaps, makePbr } from "./render-materials.js";

export function buildAssemblyStage(world, root, panel, workshop) {
  const { scene } = world;
  const set = [];
  const finish = (name,tone,rough,metal=0) => makePbr(scene,name,tone,rough,metal);
  const dark = finish("Blackened steel fitting",[.052,.068,.079],.41,.68);
  const rubber = finish("Moulded hand grip",[.028,.041,.045],.83);
  const amber = finish("Powder-coated handling fixture",[.74,.36,.064],.43,.32);
  const worn = applyMaps(finish("Guide rail brushed steel",[.42,.49,.49],.4,.71),"concrete",{maps:"n",repeat:3,normal:.18});
  const fastener = finish("Zinc hardware",[.61,.65,.62],.38,.72);
  const seam = finish("Seam work light",[.97,.68,.33],.42);
  seam.emissiveColor.set(.90,.55,.18);
  const place = (mesh,mat,parent,x,y,z) => {
    mesh.material=mat;
    mesh.parent=parent;
    mesh.position.set(x,y,z);
    mesh.isPickable=false;
    mesh.receiveShadows=true;
    set.push(mesh);
    return mesh;
  };
  const box=(name,mat,parent,x,y,z,width,height,depth) =>
    place(CreateBox(name,{width,height,depth},scene),mat,parent,x,y,z);
  const pin=(name,mat,parent,x,y,z,diameter,height) =>
    place(CreateCylinder(name,{diameter,height,tessellation:18},scene),mat,parent,x,y,z);

  const backing = new TransformNode("Fixed handling brackets",scene);
  backing.parent=root;
  function grip(owner, name, x, y, z) {
    const mount=new TransformNode(name,scene);
    mount.parent=owner;
    mount.position.set(x,y,z);
    for(const dy of [-.095,.095]){
      box("Clamp pressure pad",rubber,mount,0,dy,-.047,.091,.060,.031);
      box("Handle return",amber,mount,0,dy,-.022,.043,.040,.077);
      const screw=pin("Recessed clamp pin",fastener,mount,0,dy,.019,.024,.025);
      screw.rotation.x=Math.PI/2;
    }
    pin("Textured temporary lifting handle",rubber,mount,0,0,.020,.034,.17);
    const target=new TransformNode(name+" wrist target",scene);
    target.parent=mount;
    target.position.set(0,-.044,.077);
    return target;
  }
  const grips={
    lead:[grip(backing,"Brace left",-0.67,1.30,.147),grip(backing,"Brace right",-.26,1.21,.147)],
    mate:[grip(panel,"Guide left",-.267,.178,.147),grip(panel,"Guide right",.155,.050,.147)],
  };
  const cradle=new TransformNode("Roller saddle",scene);
  cradle.parent=panel;
  // The saddle carries the weight at the base of the panel.
  box("Cradle side web",dark,cradle,0,-1.041,.016,1.70,.072,.255);
  for(const x of [-.53,.53]){
    for(const z of [-.104,.126]){
      box("Recessed bearing cap",amber,cradle,x,-1.039,z,.21,.104,.088);
      const roller=pin("Visible roller hub",worn,cradle,x,-1.079,z,.084,.052);
      roller.rotation.x=Math.PI/2;
    }
  }
  for(const z of [-.152,.171]) box("Flush guide track",worn,root,.19,.072,z,3.51,.024,.044);
  for(const x of [-1.51,.13,1.92]){
    box("Alignment floor marker",amber,root,x,.007,.47,.044,.004,.27);
  }
  box("Seam witness light",seam,root,-.051,.167,.232,.030,.023,.11);

  const shadowTexture = new DynamicTexture("Assembly floor contact",{width:128,height:128},scene,true);
  const ctx=shadowTexture.getContext();
  const gradient=ctx.createRadialGradient(64,64,5,64,64,61);
  gradient.addColorStop(0,"rgba(12,19,22,.92)");
  gradient.addColorStop(.49,"rgba(17,22,24,.52)");
  gradient.addColorStop(1,"rgba(17,22,24,0)");
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,128,128);
  shadowTexture.hasAlpha=true;
  shadowTexture.update();
  const shadowMaterial=new StandardMaterial("Local floor occlusion",scene);
  shadowMaterial.diffuseTexture=shadowTexture;
  shadowMaterial.useAlphaFromDiffuseTexture=true;
  shadowMaterial.disableLighting=true;
  shadowMaterial.emissiveColor.set(.15,.17,.18);
  shadowMaterial.backFaceCulling=false;
  const shadows=Array.from({length:5},(_,index)=>{
    const patch=CreatePlane("Assembly contact shadow "+index,{width:index===4?3.25:.52,height:index===4?.83:.67},scene);
    patch.rotation.x=Math.PI/2;
    patch.material=shadowMaterial;
    patch.parent=root;
    patch.isPickable=false;
    return patch;
  });
  shadows[4].position.set(.02,.003,.039);

  // Restrict lighting to the demonstration geometry so the factory's normal
  // tour and the rest of the city retain their existing lights.
  // The uniform meshes end short of the hands. Overlapping elastic cuffs
  // maintain a continuous silhouette as the wrist bends against the fixture.
  const cuffMaterial = finish("Stretch workwear cuff", [.075,.084,.082], .91);
  const wristCuffs = Array.from({length:4}, (_,i) => {
    const cuff = place(CreateCylinder("Worker wrist cuff " + i, {
      diameterTop:.063, diameterBottom:.087, height:.102, tessellation:12,
    },scene),cuffMaterial,root,0,0,0);
    cuff.rotationQuaternion = new Quaternion();
    return cuff;
  });
  const up = Vector3.Up();
  const key=new DirectionalLight("Workshop amber key",new Vector3(-.56,-.88,-.69).normalize(),scene);
  key.diffuse.set(1,.83,.68);
  key.specular.set(.61,.49,.39);
  key.intensity=1.65;
  const rim=new DirectionalLight("Workshop cool rim",new Vector3(.76,-.42,.56).normalize(),scene);
  rim.diffuse.set(.49,.73,1);
  rim.specular.set(.32,.51,.80);
  rim.intensity=.59;
  for(const light of [key,rim]) light.includedOnlyMeshes=[...workshop,...set];
  for(const light of world.factoryLights) light.includedOnlyMeshes.push(...set);
  for(const mesh of [...workshop,...set]) {
    if (mesh.material && "maxSimultaneousLights" in mesh.material) mesh.material.maxSimultaneousLights=6;
  }
  for(const mesh of workshop) {
    const material=mesh.material;
    if(!material?.name || !("roughness" in material))continue;
    if(/matte board facings/i.test(material.name)) applyMaps(material,"concrete",{maps:"n",repeat:2,normal:.23});
    if(/eps cut core/i.test(material.name)) applyMaps(material,"eps",{maps:"n",repeat:2,normal:.44});
  }

  function updateCrew(crew) {
    let index=0;
    for(const worker of crew) for(const side of ["l","r"]){
      const at=worker.joints.get("foot_"+side).computeWorldMatrix(true).getTranslation().subtract(root.position);
      const lift=Math.max(0,at.y-.073);
      const patch=shadows[index];
      const hand=worker.joints.get("hand_"+side).computeWorldMatrix(true).getTranslation();
      const elbow=worker.joints.get("lowerarm_"+side).computeWorldMatrix(true).getTranslation();
      const knuckle=worker.joints.get("middle_01_"+side).computeWorldMatrix(true).getTranslation();
      const forearm=hand.subtract(elbow).normalize();
      const cuff=wristCuffs[index++];
      cuff.position.copyFrom(hand).subtractInPlace(root.position).subtractInPlace(forearm.scale(.027));
      const axis=Vector3.Lerp(forearm, knuckle.subtract(hand).normalize(), .22).normalize();
      Quaternion.FromUnitVectorsToRef(up,axis,cuff.rotationQuaternion);
      patch.position.set(at.x,.006,at.z+.045);
      patch.visibility=Math.max(.20,.65-4*lift);
      patch.scaling.setAll(1+lift*2);
    }
  }
  return { grips, updateCrew };
}
