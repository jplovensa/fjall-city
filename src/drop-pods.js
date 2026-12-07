import { buildPodAssembly } from "./drop-pod-assembly.js";
import { makePodProps } from "./drop-pod-interiors.js";
import { podInteriors } from "./drop-pod-layout.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { PointLight } from "@babylonjs/core/Lights/pointLight.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder.js";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder.js";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder.js";
import { CreateTube } from "@babylonjs/core/Meshes/Builders/tubeBuilder.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { applyMaps, assetRoot, makePbr, setArchitecturalGlass } from "./render-materials.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { loftLevel, pods, podFront, promenade, stairFront, stairLeft, stairRight, stairRun, verandaEnd } from "./drop-pod-site.js";

// Bézier sections follow the low spring line, rounded corners and offset crest.
const section = [
  [[-.31,.015],[-.08,0],[.25,0],[.34,.025]],
  [[.34,.025],[.53,.067],[.51,.21],[.443,.35]],
  [[.443,.35],[.37,.49],[.14,.79],[-.035,.96]],
  [[-.035,.96],[-.096,1.025],[-.15,1.01],[-.20,.93]],
  [[-.20,.93],[-.31,.77],[-.467,.46],[-.486,.30]],
  [[-.486,.30],[-.512,.14],[-.49,.036],[-.31,.015]],
];

function outline(w, h, lip = 0, offset = 0) {
  return section.flatMap(([a,b,c,d]) => Array.from({ length: 16 }, (_, i) => {
    const t = i / 16, k = 1 - t;
    const coord = n => k**3*a[n] + 3*k*k*t*b[n] + 3*k*t*t*c[n] + t**3*d[n];
    return [coord(0)*(w + lip*2), offset + coord(1)*(h + lip)];
  }));
}

function clipX(poly, x, side) {
  const result = [];
  let prev = poly.at(-1);
  for (const point of poly) {
    const wasIn = (prev[0] - x)*side >= 0, inside = (point[0] - x)*side >= 0;
    if (inside !== wasIn) result.push([x, prev[1] + (point[1] - prev[1])*(x-prev[0])/(point[0]-prev[0])]);
    if (inside) result.push(point);
    prev = point;
  }
  return result;
}

