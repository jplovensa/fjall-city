import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { podAssemblyOrigin, pods } from "./drop-pod-site.js";

export const podBuildStages = [
  { label:"Foundation", title:"Prepare the foundation", seconds:4.2, eye:[10,9,13], target:[0,.05,0],
    text:"Build the small footings and support frame, or prepare a concrete foundation. Switch between the two options to see how the pod is supported." },
  { label:"First ring", title:"Connect the first ring", seconds:5.4, eye:[9,7,14], target:[0,2.4,1.6],
    text:"Fix the prefabricated pod pieces to the support and close the curved section into a ring." },
  { label:"Walls + ring", title:"Add the next ring and internal walls", seconds:5.4, eye:[11,7,14], target:[.1,2.4,-.35],
    text:"Connect the second ring as the internal partitions go in. The open end provides access while the interior is taking shape." },
  { label:"Full shell", title:"Join the remaining rings", seconds:5.8, eye:[11,7.5,16], target:[0,2.7,0],
    text:"Fix the remaining rings together to complete the pod’s floor, walls and roof." },
  { label:"Fit-out", title:"Install glazing and joinery", seconds:5.6, eye:[9.7,7,16], target:[0,2.6,.5],
    text:"Install the aluminium window and door assemblies, fixed cabinetry and the stair to the V-Grade mezzanine." },
  { label:"Handover", title:"Fit the sanitaryware and finish the pod", seconds:5.4, eye:[9.5,6.5,16], target:[0,2.4,.3],
    text:"Fit the basin, taps, shower, WC and interior lighting. The final reveal shows the furnished villa and its finished exterior." },
];

const smooth = t => {
  const v=Math.min(1,Math.max(0,t));
  return v*v*(3-2*v);
};

