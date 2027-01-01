import { makeTrafficNetwork } from "./traffic-network.js";
import { makeTowTruck } from "./roadside-tow.js";
import { placeCityTrees } from "./tree-placements.js";
import { makeCityAudio } from "./city-audio.js";
import { makeMultiplayer } from "./street-multiplayer.js";
import { makeStreetTraffic } from "./street-traffic.js";
import { makeStreetDrive } from "./street-drive.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { makeCollectionTour } from "./collection.js";
import { makeGuidedTour } from "./guided-tour.js";
import { makeOpening } from "./opening.js";
import { makeJoystick } from "./joystick.js";
import { Driver, vehicles } from "./driver.js";
import { Minimap } from "./minimap.js";
import { CityNavigation, selectRepairPoint } from "./navigation.js";
import { makeWalkLoader } from "./walk-zones.js";
import { SolarRun, spawn } from "./quest.js";
import { assets, loadWorld, makeWorld } from "./world.js";
import { buildCrowds } from "./crowds.js";
import "@fontsource-variable/inter/wght.css";
import "./style.css";

const ui = Object.fromEntries([...document.querySelectorAll("[id]")].map((el) => [el.id, el]));
document.documentElement.style.setProperty("--poster", `url("${assets}solar-courtyard.jpg")`);
const keys = new Set();
const driveStick = makeJoystick(ui["drive-stick"]);
const cityAudio = makeCityAudio(ui["city-sound"]);
const blockedKeys = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"]);
const quest = new SolarRun();
const driver = new Driver();
const player = new Vector3();
const facing = new Vector3();
const target = new Vector3();
const cameraGoal = new Vector3();
const aim = new Vector3();
const input = { forward: false, back: false, left: false, right: false, brake: false };
let navigation, world, content, minimap, collectionTour, guidedTour, updateCrowds, street, multiplayer, traffic;
let streetDriving = false;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const compactDriveView = matchMedia("(max-width: 670px)");
let mode = "menu";
let vehicle = "gt";
let driving = true;
let cockpit = false;
let wideDrive = false, impactShake = 0, nextImpact = 0, nextHorn = 0, feedbackUntil = 0;
let walkYaw = 0;
let driftScore = 0;
let displayedStep = null;
let previousPrompt = "";
let visualTime = 0;
let hudTime = 0;
const simulationStep=1/60;
const vehicleFields=["x","y","z","yaw","speed","steer","spin","pitch","roll"];
const previousVehicle={},renderVehicle={};
const previousPlayer=new Vector3(),renderPlayer=new Vector3();
let previousWalkYaw=0,renderWalkYaw=0;
let accumulator = 0;
let lastFrame, lastMenuRender=0;
let paused = false;
let recovery = null, tow, towTruck, trafficFeedbackUntil=0;
document.body.dataset.view = mode;

const opening=makeOpening(ui,showMenu);

function setMode(next) {
  if (mode === "tour" && next !== "tour") {
    guidedTour?.close();
    collectionTour.close();
  }
  if (mode === "intro" && next !== "intro") opening.stop();
  if(mode!==next){accumulator=0;lastFrame=undefined;lastMenuRender=0;}
  mode = next;
  if(next !== "tour") world.setSheltered(false);
  document.body.dataset.view = mode;
  ui["jobs-link"].hidden = mode !== "tour" && mode !== "play";
  ui["ferry-link"].hidden = mode === "intro";
  ui["city-sound"].hidden = mode !== "play" && mode !== "tour";
  if (mode !== "play") {
    ui["street-feedback"].hidden=true;
    ui["traffic-reaction"].hidden=true;
    closeTow();
  }
}

function hideDriving() {
  if (streetDriving) {
    streetDriving = false;
    street.stop();
    multiplayer.stop();
    traffic.clear();
    delete document.body.dataset.streetDrive;
  }
  for (const name of ["view", "reset", "pause", "hud", "game-controls", "mission"]) ui[name].hidden = true;
  paused = false;
  keys.clear();
  driveStick.reset();
  setPrompt("");
  content.root.setEnabled(false);
  content.gate.setEnabled(false);
}

function showMenu() {
  setMode("menu");
  hideDriving();
  ui.intro.hidden = true;
  ui.tour.hidden = true;
  ui.launch.hidden = false;
  ui["guided-start"].hidden = false;
  ui["collection-link"].hidden = true;
  ui["launch-kicker"].textContent = "The Fjäll Group collection";
  ui["launch-title"].textContent = "Fjäll City";
  ui["launch-copy"].textContent = "Walk through the villa collection, compare Drop Pod layouts and see how Fjäll materials are made.";
  ui.start.textContent = "Start The Solar Run";
  for (const item of [ui.explore, ui["materials-link"], ui.start, ui.roam, ui.garage, ui["replay-intro"]]) item.hidden = false;
  collectionTour.renderMenu();
}

