import { harborViews, hills, hillViews } from "./harbor-sites.js";
import { makeFerryTour } from "./ferry.js";
import { bridgeViews, civicViews } from "./district-sites.js";
import { coastalPoint, coastalViews } from "./coastal-estate-site.js";
import { ribbonEstatePlans } from "./ribbon-estate-plans.js";
import { makePodAssemblyTour } from "./drop-pod-assembly-tour.js";
import { pods, podPoint, podRooms, podFinishes, podFront } from "./drop-pod-site.js";
import { makeLabConversations } from "./lab-conversations.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { visitStarts } from "./visit-starts.js";
import { makeVisitor } from "./visitor.js";
import { makeFactoryExhibit } from "./factory-exhibit.js";
import { makeBuildingJobs } from "./job-play.js";
import { makeMaterialsLabTour } from "./materials-lab-tour.js";
import { materialLab, specimenBays } from "./materials-lab-site.js";
import { veilPoint } from "./veil-site.js";
import { campus, campusPoint } from "./campus-site.js";
import { showroomPointAt, showroomRooms, solaraSites } from "./showroom-sites.js";

const shot = (label, from, to, centre, fov = .82) => ({
  label, from: Vector3.FromArray(from), to: Vector3.FromArray(to),
  centre: Vector3.FromArray(centre), fov,
});

const roomShots = id => showroomRooms[id].map(room => ({
  ...shot(room.label, showroomPointAt(id, room.eye), showroomPointAt(id, room.eye),
    showroomPointAt(id, room.target), .91),
  group: id,
  inspection: !/exterior|aerial|overview/i.test(room.label),
}));

const campusShots = id => campus[id].rooms.map(([label, eye, target]) =>
  shot(label,campusPoint(id,eye),campusPoint(id,eye),campusPoint(id,target),.87));

const districtShots = views => views.map(({label,eye,target,description,desktopOffset,fov=.86,portraitFov=1.12,portraitDistance,group,title,interior}) => ({
  ...shot(label,eye,eye,target,fov), portraitFov, portraitDistance, description, desktopOffset, group, title, interior,
}));

