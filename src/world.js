import { makeVehicleBody } from "./vehicle-body.js";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color.js";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { Engine } from "@babylonjs/core/Engines/engine.js";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera.js";
import { HDRCubeTexture } from "@babylonjs/core/Materials/Textures/hdrCubeTexture.js";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight.js";
import { ImageProcessingConfiguration } from "@babylonjs/core/Materials/imageProcessingConfiguration.js";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder.js";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder.js";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial.js";
import { Scene } from "@babylonjs/core/scene.js";
import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import "@babylonjs/core/Helpers/sceneHelpers.js";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent.js";
import "@babylonjs/loaders/glTF";
import { MeshoptCompression } from "@babylonjs/core/Meshes/Compression/meshoptCompression.js";

import { vehicles } from "./driver.js";
import { campus } from "./campus-site.js";
import { materialLab } from "./materials-lab-site.js";
import { pods } from "./drop-pod-site.js";
import { makeRenderQuality } from "./render-quality.js";
import { createWaterMaterials } from "./water-material.js";

import { buildClearCoastalSky } from "./coastal-sky.js";
import { showroomSites } from "./showroom-sites.js";
import { makeZoneCache, ownSceneAssets, stageModels } from "./scene-assets.js";
import { applyMaps, assetRoot, refineCityMaterials } from "./render-materials.js";
import { hills } from "./harbor-sites.js";
import { offsetFurniture } from "./ribbon-furniture-layout.js";
import { estateRoomFurniture, ribbonEstatePlans } from "./ribbon-estate-plans.js";
import { hillVillaFurniture, hillVillaPlans } from "./hill-villa-plans.js";

export const assets = assetRoot;
MeshoptCompression.Configuration.decoder.url = assets + "meshopt-decoder.js";

export function makeWorld(canvas) {
  const engine = new Engine(canvas, true, { stencil: true, powerPreference: "high-performance" });
  const mobile = matchMedia("(pointer: coarse)").matches;
  const software = /swiftshader|llvmpipe|software/i.test(engine.getGlInfo().renderer);
  const scene = new Scene(engine);
  scene.useRightHandedSystem = true;
  scene.clearColor = new Color4(.69, .79, .84, 1);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogColor = new Color3(.68, .78, .82);
  scene.fogDensity = .00102;
  scene.skipPointerMovePicking = true;
  scene.skipPointerDownPicking = true;
  scene.skipPointerUpPicking = true;
  scene.ambientColor = new Color3(.28, .31, .30);
  scene.imageProcessingConfiguration.toneMappingEnabled = true;
  scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  scene.imageProcessingConfiguration.exposure = 1.04;
  scene.imageProcessingConfiguration.contrast = 1.035;

  const camera = new FreeCamera("Camera", new Vector3(68, 24, 48), scene);
  camera.setTarget(new Vector3(-5, 7, -7));
  camera.minZ = .07;
  camera.maxZ = 5800;
  camera.fov = .89;
  const sun = new DirectionalLight("Coastal sun", new Vector3(-.53, -.65, -.55).normalize(), scene);
  sun.position = new Vector3(-105, 130, 51);
  sun.intensity = 2.23;
  sun.diffuse = new Color3(1, .91, .78);
  sun.shadowMinZ = .4;
  sun.shadowMaxZ = 215;
  sun.shadowFrustumSize = 115;
  const fill = new HemisphericLight("Skylight", new Vector3(0, 1, -.3), scene);
  fill.intensity = .77;
  fill.diffuse = new Color3(.85, .94, 1);
  fill.groundColor = new Color3(.45, .38, .28);

  const caps=engine.getCaps();
  const deviceMemory=navigator.deviceMemory;
  const lowMemory=(Number.isFinite(deviceMemory)&&deviceMemory<=4)||caps.maxTextureSize<8192;
  const lowDetail=mobile||software||lowMemory;
  const quality=makeRenderQuality(scene,camera,sun,canvas,{mobile,software,lowMemory});
  const {shadows,cascades}=quality;
  // Linear, mip-filtered Radiance IBL for physically based diffuse and specular.
  scene.environmentTexture=new HDRCubeTexture(assets+"coastal-light.hdr",scene,128,false,true,false,true);
  scene.environmentIntensity=.82;
  buildClearCoastalSky(scene);
  let shadowCentre;
  const recenterLight = (x, y, z) => {
    if (cascades) return;
    const updateDistance = software ? 16 : 9;
    if (shadowCentre &&
        Math.hypot(x - shadowCentre.x, y - shadowCentre.y, z - shadowCentre.z) < updateDistance) return;
    shadowCentre ??= new Vector3();
    shadowCentre.set(x, y, z);
    const direction = sun.direction;
    sun.position.set(x - direction.x * 99, y - direction.y * 99, z - direction.z * 99);
    shadows.getShadowMap().resetRefreshCounter();
  };
  let sheltered = false;
  function updateLight(dt) {
    const exposure = scene.imageProcessingConfiguration.exposure;
    const next=sheltered?1.13:1.04;
    const change=(next-exposure)*(1-Math.exp(-dt*2.8));
    if(Math.abs(next-exposure)>.0003)scene.imageProcessingConfiguration.exposure=exposure+change;
  }
  return { engine, scene, camera, shadows, lowDetail, recenterLight, resize:quality.resize, updateLight,
    updateRendering:quality.frame, focusInspection:quality.focus,
    setSheltered: value=>{sheltered=value;} };

}