function showTour(site, position) {
  setMode("tour");
  hideDriving();
  ui.launch.hidden = true;
  ui.intro.hidden = true;
  ui.tour.hidden = false;
  ui["collection-link"].hidden = true;
  if (position) position();
  else collectionTour.show(typeof site === "string" ? site : undefined);
}

function playIntro(autoplay=false) {
  setMode("intro");
  hideDriving();
  ui.launch.hidden = true;
  ui.tour.hidden = true;
  ui["collection-link"].hidden = true;
  ui.intro.hidden = false;
  opening.start(autoplay);
}

function setPrompt(message) {
  if (message === previousPrompt) return;
  previousPrompt = message;
  ui.prompt.textContent = message;
  ui.prompt.hidden = !message;
}

function placeAt(point, toward) {
  const [x, north] = point;
  const yaw = Math.atan2(toward[0] - x, north - toward[1]);
  driver.place(x, -north, yaw, navigation);
  player.set(driver.x, driver.y + 1.68, driver.z);
  walkYaw = driver.yaw;
  driving = true;
  updateTouchMode();
  resetMotion();
  content.applyDents(driver.dents);
  content.place(driver);
  updateCamera(1, true);
}

function begin(active) {
  closeTow();
  vehicle = document.querySelector('input[name="vehicle"]:checked').value;
  content.setVehicle(vehicle);
  ui["vehicle-name"].textContent = vehicles[vehicle].label;
  quest.reset(active);
  if (streetDriving) {
    street.stop();
    multiplayer.stop();
    traffic.clear();
  }
  streetDriving = !active;
  if (streetDriving) {
    document.body.dataset.streetDrive = "";
    street.start();
  } else delete document.body.dataset.streetDrive;
  recovery = [spawn, minimap.route[0][1]];
  setMode("play");
  paused = false;
  world.camera.fov = streetDriving ? .95 : .89;
  content.root.setEnabled(true);
  ui["collection-link"].hidden = false;
  ui.tour.hidden = true;
  ui.intro.hidden = true;
  ui.pause.setAttribute("aria-label", "Pause game");
  driftScore = 0;
  wideDrive = false;
  impactShake = 0;
  displayedStep = null;
  placeAt(...recovery);
  setCockpit(false);
  setPrompt("");
  keys.clear();
  driveStick.reset();
  ui.launch.hidden = true;
  for (const name of ["view", "reset", "pause", "hud", "game-controls"]) ui[name].hidden = false;
  ui.mission.hidden = !active;
  ui.mission.classList.remove("details-open");
  ui["objective-toggle"].setAttribute("aria-expanded", "false");
  updateHud();
}

function closeTow() {
  tow=undefined;
  towTruck?.hide();
  ui["tow-status"].hidden=true;
  ui["tow-transition"].hidden=true;
  ui.reset.disabled=false;
}

function recover() {
  if (mode !== "play" || paused || tow) return;
  if (streetDriving && driver.damage>0) {
    const stop=selectRepairPoint(minimap.route,navigation,driver,
      (x,z)=>multiplayer.clearAt(x,z) && traffic.clearAt(x,z));
    if (stop) {
      keys.clear();
      driveStick.reset();
      tow={...stop,elapsed:0,transferred:false,damage:driver.damage,dents:driver.dents};
      ui["tow-stage"].textContent="Tow truck dispatched";
      ui["tow-progress"].value=0;
      ui["tow-status"].hidden=false;
      ui["traffic-reaction"].hidden=true;
      ui["street-feedback"].hidden=true;
      ui.reset.disabled=true;
      return;
    }
  }
  repairAt(...recovery);
}

function repairAt(point,toward) {
  placeAt(point,toward);
  keys.clear();
  driveStick.reset();
  nextImpact=0;
  impactShake=0;
  ui["street-feedback"].hidden=true;
  setCockpit(cockpit);
  updateHud();
}

