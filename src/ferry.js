import { Curve3 } from "@babylonjs/core/Maths/math.path.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { architecturalModel } from "./architecture-kit.js";
import { applyMaps, makePbr, setArchitecturalGlass } from "./render-materials.js";
import { cityHarbor, ferryRoute, islandHarbor } from "./harbor-sites.js";

const ends=[cityHarbor,islandHarbor];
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

export function makeFerryTour(ui,world,cityAudio,onExit) {
  const points=Curve3.CreateCatmullRomSpline(ferryRoute.map(v=>Vector3.FromArray(v)),40).getPoints();
  const distances=[0];
  for(let i=1;i<points.length;i++) distances.push(distances[i-1]+Vector3.Distance(points[i-1],points[i]));
  const length=distances.at(-1);
  const pose=new Vector3(), forward=new Vector3(), eye=new Vector3(), aim=new Vector3();
  const look=new Vector3(), ahead=new Vector3(), behind=new Vector3(), reveal=new Vector3(18,14.2,-393);
  let ship,wake,foam;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const held=new Set();
  let sailing=false,origin=0,travel=0,speed=0,throttle=1,offset=0,steering=0,clock=0;
  let piloting=false,view=0,lastLabel="",lastReadout="",nextHorn=0;
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  const easeTo=(from,to,dt,rate)=>from+(to-from)*(1-Math.exp(-dt*rate));
  const endpoint=where=>where===0?0:length;

  function sample(distance,result) {
    const d=clamp(distance,0,length);
    let low=1,high=distances.length-1;
    while(low<high){
      const middle=(low+high)>>1;
      if(distances[middle]<d)low=middle+1;else high=middle;
    }
    Vector3.LerpToRef(points[low-1],points[low],(d-distances[low-1])/(distances[low]-distances[low-1]),result);
  }
  function place(distance,direction,leeway=0) {
    sample(distance,pose);
    sample(distance-2.3,behind);
    sample(distance+2.3,ahead);
    ahead.subtractToRef(behind,forward).normalize().scaleInPlace(direction);
    pose.x-=forward.z*leeway;
    pose.z+=forward.x*leeway;
    ship.position.copyFrom(pose);
    ship.rotation.y=Math.atan2(-forward.x,-forward.z)-steering*.085;
    wake.position.copyFrom(pose);
    wake.rotation.y=ship.rotation.y;
  }
  function label(value){
    if(value===lastLabel)return;
    lastLabel=value;
    ui["ferry-status"].textContent=value;
  }
  function render(dt=0) {
    const t=travel/length,direction=origin===0?1:-1;
    place(origin===0?travel:length-travel,direction,offset);
    const lowMotion=reduced.matches;
    ship.rotation.z=lowMotion?0:.011*Math.sin(clock*1.64)+steering*.026;
    ship.position.y=lowMotion?0:.038*Math.sin(clock*1.92)*clamp(speed/5,0,1);
    foam.alpha=.38*clamp(speed/11,0,1);
    if(view === 2 && !lowMotion) {
      eye.set(pose.x+forward.x*4.18,3.24+ship.position.y,pose.z+forward.z*4.18);
      aim.set(pose.x+forward.x*41-forward.z*steering*3,4.4,pose.z+forward.z*41+forward.x*steering*3);
    } else if(view === 1 || lowMotion) {
      eye.set(pose.x+forward.x*6.1,3.89,pose.z+forward.z*6.1);
      aim.set(pose.x+forward.x*32,5.1,pose.z+forward.z*32);
    } else {
      eye.set(pose.x-forward.x*17-forward.z*10,8.35,pose.z-forward.z*17+forward.x*10);
      aim.set(pose.x+forward.x*10,3.0,pose.z+forward.z*10);
      if(origin===0){
        const weight=ease(clamp((t-.36)/.25,0,1))*(1-ease(clamp((t-.79)/.20,0,1)));
        ahead.set(pose.x+21,5.05,pose.z+11);
        Vector3.LerpToRef(eye,ahead,weight*.81,eye);
        Vector3.LerpToRef(aim,reveal,weight*.77,aim);
      }
    }
    const factor=!dt||lowMotion?1:1-Math.exp(-dt*4.1);
    Vector3.LerpToRef(world.camera.position,eye,factor,world.camera.position);
    Vector3.LerpToRef(look,aim,factor,look);
    world.camera.fov=easeTo(world.camera.fov,view===2?.89:view===1?.81:.83,dt||1,5);
    world.camera.setTarget(look);
    world.recenterLight(pose.x,pose.y,pose.z);
    ui["ferry-progress"].value=t;
    const readout = Math.round(speed * 1.94) + " kn" + (piloting ? " · " + Math.round(throttle * 100) + "% power" : "");
    if (readout !== lastReadout) {
      ui["ferry-throttle"].textContent = readout;
      lastReadout = readout;
    }
    cityAudio.frame("ferry", speed, piloting ? throttle : .68);
    label(t>.921 ? "Docking assist" : piloting ? (throttle===0 ? "Engines idle" : "At the helm")
      : t<.13 ? "Leaving the pier" : t>.67 ? ends[1-origin].title+" ahead" : "Crossing the coast");
  }

  function stop(){
    sailing=false;
    held.clear();
    if(wake)wake.setEnabled(false);
    if(ship){ship.rotation.z=0;ship.position.y=0;}
    ui["ferry-panel"].hidden=true;
    ui["ferry-helm"].hidden=true;
    cityAudio.frame();
  }
  function close() {
    if(sailing)place(endpoint(origin),origin===0?1:-1);
    stop();
  }
  function finish(arrived) {
    if(!sailing)return;
    const where=arrived?1-origin:origin;
    const direction=origin===0?1:-1;
    steering=0;
    place(endpoint(where),direction);
    stop();
    onExit(where);
  }
  function pilot(active){
    piloting=active;
    if(!piloting) throttle=1;
    held.clear();
    if (active && !reduced.matches) view=2;
    updateCameraLabel();
    ui["ferry-pilot"].setAttribute("aria-pressed", String(active));
    ui["ferry-pilot"].textContent=active?"Resume guided crossing":"Take the helm";
    ui["ferry-helm"].hidden=!active;
  }
  function adjust(action){
    if(action==="ahead")throttle=clamp(throttle+.12,0,1);
    else if(action==="slow")throttle=clamp(throttle-.12,0,1);
  }
  ui["ferry-arrive"].addEventListener("click",()=>finish(true));
  ui["ferry-cancel"].addEventListener("click",()=>finish(false));
  ui["ferry-pilot"].addEventListener("click",()=>pilot(!piloting));
  function updateCameraLabel() {
    ui["ferry-camera"].textContent = ["Bow view", "Wheelhouse", "Wide view"][view];
  }

  function nextCamera() {
    if (reduced.matches) return;
    view = (view + 1) % 3;
    updateCameraLabel();
  }

  function horn() {
    if (!sailing || clock < nextHorn) return;
    nextHorn = clock + 1.7;
    cityAudio.unlock();
    cityAudio.cue("ferry");
    if (!reduced.matches) ui["ferry-horn"].animate?.([{ opacity: .55 }, { opacity: 1 }], { duration: 330 });
  }

  ui["ferry-camera"].addEventListener("click",nextCamera);
  ui["ferry-horn"].addEventListener("click",horn);
  for(const action of ["ahead","slow","port","starboard"]){
    const button=ui["ferry-"+action];
    button.addEventListener("pointerdown",event=>{
      button.setPointerCapture(event.pointerId);
      held.add(action);
    });
    for(const type of ["pointerup","pointercancel","lostpointercapture"])
      button.addEventListener(type,()=>held.delete(action));
    button.addEventListener("click",()=>adjust(action));
  }
  const code={KeyW:"ahead",ArrowUp:"ahead",KeyS:"slow",ArrowDown:"slow",KeyA:"port",ArrowLeft:"port",KeyD:"starboard",ArrowRight:"starboard"};
  window.addEventListener("keydown",event=>{
    if (!sailing) return;
    if (!event.repeat && event.code === "KeyC") nextCamera();
    if (!event.repeat && event.code === "KeyH") horn();
    const action=code[event.code];
    if(!action||!piloting)return;
    event.preventDefault();
    if(!event.repeat)adjust(action);
    held.add(action);
  });
  window.addEventListener("keyup",event=>held.delete(code[event.code]));
  window.addEventListener("blur",()=>held.clear());
  document.addEventListener("visibilitychange",()=>{if(document.hidden)held.clear();});

  return {
    close,finish,active:()=>sailing,
    open(from){
      ({ship,wake,foam}=world.ferry);
      origin=from;
      travel=0; speed=0; offset=0; steering=0; clock=0; lastLabel="";
      throttle=1;
      view=reduced.matches?1:0;
      nextHorn=0;
      lastReadout="";
      sailing=true;
      pilot(false);
      wake.setEnabled(true);
      ui["ferry-destination"].textContent="Sailing to "+ends[1-origin].title;
      ui["ferry-panel"].hidden=false;
      ui["ferry-camera"].hidden=reduced.matches;
      updateCameraLabel();
      cityAudio.unlock();
      ui["ferry-pilot"].focus({preventScroll:true});
      render();
    },
    frame(dt){
      clock+=dt;
      const slices=Math.max(1,Math.ceil(dt/.025)), step=dt/slices;
      for(let i=0;i<slices;i++){
        const remaining=length-travel;
        const docking=remaining<13;
        if (piloting && !docking) {
          const adjustment = Number(held.has("ahead")) - Number(held.has("slow"));
          throttle = clamp(throttle + adjustment * step * .62, 0, 1);
        }
        const drive=piloting&&!docking?throttle:1;
        const cap=Math.min(13.8,Math.sqrt(6.2*remaining)+.28);
        speed=easeTo(speed,cap*drive,step,speed<cap*drive?1.55:2.85);
        const range=Math.min(5.2,Math.max(0,Math.min(travel-27,remaining-39)*.22));
        const rudder=!piloting||docking?0:(held.has("starboard")?1:0)-(held.has("port")?1:0);
        steering=easeTo(steering,rudder,step,3.1);
        offset=clamp(easeTo(offset,rudder===0?0:offset,step,2.3)+steering*step*2.7,-range,range);
        travel=Math.min(length,travel+speed*step);
      }
      if(travel>=length-.035)finish(true);
      else render(dt);
    },
  };
}
