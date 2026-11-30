import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder.js";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { buildingJobs } from "./building-jobs.js";
import { jobChallenges } from "./job-challenges.js";
import { makeJobTrials } from "./job-trials.js";
import routes from "./job-routes.json" with { type: "json" };

const storageKey = "fjall-city-building-jobs-v1";
const clock = seconds => Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
const distance = (p, [x, y, z]) => Math.hypot(p.x - x, p.y - y, p.z - z);

function checkpoint(scene, guide = false) {
  const name = guide ? "Job route guide" : "Job checkpoint";
  const root = new TransformNode(name, scene);
  const finish = new StandardMaterial("Job marker amber", scene);
  finish.disableLighting = true;
  finish.emissiveColor = new Color3(1, .73, .27);
  const meshes = [CreateTorus(name, { diameter: guide ? .58 : 1.6, thickness: .048, tessellation: 32 }, scene)];
  if (!guide) {
    const pole = CreateCylinder("Job marker", { height: .80, diameterBottom: .06, diameterTop: .025, tessellation: 8 }, scene);
    pole.position.y = .42;
    meshes.push(pole);
  }
  for (const mesh of meshes) {
    mesh.parent = root;
    mesh.material = finish;
    mesh.isPickable = false;
  }
  root.setEnabled(false);
  return root;
}

