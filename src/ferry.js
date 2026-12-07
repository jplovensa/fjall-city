import { Curve3 } from "@babylonjs/core/Maths/math.path.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { architecturalModel } from "./architecture-kit.js";
import { applyMaps, makePbr, setArchitecturalGlass } from "./render-materials.js";
import { cityHarbor, ferryRoute, islandHarbor } from "./harbor-sites.js";

const ends=[cityHarbor,islandHarbor];
const duration=18;
const ease=t=>t*t*(3-2*t);

export function buildFerry({scene,shadows}) {
  const ship=architecturalModel(scene,shadows,"Fjäll City passenger ferry");
  const p=(name,colour,rough,metal)=>makePbr(scene,name,colour,rough,metal);
  const hull=p("Ferry deep teal hull",[.016,.11,.10],.34,.50);
  const white=p("Ferry warm white superstructure",[.90,.88,.76],.48);
  const rubber=p("Ferry rubber fender",[.042,.048,.041],.80);
  const gold=p("Ferry brushed bronze trim",[.49,.33,.17],.49,.64);
  const teak=applyMaps(p("Ferry teak deck",[.65,.43,.26],.61),"oak",{maps:"dn",normal:.28});
  teak.backFaceCulling=false;
  teak.twoSidedLighting=true;
  const glazing=p("Ferry smoked wheelhouse glass",[.19,.34,.34],.12);
  setArchitecturalGlass(glazing,[.19,.36,.37],.32);
  const red=p("Ferry orange life rings",[.95,.28,.10],.61);
  const lamp=p("Ferry cabin lighting",[.98,.84,.58],.35);
  lamp.emissiveColor.set(.88,.67,.38);
  hull.backFaceCulling=false;
  hull.twoSidedLighting=true;

  const stations=[[-10.4,.10,2.85],[-9.7,1.17,2.64],[-8.3,2.17,2.34],
    [-6.55,2.83,2.05],[-3.7,3.09,1.94],[2.4,3.10,1.94],[7.15,2.93,1.94],[9.25,2.37,2.06],[9.85,1.24,2.15]];
  const outline=stations.map(([z,w,y])=>[w,y,z]);
  function strip(points,material){
    const indices=[];
    for(let i=0;i<stations.length-1;i++)indices.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);
    ship.face(material,points,indices);
  }
  for(const sign of [-1,1]){
    strip(stations.flatMap(([z,w,y])=>[[sign*w,y,z],[sign*w*.84,.28,z+.21]]),hull);
    strip(stations.flatMap(([z,w])=>[[sign*w*.84,.28,z+.21],[sign*w*.57,-.63,z+.33]]),rubber);
    ship.tube(gold,outline.map(([a,b,c])=>[a*sign,b+.008,c]),.043);
    ship.tube(rubber,outline.map(([a,b,c])=>[a*sign,b-.24,c]),.092);
    for(const z of [2.2,6.8]){
      const ring=Array.from({length:26},(_,i)=>{
        const t=i/25*Math.PI*2;
        return [sign*2.44,3.53+.29*Math.cos(t),z+.29*Math.sin(t)];
      });
      ship.tube(red,ring,.055);
    }
    ship.beam(gold,[sign*2.84,2.96,-6.05],[sign*2.84,2.96,8.1],.034);
    for(const z of [-5.9,-3.33,0,2.5,4.77,6.75,8.04]) {
      ship.box(gold,sign*2.85,2.43,z,.046,.98,.052);
    }
    ship.box(white,sign*2.17,2.25,-1.33,.17,.52,7.86);
    for(const z of [-4.36,-2.50,-.64,1.22]){
      ship.box(glazing,sign*2.20,3.12,z,.055,1.33,1.77);
      ship.box(gold,sign*2.24,3.12,z+.922,.088,1.41,.061);
    }
    for(const z of [3.65,5.30,7.05]){
      ship.box(white,sign*1.53,2.24,z,1.37,.42,.52);
      ship.box(teak,sign*1.53,2.49,z,.124,.71,.50);
    }
  }
  hull.twoSidedLighting=true;
  strip(stations.flatMap(([z,w,y])=>[[-w,y,z],[w,y,z]]),teak);
  ship.box(white,0,2.22,-5.42,4.38,.47,.20);
  for(const side of [-1,1])ship.box(glazing,side*1.04,3.13,-5.43,1.99,1.34,.065);
  ship.box(gold,0,3.20,-5.48,.083,1.47,.102);
  ship.box(white,0,3.08,2.58,4.36,2.22,.20);
  ship.box(white,0,3.88,-1.45,4.53,.22,8.28);
  ship.box(lamp,0,3.743,-3.00,3.68,.025,.038);
  ship.box(white,0,4.27,-2.88,2.81,.62,3.92);
  ship.box(glazing,0,4.10,-4.83,2.72,.229,.059);
  ship.box(gold,0,4.99,-1.94,.082,1.46,.091);
  ship.box(white,0,5.51,-1.94,1.74,.072,.14);
  ship.box(lamp,0,5.76,-1.94,.13,.13,.14);
  ship.face(hull,[[-1.24,2.15,9.85],[1.24,2.15,9.85],[1.02,.28,10.06],[-1.02,.28,10.06]],[0,1,2,0,2,3]);
  ship.sign("FJÄLL CITY FERRY","FJÄLL",[],0,3.14,2.70,2.08,.81);
  ship.finish();
  ship.root.position.copyFromFloats(...cityHarbor.berth);

  const wake=architecturalModel(scene,null,"Ferry stern wake");
  const foam=p("Ferry aerated water",[.53,.75,.74],.53);
  foam.alpha=.53;
  foam.backFaceCulling=false;
  for(const s of [-1,1]){
    wake.face(foam,[[s*.60,.032,8.7],[s*2.45,.032,8.8],[s*7.4,.032,24],[s*5.7,.032,24]],[0,1,2,0,2,3]);
    wake.face(foam,[[s*.16,.04,10.0],[s*.73,.04,10.0],[s*2.5,.04,18],[s*1.4,.04,18]],[0,1,2,0,2,3]);
  }
  wake.root.setEnabled(false);
  return {ship:ship.root,wake:wake.root,foam};
}

