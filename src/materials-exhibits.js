import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder.js";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder.js";
import { CreateTube } from "@babylonjs/core/Meshes/Builders/tubeBuilder.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { applyMaps, makePbr } from "./render-materials.js";
import { specimenBays } from "./materials-lab-site.js";

export const materials = {
  ror: {
    label: "RoR roofing",
    stops: [
      ["Roof materials", "Compare the liquid-rubber membrane, woven fibreglass and overlapping shingle samples. RoR has two roof finish options.", 5.5, [2.9, 2.22, -3.15], [0, .15, 0]],
      ["Prepare the roof", "The substrate, edges and drainage are reviewed together before the roof finish is applied. The highlighted edge and outlet are illustrative details.", 7, [2.75, 2.58, -3.1], [.9, .12, .08]],
      ["Reinforced membrane", "The woven reinforcement becomes part of the liquid-rubber membrane. The cutaway leaves a strip of the woven layer visible below the membrane.", 8, [2.53, 2.65, -2.75], [.1, .22, .01]],
      ["Overlapping shingles", "This cutaway shows the alternate shingle finish. Watch the courses overlap and follow the roof form.", 7, [2.72, 2.36, -2.98], [.20, .26, -.06]],
    ],
  },
  bemmels: {
    label: "BEMMELS",
    stops: [
      ["Continuous basalt fibre", "Inspect the fibre bundles before forming. The continuous strands are the starting material for the open BEMMELS lattice.", 5.5, [2.82, 2.18, -2.9], [0, .23, -.02]],
      ["Manual braiding", "The forming jig supports the strands as they cross. The animation reveals the hand-braided pattern along the jig.", 9, [2.46, 2.21, -2.87], [.13, .44, 0]],
      ["Consolidate and inspect", "Once consolidated, the braid becomes a rigid composite profile. The inspection pass highlights the profile and the consistency of the crossing pattern.", 7, [2.9, 2.18, -2.85], [.35, .39, 0]],
      ["Building interface", "See where a lattice member can sit beside a panel at a selected interface. Member size, loads and connections are resolved in the project design.", 7, [2.65, 2.28, -3.2], [.02, .45, .15]],
    ],
  },
};

const clamp = (value) => Math.max(0, Math.min(1, value));
const reveal = (value, start, end) => {
  const t = clamp((value - start) / (end - start));
  return t * t * (3 - 2 * t);
};

function weaveTexture(scene) {
  const tex = new DynamicTexture("Woven fibreglass close-up", { width: 256, height: 256 }, scene, true);
  const ctx = tex.getContext();
  ctx.fillStyle = "#b4b7a4";
  ctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 16; row++) for (let col = 0; col < 16; col++) {
    const x = col * 16, y = row * 16, vertical = (row + col) % 2;
    const blend = ctx.createLinearGradient(x, y, x + (vertical ? 16 : 0), y + (vertical ? 0 : 16));
    for (const [stop, tone] of [[0, "#949a87"], [.35, "#dddccd"], [.66, "#eeebdc"], [1, "#a7ad9b"]]) blend.addColorStop(stop, tone);
    ctx.fillStyle = blend;
    ctx.fillRect(x + .6, y + .6, 14.8, 14.8);
  }
  tex.uScale = tex.vScale = 3;
  tex.update();
  return tex;
}

