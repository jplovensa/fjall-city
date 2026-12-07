import { PointLight } from "@babylonjs/core/Lights/pointLight.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { architecturalModel } from "./architecture-kit.js";
import { factory } from "./factory-site.js";
import { applyMaps, makePbr } from "./render-materials.js";

export function buildQualityBench({scene,shadows,factoryLights}) {
  const model=architecturalModel(scene,shadows,"GX-100 quality bench");
  const finish=(name,rgb,rough=.62)=>makePbr(scene,name,rgb,rough);
  const eps=applyMaps(finish("Quality bench EPS",[.93,.96,.92],.88),"eps",{maps:"n",normal:.54});
  const kalsi=applyMaps(finish("Quality bench Kalsi board",[.64,.65,.60]),"concrete",{maps:"dn",normal:.32});
  const adhesive=finish("Cured amber PU bond",[.77,.46,.18]);
  const fibre=finish("Fibreglass weave",[.88,.77,.52]);
  const rail=finish("Machined graphite gauge",[.065,.11,.105],.4);
  const light=finish("Gauge witness light",[.15,.71,.53]);
  light.emissiveColor.set(.08,.62,.37);

  const x=factory.x+12.1,y=factory.y+1.06,z=factory.z+10.30;
  const layers=[
    [kalsi,.068],[fibre,.022],[adhesive,.031],[eps,.36],
    [adhesive,.031],[fibre,.022],[kalsi,.068],
  ];
  let elevation=0;
  const parts=layers.map(([material,thickness],index)=>{
    const group=new TransformNode("GX-100 specimen layer "+index,scene);
    group.parent=model.root;
    const layerY=y+elevation+thickness/2;
    if(material===fibre) {
      for(let i=0;i<20;i++) {
        model.box(fibre,x-1.45+i*.15,layerY,z,.017,.012,1.62,group);
      }
      for(let i=0;i<12;i++) {
        model.box(fibre,x,layerY+.009,z-.81+i*.147,2.86,.012,.017,group);
      }
    } else model.box(material,x,layerY,z,2.86,thickness,1.62,group);
    elevation+=thickness;
    return group;
  });
  const gauge=new TransformNode("Sliding panel inspection gauge",scene);
  gauge.parent=model.root;
  for(const dx of [-1.48,1.48]) model.box(rail,x+dx,y+.40,z,.077,.78,.095,gauge);
  model.box(rail,x,y+.797,z,3.07,.057,.10,gauge);
  model.box(light,x,y+.756,z,2.95,.021,.059,gauge);
  const card=new TransformNode("Example sample record",scene);
  card.parent=model.root;
  const cardYaw=-.43, cardZ=z+1.72, cardY=y+.72;
  const backing=model.box(rail,x,cardY,cardZ,2.52,1.23,.09,card);
  backing.rotation.y=cardYaw;
  model.sign("GX-100  /  QUALITY BENCH","Sample record",
    ["Inspect faces · Confirm layer order","Record sample ID and batch"],
    x+Math.sin(cardYaw)*.052,cardY,cardZ+Math.cos(cardYaw)*.052,2.39,1.10,cardYaw,card);
  model.finish();
  const specimens=model.root.getChildMeshes();
  for(const lamp of factoryLights) lamp.includedOnlyMeshes.push(...specimens);
  const task=new PointLight("GX-100 sample task lighting",new Vector3(x+1.3,y+2.4,z-1.25),scene);
  task.includedOnlyMeshes=specimens;
  task.range=5.2;
  task.diffuse.set(1,.91,.78);
  task.intensity=2.1;
  for(const mesh of specimens) if(mesh.material?.maxSimultaneousLights) mesh.material.maxSimultaneousLights=5;

  function draw(step,progress) {
    task.setEnabled(step>=0);
    const amount=step===1 ? Math.min(1,progress*3.4) : 0;
    for(const [i,part] of parts.entries()) part.position.y=i*.16*amount;
    gauge.setEnabled(step===0);
    if(step===0) gauge.position.z=-.78+1.56*progress;
    card.setEnabled(step===2);
  }
  draw(-1,0);
  return {draw};
}
