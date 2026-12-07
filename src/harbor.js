import { architecturalModel } from "./architecture-kit.js";
import { applyMaps, makePbr, setArchitecturalGlass } from "./render-materials.js";
import { cityPiers, islandPiers, islandCliffEdge, hills, hillPromenade, hillGardenLoop, hillSpur, hillAccessDecks, hillLookouts, hillWalkSurfaces, villaDecks } from "./harbor-sites.js";

export function buildHarbor(world) {
  const {scene,shadows}=world;
  const p=(name,color,rough,metal)=>makePbr(scene,name,color,rough,metal);
  const mineral=applyMaps(p("Harbor honed limestone",[.84,.76,.61],.77),"campus-mineral",{maps:"dn",normal:.26});
  const deck=applyMaps(p("Oiled coastal teak",[.63,.41,.24],.72),"oak",{maps:"dn",normal:.30});
  const timber=applyMaps(p("Villa dark timber soffit",[.46,.27,.16],.59),"oak",{maps:"dn",normal:.26});
  const graphite=p("Coastal powder-coated graphite",[.045,.071,.065],.44,.40);
  const green=p("Harbor dark green enamel",[.027,.178,.151],.38,.40);
  const brass=p("Satin architectural bronze",[.54,.34,.15],.42,.62);
  const linen=p("Villa oyster linen",[.79,.70,.58],.86);
  const moss=p("Villa olive weave",[.26,.31,.16],.88);
  const plaster=p("Hillside pearl mineral render",[.91,.86,.76],.65);
  plaster.backFaceCulling=false;
  plaster.twoSidedLighting=true;
  const roof=p("Hillside patinated zinc",[.15,.22,.21],.53,.50);
  roof.backFaceCulling=false;
  roof.twoSidedLighting=true;
  const light=p("Harbor warm architectural lighting",[1,.83,.54],.29);
  light.emissiveColor.set(.94,.69,.35);
  const pool=p("Tideview reflective pool",[.038,.24,.235],.25);
  pool.metallic=0;
  const zincSeam=p("Villa roof seam",[.12,.17,.15],.58,.52);
  const glazing=p("Hillside reflective glazing",[.43,.57,.56],.16);
  setArchitecturalGlass(glazing,[.45,.60,.57],.29);

  const harbor=architecturalModel(scene,shadows,"Fjäll Harbor and Ribbon Pier");
  const shift=([x,y,z],dy)=>[x,y+dy,z];
  function surface(model,quad,material,offset=.009) {
    model.face(material,quad.map(q=>shift(q,offset)),[0,2,1,0,3,2]);
    for (const j of [0,2]) {
      const a=quad[j],b=quad[j+1];
      model.beam(graphite,shift(a,-.14),shift(b,-.14),.20,.25);
    }
  }
  function rails(model,a,b) {
    model.beam(graphite,shift(a,1.05),shift(b,1.05),.045);
    model.beam(brass,shift(a,.63),shift(b,.63),.018);
    const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/2.15));
    for(let i=0;i<=n;i++){
      const v=a.map((x,k)=>x+(b[k]-x)*i/n);
      model.beam(graphite,v,shift(v,1.05),.054);
    }
  }
  function supports(model,quad,ground) {
    for(const [x,y,z] of quad) {
      const h=y-ground;
      if(h>.25) model.cylinder(graphite,x,ground+h/2,z,.17,.17,h);
    }
  }
  for(const [quads,island] of [[cityPiers,false],[islandPiers,true]]) {
    const terminal=quads.length-1;
    for(const [i,q] of quads.entries()){
      surface(harbor,q,i===terminal?mineral:deck);
      supports(harbor,q,-2.1);
      if (i<terminal) {
        const sides=island?[[0,1],[3,2]]:[[0,3],[1,2]];
        for(const [a,b] of sides) rails(harbor,q[a],q[b]);
      }
    }
    const q=quads[terminal],floor=q[0][1];
    const berth=q[1][0];
    rails(harbor,q[0],q[1]);
    if(island) rails(harbor,q[2],q[3]);
    else rails(harbor,q[3],q[0]);
    for(const z of island?[-300,-294,-288]:[-193,-188,-183]) {
      harbor.cylinder(graphite,berth-.34,floor+.29,z,.17,.17,.64);
      harbor.cylinder(brass,berth-.34,floor+.614,z,.19,.19,.08);
      harbor.box(graphite,berth+.12,floor-1.47,z,.33,1.84,.54);
    }
    const x=island?145.8:q[0][0]+2,z=island?-288.2:-187.0;
    harbor.box(green,x,floor+3.17,z,island?6.25:3.7,.22,island?3.05:10.3);
    harbor.box(timber,x,floor+3.028,z,island?6.12:3.57,.09,island?2.92:10.13);
    for(const offset of [-1,1]) harbor.box(graphite,
      x+(island?offset*2.72:0),floor+1.50,z+(island?0:offset*4.55),.18,3.03,.18);
    harbor.box(light,x,floor+2.96,z,island?5.49:.034,.026,island?.035:9.15);
    harbor.box(mineral,x,floor+.26,z,island?3.9:1.38,.53,island?.82:4.51);
    harbor.box(green,x,floor+2.10,z+(island?-1.10:4.8),island?4.1:3.35,1.19,.14);
    harbor.sign("FJÄLL CITY FERRY",island?"Ribbon Pier":"Fjäll Harbor",
      [island?"Main city departures":"Coastal Ribbon Estate departures"],x,floor+2.10,
      z+(island?-1.19:4.89),island?3.93:3.19,1.03,island?Math.PI:0);
    harbor.sign("FJÄLL CITY FERRY",island?"Ribbon Pier":"Fjäll Harbor",
      [island?"Coastal Ribbon Estate":"Main city terminal"],x,floor+2.10,
      z+(island?-1.01:4.71),island?3.93:3.19,1.03,island?0:Math.PI);
  }
  const shoreline=applyMaps(p("Ribbon coast weathered limestone",[.46,.40,.30],.91),
    "campus-mineral",{maps:"dn",normal:.49});
  shoreline.backFaceCulling=false;
  shoreline.twoSidedLighting=true;
  const cliffPoint=([x,y],row)=>{
    const westernShelf=Math.max(0,Math.min(1,(-x-30)/45));
    const talus=Math.min(6.6,1.8+y*.12)+westernShelf*(2.8+1.0*Math.sin(x*.17));
    const bedding=westernShelf*(Math.sin(x*.11)+.46*Math.cos(x*.23));
    if(row===0)return [x,y+.018,-276.035];
    if(row===1)return [x,y*.69+bedding*.65,-276+talus*.31+.40*Math.sin(x*.32)];
    if(row===2)return [x,y*.32+bedding,-276+talus*.63+.65*Math.sin(x*.27)];
    return [x,-1.25,-276+talus+.64*Math.sin(x*.35)];
  };
  const strata=islandCliffEdge.flatMap(point=>[0,1,2,3].map(row=>cliffPoint(point,row)));
  const rockIndices=[];
  for(let i=1;i<islandCliffEdge.length;i++){
    for(let row=0;row<3;row++){
      const a=(i-1)*4+row,b=i*4+row;
      rockIndices.push(a,b,b+1,a,b+1,a+1);
    }
  }
  const coastalRock=harbor.face(shoreline,strata,rockIndices);
  coastalRock.setVerticesData("uv",strata.flatMap(([x,y,z])=>[x*.22,(y+(z+276)*.4)*.22]));
  harbor.finish();

  return function buildCoastalHills(){
    const villas=architecturalModel(scene,shadows,"Coastal Hills masterplan");
    const stone=applyMaps(p("Hillside retaining limestone",[.53,.46,.31],.87),
      "campus-mineral",{maps:"dn",normal:.46});
    stone.backFaceCulling=false;
    stone.twoSidedLighting=true;
    const ridgeGreen=p("Hillside salt-tolerant garden",[.20,.29,.15],.93);
    const leaf=p("Hillside silver-green foliage",[.32,.38,.22],.89);
    const cypress=p("Hillside wind-shaped cypress",[.14,.25,.16],.91);
    const roofGarden=p("Coastal roof garden",[.32,.40,.24],.96);
    const ivory=p("Headland ivory mineral finish",[.96,.90,.77],.62);
    ivory.backFaceCulling=false;
    ivory.twoSidedLighting=true;
    const roofForms={
      crest:{material:plaster,lift:t=>1.58*Math.sin(t*Math.PI)**1.24,projection:t=>8.12+2*Math.sin(t*Math.PI)},
      contour:{material:roof,lift:t=>.48+.77*Math.sin(t*Math.PI*1.4)**2,projection:t=>8.09+.88*Math.sin(t*Math.PI)},
      tideview:{material:timber,lift:t=>.31+.38*t,projection:t=>8.65+.5*Math.sin(t*Math.PI)},
      headland:{material:ivory,lift:t=>.45+2.38*Math.sin(t*Math.PI)**1.33,projection:t=>8.25+2.65*Math.sin(t*Math.PI)},
      cove:{material:plaster,lift:t=>.20+1.46*t**1.57,projection:t=>7.8+2.38*t},
      lagoon:{material:roof,lift:t=>.48+.30*Math.cos(t*Math.PI*2),projection:t=>9.9-.68*Math.cos(t*Math.PI*2)},
      garden:{material:plaster,lift:t=>.40+.19*Math.cos(t*Math.PI),projection:t=>8.23+.26*Math.sin(t*Math.PI)},
      grove:{material:roof,lift:t=>.30+1.03*Math.sin(t*Math.PI)**2,projection:t=>8.65+.55*Math.cos(t*Math.PI)},
    };
    for(const q of villaDecks) surface(villas,q,mineral);
    for(const q of hillAccessDecks) surface(villas,q,deck,.025);
    function trailSurface(quad,offset){
      const treads=hillWalkSurfaces(quad);
      if(treads.length===1){
        surface(villas,quad,deck,offset);
        return;
      }
      const face=(mat,points)=>villas.face(mat,points.map(p=>shift(p,offset)),[0,2,1,0,3,2]);
      let edge=[quad[0],quad[3]];
      for(const q of treads){
        face(mineral,q);
        const up=q[0][1]>edge[0][1];
        face(stone,up?[edge[0],edge[1],q[3],q[0]]:[edge[1],edge[0],q[0],q[3]]);
        edge=[q[1],q[2]];
      }
      face(stone,quad[1][1]>edge[0][1]?[edge[0],edge[1],quad[2],quad[1]]:[edge[1],edge[0],quad[1],quad[2]]);
      for(const [a,b] of [[0,1],[3,2]])
        villas.beam(graphite,shift(quad[a],-.15),shift(quad[b],-.15),.16,.21);
    }
    for(const [i,q] of hillPromenade.entries()){
      trailSurface(q,.009);
      supports(villas,[q[0],q[3]],Math.min(q[0][1],q[3][1])-8.5);
      if(i>=2&&i<hillPromenade.length-1)rails(villas,q[2],q[3]);
    }
    for(const q of [...hillGardenLoop,...hillSpur]){
      trailSurface(q,.018);
      supports(villas,[q[1],q[2]],Math.min(q[1][1],q[2][1])-6);
    }
    // Leave the residential approaches and lookout entries open.
    for(const {x,y,z,deck:q,title,ground} of hillLookouts){
      surface(villas,q,mineral,.035);
      q.forEach(([px,py,pz],i)=>supports(villas,[[px,py,pz]],ground[i]-1.1));
      rails(villas,q[1],q[2]);
      rails(villas,q[2],q[3]);
      if(x<0){
        rails(villas,q[0],[x-1.54,y,q[0][2]]);
        rails(villas,[x+1.76,y,q[0][2]],q[1]);
      }else rails(villas,q[0],q[1]);
      villas.box(mineral,x,y-.37,z,(q[1][0]-q[0][0])-.04,.66,(q[3][2]-q[0][2])-.04);
      const mast=x+4.83;
      villas.box(stone,mast,y+1.55,z+.7,.28,3.10,4.80);
      villas.box(timber,mast-1.83,y+3.12,z+.7,4.0,.19,5.0);
      for(const t of [-1,1])villas.box(brass,mast-3.6,y+1.55,z+.7+t*2.2,.105,3.1,.105);
      villas.box(timber,mast-.50,y+.49,z+.62,.85,.14,3.7);
      villas.box(stone,mast-.50,y+.21,z+.62,.69,.42,3.49);
      villas.sign("COASTAL HILLS",title,[],mast-.166,y+1.97,z+.7,3.23,.49,-Math.PI/2);
    }
    // Planting groups are surveyed clear of foundations, circulation and sight
    // lines. Repeated leaf meshes share two opaque materials and batch together.
    const groves=[
      [-151,38.62,-295,2.7],[-134,36.36,-291,2.6],[-127,34.16,-299,2.1],
      [-120,27.68,-332,3.1],[-108,25.39,-337,2.6],[-101,22.36,-357,3.35],
      [-98,23.66,-333,2.9],[-90,20.37,-351,3.4],[-69,20.11,-343,2.8],
      [-65,23.07,-329,2.5],[-60,23.49,-318,2.65],[-55,21.24,-296,2.0],
      [-27,17.92,-314,3.1],[-5,13.39,-303,2.4],[2,12.48,-297,2.7],
      [10,9.14,-313,2.65],[29,6.10,-311,2.3],[38,4.50,-300,2.6],
    ];
    for(const [i,[x,y,z,h]] of groves.entries()){
      const top=[x-.40,y+h,z+.21];
      villas.beam(timber,[x,y-.32,z],top,.14);
      for(let j=0;j<5;j++){
        const t=j*.235, r=h*(.45-t*.30),lean=(1-t)*.55;
        const [px,py,pz]=[top[0]+lean*Math.sin(i+j*1.5),y+h*(.6+t*.51),top[2]+lean*Math.cos(i+j*1.5)];
        villas.cylinder(j%3===0?leaf:i%3===0?cypress:ridgeGreen,px,py,pz,r,r*.78,h*.30);
      }
      for(let j=0;j<3;j++){
        const xx=x+Math.cos(i+j*2.1)*1.14,zz=z+Math.sin(i+j*2.1)*1.14;
        villas.cylinder(j%2===0?leaf:ridgeGreen,xx,y+.34,zz,.48,.43,.58);
      }
    }
    for(const [i,{x,y,z,style,title,footings}] of hills.entries()){
      const q=villaDecks[i];
      for(const [j,p] of [[x-4.9,z-4.85],[x+8.3,z-4.85],[x-4.9,z+4.85],[x+8.3,z+4.85]].entries()){
        const [px,pz]=p,base=footings[j]-.8;
        villas.box(mineral,px,(y+base)/2,pz,.63,y-base,.63);
      }
      villas.box(mineral,x+1.8,y-.145,z,16.7,.29,12.82);
      // Stone courses wrap the exposed terrace edge instead of meeting the slope in a thin slab.
      for(let course=0;course<3;course++){
        const yy=y-.28-course*.235;
        for(const s of [-1,1])villas.box(mineral,x-2.70-course*.12,yy,z+s*6.21,6.77,.212,.30);
      }
      for(let j=0;j<5;j++){
        const cx=x+6.9+j*.57;
        const zz=z-5.30;
        villas.box(mineral,cx,y+.19,zz,.54,.38,.86);
        const leafY=y+.42+.09*Math.sin(j*1.9);
        villas.cylinder(moss,cx,leafY,zz,.28,.36,.22);
        villas.cylinder(moss,cx-.08,leafY+.12,zz+.13,.21,.27,.18);
      }
      rails(villas,q[1],q[2]);
      rails(villas,[x+6.05,y,z-6.5],q[1]);
      rails(villas,[x+6.05,y,z+6.5],q[2]);
      villas.box(plaster,x-6.23,y+1.51,z,.24,3.03,11.58);
      villas.box(plaster,x-.10,y+1.54,z-5.70,12.20,3.08,.21);
      for(const sx of [-1,1]) villas.box(timber,x+sx*3.73,y+1.53,z+5.71,5.22,3.05,.185);
      villas.box(timber,x,y+2.80,z+5.71,2.25,.48,.185);
      for(let j=0;j<8;j++) {
        const at=z-5.57+j*1.57;
        villas.box(brass,x+6.02,y+1.55,at,.12,3.12,.069);
      }
      villas.box(glazing,x+5.98,y+1.55,z-.075,.045,2.97,11.0);
      for(const h of [.10,3.06])villas.box(graphite,x+6.0,y+h,z,.142,.085,11.35);
      const {material:fascia,lift,projection}=roofForms[style];
      const eave=[];
      for(let j=0;j<=24;j++){
        const t=j/24;
        eave.push([[x-7.04,y+3.36+lift(t)*.46,z-7.28+t*14.56],
          [x+projection(t),y+3.36+lift(t),z-7.28+t*14.56]]);
      }
      const sheet=eave.flat(), indices=[];
      for(let j=0;j<24;j++) indices.push(j*2,j*2+2,j*2+1,j*2+1,j*2+2,j*2+3);
      villas.face(fascia,sheet,indices);
      villas.face(timber,sheet.map(p=>shift(p,-.18)),indices);
      const roofAt=(a,b)=>{
        const t=(b+7.28)/14.56,f=(a+7.04)/(projection(t)+7.04);
        return y+3.36+lift(t)*(.46+.54*f)-.16;
      };
      for(const bx of [-6.22,6.0]) {
        const points=[],indices=[];
        for(let j=0;j<=16;j++){
          const dz=-5.70+j*11.4/16;
          points.push([x+bx,y+3.07,z+dz],[x+bx,roofAt(bx,dz),z+dz]);
          if(j>0){const k=j*2;indices.push(k-2,k,k-1,k-1,k,k+1);}
        }
        if(bx>0) for(let i=0;i<indices.length;i+=3) [indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
        villas.face(bx>0?glazing:plaster,points,indices);
      }
      for(const bz of [-5.70,5.70]){
        villas.face(plaster,[[x-6.19,y+3.045,z+bz],[x+6,y+3.045,z+bz],
          [x+6,roofAt(6,bz),z+bz],[x-6.19,roofAt(-6.19,bz),z+bz]],[0,1,2,0,2,3]);
      }
      villas.tube(fascia,eave.map(p=>p[1]),style==="crest"?.205:.137);
      const edge=eave.map(p=>p[1]);
      const fasciaFaces=[], fasciaIndices=[];
      for(const [n,pt] of edge.entries()){
        fasciaFaces.push(pt,shift(pt,style==="crest"?-.42:-.25));
        if(n>0){const i=n*2;fasciaIndices.push(i-2,i-1,i,i-1,i+1,i);}
      }
      villas.face(fascia,fasciaFaces,fasciaIndices);
      if(style==="crest"||style==="headland"){
        // Raking limestone buttresses leave the bay-facing glazing recessed.
        for(const edge of [-1,1]){
          villas.beam(mineral,[x+8.0,y-.16,z+edge*5.85],[x+6.43,y+3.49,z+edge*6.31],.58,.46);
          villas.beam(brass,[x+7.63,y+1.42,z+edge*5.93],[x+6.63,y+3.46,z+edge*6.29],.047);
        }
      }
      if(style==="contour"||style==="grove"){
        // Vertical timber fins shade the approach elevation, with the entry left open.
        for(const side of [-1,1])for(let j=0;j<7;j++){
          const xx=x+side*(1.43+j*.665);
          villas.box(timber,xx,y+1.62,z+5.89,.075,3.20,.21);
        }
      }
      if(style==="tideview"||style==="lagoon"){
        for(const side of [-1,1]){
          villas.box(brass,x+9.78,y+1.62,z+side*6.13,.135,3.26,.135);
        }
        for(let j=0;j<13;j++)villas.beam(timber,[x+7.30,y+3.33,z-6+j],[x+9.88,y+3.33,z-6+j],.104,.073);
        villas.beam(timber,[x+9.84,y+3.34,z-6.18],[x+9.84,y+3.34,z+6.18],.15,.13);
      }
      if(style==="contour"||style==="grove"||style==="lagoon") {
        for(let seam=1;seam<eave.length-1;seam+=2) {
          const [a,b]=eave[seam];
          villas.beam(zincSeam,shift(a,.019),shift(b,.019),.039);
        }
      }
      villas.tube(light,eave.map(p=>shift([p[1][0]-.16,p[1][1],p[1][2]],-.21)),.025);
      for(const dz of [-6.93,6.93]) {
        villas.box(graphite,x+7.91,y+1.61,z+dz,.154,3.29,.154);
        villas.box(graphite,x-6.81,y+1.66,z+dz,.154,3.34,.154);
      }
      villas.box(timber,x-3.15,y+.29,z-4.18,3.36,.44,1.10);
      villas.box(linen,x-3.15,y+.56,z-4.14,3.22,.16,1.02);
      villas.box(linen,x-3.15,y+.86,z-4.59,3.24,.50,.25);
      villas.cylinder(timber,x+1.82,y+.48,z-1.68,1.05,.55,.088);
      villas.cylinder(brass,x+1.82,y+.23,z-1.68,.36,.29,.46);
      villas.box(timber,x+4.63,y+.27,z-4.06,1.36,.40,1.12);
      villas.box(linen,x+4.63,y+.51,z-4.04,1.26,.17,1.02);
      villas.box(linen,x+4.64,y+.74,z-4.52,1.25,.48,.18);
      villas.box(timber,x-3.10,y+2.05,z-5.55,2.68,1.16,.11);
      villas.box(mineral,x-3.10,y+2.05,z-5.487,2.53,1.01,.025);
      villas.box(moss,x-3.80,y+2.05,z-5.47,.47,.84,.023);
      villas.box(brass,x-2.60,y+1.91,z-5.47,.81,.17,.025);
      villas.cylinder(brass,x+1.86,y+.55,z-1.68,.23,.17,.065);
      villas.cylinder(moss,x+7.73,y+.30,z-4.55,.67,.61,.52);
      villas.cylinder(linen,x+7.73,y+.58,z-4.55,.62,.56,.17);
      villas.box(mineral,x+7.4,y+.25,z+3.43,3.02,.46,1.03);
      villas.box(moss,x+7.4,y+.50,z+3.43,2.84,.095,.89);
      if(style==="tideview"||style==="lagoon"){
        villas.box(mineral,x+12.35,y-.52,z,4.43,.74,7.54);
        villas.box(pool,x+12.32,y-.16,z,4.03,.046,7.17);
        for(const edge of [-1,1])villas.box(mineral,x+12.35,y-.15,z+edge*3.65,4.38,.23,.21);
        villas.box(mineral,x+14.48,y-.19,z,.18,.26,7.52);
        for(const edge of [-1,1]){
          const bottom=y-(style==="lagoon"?7.05:4.59), top=y-.75;
          villas.box(mineral,x+13.64,(bottom+top)/2,z+edge*2.68,.56,top-bottom,.56);
        }
      }
      if(style==="garden"){
        // Two shallow planted roof beds give the garden cluster a lower profile.
        for(const side of [-1,1]){
          const zBed=z+side*3.44;
          const yBed=roofAt(-1.2,side*3.44)+.31;
          villas.box(plaster,x-2,yBed,zBed,7.4,.38,4.55);
          villas.box(roofGarden,x-2,yBed+.19,zBed,7.15,.15,4.30);
          for(let j=0;j<7;j++)villas.cylinder(j%3===0?leaf:ridgeGreen,x-5+j, yBed+.36,zBed+.53*Math.sin(j*4.7),.47,.43,.24);
        }
      }
      if(style==="headland"||style==="cove"){
        // A light shelf under the cantilever makes the exposed terrace edges legible.
        villas.beam(brass,[x+9.86,y-.18,z-5.91],[x+9.86,y-.18,z+5.91],.040);
        for(const side of [-1,1])
          villas.beam(mineral,[x+8.1,y-1.35,z+side*5.56],[x+9.89,y-.29,z+side*5.56],.36,.25);
      }
      // Entrance lettering is mounted against the timber wall outside the opening.
      villas.sign("COASTAL HILLS",title,[],x+3.67,y+2.16,z+5.81,3.39,.48);
    }
    villas.finish();
  };
}