function advanceTow(dt) {
  const time=tow.elapsed+=dt;
  ui["tow-progress"].value=Math.min(1,time/3.8);
  if (time>=1.2 && time<2.1 && !reduceMotion.matches) {
    ui["tow-transition"].hidden=false;
    ui["tow-transition"].style.opacity=String(Math.min(1,Math.max(0,
      time<1.6 ? (time-1.2)/.40 : (2.1-time)/.50)));
  } else ui["tow-transition"].hidden=true;
  if (time>=1.58 && !tow.transferred) {
    tow.transferred=true;
    if (!towTruck) towTruck=makeTowTruck(world.scene);
    // Reposition at the nearest clear roadside stop and retain damage until the repair is complete.
    placeAt(tow.point,tow.toward);
    driver.dents=tow.dents;
    driver.damage=tow.damage;
    content.applyDents(driver.dents);
    setCockpit(false);
    ui["tow-stage"].textContent="At the roadside. Repairing the car…";
  }
  if (tow.transferred) {
    const y=navigation.roadHeight(tow.x,tow.z);
    towTruck.show(tow.x,y,tow.z,tow.yaw,time);
    const {camera}=world;
    const sin=Math.sin(tow.yaw),cos=Math.cos(tow.yaw);
    const lastDent=[...tow.dents.values()].at(-1);
    const side=Math.sign(lastDent?.x)||1;
    const end=lastDent?.z<0 ? -1 : 1;
    cameraGoal.set(driver.x+sin*end*3.0+cos*side*3.3,driver.y+2.04,
      driver.z+cos*end*3.0-sin*side*3.3);
    target.set(driver.x+sin*.75,driver.y+.74,driver.z+cos*.75);
    const blend=reduceMotion.matches?1:1-Math.exp(-dt*5);
    Vector3.LerpToRef(camera.position,cameraGoal,blend,camera.position);
    Vector3.LerpToRef(aim,target,blend,aim);
    camera.setTarget(aim);
    world.recenterLight(camera.position.x,camera.position.y,camera.position.z);
  }
  if (time>=3.8) {
    const {point,toward}=tow;
    closeTow();
    repairAt(point,toward);
    streetFeedback("Repaired · Ready to drive");
  }
}

function setCockpit(active) {
  cockpit = active;
  content.setCockpit(driving && cockpit && mode === "play");
  ui.view.firstChild.nodeValue = cockpit ? "Close chase " : wideDrive ? "Driver view " : streetDriving ? "Wide chase " : "Cockpit ";
  ui.view.setAttribute("aria-pressed", String(cockpit));
  ui.view.hidden = !driving || paused || mode !== "play";
  if (mode === "play") {resetMotion();updateCamera(1,true);}
}

function nextCamera() {
  if (!streetDriving || cockpit) {
    wideDrive = false;
    setCockpit(!cockpit);
  } else if (wideDrive) {
    wideDrive = false;
    setCockpit(true);
  } else {
    wideDrive = true;
    setCockpit(false);
  }
}

function streetFeedback(message) {
  ui["street-feedback"].textContent = message;
  ui["street-feedback"].hidden = false;
  feedbackUntil = performance.now() + 1800;
}

function streetHorn() {
  const now = performance.now();
  if (now < nextHorn || mode !== "play" || !driving || !streetDriving || paused || tow) return;
  nextHorn = now + 600;
  cityAudio.unlock();
  cityAudio.cue(vehicle);
  multiplayer.horn();
  if (!multiplayer.connected) traffic.reactToHorn(driver);
  if (world.crowdWave?.(driver)) streetFeedback("A visitor waved back");
}

function modal(title, description, action) {
  ui["launch-kicker"].textContent = quest.active ? "The Solar Run" : "Street Drive";
  ui["launch-title"].textContent = title;
  ui["launch-copy"].textContent = description;
  ui.start.textContent = action;
  ui.start.hidden = false;
  ui.explore.hidden = true;
  ui["guided-start"].hidden = true;
  ui["replay-intro"].hidden = true;
  ui.garage.hidden = paused;
  ui.roam.hidden = paused;
  ui.load.hidden = true;
  ui.launch.hidden = false;
  ui["game-controls"].hidden = true;
  setPrompt("");
}

function pause() {
  if (mode !== "play") return;
  paused = !paused;
  keys.clear();
  driveStick.reset();
  ui.pause.setAttribute("aria-label", paused ? "Resume game" : "Pause game");
  if (paused) modal("Paused", streetDriving ? "Your drive is paused." : "The mission clock is stopped.", "Resume");
  else {
    ui.launch.hidden = true;
    ui["game-controls"].hidden = false;
  }
  ui.reset.hidden = paused;
  setCockpit(cockpit);
}

function end() {
  setMode("result");
  const won = quest.status === "complete";
  const remaining = Math.ceil(quest.remaining);
  modal(won ? "Kit delivered" : "Time’s up",
    won ? `Solara Tide has the commissioning kit. ${remaining}s to spare · ${Math.floor(driftScore)} drift points.`
      : "The handover started before the kit arrived. Run the route again from Arrival Boulevard.",
    won ? "Replay the run" : "Retry the run");
  for (const name of ["mission", "reset", "view", "pause"]) ui[name].hidden = true;
  content.gate.setEnabled(false);
  content.setCockpit(false);
  keys.clear();
  driveStick.reset();
}

