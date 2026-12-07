import { fitPodAssembly } from "./drop-pod-camera.js";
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
  const platform=Array.from({length:32},(_,i)=>{
    const angle=i*Math.PI/16;
    return origin.add(new Vector3(8.5*Math.cos(angle),-1.45,7.5*Math.sin(angle)));
  });
  const bounds=[
    [[-5,-.85,-4.65],[5,1.55,4.65]],
    [[-8.55,-.15,-4.46],[8.87,10.92,-.3]],
    [[-8.55,-.15,-2.2],[8.87,10.92,2.23]],
    [[-8.55,-.15,0],[8.87,10.92,5.7]],
    [[-5.2,-.23,-4.56],[5.16,6.6,7.47]],
    [[-5.2,-.26,-4.55],[5.18,6.67,6.72]],
  ];
  const settled=[
    bounds[0],
    [[-5.05,-.18,-4.45],[5.05,6.47,-2.13]],
    [[-5.05,-.18,-4.45],[5.05,6.47,.12]],
    [[-5.05,-.18,-4.45],[5.05,6.47,4.46]],
    [[-5.05,-.20,-4.55],[5.05,6.49,4.52]],
    [[-5.2,-.63,-4.55],[5.18,6.67,6.72]],
  ];
  function subject([min,max]) {
    const corners=[min[0],max[0]].flatMap(x=>[min[1],max[1]]
      .flatMap(y=>[min[2],max[2]].map(z=>origin.add(new Vector3(x,y,z)))));
    return [...platform,...corners];
  }

  const movingSubjects=bounds.map(subject), settledSubjects=settled.map(subject);

  function frameRect() {
    const canvas=world.engine.getRenderingCanvas().getBoundingClientRect();
    const controls=panel.getBoundingClientRect();
    const margin=Math.min(30,canvas.width*.042);
    const top=Math.min(72,canvas.height*.15),bottom=canvas.height-margin;
    const available=controls.left-canvas.left+controls.width;
    const below=controls.top-canvas.top>canvas.height*.40 && controls.width>canvas.width*.56;
    const frame=below
      ? {left:margin,right:canvas.width-margin,top,bottom:controls.top-canvas.top-margin*.55}
      : {left:Math.max(margin,available+margin*.55),right:canvas.width-margin,top,bottom};
    if(frame.right-frame.left<24 || frame.bottom-frame.top<24) {
      return {canvas,frame:{left:margin,right:canvas.width-margin,top:margin,bottom:canvas.height-margin}};
    }
    return {canvas,frame};
  }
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
    const direction=Vector3.FromArray(step.eye).subtractInPlace(Vector3.FromArray(step.target));
    const camera=world.camera;
    const {canvas,frame}=frameRect();
    if(canvas.width<2 || canvas.height<2) return;
    camera.fov=canvas.width<canvas.height ? .96 : .82;
    const moving=t<.999 && (!reduced.matches || (!playing && t>0));
    fitPodAssembly(camera,(moving?movingSubjects:settledSubjects)[stage],target,direction,frame,canvas);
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
  new ResizeObserver(()=>{ if(!panel.hidden && !playing) draw(); }).observe(panel);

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
      world.podAssembly?.close();
    },
    frame(dt) {
      if(!playing) return;
      positionTime(Math.min(duration,time+dt));
      if(time===duration) playing=false;
      draw();
    },
  };
}
