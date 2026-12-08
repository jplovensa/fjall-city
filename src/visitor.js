import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";

import { makeJoystick } from "./joystick.js";

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const HEIGHT = 1.66;
const LOOK_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyQ", "KeyE"]);
const MOVE_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ShiftLeft", "ShiftRight"]);

export function makeVisitor(ui, world, { loadZone, groundAt, isVisiting, isOnJob, movementLocked }) {
  const camera = world.camera, canvas = ui.city;
  const pressed = new Set(), pointers = new Map();
  const target = new Vector3();
  const stick = makeJoystick(ui["walk-stick"]);
  let entry, start, zone, inspect;
  let moveMode = "orbit";
  let walkRequest = 0;
  let heading = 0, pitch = 0, azimuth = 0, elevation = 0, radius = 0;
  let near = 3, far = 120;
  let x = 0, ground = 0, eye = 0, z = 0;
  let forwardInput=0,sideInput=0,pendingLookX=0,pendingLookY=0,zoomTarget;

  function display(message = "") {
    ui["visit-orbit"].setAttribute("aria-pressed", String(moveMode === "orbit"));
    ui["visit-walk"].setAttribute("aria-pressed", String(moveMode !== "orbit"));
    ui["visit-status"].textContent = message;
    ui["visit-status"].hidden = !message;
    ui["visit-hint"].textContent = moveMode === "walk"
      ? (matchMedia("(pointer: coarse)").matches ? "Use the joystick to walk. Drag the view to look around." : "WASD to walk · Drag to look · Esc for orbit")
      : "Drag to orbit · Scroll or pinch to zoom";
    ui["walk-stick"].hidden = moveMode !== "walk";
    ui["mobile-walk"].textContent = moveMode === "walk" ? "Orbit" : "Walk";
    ui["mobile-walk"].setAttribute("aria-pressed", String(moveMode === "walk"));
    ui["mobile-walk"].disabled = moveMode === "loading";
    ui["walk-reticle"].hidden = moveMode !== "walk";
    ui["visit-zoom"].hidden = moveMode !== "orbit";
    ui["visit-reset"].disabled = moveMode === "loading";
  }

  function clearInput() {
    pressed.clear();
    pointers.clear();
    stick.reset();
    forwardInput=sideInput=pendingLookX=pendingLookY=0;
  }

  function orbit() {
    moveMode = "orbit";
    walkRequest++;
    clearInput();
    const offset = entry.from.subtract(entry.centre);
    const size = offset.length() * (canvas.clientWidth < canvas.clientHeight ? entry.portraitDistance ?? 1 : 1);
    azimuth = Math.atan2(offset.x, offset.z);
    elevation = Math.atan2(offset.y, Math.hypot(offset.x, offset.z));
    radius=zoomTarget=size;
    near = Math.max(2, size * .27);
    far = Math.max(13, size * 2.35);
    display();
    drawOrbit(0);
  }

  function viewFov(fallback) {
    return entry?.portraitFov && canvas.clientWidth < canvas.clientHeight ? entry.portraitFov : fallback;
  }

  function drawOrbit(dt) {
    const direction = (pressed.has("ArrowRight") || pressed.has("KeyD")) - (pressed.has("ArrowLeft") || pressed.has("KeyA"));
    const tilt = (pressed.has("ArrowUp") || pressed.has("KeyW")) - (pressed.has("ArrowDown") || pressed.has("KeyS"));
    const blend=1-Math.exp(-dt*25);
    const dx=pendingLookX*blend,dy=pendingLookY*blend;
    pendingLookX-=dx;
    pendingLookY-=dy;
    azimuth+=direction*dt*1.10-dx*.007;
    elevation=clamp(elevation+tilt*dt*1.10+dy*.005,-.10,1.40);
    radius+=(zoomTarget-radius)*blend;
    const level = radius * Math.cos(elevation);
    const centre = entry.centre;
    const px = centre.x + Math.sin(azimuth) * level;
    const pz = centre.z + Math.cos(azimuth) * level;
    const height = zone?.ground(px, pz, centre.y + 1.1) ?? groundAt(px, pz);
    const py = centre.y + Math.sin(elevation) * radius;
    camera.position.set(px, height == null ? Math.max(.7, py) : Math.max(height + .9, py), pz);
    camera.fov = viewFov(entry.fov);
    if (entry.desktopOffset && canvas.clientWidth >= 900) {
      // Keep exhibit lettering clear of the desktop tour controls.
      const framing = target.copyFrom(centre);
      framing.x -= Math.cos(azimuth)*radius*entry.desktopOffset;
      framing.z += Math.sin(azimuth)*radius*entry.desktopOffset;
      camera.setTarget(framing);
    } else camera.setTarget(centre);
    if(inspect && moveMode==="orbit")world.focusInspection(Vector3.Distance(camera.position,centre));
  }

  async function walk() {
    const request = ++walkRequest;
    moveMode = "loading";
    clearInput();
    display("Preparing this walkthrough…");
    try {
      const ready = await loadZone(start.zone);
      if (request !== walkRequest || !isVisiting()) return;
      const feet = ready.start(start.feet);
      zone = ready;
      x = feet.x;
      z = feet.z;
      ground = feet.y;
      eye = ground + HEIGHT;
      heading = Math.atan2(start.look[0] - x, start.look[1] - z);
      pitch = start.targetHeight == null ? 0 : Math.atan2(start.targetHeight - eye,
        Math.hypot(start.look[0] - x, start.look[1] - z));
      moveMode = "walk";
      display();
      drawWalk(0);
      return true;
    } catch (error) {
      if (request !== walkRequest || !isVisiting()) return;
      orbit();
      display(error.message);
    }
  }

  function moveTo(a, b) {
    const floor = zone.sample(a, b, ground);
    if (floor === null) return false;
    x = a;
    z = b;
    ground = floor;
    return true;
  }

  function drawWalk(dt) {
    const advance=(pressed.has("KeyW")||pressed.has("ArrowUp"))-(pressed.has("KeyS")||pressed.has("ArrowDown"))-stick.y;
    const strafe=pressed.has("KeyD")-pressed.has("KeyA")+stick.x;
    const blend=1-Math.exp(-dt*24);
    forwardInput+=(advance-forwardInput)*blend;
    sideInput+=(strafe-sideInput)*blend;
    const f=Math.abs(forwardInput)<.008?0:forwardInput;
    const r=Math.abs(sideInput)<.008?0:sideInput;
    const dxLook=pendingLookX*blend,dyLook=pendingLookY*blend;
    pendingLookX-=dxLook;
    pendingLookY-=dyLook;
    heading-=dxLook*.0054;
    pitch=clamp(pitch-dyLook*.005,-1.12,1.10);
    const turn = (pressed.has("KeyQ") || pressed.has("ArrowLeft")) - (pressed.has("KeyE") || pressed.has("ArrowRight"));
    heading += turn * dt * 1.50;
    if ((f || r) && !movementLocked()) {
      const speed = pressed.has("ShiftLeft") || pressed.has("ShiftRight") ? 3.15 : 1.83;
      // At low frame rates, short substeps prevent tunnelling through narrow walls.
      const slices = Math.max(1, Math.ceil(dt / .025));
      const pace = dt * speed / (Math.max(1, Math.hypot(f, r)) * slices);
      const dx = (f * Math.sin(heading) - r * Math.cos(heading)) * pace;
      const dz = (f * Math.cos(heading) + r * Math.sin(heading)) * pace;
      for (let k = 0; k < slices; k++) {
        if (!moveTo(x + dx, z + dz)) {
          if (dx) moveTo(x + dx, z);
          if (dz) moveTo(x, z + dz);
        }
      }
    }
    eye = dt ? eye + (ground + HEIGHT - eye) * (1 - Math.exp(-dt * 13)) : ground + HEIGHT;
    camera.position.set(x, eye, z);
    camera.fov = viewFov(entry?.walkFov ?? .94);
    const forward = Math.cos(pitch);
    target.set(x + Math.sin(heading) * forward * 10, eye + Math.sin(pitch) * 10, z + Math.cos(heading) * forward * 10);
    camera.setTarget(target);
  }

  function zoom(factor) {
    if (moveMode === "orbit") zoomTarget=clamp(zoomTarget*factor,near,far);
  }

  function restore() {
    if (moveMode === "walk") walk();
    else orbit();
  }

  ui["visit-orbit"].addEventListener("click", orbit);
  ui["visit-walk"].addEventListener("click", walk);
  ui["visit-reset"].addEventListener("click", restore);
  ui["visit-closer"].addEventListener("click", () => zoom(.81));
  ui["visit-farther"].addEventListener("click", () => zoom(1.23));
  canvas.addEventListener("wheel", (event) => {
    if (!isVisiting() || moveMode !== "orbit") return;
    event.preventDefault();
    zoom(Math.exp(clamp(event.deltaY, -220, 220) * .0023));
  }, { passive: false });
  canvas.addEventListener("pointerdown", (event) => {
    if (!isVisiting() || moveMode === "loading" || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
  });
  canvas.addEventListener("pointermove", (event) => {
    const old = pointers.get(event.pointerId);
    if (!old || !isVisiting()) return;
    const dx = event.clientX - old[0], dy = event.clientY - old[1];
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
    if (pointers.size === 2 && moveMode === "orbit") {
      const second = [...pointers].find(([id]) => id !== event.pointerId)[1];
      const a = Math.hypot(old[0] - second[0], old[1] - second[1]);
      const b = Math.hypot(event.clientX - second[0], event.clientY - second[1]);
      if (a > 8 && b > 8) zoom(a / b);
      return;
    }
    if (pointers.size !== 1) return;
    if(moveMode==="walk"||moveMode==="orbit"){
      pendingLookX+=dx;
      pendingLookY+=dy;
    }
  });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
    canvas.addEventListener(event, (input) => pointers.delete(input.pointerId));
  }
  window.addEventListener("keydown", (event) => {
    if (!isVisiting()) return;
    if (event.code === "Escape" && moveMode !== "orbit" && !isOnJob()) { orbit(); return; }
    if (event.code === "Equal" || event.code === "Minus") {
      zoom(event.code === "Equal" ? .81 : 1.23);
      return;
    }
    if (event.target.closest("select, input") || (!LOOK_KEYS.has(event.code) && !MOVE_KEYS.has(event.code))) return;
    event.preventDefault();
    pressed.add(event.code);
  });
  window.addEventListener("keyup", (event) => pressed.delete(event.code));
  window.addEventListener("blur", clearInput);
  ui["mobile-walk"].addEventListener("click", () => {
    if (moveMode === "walk") orbit();
    else walk();
  });

  return {
    clearInput,
    levelLook() { pitch = 0; drawWalk(0); },
    walkState: () => moveMode === "walk" ? { x, y: ground, z, heading } : null,
    canReach([a, h, b]) {
      if (moveMode !== "walk" || Math.abs(h - ground) > .48 || Math.hypot(x - a, z - b) > 1.25) return false;
      let y = ground;
      for (let step = 1; step <= 8; step++) {
        y = zone.sample(x + (a - x) * step / 8, z + (b - z) * step / 8, y);
        if (y === null) return false;
      }
      return Math.abs(y - h) < .28;
    },
    select(nextEntry, nextStart, retainWalk = moveMode !== "orbit", inspection = false) {
      entry = nextEntry;
      inspect = inspection;
      start = nextStart;
      zone = null;
      orbit();
      if (retainWalk) return walk();
    },
    close() {
      walkRequest++;
      moveMode = "orbit";
      zone = null;
      clearInput();
      ui["visit-status"].hidden = true;
    },
    frame(dt) {
      if (moveMode === "walk") drawWalk(dt);
      else drawOrbit(dt);
      const here = camera.position;
      world.recenterLight(here.x, here.y, here.z);
    },
  };
}