function interact() {
  if (mode !== "play" || paused || tow) return;
  if (streetDriving && !ui["street-arrive"].hidden) {
    ui["street-arrive"].click();
    return;
  }
  const x = driving ? driver.x : player.x;
  const z = driving ? driver.z : player.z;
  const waypoint = quest.current;
  if (quest.interact(x, z, driving ? driver.speed : 0)) {
    if (quest.current) recovery = [waypoint.point, minimap.route[quest.index][1]];
    if (quest.status === "complete") end();
    return;
  }
  if (!driving && Math.hypot(player.x - driver.x, player.z - driver.z) < 3.1) {
    driving = true;
    updateTouchMode();
    setCockpit(cockpit);
  } else if (driving && Math.abs(driver.speed) < 2) {
    const x = driver.x + Math.cos(driver.yaw) * 1.55;
    const z = driver.z - Math.sin(driver.yaw) * 1.55;
    const ground = navigation.walkHeight(x, z, driver.y + .7);
    if (ground === null || navigation.blocksWalking(x, ground, z)) return;
    player.set(x, ground + 1.68, z);
    driver.speed = 0;
    walkYaw = driver.yaw;
    driving = false;
    updateTouchMode();
    setCockpit(cockpit);
  }
}

function updateTouchMode() {
  driveStick.reset();
  ui["game-controls"].dataset.control = driving ? "drive" : "walk";
  ui["drive-stick"].setAttribute("aria-label", driving ? (streetDriving ? "Steering joystick" : "Drive joystick") : "Walk and turn joystick");
  ui["stick-hint"].textContent = driving ? (streetDriving ? "Steer" : "Drive · Steer") : "Walk · Turn";
}

function walk(dt) {
  walkYaw += (input.left - input.right) * dt * 1.65;
  const speed = (input.forward - input.back) * (keys.has("ShiftLeft") ? 5.4 : 3.3);
  const x = player.x + Math.sin(walkYaw) * speed * dt;
  const z = player.z + Math.cos(walkYaw) * speed * dt;
  const terrain = navigation.walkHeight(x, z, player.y - 1.1);
  if (terrain === null || terrain < player.y - 2.5 || navigation.blocksWalking(x, terrain, z)) return;
  player.set(x, terrain + 1.68, z);
}

function updateCamera(dt, snap = false) {
  const { camera } = world;
  const car=snap?driver:renderVehicle;
  const walker=snap?player:renderPlayer;
  const yaw=driving?car.yaw:snap?walkYaw:renderWalkYaw;
  facing.set(Math.sin(yaw), 0, Math.cos(yaw));
  let incidentFraming=0;
  if (driving) {
    if (cockpit) {
      cameraGoal.set(car.x + Math.cos(yaw) * -.37, car.y + 1.29, car.z - Math.sin(yaw) * -.37);
      target.copyFrom(cameraGoal).addInPlace(facing.scale(70));
      target.y -= streetDriving ? 2.4 + (reduceMotion.matches ? 0 : car.pitch * 21) : 3.5;
    } else {
      const distance = (streetDriving ? (wideDrive ? 9.7 : 5.3) : 6.5) + Math.max(0, car.speed) * .073;
      cameraGoal.set(car.x - facing.x * distance, car.y + (streetDriving ? (wideDrive ? 4.25 : 2.56) : 3.25), car.z - facing.z * distance);
      const slope = navigation.walkHeight(cameraGoal.x, cameraGoal.z);
      if (slope !== null) cameraGoal.y = Math.max(cameraGoal.y, slope + 1.7);
      target.set(car.x + facing.x * 5.8, car.y + 1.0, car.z + facing.z * 5.8);
      const witness=streetDriving && compactDriveView.matches && traffic?.focus;
      if (witness && Math.abs(car.speed)<2.2) {
        const dx=witness.x-car.x,dz=witness.z-car.z;
        if (dx*facing.x+dz*facing.z>0 && dx*dx+dz*dz<165) {
          const weight=.40*(1-Math.abs(car.speed)/2.2);
          target.x+=(witness.x-target.x)*weight;
          target.z+=(witness.z-target.z)*weight;
          target.y+=(witness.y+1.07-target.y)*weight;
          incidentFraming=weight*.26;
        }
      }
    }
  } else {
    cameraGoal.copyFrom(walker);
    target.copyFrom(walker).addInPlace(facing.scale(50));
    target.y -= 3;
  }
  if (streetDriving && driving && !reduceMotion.matches && impactShake > .002) {
    cameraGoal.y += Math.sin(visualTime * 49) * impactShake;
  }
  const fov = streetDriving && driving ? (cockpit ? .88 : wideDrive ? .93 : .92)
    + incidentFraming + (reduceMotion.matches ? 0 : Math.min(.08, Math.abs(car.speed) * .004)) : .89;
  camera.fov += (fov - camera.fov) * (snap ? 1 : 1 - Math.exp(-dt * 4));
  const factor = snap || !driving || cockpit ? 1 : 1 - Math.exp(-dt * 11);
  Vector3.LerpToRef(camera.position, cameraGoal, factor, camera.position);
  Vector3.LerpToRef(aim, target, factor, aim);
  camera.setTarget(aim);
  world.recenterLight(camera.position.x,camera.position.y,camera.position.z);
}