export function buildDropPods({ scene, shadows, lowDetail }, veil) {
  const prop = makePodProps(scene,shadows,veil);
  const pbr = (name, tone, roughness, metallic) => makePbr(scene, "Drop Pods / "+name, tone, roughness, metallic);
  const mapped = (name, colour, rough, map, options) => applyMaps(pbr(name,colour,rough), map, options);
  const shellFinish = {
    volcanic: mapped("Pale volcanic render", [.81,.79,.73], .83, "campus-mineral", { maps: "dn", normal: .41 }),
    shingle: mapped("Oiled wood shingles", [.55,.35,.20], .62, "pod-shingles", { maps: "dn", normal: .52 }),
    earth: mapped("Warm mineral earth render", [.70,.42,.27], .86, "campus-mineral", { maps: "dn", normal: .34 }),
    bamboo: mapped("Honey bamboo cladding", [.77,.59,.35], .59, "pod-bamboo", { maps: "dn", normal: .54 }),
  };
  const fascia = mapped("Ivory stucco ring", [.91,.87,.77], .67, "campus-mineral", { maps:"n", normal:.24 });
  const teak = mapped("Oiled teak joinery", [.76,.59,.40], .58, "oak", { maps:"dn", normal:.31 });
  const bamboo = mapped("Laminated bamboo lining", [.87,.72,.49], .64, "oak", { maps:"dn", normal:.24 });
  const plaster = mapped("Warm matte mineral liner", [.82,.79,.72], .82, "campus-mineral", { maps:"n", repeat:1.8, normal:.29 });
  const walnut = mapped("Rift-sawn walnut veneer",[.52,.37,.27],.52,"oak",{maps:"dn",normal:.26});
  const washedOak = mapped("Limewashed oak veneer",[.94,.87,.71],.64,"oak",{maps:"dn",normal:.24});
  const bronze = pbr("Brushed architectural bronze",[.44,.30,.16],.35,.73);
  const studioLiner = mapped("Studio satin bamboo liner", [.95,.82,.61], .65, "pod-bamboo", { maps:"dn", normal:.22 });
  const floor = mapped("Satin bamboo floor", [.92,.80,.59], .52, "oak", { maps:"dn", repeat:3, normal:.27 });
  const paving = mapped("Honed terrace stone", [.89,.82,.70], .79, "concrete", { maps:"dn", normal:.36 });
  const stone = mapped("Stone vanity and worktop", [.89,.86,.76], .45, "campus-terrazzo", { maps:"dn", normal:.31 });
  const basalt = mapped("Dark foundation stone", [.51,.49,.43], .89, "rock", { maps:"dn", normal:.43 });
  const black = pbr("Bronze anodised aluminium", [.20,.15,.10], .36, .67);
  const steel = pbr("Satin stainless", [.53,.56,.60], .31, .85);
  const signEdge = pbr("Mint sign diffuser", [.15,.52,.43], .31);
  signEdge.emissiveColor.set(.17,.87,.63);
  const porcelain = pbr("Glossy basin", [.91,.88,.81], .23);
  const light = pbr("Warm recessed lighting", [.87,.67,.32], .3);
  light.emissiveColor.set(.60,.36,.15);
  const glass = pbr("Low iron glazing", [.80,.88,.88], .13);
  setArchitecturalGlass(glass, [.77,.88,.89], .20);
  const rear = pbr("Tinted rear glazing", [.52,.68,.65], .19);
  setArchitecturalGlass(rear, [.46,.59,.56], .43);
  const tile = mapped("Jade pool tile", [.10,.34,.29], .50, "campus-terrazzo", { maps:"n", repeat:4, normal:.43 });
  const water = pbr("Pool reflections", [.056,.31,.28], .14);
  setArchitecturalGlass(water,[.056,.31,.28],.52);
  water.bumpTexture = new Texture(assetRoot + "water-normal.png", scene);
  water.bumpTexture.level = .19;

  const shells = new Map();
  let groups = new Map();
  let origin = [0,0,0];
  let assemblyPart = null;
  const position = (x,y,z) => new Vector3(origin[0]+x,origin[1]+y,origin[2]+z);
  function piece(mesh, mat) {
    mesh.material = mat;
    mesh.isPickable = false;
    if (!groups.has(mat)) groups.set(mat, []);
    groups.get(mat).push(mesh);
    return mesh;
  }
  function box(mat, x,y,z, width,height,depth, angle = 0) {
    const mesh = CreateBox(mat.name, {width,height,depth}, scene);
    mesh.position.copyFrom(position(x,y,z));
    mesh.rotation.y = angle;
    return piece(mesh,mat);
  }
  function oval(mat, x,y,z, width,height,depth, angle = 0) {
    const mesh = CreateSphere(mat.name, {diameterX:width,diameterY:height,diameterZ:depth,segments:lowDetail?9:15}, scene);
    mesh.position.copyFrom(position(x,y,z));
    mesh.rotation.y = angle;
    return piece(mesh,mat);
  }
  function upholstery(mat,x,y,z,width,height,depth,angle=0,roundness=.46) {
    const mesh=CreateSphere(mat.name,{diameter:2,segments:lowDetail?11:17},scene);
    const points=mesh.getVerticesData(VertexBuffer.PositionKind);
    const radii=[width/2,height/2,depth/2];
    for(let i=0;i<points.length;i++) points[i]=Math.sign(points[i])*Math.abs(points[i])**roundness*radii[i%3];
    const normals=[];
    VertexData.ComputeNormals(points,mesh.getIndices(),normals,{useRightHandedSystem:scene.useRightHandedSystem});
    mesh.setVerticesData(VertexBuffer.PositionKind,points);
    mesh.setVerticesData(VertexBuffer.NormalKind,normals);
    mesh.position.copyFrom(position(x,y,z));
    mesh.rotation.y=angle;
    return piece(mesh,mat);
  }
  function cylinder(mat,x,y,z, width,height,depth = width) {
    const mesh = CreateCylinder(mat.name,{diameter:width,height,tessellation:lowDetail?16:28},scene);
    mesh.scaling.z = depth/width;
    mesh.position.copyFrom(position(x,y,z));
    return piece(mesh,mat);
  }
  function rail(mat, points, radius) {
    const path = points.map(p => position(...p));
    return piece(CreateTube(mat.name, {path,radius,tessellation: lowDetail ? 6 : 9}, scene), mat);
  }
  function meshData(mat, vertices, indices, uvs, batch = true) {
    const positions = vertices.flatMap(p=>position(...p).asArray());
    const normals = [];
    VertexData.ComputeNormals(positions,indices,normals,{useRightHandedSystem:scene.useRightHandedSystem});
    const mesh = new Mesh(mat.name,scene);
    const data = new VertexData();
    Object.assign(data,{ positions, indices, normals, uvs });
    data.applyToMesh(mesh);
    mesh.material = mat;
    return batch ? piece(mesh,mat) : mesh;
  }
  function belt(mat, a, b, z0, z1, swap = false, batch = true, closed = true) {
    const points = [], indices = [], uv = [];
    let distance = 0;
    for (let i = 0; i < a.length + Number(closed); i++) {
      const k = i % a.length;
      if (i) distance += Math.hypot(a[k][0]-a[i-1][0], a[k][1]-a[i-1][1]);
      points.push([...a[k],z0],[...b[k],z1]);
      uv.push(distance*.68,0,distance*.68,Math.max(.20,Math.abs(z1-z0)*.70));
      if (i === 0) continue;
      const p = i*2-2;
      indices.push(...(swap ? [p,p+1,p+2,p+1,p+3,p+2] : [p,p+2,p+1,p+1,p+2,p+3]));
    }
    return meshData(mat,points,indices,uv,batch);
  }
  function plate(mat, poly, z, reverse = false) {
    const index = [];
    for (let i=1;i<poly.length-1;i++) index.push(...(reverse?[0,i+1,i]:[0,i,i+1]));
    return meshData(mat,poly.map(([x,y])=>[x,y,z]),index,poly.flatMap(([x,y])=>[x*.45,y*.45]));
  }
  function shell(pod) {
    const {width:w,height:h,depth:d} = pod;
    const liner = outline(w-.32,h-.24,0,.026);
    const outer = outline(w,h,.07,-.09);
    const shell = belt(shellFinish[pod.finish],outer,outer,-d/2,d/2,false,false);
    shell.isPickable = false;
    shell.receiveShadows = Boolean(shadows);
    shadows?.addShadowCaster(shell);
    shells.set(pod.id,shell);
    // The bottom chord sits below the finished floor so the shell cannot obscure the bamboo boards.
    const innerWalls=liner.slice(16).concat([liner[0]]);
    belt(pod.id === "studio" ? studioLiner : plaster,innerWalls,innerWalls,-d/2,d/2,true,true,false);
    belt(fascia,outer,liner,d/2,d/2-.12);
    belt(fascia,outer,liner,-d/2,-d/2+.12,true);
  }

  function glazing(pod) {
    const {width:w,height:h,depth:d}=pod;
    const profile=outline(w-.54,h-.35,0,.08);
    const z=podFront(pod);
    rail(black,profile.concat([profile[0]]).map(([x,y])=>[x,y,z]), .033);
    const strips = [-w,-w*.29,-.75,.75,w*.28,w];
    for (let i=0;i<strips.length-1;i++) {
      const a = strips[i], b = strips[i+1];
      const poly = clipX(clipX(profile,a,1),b,-1);
      // Leave the centre sliding leaf open at walking height.
      const panel = i === 2 ? poly.map(([x,y])=>[x,Math.max(y,2.25)]) : poly;
      plate(glass,panel,z);
      if (i > 0) {
        const y = Math.max(...panel.filter(p=>Math.abs(p[0]-a)<.0001).map(p=>p[1]));
        box(black,a,y/2,z,.043,y,.072);
      }
    }
    box(black,0,2.25,z,1.52,.05,.08);
    box(black,.89,1.0,z-.045,.028,.28,.055);
    const backProfile = profile;
    const centreY = h*.43;
    const window = backProfile.map(([x,y])=>{
      const r=Math.atan2((y-centreY)/1.07,x/1.67);
      return [1.67*Math.cos(r),centreY+1.07*Math.sin(r)];
    });
    belt(bamboo,backProfile,window,-d/2+.21,-d/2+.21);
    plate(rear,window,-d/2+.215,true);
    rail(black,window.concat([window[0]]).map(([x,y])=>[x,y,-d/2+.20]),.037);
    if (pod.id==="p" || pod.id==="s" || pod.id==="studio") {
      const depthZ=-d/2+.25;
      for (const x of [-1.43,-1.31,-1.19,-1.07,-.95]) {
        const reach=1.02*Math.sqrt(1-(x/1.66)**2);
        box(teak,x,centreY,depthZ,.036,2*reach,.084);
      }
    }
  }

  function bed(pod,x,z,y=0) {
    prop(pod,"guest-bed",position(x,y,z),-Math.PI/2,.92,assemblyPart);
    const sideX=x-(pod.id==="v" ? .91 : 1.10);
    if(pod.id!=="v") prop(pod,"guest-side-a",position(sideX,y,z-.75),0,.63,assemblyPart);
  }
  function counter(x,z,length,kitchen,veneer=teak) {
    upholstery(veneer,x,.43,z,length,.84,.62,0,.15);
    upholstery(stone,x,.875,z,length+.06,.062,.69,0,.11);
    const bays=Math.ceil(length/.62);
    for(let i=1;i<bays;i++) {
      box(black,x-length/2+i*length/bays,.45,z+.306,.007,.74,.008);
    }
    for (let offset=-length/2+.47;offset<length/2-.20;offset+=.54) {
      box(black,x+offset,.70,z+.322,.18,.015,.015);
    }
    if (kitchen) {
      box(black,x-.53,.948,z,.47,.016,.41);
      for (const offset of [-.12,.12]) cylinder(black,x-.53+offset,.963,z,.16,.014);
    }

  }

  function partitions(pod) {
    const w=pod.width/2,d=pod.depth/2,bathZ=-d+1.62;
    box(bamboo,-w+.70,1.02,bathZ,.13,2.04,1.62);
    box(bamboo,-w+1.40,1.02,bathZ+.49,1.44,2.04,.12);
    if(pod.id==="v") {
      box(basalt,-1.61,1.27,-3.66,.16,2.53,.17);
      box(basalt,1.40,1.27,-3.66,.16,2.53,.17);
    }
  }

  function joinery(pod) {
    const w = pod.width/2, d = pod.depth/2;
    const loft = pod.id === "v";
    const kitchen = loft || pod.id === "studio";
    const veneer=loft || pod.id==="s" ? walnut : pod.id==="p" || pod.id==="studio" ? washedOak : teak;
    const bathX = -w+1.42, bathZ = -d+1.62;
    counter(bathX,bathZ,1.22,false,veneer);
    box(rear,-w+2.09,1.56,bathZ,.033,.98,.79);

    if (pod.id === "s") {
      for(let offset=0;offset<12;offset++) box(teak,.84+offset*.153,1.04,-.45,.045,2.08,.11);
      box(black,1.68,2.08,-.45,1.78,.035,.125);
    }

    if (loft) {
      counter(1.18,-d+1.36,2.74,true,veneer);
      box(bamboo,.02,loftLevel-.10,-2.87,3.2,.20,2.95);
      box(bamboo,.47,loftLevel-.10,-1.1675,2.21,.20,.465);
      upholstery(walnut,1.20,loftLevel+.64,-3.72,.68,1.28,.46,0,.16);
      box(glass,.42,loftLevel+.52,-.972,2.19,1.04,.035);
      box(black,.42,loftLevel+1.04,-.972,2.22,.044,.06);
      box(glass,1.56,loftLevel+.52,-2.64,.035,1.04,3.35);
      box(black,1.56,loftLevel+1.04,-2.64,.055,.042,3.37);
      const middle = (stairLeft+stairRight)/2;
      for(let j=0;j<15;j++) {
        const top = (j+1)*loftLevel/15, z = stairFront-(j+.5)*stairRun;
        box(teak,middle,top-.08,z,stairRight-stairLeft,.16,stairRun+.017);
        if(j%3===0) box(black,stairLeft+.029,top+.42,z,.038,.85,.038);
      }
      const lower=stairFront-.105, upper=stairFront-14.5*stairRun;
      for(const x of [stairLeft+.16,stairRight-.16]) {
        rail(black,[[x,.088,lower+.08],[x,loftLevel-.16,upper-.025]],.043);
      }
      rail(black,[[stairLeft+.029,1.03,lower],[stairLeft+.029,loftLevel+.85,upper]],.026);
    } else {
      upholstery(veneer,w-1.36,.842,-d+1.40,.57,1.68,1.24,0,.13);
      box(bronze,w-1.65,.90,-d+1.34,.018,.32,.023);
      box(bronze,w-1.65,.90,-d+1.46,.018,.32,.023);
      if (kitchen) counter(-1.48,-.28,2.55,true,veneer);
      else counter(-1.42,-.47,1.44,false,veneer);
    }
  }

  function fixtures(pod) {
    const w=pod.width/2, d=pod.depth/2;
    const bathX=-w+1.42,bathZ=-d+1.62;
    oval(porcelain,bathX,.32,bathZ+.93,.38,.59,.54);
    upholstery(porcelain,bathX,.605,bathZ+.95,.39,.055,.55,0,.26);
    box(stone,bathX,.020,bathZ-.49,1.01,.036,.56);
    rail(steel,[[bathX-.34,1.64,bathZ-.81],[bathX-.34,2.12,bathZ-.81],
      [bathX-.34,2.12,bathZ-.46]],.015);
    cylinder(steel,bathX-.34,2.106,bathZ-.46,.22,.028);
    oval(porcelain,bathX,.964,bathZ,.48,.145,.33);
    rail(steel,[[bathX,.91,bathZ-.23],[bathX,1.16,bathZ-.23],[bathX,1.19,bathZ-.12]],.013);
    if(pod.id==="studio" || pod.id==="v") {
      const x=pod.id==="v" ? 2.15 : -.57,z=pod.id==="v" ? -d+1.36 : -.28;
      box(steel,x,.91,z,.42,.018,.34);
      box(black,x,.922,z,.35,.011,.27);
      rail(steel,[[x,.90,z-.24],[x,1.11,z-.24],[x,1.17,z-.16],[x,1.14,z-.08]],.014);
    }
    for(const x of [-1,1]) {
      rail(light,[[x*.94,pod.height*.67,-d+.72],[x*.94,pod.height*.67,d-.85]],.017);
    }
  }

  function living(pod) {
    const d=pod.depth/2;
    if(pod.id==="v") bed(pod,-.78,-2.86,loftLevel);
    else bed(pod,1.59,-d+1.83);
    for(const [id,x,z,angle,scale] of podInteriors[pod.id]) {
      prop(pod,id,position(x,.012,z),angle,scale,assemblyPart);
    }
  }

  function sign(pod) {
    const z=verandaEnd(pod)+.98, x=2.15;
    const width=2.04,height=.79,y=1.09,front=z+.070;
    box(black,x,y,z,width+.085,height+.08,.133);
    box(paving,1.966,-.13,z,2.07,.26,.69);
    box(basalt,x,.09,z,width+.15,.18,.31);
    for(const dx of [-.68,.68]) box(black,x+dx,.42,z,.07,.53,.12);
    box(basalt,x,-.65,z,1.78,1.14,.46);
    const left=x-width/2,right=x+width/2,bottom=y-height/2,top=y+height/2;
    rail(signEdge,[[left,bottom,front],[left,top,front],[right,top,front],
      [right,bottom,front],[left,bottom,front]],.009);
    const texture=new DynamicTexture(pod.title+" backlit lettering",{width:1024,height:400},scene,true);
    const ctx=texture.getContext();
    const inset=77;
    const layout=(line,weight,size,centreY,color)=>{
      let font=size;
      do { ctx.font=weight+" "+font+"px Arial, sans-serif"; font-=2; }
      while(ctx.measureText(line).width>1024-2*inset && font>=18);
      ctx.fillStyle=color;
      ctx.textAlign="center";
      ctx.textBaseline="middle";
      ctx.fillText(line,512,centreY);
    };
    const shade=ctx.createLinearGradient(0,0,0,400);
    shade.addColorStop(0,"#12342e");
    shade.addColorStop(1,"#061a16");
    ctx.fillStyle=shade;
    ctx.fillRect(0,0,1024,400);
    layout("FJÄLL GROUP   /   DROP POD VILLAS",600,38,78,"#8ce6ce");
    layout(pod.title,700,105,203,"#fff3dd");
    layout(pod.area+" m²  INTERIOR",500,39,323,"#d0e9dc");
    texture.update();
    const material=new StandardMaterial(pod.title+" sign diffuser",scene);
    material.disableLighting=true;
    material.backFaceCulling=false;
    material.emissiveTexture=texture;
    // Explicit front-facing UVs keep the full lettering upright and unmirrored.
    meshData(material,[[left,bottom,front],[right,bottom,front],[right,top,front],
      [left,top,front]],[0,1,2,0,2,3],[0,0,1,0,1,1,0,1]);
  }

  function veranda(pod) {
    const d=pod.depth/2, w=pod.width/2, edge=verandaEnd(pod);
    box(paving,0,-.135,(edge-d)/2,2*w,.27,edge+d);
    box(floor,0,-.015,-.22,2*w-.68,.03,2*d-.45);
    for(const x of [-w+.73,w-.73]) {
      for(const z of [-d+.84,d-.12]) cylinder(basalt,x,-1.43,z,.56,2.68);
    }
    for (const x of [-w+.23,w-.23]) {
      for (const z of [d+.36,edge-.30]) box(black,x,.36,z,.039,.72,.039);
      box(glass,x,.38,(d+.36+edge-.30)/2,.025,.53,edge-d-.66);
      rail(black,[[x,.75,d+.34],[x,.75,edge-.28]],.029);
    }
    const walkLength=154.6-pod.origin[2]-edge;
    box(paving,0,-.135,edge+walkLength/2,1.82,.27,walkLength+.04);
    for(let t=1;t<walkLength;t+=2.3) {
      box(basalt,.45,-1.29,edge+t,.23,2.3,.40);
      box(basalt,-.45,-1.29,edge+t,.23,2.3,.40);
    }
    if (pod.balcony) {
      const seatX=w-1.27, seatZ=edge-.65;
      prop(pod,"terrace-chair-0",position(seatX,.01,seatZ),1.77,.78);
      prop(pod,"terrace-table",position(seatX-.85,.01,seatZ),0,.82);
    }
    sign(pod);
    if (pod.id === "v") {
      const z=edge+2.3, x=-3.65;
      box(basalt,x,-.47,z,4.27,.93,3.35);
      box(tile,x,-.198,z,3.91,.033,2.98);
      box(water,x,-.099,z,3.91,.023,2.98);
      for (const side of [-1,1]) {
        box(paving,x+side*2.07,-.035,z,.25,.18,3.35);
        box(paving,x,-.035,z+side*1.55,4.02,.18,.25);
      }
    }
  }

  function batch(parent = null) {
    const result=[];
    for (const [mat, meshes] of groups) {
      const mesh = meshes.length > 1 ? Mesh.MergeMeshes(meshes,true,true) : meshes[0];
      mesh.parent=parent;
      mesh.receiveShadows = Boolean(shadows);
      if (mat !== signEdge && !mat.disableLighting && !mat.needAlphaBlending()) shadows?.addShadowCaster(mesh);
      if (!parent) mesh.freezeWorldMatrix();
      result.push(mesh);
    }
    groups = new Map();
    return result;
  }
  // Ensure both faces of thin, transmissive panels and profile joins remain visible.
  for (const mat of [fascia,bamboo,plaster,studioLiner,...Object.values(shellFinish)]) {
    mat.backFaceCulling = false;
    mat.twoSidedLighting = true;
  }
  for (const pod of pods) {
    origin = pod.origin;
    shell(pod);
    glazing(pod);
    veranda(pod);
    batch();
    const firstInteriorMesh=scene.meshes.length;
    partitions(pod);
    joinery(pod);
    fixtures(pod);
    living(pod);
    batch();
    const fill = new PointLight(pod.title+" warm bounced light",position(.05,pod.height*.59,1.55),scene);
    fill.diffuse.set(1,.88,.71);
    fill.intensity=lowDetail ? 4 : 6;
    fill.range=10;
    fill.includedOnlyMeshes=scene.meshes.slice(firstInteriorMesh);

  }
  origin = [0,0,0];
  for (let i=0;i<promenade.length-1;i++) {
    const [x,y,z] = promenade[i], [nx,ny] = promenade[i+1];
    const deck=box(paving,(x+nx)/2,(y+ny)/2-.135,z,Math.hypot(nx-x,ny-y)+.015,.27,2);
    deck.rotation.z=Math.atan2(ny-y,nx-x);
    for (let s=.12;s<1;s+=.20) {
      box(basalt,x+(nx-x)*s,y+(ny-y)*s-1.27,z,1.12,2.3,.42);
    }
  }
  batch();
  const core=mapped("Exposed composite panel edge",[.84,.82,.75],.89,"eps",{maps:"n",normal:.48});
  core.backFaceCulling=false;
  const podAssembly=buildPodAssembly(scene,{
    box,cylinder,belt,ringOutline:outline,glazing,partitions,joinery,fixtures,living,batch,
    materials:{paving,basalt,steel,black,fascia,bamboo,core,finished:shellFinish.volcanic},
    build(parent,draw) {
      assemblyPart=parent;
      draw();
      assemblyPart=null;
    },
  });
  return {
    podAssembly,
    setPodFinish(pod,finish) {
      const shell=shells.get(pod);
      if(shell && shellFinish[finish]) shell.material=shellFinish[finish];
    },
  };
}
