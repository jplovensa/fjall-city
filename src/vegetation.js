import { onDropPodSite } from "./drop-pod-site.js";
import { blocksPlanting } from "./collection-clearance.js";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader.js";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import "@babylonjs/core/Meshes/thinInstanceMesh.js";
import { onFactorySite } from "./factory-site.js";
import { applyMaps, assetRoot, makePbr } from "./render-materials.js";

const CELL = 55;
// The original sanctuary used a single faceted canopy mesh. Keep the
// entrance, pool terrace and near pavilion camera clear when replanting.
const sanctuaryTrees = [
  [-181,10.50,98,5.2,0], [-177,10.81,91,6.2,0], [-172,10.40,76,6.7,0],
  [-172,10.57,61,6.1,0], [-166,10.44,56,5.4,0], [-163,10.47,86,5.6,0],
  [-164,10.45,95,5.3,0], [-170,10.48,101,5.6,0], [-153,10.50,63,5.9,0],
  [-146,10.50,62,5.8,0], [-142,10.54,58,5.0,0], [-135,10.68,57,6.2,0],
  [-136,11.02,65,5.0,0], [-128,10.63,71,6.1,0], [-128,10.50,77,5.7,0],
  [-127,10.72,85,5.2,0], [-119,10.49,93,5.8,0], [-133,10.40,104,5.3,0],
  [-150,10.74,102,5.4,0], [-121,10.50,67,5.9,0],
];

const dropPodPalms = [
  [-103,7.69,137,6.8,1], [-102,7.12,152,5.3,1], [-95,7.29,134,6.9,1],
  [-87,6.79,139,5.2,1], [-87,6.97,149,5.8,1], [-78,6.56,134,6.6,1],
  [-73,6.64,147,5.9,1], [-65,7.16,134,5.1,1], [-59,7.51,136,6.2,1],
  [-56,7.56,149,6.8,1], [-50,8.07,136,5.8,1], [-40,8.18,134,6.3,1],
  [-36,8.17,146,5.2,1], [-31,8.18,135,5.8,1], [-22,8.18,133,6.7,1],
  [-16,8.18,143,6.3,1], [-19,7.04,155,5.3,1], [-91,7.22,160,6.9,1],
  [-72,6.99,161,5.7,1], [-51,7.51,160,6.1,1], [-35,7.87,163,6,1],
];