function updateHud() {
  const x = driving ? driver.x : player.x;
  const z = driving ? driver.z : player.z;
  const waypoint = quest.current;
  if (waypoint !== displayedStep) {
    displayedStep = waypoint;
    content.gate.setEnabled(Boolean(waypoint));
    if (waypoint) {
      const [gx, north] = waypoint.point;
      content.gate.position.set(gx, navigation.roadHeight(gx, -north) + .11, -north);
      const outbound = quest.index < 3;
      ui.stage.textContent = outbound ? "PICKUP · 01 / 02" : "DELIVERY · 02 / 02";
      ui.objective.textContent = waypoint.title || (outbound ? "Drive to Fjäll Hall" : "Drive to Solara Tide");
      ui.instruction.textContent = waypoint.interact
        ? "Stop in the marker, then use E or tap USE."
        : "Follow the next waypoint on the minimap.";
    }
  }
  const distance = quest.distance(x, z);
  const seconds = Math.ceil(quest.remaining);
  ui.timer.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  ui.distance.textContent = waypoint ? `${waypoint.district} · ${Math.round(distance)} m` : "";
  ui.district.textContent = waypoint?.district || (streetDriving && driving && !driver.onRoad ? "Off-road" : "Fjäll City");
  ui.readout.hidden = !driving;
  ui.speed.textContent = String(Math.round(Math.abs(driver.speed) * 3.6)).padStart(2, "0");
  ui.drift.querySelector("strong").textContent = String(Math.floor(driftScore));
  const damage=ui["vehicle-damage"];
  damage.hidden=!streetDriving || driver.damage===0;
  ui.reset.firstChild.nodeValue=streetDriving && driver.damage>0 ? "Tow & repair " : "Recover ";
  if (!damage.hidden) {
    const label=driver.disabled ? "Disabled · Tow & repair" : Math.round(driver.damage*100)+"% damage";
    if (damage.textContent!==label) damage.textContent=label;
  }
  if (streetDriving) street.frame(x,z,driving ? driver.yaw : walkYaw,driving ? driver.speed : 0);
  minimap.draw(x, z, driving ? driver.yaw : walkYaw, quest, streetDriving ? street.view : undefined);
  const canInteract = waypoint?.interact && distance < 7 && Math.abs(driver.speed) < 2;
  const nearCar = !driving && Math.hypot(player.x - driver.x, player.z - driver.z) < 3.1;
  setPrompt(canInteract ? "E / USE · " + waypoint.title : nearCar ? "E / USE · Enter vehicle" : "");
}

function simulate(dt) {
  const stickThrottle = streetDriving && driving ? 0 : driveStick.y;
  input.forward = keys.has("KeyW") || keys.has("ArrowUp") ? 1 : Math.max(0, -stickThrottle);
  input.back = keys.has("KeyS") || keys.has("ArrowDown") ? 1 : Math.max(0, stickThrottle);
  input.left = keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : Math.max(0, -driveStick.x);
  input.right = keys.has("KeyD") || keys.has("ArrowRight") ? 1 : Math.max(0, driveStick.x);
  input.brake = keys.has("Space");
  if (driving) {
    driftScore += driver.step(dt, input, navigation, vehicles[vehicle], streetDriving);
    if (streetDriving) {
      if (multiplayer.connected) multiplayer.collide(driver, navigation);
      else traffic.collide(driver);
      const now = performance.now();
      if (driver.impact > 2.1 && now >= nextImpact) {
        nextImpact = now + 620;
        driver.takeDamage();
        if (driver.hitPoint) content.applyDents(driver.dents);
        impactShake = Math.min(.24, driver.impact*.015);
        const kind=driver.impactKind;
        cityAudio.cue(kind==="tree" ? "trunk" : driver.impact>8 && kind!=="terrain" ? "crash" : "bump",
          { volume:Math.min(1.55,.48+driver.impact*.071) });
        if (driver.impact > 4.2) {
          const collision=kind==="tree" ? "Tree impact" : kind==="structure" ? "Structure hit"
            : kind==="vehicle" ? "Car contact" : "Terrain edge";
          streetFeedback(collision + (driver.disabled ? " · Vehicle disabled" : " · Tow & repair"));
        }
      }
    }
  } else walk(dt);
  quest.update(dt, driving ? driver.x : player.x, driving ? driver.z : player.z, driving);
  if (quest.status === "failed") end();
}

