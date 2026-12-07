import { ceramicSurface, wcBowl, wcSeat } from "./drop-pod-bath-mesh.js";
import { podOutline as outline } from "./drop-pod-profile.js";
import { buildPodAssembly } from "./drop-pod-assembly.js";
import { makePodProps } from "./drop-pod-interiors.js";
import { podFitout, studioTable } from "./drop-pod-layout.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { PointLight } from "@babylonjs/core/Lights/pointLight.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder.js";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder.js";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder.js";
import { CreateTube } from "@babylonjs/core/Meshes/Builders/tubeBuilder.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { applyMaps, assetRoot, makePbr, setArchitecturalGlass } from "./render-materials.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { loftLevel, pods, podFront, promenade, stairFront, stairLeft, stairRight, stairRun, stairStringer, verandaEnd } from "./drop-pod-site.js";

function clipPlane(poly, limit, side, axis = 0) {
  const result = [];
  if (!poly.length) return result;
  let prev = poly.at(-1);
  for (const point of poly) {
    const wasIn = (prev[axis]-limit)*side >= 0, inside = (point[axis]-limit)*side >= 0;
    if (inside!==wasIn) {
      const t=(limit-prev[axis])/(point[axis]-prev[axis]);
      result.push([prev[0]+(point[0]-prev[0])*t,prev[1]+(point[1]-prev[1])*t]);
    }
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
  const floor = mapped("Satin bamboo floor", [.92,.82,.65], .62, "oak", { maps:"dn", repeat:2.2, normal:.24 });
  const paving = mapped("Honed terrace stone", [.89,.82,.70], .79, "concrete", { maps:"dn", normal:.36 });
  const stone = mapped("Stone vanity and worktop", [.89,.86,.76], .45, "campus-terrazzo", { maps:"dn", normal:.31 });
  const basalt = mapped("Dark foundation stone", [.51,.49,.43], .89, "rock", { maps:"dn", normal:.43 });
  const black = pbr("Bronze anodised aluminium", [.20,.15,.10], .36, .67);
  const steel = pbr("Satin stainless", [.52,.56,.60], .35, .82);
  steel.anisotropy.isEnabled=true;
  steel.anisotropy.intensity=.42;
  const signEdge = pbr("Mint sign diffuser", [.15,.52,.43], .31);
  signEdge.emissiveColor.set(.17,.87,.63);
  const loungeLinen=mapped("Textured oatmeal upholstery",[.81,.74,.62],.89,"lab-weave",{maps:"n",repeat:3,normal:.32});
  const loungeOlive=mapped("Olive woven upholstery",[.34,.43,.34],.88,"lab-weave",{maps:"n",repeat:3,normal:.33});
  const loungeClay=mapped("Clay woven upholstery",[.52,.33,.24],.89,"lab-weave",{maps:"n",repeat:3,normal:.33});
  const rugStone=mapped("Woven flatweave rug",[.64,.57,.45],.94,"lab-weave",{maps:"n",repeat:4,normal:.32});
  const rugOlive=mapped("Olive flatweave rug",[.35,.40,.30],.94,"lab-weave",{maps:"n",repeat:4,normal:.31});
  const bathTile=mapped("Honed ivory limestone",[.91,.85,.73],.70,"campus-mineral",{maps:"dn",normal:.20,repeat:1.72});
  const bathFloor=mapped("Sandstone shower floor",[.75,.67,.54],.78,"campus-mineral",{maps:"dn",normal:.22,repeat:1.78});
  const showerStone=mapped("Honed shower stone",[.66,.58,.46],.72,"campus-mineral",{maps:"dn",normal:.24,repeat:1.85});
  const bathCeiling=pbr("Mineral plaster soffit",[.84,.80,.71],.81);
  const grout=pbr("Limestone joint",[.60,.54,.44],.91);
  const mirror=pbr("Silver backed vanity mirror",[.68,.69,.67],.24,.91);
  mirror.environmentIntensity=.39;
  mirror.directIntensity=.43;
  const showerGlass=pbr("Shower safety glass",[.83,.91,.91],.1);
  setArchitecturalGlass(showerGlass,[.85,.92,.90],.085);
  showerGlass.environmentIntensity=.62;
  showerGlass.roughness=.23;
  const porcelain=pbr("Warm white glazed ceramic",[.92,.90,.84],.21);
  const seat=pbr("Soft-close ceramic white seat",[.87,.86,.80],.32);
  const bowlWater=pbr("Recessed water surface",[.43,.51,.51],.17);
  const towel=mapped("Natural linen towel",[.91,.86,.74],.96,"lab-weave",{maps:"n",repeat:3,normal:.39});
  const light = pbr("Warm recessed lighting", [.87,.67,.32], .3);
  light.emissiveColor.set(.60,.36,.15);
  const glass = pbr("Low iron glazing", [.80,.88,.88], .13);
  setArchitecturalGlass(glass, [.79,.87,.88], .16);
  glass.environmentIntensity=.93;
  glass.roughness=.16;
  const rear = pbr("Tinted rear glazing", [.52,.68,.65], .19);
  setArchitecturalGlass(rear, [.54,.64,.61], .34);
  rear.environmentIntensity=.76;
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
    // Babylon's right-handed meshes use clockwise front faces. Match its primitives
    // before merging, so opaque loft, cabinetry and ceramic faces remain visible.
    if(scene.useRightHandedSystem) {
      indices=indices.map((value,i)=>i%3===0?value:indices[i+(i%3===1?1:-1)]);
    }
    VertexData.ComputeNormals(positions,indices,normals);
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
    for(let i=1;i<poly.length-1;i++) {
      const [a,b]=poly[i], [c,d]=poly[i+1], [ox,oy]=poly[0];
      if(Math.abs((a-ox)*(d-oy)-(b-oy)*(c-ox))>1e-7) index.push(...(reverse?[0,i+1,i]:[0,i,i+1]));
    }
    if(index.length) return meshData(mat,poly.map(([x,y])=>[x,y,z]),index,poly.flatMap(([x,y])=>[x*.45,y*.45]));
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
      const poly = clipPlane(clipPlane(profile,a,1),b,-1);
      // Leave the centre sliding leaf open at walking height.
      const panel = i === 2 ? clipPlane(poly,2.25,1,1) : poly;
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

  // Flat faces, true rounded corners and a small edge bevel keep the veneer and stone grain straight.
  function rounded(mat,x,y,z,w,h,d,radius,edge=.014) {
    const steps=lowDetail?4:7, edges=4*(steps+1);
    const bevel=Math.min(edge,h*.22,radius*.44);
    const vertices=[],uv=[],indices=[];
    const levels=[[-h/2,bevel],[-h/2+bevel,0],[h/2-bevel,0],[h/2,bevel]];
    const corners=[[1,1],[-1,1],[-1,-1],[1,-1]];
    for(const [dy,inset] of levels) {
      for(const [corner,[sx,sz]] of corners.entries()) {
        for(let i=0;i<=steps;i++) {
          const angle=(corner+i/steps)*Math.PI/2;
          const dx=sx*(w/2-radius)+(radius-inset)*Math.cos(angle);
          const dz=sz*(d/2-radius)+(radius-inset)*Math.sin(angle);
          vertices.push([x+dx,y+dy,z+dz]);
          uv.push((dx+dz)*1.4,dy*1.75+.5);
        }
      }
    }
    for(let j=0;j<3;j++) for(let i=0;i<edges;i++) {
      const a=j*edges+i,b=j*edges+(i+1)%edges;
      indices.push(a,a+edges,b,b,a+edges,b+edges);
    }
    meshData(mat,vertices,indices,uv);
    for(const [start,upper] of [[0,false],[3*edges,true]]) {
      const loop=vertices.slice(start,start+edges);
      const points=[[x,loop[0][1],z],...loop];
      const cap=[];
      for(let i=0;i<edges;i++){
        const next=1+(i+1)%edges;
        cap.push(...(upper?[0,next,i+1]:[0,i+1,next]));
      }
      meshData(mat,points,cap,points.flatMap(([px,,pz])=>[(px-x)*1.3,(pz-z)*1.3]));
    }
  }

  function ceramic(mat,x,y,z,profile,closed=false) {
    const {vertices,indices,uvs}=ceramicSurface(profile,lowDetail?28:48,closed);
    return meshData(mat,vertices.map(([dx,dy,dz])=>[x+dx,y+dy,z+dz]),indices,uvs);
  }

  function vessel(mat,x,y,z,w,d,profile) {
    const [base]=profile[0];
    return ceramic(mat,x,y,z,[[base,0,0],...profile.map(([h,r])=>[h,w*r,d*r])]);
  }

  function cabinet(plan,veneer, floating = false) {
    const {x,y=0,z,width:w,depth:d,height:h,front=1}=plan;
    const r=Math.min(.15,w*.26,d*.27);
    if(!floating) rounded(black,x,y+.05,z,w-.085,.10,d-.075,r*.85);
    const doorBottom=floating?.014:.084, worktopThickness=.038;
    const cabinetHeight=h-doorBottom-worktopThickness;
    rounded(veneer,x,y+doorBottom+cabinetHeight/2,z,w,cabinetHeight,d,r);
    rounded(stone,x,y+h-worktopThickness/2,z,w+.012,worktopThickness,d+.012,r,.009);
    if(floating) {
      const face=z+front*d/2;
      for(let u=-w/2+.12;u<=w/2-.11;u+=.026) {
        box(veneer,x+u,y+.33,face+front*.006,.011,.52,.012);
      }
    }
    const n=Math.max(1,Math.round(w/.52));
    for(let i=0;i<n;i++) {
      const edge=x-w/2+(i+.5)*w/n;
      if(i) box(black,x-w/2+i*w/n,y+h*.53,z+front*d/2,.006,h*.75,.005);
      rail(bronze,[[edge-.074,y+h*.77,z+front*d/2],[edge-.063,y+h*.77,z+front*(d/2+.022)],
        [edge+.063,y+h*.77,z+front*(d/2+.022)],[edge+.074,y+h*.77,z+front*d/2]],.006);
    }
  }

  function partitions(pod) {
    const {left,right,back,front,opening,shower}=podFitout(pod).bathroom;
    const [doorStart,doorEnd]=opening;
    const w=right-left,d=front-back,x=(left+right)/2,z=(back+front)/2,wallHeight=2.18;
    box(bathFloor,x,.014,z,w,.028,d);
    box(bathTile,left+.008,wallHeight/2,z+.038,.091,wallHeight,d-.076);
    box(bathTile,x,wallHeight/2,back+.009,w,wallHeight,.091);
    box(bathCeiling,x,wallHeight+.029,z,w+.034,.065,d+.032);
    box(bamboo,x,wallHeight/2,front,w,wallHeight,.105);
    // A pocket opening leaves the wood door clear of the approach in walkthrough mode.
    for(const [a,b] of [[back,doorStart],[doorEnd,front]]) {
      box(bamboo,right,wallHeight/2,(a+b)/2,.105,wallHeight,b-a);
    }
    box(bamboo,right,2.135,(doorStart+doorEnd)/2,.105,.09,doorEnd-doorStart);
    box(teak,right-.073,1.026,doorEnd+.030,.048,2.035,.076);
    rail(bronze,[[right-.107,.90,doorEnd-.008],[right-.107,1.14,doorEnd-.008]],.010);
    for(const height of [.34,.69,1.04,1.39,1.74,2.09]) {
      box(grout,left+.054,height,z,.003,.006,d-.10);
      box(grout,x,height,back+.056,w-.095,.006,.003);
    }

    const screenZ=shower.z+shower.depth/2;
    const paneLeft=shower.x-shower.width/2, paneRight=shower.x+shower.width/2;
    plate(showerGlass,[[paneLeft,.060],[paneRight,.060],[paneRight,2.035],[paneLeft,2.035]],screenZ);
    rail(steel,[[paneRight,.060,screenZ],[paneRight,2.035,screenZ],[paneLeft,2.035,screenZ]],.005);
    for(const h of [.24,1.73]) box(bronze,paneLeft+.016,h,screenZ,.053,.056,.032);
    rail(bronze,[[paneLeft+.070,2.054,screenZ],[paneRight-.042,2.054,screenZ]],.013);
    if(pod.id==="v") {
      box(basalt,-1.61,1.27,-3.66,.16,2.53,.17);
      box(basalt,1.40,1.27,-3.66,.16,2.53,.17);
    }
  }

  function joinery(pod) {
    const {bathroom:{vanity},counter,storage}=podFitout(pod);
    const loft=pod.id==="v";
    const veneer=loft || pod.id==="s" ? walnut : pod.id==="p" || pod.id==="studio" ? washedOak : teak;
    cabinet(vanity,veneer,true);
    cabinet(counter,veneer);
    cabinet(storage,veneer);
    if(counter.kitchen) {
      const x=counter.x-counter.width*.28,z=counter.z;
      rounded(black,x,counter.height+.009,z,.46,.018,.38,.039,.004);
      for(const dx of [-.113,.113]) cylinder(black,x+dx,counter.height+.022,z,.157,.009);
    }
    if (pod.id === "s") {
      const points=[];
      for(let i=0;i<12;i++){
        const x=.93+i*.156,z=-.65-.018*Math.sin(i/11*Math.PI);
        rounded(teak,x,.965,z,.049,1.93,.065,.020);
        points.push([x,1.948,z]);
      }
      rail(bronze,points,.016);
    }
    if (loft) {
      box(bamboo,.02,loftLevel-.10,-2.87,3.2,.20,2.95);
      box(bamboo,.47,loftLevel-.10,-1.1675,2.21,.20,.465);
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
        rail(black,[[x,...stairStringer.lower],[x,...stairStringer.upper]],stairStringer.radius);
      }
      rail(black,[[stairLeft+.029,1.03,lower],[stairLeft+.029,loftLevel+.85,upper]],.026);
    }
  }

  function fixtures(pod) {
    const {bathroom,counter}=podFitout(pod);
    const {left,back,front,vanity,shower,toilet,double}=bathroom;
    const {x:tx,z:tz}=toilet;
    ceramic(porcelain,tx,0,tz,wcBowl);
    ceramic(seat,tx,0,tz,wcSeat,true);
    rounded(porcelain,left+.077,.355,tz,.165,.224,.327,.033);
    cylinder(bowlWater,tx+.029,.335,tz,.201,.002,.119);
    box(bronze,left+.057,.999,tz,.009,.122,.186);
    for(const z of [tz-.043,tz+.035]) box(black,left+.064,.999,z,.006,.052,.059);
    const bidetX=left+.11;
    rail(bronze,[[left+.051,.35,tz+.24],[bidetX,.28,tz+.246],
      [bidetX,.228,tz+.28],[bidetX,.238,tz+.32],[bidetX,.305,tz+.35],
      [bidetX,.46,tz+.37],[bidetX,.61,tz+.37]],.006);
    rail(bronze,[[bidetX,.61,tz+.37],[bidetX,.71,tz+.36]],.014);

    rounded(showerStone,shower.x,.042,shower.z,shower.width,.035,shower.depth,.046,.006);
    const drainZ=shower.z-.235;
    rounded(black,shower.x,.061,drainZ,shower.width-.15,.004,.045,.012,.001);
    for(let dx=-.29;dx<=.29;dx+=.039) {
      box(bronze,shower.x+dx,.065,drainZ,.010,.004,.033);
    }
    const sx=shower.x-.105,sz=back+.058;
    rail(bronze,[[sx,1.035,sz],[sx,1.99,sz],[sx,2.014,sz+.030],[sx,2.014,sz+.382]],.013);
    cylinder(bronze,sx,1.997,sz+.382,.238,.025);
    cylinder(black,sx,1.982,sz+.382,.215,.008);
    rounded(bronze,sx,1.037,sz,.186,.065,.083,.024);
    box(bronze,sx+.274,1.255,sz,.068,.371,.061);
    rail(bronze,[[sx+.063,.986,sz],[sx+.075,.69,sz+.019],[sx+.095,.552,sz+.038],
      [sx+.146,.513,sz+.046],[sx+.201,.545,sz+.052],[sx+.24,.679,sz+.042],
      [sx+.273,.900,sz+.030],[sx+.273,1.199,sz+.030]],.007);
    rail(bronze,[[sx+.273,1.199,sz+.030],[sx+.273,1.363,sz+.051]],.020);
    cylinder(black,sx+.273,1.363,sz+.053,.040,.009);

    const by=vanity.y+vanity.height,bz=vanity.z-.012;
    for(const offset of double?[-.30,.30]:[0]) {
      const bx=vanity.x+offset;
      vessel(porcelain,bx,by,bz,.411,.283,[[0,.74],[.021,.86],[.074,1],[.083,.97],
        [.083,.89],[.069,.86],[.030,.67],[.024,0]]);
      cylinder(bronze,bx,by+.027,bz,.039,.010);
      rail(bronze,[[bx,by,bz+.163],[bx,by+.144,bz+.163],[bx,by+.166,bz+.145],
        [bx,by+.166,bz+.088]],.013);
    }
    const mirrorWidth=vanity.width-.047;
    const mirrorX=vanity.x,mirrorZ=front-.061;
    rounded(bronze,mirrorX,1.44,mirrorZ,mirrorWidth+.027,.676,.026,.009,.003);
    box(mirror,mirrorX,1.44,mirrorZ-.015,mirrorWidth,.646,.010);
    rail(light,[[mirrorX-mirrorWidth/2,1.814,mirrorZ-.038],
      [mirrorX+mirrorWidth/2,1.814,mirrorZ-.038]],.013);
    const towelX=bathroom.right-.145;
    rail(bronze,[[towelX-.108,1.215,front-.063],[towelX-.092,1.215,front-.112],
      [towelX+.092,1.215,front-.112],[towelX+.108,1.215,front-.063]],.009);
    rounded(towel,towelX,1.115,front-.113,.175,.239,.032,.012,.006);
    for(const height of [1.021,1.033]) box(towel,towelX,height,front-.134,.158,.003,.008);
    if(counter.kitchen) {
      const x=counter.x+counter.width*.27,z=counter.z,y=counter.height;
      vessel(steel,x,y,z,.43,.34,[[0,.66],[.024,.88],[.055,1],[.063,.97],[.063,.89],
        [.042,.83],[.009,.65],[.006,0]]);
      cylinder(black,x,y+.010,z,.042,.008);
      rail(steel,[[x,y,z-.21],[x,y+.18,z-.21],[x,y+.25,z-.15],[x,y+.21,z-.07]],.013);
      rail(steel,[[x+.11,y+.01,z-.20],[x+.17,y+.088,z-.20]],.008);
    }
    for(const z of [shower.z,bathroom.front-.52]) {
      cylinder(bronze,(bathroom.left+bathroom.right)/2,2.174,z,.124,.025);
      cylinder(light,(bathroom.left+bathroom.right)/2,2.158,z,.091,.009);
    }
    const d=pod.depth/2;
    for(const x of [-1,1]) rail(light,[[x*.91,pod.height*.63,-d+.61],[x*.91,pod.height*.63,d-.83]],.015);
  }

  function loungeSofa({x,z,width:w,depth:d,height:h,facing}, fabric) {
    const r=Math.min(w*.35,.29);
    rounded(walnut,x,.077,z,w*.69,.13,d*.89,r*.71);
    rounded(fabric,x,.232,z,w*.99,.205,d*.997,r);
    const seatX=x+facing*w*.082;
    for(const t of [-.245,.245]) {
      rounded(fabric,seatX,.375,z+t*d,w*.75,.128,d*.466,w*.27,.042);
    }

    // The padded back follows a shallow crescent and tapers into the two arms.
    const section=Array.from({length:20},(_,i)=>{
      const t=i/19,u=2*t-1;
      const taper=i===0||i===19?0:Math.sin(Math.PI*t)**.37;
      return [z+u*d*.476,w*.235*taper,h*.481*taper,
        x-facing*w*(.371-.267*Math.abs(u)**2.18)];
    });
    const shape=ceramicSurface(section,lowDetail?16:22);
    const points=shape.vertices.map(([px,pz,v])=>{
      const edge=Math.abs((pz-z)/(d*.476));
      return [px,h*(.746-.207*edge*edge)-v,pz];
    });
    meshData(fabric,points,shape.indices,shape.uvs);

    // A low lumbar cushion leans back into the upholstery with rounded seams.
    const pillowX=x-facing*w*.20,pillowZ=z+d*.205;
    ceramic(loungeLinen,pillowX,0,pillowZ,[
      [.426,0,0],[.435,.108,.234],[.456,.162,.341,-facing*.007],
      [.503,.171,.370,-facing*.013],[.553,.143,.331,-facing*.031],
      [.579,.093,.245,-facing*.047],[.586,0,0,-facing*.055],
    ]);
  }

  function loungeTable({x,z,width:w,depth:d,height:h}, dining=false) {
    ceramic(walnut,x,0,z,[
      [.014,0,0],[.014,w*.55,d*.51],[.05,w*.54,d*.50],[h*.30,w*.39,d*.36],
      [h*.65,w*.42,d*.39],[h-.025,w*.46,d*.44],[h-.025,0,0],
    ]);
    rounded(stone,x,h-.023,z,w,.046,d,Math.min(w,d)*.37,.012);
    if(!dining){
      ceramic(porcelain,x+.076,h,z-.035,[
        [0,0,0],[0,.081,.081],[.016,.117,.116],[.038,.137,.136],[.046,.132,.132],
        [.046,.113,.113],[.027,.090,.090],[.018,0,0],
      ]);
    }
  }

  function living(pod) {
    const {furniture,lounge}=podFitout(pod);
    for(const {id,x,y,z,angle,scale} of furniture) {
      prop(pod,id,position(x,y+.012,z),angle,scale,assemblyPart);
    }
    const {rug,sofa,tables,bench}=lounge;
    cylinder(pod.id==="v"?rugOlive:rugStone,rug.x,.022,rug.z,rug.width,.015,rug.depth);
    if(sofa) loungeSofa(sofa,pod.id==="s"?loungeClay:pod.id==="v"?loungeOlive:loungeLinen);
    for(const table of tables) loungeTable(table);
    if(bench) {
      const {x,z,width:w,depth:d,height:h}=bench;
      rounded(walnut,x,.164,z,w*.79,.29,d*.88,.135);
      rounded(loungeLinen,x,h-.071,z,w,.142,d,.209,.029);
    }
    if(pod.id==="studio") loungeTable(studioTable,true);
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

  function finishedFloor(pod) {
    box(floor,0,-.003,-.22,pod.width-.68,.03,pod.depth-.45);
  }

  function veranda(pod) {
    const d=pod.depth/2, w=pod.width/2, edge=verandaEnd(pod);
    box(paving,0,-.135,(edge-d)/2,2*w,.27,edge+d);
    // Keep the finished timber above the concrete so their coplanar faces cannot flicker.
    finishedFloor(pod);
    for(const x of [-w+.73,w-.73]) {
      for(const z of [-d+.84,d-.12]) cylinder(basalt,x,-1.43,z,.56,2.68);
    }
    for (const x of [-w+.23,w-.23]) {
      for (const z of [d+.36,edge-.30]) box(black,x,.36,z,.039,.72,.039);
      box(glass,x,.38,(d+.36+edge-.30)/2,.025,.53,edge-d-.66);
      rail(black,[[x,.75,d+.34],[x,.75,edge-.28]],.029);
    }
    // Leave a narrow construction joint at both ends of the approach.
    const walkLength=promenade[0][2]-1-pod.origin[2]-edge;
    box(paving,0,-.135,edge+walkLength/2,1.82,.27,walkLength-.024);
    for(let t=1;t<walkLength;t+=2.3) {
      box(basalt,.45,-1.29,edge+t,.23,2.3,.40);
      box(basalt,-.45,-1.29,edge+t,.23,2.3,.40);
    }
    for(const {id,x,y,z,angle,scale} of podFitout(pod).veranda) {
      prop(pod,id,position(x,y+.012,z),angle,scale);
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
      const translucent=mat.needAlphaBlending();
      // Keep each pane's depth centre so the renderer can sort overlapping glass.
      const batch=translucent || meshes.length===1?meshes:[Mesh.MergeMeshes(meshes,true,true)];
      for(const mesh of batch) {
        mesh.parent=parent;
        mesh.receiveShadows=Boolean(shadows);
        if(mat!==signEdge && !mat.disableLighting && !translucent) shadows?.addShadowCaster(mesh);
        if(!parent) mesh.freezeWorldMatrix();
        result.push(mesh);
      }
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
    fill.intensity=lowDetail ? 3.3 : 4.65;
    fill.range=10;
    const interior=scene.meshes.slice(firstInteriorMesh);
    fill.includedOnlyMeshes=interior;
    const bath=podFitout(pod).bathroom;
    const washroom=new PointLight(pod.title+" bathroom ceiling light",
      position((bath.left+bath.right)/2,2.06,(bath.back+bath.front)/2),scene);
    washroom.diffuse.set(1,.92,.79);
    washroom.intensity=2.55;
    washroom.range=3.1;
    washroom.includedOnlyMeshes=interior.filter(mesh=>
      [bathTile,bathFloor,showerStone,bathCeiling,porcelain,seat,grout,showerGlass,mirror].includes(mesh.material));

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
    box,cylinder,rounded,belt,ringOutline:outline,glazing,partitions,joinery,fixtures,living,finishedFloor,batch,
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
