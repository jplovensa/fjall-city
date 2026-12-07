import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3, Quaternion } from "@babylonjs/core/Maths/math.vector.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder.js";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder.js";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { PointLight } from "@babylonjs/core/Lights/pointLight.js";
import { factory as site, factoryPaving } from "./factory-site.js";
import { applyMaps, assetRoot, makePbr, setArchitecturalGlass } from "./render-materials.js";

export function buildFactory({ scene, shadows, lowDetail }) {
  const root = new TransformNode("Fjäll Group EPS factory", scene);
  root.position.set(site.x, site.y, site.z);
  const finish = (name, colour, roughness, metal) => makePbr(scene, name, colour, roughness, metal);
  const concrete = applyMaps(finish("Factory / cast concrete", [.93, .89, .83], .90), "concrete", { repeat: 3, normal: .45 });
  const floorFinish = applyMaps(finish("Factory / polished concrete slab", [.76,.79,.75], .63), "concrete", { repeat: 3.4, normal: .24, maps: "dn" });
  const floorJoint = finish("Factory / recessed floor joints", [.22,.24,.23], .88);
  const paving = applyMaps(finish("Factory / yard asphalt", [.75, .76, .76], .95), "asphalt", { repeat: 1, normal: .48 });
  const steel = finish("Factory / basalt powder coat", [.052, .074, .076], .36, .64);
  const trim = finish("Factory / galvanized flashings", [.47, .52, .52], .29, .72);
  const zinc = finish("Factory / warm zinc cladding", [.65, .68, .61], .49, .30);
  const black = finish("Factory / matte machine chassis", [.036, .052, .05], .65, .34);
  const green = finish("Factory / equipment enamel", [.10, .29, .24], .42, .38);
  green.clearCoat.isEnabled = true;
  green.clearCoat.intensity = .44;
  green.clearCoat.roughness = .31;
  const signal = finish("Factory / safety yellow", [.96, .60, .075], .65, .03);
  const chalk = applyMaps(finish("Factory / EPS cellular faces", [.91, .95, .92], .92), "eps", { maps: "n", normal: .36 });
  const foam = applyMaps(finish("Factory / block stock", [.89, .94, .90], .96), "eps", { maps: "n", repeat: 2, normal: .24 });
  const kraft = finish("Factory / skids and spacers", [.40, .23, .10], .86);
  const glass = finish("Factory / translucent facade", [.61, .74, .77], .19, 0);
  setArchitecturalGlass(glass, [.61, .74, .77], .46);
  const teal = finish("Factory / oxidised teal facade", [.045,.25,.23], .34, .46);
  const bronze = finish("Factory / brushed champagne bronze", [.47,.37,.22], .32, .67);
  const facadeGlass = finish("Factory / daylight glass", [.48,.69,.70], .19);
  setArchitecturalGlass(facadeGlass,[.54,.71,.72],.24);
  const pv = finish("Factory / photovoltaic glass", [.032, .087, .12], .21, .48);
  const backplate = finish("Factory / signage backing", [.023, .053, .05], .79);
  const led = finish("Factory / linear lights", [.85, .94, 1], .28);
  led.emissiveColor.set(.95, .87, .68);
  const power = finish("Factory / process indicators", [.12, .75, .58], .31);
  power.emissiveColor.set(.12, .48, .28);

  const chunks = new Map();
  const shells = [];
  const placed = (mesh, material, x, y, z) => {
    mesh.parent = root;
    mesh.material = material;
    mesh.position.set(x, y, z);
    mesh.isPickable = false;
    if (!chunks.has(material)) chunks.set(material, []);
    chunks.get(material).push(mesh);
    return mesh;
  };
  const box = (name, material, x, y, z, width, height, depth) =>
    placed(CreateBox(name, { width, height, depth }, scene), material, x, y, z);
  const cylinder = (name, material, x, y, z, radius, height, top = radius) =>
    placed(CreateCylinder(name, { height, diameterTop: top * 2, diameterBottom: radius * 2, tessellation: 24 }, scene), material, x, y, z);
  const beam = (name, material, a, b, width, depth = width) => {
    const from = new Vector3(...a), to = new Vector3(...b);
    const difference = to.subtract(from);
    const midpoint = from.add(to).scale(.5);
    const mesh = box(name, material, midpoint.x, midpoint.y, midpoint.z, width, difference.length(), depth);
    mesh.rotationQuaternion = Quaternion.FromUnitVectorsToRef(Vector3.Up(), difference.normalize(), new Quaternion());
    return mesh;
  };
  const pipe = (name, material, a, b, radius) => {
    const from = new Vector3(...a), to = new Vector3(...b);
    const delta = to.subtract(from);
    const midpoint = from.add(to).scale(.5);
    const mesh = cylinder(name, material, midpoint.x, midpoint.y, midpoint.z, radius, delta.length());
    mesh.rotationQuaternion = Quaternion.FromUnitVectorsToRef(Vector3.Up(), delta.normalize(), new Quaternion());
  };

  for (const area of factoryPaving) {
    const floor = new Mesh(area.drive ? "Factory access paving" : "Factory slab", scene);
    const positions = area.corners.flatMap(([x, y, z]) => [x, y + .012, z]);
    const data = new VertexData();
    data.positions = positions;
    data.indices = [0, 2, 1, 0, 3, 2];
    data.normals = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
    data.uvs = area.corners.flatMap(([x, , z]) => [x / 8, z / 8]);
    data.applyToMesh(floor);
    floor.material = area.surface === "asphalt" ? paving : area.drive ? concrete : floorFinish;
    floor.material.backFaceCulling = false;
    floor.receiveShadows = Boolean(shadows);
    floor.isPickable = false;
  }
  box("Foundation plinth", concrete, 0, -.68, 0, 43.7, 1.32, 35.8);
  for (let x = -18; x <= 18; x += 6) box("Slab contraction joint", floorJoint, x, .014, 0, .018, .002, 34);
  for (let z = -12; z <= 12; z += 6) box("Slab contraction joint", floorJoint, 0, .014, z, 42, .002, .018);

  for (const x of [-20, -13.3, -6.6, 0, 6.6, 13.3, 20]) {
    for (const z of [-16.7, 16.7]) {
      box("Steel column web", steel, x, 4.55, z, .20, 9.10, .42);
      for (const offset of [-.22, .22]) box("Column flange", trim, x, 4.55, z + offset, .46, 9.10, .07);
      box("Column shoe", black, x, .09, z, .72, .18, .76);
    }
    for (const side of [-1, 1]) {
      beam("Portal rafter", steel, [x, 9.15, side * 17], [x, 12.0, 0], .30, .44);
      beam("Truss lower chord", trim, [x, 7.65, side * 16.6], [x, 9.25, 0], .19);
      for (let j = 0; j < 4; j++) {
        const z = j * 4.1;
        beam("Truss diagonal", trim, [x, 9.23 - j * .39, side * z], [x, 12.0 - (j + 1) * .69, side * (z + 4.1)], .105);
      }
    }
    for (const z of [-9.3, 9.3]) {
      box("Suspended task luminaire", led, x, 7.23, z, .22, .08, 3.75);
      beam("Fixture stay", trim, [x, 7.23, z], [x, 8.3, z], .035);
    }
  }

  for (const side of [-1, 1]) {
    const z = side * 17.06;
    box("Long elevation", zinc, 0, 3.38, z, 42, 6.76, .24);
    box("Concrete kickboard", concrete, 0, .59, z + side * .07, 42.2, 1.18, .27);
    for (let x = -20.8; x <= 20.8; x += .53) box("Standing seam", trim, x, 3.92, z + side * .16, .036, 5.62, .07);
    for (let x = -18.3; x < 20; x += 3.35) {
      for (const y of [7.085, 8.475]) box("Clerestory rail", steel, x, y, z, 3.30, .075, .25);
      for (const offset of [-1.61, 1.61]) box("Clerestory stile", steel, x + offset, 7.78, z, .075, 1.39, .25);
      box("Clerestory glazing", glass, x, 7.78, z + side * .14, 3.04, 1.17, .032);
      box("Window mullion", trim, x, 7.78, z + side * .16, .045, 1.17, .055);
    }
    const roof = box("Folded roof sheet", steel, 0, 10.56, side * 8.56, 43.5, .22, 17.52);
    roof.rotation.x = side * Math.atan(2.85 / 17);
    for (let x = -20.6; x < 21; x += .68) {
      beam("Roof seam", zinc, [x, 12.09, 0], [x, 9.19, side * 17.25], .042);
    }
    for (let x = -18.5; x < 19; x += 2.18) {
      for (const z0 of [5, 7.25, 9.5, 11.75]) {
        const row = box("Roof photovoltaic module", pv, x, 12.18 - z0 * (2.85 / 17), side * z0, 1.92, .082, 2.01);
        row.rotation.x = roof.rotation.x;
      }
    }
    beam("Continuous rainwater gutter", trim, [-21.9, 9.09, side * 17.38], [21.9, 9.09, side * 17.38], .18, .31);
  }
  box("Western service wall", zinc, -21.04, 4.50, 0, .28, 9, 34.2);
  box("Facade sign band", teal, 21.18, 7.54, 0, .32, 2.47, 34.25);
  box("Black parapet cap", steel, 21.37, 8.80, 0, .62, .17, 34.46);
  box("Low shadow reveal", steel, 21.37, 6.291, 0, .46, .095, 34.46);
  for (const z of [-13.05,-6.53,0,6.53,13.05]) {
    box("Upper steel daylight rail", steel, 21.25, 9.659, z, .29, .13, 6.48);
    box("Daylight ribbon", facadeGlass, 21.29, 9.237, z, .037, .738, 6.42);
    box("Bronze clerestory mullion", bronze, 21.319, 9.24, z - 3.21, .124, .82, .09);
  }
  for (const [z, length] of [[-16.15, 1.72], [-6.10, 4.83], [5.28, 6.08], [15.88, 2.48]]) {
    box("Loading elevation pier", zinc, 21, 3.0, z, .32, 6, length);
    box("Insulated cladding base", concrete, 21.16, .55, z, .22, 1.10, length);
    for(let a=-length/2+.15;a<length/2;a+=.36) {
      box("Raised facade rain screen fin", bronze, 21.35, 3.35, z+a, .16,4.58,.053);
    }
  }
  for (const z of [-11.9, -.7, 11.4]) {
    box("Loading frame lintel", trim, 21, 5.65, z, .49, .22, 6.08);
    for (const offset of [-3, 3]) {
      box("Loading door guide rail", trim, 21, 2.76, z + offset, .27, 5.52, .13);
      cylinder("Protection bollard", signal, 22.75, .58, z + offset, .11, 1.16);
      box("Bollard foot", steel, 22.75, .055, z + offset, .38, .11, .36);
    }
  }
  box("Loading canopy", steel, 24.0, 6.12, 0, 6.15, .20, 34.6);
  box("Teal canopy nosing", teal, 27.085, 6.105, 0, .20, .29, 34.72);
  for(const z of [-11.9,-.70,11.4]) {
    box("Warm canopy strip",led,25.62,5.99,z,.054,.028,4.88);
  }
  for(const z of [-14.66,-9.14]) {
    box("Visitor entrance portal jamb",steel,21.39,2.56,z,.575,5.12,.166);
  }
  box("Visitor entrance portal header",steel,21.39,5.12,-11.90,.56,.183,5.68);
  for(const z of [-14.5,-9.3]) box("Entrance marker light",led,21.68,2.88,z,.021,2.25,.050);
  for (const z of [-16.7, -6.1, 5.1, 16.7]) {
    box("Canopy post", steel, 26.5, 3.01, z, .31, 6.02, .31);
    beam("Canopy brace", trim, [22.1, 6.06, z], [26.5, 4.69, z], .16);
  }
  for (const side of [-1, 1]) {
    pipe("Gutter downpipe", trim, [20.57, .28, side * 17.32], [20.57, 9.09, side * 17.32], .11);
  }
  for (const z of [-16.0, -13.85, 13.85, 16.0]) {
    box("Marked visitor walkway", signal, 6.5, .025, z, 29.0, .018, .10);
  }
  for (let x = 22; x < 31; x += .66) box("Crossing paint", signal, x, .026, -11.75, .26, .015, 2.20);

  // EPS production and material displays. Coordinates are metres in the concept building.
  for (const z of [-10, -5.6]) {
    cylinder("Bead feed silo", trim, -15.0, 4.45, z, 1.29, 5.8);
    cylinder("Conical hopper", trim, -15, 1.12, z, .20, 1.03, 1.24);
    cylinder("Silo lid", black, -15, 7.42, z, 1.33, .14);
    for (const offset of [-1.04, 1.04]) {
      for (const x of [-16.07, -13.93]) box("Silo leg", steel, x, 1.08, z + offset, .15, 2.16, .15);
    }
    pipe("Bead transfer conduit", trim, [-15, 7.42, z], [-15, 7.90, z], .16);
    pipe("Bead transfer conduit", trim, [-15, 7.9, z], [-8.2, 7.9, z], .16);
  }
  cylinder("Pre-expansion chamber", trim, -9.0, 2.33, -5.6, .99, 3.35);
  cylinder("Insulated chamber lid", black, -9.0, 4.12, -5.6, 1.02, .22);
  pipe("Chamber feed", trim, [-8.2, 7.90, -5.6], [-8.2, 4.2, -5.6], .15);
  box("Controls enclosure", green, -7.26, 1.26, -5.8, .67, 1.6, .81);
  box("Controls display", power, -6.91, 1.63, -5.8, .022, .25, .34);

  box("Block mould bed", black, -2.9, .32, -5.40, 6.6, .64, 4.22);
  box("Block mould crown", green, -2.9, 3.22, -5.40, 5.92, .35, 3.47);
  box("Block mould rear plate", green, -5.67, 2.08, -5.40, .33, 2.62, 3.47);
  for (const z of [-7.03, -3.77]) {
    box("Block mould shell side", green, -2.9, 2.02, z, 5.92, 2.55, .22);
  }
  for (const z of [-7.18, -3.60]) {
    box("Mould exit door guide", trim, .14, 2.82, z, .22, 4.34, .18);
  }
  for (const z of [-7.03, -3.77]) {
    for (const x of [-5.56, -4.72, -3.88, -3.04, -2.20, -1.36, -.52]) {
      box("Mould door rib", steel, x, 2.05, z, .10, 2.42, .18);
    }
    box("Mould latch rail", trim, -2.93, 1.59, z, 5.58, .11, .16);
  }
  box("Mould controls", black, .18, 1.55, -4.3, .29, .75, .57);
  box("Mould site indicator", power, .33, 1.70, -4.30, .012, .19, .33);

  for (const z of [-6.66, -3.96]) box("Conveyor rail", steel, 8.50, .61, z, 15.2, .21, .15);
  for (let x = 1.04; x < 16.1; x += .31) {
    const roller = cylinder("Conveyor roller", trim, x, .72, -5.31, .055, 2.66);
    roller.rotation.x = Math.PI / 2;
  }
  for (const x of [1.25, 4.4, 7.6, 10.95, 14.0, 15.9]) {
    for (const z of [-6.60, -4.01]) box("Conveyor post", black, x, .29, z, .15, .58, .15);
  }
  for (const z of [-6.74, -3.91]) box("Cutting guide column", green, 6.48, 2.04, z, .23, 4.08, .23);
  box("Cutting machine bridge", green, 6.48, 4.03, -5.31, .32, .29, 3.04);
  box("Dispatch pallet", kraft, 17.36, .685, -5.31, 2.46, .15, 2.68);
  for (const x of [16.37, 17.36, 18.34]) box("Dispatch pallet runner", kraft, x, .525, -5.31, .17, .17, 2.62);
  for (const x of [16.37, 18.34]) for (const z of [-6.17, -4.45]) {
    box("Dispatch pallet stand", black, x, .225, z, .20, .45, .24);
  }
  for (const z of [-6.84, -3.74]) box("Inspection scanner post", green, 4.08, 1.67, z, .18, 3.34, .18);
  box("Inspection scanner bridge", steel, 4.08, 3.11, -5.31, .28, .22, 3.21);
  for (const x of [-18.6, -17.2]) for (const z of [-12.35, -11.02]) {
    box("Receiving support leg", trim, x, .71, z, .12, 1.41, .12);
  }
  box("Receiving pallet", kraft, -18.8, .12, -9.12, 1.43, .24, 1.24);
  box("Sealed bead tote", foam, -18.8, .73, -9.12, 1.29, 1.04, 1.12);
  cylinder("Receiving hopper bowl", trim, -17.92, 1.77, -11.71, .31, .90, .72);
  cylinder("Receiving hopper rim", green, -17.92, 2.24, -11.71, .74, .11);
  pipe("Receiving transfer line", trim, [-17.92, 1.31, -11.71], [-17.92, .75, -11.71], .12);
  pipe("Receiving transfer line", trim, [-17.92, .75, -11.71], [-9.0, .75, -11.71], .12);
  pipe("Pre-expander riser", trim, [-9.0, .75, -11.71], [-9.0, 2.4, -11.71], .12);
  pipe("Pre-expander feed bridge", trim, [-9.0, 2.4, -11.71], [-9.0, 2.4, -5.6], .12);

  for (const x of [2.85, 8.55]) for (const z of [6.96, 12.36]) {
    box("Assembly work-zone boundary", signal, x, .019, z, .10, .014, .85);
  }
  for (let x = 3.3; x < 8.6; x += .42) box("Assembly aisle edge", signal, x, .023, 12.8, .22, .014, .079);
  for (const x of [6.92, 8.45]) {
    box("Assembly stock rack foot", black, x, .068, 6.51, .20, .136, .89);
    box("Assembly stock rack upright", steel, x, .87, 6.32, .075, 1.51, .085);
  }
  box("Assembly stock rack rail", trim, 7.69, .27, 6.51, 1.74, .09, .50);
  for (const z of [6.48, 6.70]) {
    box("Staged composite panel core", chalk, 7.69, 1.11, z, 1.54, 1.59, .11);
    for (const offset of [-.061,.061]) {
      box("Staged composite panel facing", foam, 7.69, 1.11, z + offset, 1.54, 1.59, .012);
    }
  }

  for (const x of [-15.35, -11.8, -8.25, -4.70]) {
    for (const z of [9.8, 13.10]) {
      box("Stock rack leg", steel, x, 2.64, z, .13, 5.28, .13);
      for (const y of [.16, 1.86, 3.66]) box("Rack stringer", green, x + 1.68, y, z, 3.6, .16, .17);
    }
    for (const y of [.33, 2.03, 3.83]) {
      box("Storage pallet", kraft, x + 1.68, y, 11.45, 3.05, .17, 3.12);
      for (let k = 0; k < 4; k++) box("EPS board stock", (k % 2) ? chalk : foam, x + 1.68, y + .19 + k * .13, 11.45, 2.87, .109, 2.64);
    }
  }
  box("Material display table", steel, 12.1, .50, 10.3, 5.4, 1.0, 2.95);
  for(const [x,z,w,d] of [[11,-11.0,20,.09],[17.15,-1.7,.09,18.65],[14.85,6.84,4.66,.09]]) {
    box("Visitor route paint",power,x,.031,z,w,.013,d);
  }
  box("Full EPS panel stack", foam, 15.8, 1.39, 13.27, 4.03, 2.55, 2.05);
  for (let y = .29; y < 2.6; y += .18) box("Panel joint reveal", chalk, 17.82, y, 13.27, .03, .025, 2.07);

  function label(name, text, x, y, z, width, height, colour = "#e5eee9") {
    const textureHeight = 128;
    const textureWidth = Math.round(textureHeight * width / height);
    const texture = new DynamicTexture(name + " lettering", { width: textureWidth, height: textureHeight }, scene, true);
    texture.hasAlpha = true;
    texture.uScale = -1;
    texture.uOffset = 1;
    const ctx = texture.getContext();
    ctx.clearRect(0, 0, textureWidth, textureHeight);
    let font = name === "Public factory name" ? 94 : 72;
    ctx.font = `700 ${font}px Arial`;
    const fit = (textureWidth * .92) / ctx.measureText(text).width;
    if (fit < 1) {
      font *= fit;
      ctx.font = `700 ${font}px Arial`;
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = colour;
    ctx.fillText(text, textureWidth / 2, textureHeight / 2);
    texture.update();
    const material = new StandardMaterial(name + " paint", scene);
    material.disableLighting = true;
    material.diffuseTexture = texture;
    material.emissiveColor = Color3.White();
    material.useAlphaFromDiffuseTexture = true;
    material.backFaceCulling = false;
    const plane = CreatePlane(name, { width, height }, scene);
    plane.parent = root;
    plane.material = material;
    plane.position.set(x, y, z);
    plane.rotation.y = -Math.PI / 2;
    plane.isPickable = false;
  }

  box("Logo sign plate", backplate, 21.30, 7.59, -5.55, .12, 1.81, 13.15);
  const logo = new Texture(assetRoot + "fjall-group-logo.webp", scene);
  logo.hasAlpha = true;
  logo.uScale = -1;
  logo.uOffset = 1;
  const sign = new StandardMaterial("Fjäll Group logo", scene);
  sign.diffuseTexture = logo;
  sign.useAlphaFromDiffuseTexture = true;
  sign.disableLighting = true;
  sign.emissiveColor = Color3.White();
  // The sign faces east towards the arrival road.
  const logoPlane = CreatePlane("Fjäll Group sign", { width: 6.85, height: 1.74 }, scene);
  logoPlane.parent = root;
  logoPlane.material = sign;
  logoPlane.position.set(21.405, 7.58, -5.55);
  logoPlane.rotation.y = -Math.PI / 2;
  logoPlane.isPickable = false;
  label("Public factory name", "EPS FACTORY", 21.389, 7.79, 7.35, 10.35, 1.48);
  label("GX-100 facility sign", "GX-100 PANEL WORKS", 21.389, 7.13, 7.35, 8.30, .67, "#c6e5db");
  label("Visitor entrance sign", "VISITOR ENTRANCE", 21.682, 5.106, -11.9, 4.99, .55);
  label("Interior bead station name", "01  BEAD HANDLING", -12.98, 5.37, -11.85, 5.9, 1.0);
  label("Interior finishing name", "BLOCK MOULDING & CUTTING", -5.95, 5.17, -2.29, 11.0, 1.15);
  label("GX-100 layup line sign", "GX-100 · LAYUP & PRESS", 12.00, 3.02, 3.54, 4.88, .88);
  box("Assembly bay suspended sign housing",backplate,3.01,3.05,9.25,.09,.53,4.43);
  for(const z of [7.37,11.13]) box("Assembly sign hanger",steel,3.01,5.11,z,.046,3.65,.046);
  label("Assembly bay name", "03  PANEL ASSEMBLY BAY", 3.062, 3.05, 9.25, 4.28, .45);
  box("Quality bench bronze nameplate frame",bronze,14.81,.71,10.30,.048,.36,2.60);
  box("Quality bench nameplate",backplate,14.84,.71,10.30,.028,.315,2.54);
  label("Materials bench name", "02  GX-100 QUALITY BENCH", 14.861, .71, 10.30, 2.45, .28);
  for (const [material, meshes] of chunks) {
    for (const mesh of meshes) mesh.computeWorldMatrix(true);
    const merged = Mesh.MergeMeshes(meshes, true, true);
    if (!merged) continue;
    merged.name = material.name;
    merged.receiveShadows = Boolean(shadows);
    merged.isPickable = false;
    merged.freezeWorldMatrix();
    shells.push(merged);
    if (shadows && ![led, power, glass, facadeGlass, signal].includes(material)) shadows.addShadowCaster(merged);
  }
  return [[-9, -6], [9.5, 7]].map(([x, z]) => {
    const light = new PointLight("Factory bay lighting", new Vector3(site.x + x, site.y + 6.8, site.z + z), scene);
    light.intensity = lowDetail ? 5.5 : 6.5;
    light.range = 27;
    light.diffuse.set(1, .91, .76);
    light.includedOnlyMeshes = shells;
    return light;
  });
}
