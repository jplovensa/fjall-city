import { assetRoot } from "./render-materials.js";

export function makeOpening(ui, onFinish) {
  const video=ui["intro-video"];
  const progress=ui["intro-progress"];
  const card=ui["intro-card"];
  const caption=ui["intro-caption"];
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let playing=false, timeout, chapter=-1, request=0;
  const chapters=[[0,"Fjäll Harbor","50%"],[67/24,"Coastal Ribbon Estate","63%"],[141/24,"Coastal Hills Villas","50%"]];

  function clearStall() {
    clearTimeout(timeout);
    timeout=undefined;
  }
  function finish(){
    if(playing)onFinish();
  }
  function watchStall(){
    clearStall();
    if(playing)timeout=setTimeout(finish,8000);
  }
  video.addEventListener("playing",()=>{clearStall();ui.intro.dataset.playing="true";});
  video.addEventListener("waiting",watchStall);
  video.addEventListener("stalled",watchStall);
  video.addEventListener("ended",finish);
  video.addEventListener("error",finish);
  return {
    start(){
      const current=++request;
      playing=true;
      chapter=-1;
      progress.style.transform="scaleX(0)";
      caption.textContent=chapters[0][1];
      card.classList.remove("departed");
      video.style.setProperty("--opening-focus",chapters[0][2]);
      ui.intro.dataset.motion=reduced.matches?"still":"video";
      if(reduced.matches){
        timeout=setTimeout(finish,2500);
        return;
      }
      video.src=assetRoot+"fjall-city-opening.mp4";
      watchStall();
      video.play().catch(()=>{if(request===current)finish();});
    },
    stop(){
      request++;
      playing=false;
      delete ui.intro.dataset.playing;
      clearStall();
      video.pause();
      if(video.hasAttribute("src")){
        video.removeAttribute("src");
        video.load();
      }
    },
    frame(){
      if(!playing||!Number.isFinite(video.duration)||video.duration<=0)return;
      const time=video.currentTime;
      progress.style.transform=`scaleX(${Math.min(1,time/video.duration)})`;
      const next=chapters.findLastIndex(([start])=>time>=start);
      if(next!==chapter){
        chapter=next;
        caption.textContent=chapters[next][1];
        video.style.setProperty("--opening-focus",chapters[next][2]);
        card.classList.toggle("departed",next!==0);
      }
    },
  };
}
