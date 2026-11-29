// node tools/build_showrooms.mjs <exported models directory> <output assets>
import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { join as pathJoin } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTMeshGPUInstancing } from "@gltf-transform/extensions";
import { cloneDocument, dedup, flatten, join, listTextureSlots, prune, quantize, reorder, simplifyPrimitive, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { showroomPoint, showroomSites } from "../src/showroom-sites.js";

const [source, output] = process.argv.slice(2);
if (!source || !output) throw new Error("Pass the source model directory and output asset directory.");
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder,
});

const city = await io.read(pathJoin(source, "city.glb"));
for (const district of ["08","09","10","16"]) {
  const old = city.getRoot().listNodes().find(n => n.getName() === "District " + district);
  if (!old) throw new Error("Missing source district " + district);
  old.dispose();
}
await city.transform(prune());
await io.write(pathJoin(output,"fjall-city.glb"), city);

const models = {
  hall: { file: "hall", levels: [6.408] },
  shelter: { file: "shelter", levels: [0, .10] },
  forest: { file: "forest", levels: [.15,.20,.45] },
  estate: { file: "estate", navigation: "estate-navigation", levels: [.43,4.03,7.63] },
  waterfront: { file: "solara-tide", navigation: "navigation", levels: [.528] },
  suites: { file: "two-bedroom", navigation: "two-bedroom-navigation", levels: [.72] },
};

const navigation = { floors: [], walls: [], seen: new Set() };
function addTriangle(kind, plot, triangle) {
  const positions = triangle.map(p => {
    const [x, y, z] = showroomPoint(plot, p);
    return [Math.round(x * 100), Math.round(-z * 100), Math.round(y * 100)];
  });
  if (positions.flat().some(n => n <= -32768 || n >= 32767)) return;
  const key = kind + positions.map(p => p.join(",")).sort().join("/");
  if (navigation.seen.has(key)) return;
  navigation.seen.add(key);
  navigation[kind].push(...positions.flat());
}

function addWall(plot, a, b, y0, y1) {
  const aa = [a[0],y0,a[1]], ab = [a[0],y1,a[1]];
  const ba = [b[0],y0,b[1]], bb = [b[0],y1,b[1]];
  addTriangle("walls", plot, [aa,ba,bb]);
  addTriangle("walls", plot, [aa,bb,ab]);
}

function addSlab(plot, x0, x1, z0, z1, level) {
  const a = [x0,level,z0], b = [x1,level,z0], c = [x1,level,z1], d = [x0,level,z1];
  addTriangle("floors", plot, [a,b,c]);
  addTriangle("floors", plot, [a,c,d]);
}

function transformedPositions(node, accessor) {
  const m = node.getWorldMatrix();
  return Array.from({ length: accessor.getCount() }, (_, i) => {
    const [x,y,z] = accessor.getElement(i, []);
    return [m[0]*x+m[4]*y+m[8]*z+m[12], m[1]*x+m[5]*y+m[9]*z+m[13], m[2]*x+m[6]*y+m[10]*z+m[14]];
  });
}

function ancestors(node) {
  const names = [];
  for (let parent = node; parent; parent = parent.getParentNode()) names.push(parent.getName());
  return names.join(" / ");
}

