import { AssetContainer } from "@babylonjs/core/assetContainer.js";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader.js";

const collections=["meshes","transformNodes","lights","materials","multiMaterials","textures",
  "geometries","animationGroups","skeletons","morphTargetManagers"];

// Only synchronous builders are captured. Concurrent network imports are
// staged in separate containers and attached inside the callback.
export function ownSceneAssets(world, build, containers=[]) {
  const {scene,shadows}=world;
  const existing=collections.map(key=>new Set([...scene[key],...containers.flatMap(container=>container[key])]));
  const owned=new AssetContainer(scene);
  const collect=()=>collections.forEach((key,i)=>owned[key].push(...scene[key].filter(asset=>!existing[i].has(asset))));
  const dispose=()=>{
    if(scene.isDisposed)return;
    const meshes=new Set([...owned.meshes,...containers.flatMap(container=>container.meshes)]);
    const shadowMap=shadows?.getShadowMap();
    if(shadowMap?.renderList)shadowMap.renderList=shadowMap.renderList.filter(mesh=>!meshes.has(mesh));
    for(const light of scene.lights) {
      if(light.includedOnlyMeshes?.some(mesh=>meshes.has(mesh)))
        light.includedOnlyMeshes=light.includedOnlyMeshes.filter(mesh=>!meshes.has(mesh));
    }
    for(const container of containers)container.dispose();
    owned.dispose();
    shadowMap?.resetRefreshCounter();
  };
  try {
    const value=build();
    collect();
    shadows?.getShadowMap()?.resetRefreshCounter();
    return {value,dispose};
  } catch(error) {
    collect();
    dispose();
    throw error;
  }
}

export async function stageModels(scene, urls) {
  const loaded=await Promise.allSettled(urls.map(url=>LoadAssetContainerAsync(url,scene,{
    pluginOptions:{gltf:{animationStartMode:0}},
  })));
  const failure=loaded.find(result=>result.status==="rejected");
  if(failure){
    for(const result of loaded)if(result.status==="fulfilled")result.value.dispose();
    throw failure.reason;
  }
  return loaded.map(result=>result.value);
}

export function makeZoneCache(world) {
  const zones=new Map();
  const lifetime=world.lowDetail?8:20;
  const parkedLimit=world.lowDetail?1:2;
  let active,nearby,elapsed=0,lastSweep=0;
  function ensure(key,create) {
    if(!key)return Promise.resolve();
    const previous=zones.get(key);
    if(previous){
      previous.last=elapsed;
      return previous.promise;
    }
    const entry={last:elapsed};
    zones.set(key,entry);
    entry.promise=Promise.resolve().then(create).then(scope=>{
      entry.scope=scope;
      entry.last=elapsed;
    }).catch(error=>{
      zones.delete(key);
      throw error;
    });
    return entry.promise;
  }
  return {
    ensure,
    ready:key=>!key||Boolean(zones.get(key)?.scope),
    pin(key){active=key;},
    near(key){nearby=key;},
    sweep(dt){
      elapsed+=dt;
      if(elapsed-lastSweep<.7)return;
      lastSweep=elapsed;
      const parked=[...zones].filter(([key,entry])=>entry.scope&&key!==active&&key!==nearby);
      parked.sort((a,b)=>b[1].last-a[1].last);
      for(const [index,[key,entry]] of parked.entries()){
        if(index>=parkedLimit||elapsed-entry.last>=lifetime){
          entry.scope.dispose();
          zones.delete(key);
        }
      }
    },
  };
}
