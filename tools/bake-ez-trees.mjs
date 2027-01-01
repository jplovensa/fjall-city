// Install @dgreenheck/ez-tree@1.1.0 and three in a separate tooling directory.
// Pass that directory to bake geometry without adding Three.js to the game.
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Document, NodeIO } from "@gltf-transform/core";
import sharp from "sharp";

const [tooling] = process.argv.slice(2);
if (!tooling) throw new Error("Pass the directory containing the EZ-Tree installation.");
const packagePath = resolve(tooling, "node_modules/@dgreenheck/ez-tree");
const { Texture, TextureLoader } = await import(pathToFileURL(resolve(tooling,"node_modules/three/build/three.module.js")));
const loadTexture = TextureLoader.prototype.load;
TextureLoader.prototype.load = () => new Texture();
let Tree;
try {
  ({ Tree } = await import(pathToFileURL(join(packagePath, "build/ez-tree.es.js"))));
} finally {
  TextureLoader.prototype.load = loadTexture;
}

class GeometryTree extends Tree {
  createBranchesGeometry() {}
  createLeavesGeometry() {}
}

const doc = new Document();
const buffer = doc.createBuffer();
const scene = doc.createScene("Fjäll coastal broadleaf templates");
const profiles = [
  { name:"canopy", seed:9127, length:[4.1,2.8,1.65], angle:[0,55,65], radius:.26, width:1.13 },
  { name:"windswept", seed:639, length:[4.7,3.1,1.45], angle:[0,66,58], radius:.22, width:1.21 },
];

function addMesh(name, { verts, normals, uvs, indices }) {
  const accessor = (type, values) => doc.createAccessor().setType(type).setArray(values).setBuffer(buffer);
  const primitive = doc.createPrimitive()
    .setAttribute("POSITION", accessor("VEC3", new Float32Array(verts)))
    .setAttribute("NORMAL", accessor("VEC3", new Float32Array(normals)))
    .setAttribute("TEXCOORD_0", accessor("VEC2", new Float32Array(uvs)))
    .setIndices(accessor("SCALAR", new Uint16Array(indices)));
  const mesh = doc.createMesh(name).addPrimitive(primitive);
  scene.addChild(doc.createNode(name).setMesh(mesh));
}

function card(target, [x,y,z], angle, width, height, pitch) {
  const right = [Math.cos(angle)*width/2,0,Math.sin(angle)*width/2];
  const up = [-Math.sin(angle)*pitch,height/2,Math.cos(angle)*pitch];
  const start = target.verts.length/3;
  for (const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
    target.verts.push(x+i*right[0]+j*up[0], y+j*up[1], z+i*right[2]+j*up[2]);
    target.normals.push(0,1,0);
  }
  target.uvs.push(0,0,1,0,1,1,0,1);
  target.indices.push(start,start+1,start+2,start,start+2,start+3);
}

for (const { name, seed, length, angle, radius, width } of profiles) {
  const tree = new GeometryTree();
  tree.options.copy({
    seed, type:"Deciduous",
    branch:{
      levels:2, children:{0:5,1:4},
      length:{0:length[0],1:length[1],2:length[2]},
      angle:{1:angle[1],2:angle[2]},
      radius:{0:radius,1:.55,2:.44},
      gnarliness:{0:.045,1:.09,2:.14},
      force:{direction:{x:name==="windswept"?.46:.08,y:1,z:.15},strength:.011},
      sections:{0:8,1:5,2:3}, segments:{0:7,1:5,2:3},
      start:{1:.48,2:.36}, taper:{0:.78,1:.79,2:.91},
    },
    leaves:{ billboard:"Single", count:3, start:.33, size:1.12, sizeVariance:.36, angle:46 },
  });
  tree.generate();
  const sourceHeight = tree.leaves.verts.reduce((top,value,i)=>i%3===1?Math.max(top,value):top,0);
  const scale = 3.39/sourceHeight;
  for (const part of [tree.branches,tree.leaves]) {
    part.verts = part.verts.map((value,i)=>value*scale*(i%3===1?1:width));
    for (let i=0;i<part.normals.length;i+=3) {
      const x=part.normals[i]/width,y=part.normals[i+1],z=part.normals[i+2]/width;
      const length=Math.hypot(x,y,z)||1;
      part.normals.splice(i,3,x/length,y/length,z/length);
    }
  }
  const crown = tree.leaves;
  const distant = { verts:[], normals:[], uvs:[], indices:[] };
  const clusters = new Map();
  for (let i=0;i<crown.verts.length;i+=12) {
    const centre = [0,1,2].map(axis=>(crown.verts[i+axis]+crown.verts[i+axis+6])/2);
    const key = Math.floor((Math.atan2(centre[2],centre[0])+Math.PI)*3/Math.PI);
    if (!clusters.has(key)) clusters.set(key,[]);
    clusters.get(key).push(centre);
  }
  for (const [sector, group] of clusters) {
    const centre = [0,1,2].map(i=>group.reduce((sum,point)=>sum+point[i],0)/group.length);
    const diameter = Math.max(.92,...group.map(point=>Math.hypot(point[0]-centre[0],point[2]-centre[2])*2+.58));
    for (const angle of [sector*.52,sector*.52+Math.PI/2]) card(distant,centre,angle,diameter,Math.max(1.08,diameter*.77),.16);
  }

  addMesh(name + "-branches", tree.branches);
  addMesh(name + "-leaves", crown);
  addMesh(name + "-distant", distant);
  console.log(name, tree.branches.indices.length/3, "branch triangles", crown.indices.length/3, "leaf triangles");
}

await new NodeIO().write("public/assets/coastal-trees.glb", doc);
for (const [kind, source, size] of [["albedo","color",384],["normal","normal",256]]) {
  await sharp(join(packagePath,`src/lib/assets/bark/oak_${source}_1k.jpg`))
    .resize(size,size).webp({quality:82}).toFile(`public/assets/materials/coastal-bark-${kind}.webp`);
}
