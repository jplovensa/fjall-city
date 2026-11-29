import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { visitStarts } from "./visit-starts.js";
import { makeVisitor } from "./visitor.js";
import { makeFactoryExhibit } from "./factory-exhibit.js";
import { veilPoint } from "./veil-site.js";

const interiorTours = {
  shelter: ["shelter-of-sky/"],
  forest: ["forest-sanctuary/"],
  solara: ["solara-tide/?villa=estate", "solara-tide/?villa=one-bedroom", "solara-tide/?villa=two-bedroom"],
};

const shot = (label, from, to, centre, fov = .82) => ({
  label, from: Vector3.FromArray(from), to: Vector3.FromArray(to),
  centre: Vector3.FromArray(centre), fov,
});

export const collection = [
  {
    id: "hall", title: "Fjäll Hall", category: "Pavilion",
    description: "A curved solar canopy shades the central courtyard and opens onto Lagoon Park.",
    views: [
      shot("Solar canopy", [61, 28, 40], [50, 25, 33], [-2, 8, -5]),
      shot("Courtyard", [25, 12.2, 19], [18, 11.2, 13], [-7, 7.9, -4], .94),
    ],
  },
  {
    id: "shelter", title: "Shelter of Sky", category: "Signature villa",
    description: "A low roof frames open sky and shaded living spaces in the to Breathe collection.",
    views: [
      shot("Villa exterior", [-14.2, 17.5, 86], [-17, 15.5, 81], [-28.0, 10.6, 63.8], .78),
      shot("Terrace and living room", [-32.5, 10.9, 74.6], [-31.2, 10.5, 72.8], [-28.1, 10.0, 64.9], .92),
    ],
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
    views: [
      shot("Woodland setting", [-102, 34, 137], [-113, 29, 123], [-149, 11.9, 75], .80),
      shot("Pavilion approach", [-143, 16.5, 93], [-145, 15, 90], [-151, 12.6, 77], .86),
      shot("Inside the pavilion", [-154.5, 12.36, 78.1], [-153.8, 12.36, 78.2], [-145, 12.36, 78.9], .93),
    ],
  },
  {
    id: "solara", title: "Solara Tide", category: "Waterfront villas",
    description: "The family estate sits above a coastal neighbourhood of one- and two-bedroom villas.",
    views: [
      shot("Family estate", [151, 26, -38], [144, 23.3, -44], [112, 12.1, -68], .86),
      shot("Waterfront villas", [137, 17.8, -151], [131, 15.4, -146], [116.5, 7.7, -135.4], .86),
      shot("Two-bedroom villas", [112, 17.0, -6.4], [109, 14.9, -10], [93, 8.4, -22.5], .85),
    ],
  },
  {
    id: "factory", title: "Fjäll Group EPS Factory", category: "Factory concept",
    description: "See how expanded polystyrene beads become cut boards and form the core of a composite panel.",
    views: [
      { ...shot("Exterior", [183, 19.0, 135], [173, 17.5, 139], [134, 13.6, 165], .86),
        description: "A steel-framed hall with covered loading bays, clerestory light and roof-mounted solar panels." },
      { ...shot("Production floor", [139, 11.0, 155.5], [135, 10.8, 156.0], [118, 10, 158.8], .94),
        description: "Follow the illustrated route from bead handling through block moulding and cutting." },
      { ...shot("Material bench", [138, 10.42, 169], [136, 9.9, 171], [132.7, 8.87, 175.2], .83),
        description: "Look at the exposed EPS core and the facing layers of a GX-100 panel sample." },
      { ...shot("Assembly bay", [132.0, 10.4, 181.0], [131.3, 10.1, 179.0], [126.6, 8.83, 174.2], .85),
        description: "A demonstration bay for showing panel handling, alignment and the finished joint." },
    ],
  },
];

const opening = [
  { ...shot("The coast", [231, 79, -237], [194, 60, -196], [57, 5.8, -63], .84), duration: 4.5 },
  { ...shot("Fjäll Hall", [49, 27, 31], [33, 18.5, 23], [-3.0, 8.3, -4], .81), duration: 4.1 },
  { ...shot("Solara Tide", [167, 36, -154], [150, 26, -141], [137, 7.8, -108], .82), duration: 4.1 },
  { ...shot("Where it’s made", [179, 22, 141], [162, 18.1, 145], [134, 13.55, 165], .82), duration: 4.4 },
];

