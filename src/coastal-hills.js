import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { architecturalModel } from "./architecture-kit.js";
import { plantCoastalHills } from "./coastal-planting.js";
import { applyMaps, assetRoot, makePbr, setArchitecturalGlass } from "./render-materials.js";
import { hills, hillPromenade, hillGardenLoop, hillSpur, hillAccessDecks, hillLookouts,
  hillWalkSurfaces, islandCliffEdge, villaDecks } from "./harbor-sites.js";
import { lagoonEntry, ribbonEdges, ribbonEntry, ribbonEntryPosts, ribbonEntryPots, ribbonOverlooks,
  ribbonPlaques, ribbonSeats, ribbonWalk, ribbonWalkSteps } from "./ribbon-walk.js";

const stripIndices = points => points.slice(1).flatMap((_, i) => {
  const a = i * 2;
  return [a, a + 2, a + 1, a + 1, a + 2, a + 3];
});
const raise = ([x,y,z],dy) => [x,y+dy,z];
const quad = [0, 2, 1, 0, 3, 2];

function makeCliff(model, rock) {
  const rows = 11;
  const positions = [], colours = [], uvs = [], indices = [];
  for (const [column, [x,y]] of islandCliffEdge.entries()) {
    const exposure = Math.min(1, Math.max(0, (-x - 8) / 96));
    const profile = Math.min(5.8, 2.4 + y * .135) + exposure * (3 + 1.4 * Math.cos(x * .14));
    const fracture = Math.sin(x * .34) + .37 * Math.cos(x * .88) + .66 * Math.sin(x * .15);
    for (let row = 0; row < rows; row++) {
      const t = row / (rows - 1);
      const relief = Math.sin(Math.PI * t) * fracture;
      const top = y + .026;
      const height = top * (1 - t) - 1.15 * t + relief * (.70 + exposure * 1.6);
      const shelf = Math.sin(t * Math.PI * 5.1 + x * .036) * Math.sin(Math.PI * t);
      const z = -276.035 + t * profile + relief * (1.0 + exposure) + shelf * (.65 + exposure * .45);
      positions.push([x, height, z]);
      uvs.push(x * .154 + z * .062, height * .183 + x * .035 + z * .097);
      const bed = Math.sin(height * .85 + x * .17) * .075 + shelf * .09;
      const warmth = .86 + bed + .09 * Math.cos(x * .29 + t * 7.3) - .24 * t ** 9;
      const vegetation = t < .42 ? (.42 - t) * (.34 + Math.sin(x * .20) * .29) : 0;
      colours.push(warmth - vegetation * .64, warmth - vegetation * .22, warmth - vegetation, 1);
      if (column && row) {
        const a = (column - 1) * rows + row - 1, b = a + rows;
        indices.push(a, b, b + 1, a, b + 1, a + 1);
      }
    }
  }
  const face = model.face(rock, positions, indices);
  face.setVerticesData("uv", uvs);
  face.setVerticesData("color", colours);
}

function retainingWall(model, mat, a, b, terrain, fall, inlay) {
  const length = Math.hypot(b[0]-a[0], b[2]-a[2]);
  const count = Math.ceil(length / 1.5);
  const points = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count, [x,y,z] = a.map((v,k) => v + (b[k] - v) * t);
    const bottom = Math.min(y - .18, (terrain(x,z) ?? y - fall) - .38);
    points.push([[x,y-.08,z], [x,bottom,z]]);
  }
  const flat = points.flat();
  const surface = model.face(mat, flat, stripIndices(points));
  surface.setVerticesData("uv", flat.flatMap(([x,y,z], i) => [i / 2 / count * length * .72, y * .72]));
  if (!inlay) return;
  for (let i = 1; i < points.length; i++) {
    const [left, right] = [points[i - 1], points[i]];
    const depth = Math.min(left[0][1] - left[1][1], right[0][1] - right[1][1], 2.4);
    for (let level = .43; level < depth; level += .64) {
      const trim = ([x,y,z]) => [x + (a[2] - b[2]) / length * .007, y - level, z + (b[0] - a[0]) / length * .007];
      model.beam(inlay, trim(left[0]), trim(right[0]), .023, .022);
    }
  }
}