export function makeFerryTour(ui,world,onExit) {
  const points=Curve3.CreateCatmullRomSpline(ferryRoute.map(v=>Vector3.FromArray(v)),18).getPoints();
  const distances=[0];
  for(let i=1;i<points.length;i++) distances.push(distances[i-1]+Vector3.Distance(points[i-1],points[i]));
  const length=distances.at(-1);
  const pose=new Vector3(), forward=new Vector3(), eye=new Vector3(), aim=new Vector3();
  const {ship,wake,foam}=world.ferry;
  let sailing=false,origin=0,elapsed=0,deckView=false;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");

  function place(distance,direction) {
    const i=Math.max(1,distances.findIndex(n=>n>=distance));
    const a=points[i-1],b=points[i];
    Vector3.LerpToRef(a,b,(distance-distances[i-1])/(distances[i]-distances[i-1]),pose);
    b.subtractToRef(a,forward).normalize().scaleInPlace(direction);
    ship.position.copyFrom(pose);
    ship.rotation.y=Math.atan2(-forward.x,-forward.z);
    wake.position.copyFrom(pose);
    wake.rotation.y=ship.rotation.y;
  }
  function render() {
    const t=Math.min(1,elapsed/duration),direction=origin===0?1:-1;
    const progress=ease(t);
    place(length*(origin===0?progress:1-progress),direction);
    ship.rotation.z=reduced.matches?0:.018*Math.sin(elapsed*2.3);
    ship.position.y=reduced.matches?0:.064*Math.sin(elapsed*2);
    foam.alpha=.53*Math.min(1,t*12,(1-t)*18);
    if(deckView || reduced.matches) {
      eye.set(pose.x+forward.x*5.75,4.82,pose.z+forward.z*5.75);
      aim.set(pose.x+forward.x*30,5.0,pose.z+forward.z*30);
    } else {
      const side=t*.68+.46;
      eye.set(pose.x-forward.x*20-forward.z*side*15,10.7,pose.z-forward.z*20+forward.x*side*15);
      aim.set(pose.x+forward.x*8,2.8,pose.z+forward.z*8);
    }
    world.camera.position.copyFrom(eye);
    world.camera.fov=.88;
    world.camera.setTarget(aim);
    world.recenterLight(pose.x,pose.y,pose.z);
    ui["ferry-progress"].value=t;
    ui["ferry-status"].textContent=t<.18?"Leaving the pier":t>.84?"Approaching the pier":"Crossing the coast";
  }
  function close() {
    if(sailing) place(origin===0?0:length,origin===0?1:-1);
    escape();
  }
  function escape() {
    sailing=false;
    wake.setEnabled(false);
    ui["ferry-panel"].hidden=true;
  }
  function finish(arrived) {
    if(!sailing)return;
    const where=arrived?1-origin:origin;
    place(where===0?0:length,arrived?(origin===0?1:-1):(where===0?1:-1));
    ship.rotation.z=0;
    escape();
    onExit(where);
  }
  ui["ferry-arrive"].addEventListener("click",()=>finish(true));
  ui["ferry-cancel"].addEventListener("click",()=>finish(false));
  ui["ferry-camera"].addEventListener("click",()=>{
    deckView=!deckView;
    ui["ferry-camera"].textContent=deckView?"Wide view":"Bow view";
    render();
  });
  return {
    close,finish,active:()=>sailing,
    open(from){
      origin=from;
      elapsed=0;
      deckView=reduced.matches;
      sailing=true;
      wake.setEnabled(true);
      ui["ferry-destination"].textContent="Sailing to "+ends[1-origin].title;
      ui["ferry-panel"].hidden=false;
      ui["ferry-camera"].hidden=reduced.matches;
      ui["ferry-camera"].textContent=deckView?"Wide view":"Bow view";
      ui["ferry-arrive"].focus({preventScroll:true});
      render();
    },
    frame(dt){
      elapsed+=dt;
      if(elapsed>=duration)finish(true);
      else render();
    },
  };
}
