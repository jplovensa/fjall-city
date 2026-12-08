import { assetRoot } from "./render-materials.js";

export function makeOpening(ui, onFinish) {
  const video=ui["intro-video"];
  const progress=ui["intro-progress"];
  const card=ui["intro-card"];
  const caption=ui["intro-caption"];
  const sound=ui["intro-sound"];
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let playing=false, timeout, chapter=-1, request=0, portrait=false;
  const seenKey="fjall-city-opening-sharp-seen";
  const chapters=[
    [0,"Harbour Bend","49%"],
    [66/24,"Coastal route","50%"],
    [117/24,"Ferry to Ribbon Pier","53%"],
    [202/24,"Fjäll City skyline","50%"],
  ];
  const cityChapter=chapters.length-1;
  const syncSound=()=>{sound.textContent=video.muted?"Play with sound":"Mute sound";};
  sound.addEventListener("click",()=>{
    if(!playing||reduced.matches)return;
    video.muted=!video.muted;
    syncSound();
  });
  video.addEventListener("volumechange",syncSound);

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
      portrait=matchMedia("(orientation: portrait) and (max-width: 820px)").matches;
      video.style.setProperty("--opening-focus",portrait?"50%":chapters[0][2]);
      delete ui.intro.dataset.cityReveal;
      ui.intro.dataset.motion=reduced.matches?"still":"video";
      sound.hidden=reduced.matches;
      video.muted=autoplay;
      syncSound();
      if(reduced.matches){
        timeout=setTimeout(finish,2500);
        return;
      }
      const file=portrait?"fjall-city-opening-mobile.mp4":"fjall-city-opening.mp4";
      video.src=assetRoot+file+"?v=opening-sharp";
      watchStall(autoplay?3500:8000);
      video.play().catch(()=>{if(request===current)finish();});
    },
    stop(){
      request++;
      playing=false;
      delete ui.intro.dataset.playing;
      clearStall();
      video.pause();
      video.muted=true;
      if(video.hasAttribute("src")){
        video.removeAttribute("src");
        video.load();
      }
    },
    frame(){
      if(!playing||!Number.isFinite(video.duration)||video.duration<=0)return;
      const time=video.currentTime;
      progress.style.transform=`scaleX(${Math.min(1,time/video.duration)})`;
      card.classList.toggle("departed",time<chapters[cityChapter][0]+.43);
      const next=chapters.findLastIndex(([start])=>time>=start);
      if(next!==chapter){
        chapter=next;
        ui.intro.toggleAttribute("data-city-reveal",next===cityChapter);
        caption.textContent=chapters[next][1];
        video.style.setProperty("--opening-focus",portrait?"50%":chapters[next][2]);
      }
    },
  };
}