export function buildMaterialExhibits(scene, pavilion) {
  const finish = (label, rgb, rough, metal) => makePbr(scene, "Materials Lab / " + label, rgb, rough, metal);
  const rubber = applyMaps(finish("RoR membrane", [.11, .138, .137], .68), "campus-mineral", { maps: "n", repeat: 2, normal: .13 });
  const base = applyMaps(finish("Illustrative roof substrate", [.69, .65, .53], .84), "campus-mineral", { maps: "dn", repeat: 1.8, normal: .28 });
  const weave = finish("Woven glass sample", [.89, .87, .77], .74);
  weave.albedoTexture = weaveTexture(scene);
  const metal = finish("Forming tools", [.29, .40, .41], .3, .62);
  const fibres = [finish("Basalt tow", [.17, .146, .105], .72), finish("Crossing basalt tow", [.27, .204, .115], .6)];
  const guide = finish("Inspection highlight", [.10, .49, .37], .37);
  guide.emissiveColor.set(.11, .55, .37);
  const shingle = [[.24,.265,.254], [.30,.322,.300], [.265,.286,.267]].map((rgb,i) => {
    const mat = finish("Shingle sample " + i, rgb, .78);
    mat.bumpTexture = rubber.bumpTexture;
    return mat;
  });
  const section = applyMaps(finish("Panel core cutaway", [.79,.83,.75], .86), "eps", { maps: "n", normal: .42 });

  function group(name, parent, position = [0,0,0]) {
    const root = new TransformNode(name, scene);
    root.parent = parent;
    root.position.set(...position);
    return root;
  }
  const mount = (mesh, parent, mat, point) => {
    mesh.parent = parent;
    mesh.position.set(...point);
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    return mesh;
  };
  const box = (name, parent, mat, point, [width, height, depth]) =>
    mount(CreateBox(name, { width, height, depth }, scene), parent, mat, point);
  const cylinder = (name, parent, mat, point, diameter, height) =>
    mount(CreateCylinder(name, { diameter, height, tessellation: 28, cap: Mesh.CAP_ALL }, scene),
      parent, mat, point);

  const roof = group("RoR exhibit", pavilion, specimenBays.ror);
  const loose = group("RoR sample collection", roof);
  box("Roof substrate swatch", loose, base, [-1.10,.10,.08], [1.10,.15,.95]);
  const glassRoll = cylinder("Woven fibreglass roll", loose, weave, [.26,.23,-.16], .45, 1.14);
  glassRoll.rotation.z = Math.PI / 2;
  box("Fibreglass swatch", loose, weave, [.28,.026,.31], [1.13,.029,.77]);
  cylinder("Rubber membrane sample canister", loose, rubber, [1.41,.29,-.29], .53, .53);
  cylinder("Canister lid", loose, metal, [1.41,.57,-.29], .555, .034);
  for (let i = 0; i < 4; i++) box("Shingle swatch", loose, shingle[i % 3], [1.28+i*.097,.05+i*.035,.43+i*.038], [.68,.027,.46]);

  const detail = group("Roof build-up specimen", roof);
  box("Illustrative roof deck", detail, base, [0,.133,0], [4.22,.24,1.87]);
  box("Edge detail", detail, metal, [0,.275,.891], [4.24,.115,.092]);
  box("End detail", detail, metal, [2.045,.28,0], [.10,.124,1.78]);
  cylinder("Roof outlet rim", detail, metal, [1.71,.263,-.58], .255, .036);
  cylinder("Outlet aperture", detail, rubber, [1.71,.284,-.58], .192, .023);
  const scanRoof = box("Substrate inspection sweep", detail, guide, [-1.94,.295,0], [.045,.014,1.71]);
  const cloth = box("Woven reinforcement in membrane study", detail, weave, [0,.273,0], [3.76,.028,1.67]);
  const coating = box("Liquid-rubber membrane coverage", detail, rubber, [0,.305,0], [3.30,.031,1.67]);
  const roofStrip = cylinder("Membrane reinforcement roll", detail, weave, [0,.365,0], .157, 1.67);
  roofStrip.rotation.x = Math.PI / 2;
  const tiles = group("Overlapping shingle finish", roof);
  const tileRows = [];
  for (let row = 0; row < 5; row++) {
    const line = group("Shingle course " + (row + 1), tiles, [0,.31+row*.018,.66-row*.33]);
    const widths = row % 2 ? [.38,.75,.75,.75,.75,.38] : [.75,.75,.75,.75,.75];
    let x = -1.88;
    for (let i = 0; i < widths.length; i++) {
      const width = widths[i];
      const tile = box("Shingle course overlap", line, shingle[(i+row)%3], [x+width/2,0,0], [width-.017,.029,.52]);
      tile.rotation.x = -.09;
      x += width;
    }
    tileRows.push(line);
  }
  const ror = (stage, time) => {
    loose.setEnabled(stage === 0);
    detail.setEnabled(stage !== 0);
    tiles.setEnabled(stage === 3);
    scanRoof.setEnabled(stage === 1);
    scanRoof.position.x = -1.91 + 3.76 * reveal(time, .05, .9);
    for (const [mesh, from, to, length] of [[cloth,.05,.56,3.76],[coating,.44,.96,3.30]]) {
      const width = reveal(time, from, to);
      mesh.setEnabled(stage === 2 && width > .002);
      mesh.scaling.x = width;
      mesh.position.x = -1.88 + length * width / 2;
    }
    const roll = reveal(time,.05,.56);
    roofStrip.setEnabled(stage === 2 && roll < .98);
    roofStrip.position.x = -1.88 + 3.76 * roll;
    tileRows.forEach((line, row) => {
      const value = reveal(time, .05+row*.15, .24+row*.15);
      line.setEnabled(value > .002);
      line.position.y = .31+row*.018 + .16*(1-value);
    });
  };

  const beam = group("BEMMELS exhibit", pavilion, specimenBays.bemmels);
  const tow = group("Basalt-fibre sample stock", beam);
  const jig = group("BEMMELS manual forming jig", beam);
  const join = group("Illustrative panel and profile interface", beam);
  function tube(name, parent, mat, path, radius = .029) {
    return mount(CreateTube(name, { path: path.map(p => Vector3.FromArray(p)), radius, tessellation: 7, cap: Mesh.CAP_ALL }, scene),
      parent, mat, [0,0,0]);
  }
  for (let i = 0; i < 7; i++) {
    const offset = i * .095 - .3;
    tube("Continuous basalt fibre sample", tow, fibres[i % 2], [
      [-1.85,.12,offset], [-1.1,.14,offset + .07], [-.29,.12,offset + .06], [.76,.16,offset -.12], [1.81,.19,offset -.22],
    ], .046);
  }
  const spool = cylinder("Basalt-fibre spool", tow, fibres[0], [-1.40,.36,.62], .53,.53);
  spool.rotation.z = Math.PI / 2;
  for (const x of [-1.68,-1.11]) {
    const end = cylinder("Spool flange", tow, metal, [x,.36,.62], .59,.044);
    end.rotation.z = Math.PI / 2;
  }
  for (const z of [-.61,.61]) box("Jig bed rails", jig, metal, [0,.11,z], [4.49,.11,.10]);
  for (const x of [-1.99,1.99]) {
    box("Jig cross rail", jig, metal, [x,.11,0], [.13,.11,1.24]);
    for (const z of [-.25,.25]) box("Jig profile support", jig, metal, [x,.32,z], [.12,.38,.105]);
  }
  const chunks = [];
  const sections = 14, twists = 2.28;
  for (let index = 0; index < sections; index++) {
    const parts = [];
    for (let strand = 0; strand < 8; strand++) {
      const path = [];
      for (let j = 0; j <= 9; j++) {
        const u = (index+j/9) / sections;
        const phase = (strand % 4) * Math.PI / 2 + (strand < 4 ? 1 : -1) * u * twists * Math.PI * 2 + (strand < 4 ? .18 : -.18);
        const square = a => Math.sign(a)*Math.abs(a)**.60;
        const level = strand < 4 ? 1 : .92;
        path.push([-1.95 + u*3.90, .533 + .257*square(Math.sin(phase))*level, .253*square(Math.cos(phase))*level]);
      }
      parts.push(tube("Braided composite tow", beam, fibres[Math.floor(strand / 4)], path, .028));
    }
    const mesh = Mesh.MergeMeshes(parts, true, true, undefined, false, true);
    mesh.name = "BEMMELS lattice " + (index + 1);
    mesh.isPickable = false;
    chunks.push(mesh);
  }
  const gauge = group("Profile inspection guide", beam);
  for (const z of [-.314,.314]) box("Inspection indicator upright", gauge, guide, [0,.52,z], [.033,.63,.026]);
  box("Inspection indicator bridge", gauge, guide, [0,.835,0], [.033,.024,.651]);
  box("Illustrative adjacent building panel", join, section, [0,.302,.65], [4.25,.49,.55]);
  for (const y of [.054,.547]) box("Illustrative panel facing", join, base, [0,y,.65], [4.27,.029,.563]);
  const bemmels = (stage, time) => {
    tow.setEnabled(stage === 0);
    jig.setEnabled(stage === 1 || stage === 2);
    gauge.setEnabled(stage === 2);
    join.setEnabled(stage === 3);
    const active = stage === 1 ? Math.floor(time * sections) : stage > 1 ? sections : 0;
    chunks.forEach((chunk, index) => chunk.setEnabled(index < active));
    gauge.position.x = -1.96 + reveal(time,.07,.94) * 3.92;
  };
  ror(2, 1);
  bemmels(3, 1);
  return { ror, bemmels };
}