const profiles = {
  headland: { shell:"ivory", span:14.8, edge:9.7, flare:1.20, rise:2.12, curve:t=>Math.sin(Math.PI*t)**1.32, detail:"fins" },
  crest: { shell:"ivory", span:13.9, edge:8.7, flare:1.42, rise:1.48, curve:t=>t**1.7, detail:"screen" },
  contour: { shell:"zinc", span:13.3, edge:8.1, flare:1.85, rise:1.16, curve:t=>.5+.5*Math.cos(2*Math.PI*t+.8), detail:"screen" },
  tideview: { shell:"ivory", span:13.3, edge:8.4, flare:1.28, rise:.53, curve:t=>t, detail:"pool" },
  cove: { shell:"ivory", span:14.2, edge:8.4, flare:1.20, rise:1.05, curve:t=>Math.sin(Math.PI*t*.68), detail:"fins" },
  lagoon: { shell:"zinc", span:13.4, edge:9.85, flare:.30, rise:.48, curve:t=>1-t, detail:"pool" },
  garden: { shell:"ivory", span:13.45, edge:7.9, flare:1.55, rise:.34, curve:t=>t, detail:"garden" },
  grove: { shell:"zinc", span:13.9, edge:8.3, flare:1.06, rise:1.18, curve:t=>Math.sin(Math.PI*t*.83), detail:"screen" },
};

function upholstery(model, material, point, width, height, depth, shape = .63) {
  const [x,y,z] = point, rings = [];
  for (const [elevation, band] of [[-.50,.79],[-.29,1],[.29,1],[.50,.83]]) {
    rings.push(Array.from({length:16}, (_,i) => {
      const angle = i * Math.PI / 8, a = Math.cos(angle), b = Math.sin(angle);
      return [x + Math.sign(a)*Math.abs(a)**shape * width * band / 2, y+height*elevation,
        z + Math.sign(b)*Math.abs(b)**shape * depth * band / 2];
    }));
  }
  const indices = [];
  for (let i = 0; i < 16; i++) {
    const next = (i+1)%16;
    for (let level = 0; level < 3; level++) {
      const p = level*16+i, q = level*16+next;
      indices.push(p,q,p+16,q,q+16,p+16);
    }
    if (i > 0 && i < 15) indices.push(48,48+next,48+i,0,i,next);
  }
  model.face(material, rings.flat(), indices);
}