function rng(seed) {
  let value = seed;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function geometry(scene, name, material) {
  const positions = [], normals = [], indices = [], uvs = [];
  function quad(corners, normal) {
    const index = positions.length / 3;
    positions.push(...corners.flatMap((p) => [p.x, p.y, p.z]));
    for (let j = 0; j < 4; j++) normals.push(normal.x, normal.y, normal.z);
    indices.push(index, index + 1, index + 2, index, index + 2, index + 3);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
  }
  function frondUvs(a, b) {
    uvs.splice(uvs.length - 8, 8, 0, a, 1, a, 1, b, 0, b);
  }
  function tube(levels, sides) {
    const start = positions.length / 3;
    for (const [x, y, z, radius, v] of levels) {
      for (let i = 0; i <= sides; i++) {
        const angle = i * Math.PI * 2 / sides;
        const a = Math.cos(angle), b = Math.sin(angle);
        positions.push(x + radius * a, y, z + radius * b);
        normals.push(a, 0, b);
        uvs.push(i / sides, v);
      }
    }
    for (let j = 0; j < levels.length - 1; j++) {
      for (let i = 0; i < sides; i++) {
        const k = start + j * (sides + 1) + i;
        indices.push(k, k + sides + 1, k + 1, k + 1, k + sides + 1, k + sides + 2);
      }
    }
  }
  function finish() {
    const m = new Mesh(name, scene);
    const data = new VertexData();
    Object.assign(data, { positions, normals, indices, uvs });
    data.applyToMesh(m);
    m.material = material;
    m.isPickable = false;
    m.setEnabled(false);
    return m;
  }
  return { quad, frondUvs, tube, finish };
}

function foliageCard(draw, centre, angle, pitch, width, height, normal) {
  const a = new Vector3(Math.cos(angle), 0, Math.sin(angle)).scale(width * .5);
  const b = new Vector3(-Math.sin(angle) * Math.sin(pitch), Math.cos(pitch), Math.cos(angle) * Math.sin(pitch))
    .scale(height * .5);
  draw.quad([centre.subtract(a).subtract(b), centre.add(a).subtract(b), centre.add(a).add(b), centre.subtract(a).add(b)], normal);
}

function leafMaterial(scene, id, texture) {
  const leaf = makePbr(scene, id, [1.04, 1.07, .92], .68);
  leaf.backFaceCulling = false;
  leaf.twoSidedLighting = true;
  leaf.albedoTexture = new Texture(assetRoot + "materials/" + texture + ".webp", scene);
  leaf.albedoTexture.hasAlpha = true;
  leaf.albedoTexture.anisotropicFilteringLevel = 8;
  leaf.useAlphaFromAlbedoTexture = true;
  leaf.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHATEST;
  leaf.alphaCutOff = .26;
  leaf.environmentIntensity = .72;
  return leaf;
}

function broadleaf(scene, material, trunkMaterial, patches) {
  const random = rng(7293);
  const near = geometry(scene, "Island tree leaf clusters", material);
  for (const [x, y, z] of patches) {
    const normal = new Vector3(x, (y - 1.09) * 1.8, z - .56).normalize();
    const span = .45 + random() * .60;
    foliageCard(near, new Vector3(x, y, z), random() * Math.PI * 2, random() * 1.7 - .85, span, span, normal);
  }
  const far = geometry(scene, "Island tree distant canopy", material);
  [[-.92, 2.15, .13], [.29, 2.35, .90], [.99, 2.72, 1.48], [-.40, 2.70, .66], [.23, 2.98, 1.76], [.08, 2.68, -.29]].forEach(([x, y, z]) => {
    for (const angle of [0, Math.PI / 3, 2 * Math.PI / 3]) {
      foliageCard(far, new Vector3(x, y, z), angle, .19, 2.10, 1.72, new Vector3(x * .24, .93, z * .22).normalize());
    }
  });
  const bark = geometry(scene, "Island tree distant stem", trunkMaterial);
  bark.tube([[0, -.11, 0, .24, 0], [.015, .6, .04, .14, .5], [.21, 1.4, .34, .093, 1.2], [.26, 2.15, .46, .032, 1.8]], 6);
  return { near: near.finish(), far: [far.finish(), bark.finish()] };
}

function palm(scene, material, bark) {
  const leaves = geometry(scene, "Curved palm foliage", material);
  const distant = geometry(scene, "Distant palm foliage", material);
  const random = rng(7751);
  for (let i = 0; i < 13; i++) {
    const azimuth = i * 2.39996;
    const axis = new Vector3(Math.cos(azimuth), 0, Math.sin(azimuth));
    const side = new Vector3(-axis.z, 0, axis.x);
    const length = 1.33 + random() * .80;
    const rise = .65 + random() * .55;
    const point = (t, dir) => {
      const p = axis.scale(t * length).add(new Vector3(.28, 3.54 + Math.sin(Math.PI * t) * rise - .85 * t * t, .14));
      return p.add(side.scale(dir * (.23 + .30 * Math.sin(Math.PI * t))));
    };
    for (const [draw, resolution] of [[leaves, 4], [distant, 1]]) {
      // Write continuous UVs along the curved blade.
      for (let j = 0; j < resolution; j++) {
        const a = j / resolution, b = (j + 1) / resolution;
        draw.quad([point(a, -1), point(a, 1), point(b, 1), point(b, -1)], new Vector3(-axis.x * .25, .97, -axis.z * .25).normalize());
        draw.frondUvs(a, b);
      }
    }
  }
  const stem = geometry(scene, "Tapered and curved palm trunk", bark);
  const simple = geometry(scene, "Distant palm trunk", bark);
  const levels = [[0, -.09, 0, .13, 0], [.01, .37, .02, .108, .48], [.045, 1.30, .018, .093, 1.6], [.152, 2.55, .066, .075, 3.1], [.28, 3.55, .14, .085, 4.2]];
  stem.tube(levels, 9);
  simple.tube([levels[0], levels[2], levels[4]], 5);
  return { near: [leaves.finish(), stem.finish()], far: [distant.finish(), simple.finish()] };
}

export async function buildVegetation({ scene, shadows, camera, lowDetail }, cityMeshes, backgroundAllowed) {
  const getData = async (name) => {
    const response = await fetch(assetRoot + name);
    if (!response.ok) throw new Error("Missing landscape data: " + name);
    return response.json();
  };
  const [planting, patches, result, baked] = await Promise.all([
    getData("planting.json"), getData("scan-crown.json"),
    SceneLoader.ImportMeshAsync("", assetRoot, "scan-trunk.glb", scene),
    SceneLoader.ImportMeshAsync("", assetRoot, "coastal-trees.glb", scene).catch(() => null),
  ]);
  const scanned = result.meshes.find((mesh) => mesh.getTotalVertices());
  scanned.bakeTransformIntoVertices(scanned.computeWorldMatrix(true));
  scanned.parent = null;
  scanned.position.setAll(0);
  scanned.scaling.setAll(1);
  scanned.rotationQuaternion = Quaternion.Identity();
  scanned.isPickable = false;
  scanned.setEnabled(false);
  scanned.material.backFaceCulling = false;
  scanned.material.albedoTexture.anisotropicFilteringLevel = 8;
  scanned.material.environmentIntensity = .67;

  const leafy = leafMaterial(scene, "Photographed broadleaf canopy", "foliage");
  const frond = leafMaterial(scene, "Photographed palm fronds", "palm-frond");
  const tree = broadleaf(scene, leafy, scanned.material, patches);
  const bark = baked && applyMaps(makePbr(scene, "Coastal bark", [.86,.79,.68], .9), "coastal-bark", {
    maps: lowDetail ? "d" : "dn", normal:.41,
  });
  const presets = new Map();
  if (baked) {
    const byName = new Map();
    for (const mesh of baked.meshes) {
      if (!mesh.getTotalVertices()) continue;
      mesh.bakeTransformIntoVertices(mesh.computeWorldMatrix(true));
      mesh.setParent(null);
      mesh.position.setAll(0);
      mesh.scaling.setAll(1);
      mesh.rotationQuaternion = Quaternion.Identity();
      mesh.isPickable = false;
      mesh.setEnabled(false);
      mesh.material = mesh.name.endsWith("-branches") ? bark : leafy;
      byName.set(mesh.name, mesh);
    }
    for (const id of ["canopy","windswept"]) {
      const branch = byName.get(id + "-branches");
      const leaves = byName.get(id + "-leaves");
      const distant = byName.get(id + "-distant");
      if (branch && leaves && distant) presets.set(id,{near:[leaves,branch],far:[distant,tree.far[1]]});
    }
  }
  const palms = palm(scene, frond, bark || scanned.material);
  const random = rng(771);
  const grid = new Map();
  for (const [x, y, z, height, kind] of [...planting.filter(([x,,z])=>!onDropPodSite(x,z)), ...sanctuaryTrees, ...dropPodPalms]) {
    if (onFactorySite(x, z) || blocksPlanting(x, z)) continue;
    const col = Math.floor(x / CELL), row = Math.floor(z / CELL);
    const key = [col, row, kind].join(",");
    if (!grid.has(key)) grid.set(key, { x: (col + .5) * CELL, z: (row + .5) * CELL, kind, matrices: [] });
    const scaling = kind ? height / 3.54 : (height + 1.54) / 3.39;
    const width = scaling * (kind ? .83 : .69) * (.82 + random() * .43);
    const yaw = random() * Math.PI * 2;
    const lean = (random() - .5) * (kind ? .07 : .11);
    const transform = Matrix.Compose(new Vector3(width, scaling, width * (.88+random()*.24)),
      Quaternion.RotationYawPitchRoll(yaw, lean, lean * -.63), new Vector3(x, y - .056, z));
    grid.get(key).matrices.push(...transform.asArray());
  }
  const chunkList=[...grid.values()];
  chunkList.sort((a,b)=>Math.hypot(a.x-camera.position.x,a.z-camera.position.z)-
    Math.hypot(b.x-camera.position.x,b.z-camera.position.z));
  const originals = new Set(["city | tree bark"]);
  for (const mesh of cityMeshes) {
    const material = mesh.material?.name?.toLowerCase() ?? "";
    if (/^city \| tree canopy/.test(material) || originals.has(material)) {
      shadows?.removeShadowCaster(mesh);
      mesh.setEnabled(false);
    }
  }

  const limit = lowDetail ? 60 : 105;
  function showDetail(chunk) {
    const { x, z } = camera.position;
    const distance = Math.hypot(x-chunk.x,z-chunk.z);
    const detail = distance < limit ? "near" : distance < (lowDetail ? 245 : 400) ? "far" : "hidden";
    if (detail === chunk.detail) return;
    for (const mesh of chunk.near) {
      mesh.setEnabled(detail === "near");
      if (detail === "near") shadows?.addShadowCaster(mesh);
      else if (chunk.detail === "near") shadows?.removeShadowCaster(mesh);
    }
    for (const mesh of chunk.far) mesh.setEnabled(detail === "far");
    chunk.detail = detail;
  }

  const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  let deadline=0;
  for (const chunk of chunkList) {
    if(performance.now()>=deadline||!backgroundAllowed()){
      await nextFrame();
      while(!backgroundAllowed())await new Promise(resolve=>setTimeout(resolve,150));
      if(scene.isDisposed)return ()=>{};
      deadline=performance.now()+(lowDetail?3.5:6);
    }
    const matrices = new Float32Array(chunk.matrices);
    const create = (prototypes, detail) => prototypes.map((prototype) => {
      const mesh = prototype.clone(detail + " / vegetation", null, true);
      // Each region owns its instance vertex buffers.
      mesh.makeGeometryUnique();
      mesh.thinInstanceSetBuffer("matrix", matrices, 16, true);
      mesh.receiveShadows = Boolean(shadows);
      mesh.isPickable = false;
      mesh.setEnabled(false);
      return mesh;
    });
    const region = Math.abs(Math.round(chunk.x / CELL - .5) * 13 + Math.round(chunk.z / CELL - .5) * 7) % 5;
    const preset = (lowDetail || region !== 0) && presets.get(region < 3 ? "canopy" : "windswept");
    const detail = chunk.kind ? palms : preset || {near:[tree.near,scanned],far:tree.far};
    chunk.near = create(detail.near, "near");
    chunk.far = create(detail.far, "far");
    chunk.detail = "";
    showDetail(chunk);
  }

  let lastX = Infinity, lastZ = Infinity;
  return function updateVegetation() {
    const { x, z } = camera.position;
    if (Math.hypot(x - lastX, z - lastZ) < 12) return;
    lastX = x;
    lastZ = z;
    for (const chunk of chunkList) showDetail(chunk);
  };
}
