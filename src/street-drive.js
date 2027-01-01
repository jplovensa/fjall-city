import { Minimap } from "./minimap.js";
import { streetPlaces, roadDistance, makeStreetRouter } from "./street-route.js";
import { addStreetPaint, makeRouteChevrons } from "./street-markings.js";
import { assetRoot } from "./render-materials.js";

const closestPoint = (p,a,b) => {
  const dx=b[0]-a[0], dn=b[1]-a[1];
  const segmentSq=dx*dx+dn*dn;
  const t=segmentSq ? Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dn)/segmentSq)) : 0;
  return [a[0]+t*dx,a[1]+t*dn];
};

export function makeStreetDrive(ui, world, roads, navigation, onStop, visit, junctions) {
  const dialog=ui["street-map-dialog"];
  const makeRoute=makeStreetRouter(navigation);
  const buttons=new Map();
  let map, paint, placeChevrons, target, path=[], rerouteAt=0;
  const view={route:[],destination:null};
  let position=[0,0], yaw=0, speed=0;

  function clear() {
    target=null;
    path=[];
    placeChevrons?.([],0);
    Object.assign(view,{route:[],destination:null});
    ui["street-progress"].textContent="Choose a destination or keep exploring.";
    ui["street-arrive"].hidden=true;
    ui["street-clear"].hidden=true;
  }

  function routeTo(place) {
    const route=makeRoute(position,place.point);
    if (!route) {
      ui["street-message"].textContent="Move onto the road, then try this route again.";
      return;
    }
    path=route;
    target=place;
    ui["street-arrive"].textContent=place.id === "harbor" ? "Go to ferry dock" : "Visit "+place.name;
    rerouteAt=performance.now()+1500;
    if (dialog.open) dialog.close();
    update();
  }

  function buildMap() {
    map=new Minimap(ui["street-map"],roads,[]);
    for (const place of streetPlaces) {
      const card=document.createElement("button");
      card.className="street-place";
      card.type="button";
      const picture=document.createElement("img");
      picture.alt="";
      picture.width=480;
      picture.height=270;
      picture.src=assetRoot+"street/"+place.id+".webp";
      const label=document.createElement("strong");
      label.textContent=place.name;
      const area=document.createElement("small");
      area.textContent=place.area;
      card.append(picture,label,area);
      card.addEventListener("click",()=>routeTo(place));
      ui["street-places"].append(card);
      buttons.set(place.id,card);
    }
  }

  function update() {
    if (!target) return;
    const distance=roadDistance(position,target.point);
    let closest=Infinity, at=0, point=position;
    for (let i=0; i<path.length-1; i++) {
      const projected=closestPoint(position,path[i],path[i+1]);
      const offset=roadDistance(position,projected);
      if (offset<closest) { closest=offset; at=i; point=projected; }
    }
    if (closest>12 && distance>10 && performance.now()>rerouteAt) {
      rerouteAt=performance.now()+1800;
      const next=makeRoute(position,target.point);
      if (next) { path=next; at=0; point=position; }
    }
    const arrived=distance<10;
    view.route=arrived?[]:[point,...path.slice(at+1)];
    view.destination=target.point;
    const remaining=view.route.reduce((total,p,i,list)=>i ? total+roadDistance(p,list[i-1]) : total,0);
    const line=arrived?target.name+" · Arrived":target.name+" · "+Math.round(remaining || distance)+" m";
    if (ui["street-progress"].textContent!==line) ui["street-progress"].textContent=line;
    ui["street-arrive"].hidden=!arrived || Math.abs(speed)>1.6;
    placeChevrons(arrived?[]:path,at+1);
    ui["street-clear"].hidden=false;
  }

  ui["street-close"].addEventListener("click",()=>dialog.close());
  ui["street-clear"].addEventListener("click",clear);
  ui["street-arrive"].addEventListener("click",()=>{ if (target) visit(target.visit); });
  return {
    view,
    start() {
      clear();
      paint ??= addStreetPaint(world.scene, roads, navigation,junctions);
      paint.setEnabled(true);
      placeChevrons ??= makeRouteChevrons(world.scene,navigation);
      ui["street-nav"].hidden=false;
      ui["street-summary"].hidden=false;
    },
    stop() {
      if (dialog.open) dialog.close();
      paint?.setEnabled(false);
      ui["street-nav"].hidden=true;
      ui["street-summary"].hidden=true;
      clear();
    },
    open() {
      if (dialog.open) return;
      if (!map) buildMap();
      for (const [id,button] of buttons) button.setAttribute("aria-pressed",String(target?.id===id));
      map.draw(position[0],-position[1],yaw,{},view,streetPlaces);
      ui["street-message"].textContent="";
      onStop();
      dialog.showModal();
    },
    get openMap() { return dialog.open; },
    get destination() { return target?.id; },
    follow(id) {
      const place=streetPlaces.find(place=>place.id===id);
      if (place) routeTo(place);
    },
    frame(x,z,heading,velocity) {
      position=[x,-z];
      yaw=heading;
      speed=velocity;
      update();
    },
  };
}