function placeShowroom(scene,site,containers) {
  const placements=site.plots.map(([x,y,z,yaw],index)=>{
    const placement=new TransformNode(site.asset+" · plot "+(index+1),scene);
    placement.position.set(x,y,z);
    placement.scaling.setAll(site.scale??1);
    placement.rotationQuaternion=Quaternion.FromEulerAngles(0,yaw,0);
    return placement;
  });
  for(const container of containers){
    for(const placement of placements.slice(1)){
      const copy=container.instantiateModelsToScene(name=>placement.name+" · "+name);
      for(const node of copy.rootNodes)node.parent=placement;
    }
    container.addAllToScene();
    for(const node of container.rootNodes)node.parent=placements[0];
  }
  return placements.flatMap(placement=>placement.getChildMeshes());
}

export async function loadWorld(world, progress) {
  const {scene,shadows}=world;
  const [city,car]=await Promise.all([
    SceneLoader.ImportMeshAsync("",assets,"fjall-city.glb?v=runtime-crowd",scene,progress),
    SceneLoader.ImportMeshAsync("",assets,"fjall-gt.glb",scene),
  ]);
  const water=createWaterMaterials(scene,assets);
  function prepareMeshes(meshes,coast=false){
    for(const mesh of meshes){
      if(!mesh.getTotalVertices())continue;
      mesh.isPickable=false;
      const ocean=/coastline and horizon/i.test(mesh.name);
      const lake=/freshwater mirror/i.test(mesh.name);
      const pool=/^(Pool water|Reflecting pool)$/i.test(mesh.material?.name??"");
      if(ocean||lake||pool)water.assign(mesh,ocean?"fjord":pool?"pool":"lake");
      else{
        mesh.receiveShadows=Boolean(shadows);
        if(!/District (01|03|05|12)/.test(mesh.name)&&!mesh.material?.needAlphaBlending()&&
           !(coast&&/^(?:Scrub|Palm)/.test(mesh.material?.name??"")))shadows?.addShadowCaster(mesh);
      }
      mesh.freezeWorldMatrix();
    }
  }
  prepareMeshes(city.meshes);
  refineCityMaterials(city.meshes,shadows);
  const cache=makeZoneCache(world);
  let harborPromise,civicPromise,landscapePromise;
  let updateVegetation,coastPlants=[],nearbyCoast=false;
  world.factoryLights=[];
  const ensureHarbor=()=>harborPromise??=Promise.all([import("./harbor.js"),import("./ferry.js")])
    .then(([{buildHarbor},{buildFerry}])=>{
      buildHarbor(world);
      world.ferry=buildFerry(world);
      shadows?.getShadowMap()?.resetRefreshCounter();
    }).catch(error=>{harborPromise=undefined;throw error;});
  const ensureCivic=()=>civicPromise??=import("./civic-district.js").then(({buildCivicDistrict})=>{
    world.setBridgeExploded=buildCivicDistrict(world);
    const lights=scene.getMaterialByName("Warm architectural lighting");
    if(lights instanceof PBRMaterial)lights.emissiveIntensity=1.65;
    shadows?.getShadowMap()?.resetRefreshCounter();
  }).catch(error=>{civicPromise=undefined;throw error;});
  let allowBackground=()=>true;
  function ensureLandscape(){
    return landscapePromise??=import("./vegetation.js").then(({buildVegetation})=>buildVegetation(world,city.meshes,allowBackground))
      .then(update=>{updateVegetation=update;update();shadows?.getShadowMap()?.resetRefreshCounter();})
      .catch(error=>{landscapePromise=undefined;throw error;});
  }
  world.startBackground=(allowed)=>{
    allowBackground=allowed;
    const load=async()=>{
      await Promise.all([ensureCivic(),ensureLandscape()]);
    };
    const run=()=>{
      if(!allowed()){setTimeout(run,350);return;}
      load().catch(error=>console.warn("City detail could not load",error));
    };
    if(window.requestIdleCallback)window.requestIdleCallback(run,{timeout:4000});
    else setTimeout(run,850);
  };

  const siteKey=(id,group)=>id==="solara"?group??"estate":
    ["coastal-estate","coastal-hills"].includes(id)?"coastal-estate":
    ["studio","workers","office"].includes(id)?"campus":
    ["veil","factory","drop-pods","lab"].includes(id)||showroomSites[id]?id:undefined;
  const urlsFor=site=>[site.asset,...(site.layers??[])].map(name=>assets+name+".glb"+(site.version?"?v="+site.version:""));
  async function withModels(urls,build){
    const containers=await stageModels(scene,urls);
    return ownSceneAssets(world,()=>build(containers),containers);
  }
  async function buildZone(key){
    if(showroomSites[key]){
      const site=showroomSites[key];
      const coast=key==="coastal-estate";
      const [lighting,hillside,earthwork,interiors,villaRooms]=coast?await Promise.all([
        import("./launch-lighting.js"),import("./coastal-hills.js"),
        import("./ribbon-earthwork.js"),import("./ribbon-furnishings.js"),import("./hill-villa-interiors.js"),
      ]):[];
      if(coast)await ensureHarbor();
      const urls=urlsFor(site);
      if(coast)urls.push(assets+"coastal-trees.glb",assets+(import.meta.env.DEV?"veil-of-light.glb":"ribbon-room-props.glb"));
      const scope=await withModels(urls,containers=>{
        const meshes=placeShowroom(scene,site,coast?containers.slice(0,-2):containers);
        const gardenCut=coast?earthwork.shapeEstateGround(meshes):undefined;
        prepareMeshes(meshes,coast);
        if(coast){
          lighting.finishCoastalEstate(meshes,shadows);
          hillside.buildCoastalHills(world,gardenCut.originalHeight,containers.at(-2),gardenCut.retaining);
          villaRooms.buildCoastInteriors(world,hills,ribbonEstatePlans);
          const furnishings=[[],[]];
          for(const {x,y,z,style} of hills){
            const items=hillVillaFurniture(hillVillaPlans[style]);
            furnishings[x<-65?0:1].push(...offsetFurniture(items,[x,y,z]));
          }
          interiors.placeRibbonFurniture(world,containers.at(-1),[
            {name:"Ribbon ridge villas",items:furnishings[0]},
            {name:"Ribbon lagoon villas",items:furnishings[1]},
            ...ribbonEstatePlans.map(plan=>({
              name:plan.title,items:offsetFurniture(estateRoomFurniture(plan),[0,plan.level,0]),
            })),
          ]);
          world.coastalTerrain=gardenCut.originalHeight;
          coastPlants=meshes.filter(mesh=>/^Scrub/.test(mesh.material?.name??""));
          nearbyCoast=false;
        }
      });
      return {...scope,dispose(){scope.dispose();if(coast){coastPlants=[];world.coastalTerrain=undefined;}}};
    }
    if(key==="veil")return withModels([assets+"veil-of-light.glb"],([container])=>{
      container.addAllToScene();
      prepareMeshes(container.meshes);
    });
    if(key==="campus"){
      const {buildCampus}=await import("./campus.js");
      return withModels([assets+"campus-furnishings.glb?v=office-layout"],([container])=>{
        container.addAllToScene();
        prepareMeshes(container.meshes);
        for(const material of container.materials){
          if(material.name==="Campus desk walnut")applyMaps(material,"oak",{maps:"dn",normal:.31});
          if(material.name==="Campus gallery terrazzo")applyMaps(material,"campus-terrazzo",{maps:"dn",normal:.25});
        }
        buildCampus(world,container.meshes);
      });
    }
    if(key==="factory"){
      const {buildFactory}=await import("./factory.js");
      const scope=ownSceneAssets(world,()=>buildFactory(world));
      world.factoryLights=scope.value;
      return {...scope,dispose(){scope.dispose();world.factoryLights=[];}};
    }
    if(key==="lab"){
      const {buildMaterialsLab}=await import("./materials-lab.js");
      const scope=ownSceneAssets(world,()=>buildMaterialsLab(world));
      world.materialExhibits=scope.value;
      return {...scope,dispose(){scope.dispose();world.materialExhibits=undefined;}};
    }
    const {buildDropPods}=await import("./drop-pods.js");
    // Drop Pod furniture prototypes use the Veil source; this container is
    // independent of the walkthrough so either zone can be evicted.
    const scope=await withModels([assets+(import.meta.env.DEV?"veil-of-light.glb":"veil-pod-props.glb")],([prototype])=>{
      prototype.addAllToScene();
      for(const root of prototype.rootNodes)root.setEnabled(false);
      Object.assign(world,buildDropPods(world,prototype));
    });
    return {...scope,dispose(){scope.dispose();world.podAssembly=world.setPodFinish=undefined;}};
  }
  world.ensureSite=(id,group)=>{
    if(id==="harbor")return ensureHarbor();
    if(id==="hall"||id==="bridge")return ensureCivic();
    const key=siteKey(id,group);
    return cache.ensure(key,()=>buildZone(key));
  };
  world.siteReady=(id,group)=>id==="harbor"?Boolean(world.ferry):
    id==="hall"||id==="bridge"?Boolean(world.setBridgeExploded):cache.ready(siteKey(id,group));
  world.setDetailSite=(id,group)=>cache.pin(siteKey(id,group));
  world.ensureCoast=()=>world.ensureSite("coastal-estate");
  Object.defineProperty(world,"coastReady",{get:()=>cache.ready("coastal-estate")});
  const locations=[
    ["factory",[[121,0,165]]],["veil",[[16,0,67]]],
    ["campus",[campus.office.origin,campus.studio.origin,campus.workers.origin]],
    ["lab",[materialLab.origin]],["drop-pods",pods.map(pod=>pod.origin)],
    ...Object.entries(showroomSites).filter(([key])=>key!=="coastal-estate").map(([key,site])=>[key,site.plots]),
  ];
  let streamClock=.65, streamKey;
  world.updateZoneStreaming=(dt,driving)=>{
    cache.sweep(dt);
    if(!driving){
      if(streamKey){streamKey=undefined;cache.near(undefined);}
      return;
    }
    streamClock+=dt;
    if(streamClock<.65)return;
    streamClock=0;
    const {x,z}=world.camera.position;
    let nearest,range=world.lowDetail?57:82;
    for(const [key,plots] of locations)for(const [a,,b] of plots){
      const distance=Math.hypot(x-a,z-b);
      if(distance<range){nearest=key;range=distance;}
    }
    if(nearest!==streamKey){
      streamKey=nearest;
      cache.near(nearest);
      if(nearest)cache.ensure(nearest,()=>buildZone(nearest)).catch(error=>{
        if(streamKey===nearest)streamKey=undefined;
        console.warn("Could not stream city detail",error);
      });
    }
  };

  const root = new TransformNode("Player vehicle", scene);
  car.meshes[0].parent = root;
  const nodes = [...car.meshes, ...car.transformNodes];
  const shellGlass = nodes.find((node) => node.name === "Glasshouse");
  const wheels = nodes.filter((node) => /^Wheel (Front|Rear) [LR]$/.test(node.name));
  for (const wheel of wheels) wheel.rotationQuaternion = null;
  const paint = scene.getMaterialByName("Body | sandstone metallic");
  const paintFinishes={
    gt:{roughness:.255,coat:.90,coatRoughness:.115},
    touring:{roughness:.31,coat:.82,coatRoughness:.16},
  };
  function setVehicle(vehicle){
    if(!(paint instanceof PBRMaterial))return;
    const finish=paintFinishes[vehicle];
    paint.albedoColor.set(...vehicles[vehicle].colour);
    paint.roughness=finish.roughness;
    paint.metallic=.62;
    paint.environmentIntensity=1.05;
    paint.clearCoat.isEnabled=true;
    paint.clearCoat.intensity=finish.coat;
    paint.clearCoat.roughness=finish.coatRoughness;
    paint.clearCoat.indexOfRefraction=1.48;
  }
  setVehicle("gt");
  const headlights=scene.getMaterialByName("Daytime LEDs");
  if(headlights instanceof PBRMaterial){
    headlights.emissiveColor.set(.89,.95,1);
    headlights.emissiveIntensity=1.9;
  }

  for (const mesh of car.meshes) {
    if (!mesh.getTotalVertices()) continue;
    mesh.isPickable = false;
    mesh.receiveShadows = Boolean(shadows);
    if (!world.lowDetail) shadows.addShadowCaster(mesh);
  }
  const peerPieces = car.meshes.filter(mesh => mesh.getTotalVertices() && (
    /^(Sculpted body|Roof|Glasshouse|Front light|Tail light|Front intake|Rear diffuser|Tyre(?:\.|$)|Wheel barrel)/.test(mesh.name)));
  const peerPaints = new Map();
  const carInverse=root.computeWorldMatrix(true).clone().invert();
  const templates=peerPieces.map(mesh=>({
    mesh, pose:mesh.computeWorldMatrix(true).multiply(carInverse),
  }));

  const isTrim=name=>/^(Front intake|Rear diffuser|Front light|Tail light)/.test(name);
  const body=nodes.find(node=>node.name==="Sculpted body");
  const playerShell=makeVehicleBody(body,nodes.filter(node=>isTrim(node.name)));
  let pristineBody;

  function applyDents(dents) {
    if (dents.size && !pristineBody && body) {
      pristineBody=body.clone("Undamaged body for other cars",body.parent,true);
      pristineBody.isVisible=false;
    }
    playerShell.apply(dents);
  }

  const trafficLooks={
    estate:{colour:[.20,.34,.31],height:1.14,length:1.09},
    coupe:{colour:[.59,.16,.095],height:.82,length:.94},
    compact:{colour:[.74,.73,.59],height:1.15,length:.79},
    saloon:{colour:[.22,.34,.53],height:.96,length:.99},
    shuttle:{colour:[.72,.60,.32],height:1.37,length:1.15},
  };

  let brakePaint;
  function makePeerCar(kind,appearance) {
    const chassis = new TransformNode("Remote vehicle", scene);
    const look=trafficLooks[appearance];
    const finish=look ? kind+":"+appearance : kind;
    if (!peerPaints.has(finish) && paint instanceof PBRMaterial) {
      const remotePaint=paint.clone("Remote "+finish+" paint");
      remotePaint.albedoColor.set(...(look?.colour??vehicles[kind].colour));
      peerPaints.set(finish,remotePaint);
    }
    let peerBody;
    const trim=[], tail=[];
    for (const {mesh,pose} of templates) {
      const source=mesh===body && pristineBody ? pristineBody : mesh;
      const copy=source.clone("Remote "+mesh.name,chassis,true);
      copy.rotationQuaternion=new Quaternion();
      pose.decompose(copy.scaling,copy.rotationQuaternion,copy.position);
      copy.isVisible=true;
      copy.isPickable=false;
      if (mesh.material===paint) copy.material=peerPaints.get(finish);
      if (look && /^(Roof|Glasshouse)$/.test(mesh.name)) {
        copy.scaling.y*=look.height;
        copy.position.y+=.86*(1-look.height);
        copy.scaling.z*=look.length;
      }
      if (mesh===body) peerBody=copy;
      if (isTrim(mesh.name)) trim.push(copy);
      if (look && /^Tail light/.test(mesh.name) && mesh.material instanceof PBRMaterial) {
        if (!brakePaint) {
          brakePaint=mesh.material.clone("Traffic brake lamps");
          brakePaint.emissiveColor.set(1,.064,.025);
          brakePaint.emissiveIntensity=2.25;
        }
        tail.push([copy,mesh.material]);
      }
    }
    if (tail.length) {
      let previous;
      chassis.setTrafficBrake=active=>{
        if (active===previous) return;
        previous=active;
        for (const [lamp,normal] of tail) lamp.material=active ? brakePaint : normal;
      };
    }
    chassis.vehicleBody=makeVehicleBody(peerBody,trim);
    return chassis;
  }

  let smoke;
  const smokeAt=new Vector3();
  function showCrashSmoke(active, driver, paused) {
    if (!active) {
      if (smoke?.isStarted() && !smoke.isStopping()) { smoke.stop(); smoke.reset(); }
      return;
    }
    if (!smoke) {
      const texture=new DynamicTexture("Soft accident smoke",32,scene,false);
      const ctx=texture.getContext(), gradient=ctx.createRadialGradient(16,16,1,16,16,15.5);
      gradient.addColorStop(0,"rgba(255,255,255,.82)");
      gradient.addColorStop(.52,"rgba(255,255,255,.38)");
      gradient.addColorStop(1,"rgba(255,255,255,0)");
      ctx.fillStyle=gradient;
      ctx.fillRect(0,0,32,32);
      texture.hasAlpha=true;
      texture.update();
      smoke=new ParticleSystem("Disabled vehicle smoke",world.lowDetail?24:38,scene);
      smoke.particleTexture=texture;
      smoke.emitter=smokeAt;
      smoke.emitRate=world.lowDetail?8:12;
      smoke.minLifeTime=.65;
      smoke.maxLifeTime=1.7;
      smoke.minSize=.22;
      smoke.maxSize=.67;
      smoke.minEmitPower=.36;
      smoke.maxEmitPower=.82;
      smoke.direction1.set(-.23,.7,-.14);
      smoke.direction2.set(.28,1.24,.20);
      smoke.minAngularSpeed=-.68;
      smoke.maxAngularSpeed=.57;
      smoke.color1.set(.46,.48,.47,.51);
      smoke.color2.set(.61,.60,.55,.37);
      smoke.colorDead.set(.61,.60,.55,0);
      smoke.blendMode=ParticleSystem.BLENDMODE_STANDARD;
    }
    smokeAt.set(driver.x+Math.sin(driver.yaw)*1.37,driver.y+.80,driver.z+Math.cos(driver.yaw)*1.37);
    if (paused) { if (smoke.isStarted() && !smoke.isStopping()) { smoke.stop(); smoke.reset(); } }
    else if (!smoke.isStarted() || smoke.isStopping()) smoke.start();
  }

  const gateMaterial = new StandardMaterial("Waypoint material", scene);
  gateMaterial.disableLighting = true;
  gateMaterial.emissiveColor = new Color3(.66, .92, .38);
  gateMaterial.alpha = .78;
  const gate = new TransformNode("Quest waypoint", scene);
  const ring = CreateTorus("Waypoint ring", { diameter: 7, thickness: .095, tessellation: 72 }, scene);
  ring.parent = gate;
  ring.material = gateMaterial;
  ring.position.y = .035;
  const post = CreateCylinder("Waypoint beacon", { height: 6, diameter: .085, tessellation: 8 }, scene);
  post.parent = gate;
  post.material = gateMaterial;
  post.position.y = 3;
  gate.setEnabled(false);

  return {
    root, gate, makePeerCar, showCrashSmoke, applyDents,
    updateVegetation() {
      updateVegetation?.();
      const cam=world.camera.position;
      const near=Math.hypot(cam.x-12,cam.z+403)<(world.lowDetail?170:210);
      if(nearbyCoast!==near&&coastPlants.length){
        for(const mesh of coastPlants)mesh.setEnabled(near);
        nearbyCoast=near;
      }
    },
    setCockpit(active) {
      if (shellGlass instanceof AbstractMesh) shellGlass.isVisible = !active;
    },
    updateWater:water.frame,
    setVehicle,
    place(driver) {
      root.position.set(driver.x, driver.y + .08, driver.z);
      root.rotation.set(driver.pitch ?? 0, driver.yaw, driver.roll ?? 0);
      for (const wheel of wheels) {
        wheel.rotation.x = driver.spin;
        if (wheel.name.includes("Front")) wheel.rotation.y = driver.steer * .28;
      }
    },
  };
}