export function buildCoastalHills(world, terrain, nursery, gardenCut) {
  const {scene,shadows,lowDetail} = world;
  const m = architecturalModel(scene,shadows,"Coastal Ribbon hillside residences");
  const p = (label,colour,rough,metal) => makePbr(scene, "Ribbon " + label,colour,rough,metal);
  const texture = (mat, path, normal, repeat = 1) => applyMaps(mat,path,{ maps:"dn", normal, repeat });
  const stone = texture(p("pale limestone paving",[.89,.84,.73],.84),"campus-mineral",.37,1.95);
  const wall = texture(p("split-face limestone terraces",[.89,.82,.69],.91),"campus-mineral",.40);
  const coast = applyMaps(p("weathered cliff bedding",[.86,.79,.66],.95),"concrete",{maps:"d"});
  applyMaps(coast,"rock",{maps:"n",normal:.47});
  const ivory = applyMaps(p("matte ivory ribbon render",[.93,.88,.80],.77),"campus-mineral",
    {maps:"n",normal:.17,repeat:1.6});
  const zinc = p("weathered warm zinc",[.25,.31,.29],.55,.48);
  const bronze = p("satin bronze and frame",[.21,.15,.095],.50,.57);
  const wood = texture(p("brushed teak joinery",[.74,.59,.43],.68),"oak",.27,1.36);
  const eaves = texture(p("thermally treated oak soffit",[.57,.44,.33],.75),"oak",.29);
  const recess = p("shadow joints",[.10,.074,.050],.90);
  const linen = p("oat linen cushions",[.78,.71,.59],.93);
  const olive = p("sage linen upholstery",[.32,.39,.29],.95);
  const clay = p("terracotta textiles",[.50,.25,.15],.90);
  const soil = texture(p("dune and roof garden",[.56,.63,.41],.92),"meadow",.44);
  const glass = p("low iron facade glass",[.56,.70,.67],.16);
  setArchitecturalGlass(glass,[.61,.75,.73],.23);
  glass.useAlphaFresnel=false;
  glass.useLinearAlphaFresnel=false;
  glass.environmentIntensity=.91;
  const pool = p("infinity basin water",[.027,.23,.24],.19);
  pool.indexOfRefraction=1.333;
  pool.bumpTexture=new Texture(assetRoot+"water-normal.png",scene);
  pool.bumpTexture.level=.19;
  const tile=texture(p("pool porcelain",[.38,.51,.45],.73),"campus-mineral",.25);
  const lamps=p("sheltered warm light",[.93,.76,.47],.35);
  lamps.emissiveColor.set(.82,.55,.26);
  lamps.emissiveIntensity=.75;
  for (const material of [stone,wall,coast,ivory,zinc,eaves,linen,olive,clay,soil]) {
    material.backFaceCulling=false;
    material.twoSidedLighting=true;
  }
  const raisedBeds=[];
  makeCliff(m,coast);
  if(gardenCut.length){
    const points=gardenCut.flat();
    const face=m.face(wall,points,gardenCut.flatMap((_,i)=>quad.map(index=>4*i+index)));
    face.setVerticesData("uv",points.flatMap(([x,y,z])=>[(x+z)*.67,y*.82]));
  }
  const panel=(mat,points)=>m.face(mat,points,quad);
  const plane=(mat,y,x0,x1,z0,z1)=>panel(mat,[[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]]);
  const rail=(a,b)=>{
    m.beam(bronze,raise(a,1.04),raise(b,1.04),.046);
    const count=Math.ceil(Math.hypot(a[0]-b[0],a[2]-b[2])/1.72);
    for(let n=0;n<=count;n++){
      const post=a.map((value,k)=>value+(b[k]-value)*n/count);
      m.beam(bronze,post,raise(post,1.04),.042);
    }
    m.beam(bronze,raise(a,.53),raise(b,.53),.021);
    m.beam(bronze,raise(a,.25),raise(b,.25),.020);
  };
  function paving(q,steps,finish){
    if(steps.length===1)panel(finish,q.map(pt=>raise(pt,.019)));
    else {
      let [near,far]=[q[0],q[3]];
      for (const step of steps) {
        panel(stone,step.map(pt=>raise(pt,.019)));
        panel(wall,[near,far,step[3],step[0]].map(pt=>raise(pt,.019)));
        [near,far]=[step[1],step[2]];
      }
      panel(wall,[near,far,q[2],q[1]].map(pt=>raise(pt,.019)));
    }
  }

  for(const q of ribbonWalk)paving(q,ribbonWalkSteps(q),stone);
  for(const {deck:q} of ribbonOverlooks)panel(stone,q.map(pt=>raise(pt,.019)));
  for(const [a,b] of ribbonEdges){
    retainingWall(m,wall,a,b,terrain,1.9);
    rail(a,b);
  }
  const entry=([a,h,b])=>[ribbonEntry.x+a,ribbonEntry.y+h,ribbonEntry.z+b];
  for(const [a,b] of ribbonEntryPosts)
    m.beam(bronze,entry([a,-.07,b]),entry([a,2.99,b]),.14);
  for(const b of [-2.13,2.13])m.beam(eaves,entry([-2.03,2.89,b]),entry([2.03,3.20,b]),.22,.25);
  for(let i=0;i<14;i++){
    const a=-2.01+i*.308,h=2.89+.31*i/13;
    m.beam(wood,entry([a,h,-2.43]),entry([a,h,2.43]),.095,.15);
  }
  m.box(eaves,...entry([1.62,2.68,0]),.13,.47,3.24);
  m.sign("COASTAL RIBBON ESTATE","Ribbon Promenade",["To the hillside villas and bay lookout"],
    ...entry([1.696,2.68,0]),3.17,.42,Math.PI/2);
  for(const [a,b] of ribbonEntryPots){
    m.cylinder(stone,...entry([a,.255,b]),.37,.37,.52);
    m.cylinder(soil,...entry([a,.505,b]),.32,.32,.03);
    raisedBeds.push(entry([a,.54,b]).concat(.85));
  }
  for(const {x,y,z,angle} of ribbonSeats){
    for(const d of [-.77,.77])m.box(stone,x,y+.215,z+d,.54,.43,.25);
    m.box(wood,x,y+.495,z,.54,.12,2.16);
    m.box(wood,x+Math.sign(angle)*.22,y+.74,z,.071,.29,2.15);
  }
  // Low slots in the limestone edges light the stair runs and announce the
  // two stops without placing signs over the view across the water.
  for(const [x,y,z,heading,detail] of ribbonPlaques){
    m.box(wall,x,y+.78,z,1.39,1.56,.23);
    m.sign("COASTAL RIBBON ESTATE",heading,[detail],x,y+1.13,z+.122,1.32,.64);
    m.box(lamps,x,y+.57,z+.117,.31,.043,.013);
  }
  for(const i of [1,3,4,7,9,13,15,17]){
    const q=ribbonWalk[i];
    const [a,b]=i%2?[q[0],q[1]]:[q[3],q[2]];
    const c=i%2?q[3]:q[0];
    const dx=a[0]-c[0],dz=a[2]-c[2],length=Math.hypot(dx,dz);
    for(const t of [.23,.46,.74]){
      const x=a[0]+(b[0]-a[0])*t+dx/length*.89;
      const z=a[2]+(b[2]-a[2])*t+dz/length*.89;
      const y=terrain(x,z);
      if(y!==null)raisedBeds.push([x,y-.02,z,.68+Math.sin(i+t)*.18]);
    }
  }

  // Use the same decks for treads, terraces and the visitor floor.
  for(const q of hillAccessDecks)panel(wood,q.map(v=>raise(v,.019)));
  for(const [route,path] of [hillPromenade,hillGardenLoop,hillSpur].entries()) {
    for(const [i,q] of path.entries()){
      paving(q,hillWalkSurfaces(q),route===1?wood:stone);
      retainingWall(m,wall,q[3],q[2],terrain,5,route===0?recess:null);
      const slope=route===0 && q[0][1]-(terrain(q[0][0],q[0][2])??q[0][1])>1.8;
      if(slope && i%2===0){
        const [a,b]=[q[3],q[2]], dx=a[0]-q[0][0], dz=a[2]-q[0][2];
        for(const t of [.32,.68]){
          const x=a[0]+(b[0]-a[0])*t+dx*.60, z=a[2]+(b[2]-a[2])*t+dz*.60;
          const y=terrain(x,z);
          if(y!==null)raisedBeds.push([x,y+.09,z,.60]);
        }
      }
      retainingWall(m,wall,q[1],q[0],terrain,4.2);
      if (route===0 && i>=2 && i<path.length-1) rail(q[2],q[3]);
    }
  }

  for(const {x,y,z,deck:q,title} of hillLookouts){
    panel(stone,q.map(pt=>raise(pt,.03)));
    for (let i=0;i<4;i++) retainingWall(m,wall,q[i],q[(i+1)%4],terrain,2.5);
    if(x<0)rail(q[1],q[2]);
    else{
      rail(q[1],[q[1][0],y,lagoonEntry[0]]);
      rail([q[2][0],y,lagoonEntry[1]],q[2]);
    }
    rail(q[2],q[3]);
    if(x<0){
      rail(q[0],[x-1.54,y,q[0][2]]);
      rail([x+1.76,y,q[0][2]],q[1]);
    } else rail(q[0],q[1]);
    const mast=x+4.83;
    m.box(wall,mast,y+1.55,z+.7,.28,3.10,4.80);
    m.box(eaves,mast-1.83,y+3.12,z+.7,4.0,.19,5.0);
    for(const i of [-1,1])m.box(bronze,mast-3.6,y+1.55,z+.7+i*2.2,.105,3.1,.105);
    m.box(wood,mast-.50,y+.49,z+.62,.85,.14,3.7);
    m.box(stone,mast-.50,y+.21,z+.62,.69,.42,3.49);
    m.sign("COASTAL RIBBON ESTATE",title,[],mast-.163,y+1.97,z+.7,3.23,.49,-Math.PI/2);
  }

  for (const [index,{x,y,z,title,style}] of hills.entries()) {
    const q=villaDecks[index];
    const profile=profiles[style], roof=profile.shell==="ivory"?ivory:zinc;
    const b=(mat,a,h,d,w,height,depth)=>m.box(mat,x+a,y+h,z+d,w,height,depth);
    const local=([a,h,d])=>[x+a,y+h,z+d];
    const line=(mat,a,b,w,d)=>m.beam(mat,local(a),local(b),w,d);
    const sheet=(mat,points)=>panel(mat,points.map(local));
    const base=[[-6.6,0,-6.5],[10.2,0,-6.5],[10.2,0,6.5],[-6.6,0,6.5]].map(local);
    panel(stone,base.map(pt=>raise(pt,.009)));
    for (let i=0;i<4;i++) retainingWall(m,wall,base[i],base[(i+1)%4],terrain,4.5,recess);
    b(stone,1.8,-.17,0,16.79,.335,12.96);
    for(const [start,end] of [[q[1],q[2]],[[x+6.06,y,z-6.5],q[1]],[[x+6.06,y,z+6.5],q[2]]])
      rail(start,end);

    // The service wall anchors the villa into the hill. The bay and approach
    // sides share a recessed window corner with an open central entrance.
    b(wall,-6.23,1.55,-.015,.26,3.10,11.53);
    b(ivory,-.1,1.55,-5.71,12.16,3.10,.24);
    b(wood,-3.73,1.55,5.69,5.20,3.10,.203);
    b(wall,4.85,1.55,5.72,2.31,3.10,.24);
    b(eaves,0,2.91,5.70,2.26,.36,.23);
    b(recess,1.94,.43,5.725,1.54,.83,.135);
    for(const h of [.05, .91, 3.03]) b(bronze,2.44,h,5.71,2.57,.063,.11);
    for(const at of [1.13,2.38,3.73]) b(bronze,at,1.97,5.71,.070,2.14,.11);
    sheet(glass,[[1.17,.94,5.704],[3.70,.94,5.704],[3.70,3,5.704],[1.17,3,5.704]]);
    for(const at of [-5.58,-3.68,-1.82,0,1.92,3.77,5.59]) b(bronze,6.018,1.55,at,.105,3.10,.071);
    for(const h of [.065,3.059]) b(bronze,6.018,h,.009,.133,.077,11.26);
    sheet(glass,[[6.012,.08,-5.57],[6.012,.08,5.57],[6.012,3.055,5.57],[6.012,3.055,-5.57]]);

    const roofX=t=>profile.edge+profile.flare*Math.sin(Math.PI*t);
    const roofY=(t,f)=>3.30+(.24+profile.rise*profile.curve(t))*(.43+f*.57);
    const roofZ=t=>(t-.5)*profile.span;
    const steps=lowDetail?22:32;
    const ribbon=Array.from({length:steps+1},(_,i)=>{
      const t=i/steps;
      return [local([-7.02,roofY(t,0),roofZ(t)]),local([roofX(t),roofY(t,1),roofZ(t)])];
    });
    const thickness=profile.shell==="ivory"?.31:.21;
    const heightAt=(a,d)=>{
      const t=.5+d/profile.span;
      return roofY(t,(a+7.02)/(roofX(t)+7.02))-thickness;
    };
    const cover=(mat,pairs,reversed=false)=>{
      const ids=stripIndices(pairs);
      if(reversed) for(let i=0;i<ids.length;i+=3)[ids[i+1],ids[i+2]]=[ids[i+2],ids[i+1]];
      m.face(mat,pairs.flat(),ids);
    };
    cover(roof,ribbon);
    cover(eaves,ribbon.map(pair=>pair.map(pt=>raise(pt,-thickness))),true);
    for(const side of [0,1]) cover(roof,ribbon.map(pair=>[pair[side],raise(pair[side],-thickness)]),side===1);
    for(const end of [ribbon[0],ribbon.at(-1)])panel(roof,[...end,raise(end[1],-thickness),raise(end[0],-thickness)]);
    for(const a of [-6.23,6.01]){
      const pairs=Array.from({length:19},(_,i)=>{
        const d=-5.68+i*11.36/18;
        return [local([a,3.075,d]),local([a,heightAt(a,d)+.03,d])];
      });
      cover(a<0?ivory:glass,pairs,a>0);
    }
    for(const d of [-5.71,5.71])sheet(ivory,[[-6.22,3.075,d],[6.01,3.075,d],
      [6.01,heightAt(6.01,d)+.02,d],[-6.22,heightAt(-6.22,d)+.02,d]]);
    for(let i=2;i<ribbon.length-1;i+=lowDetail?3:2){
      const [a,b]=ribbon[i];
      if(roof===zinc)m.beam(bronze,raise(a,.019),raise(b,.019),.029,.032);
      else m.beam(eaves,raise(a,-thickness-.025),raise(b,-thickness-.025),.045,.061);
    }
    for(const d of [-5.48,5.48]) {
      line(bronze,[6.41,0,d],[6.41,heightAt(6.41,d),d],.13);
      if(profile.detail==="fins")line(ivory,[9.55,-.10,d],[7.35,heightAt(7.35,d),d],.41,.38);
    }
    if(profile.detail==="screen"){
      for(let n=0;n<9;n++){
        const a=-5.97+n*.515;
        b(wood,a,1.60,5.95,.082,3.20,.32);
      }
    }
    if(profile.detail==="garden"){
      for(const d of [-3.33,3.12]){
        const h=heightAt(-2.5,d)+.45;
        b(ivory,-2.55,h,d,6.85,.37,4.24);
        b(soil,-2.55,h+.197,d,6.57,.09,3.96);
        for(const a of [-4.55,-3.48,-.85])raisedBeds.push([x+a,y+h+.23,z+d,.64]);
      }
    }
    if(profile.detail==="pool"){
      b(tile,12.21,-.40,-.25,4.19,.65,8.61);
      plane(pool,y-.067,x+10.25,x+14.19,z-4.40,z+3.90);
      b(stone,14.27,-.09,-.25,.19,.17,8.53);
      for(const d of [-4.47,3.98])b(stone,12.24,-.08,d,4.17,.16,.18);
      const edge=[[10.17,-.36,-4.55],[14.35,-.36,-4.55],[14.35,-.36,4.07],[10.17,-.36,4.07]].map(local);
      for(let i=0;i<4;i++)retainingWall(m,wall,edge[i],edge[(i+1)%4],terrain,5.2);
    } else {
      // A retaining planter splits the exposed downhill wall into two levels.
      const terraceY=y-1.50;
      if((terrain(x+11.5,z)??y)<terraceY-.46){
        const ledge=[[x+10.16,terraceY,z-5.87],[x+11.46,terraceY,z-5.87],
          [x+11.46,terraceY,z+5.87],[x+10.16,terraceY,z+5.87]];
        panel(soil,ledge);
        for(let i=0;i<3;i++)retainingWall(m,wall,ledge[i],ledge[i+1],terrain,3.40,recess);
        for(const d of [-5.1,-3.75,-1.95,.20,1.90,3.2,5.03])
          raisedBeds.push([x+10.84,terraceY+.06,z+d,.63+Math.sin(d*2.1)*.14]);
      }
    }

    // Furniture stays clear of the central route from the entry to the glazing.
    const soft=index%3===0?clay:olive;
    // A banquette and sideboard keep the dining furniture away from the door.
    b(eaves,-5.73,.24,1.18,.62,.48,3.60);
    upholstery(m,linen,local([-5.72,.51,1.18]),.66,.14,3.58);
    upholstery(m,soft,local([-5.96,.76,1.18]),.23,.49,3.59);
    m.cylinder(wood,x-4.50,y+.753,z+1.14,.58,1.19,.064);
    m.cylinder(bronze,x-4.50,y+.40,z+1.14,.25,.34,.68);
    b(wood,-5.71,.52,-2.24,.64,.97,2.32);
    b(stone,-5.69,1.02,-2.24,.71,.079,2.39);
    for(const d of [-2.88,-2.12,-1.53])
      m.cylinder(linen,x-5.73,y+1.11,z+d,.095,.095,.15);
    b(wood,1.46,1.84,-5.538,2.66,1.24,.105);
    b(linen,1.46,1.84,-5.477,2.51,1.085,.017);
    b(soft,.89,1.81,-5.46,.79,.73,.015);
    b(lamps,1.46,2.59,-5.40,1.42,.022,.040);
    b(stone,7.67,.23,4.90,2.72,.44,.86);
    b(soil,7.67,.44,4.90,2.51,.078,.69);
    for(const a of [6.80,7.70,8.52])raisedBeds.push([x+a,y+.49,z+4.90,.49]);
    m.sign("COASTAL RIBBON ESTATE",title,[],x-3.8,y+1.94,z+5.804,2.21,.41);
  }
  m.finish();
  plantCoastalHills(world,terrain,nursery,raisedBeds);
}
