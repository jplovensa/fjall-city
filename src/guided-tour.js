import { pods } from "./drop-pod-site.js";

const settings = [
  { id: "hillside", name: "Hillside plot", site: "coastal-hills", view: "Island masterplan" },
  { id: "waterfront", name: "Waterfront setting", site: "coastal-estate", view: "Bay approach" },
];
const defaultPod = "p";

export function makeGuidedTour(ui, collection, enter, home) {
  const panel = ui["guided-tour"];
  const title = ui["guided-title"];
  const select = ui["guided-select"];
  const shareUrl = ui["guided-share-url"];
  const brief = ui["project-brief"];
  const form = ui["brief-form"];
  let stage, setting, pod, room, action, alternate, share, boarding;

  function render({ progress, heading, text, next, onNext, extra, onExtra, options, choiceLabel, selected, link }) {
    action = onNext;
    alternate = onExtra;
    share = link;
    panel.hidden = false;
    ui["guided-progress"].textContent = progress ? progress + " / 4 · Guided tour" : "Fjäll City · Shared stop";
    title.textContent = heading;
    ui["guided-copy"].textContent = text;
    ui["guided-next"].textContent = next;
    ui["guided-next"].disabled = false;
    ui["guided-alternate"].hidden = !extra;
    ui["guided-alternate"].textContent = extra ?? "";
    ui["guided-choice"].hidden = !options;
    if (options) {
      ui["guided-choice-label"].textContent = choiceLabel;
      select.replaceChildren(...options.map(({ name, id }) => new Option(name, id)));
      select.value = selected;
    }
    ui["guided-share"].hidden = !share;
    shareUrl.hidden = true;
    ui["guided-status"].textContent = "";
    title.focus({ preventScroll: true });
  }

  function position(site, view, options) {
    enter(() => collection.showAt(site, view, { walk: false, ...options }));
    ui.tour.dataset.guided = stage;
  }

  function departure() {
    stage = "departure";
    position("harbor", "Departure pier");
    render({
      progress: 1, heading: "Fjäll Harbor", text: "Cross the lagoon to Ribbon Pier and choose a setting for your villa.",
      next: "Board ferry", onNext: board, extra: "Go straight to Ribbon Pier", onExtra: () => arrival(true),
    });
  }

  async function board() {
    if (boarding) return;
    const request = boarding = Symbol();
    ui["guided-next"].disabled = true;
    ui["guided-status"].textContent = "Preparing the ferry…";
    const opened = await collection.boardFerry();
    if (boarding !== request) return;
    boarding = undefined;
    ui["guided-next"].disabled = false;
    ui["guided-status"].textContent = opened ? "" : "The ferry couldn’t load. Board again or go straight to the pier.";
  }

  function arrival(guided, alreadyAtPier = false) {
    stage = guided ? "arrival" : "shared";
    if (!alreadyAtPier) position("coastal-estate", "Ribbon Pier");
    else ui.tour.dataset.guided = stage;
    render({
      progress: guided ? 1 : undefined, heading: "Ribbon Pier", text: "The estate terraces sit below villas built into the ridge.",
      next: guided ? "Choose a setting" : "Start guided tour",
      onNext: chooseSetting,
      extra: guided ? undefined : "Explore freely", onExtra: explore,
      link: { visit: "ribbon-pier" },
    });
  }

  function chooseSetting(focus = true) {
    stage = "setting";
    const spec = settings.find(item => item.id === setting);
    position(spec.site, spec.view);
    if (!focus) return;
    render({
      progress: 2, heading: "Choose your setting", text: "Compare how a build can follow the slope or face the lagoon.",
      next: "See a Drop Pod", onNext: () => showPod("exterior"),
      options: settings, selected: setting, choiceLabel: "Preferred setting",
    });
  }

  function showPod(part, guided = true, focus = true) {
    stage = guided ? "pod" : "shared-pod";
    room = part;
    const villa = pods.find(item => item.id === pod);
    const inside = part === "interior";
    position("drop-pods", inside ? villa.id === "studio" ? "Studio kitchen" : "Living area" : "Veranda", { group: pod, walk: inside });
    if (!focus) return;
    render({
      progress: guided ? 3 : undefined,
      heading: inside ? "Inside the Drop Pod" : "Drop Pod veranda",
      text: inside ? "Walk the interior to see how the living space connects to the veranda." : "Choose a villa layout, then head inside to see it at guest height.",
      next: guided ? inside ? "Inspect GX-100" : "Walk inside" : "Start guided tour",
      onNext: guided ? inside ? factory : () => showPod("interior") : () => showPod("interior"),
      extra: guided ? inside ? "View veranda" : undefined : "Explore freely",
      onExtra: guided ? () => showPod("exterior") : explore,
      options: pods.map(item => ({ name: item.title, id: item.id })), selected: pod, choiceLabel: "Villa layout",
      link: inside ? { visit: "drop-pod-interior", pod } : undefined,
    });
  }

  function factory() {
    stage = "factory";
    position("factory", "Material bench");
    collection.openExhibit("quality", undefined, 1);
    render({
      progress: 4, heading: "How GX-100 goes together",
      text: "Inspect the facing layers and EPS core, then watch the crew seat the joint.",
      next: "Watch the panel joint", onNext: () => {
        collection.openExhibit("assembly");
        action = openBrief;
        ui["guided-next"].textContent = "Discuss this build";
        ui["guided-alternate"].hidden = true;
      },
      extra: "Discuss this build", onExtra: openBrief,
    });
  }

  function briefData() {
    const villa = pods.find(item => item.id === pod);
    const plot = settings.find(item => item.id === setting);
    return { villa: villa.title, plot: plot.name };
  }

  function openBrief() {
    const { villa, plot } = briefData();
    ui["brief-summary"].textContent = villa + " Drop Pod · " + plot;
    ui["brief-status"].textContent = "";
    ui["brief-text"].hidden = true;
    brief.showModal();
  }

  function briefText() {
    const details = new FormData(form);
    const { villa, plot } = briefData();
    return [
      "Hi Fjäll Group,",
      "",
      "I explored Fjäll City and would like to discuss a project.",
      "",
      "Villa: " + villa + " Drop Pod",
      "Setting: " + plot,
      "Project location: " + details.get("location").trim(),
      "Intended use: " + details.get("use"),
      "Target start: " + details.get("timeline"),
      "",
      "Thank you,",
    ].join("\r\n");
  }

  function close() {
    stage = undefined;
    boarding = undefined;
    panel.hidden = true;
    delete ui.tour.dataset.guided;
    brief.close();
  }

  function explore() {
    close();
    ui.home.focus({ preventScroll: true });
  }

  ui["guided-next"].onclick = () => action?.();
  ui["guided-alternate"].onclick = () => alternate?.();
  ui["guided-exit"].onclick = () => {
    home();
    ui["guided-start"].focus({ preventScroll: true });
  };
  select.onchange = () => {
    if (stage === "setting") {
      setting = select.value;
      chooseSetting(false);
    } else {
      pod = select.value;
      showPod(room, stage === "pod", false);
      if (share) share.pod = pod;
      shareUrl.hidden = true;
      ui["guided-status"].textContent = "";
    }
  };
  ui["guided-share"].onclick = async () => {
    const url = new URL(location.pathname, location.origin);
    url.search = new URLSearchParams(share);
    try {
      await navigator.clipboard.writeText(url.href);
      ui["guided-status"].textContent = "Link copied.";
    } catch {
      shareUrl.value = url.href;
      shareUrl.hidden = false;
      shareUrl.select();
    }
  };
  form.onsubmit = event => {
    event.preventDefault();
    location.href = "mailto:jlovensa@fjallgroup.com?subject=" +
      encodeURIComponent("Fjäll City project enquiry") + "&body=" + encodeURIComponent(briefText());
    ui["brief-status"].textContent = "Send the draft from your email app, or copy the brief.";
  };
  ui["brief-copy"].onclick = async () => {
    if (!form.reportValidity()) return;
    const text = briefText();
    try {
      await navigator.clipboard.writeText(text);
      ui["brief-status"].textContent = "Brief copied.";
    } catch {
      ui["brief-text"].value = text;
      ui["brief-text"].hidden = false;
      ui["brief-text"].select();
    }
  };
  ui["brief-close"].onclick = () => brief.close();

  function reset() {
    form.reset();
    setting = settings[0].id;
    pod = defaultPod;
  }

  return {
    close,
    start() {
      reset();
      departure();
    },
    ferryExit(where) {
      if (stage !== "departure") return false;
      if (where === 1) arrival(true, true);
      else departure();
      return true;
    },
    openLink(params) {
      const visit = params.get("visit");
      if (!["ribbon-pier", "drop-pod-interior"].includes(visit)) return false;
      reset();
      if (visit === "ribbon-pier") arrival(false);
      else {
        pod = pods.find(item => item.id === params.get("pod"))?.id ?? defaultPod;
        showPod("interior", false);
      }
      return true;
    },
  };
}
