import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { materials } from "./materials-exhibits.js";
import { specPoint } from "./materials-lab.js";

export function makeMaterialsLabTour(ui, world) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const panel = ui["lab-exhibit"];
  const list = ui["lab-steps"];
  const scrub = ui["lab-progress"];
  const specimenFocus = new Vector3();
  let product, stage = 0, time = 0, playing = false;
  let shown = -1;
  const current = () => materials[product].stops[stage];

  function render() {
    if (!product) return;
    const [name, description, duration, eye, at] = current();
    const t = Math.min(time / duration, 1);
    world.materialExhibits[product](stage,t);
    if (shown !== stage) {
      shown = stage;
      ui["lab-stage"].textContent = name;
      ui["lab-copy"].textContent = description;
      [...list.children].forEach((button,index)=>button.setAttribute("aria-pressed",String(index === stage)));
      scrub.max = duration;
    }
    scrub.value = time;
    ui["lab-stage-count"].textContent = `${stage + 1} / ${materials[product].stops.length}`;
    ui["lab-play"].textContent = playing ? "Pause" : "Play process";
    const camera = world.camera;
    const from = specPoint(product, eye);
    const target = specPoint(product, at);
    specimenFocus.copyFrom(target);
    const portrait = matchMedia("(max-width: 670px) and (orientation: portrait)").matches;
    if (portrait) {
      from.addInPlace(from.subtract(target).scale(.34));
      target.y -= .41;
    } else if (window.innerWidth >= 820) {
      const offset = from.subtract(target);
      from.addInPlace(offset.scale(.24));
      const horizontal = Math.hypot(offset.x,offset.z);
      target.x -= offset.z * 1.12 / horizontal;
      target.z += offset.x * 1.12 / horizontal;
    }
    camera.position.copyFrom(Vector3.Lerp(from,target,(motion.matches ? 0 : t) * .064));
    camera.setTarget(target);
    camera.fov = portrait ? 1.16 : .78;
    world.recenterLight(target.x,target.y,target.z);
  }

  function close() {
    if (product) {
      // Leave the assembled exhibit on the bench when returning to the gallery.
      world.materialExhibits[product](product === "ror" ? 2 : 3, 1);
    }
    product = undefined;
    playing = false;
    panel.hidden = true;
    ui["lab-link-fallback"].hidden = true;
    ui["lab-share-status"].textContent = "";
  }

  function open(key) {
    close();
    if (!materials[key]) return;
    product = key;
    stage = 0;
    time = current()[2];
    shown = -1;
    ui["lab-product"].textContent = materials[key].label;
    panel.hidden = false;
    list.replaceChildren(...materials[key].stops.map(([name],index)=>{
      const button=document.createElement("button");
      button.type="button";
      button.textContent=name;
      button.addEventListener("click",()=>{
        playing=false;
        stage=index;
        time=current()[2];
        render();
      });
      return button;
    }));
    render();
  }

  ui["lab-play"].addEventListener("click",()=>{
    if (!product) return;
    if (!playing && time >= current()[2]) {
      if (stage + 1 === materials[product].stops.length) stage=0;
      time=0;
    }
    playing=!playing;
    render();
  });

  scrub.addEventListener("input",()=>{
    if (!product) return;
    playing=false;
    time=Number(scrub.value);
    render();
  });

  ui["lab-share"].addEventListener("click",async()=>{
    if (!product) return;
    const key=product;
    const link=new URL(location.href);
    link.search="";
    link.hash="";
    link.searchParams.set("lab",key);
    try {
      await navigator.clipboard.writeText(link.href);
      if (product===key) ui["lab-share-status"].textContent="Link copied";
    } catch {
      if (product!==key) return;
      const fallback=ui["lab-link-fallback"];
      fallback.value=link.href;
      fallback.hidden=false;
      fallback.select();
    }
  });

  window.addEventListener("resize",render);

  return {
    open, close, active:()=>product,
    frame(dt) {
      if (!product) return;
      world.focusInspection(Vector3.Distance(world.camera.position,specimenFocus));
      if (!playing) return;
      time+=dt;
      if (time >= current()[2]) {
        if (stage + 1 === materials[product].stops.length) {
          time=current()[2];
          playing=false;
        } else {
          time-=current()[2];
          stage++;
        }
      }
      render();
    },
  };
}