function captureMotion(){
  for(const key of vehicleFields)previousVehicle[key]=driver[key];
  previousPlayer.copyFrom(player);
  previousWalkYaw=walkYaw;
}

function resetMotion(){
  accumulator=0;
  captureMotion();
}

function frame() {
  if(document.hidden){lastFrame=undefined;return;}
  if(mode==="intro"){opening.frame();return;}
  const now=performance.now();
  const elapsed=lastFrame===undefined?simulationStep:(now-lastFrame)/1000;
  lastFrame=now;
  const dt=Math.min(elapsed,.10);
  const inMotion=mode==="tour"||(mode==="play"&&!paused);
  visualTime+=dt;
  impactShake *= Math.exp(-dt * 8);
  if (!ui["street-feedback"].hidden && now >= feedbackUntil) ui["street-feedback"].hidden = true;
  if (!ui["traffic-reaction"].hidden && now>=trafficFeedbackUntil) ui["traffic-reaction"].hidden=true;
  content.updateWater(visualTime);
  world.updateLight(dt);
  if (mode==="play" && tow) {
    if (!paused) advanceTow(dt);
  } else if(mode==="play"&&!paused&&!street.openMap&&!multiplayer.isOpen){
    accumulator+=dt;
    while(accumulator>=simulationStep&&mode==="play"){
      captureMotion();
      accumulator-=simulationStep;
      simulate(simulationStep);
    }
    const alpha=Math.max(0,accumulator/simulationStep);
    for(const key of vehicleFields){
      const delta=driver[key]-previousVehicle[key];
      renderVehicle[key]=previousVehicle[key]+alpha*(key==="yaw"?Math.atan2(Math.sin(delta),Math.cos(delta)):delta);
    }
    Vector3.LerpToRef(previousPlayer,player,alpha,renderPlayer);
    renderWalkYaw=previousWalkYaw+alpha*(walkYaw-previousWalkYaw);
    content.place(renderVehicle);
    updateCamera(dt);
    hudTime+=dt;
    if(mode==="play"&&hudTime>=.1){
      updateHud();
      hudTime=0;
    }
  }else if(mode==="tour"){
    collectionTour.renderTour(dt,Math.min(elapsed,.30));
  }

  if (mode==="play" && streetDriving) {
    if (!paused && !street.openMap && !multiplayer.isOpen) traffic.frame(dt,driver,!multiplayer.connected,!tow);
    multiplayer.frame(dt,driver,vehicle);
  }
  if (mode === "play" && streetDriving && driving && !paused && !tow && !street.openMap && !multiplayer.isOpen) {
    const slip = Math.abs(Math.atan2(Math.sin(driver.yaw - driver.travelYaw), Math.cos(driver.yaw - driver.travelYaw)));
    cityAudio.frame(vehicle, driver.speed, driver.disabled ? 0 : input.forward*(1-driver.damage), Math.min(1, slip * Math.abs(driver.speed) * .24), !driver.onRoad);
  } else if (mode !== "tour" || ui["ferry-panel"].hidden) cityAudio.frame();
  content.showCrashSmoke(mode==="play" && streetDriving && driver.disabled,driver,paused);
  world.updateZoneStreaming(dt,mode==="play"&&!paused);
  if(!inMotion&&now-lastMenuRender<32)return;
  lastMenuRender=now;
  content.updateVegetation();
  const onFoot=(mode==="tour"&&!ui["walk-reticle"].hidden)||(mode==="play"&&!paused&&!driving);
  if(inMotion)updateCrowds(dt,onFoot);
  // Keep menu throttling from influencing adaptive quality or enabling the
  // depth pass while a play session is paused.
  world.updateRendering(inMotion?elapsed:0,dt,mode!=="tour"||onFoot);
  world.scene.render();
}

function load(url, method) {
  return fetch(url).then((response) => {
    if (!response.ok) throw new Error("Asset failed to load: " + url);
    return response[method]();
  });
}

