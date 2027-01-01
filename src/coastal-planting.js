import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import "@babylonjs/core/Meshes/thinInstanceMesh.js";
import { applyMaps, assetRoot, makePbr } from "./render-materials.js";
import { hillAccessDecks, hillGardenLoop, hillLookouts, hillPromenade, hillSpur, hills, islandPiers } from "./harbor-sites.js";
import { ribbonWalk, ribbonOverlooks } from "./ribbon-walk.js";

const paths = [...hillPromenade, ...hillGardenLoop, ...hillSpur, ...hillAccessDecks,
  ...hillLookouts.map(view => view.deck), ...islandPiers,...ribbonWalk,...ribbonOverlooks.map(view=>view.deck)].map(quad => {
  const [xs,,zs] = [0, 1, 2].map(axis => quad.map(point => point[axis]));
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
});
const groves = [
  // Centres lie between the view corridors and extend over the back ridge.
  [-155,-309,9,14,15], [-148,-344,14,14,22], [-130,-370,17,10,25],
  [-108,-301,12,12,21], [-100,-333,13,10,13], [-101,-376,16,10,24],
  [-80,-290,10,9,17], [-67,-362,18,14,29], [-52,-328,10,14,19],
  [-46,-384,18,15,26], [-31,-291,12,9,13], [-18,-342,15,17,22],
  [4,-296,11,10,14], [10,-326,13,12,18], [36,-303,13,12,17],
  [62,-292,19,9,22], [89,-291,16,9,17], [112,-309,10,12,13],
  [-160,-329,7,16,19], [-139,-391,17,17,22], [-111,-404,20,16,24],
  [-90,-388,13,13,19], [-66,-405,21,17,26], [-48,-349,9,14,16],
  [-31,-316,9,11,17], [4,-354,15,12,18],
];

function seed(value) {
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

export function plantCoastalHills({ scene, lowDetail }, terrain, nursery, raisedBeds) {
  const fern = makePbr(scene, "Ribbon photographed salt-tolerant foliage", [1.24, 1.28, 1.04], .81);
  fern.albedoTexture = new Texture(assetRoot + "materials/foliage.webp", scene);
  fern.albedoTexture.hasAlpha = true;
  fern.useAlphaFromAlbedoTexture = true;
  fern.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHATEST;
  fern.alphaCutOff = .26;
  fern.backFaceCulling = false;
  fern.twoSidedLighting = true;
  fern.emissiveColor.set(.014, .022, .009);
  const bark = applyMaps(makePbr(scene, "Ribbon weathered coastal bark", [.79, .69, .60], .92),
    "coastal-bark", { maps: lowDetail ? "d" : "dn", normal: .36 });
  const species = { canopy: [], windswept: [], scrub: [] };
  const sample = seed(60197);
  const occupied = [];
  const spacing = 5;
  for (const [cx, cz, rx, rz, count] of groves) {
    for (let i = 0; i < count; i++) {
      const angle = sample() * Math.PI * 2;
      const r = Math.sqrt(sample());
      const x = cx + Math.cos(angle) * r * rx, z = cz + Math.sin(angle) * r * rz;
      const kind = i % 4 === 0 ? "scrub" : (z < -321 && i % 3 !== 0 ? "canopy" : "windswept");
      const base = kind === "scrub" ? .38 : .97;
      const scale = base + sample() * (kind === "scrub" ? .40 : 1.04);
      const clearance = kind === "scrub" ? .7 : 1.9 * scale;
      const y = terrain(x, z);
      if (y === null || y < 2.3) continue;
      const next = terrain(x + .65, z + .65);
      if (next === null || Math.abs(next - y) > .83) continue;
      if (paths.some(([a, b, c, d]) => x > a - clearance && x < c + clearance &&
          z > b - clearance && z < d + clearance)) continue;
      if (hills.some(villa => x > villa.x - 7.6 - clearance && x < villa.x + 15.2 + clearance &&
          Math.abs(z - villa.z) < 8.1 + clearance)) continue;
      if (occupied.some(([a,b,space]) => (x-a)**2 + (z-b)**2 < (space + clearance + spacing*.22)**2)) continue;
      occupied.push([x,z,clearance]);
      const spread = .80 + sample() * .40;
      species[kind].push(Matrix.Compose(
        new Vector3(scale * spread, scale * (kind === "scrub" ? .61 : 1), scale),
        Quaternion.RotationYawPitchRoll(sample() * Math.PI * 2, .08 * (sample() - .5), 0),
        new Vector3(x, y - (kind === "scrub" ? .39 : .09), z)));
    }
  }
  for(const [x,y,z,size] of raisedBeds) {
    species.scrub.push(Matrix.Compose(new Vector3(size,.56*size,size),
      Quaternion.RotationYawPitchRoll(sample()*Math.PI*2,0,0),new Vector3(x,y-.65*size,z)));
  }

  const sources = new Map();
  for (const mesh of nursery.meshes) {
    if (!mesh.getTotalVertices()) continue;
    mesh.bakeTransformIntoVertices(mesh.computeWorldMatrix(true));
    mesh.setParent(null);
    mesh.position.setAll(0);
    mesh.scaling.setAll(1);
    mesh.rotationQuaternion = Quaternion.Identity();
    mesh.setEnabled(false);
    sources.set(mesh.name, mesh);
  }
  for (const [kind, matrices] of Object.entries(species)) {
    if (!matrices.length) continue;
    const conifer = kind === "windswept" || kind === "scrub" ? "windswept" : "canopy";
    const names = [conifer + (lowDetail && kind === "scrub" ? "-distant" : "-leaves")];
    if (kind !== "scrub") names.push(conifer + "-branches");
    const buffer = Float32Array.from(matrices.flatMap(matrix => Array.from(matrix.m)));
    for (const name of names) {
      const mesh = sources.get(name).clone("Ribbon hillside " + kind + " / " + name, null, true);
      mesh.material = name.endsWith("-branches") ? bark : fern;
      mesh.isPickable = false;
      mesh.receiveShadows = !lowDetail;
      mesh.thinInstanceSetBuffer("matrix", buffer, 16, true);
      mesh.setEnabled(true);
    }
  }
}
