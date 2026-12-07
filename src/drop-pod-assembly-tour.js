import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { podBuildStages } from "./drop-pod-assembly.js";
import { podAssemblyOrigin } from "./drop-pod-site.js";

const offsets=podBuildStages.map((_,index)=>podBuildStages.slice(0,index).reduce((sum,step)=>sum+step.seconds,0));
const duration=offsets.at(-1)+podBuildStages.at(-1).seconds;

export function makePodAssemblyTour(ui,world) {
  const panel=ui["pod-assembly"];
  const list=ui["pod-stage-buttons"];
  const timeline=ui["pod-timeline"];
  const foundation=ui["pod-foundation"];
  const cutaway=ui["pod-cutaway"];
  const play=ui["pod-play"];
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const origin=Vector3.FromArray(podAssemblyOrigin);
  let stage=0,time=0,playing=false,shown=-1;
  timeline.max=duration;

  function draw() {
    const step=podBuildStages[stage];
    const t=Math.min(1,(time-offsets[stage])/step.seconds);
    world.podAssembly.render(stage,t,foundation.value,cutaway.checked && stage>=3);
    if(shown!==stage) {
      ui["pod-stage-title"].textContent=step.title;
      ui["pod-stage-copy"].textContent=step.text;
      ui["pod-stage-count"].textContent=(stage+1)+" / "+podBuildStages.length;
      [...list.children].forEach((item,index)=>item.setAttribute("aria-pressed",String(index===stage)));
      cutaway.disabled=stage<3;
      shown=stage;
    }
    const label=playing ? "Pause" : time>=duration ? "Replay process" : "Play process";
    if(play.textContent!==label) play.textContent=label;
    timeline.value=time;
    timeline.setAttribute("aria-valuetext",step.label);
    const target=Vector3.FromArray(step.target).addInPlace(origin);
    const eye=Vector3.FromArray(step.eye).addInPlace(origin);
    const offset=eye.subtract(target);
    const portrait=matchMedia("(max-width: 670px) and (orientation: portrait)").matches;
    if(portrait) {
      eye.addInPlace(offset.scale(.38));
      target.y-=2.3;
    } else {
      const length=Math.hypot(offset.x,offset.z);
      const margin=Math.min(3.4,innerWidth*.00285);
      target.x-=offset.z*margin/length;
      target.z+=offset.x*margin/length;
      eye.addInPlace(offset.scale(.12));
    }
    const camera=world.camera;
    camera.position.copyFrom(Vector3.Lerp(eye,target,reduced.matches ? 0 : t*.034));
    camera.fov=portrait ? 1.05 : .83;
    camera.setTarget(target);
    world.recenterLight(...origin.asArray());
    // Cached mobile shadows need a refresh when pieces move rather than when the camera moves.
    if(world.lowDetail) world.shadows?.getShadowMap()?.resetRefreshCounter();
  }

  function stopAt(index) {
    playing=false;
    stage=index;
    time=offsets[index]+podBuildStages[index].seconds;
    draw();
  }
  podBuildStages.forEach((step,index)=>{
    const button=document.createElement("button");
    button.type="button";
    button.textContent=step.label;
    button.addEventListener("click",()=>stopAt(index));
    list.append(button);
  });
  function positionTime(next) {
    time=next;
    stage=offsets.findLastIndex(start=>start<=time);
  }
  timeline.addEventListener("input",()=>{
    playing=false;
    positionTime(Number(timeline.value));
    draw();
  });
  play.addEventListener("click",()=>{
    if(!playing && time>=duration) positionTime(0);
    playing=!playing;
    draw();
  });
  for(const control of [foundation,cutaway]) control.addEventListener("change",draw);
  window.addEventListener("resize",()=>{ if(!panel.hidden) draw(); });

  return {
    active:()=>!panel.hidden,
    open() {
      panel.hidden=false;
      playing=false;
      shown=-1;
      cutaway.checked=false;
      positionTime(0);
      draw();
      ui["pod-assembly-close"].focus({preventScroll:true});
    },
    close() {
      playing=false;
      panel.hidden=true;
      world.podAssembly.close();
    },
    frame(dt) {
      if(!playing) return;
      positionTime(Math.min(duration,time+dt));
      if(time===duration) playing=false;
      draw();
    },
  };
}