export function buildPodAssembly(scene, model) {
  const { box, cylinder, belt, ringOutline, build, batch, materials }=model;
  const { paving, basalt, steel, black, fascia, bamboo, core, finished }=materials;
  const pod={ ...pods.find(p=>p.id==="v"), id:"v" };
  const {width:w,height:h,depth:d}=pod;
  const root=new TransformNode("Drop Pod V-Grade assembly exhibit",scene);
  root.position.copyFrom(Vector3.FromArray(podAssemblyOrigin));
  const group=(name,draw)=>{
    const node=new TransformNode(name,scene);
    node.parent=root;
    build(node,draw);
    batch(node);
    return node;
  };
  group("Exhibit site platform",()=>{
    cylinder(basalt,0,-1.56,0,17,1.25,15);
    cylinder(paving,0,-.86,0,17,.16,15);
  });
  const pads=group("Precast footing pads",()=>{
    for (const x of [-3.3,0,3.3]) for (const z of [-3.32,-1.10,1.10,3.32]) {
      box(paving,x,-.67,z,.73,.25,.67);
      box(basalt,x,-.45,z,.40,.30,.40);
    }
  });
  const frame=group("Lightweight base frame",()=>{
    for(const x of [-3.3,0,3.3]) box(black,x,-.235,0,.14,.18,d-.05);
    for(const z of [-4.08,-2.20,0,2.20,4.08]) {
      box(steel,0,-.185,z,w-.94,.102,.11);
      for(const x of [-3.3,0,3.3]) cylinder(black,x,-.12,z,.056,.036);
    }
  });
  const slab=group("Concrete foundation option",()=>box(paving,0,-.465,0,w-.35,.63,d+.20));
  const outer=ringOutline(w,h,.07,-.09);
  const liner=ringOutline(w-.32,h-.24,0,.026);
  const inner=liner.map(([x,y],i)=>{
    // Lower the bottom chord without leaving gaps where the side panels join it.
    const blend=i<=16?0:Math.min(1,(i-16)/5,(liner.length-i)/5);
    return [x,-.028+(y+.028)*blend];
  });
  const starts=[0,16,50,81,96];
  const travel=[[0,.85,2.4],[3.9,2.1,.75],[.6,4.85,1.3],[-3.65,2.0,.7]];
  const rings=Array.from({length:4},(_,ring)=>{
    const z0=-d/2+d*ring/4+.014,z1=-d/2+d*(ring+1)/4-.014;
    return starts.slice(0,-1).map((start,part)=>{
      const end=starts[part+1];
      const range=profile=> Array.from({length:end-start+1},(_,i)=>profile[(start+i)%profile.length]);
      const [a,b]=[range(outer),range(inner)];
      return group("Composite ring "+(ring+1)+" segment "+(part+1),()=>{
        belt(fascia,a,a,z0,z1,false,true,false);
        belt(bamboo,b,b,z0,z1,true,true,false);
        belt(core,a,b,z0,z0,true,true,false);
        belt(core,a,b,z1,z1,false,true,false);
        for(const k of [0,a.length-1]) {
          belt(core,[a[k],b[k]],[a[k],b[k]],z0,z1,k===0,true,false);
        }
      });
    });
  });
  const partitions=group("Prefabricated interior partitions",()=>model.partitions(pod));
  const glazing=group("Aluminium frames and operable glazing",()=>model.glazing(pod));
  const fixed=group("Stair and fixed joinery",()=>model.joinery(pod));
  const fittings=group("Sanitaryware and electrical fittings",()=>model.fixtures(pod));
  const furnishings=group("Furnished handover",()=>model.living(pod));
  const flooring=group("Finished floor at handover",()=>model.finishedFloor(pod));
  const finishedProfile=ringOutline(w,h,.115,-.101);
  const skin=group("Exterior finish and entry landing",()=>{
    belt(finished,finishedProfile,finishedProfile,-d/2,d/2);
    belt(fascia,finishedProfile,liner,d/2,d/2-.12);
    belt(fascia,finishedProfile,liner,-d/2,-d/2+.12,true);
    model.rounded(paving,0,-.10,d/2+.55,2.8,.20,1.52,.34);
    model.rounded(paving,0,-.30,d/2+1.20,2.34,.21,.75,.23);
    model.rounded(paving,0,-.51,d/2+1.52,2.05,.22,.65,.22);
  });
  function move(part,p,[x,y,z]) {
    part.setEnabled(p>=0);
    if(p<0) return;
    const left=1-smooth(p);
    part.position.set(x*left,y*left,z*left);
  }
  function render(stage,t,foundation,cutaway) {
    root.setEnabled(true);

    move(pads,foundation==="frame" ? (stage===0?t*1.6:1) : -1,[0,.45,0]);
    move(frame,foundation==="frame" ? (stage===0?(t-.36)/.64:1) : -1,[0,1.55,0]);
    move(slab,foundation==="concrete" ? (stage===0?t:1) : -1,[0,.86,0]);
    const timing=[1,2,3,3];
    for(const [ring,parts] of rings.entries()) {
      for(const [index,part] of parts.entries()) {
        const ready=timing[ring];
        const p=stage<ready || (cutaway && ring>=2 && index!==0) ? -1
          : stage>ready ? 1 : (t-index*.10-(ring===3?.30:0))/(ring>=2?.33:.60);
        move(part,p,travel[index]);
      }
    }
    move(partitions,stage<2?-1:stage===2?(t-.22)*1.6:1,[0,2.8,.9]);
    move(glazing,cutaway || stage<4?-1:stage===4?(t-.18)*1.3:1,[0,.35,3.6]);
    move(fixed,stage<4?-1:stage===4?t*1.32:1,[0,1.85,1.05]);
    move(fittings,stage<5?-1:t*1.55,[0,.85,.65]);
    flooring.setEnabled(stage===5 && t>=.28);
    move(furnishings,stage<5?-1:(t-.53)*2.14,[0,.70,.35]);
    move(skin,stage===5 && !cutaway ? (t-.85)/.15 : -1,[0,.34,0]);
  }
  root.setEnabled(false);
  return { render, close:()=>root.setEnabled(false) };
}
