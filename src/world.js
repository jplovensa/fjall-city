import { buildDropPods } from "./drop-pods.js";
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
import { LoadAssetContainerAsync, SceneLoader } from "@babylonjs/core/Loading/sceneLoader.js";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator.js";
import { CascadedShadowGenerator } from "@babylonjs/core/Lights/Shadows/cascadedShadowGenerator.js";
import { SSAO2RenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline.js";
import { FxaaPostProcess } from "@babylonjs/core/PostProcesses/fxaaPostProcess.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import "@babylonjs/core/Helpers/sceneHelpers.js";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent.js";
import "@babylonjs/loaders/glTF";
import { MeshoptCompression } from "@babylonjs/core/Meshes/Compression/meshoptCompression.js";

import { vehicles } from "./driver.js";

import { buildClearCoastalSky } from "./coastal-sky.js";
import { finishCoastalEstate } from "./launch-lighting.js";
import { buildMaterialsLab } from "./materials-lab.js";
import { buildCampus } from "./campus.js";
import { buildHarbor } from "./harbor.js";
import { buildFerry } from "./ferry.js";
import { buildCivicDistrict } from "./civic-district.js";
import { buildFactory } from "./factory.js";
import { buildVegetation } from "./vegetation.js";
import { showroomSites } from "./showroom-sites.js";
import { applyMaps, assetRoot, refineCityMaterials } from "./render-materials.js";

export const assets = assetRoot;
MeshoptCompression.Configuration.decoder.url = assets + "meshopt-decoder.js";

export function makeWorld(canvas) {
  const engine = new Engine(canvas, true, { stencil: true, powerPreference: "high-performance" });
  const mobile = matchMedia("(pointer: coarse)").matches;
  const software = /swiftshader|llvmpipe|software/i.test(engine.getGlInfo().renderer);
  const maxPixelRatio = software ? 1 : mobile ? 1.40 : 1.90;
  const maxRenderPixels = software ? 1920 * 1080 : mobile ? 1920 * 1080 : 2560 * 1440;
  const resize = () => {
    const area = Math.max(1, canvas.clientWidth * canvas.clientHeight);
    const pixelRatio = Math.min(window.devicePixelRatio || 1, maxPixelRatio, Math.sqrt(maxRenderPixels / area));
    // Babylon divides the canvas dimensions by its hardware scaling level.
    engine.setHardwareScalingLevel(1 / pixelRatio);
  };
  resize();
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
  // Match the ACES presentation used in SECHA City's walkable neighbourhood.
  scene.imageProcessingConfiguration.exposure = 1.07;
  scene.imageProcessingConfiguration.contrast = 1.06;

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

  const lowDetail = mobile || software;
  const desktop = !lowDetail;
  const cachedShadows = lowDetail;
  const cascades = desktop && CascadedShadowGenerator.IsSupported;
  const shadows = cascades ? new CascadedShadowGenerator(1024, sun, true, camera)
    : new ShadowGenerator(software ? 640 : mobile ? 768 : 1280, sun);
  if (shadows) {
    shadows.usePercentageCloserFiltering = true;
    shadows.filteringQuality = desktop ? ShadowGenerator.QUALITY_MEDIUM : ShadowGenerator.QUALITY_LOW;
    shadows.bias = .001;
    shadows.normalBias = .024;
    shadows.darkness = .24;
  }
  if (cachedShadows) shadows.getShadowMap().refreshRate = 0;
  if (cascades) {
    shadows.numCascades = 3;
    shadows.shadowMaxZ = 145;
    shadows.lambda = .64;
    shadows.stabilizeCascades = true;
    shadows.cascadeBlendPercentage = .13;
  }

  const reflection = new HDRCubeTexture(assets + "coastal-light.hdr", scene, 128, false, true, false, true);
  scene.environmentTexture = reflection;
  scene.environmentIntensity = .76;
  buildClearCoastalSky(scene);
  if (desktop && SSAO2RenderingPipeline.IsSupported) {
    const ambientOcclusion = new SSAO2RenderingPipeline("Architectural contact shadows", scene,
      { ssaoRatio: .5, blurRatio: .75 }, [camera]);
    ambientOcclusion.totalStrength = .48;
    ambientOcclusion.radius = .7;
    ambientOcclusion.base = .24;
    ambientOcclusion.maxZ = 88;
    ambientOcclusion.samples = 8;
    ambientOcclusion.expensiveBlur = false;
    new FxaaPostProcess("Edge anti-aliasing", 1, camera);
  }
  let shadowCentre;
  const recenterLight = (x, y, z) => {
    if (cascades) return;
    const updateDistance = software ? 16 : 9;
    if (cachedShadows && shadowCentre &&
        Math.hypot(x - shadowCentre.x, y - shadowCentre.y, z - shadowCentre.z) < updateDistance) return;
    shadowCentre ??= new Vector3();
    shadowCentre.set(x, y, z);
    const direction = sun.direction;
    sun.position.set(x - direction.x * 99, y - direction.y * 99, z - direction.z * 99);
    if (cachedShadows) shadows.getShadowMap().resetRefreshCounter();
  };
  let sheltered = false;
  function updateLight(dt) {
    const exposure = scene.imageProcessingConfiguration.exposure;
    scene.imageProcessingConfiguration.exposure = exposure+((sheltered?1.17:1.07)-exposure)*(1-Math.exp(-dt*2.8));
  }
  return { engine, scene, camera, shadows, lowDetail, recenterLight, resize, updateLight,
    setSheltered: value=>{sheltered=value;} };

}

async function loadFurnishedSites(scene,sites) {
  const buildings = await Promise.all(sites.map(async ({ asset, version, layers = [], plots, scale = 1 }) => {
    const containers = await Promise.all([asset, ...layers].map(name => LoadAssetContainerAsync(assets + name + ".glb" + (version ? "?v=" + version : ""), scene)));
    const placements = plots.map(([x, y, z, yaw], index) => {
      const placement = new TransformNode(asset + " · plot " + (index + 1), scene);
      placement.position.set(x, y, z);
      placement.scaling.setAll(scale);
      placement.rotationQuaternion = Quaternion.FromEulerAngles(0, yaw, 0);
      return placement;
    });
    for (const container of containers) {
      for (const placement of placements.slice(1)) {
        const copy = container.instantiateModelsToScene(name => placement.name + " · " + name);
        for (const node of copy.rootNodes) node.parent = placement;
      }
      container.addAllToScene();
      for (const node of container.rootNodes) node.parent = placements[0];
    }
    return placements.flatMap(placement => placement.getChildMeshes());
  }));
  return buildings.flat();
}

export async function loadWorld(world, progress) {
  const { scene, shadows } = world;
  const [city, car, veil, showrooms, interiors] = await Promise.all([
    SceneLoader.ImportMeshAsync("", assets, "fjall-city.glb?v=runtime-crowd", scene, progress),
    SceneLoader.ImportMeshAsync("", assets, "fjall-gt.glb", scene),
    SceneLoader.ImportMeshAsync("", assets, "veil-of-light.glb", scene),
    loadFurnishedSites(scene,Object.entries(showroomSites).filter(([id])=>id!=="coastal-estate").map(([,site])=>site)),
    SceneLoader.ImportMeshAsync("", assets, "campus-furnishings.glb?v=office-layout", scene),
  ]);
  const waterMaterials = [];
  const ripple = new Texture(assets + "water-normal.png", scene);
  ripple.uScale = 1;
  ripple.vScale = 1;

  for (const mesh of [...city.meshes, ...veil.meshes, ...showrooms, ...interiors.meshes]) {
    if (!mesh.getTotalVertices()) continue;
    mesh.isPickable = false;
    const ocean = /coastline and horizon/i.test(mesh.name);
    const lake = /freshwater mirror/i.test(mesh.name);
    const pool = /^(Pool water|Reflecting pool)$/i.test(mesh.material?.name ?? "");
    if (ocean || lake || pool) {
      const material = new PBRMaterial(mesh.name + " reflections", scene);
      material.albedoColor = ocean ? new Color3(.031, .19, .247)
        : pool ? new Color3(.034, .22, .23) : new Color3(.038, .19, .19);
      material.roughness = ocean ? .34 : pool ? .21 : .27;
      material.metallic = 0;
      material.indexOfRefraction = 1.333;
      material.environmentIntensity = ocean?.77:.87;
      material.directIntensity = .62;
      material.metallicF0Factor = 1.0;
      material.backFaceCulling = false;
      const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
      const uv = new Float32Array(positions.length / 3 * 2);
      const transform = mesh.computeWorldMatrix(true);
      const point = new Vector3();
      for (let index = 0; index < positions.length; index += 3) {
        point.set(positions[index], positions[index + 1], positions[index + 2]);
        Vector3.TransformCoordinatesToRef(point, transform, point);
        const scale = pool ? .95 : 11.8;
        uv[index / 3 * 2] = point.x / scale;
        uv[index / 3 * 2 + 1] = point.z / scale;
      }
      mesh.setVerticesData(VertexBuffer.UVKind, uv);
      material.bumpTexture = ripple.clone();
      material.bumpTexture.level = ocean?.29:.20;
      waterMaterials.push(material);
      mesh.material = material;
    } else {
      mesh.receiveShadows = Boolean(shadows);
      if (shadows && !/District (01|03|05|12)/.test(mesh.name) && !mesh.material?.needAlphaBlending()) {
        shadows.addShadowCaster(mesh);
      }
    }
    mesh.freezeWorldMatrix();
  }

  refineCityMaterials(city.meshes, shadows);
  let coastPromise;
  let coastPlants=[];
  let nearbyCoast;
  world.coastReady=false;
  world.ensureCoast=()=>{
    if(coastPromise)return coastPromise;
    coastPromise=loadFurnishedSites(scene,[showroomSites["coastal-estate"]]).then(meshes=>{
      for(const mesh of meshes){
        mesh.isPickable=false;
        mesh.receiveShadows=true;
        mesh.freezeWorldMatrix();
        if(!/^(?:Scrub|Palm)/.test(mesh.material?.name??"")&&!mesh.material?.needAlphaBlending())shadows?.addShadowCaster(mesh);
      }
      finishCoastalEstate(meshes,shadows);
      buildCoastalHills();
      coastPlants=meshes.filter(mesh=>/^Scrub/.test(mesh.material?.name??""));
      world.coastReady=true;
    }).catch(error=>{coastPromise=undefined;throw error;});
    return coastPromise;
  };
  world.factoryLights = buildFactory(world);
  const furnitureFinishes = new Set(interiors.meshes.map(mesh => mesh.material).filter(Boolean));
  for(const material of furnitureFinishes) {
    if(material.name === "Campus desk walnut") applyMaps(material, "oak", { maps:"dn", normal:.31 });
    if(material.name === "Campus gallery terrazzo") applyMaps(material, "campus-terrazzo", { maps:"dn", normal:.25 });
  }
  buildCampus(world, interiors.meshes);
  Object.assign(world, buildDropPods(world, veil));
  world.materialExhibits = buildMaterialsLab(world);
  world.setBridgeExploded = buildCivicDistrict(world);
  const buildCoastalHills=buildHarbor(world);
  world.ferry=buildFerry(world);
  const updateVegetation = await buildVegetation(world, city.meshes);
  updateVegetation();

  const root = new TransformNode("Player vehicle", scene);
  car.meshes[0].parent = root;
  const nodes = [...car.meshes, ...car.transformNodes];
  const shellGlass = nodes.find((node) => node.name === "Glasshouse");
  const wheels = nodes.filter((node) => /^Wheel (Front|Rear) [LR]$/.test(node.name));
  for (const wheel of wheels) wheel.rotationQuaternion = null;
  const paint = scene.getMaterialByName("Body | sandstone metallic");
  if (paint instanceof PBRMaterial) {
    paint.roughness = .31;
    paint.clearCoat.isEnabled = true;
    paint.clearCoat.intensity = .82;
    paint.clearCoat.roughness = .135;
  }

  for (const mesh of car.meshes) {
    if (!mesh.getTotalVertices()) continue;
    mesh.isPickable = false;
    mesh.receiveShadows = Boolean(shadows);
    if (!world.lowDetail) shadows.addShadowCaster(mesh);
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
    root, gate,
    updateVegetation() {
      updateVegetation();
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
    updateWater(elapsed) {
      for (const material of waterMaterials) {
        material.bumpTexture.uOffset = elapsed * .009;
        material.bumpTexture.vOffset = elapsed * .004;
      }
    },
    setVehicle(vehicle) {
      if (paint) paint.albedoColor = new Color3(...vehicles[vehicle].colour);
    },
    place(driver) {
      root.position.set(driver.x, driver.y + .08, driver.z);
      root.rotation.y = driver.yaw;
      for (const wheel of wheels) {
        wheel.rotation.x = driver.spin;
        if (wheel.name.includes("Front")) wheel.rotation.y = driver.steer * .28;
      }
    },
  };
}
