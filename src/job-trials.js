import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder.js";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";

const cardColours = ["Amber", "Teal", "Blue"];
const clamp = value => Math.min(1, Math.max(0, value));

export function makeJobTrials(ui, scene, camera) {
  const panel = ui["trial-panel"], meter = ui["trial-meter"], fill = ui["trial-fill"];
  const warning = ui["trial-warning"], cargoPanel = ui["job-cargo"];
  const slider = ui["trial-slider"], cards = ui["trial-cards"];
  const direction = new Vector3(), toward = new Vector3(), localForward = Vector3.Forward(scene.useRightHandedSystem);
  let trial, cargo, cardOrder;

  function prop(name, mesh, rgb, emissive = false) {
    const mat = new StandardMaterial(name, scene);
    mat.diffuseColor = Color3.FromArray(rgb);
    if (emissive) mat.emissiveColor = Color3.FromArray(rgb).scale(.75);
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.setEnabled(false);
    return mesh;
  }

  const subject = prop("Focus target", CreateSphere("Job sightline", { diameter: .12, segments: 10 }, scene), [1, .66, .15], true);
  const moving = prop("Panel specimen", CreateBox("Job specimen", { width: .76, height: .54, depth: .065 }, scene), [.59, .85, .76]);
  const reference = prop("Alignment frame", CreateBox("Job reference", { width: .78, height: .57, depth: .07 }, scene), [.98, .65, .20], true);
  const caseMesh = prop("Cargo case", CreateBox("Job cargo case", { width: .38, height: .21, depth: .24 }, scene), [.45, .32, .18]);
  caseMesh.renderingGroupId = 2;
  subject.renderingGroupId = 2;
  reference.material.wireframe = true;
  moving.renderingGroupId = reference.renderingGroupId = 2;

  function clearTrial() {
    trial = null;
    panel.hidden = true;
    ui["trial-crosshair"].hidden = true;
    warning.textContent = "";
    for (const mesh of [subject, moving, reference]) mesh.setEnabled(false);
  }

  function reset() {
    clearTrial();
    cargo = null;
    cargoPanel.hidden = true;
    caseMesh.setEnabled(false);
    cardOrder = null;
  }

  function complete() {
    const done = trial.done;
    clearTrial();
    done();
  }

  function syncAlignment() {
    moving.rotation.y = trial.yaw + (Number(slider.value) - 50) * .035;
  }

  function start(config, viewTarget, done, penalty) {
    clearTrial();
    trial = { ...config, done, penalty, time: 0, hit: 0, lock: 0 };
    panel.hidden = false;
    panel.dataset.type = config.type;
    ui["trial-title"].textContent = config.title;
    meter.hidden = config.type === "card" || config.type === "align";
    ui["trial-slider-wrap"].hidden = config.type !== "align";
    cards.hidden = config.type !== "card";
    ui["trial-submit"].hidden = config.type === "card";
    ui["trial-submit"].disabled = config.type === "aim";
    fill.style.width = "0%";
    meter.style.removeProperty("--window-start");
    meter.style.removeProperty("--window-end");
    ui["trial-dial"].style.left = "0%";

    if (config.type === "aim") {
      trial.subjects = config.subjects ?? [viewTarget];
      ui["trial-crosshair"].hidden = false;
      subject.position.set(...trial.subjects[0]);
      subject.setEnabled(true);
      ui["trial-submit"].textContent = "Capture";
      ui["trial-info"].textContent = "Drag to frame the amber dot and hold it in the centre.";
    } else if (config.type === "pulse") {
      meter.style.setProperty("--window-start", `${config.window[0] * 100}%`);
      meter.style.setProperty("--window-end", `${config.window[1] * 100}%`);
      ui["trial-submit"].textContent = "Lock cycle";
      ui["trial-info"].textContent = "Lock three cycles inside the amber band.";
    } else if (config.type === "align") {
      camera.getDirectionToRef(localForward, direction);
      trial.yaw = Math.atan2(direction.x, direction.z);
      const x = camera.position.x + Math.sin(trial.yaw) * 1.12;
      const z = camera.position.z + Math.cos(trial.yaw) * 1.12;
      moving.position.set(x, camera.position.y - .17, z);
      reference.position.copyFrom(moving.position);
      moving.setEnabled(true);
      reference.setEnabled(true);
      reference.rotation.y = trial.yaw + (config.target - 50) * .035;
      slider.value = 50;
      syncAlignment();
      ui["trial-submit"].textContent = "Test fit";
      ui["trial-info"].textContent = "Rotate the specimen until it fits the amber outline.";
    } else {
      ui["trial-info"].textContent = "Use the card assigned at the access desk. A wrong card costs 8 seconds.";
    }
  }

  function take(config, position) {
    cargo = { label: config.label, integrity: 100, ...position };
    cargoPanel.hidden = false;
    caseMesh.setEnabled(true);
    cargoPanel.textContent = config.label + " · 100%";
  }

  function finishCarry() {
    if (!cargo) return 0;
    const penalty = Math.round((100 - cargo.integrity) / 4);
    cargo = null;
    cargoPanel.hidden = true;
    caseMesh.setEnabled(false);
    return penalty;
  }

  function issueCards() {
    const first = Math.floor(Math.random() * cardColours.length);
    cardOrder = [first, (first + 1 + Math.floor(Math.random() * 2)) % cardColours.length];
    return cardOrder.map(index => cardColours[index]);
  }

  function submit(card) {
    if (!trial) return;
    if (trial.type === "aim") {
      if (trial.lock < trial.hold) return;
      if (++trial.hit >= trial.subjects.length) complete();
      else {
        trial.lock = 0;
        subject.position.set(...trial.subjects[trial.hit]);
        ui["trial-submit"].disabled = true;
        warning.textContent = "Captured. Frame the next sightline.";
      }
    } else if (trial.type === "pulse") {
      const phase = trial.time / trial.period % 1;
      if (phase < trial.window[0] || phase > trial.window[1]) {
        trial.penalty(3);
        warning.textContent = "Outside the calibration band. Try the next sweep.";
      } else if (++trial.hit === trial.hits) complete();
      else warning.textContent = `${trial.hit}/${trial.hits} cycles locked.`;
      if (trial) trial.time = 0;
    } else if (trial.type === "align") {
      if (Math.abs(Number(slider.value) - trial.target) <= trial.tolerance) complete();
      else {
        trial.penalty(3);
        warning.textContent = "The edges are still offset. Adjust and test the fit again.";
      }
    } else if (card === cardOrder[trial.suite]) complete();
    else if (Number.isInteger(card)) {
      trial.penalty(2, 8);
      warning.textContent = "Access denied · 8 seconds lost.";
    }
  }

  function frame(dt, position) {
    if (cargo) {
      const speed = Math.hypot(position.x - cargo.x, position.z - cargo.z) / Math.max(.001, dt);
      const turn = Math.abs(Math.atan2(Math.sin(position.heading - cargo.heading), Math.cos(position.heading - cargo.heading)));
      const strain = Math.max(0, speed - 2.05) * 21 + (speed > 1.15 && turn > 1.65 * dt ? 15 : 0);
      cargo.integrity = Math.max(0, cargo.integrity - strain * dt);
      Object.assign(cargo, position);
      camera.getDirectionToRef(localForward, direction);
      const angle = Math.atan2(direction.x, direction.z);
      caseMesh.rotation.y = angle;
      caseMesh.position.set(camera.position.x + direction.x * .62, camera.position.y + direction.y * .62 - .31,
        camera.position.z + direction.z * .62);
      cargoPanel.textContent = `${cargo.label} · ${Math.ceil(cargo.integrity)}% · Walk to protect it`;
    }
    if (!trial) return;
    trial.time += dt;
    if (trial.type === "aim") {
      camera.getDirectionToRef(localForward, direction);
      subject.position.subtractToRef(camera.position, toward);
      toward.normalize();
      const centred = Vector3.Dot(toward, direction) >= .997;
      trial.lock = centred ? Math.min(trial.hold, trial.lock + dt) : Math.max(0, trial.lock - dt * 2.8);
      fill.style.width = `${clamp(trial.lock / trial.hold) * 100}%`;
      ui["trial-submit"].disabled = trial.lock < trial.hold;
    } else if (trial.type === "pulse") {
      ui["trial-dial"].style.left = `${(trial.time / trial.period % 1) * 100}%`;
    }
  }

  ui["trial-submit"].addEventListener("click", () => submit());
  slider.addEventListener("input", () => { if (trial?.type === "align") syncAlignment(); });
  [...cards.children].forEach((button, index) => button.addEventListener("click", () => submit(index)));
  return { start, reset, frame, submit, take, finishCarry, issueCards, active: () => Boolean(trial),
    movementLocked: () => Boolean(trial && trial.type !== "aim"), cargoDamaged: () => cargo?.integrity === 0 };
}