function connectControls() {
  ui["objective-toggle"].addEventListener("click", () => {
    const button = ui["objective-toggle"];
    const expanded = button.getAttribute("aria-expanded") === "true";
    button.setAttribute("aria-expanded", String(!expanded));
    ui.mission.classList.toggle("details-open", !expanded);
  });
  ui.home.addEventListener("click", showMenu);
  ui.explore.addEventListener("click", () => showTour());
  ui["guided-start"].addEventListener("click", () => guidedTour.start());
  ui["drop-pods-link"].addEventListener("click", () => showTour("drop-pods"));
  ui["materials-link"].addEventListener("click", () => showTour("lab"));
  const openJobs = () => {
    if (mode !== "tour") showTour();
    collectionTour.openJobs();
  };
  ui["jobs-open"].addEventListener("click", openJobs);
  ui["ferry-link"].addEventListener("click",()=>{
    if(mode!=="tour") showTour("harbor");
    collectionTour.openFerry();
  });
  ui["jobs-link"].addEventListener("click", openJobs);
  ui["collection-link"].addEventListener("click", showTour);
  ui["replay-intro"].addEventListener("click",()=>playIntro());
  ui["skip-intro"].addEventListener("click", () => {
    showMenu();
    ui["guided-start"].focus();
  });
  ui.start.addEventListener("click", () => paused ? pause() : begin(true));
  ui.roam.addEventListener("click", () => begin(false));
  ui["street-nav"].addEventListener("click", () => { if (!paused && !tow) street.open(); });
  ui["street-online"].addEventListener("click", () => { if (!paused && !tow) multiplayer.open(); });
  ui.view.addEventListener("click", nextCamera);
  ui["street-local-horn"].addEventListener("click", streetHorn);
  ui.reset.addEventListener("click", recover);
  ui.pause.addEventListener("click", pause);
  document.querySelector('[data-action="interact"]').addEventListener("click", interact);
  window.addEventListener("keydown", (event) => {
    if (event.code === "KeyN" && !event.repeat && !ui["city-sound"].hidden
        && !event.target.closest("input, textarea")) cityAudio.toggle();
    if (mode === "intro" && event.code === "Escape") {
      showMenu();
      return;
    }
    if (mode !== "play" || tow || street.openMap || multiplayer.isOpen) return;
    if (event.code === "KeyM" && streetDriving && !paused && !event.repeat) {
      street.open();
      return;
    }
    if (blockedKeys.has(event.code) && !paused && !event.target.closest("button")) event.preventDefault();
    if (event.repeat) return;
    if (event.code === "Escape") { pause(); return; }
    if (paused || (event.code === "Space" && event.target.closest("button"))) return;
    keys.add(event.code);
    if (event.code === "KeyE") interact();
    if (event.code === "KeyC" && driving) nextCamera();
    if (event.code === "KeyR") recover();
    if (event.code === "KeyH") streetHorn();
  });
  window.addEventListener("keyup", (event) => keys.delete(event.code));
  window.addEventListener("blur", () => keys.clear());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && mode === "play" && !paused) pause();
  });
  for (const button of document.querySelectorAll("[data-key]")) {
    const code = button.dataset.key;
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      keys.add(code);
    });
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
      button.addEventListener(event, () => keys.delete(code));
    }
  }
}