export const collection = [
  {
    id: "hall", title: "Fjäll City Hall", category: "Fjäll Knowledge",
    description: "Orbit the 360° dome, then step beneath the oculus to explore how Fjäll designs, makes and assembles its building systems.",
    views: districtShots(civicViews),
  },
  {
    id: "coastal-estate", title: "Coastal Ribbon Estate", category: "Fjäll Group bespoke estate",
    description: "Choose a residence to walk through its living room, kitchen, bedroom and bathroom behind the curved ribbon façades.",
    views: districtShots(coastalViews),
  },
  {
    id:"harbor",title:"Fjäll Harbor",category:"Main city ferry terminal",
    description:"Walk down to the quay and take the ferry to Ribbon Pier.",
    views:districtShots(harborViews),
  },
  {
    id:"coastal-hills",title:"Coastal Hills Villas",category:"Coastal Ribbon Estate",
    description:"Choose a villa to explore its living room, kitchen, bedroom and bathroom. The promenade connects all eight villas.",
    views:districtShots(hillViews),
  },
  {
    id: "bridge", title: "Lagoon Bridge Station", category: "EPS + lightweight steel",
    description: "Walk the lagoon crossing and inspect an enlarged deck section at the bridge station.",
    views: districtShots(bridgeViews).map(view=>({...view,inspection:view.label==="Hybrid cutaway"})),
  },
  {
    id: "shelter", title: "Shelter of Sky", category: "Signature villa",
    description: "A low roof frames open sky and shaded living spaces in the to Breathe collection.",
    views: roomShots("shelter"),
  },
  {
    id: "veil", title: "Veil of Light", category: "Signature villa",
    description: "Layered screens and glass filter daylight across the villa’s private outdoor rooms.",
    views: [
      shot("Villa exterior", [31, 16.8, 87], [29, 15, 83], [16, 10.6, 67], .78),
      shot("Entrance", veilPoint([-38.0, 2.5, 4.9]), veilPoint([-39.2, 2.15, 3.2]), veilPoint([-40.05, 2.0, -.7]), .9),
      shot("Living room", veilPoint([-42.25,1.72,-4.4]), veilPoint([-41.9,1.7,-4.55]), veilPoint([-39.35,.98,-6.35]), .94),
      shot("Dining and kitchen", veilPoint([-41.65,1.65,-4.55]), veilPoint([-41.25,1.65,-4.45]), veilPoint([-38.5,.98,-1.7]), .94),
      shot("Stair and loft", veilPoint([-42.1,4.60,-3.1]), veilPoint([-41.8,4.6,-3.15]), veilPoint([-38.7,3.9,-5.1]), .94),
    ],
  },
  {
    id: "forest", title: "Forest Sanctuary", category: "Hospitality",
    description: "A collection of resort pavilions set into a wooded slope, with paths linking the buildings.",
    views: roomShots("forest"),
  },
  {
    id: "solara", title: "Solara Tide", category: "Waterfront villas",
    description: "The family estate sits above a coastal neighbourhood of one- and two-bedroom villas.",
    views: solaraSites.flatMap(roomShots),
  },
  {
    id: "drop-pods", title: "Drop Pod Villas", category: "Modular villas",
    views: pods.flatMap(pod => podRooms(pod).map(({label, eye, target, walkFov, portraitFov}) => ({
      ...shot(label, podPoint(pod,eye), podPoint(pod,eye), podPoint(pod,target), walkFov ?? .89),
      group: pod.id,
      walkFov,
      portraitFov,
      inspection: label!=="Veranda",
      description: pod.copy,
    }))),
  },
  {
    id: "factory", title: "Fjäll Group EPS Factory", category: "Factory concept",
    description: "Follow GX-100 from EPS bead receiving through reinforced layup and pressing, then inspect a sample and see how the panels are joined.",
    views: [
      { ...shot("Exterior", [176,18.6,139], [170,17.3,145], [141,12.3,165], .86),
        description: "A teal and bronze entrance elevation with a daylight ribbon, recessed loading canopy and roof-mounted solar panels." },
      { ...shot("Production floor", [139, 11.0, 155.5], [135, 10.8, 156.0], [118, 10, 158.8], .94),
        description: "Follow bead handling, block moulding, board cutting and the GX-100 layup and press station." },
      { ...shot("Material bench", [137.0, 9.82, 170.30], [135.9, 9.61, 171.7], [132.9, 8.97, 175.18], .76),
        description: "Look at the exposed EPS core and the facing layers of a GX-100 panel sample." },
      { ...shot("Assembly bay", [132.0, 10.4, 181.0], [131.3, 10.1, 179.0], [126.6, 8.83, 174.2], .85),
        description: "A demonstration bay for showing panel handling, alignment and the finished joint." },
    ],
  },
  {
    id: "lab", title: "Materials Lab", category: "Before you build",
    description: "Walk through the roof and structural exhibits to see how RoR roofing and BEMMELS profiles take shape.",
    views: campusShots("lab"),
  },
  {
    id: "studio", title: "GreenShift Studio", category: "Digital and design",
    description: "Fjäll Group’s digital and design studio brings workstation development, material samples and physical prototypes together.",
    views: campusShots("studio"),
  },
  {
    id: "workers", title: "Workers’ Shelter", category: "Factory campus",
    description: "A shaded break pavilion with cross-ventilation, seating, lockers and a water point beside the factory.",
    views: campusShots("workers"),
  },
  {
    id: "office", title: "Fjäll Group Office", category: "Jakarta office concept",
    description: "A curved bronze screen frames the arrival. Inside, a travertine reception, walnut model gallery and daylit workspaces bring the project journey under one roof.",
    views: campusShots("office"),
  },
];

