import { CascadedShadowGenerator } from "@babylonjs/core/Lights/Shadows/cascadedShadowGenerator.js";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator.js";
import { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline.js";
import { SSAO2RenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline.js";

const tiers = [
  { shadows:1536, samples:4, pixelRatio:1.65, pixels:2560*1440, bloom:true, ao:true, optics:true },
  { shadows:1024, samples:2, pixelRatio:1.35, pixels:1920*1080, bloom:true, ao:false, optics:true },
  { shadows:768, samples:1, pixelRatio:1.05, pixels:1440*900, bloom:false, ao:false, optics:false },
  { shadows:512, samples:1, pixelRatio:.80, pixels:1024*768, bloom:false, ao:false, optics:false },
];

export function makeRenderQuality(scene, camera, sun, canvas, { mobile, software, lowMemory }) {
  const engine=scene.getEngine();
  const caps=engine.getCaps();
  const bestTier=software?3:mobile||lowMemory||engine.webGLVersion<2?2:0;
  const roomForPost=!software && engine.webGLVersion>=2;
  const hdr=Boolean(caps.textureHalfFloatRender || caps.textureFloatRender);
  let tier=Math.max(2,bestTier);
  const initialMapSize=tiers[tier].shadows;
  const cascades=bestTier===0 && CascadedShadowGenerator.IsSupported;
  const shadows=cascades
    ? new CascadedShadowGenerator(initialMapSize,sun,true,camera)
    : new ShadowGenerator(initialMapSize,sun);
  if(engine.webGLVersion>=2)shadows.usePercentageCloserFiltering=true;
  else shadows.usePoissonSampling=true;
  shadows.darkness=.24;
  if(cascades){
    shadows.numCascades=3;
    shadows.shadowMaxZ=118;
    shadows.lambda=.73;
    shadows.stabilizeCascades=true;
    shadows.cascadeBlendPercentage=.14;
  }

  const pipeline=roomForPost ? new DefaultRenderingPipeline("Architectural presentation",hdr,scene,[camera],false) : null;
  if(pipeline){
    pipeline.bloomThreshold=1.08;
    pipeline.bloomWeight=.08;
    pipeline.bloomKernel=40;
    pipeline.depthOfField.focalLength=42;
    pipeline.depthOfField.lensSize=42;
    pipeline.depthOfField.fStop=22;
  }

  let ao,focusDistance,blur=0;
  const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)");
  const resize=()=>{
    const {pixelRatio,pixels}=tiers[tier];
    const area=Math.max(1,canvas.clientWidth*canvas.clientHeight);
    const ratio=Math.min(window.devicePixelRatio||1,pixelRatio,Math.sqrt(pixels/area));
    engine.setHardwareScalingLevel(1/ratio);
  };
  function disableFocus(){
    if(pipeline?.depthOfFieldEnabled){
      pipeline.depthOfFieldEnabled=false;
      pipeline.prepare();
      scene.disableDepthRenderer(camera);
    }
    blur=0;
  }
  function applyTier(){
    const settings=tiers[tier];
    const samples=Math.min(settings.samples,caps.maxMSAASamples||1);
    if(cascades){
      shadows.numCascades=tier>=2?2:3;
      shadows.shadowMaxZ=tier>=2?86:118;
    }
    if(shadows.mapSize!==settings.shadows)shadows.mapSize=settings.shadows;
    shadows.filteringQuality=tier===0?ShadowGenerator.QUALITY_MEDIUM:ShadowGenerator.QUALITY_LOW;
    shadows.bias=cascades?.00072:.00115;
    shadows.normalBias=tier===0?.014:.026;
    shadows.getShadowMap().refreshRate=cascades?(tier>=2?2:1):0;
    if(!settings.ao&&ao){
      ao.dispose();
      ao=undefined;
      scene.disablePrePassRenderer();
    }else if(settings.ao&&!ao&&SSAO2RenderingPipeline.IsSupported){
      ao=new SSAO2RenderingPipeline("Architectural contact",scene,{ssaoRatio:.45,blurRatio:.60},[camera]);
      ao.totalStrength=.34;
      ao.radius=.65;
      ao.base=.17;
      ao.maxZ=68;
      ao.samples=8;
      ao.expensiveBlur=false;
    }
    if(scene.prePassRenderer)scene.prePassRenderer.samples=samples;
    if(pipeline){
      if(!settings.optics&&pipeline.depthOfFieldEnabled){
        pipeline.depthOfFieldEnabled=false;
        scene.disableDepthRenderer(camera);
        blur=0;
      }
      pipeline.samples=samples;
      pipeline.fxaaEnabled=samples===1;
      pipeline.bloomEnabled=settings.bloom&&hdr;
      pipeline.prepare();
    }
    resize();
  }
  applyTier();

  // Use sustained browser frame times. Discard hidden-tab spikes and load
  // frames, then wait before probing a higher setting again.
  let count=0,slow=0,windowSeconds=0,good=0,bad=0,cooldown=3;
  function measure(seconds){
    if(document.hidden||seconds<=0||seconds>.5){
      count=slow=windowSeconds=good=bad=0;
      return;
    }
    cooldown-=seconds;
    if(cooldown>0)return;
    windowSeconds+=seconds;
    count++;
    if(seconds>.026)slow++;
    if(windowSeconds<1.6)return;
    const ms=1000*windowSeconds/count;
    const stuttering=slow/count>.20;
    bad=ms>18.4||stuttering?bad+1:0;
    good=ms<17.3&&!stuttering?good+1:0;
    count=slow=windowSeconds=0;
    const next=bad>=(ms>29?1:2)?Math.min(tiers.length-1,tier+1)
      : good>=9?Math.max(bestTier,tier-1):tier;
    if(next!==tier){
      cooldown=next<tier?4:6;
      tier=next;
      good=bad=0;
      applyTier();
    }
  }

  function frame(seconds, dt, moving){
    measure(seconds);
    const distance=focusDistance;
    focusDistance=undefined;
    if(!pipeline||!tiers[tier].optics)return;
    if(moving||reducedMotion.matches){
      disableFocus();
      return;
    }
    const optics=pipeline.depthOfField;
    if(distance!==undefined){
      if(!pipeline.depthOfFieldEnabled){
        optics.focusDistance=distance*1000;
        optics.fStop=22;
        pipeline.depthOfFieldEnabled=true;
        pipeline.prepare();
      }
      optics.focusDistance+=(distance*1000-optics.focusDistance)*(1-Math.exp(-dt*5));
      blur=Math.min(1,blur+dt*2.4);
    }else if(pipeline.depthOfFieldEnabled)blur=Math.max(0,blur-dt*3.5);
    if(pipeline.depthOfFieldEnabled){
      optics.fStop=22-17*blur;
      if(!blur&&distance===undefined)disableFocus();
    }
  }
  return { shadows, cascades, resize, frame,
    focus(metres){ if(metres>=.55 && metres<=22)focusDistance=metres; },
  };
}
