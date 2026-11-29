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
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import "@babylonjs/core/Helpers/sceneHelpers.js";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent.js";
import "@babylonjs/loaders/glTF";
import { MeshoptCompression } from "@babylonjs/core/Meshes/Compression/meshoptCompression.js";

import { vehicles } from "./driver.js";

import { buildFactory } from "./factory.js";
import { buildVegetation } from "./vegetation.js";
import { assetRoot, refineCityMaterials } from "./render-materials.js";

export const assets = assetRoot;
MeshoptCompression.Configuration.decoder.url = assets + "meshopt-decoder.js";

export function makeWorld(canvas) {
  const engine = new Engine(canvas, true, { stencil: true, powerPreference: "high-performance" });
  const mobile = matchMedia("(pointer: coarse)").matches;
  const software = /swiftshader|llvmpipe|software/i.test(engine.getGlInfo().renderer);
  engine.setHardwareScalingLevel(software ? 1.5 : Math.max(1, devicePixelRatio / (mobile ? 1 : 1.25)));
  const scene = new Scene(engine);
  scene.useRightHandedSystem = true;
  scene.clearColor = new Color4(.54, .66, .74, 1);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogColor = new Color3(.55, .65, .68);
  scene.fogDensity = .00118;
  scene.skipPointerMovePicking = true;
  scene.skipPointerDownPicking = true;
  scene.skipPointerUpPicking = true;
  scene.ambientColor = new Color3(.33, .35, .32);
  scene.imageProcessingConfiguration.toneMappingEnabled = true;
  scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  scene.imageProcessingConfiguration.exposure = 1.06;
  scene.imageProcessingConfiguration.contrast = 1.06;

  const camera = new FreeCamera("Camera", new Vector3(68, 24, 48), scene);
  camera.setTarget(new Vector3(-5, 7, -7));
  camera.minZ = .07;
  camera.maxZ = 5800;
  camera.fov = .89;
  const sun = new DirectionalLight("Coastal sun", new Vector3(.61, -.74, -.32), scene);
  sun.position = new Vector3(-105, 130, 51);
  sun.intensity = 2.14;
  sun.diffuse = new Color3(1, .93, .79);
  sun.shadowMinZ = 1;
  sun.shadowMaxZ = 265;
  sun.shadowFrustumSize = 136;
  const fill = new HemisphericLight("Skylight", new Vector3(0, 1, -.3), scene);
  fill.intensity = .72;
  fill.diffuse = new Color3(.77, .88, 1);
  fill.groundColor = new Color3(.22, .20, .14);

  const lowDetail = mobile || software;
  const shadows = lowDetail ? null : new ShadowGenerator(1536, sun);
  if (shadows) {
    shadows.usePercentageCloserFiltering = true;
    shadows.filteringQuality = ShadowGenerator.QUALITY_LOW;
    shadows.bias = .0012;
    shadows.normalBias = .035;
    shadows.darkness = .25;
  }

  const reflection = new HDRCubeTexture(assets + "coastal-sky.hdr", scene, 128, false, true, false, true);
  scene.environmentTexture = reflection;
  scene.environmentIntensity = .82;
  const sky = new HDRCubeTexture(assets + "coastal-clouds.hdr", scene, lowDetail ? 128 : 256, false, false, false, false);
  const skybox = scene.createDefaultSkybox(sky, true, 4800, 0, false);
  if (skybox) {
    skybox.applyFog = false;
    skybox.material.primaryColor?.set(.92, .96, 1.0);
  }
  return { engine, scene, camera, sun, shadows, lowDetail };
}

export async function loadWorld(world, progress) {
  const { scene, shadows } = world;
  const [city, car] = await Promise.all([
    SceneLoader.ImportMeshAsync("", assets, "fjall-city.glb", scene, progress),
    SceneLoader.ImportMeshAsync("", assets, "fjall-gt.glb", scene),
  ]);
  const waterMaterials = [];
  const ripple = new Texture(assets + "water-normal.png", scene);
  ripple.uScale = 1;
  ripple.vScale = 1;

  for (const mesh of city.meshes) {
    if (!mesh.getTotalVertices()) continue;
    mesh.isPickable = false;
    const water = /coastline and horizon|freshwater mirror/i.test(mesh.name);
    if (water) {
      const material = new PBRMaterial(mesh.name + " reflections", scene);
      material.albedoColor = mesh.name.includes("freshwater")
        ? new Color3(.044, .23, .20) : new Color3(.025, .16, .22);
      material.roughness = .22;
      material.metallic = .59;
      material.directIntensity = .65;
      material.backFaceCulling = false;
      const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
      const uv = new Float32Array(positions.length / 3 * 2);
      const transform = mesh.computeWorldMatrix(true);
      const point = new Vector3();
      for (let index = 0; index < positions.length; index += 3) {
        point.set(positions[index], positions[index + 1], positions[index + 2]);
        Vector3.TransformCoordinatesToRef(point, transform, point);
        uv[index / 3 * 2] = point.x / 7;
        uv[index / 3 * 2 + 1] = point.z / 7;
      }
      mesh.setVerticesData(VertexBuffer.UVKind, uv);
      material.bumpTexture = ripple.clone();
      material.bumpTexture.level = .38;
      waterMaterials.push(material);
      mesh.material = material;
    } else {
      mesh.receiveShadows = Boolean(shadows);
      if (shadows && !/District (01|03|05|12)/.test(mesh.name)) shadows.addShadowCaster(mesh);
    }
    mesh.freezeWorldMatrix();
  }

  refineCityMaterials(city.meshes);
  buildFactory(world);
  const updateVegetation = await buildVegetation(world, city.meshes);
  updateVegetation();

  const root = new TransformNode("Player vehicle", scene);
  car.meshes[0].parent = root;
  const nodes = [...car.meshes, ...car.transformNodes];
  const shellGlass = nodes.find((node) => node.name === "Glasshouse");
  const wheels = nodes.filter((node) => /^Wheel (Front|Rear) [LR]$/.test(node.name));
  for (const wheel of wheels) wheel.rotationQuaternion = null;
  const paint = scene.getMaterialByName("Body | sandstone metallic");

  for (const mesh of car.meshes) {
    if (!mesh.getTotalVertices()) continue;
    mesh.isPickable = false;
    mesh.receiveShadows = Boolean(shadows);
    shadows?.addShadowCaster(mesh);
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
    root, gate, updateVegetation,
    setCockpit(active) {
      if (shellGlass instanceof AbstractMesh) shellGlass.isVisible = !active;
    },
    updateWater(elapsed) {
      for (const material of waterMaterials) {
        material.bumpTexture.uOffset = elapsed * .011;
        material.bumpTexture.vOffset = elapsed * .006;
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