function navFromMesh(doc, id, spec, plots) {
  for (const node of doc.getRoot().listNodes()) {
    if (!node.getMesh() || node.getExtension(EXTMeshGPUInstancing.EXTENSION_NAME)) continue;
    const name = ancestors(node);
    const { category } = node.getExtras();
    const building = /pavilion.shell|garden.suite.shell|WC.privacy|glazing|screen|Shower|door|pool|platform/i.test(name);
    if (id === "forest" && !building) continue;
    if (spec.navigation && category !== "architecture") continue;
    for (const p of node.getMesh().listPrimitives()) {
      const material = p.getMaterial()?.getName() ?? "";
      const data = transformedPositions(node,p.getAttribute("POSITION"));
      const indices = p.getIndices()?.getArray();
      const count = indices?.length ?? data.length;
      for (let i=0;i<count;i+=3) {
        const [a,b,c] = indices ? [data[indices[i]],data[indices[i+1]],data[indices[i+2]]] : data.slice(i,i+3);
        const [u,v,w] = b.map((q,j)=>q-a[j]), [x,y,z] = c.map((q,j)=>q-a[j]);
        const area = Math.hypot(v*z-w*y, w*x-u*z, u*y-v*x);
        if (area < .006) continue;
        const slope = Math.abs(w*x-u*z)/area;
        const low = Math.min(a[1],b[1],c[1]), high = Math.max(a[1],b[1],c[1]);
        const nearFloor = spec.levels.some(level => low < level+.28 && high > level-.23);
        const floor = nearFloor && slope > .65 && !/water|glass|foliage/i.test(material);
        const shell = id !== "shelter" || /group geometry|doors|bedroom|stone|wall|post|glass/i.test(name+" "+material);
        const aboveFloor = spec.levels.some(level => high > level+.30 && low < level+1.62);
        const blocker = !spec.navigation && shell && aboveFloor && (!/water|foliage/i.test(material)) &&
          (slope < .82 || id === "hall" && /seating/.test(name));
        for (const plot of plots) {
          if (floor) addTriangle("floors",plot,[a,b,c]);
          if (blocker) addTriangle("walls",plot,[a,b,c]);
        }
      }
    }
  }
}

async function authoredWalls(file, plots) {
  const nav = JSON.parse(await readFile(pathJoin(source,file+".json"),"utf8"));
  for (const level of Object.values(nav.levels ?? { Villa: nav })) {
    const y = level.floorHeight;
    for (const plot of plots) {
      for (const { a,b,door } of level.segments) {
        if (!door) addWall(plot,a,b,y+.03,y+2.45);
      }
      for (const { poly } of level.colliders) {
        if (!poly || poly.length < 3) continue;
        for (let i=0;i<poly.length;i++) addWall(plot, poly[i], poly[(i+1)%poly.length], y+.02, y+1);
      }
    }
  }
}

async function writeNavigation(id) {
  const { floors, walls } = navigation;
  if (!floors.length || !walls.length) throw new Error("Empty navigation for " + id);
  const file = Buffer.alloc(8 + 2 * (floors.length + walls.length));
  file.writeUInt32LE(floors.length, 0);
  file.writeUInt32LE(walls.length, 4);
  let offset = 8;
  for (const coordinates of [floors,walls]) {
    for (const value of coordinates) {
      file.writeInt16LE(value,offset);
      offset += 2;
    }
  }
  await writeFile(pathJoin(output,"walk",id+".bin"),file);
  console.log(id, floors.length/9, walls.length/9);
}

