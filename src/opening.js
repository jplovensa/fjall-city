import { assetRoot } from "./render-materials.js";

export function makeOpening(ui, onFinish) {
  const video=ui["intro-video"];
  const progress=ui["intro-progress"];
  const card=ui["intro-card"];
  const caption=ui["intro-caption"];
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let playing=false, timeout, chapter=-1, request=0;
  const seenKey="fjall-harbor-opening-seen";
  const chapters=[[0,"Harbour Bend","49%"],[66/24,"Coastal route","50%"],[117/24,"Ferry to Ribbon Pier","53%"]];

  function clearStall() {
    clearTimeout(timeout);
    timeout=undefined;
  }
  function finish(){
    if(playing)onFinish();
  }
  function watchStall(delay=8000){
    clearStall();
    if(playing)timeout=setTimeout(finish,delay);
  }
  video.addEventListener("playing",()=>{clearStall();ui.intro.dataset.playing="true";});
  const onBuffer=()=>{if(ui.intro.dataset.playing==="true")watchStall();};
  video.addEventListener("waiting",onBuffer);
  video.addEventListener("stalled",onBuffer);
  video.addEventListener("ended",finish);
  video.addEventListener("error",finish);
  return {
    shouldAutoplay(){
      if(reduced.matches||navigator.connection?.saveData)return false;
      try{return sessionStorage.getItem(seenKey)!=="1";}catch{return false;}
    },
    start(autoplay=false){
      try{sessionStorage.setItem(seenKey,"1");}catch {}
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
      video.src=assetRoot+"fjall-city-opening.mp4?v=harbour-run";
      watchStall(autoplay?3500:8000);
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
      card.classList.toggle("departed",time<6.8);
      const next=chapters.findLastIndex(([start])=>time>=start);
      if(next!==chapter){
        chapter=next;
        caption.textContent=chapters[next][1];
        video.style.setProperty("--opening-focus",chapters[next][2]);
      }
    },
  };
}