export function makeCollectionTour(ui, world, actions) {
  const context = matchMedia("(prefers-reduced-motion: reduce)");
  let selection = collection[0];
  let view = 0;
  let currentChapter = -1;
  let clockStart;
  const total = opening.reduce((value, item) => value + item.duration, 0);
  const camera = world.camera;
  const exhibit = makeFactoryExhibit(ui, world);
  const interior = ui["interior-dialog"];
  const visitor = makeVisitor(ui, world, { ...actions, isVisiting: () => actions.isVisiting() && !exhibit.active() && !interior.open });
  const pose = (entry, t) => {
    const factor = context.matches ? 0 : t * t * (3 - 2 * t);
    camera.position.copyFrom(Vector3.Lerp(entry.from, entry.to, factor));
    camera.fov = entry.fov;
    camera.setTarget(entry.centre);
    world.recenterLight(entry.centre.x, entry.centre.y, entry.centre.z);
  };
  const makeButton = (label, click) => Object.assign(document.createElement("button"), { type: "button", textContent: label, onclick: click });
  const siteButtons = new Map(collection.map((place) => [place.id, makeButton(place.title, () => show(place.id))]));
  ui["site-list"].append(...siteButtons.values());
  ui["interior-open"].addEventListener("click", () => {
    const rooms = interiorTours[selection.id];
    if (!rooms) return;
    visitor.clearInput();
    const url = "https://jplovensa.github.io/" + (rooms[view] ?? rooms[0]);
    ui["interior-title"].textContent = selection.id === "solara" ? selection.views[view].label : selection.title;
    ui["interior-link"].href = url;
    ui["interior-frame"].src = url;
    interior.showModal();
  });
  interior.addEventListener("close", () => ui["interior-frame"].removeAttribute("src"));

  function show(id = selection.id, index = 0) {
    const next = collection.find((entry) => entry.id === id);
    if (!next) return;
    exhibit.close();
    ui["tour-description"].hidden = false;
    ui["factory-actions"].hidden = id !== "factory";
    ui["interior-open"].hidden = !interiorTours[id];
    const changedSite = selection !== next || !ui["tour-views"].childElementCount;
    selection = next;
    view = index;
    const selected = selection.views[view];
    ui["tour-title"].textContent = selection.title;
    ui["tour-type"].textContent = selection.category;
    ui["tour-copy"].textContent = selected.description ?? selection.description;
    for (const [key, button] of siteButtons) button.setAttribute("aria-pressed", String(key === id));
    if (changedSite) {
      ui["tour-views"].replaceChildren(...selection.views.map((entry, n) =>
        makeButton(entry.label, () => show(selection.id, n))));
    }
    Array.from(ui["tour-views"].children).forEach((button, n) => button.setAttribute("aria-pressed", String(n === view)));
    visitor.select(selected, visitStarts[selection.id][index]);
  }

  function openExhibit(kind) {
    visitor.close();
    ui["tour-description"].hidden = true;
    ui["walk-dpad"].hidden = true;
    ui["walk-reticle"].hidden = true;
    exhibit.open(kind);
  }
  ui["demo-production"].addEventListener("click", () => openExhibit("production"));
  ui["demo-assembly"].addEventListener("click", () => openExhibit("assembly"));
  ui["demo-close"].addEventListener("click", () => show(selection.id, view));
  window.addEventListener("keydown", (event) => {
    if (event.code === "Escape" && exhibit.active()) show(selection.id, view);
  });

  return {
    reducedMotion: () => context.matches,
    show,
    renderMenu() { pose(collection[0].views[0], 0); },
    renderTour(dt) {
      if (exhibit.active()) exhibit.frame(dt);
      else visitor.frame(dt);
    },
    close() {
      interior.close();
      exhibit.close();
      visitor.close();
    },
    startIntro() {
      clockStart = performance.now();
      currentChapter = -1;
      ui["intro-veil"].style.opacity = "1";
      ui["intro-progress"].style.transform = "scaleX(0)";
      ui["intro-card"].classList.remove("departed");
      pose(opening[0], 0);
    },
    renderIntro() {
      const time = (performance.now() - clockStart) / 1000;
      if (time >= total) { actions.endIntro(); return; }
      let local = time;
      let chapter = 0;
      while (local >= opening[chapter].duration) local -= opening[chapter++].duration;
      const entry = opening[chapter];
      const t = local / entry.duration;
      pose(entry, t);
      if (currentChapter !== chapter) {
        currentChapter = chapter;
        ui["intro-caption"].textContent = entry.label;
        ui["intro-card"].classList.toggle("departed", chapter !== 0);
      }
      const darkness = Math.max(0, 1 - local / .65, 1 - (entry.duration - local) / .42);
      ui["intro-veil"].style.opacity = String(Math.min(.91, darkness));
      ui["intro-progress"].style.transform = `scaleX(${time / total})`;
    },
  };
}