export function makeCollectionTour(ui, world, actions) {
  let selection = collection[0];
  let view = 0;
  const camera = world.camera;
  const dockIndex=coastalViews.findIndex(view=>view.label==="Ribbon Pier");
  const ferry=makeFerryTour(ui,world,actions.cityAudio,where=>{
    show(where===0?"harbor":"coastal-estate",where===0?1:dockIndex,false,true);
    if (!actions.onFerryExit?.(where)) ui["ferry-link"].focus({preventScroll:true});
  });
  const exhibit = makeFactoryExhibit(ui, world);
  const lab = makeMaterialsLabTour(ui, world);
  const assembly = makePodAssemblyTour(ui,world);
  const conversations=makeLabConversations(ui,world,()=>visitor.clearInput(),openMaterial);
  let nearbyMaterial;
  let finishDemo;
  let coastRequest=0;
  let boarding=false;
  let siteLoad=Promise.resolve();
  const visitor = makeVisitor(ui, world, {
    ...actions,
    loadZone:async id=>{await siteLoad;return actions.loadZone(id);},
    isVisiting: () => actions.isVisiting() && !ferry.active() && !exhibit.active() && !lab.active() && !assembly.active() && !conversations.active() && !jobs.paused(),
    isOnJob: () => jobs.active(),
    movementLocked: () => jobs.movementLocked(),
  });
  const jobs = makeBuildingJobs(ui, world, visitor, {
    isVisiting: actions.isVisiting,
    subject: viewIndex => selection.views[viewIndex].centre.asArray(),
    enter: job => show(job.site, job.start, true),
    returnToTour: () => show(selection.id, view),
    openDemo: (kind, result) => openExhibit(kind, result),
  });
  const pose = (entry, t) => {
    const factor = t * t * (3 - 2 * t);
    camera.position.copyFrom(Vector3.Lerp(entry.from, entry.to, factor));
    camera.fov = entry.fov;
    camera.setTarget(entry.centre);
    world.recenterLight(entry.centre.x, entry.centre.y, entry.centre.z);
  };
  const makeButton = (label, click) => Object.assign(document.createElement("button"), { type: "button", textContent: label, onclick: click });
  const siteButtons = new Map(collection.map((place) => [place.id, makeButton(place.title, () => show(place.id))]));
  ui["site-list"].append(...siteButtons.values());
  const villa = ui["villa-select"];
  const villaOptions={
    solara:[...villa.options].map(({text,value})=>[text,value]),
    "coastal-estate":[["Estate grounds and pier","waterfront"],...ribbonEstatePlans.map(({title,id})=>[title,id])],
    "coastal-hills":[["Promenade and viewpoints","island"],...hills.map(({title,style})=>[title,style])],
  };
  villa.addEventListener("change", () => {
    const index=selection.views.findIndex(entry=>entry.group===villa.value);
    if(index>=0)show(selection.id,index);
  });

  const podMenu = ui["pod-select"];
  const finishMenu = ui["pod-finish"];
  const finishes = new Map(pods.map(pod => [pod.id,pod.finish]));
  podMenu.append(...pods.map(pod => new Option(pod.title,pod.id)));
  finishMenu.append(...podFinishes.map(([key,label]) => new Option(label,key)));
  podMenu.addEventListener("change", () => show("drop-pods", selection.views.findIndex(entry => entry.group === podMenu.value)));
  finishMenu.addEventListener("change", () => {
    const pod = selection.views[view].group;
    finishes.set(pod,finishMenu.value);
    world.setPodFinish?.(pod,finishMenu.value);
  });

  function mobilePanel(panel) {
    ui.tour.dataset.panel = panel;
    ui["mobile-views"].setAttribute("aria-expanded", String(panel === "views"));
    ui["mobile-places"].setAttribute("aria-expanded", String(panel === "places"));
    visitor.clearInput();
  }
  for (const panel of ["views", "places"]) {
    ui["mobile-" + panel].addEventListener("click", () =>
      mobilePanel(ui.tour.dataset.panel === panel ? "" : panel));
  }
  for (const id of ["mobile-walk", "visit-walk", "visit-orbit"]) {
    ui[id].addEventListener("click", () => mobilePanel(""));
  }

  function focus(active) {
    ui.tour.dataset.focus=active?"true":"false";
    ui["focus-view"].setAttribute("aria-pressed",String(active));
    ui["focus-view"].textContent=active?"Show controls":"Focus view";
  }
  ui["focus-view"].addEventListener("click",()=>focus(ui.tour.dataset.focus!=="true"));

  function show(id = selection.id, index = id==="factory"?2:0, isJob = false, walk = isJob) {
    const next = collection.find((entry) => entry.id === id);
    if (!next?.views[index]) return;
    const entry=next.views[index];
    finishDemo = undefined;
    if(ferry.active()) ferry.close();
    exhibit.close();
    lab.close();
    assembly.close();
    conversations.close();
    nearbyMaterial = undefined;
    ui["lab-near"].hidden = true;
    mobilePanel("");
    ui["mobile-tour-bar"].hidden = false;
    ui["collection-dock"].hidden = false;
    ui["tour-description"].hidden = false;
    ui["focus-view"].hidden = isJob || !["harbor","coastal-estate","coastal-hills","drop-pods","bridge","factory"].includes(id);
    if(id!==selection.id) focus(false);
    ui.tour.dataset.closeup=String(Boolean(entry.interior)||(id==="drop-pods"&&entry.label!=="Veranda")||(id==="bridge"&&index===2));
    world.setSheltered(Boolean(entry.interior)||(id==="drop-pods"&&entry.label!=="Veranda") || id==="factory"&&index!==0);
    ui["factory-actions"].hidden = id !== "factory";
    ui["lab-actions"].hidden = id !== "lab";
    ui["place-job"].hidden = ["lab","drop-pods","bridge","coastal-estate","harbor","coastal-hills"].includes(id);
    ui["harbor-actions"].hidden = !["harbor","coastal-estate","coastal-hills"].includes(id);
    ui["ferry-cross"].hidden = id==="coastal-hills";
    ui["ferry-cross"].textContent = id==="harbor" ? "Board ferry to Ribbon Pier" : "Board ferry to Fjäll Harbor";
    ui["hill-link"].hidden = id!=="coastal-estate";
    ui["ribbon-pier-link"].hidden = id==="harbor" || (id==="coastal-estate" && index===dockIndex);
    ui["mobile-board"].hidden = id!=="harbor" && !(id==="coastal-estate" && index===dockIndex);
    ui["bridge-actions"].hidden = id !== "bridge" || index !== 2;
    if (ui["bridge-actions"].hidden) setBridgeDisplay(false);
    const selectedGroup = entry.group;
    villa.hidden = !villaOptions[id];
    if(!villa.hidden){
      if(villa.dataset.site!==id){
        villa.replaceChildren(...villaOptions[id].map(([label,value])=>new Option(label,value)));
        villa.setAttribute("aria-label",id==="solara"?"Solara Tide villa type":id==="coastal-estate"?"Choose an estate residence":"Choose a hillside villa");
        villa.dataset.site=id;
      }
      villa.value=selectedGroup;
    }
    ui["pod-controls"].hidden = id !== "drop-pods";
    if (id === "drop-pods") {
      const pod = pods.find(item => item.id === selectedGroup);
      podMenu.value = pod.id;
      finishMenu.value = finishes.get(pod.id);
      ui["pod-area"].textContent = pod.area + " m² interior" + (pod.balcony ? " · " + pod.balcony + " m² balcony" : "");
    }
    ui.tour.dataset.place = id;
    selection = next;
    view = index;
    const selected = selection.views[view];
    ui["tour-title"].textContent = selected.title ?? selection.title;
    ui["tour-type"].textContent = selection.category;
    ui["tour-copy"].textContent = selected.description ?? selection.description;
    for (const [key, button] of siteButtons) button.setAttribute("aria-pressed", String(key === id));
    const choices = ui["tour-views"];
    const currentGroup = selectedGroup ?? id;
    if (choices.dataset.group !== currentGroup) {
      choices.dataset.group = currentGroup;
      choices.replaceChildren(...selection.views.flatMap((entry, n) => {
        if (selectedGroup && entry.group !== selectedGroup) return [];
        const button = makeButton(entry.label, () => show(id, n));
        button.dataset.view = n;
        return [button];
      }));
    }
    for (const button of choices.children) {
      button.setAttribute("aria-pressed", String(Number(button.dataset.view) === view));
    }
    const inspection=selected.inspection || (id==="veil"&&index>0);
    const request=++coastRequest;
    world.setDetailSite(id,selectedGroup);
    const ready=world.siteReady(id,selectedGroup);
    siteLoad=world.ensureSite(id,selectedGroup);
    const selectedView=visitor.select(selected,visitStarts[selection.id][index],walk||undefined,inspection);
    if(!ready&&!walk&&!visitor.walkState()){
      ui["visit-status"].hidden=false;
      ui["visit-status"].textContent="Loading "+selection.title+"…";
    }
    siteLoad.then(()=>{
      if(request!==coastRequest)return;
      if(ui["visit-status"].textContent.startsWith("Loading "))ui["visit-status"].hidden=true;
      if(id==="drop-pods")for(const [pod,finish] of finishes)world.setPodFinish(pod,finish);
    }).catch(()=>{
      if(request!==coastRequest)return;
      ui["visit-status"].hidden=false;
      ui["visit-status"].textContent="This area couldn’t load. Select it again to retry.";
    });
    return selectedView;
  }

  function openExhibit(kind, onResult, step) {
    if (!onResult) visitor.close();
    else visitor.clearInput();
    finishDemo = onResult;
    world.setSheltered(true);
    ui["focus-view"].hidden=true;
    ui["tour-description"].hidden = true;
    mobilePanel("");
    ui["mobile-tour-bar"].hidden = true;
    ui["collection-dock"].hidden = true;
    ui["walk-stick"].hidden = true;
    ui["walk-reticle"].hidden = true;
    ui["demo-close"].textContent = onResult ? "Back to job" : "Back to tour";
    exhibit.open(kind,undefined,siteLoad,step);
  }

  function closeExhibit(recorded = false) {
    const callback = finishDemo;
    finishDemo = undefined;
    if (!callback) {
      show(selection.id, view);
      return;
    }
    exhibit.close();
    ui["walk-stick"].hidden = false;
    ui["walk-reticle"].hidden = false;
    visitor.frame(0);
    callback(recorded);
  }

  async function openMaterial(key) {
    if (selection.id !== "lab") return;
    const request=coastRequest;
    try{await siteLoad;}catch{return;}
    if(request!==coastRequest||selection.id!=="lab")return;
    conversations.close();
    visitor.clearInput();
    mobilePanel("");
    ui["tour-description"].hidden = true;
    ui["mobile-tour-bar"].hidden = true;
    ui["collection-dock"].hidden = true;
    ui["walk-stick"].hidden = true;
    ui["walk-reticle"].hidden = true;
    ui["lab-near"].hidden = true;
    lab.open(key);
  }

  function closeMaterial() {
    const key = lab.active();
    show("lab", key === "ror" ? 1 : 2);
  }

  async function openPodAssembly() {
    if (selection.id !== "drop-pods") return;
    const request=coastRequest;
    try{await siteLoad;}catch{return;}
    if(request!==coastRequest||selection.id!=="drop-pods")return;
    mobilePanel("");
    for(const id of ["tour-description","mobile-tour-bar","collection-dock","walk-stick","walk-reticle"]) ui[id].hidden=true;
    assembly.open();
  }
  function closePodAssembly() {
    show(selection.id,view);
    const target=ui["pod-assembly-open"].getClientRects().length ? ui["pod-assembly-open"] : ui["mobile-views"];
    target.focus({preventScroll:true});
  }

  ui["pod-assembly-open"].addEventListener("click",openPodAssembly);
  ui["pod-assembly-close"].addEventListener("click",closePodAssembly);

  function findExhibit() {
    const position = selection.id === "lab" && visitor.walkState();
    const [x,,z] = materialLab.origin;
    const close = position && Object.entries(specimenBays).find(([, [a,,b]]) =>
      Math.hypot(x + a - position.x, z + b - 2.7 - position.z) < 1.6);
    const key = close ? close[0] : undefined;
    if (key === nearbyMaterial) return;
    nearbyMaterial = key;
    ui["lab-near"].hidden = !key;
    if (key) ui["lab-near"].textContent = key === "ror" ? "Inspect RoR roofing" : "Inspect BEMMELS";
  }

  ui["lab-ror"].addEventListener("click",()=>openMaterial("ror"));
  ui["lab-bemmels"].addEventListener("click",()=>openMaterial("bemmels"));
  ui["lab-close"].addEventListener("click",closeMaterial);
  ui["lab-near"].addEventListener("click",()=>{ if (nearbyMaterial) openMaterial(nearbyMaterial); });

  function setBridgeDisplay(open) {
    world.setBridgeExploded?.(open);
    ui["bridge-layer-caption"].hidden=!open;
    ui["bridge-layers"].setAttribute("aria-pressed", String(open));
    ui["bridge-layers"].textContent = open ? "Close deck cutaway" : "Separate deck layers";
  }

  async function boardFerry() {
    if(boarding||ferry.active())return;
    const origin=selection.id==="harbor"?0:1, request=coastRequest;
    boarding=true;
    ui["ferry-cross"].disabled=true;
    ui["mobile-board"].disabled=true;
    try {
      await world.ensureCoast();
    } catch {
      if(request===coastRequest){
        ui["visit-status"].hidden=false;
        ui["visit-status"].textContent="The estate couldn’t load. Board again to retry.";
      }
      return;
    } finally {
      boarding=false;
      ui["ferry-cross"].disabled=false;
      ui["mobile-board"].disabled=false;
    }
    if(request!==coastRequest||!actions.isVisiting())return;
    world.setDetailSite("coastal-estate");
    visitor.close();
    world.setSheltered(false);
    mobilePanel("");
    for(const id of ["tour-description","collection-dock","mobile-tour-bar","walk-stick","walk-reticle","focus-view","bridge-layer-caption"]) ui[id].hidden=true;
    ferry.open(origin);
    return true;
  }
  ui["ferry-cross"].addEventListener("click",boardFerry);
  ui["mobile-board"].addEventListener("click",boardFerry);
  ui["hill-link"].addEventListener("click",()=>show("coastal-hills"));
  ui["ribbon-pier-link"].addEventListener("click",()=>show("coastal-estate",dockIndex));

  ui["bridge-layers"].addEventListener("click", async () => {
    const request=coastRequest;
    try{await siteLoad;}catch{return;}
    if(request===coastRequest)setBridgeDisplay(ui["bridge-layers"].getAttribute("aria-pressed") !== "true");
  });
  ui["demo-quality"].addEventListener("click", () => openExhibit("quality"));
  ui["demo-production"].addEventListener("click", () => openExhibit("production"));
  ui["demo-assembly"].addEventListener("click", () => openExhibit("assembly"));
  ui["demo-close"].addEventListener("click", () => closeExhibit());
  ui["place-job"].addEventListener("click", () => jobs.openPlace(selection.id, selection.views[view].group));
  window.addEventListener("keydown", (event) => {
    if (jobs.paused() || conversations.active() || !actions.isVisiting()) return;
    if (event.code === "KeyE" && !event.repeat && conversations.talk()) {
      event.preventDefault();
      visitor.clearInput();
      return;
    }
    if (event.code === "KeyF" && nearbyMaterial && !event.repeat && !lab.active()) {
      openMaterial(nearbyMaterial);
      return;
    }
    if (event.code !== "Escape") return;
    if (ferry.active()) { ferry.finish(false); return; }
    if (assembly.active()) { closePodAssembly(); return; }
    if (lab.active()) { closeMaterial(); return; }
    if (exhibit.active()) closeExhibit();
    else if (ui.tour.dataset.panel) mobilePanel("");
  });

  return {
    show,
    showAt(id, label, { group, walk } = {}) {
      const place = collection.find(entry => entry.id === id);
      const index = place?.views.findIndex(entry => entry.label === label && (!group || entry.group === group));
      if (index >= 0) show(id, index, false, walk);
    },
    boardFerry,
    openExhibit,
    openFerry(){
      if(ferry.active())return;
      if(selection.id==="coastal-estate" || selection.id==="coastal-hills") show("coastal-estate",dockIndex);
      else show("harbor",1);
      mobilePanel("views");
    },
    openJobs() {
      if(ferry.active())return;
      if (assembly.active()) closePodAssembly();
      conversations.close();
      jobs.openBoard();
    },
    openMaterial,
    openPodAssembly,
    renderMenu() { pose(collection[0].views[0], 0); },
    renderTour(dt, ferryDt=dt) {
      if (jobs.paused() || conversations.active()) return;
      if (ferry.active()) ferry.frame(ferryDt);
      else if (assembly.active()) assembly.frame(dt);
      else if (lab.active()) lab.frame(dt);
      else if (exhibit.active()) exhibit.frame(dt);
      else {
        visitor.frame(dt);
        const state=visitor.walkState();
        if(selection.id==="drop-pods"&&state){
          world.setSheltered(pods.some(pod=>Math.abs(state.x-pod.origin[0])<pod.width/2-.48
            && state.z<pod.origin[2]+podFront(pod) && state.z>pod.origin[2]-pod.depth/2));
        }
        conversations.frame(selection.id === "lab" && Boolean(visitor.walkState()) && !ui.tour.dataset.panel);
        findExhibit();
        jobs.frame(dt);
      }
    },
    close() {
      coastRequest++;
      world.setDetailSite();
      focus(false);
      ui["focus-view"].hidden=true;
      ferry.close();
      jobs.close();
      lab.close();
      assembly.close();
      conversations.close();
      nearbyMaterial = undefined;
      ui["lab-near"].hidden = true;
      finishDemo = undefined;
      exhibit.close();
      visitor.close();
    },
  };
}