export function makeBuildingJobs(ui, { scene, camera }, visitor, actions) {
  const trials = makeJobTrials(ui, scene, camera);
  const dialog = ui["job-dialog"];
  const bearing = ui["job-bearing"];
  const marker = checkpoint(scene);
  const waypointMarker = checkpoint(scene, true);
  let best = {};
  try { best = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch {}
  let run;
  let request = 0;

  function button(label, onClick, primary = false) {
    const element = document.createElement("button");
    element.type = "button";
    element.textContent = label;
    element.classList.toggle("primary", primary);
    element.addEventListener("click", onClick);
    return element;
  }

  function panel(type, title, copy, content = [], buttons = []) {
    visitor.clearInput();
    ui["job-dialog-type"].textContent = type;
    ui["job-dialog-title"].textContent = title;
    ui["job-dialog-copy"].textContent = copy;
    ui["job-dialog-content"].replaceChildren(...content);
    ui["job-dialog-actions"].replaceChildren(...buttons);
    if (!dialog.open) dialog.showModal();
  }

  function closeDialog() {
    if (dialog.open) dialog.close();
  }

  function reset() {
    request++;
    run = null;
    trials.reset();
    marker.setEnabled(false);
    waypointMarker.setEnabled(false);
    ui["job-hud"].hidden = true;
    ui["job-action"].hidden = true;
    delete ui.tour.dataset.job;
  }

  function close() {
    reset();
    closeDialog();
  }

  function openBoard() {
    const cards = buildingJobs.map(job => {
      const record = best[job.id];
      const card = button(job.title, () => briefing(job));
      const place = document.createElement("span");
      const title = document.createElement("strong");
      place.textContent = job.place;
      title.textContent = job.title;
      card.replaceChildren(place, title);
      if (record) {
        const result = document.createElement("small");
        result.textContent = `Best ${record.rank} · ${record.score} points`;
        card.append(result);
      }
      return card;
    });
    const grid = document.createElement("div");
    grid.className = "job-grid";
    grid.append(...cards);
    const buttons = run?.status === "active" ? [
      button("Resume job", closeDialog, true),
      button("Quit job", () => { reset(); closeDialog(); actions.returnToTour(); }),
    ] : [];
    const count = buildingJobs.filter(job => best[job.id]).length;
    panel("Fjäll City", "Building jobs", `${count} of ${buildingJobs.length} jobs cleared`, [grid], buttons);
  }

  function briefing(job) {
    const note = document.createElement("p");
    note.textContent = job.deadline ? `Deadline ${clock(job.deadline)}. Look for the amber marker and use F or tap the action to check in.`
      : "Follow the amber marker. Use WASD or the joystick to walk, then press F or tap the action to check in.";
    const label = run?.status === "active" ? "Switch to this job" : "Start job";
    panel(job.place, job.title, job.brief, [note], [
      button(label, () => start(job), true),
      button("All jobs", openBoard),
    ]);
  }

  async function start(job) {
    close();
    run = { job, status: "loading", stage: 0, elapsed: 0, points: 0, penalty: 0, notes: [], ready: false, demo: false };
    const token = ++request;
    ui.tour.dataset.job = "active";
    ui["job-hud"].hidden = false;
    ui["job-stage"].textContent = job.title;
    ui["job-objective"].textContent = "Preparing the job…";
    ui["job-note"].textContent = "";
    ui["job-clock"].textContent = "";
    bearing.hidden = true;
    const ready = await actions.enter(job);
    if (token !== request) return;
    if (!ready) {
      reset();
      actions.returnToTour();
      panel(job.place, "Job could not load", "The walkthrough could not load. You can try the job again.", [], [
        button("Retry", () => start(job), true), button("All jobs", openBoard),
      ]);
      return;
    }
    run.status = "active";
    loadStage(-1, 0);
  }

  function loadStage(previous, next) {
    const step = run.job.steps[next];
    const path = routes[run.job.id][previous + ":" + next];
    run.stage = next;
    run.path = path;
    run.point = path.at(-1);
    run.waypoint = 1;
    run.ready = false;
    marker.position.set(run.point[0], run.point[1] + .032, run.point[2]);
    marker.setEnabled(true);
    waypointMarker.setEnabled(false);
    ui["job-stage"].textContent = run.job.title + ` · ${next + 1}/${run.job.steps.length}`;
    ui["job-objective"].textContent = step.name;
    ui["job-note"].textContent = step.action;
    bearing.hidden = false;
    ui["job-action"].hidden = true;
  }

  function report(success, reason = "Deadline missed") {
    const { job, elapsed, points, notes } = run;
    run.status = success ? "complete" : "failed";
    trials.reset();
    run.ready = false;
    marker.setEnabled(false);
    waypointMarker.setEnabled(false);
    bearing.hidden = true;
    ui["job-clock"].textContent = "";
    ui["job-note"].textContent = "";
    ui["job-stage"].textContent = job.title;
    ui["job-objective"].textContent = success ? "Job complete" : reason;

    const score = Math.max(0, 70 + points - run.penalty + (elapsed <= job.target ? 10 : 0));
    const rank = score >= 93 ? "A" : score >= 83 ? "B" : "C";
    if (success) {
      const previous = best[job.id];
      if (!previous || score > previous.score || (score === previous.score && elapsed < previous.seconds)) {
        best[job.id] = { score, rank, seconds: elapsed };
        try { localStorage.setItem(storageKey, JSON.stringify(best)); } catch {}
      }
    }

    const summary = document.createElement("ul");
    for (const note of notes) {
      const line = document.createElement("li");
      line.textContent = note;
      summary.append(line);
    }
    const next = buildingJobs[buildingJobs.indexOf(job) + 1];
    const openReport = () => panel(job.place, success ? "Job complete" : reason,
      success ? `Rank ${rank} · ${score} points · ${clock(elapsed)}` : reason === "Cargo damaged" ? "The case took too much strain. Walk the route to keep it intact."
        : "The arrival window closed. You can run the route again.",
      [summary], [
        ...(success && next ? [button("Next job", () => briefing(next), true)] : []),
        button(success ? "Replay job" : "Retry job", () => start(job), !success),
        button("All jobs", openBoard),
        button("Back to tour", () => { close(); actions.returnToTour(); }),
      ]);
    run.openReport = openReport;
    ui["job-action"].hidden = false;
    ui["job-action"].textContent = "View results";
    openReport();
  }

  function advance(choice) {
    const index = run.stage;
    if (choice) {
      run.points += choice.points;
      run.notes.push(choice.result);
    } else run.notes.push(run.job.steps[index].action + " — complete");
    const next = choice?.next ?? index + 1;
    if (next === run.job.steps.length) report(true);
    else loadStage(index, next);
  }

  function interact() {
    if (dialog.open || !run || run.demo) return;
    if (trials.active()) { trials.submit(); return; }
    if (run.openReport) { run.openReport(); return; }
    if (!run.ready || !visitor.canReach(run.point)) return;
    visitor.clearInput();
    const step = run.job.steps[run.stage];
    run.penalty += trials.finishCarry();
    const config = jobChallenges[run.job.id]?.[run.stage];
    const pass = () => {
      if (step.options) {
        panel(step.name, step.action, step.question, [], step.options.map(option =>
          button(option.label, () => { closeDialog(); advance(option); })));
      } else advance();
    };
    if (!config) { pass(); return; }
    if (config.type === "pickup") {
      trials.take(config, visitor.walkState());
      pass();
      return;
    }
    if (config.type === "issue") {
      const [first, second] = trials.issueCards();
      panel("Access desk", "Keycards issued", `First suite · ${first} / Second suite · ${second}`, [], [
        button("Take keycards", () => { closeDialog(); pass(); }, true),
      ]);
      return;
    }
    ui["job-action"].hidden = true;
    bearing.hidden = true;
    marker.setEnabled(false);
    waypointMarker.setEnabled(false);
    if (config.type === "align") visitor.levelLook();
    ui["trial-preview"].hidden = !step.demo;
    trials.start(config, actions.subject(step.view), pass, (points, seconds = 0) => {
      run.penalty += points;
      run.elapsed += seconds;
    });
  }

  ui["trial-preview"].addEventListener("click", () => {
    const step = run?.job.steps[run.stage];
    if (!step?.demo || !trials.active()) return;
    run.demo = true;
    ui["job-hud"].hidden = true;
    ui["trial-panel"].hidden = true;
    actions.openDemo(step.demo, () => {
      if (!run) return;
      run.demo = false;
      ui["job-hud"].hidden = false;
      ui["trial-panel"].hidden = false;
    });
  });

  function frame(dt) {
    if (run?.status !== "active" || dialog.open || run.demo) return;
    const position = visitor.walkState();
    if (!position) return;
    run.elapsed += dt;
    if (run.job.deadline && run.elapsed >= run.job.deadline) {
      report(false);
      return;
    }
    const time = run.job.deadline ? Math.ceil(run.job.deadline - run.elapsed) : Math.floor(run.elapsed);
    const display = clock(time);
    if (ui["job-clock"].textContent !== display) ui["job-clock"].textContent = display;
    trials.frame(dt, position);
    if (trials.cargoDamaged()) { report(false, "Cargo damaged"); return; }
    if (trials.active()) return;
    const near = distance(position, run.point) < 1.35 && visitor.canReach(run.point);
    if (near !== run.ready) {
      run.ready = near;
      ui["job-action"].hidden = !near;
      if (near) ui["job-action"].textContent = run.job.steps[run.stage].action;
    }
    while (run.waypoint < run.path.length - 1 && distance(position, run.path[run.waypoint]) < .72) run.waypoint++;
    const guide = run.path[run.waypoint], arrow = bearing.firstElementChild;
    const showingGuide = !near && run.waypoint < run.path.length - 1;
    waypointMarker.setEnabled(showingGuide);
    if (showingGuide) waypointMarker.position.set(guide[0], guide[1] + .038, guide[2]);
    const angle = position.heading - Math.atan2(guide[0] - position.x, guide[2] - position.z);
    arrow.style.transform = `rotate(${angle}rad)`;
    bearing.lastElementChild.textContent = `${Math.max(1, Math.round(distance(position, guide)))} m`;
    bearing.hidden = near;
  }

  ui["job-dialog-close"].addEventListener("click", closeDialog);
  ui["job-action"].addEventListener("click", interact);
  window.addEventListener("keydown", event => {
    if (!dialog.open && actions.isVisiting() && !run?.demo && trials.active() && /^Digit[1-3]$/.test(event.code) && !event.repeat) {
      event.preventDefault();
      trials.submit(Number(event.code.at(-1)) - 1);
      return;
    }
    if ((event.code !== "KeyF" && event.code !== "Escape") || !run || dialog.open || event.repeat || !actions.isVisiting()) return;
    event.preventDefault();
    if (event.code === "KeyF") interact();
    else if (!run.demo) openBoard();
  });

  return {
    openBoard, close, frame,
    active: () => Boolean(run),
    paused: () => dialog.open,
    movementLocked: trials.movementLocked,
    openPlace(site, zone) {
      const job = buildingJobs.find(entry => entry.site === site && (!entry.zone || zone === entry.zone));
      if (job) briefing(job);
      else openBoard();
    },
  };
}