for (const [id,spec] of Object.entries(models)) {
  const doc = await io.read(pathJoin(source,spec.file+".glb"));
  const { asset, plots } = showroomSites[id];
  const root = doc.getRoot();
  root.setDefaultScene(root.getDefaultScene() ?? root.listScenes()[0]);

  for (const node of root.listNodes()) {
    const { category } = node.getExtras();
    if (["ocean","landscape","trees","grass"].includes(category) || /^ForestTerrain|^ForestCanopies/.test(node.getName())) {
      node.dispose();
    } else if (id === "shelter" && node.getName().startsWith("Refined pool")) {
      const [x,y,z] = node.getTranslation();
      node.setTranslation([x,y+.21,z]);
    } else if (/^door_(bath|terrace)$/.test(category)) {
      const [x,y,z] = node.getTranslation();
      node.setTranslation([x,y,z-(category==="door_bath"?1:1.2)]);
    }
  }
  if (spec.navigation) {
    for (const material of root.listMaterials()) {
      if (/^glass$/i.test(material.getName())) {
        const [r,g,b] = material.getBaseColorFactor();
        material.setBaseColorFactor([r,g,b,.16]).setAlphaMode("BLEND").setRoughnessFactor(.14);
      }
    }
  }

  navFromMesh(doc,id,spec,plots);
  if (spec.navigation) await authoredWalls(spec.navigation,plots);
  if (id === "hall") addSlab(plots[0],-24,16,-11,11,6.408);
  if (id === "forest") {
    const plot = plots[0];
    // The pool is inset. Bridge only the four dry strips of the courtyard.
    addSlab(plot,1.65,25.15,-16.2,-4.48,.151);
    addSlab(plot,1.65,25.15,-1.91,-.65,.151);
    addSlab(plot,1.65,6.91,-4.48,-1.91,.151);
    addSlab(plot,22.7,25.15,-4.48,-1.91,.151);
    for (const [x0,x1,z0,z1] of [[3.44,9.84,-14.18,-10.08],[17.28,23.68,-14.18,-10.08],
      [3.46,9.86,-8.94,-5.74],[17.28,23.68,-8.94,-5.74],[10.16,16.56,-13.28,-7.68]]) {
      addSlab(plot,x0,x1,z0,z1,.45);
    }
  }
  await writeNavigation(id);
  navigation.floors.length = 0;
  navigation.walls.length = 0;
  navigation.seen.clear();

  await doc.transform(prune(), dedup());
  // Keep shared instancing separate. The Shelter export has thousands of
  // authored parts so batch its static primitives by finish.
  if (id === "shelter") await doc.transform(flatten(), join(), weld(), prune());
  if (id === "shelter" || id === "estate") {
    for (const mesh of root.listMeshes()) {
      for (const primitive of mesh.listPrimitives()) {
        if ((primitive.getIndices()?.getCount() ?? 0) > 6000) {
          const upholstery = id === "shelter" && /fabric|Bisque|\*5 /.test(primitive.getMaterial()?.getName() ?? "");
          simplifyPrimitive(primitive, { simplifier: MeshoptSimplifier,
            ratio: upholstery ? .21 : .38, error: upholstery ? .0028 : .0013 });
        }
      }
    }
    for (const texture of root.listTextures()) {
      const image = texture.getImage();
      if (!image || image.length < 95000) continue;
      const alpha = root.listMaterials().some(material => material.getAlphaMode() !== "OPAQUE" &&
        material.getBaseColorTexture() === texture);
      if (alpha) continue;
      const normal = listTextureSlots(texture).includes("normalTexture");
      const size = id === "shelter" ? "768x768>" : "1024x1024>";
      const result = execFileSync("convert", ["-", "-resize", size, "-sampling-factor",
        normal ? "4:4:4" : "4:2:0", "-quality", normal ? "88" : "85", "jpg:-"],
        {input:image,maxBuffer:16 * 1024 * 1024});
      if (result.length < image.length) texture.setImage(result).setMimeType("image/jpeg");
    }
  }
  await doc.transform(prune(), reorder({encoder:MeshoptEncoder,target:"size"}),
    quantize({
      pattern: id === "shelter" ? /^(NORMAL|TANGENT|TEXCOORD|COLOR)(_|$)/ : /^(NORMAL|TANGENT|COLOR)(_|$)/,
      quantizeTexcoord: 14,
    }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  if (id !== "shelter") {
    await io.write(pathJoin(output,asset+".glb"),doc);
    continue;
  }

  // Keep polycount and image quality while splitting the largest showroom into
  // independently decodable files. Both files mount on the same city plot.
  const indices = new Set();
  const weighted = root.listNodes().map((node, index) => ({
    index,
    weight: node.getMesh()?.listPrimitives().reduce((sum,p) =>
      sum + p.getAttribute("POSITION").getCount() + (p.getIndices()?.getCount() ?? 0), 0) ?? 0,
  })).filter(item => item.weight);
  const sizes = [0,0];
  for (const { index, weight } of weighted.sort((a,b) => b.weight-a.weight)) {
    const section = sizes[0] <= sizes[1] ? 0 : 1;
    if (section) indices.add(index);
    sizes[section] += weight;
  }
  const detail = cloneDocument(doc);
  for (const [part, name, keep] of [[doc,asset,false],[detail,asset+"-detail",true]]) {
    for (const [i, node] of part.getRoot().listNodes().entries()) {
      if (node.getMesh() && indices.has(i) !== keep) node.dispose();
    }
    await part.transform(prune());
    await io.write(pathJoin(output,name+".glb"),part);
  }
}