try {
  if (!("WebGL2RenderingContext" in window)) throw new Error("WebGL 2 is unavailable");
  world = makeWorld(ui.city);
  window.addEventListener("resize", world.resize);
  const result = await Promise.all([
    loadWorld(world, (event) => {
      if (event.lengthComputable) ui.load.textContent = event.loaded < event.total
        ? `Loading city geometry · ${Math.round(event.loaded / event.total * 100)}%`
        : "Preparing the city…";
    }),
    load(assets + "navigation.bin", "arrayBuffer"),
    load(assets + "road-map.json", "json"),
    load(assets + "solar-run-route.json", "json"),
    load(assets + "driving-walls.bin", "arrayBuffer"),
    load(assets + "planting.json", "json"),
  ]);
  [content] = result;
  navigation = new CityNavigation(result[1],result[4]);
  world.trees=placeCityTrees(result[5],navigation);
  navigation.addVehicleTrees(world.trees);
  minimap = new Minimap(ui.map, result[2], result[3]);
  const streetNetwork=makeTrafficNetwork(result[2]);
  traffic = makeStreetTraffic(navigation,content,streetNetwork,(car,line,honk=true)=>{
    if (tow) return;
    const dx=car.x-driver.x,dz=car.z-driver.z;
    const distance=Math.hypot(dx,dz);
    if (distance>=40) return;
    const pan=(dx*Math.cos(driver.yaw)-dz*Math.sin(driver.yaw))/Math.max(1,distance);
    if (honk) cityAudio.cue("driver-honk",{volume:.80*(1-distance/48),pan});
    const notice=ui["traffic-reaction"];
    notice.textContent=line;
    notice.hidden=false;
    trafficFeedbackUntil=performance.now()+2200;
  },stop=>world.createRoadsideDriver(stop),world.lowDetail?5:9);
  const clearDriveInput=()=>{
    keys.clear();
    driveStick.reset();
    accumulator=0;
    resetMotion();
  };
  street = makeStreetDrive(ui,world,result[2],navigation,clearDriveInput,site=>{
    showTour(site);
    if (site === "harbor") collectionTour.openFerry();
  },streetNetwork.junctions);
  multiplayer = makeMultiplayer(ui,world,content,clearDriveInput,street,cityAudio,players=>{
    if (!driving || Math.hypot(driver.x-spawn[0],driver.z+spawn[1])>2) return;
    const exitRoad=minimap.route[0];
    const freeSlot=exitRoad.slice(0,10).findIndex(([x,north])=>
      players.every(peer=>Math.hypot(peer.x-x,peer.z+north)>5.2));
    if (freeSlot>0) {
      placeAt(exitRoad[freeSlot],exitRoad[freeSlot+1]);
      updateHud();
    }
  });
  content.setVehicle(vehicle);
  driver.place(spawn[0], -spawn[1], -2.65, navigation);
  content.place(driver);
  quest.reset(false);
  const loadZone = makeWalkLoader(navigation, assets, (x,z)=>world.coastalTerrain?.(x,z));
  updateCrowds = buildCrowds(world, navigation, loadZone);
  world.streetVehicleObstruction=(next,position,offset)=>{
    if (mode!=="play" || !streetDriving || Math.abs(driver.y-position.y+offset)>1.25) return false;
    const sin=Math.sin(driver.yaw),cos=Math.cos(driver.yaw);
    const distance=(x,z)=>{
      const dx=x-driver.x,dz=z-driver.z;
      const along=Math.max(-1.35,Math.min(1.35,dx*sin+dz*cos));
      return (dx-sin*along)**2+(dz-cos*along)**2;
    };
    const target=distance(next.x,next.z);
    return target<1.52 && target<=distance(position.x,position.z)+1e-5;
  };
  navigation.streetPeople=visit=>{
    world.streetPeople(visit);
    if (mode==="play" && !driving) visit(player,1.68);
  };
  collectionTour = makeCollectionTour(ui, world, {
    loadZone,
    cityAudio,
    groundAt: (x, z) => navigation.walkHeight(x, z),
    isVisiting: () => mode === "tour",
    onFerryExit: where => guidedTour?.ferryExit(where),
  });
  guidedTour = makeGuidedTour(ui, collectionTour, position => showTour(undefined, position), showMenu);
  connectControls();
  ui.load.textContent = "Preparing textures and lighting…";
  await world.scene.whenReadyAsync();
  world.scene.render();
  document.body.classList.add("ready");
  ui.explore.disabled = false;
  ui["guided-start"].disabled = false;
  ui["jobs-open"].disabled = false;
  ui["ferry-link"].disabled = false;
  ui["materials-link"].disabled = false;
  ui["drop-pods-link"].disabled = false;
  ui.load.hidden = true;
  const params = new URLSearchParams(location.search);
  const labLink = params.get("lab");
  const visitLink = params.get("visit");
  if (!guidedTour.openLink(params)) {
    if (visitLink === "drop-pods") {
      showTour("drop-pods");
      if (params.get("assembly") === "1") collectionTour.openPodAssembly();
    } else if (visitLink === "landmark") showTour("coastal-estate");
    else if (["hall","coastal-estate","coastal-hills","harbor","bridge","office","factory"].includes(visitLink)) {
      showTour(visitLink);
      if (visitLink === "factory" && params.get("assembly") === "1") collectionTour.openExhibit("assembly");
    }
    else if (labLink === "ror" || labLink === "bemmels") {
      showTour("lab");
      collectionTour.openMaterial(labLink);
    } else if (labLink === "visit") showTour("lab");
    else if (params.get("drive") === "street") {
      begin(false);
      if (params.has("room")) multiplayer.open(params.get("room"));
    }
    else if(opening.shouldAutoplay())playIntro(true);
    else showMenu();
  }
  world.engine.runRenderLoop(frame);
  requestAnimationFrame(()=>world.startBackground(()=>mode!=="intro"));
} catch (error) {
  world?.engine.dispose();
  document.body.classList.add("failed");
  ui.explore.textContent = "Reload city";
  ui.explore.disabled = false;
  ui.explore.addEventListener("click", () => location.reload());
  ui.load.textContent = "The city couldn’t load. Reload in a browser with WebGL enabled.";
  console.error(error);
}
