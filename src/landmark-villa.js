import { architecturalModel } from "./architecture-kit.js";
import { applyMaps, makePbr, setArchitecturalGlass } from "./render-materials.js";
import { landmark, landmarkBounds, landmarkPoint } from "./district-sites.js";

export function buildLandmarkVilla({scene,shadows}) {
  const villa=architecturalModel(scene,shadows,"Fjäll Group coastal hero villa");
  const finish=(name,rgb,rough,metal)=>makePbr(scene,name,rgb,rough,metal);
  const white=applyMaps(finish("Villa pearl mineral render",[.94,.89,.80],.68),"campus-mineral",{maps:"n",normal:.20});
  const stone=applyMaps(finish("Villa honed limestone terraces",[.75,.67,.54],.77),"campus-mineral",{maps:"dn",normal:.26});
  const timber=applyMaps(finish("Villa warm oak",[.54,.36,.20],.60),"oak",{maps:"dn",normal:.34});
  const linen=finish("Villa flax upholstery",[.76,.68,.55],.92);
  const trims=finish("Villa brushed champagne frames",[.32,.25,.16],.46,.53);
  const solar=finish("Villa solar glass",[.037,.079,.112],.43,.49);
  const glass=finish("Villa low-iron glazing",[.50,.62,.59],.16);
  setArchitecturalGlass(glass,[.51,.63,.60],.30);
  white.backFaceCulling=false;
  white.twoSidedLighting=true;
  const p=(x,y,z)=>{const [a,b]=landmarkPoint(x,z);return [a,landmark.y+y*landmark.scale,b];};
  const box=(mat,x,y,z,w,h,d)=>villa.box(mat,...p(x,y,z),d*landmark.scale,h*landmark.scale,w*landmark.scale);
  const bar=(mat,a,b,width)=>villa.beam(mat,p(...a),p(...b),width*landmark.scale);
  const [west,north,east,south]=landmarkBounds;
  villa.box(stone,(west+east)/2,landmark.y-.49,(north+south)/2,east-west,.98,south-north);

  // Each roof and envelope shares one rounded plan. Raising the underside on
  // the seaward face carves the tall arched opening into the continuous shell.
  function wing({x,z,rx,rz,height,rise,sill,solarRows}) {
    const n=84;
    const ring=Array.from({length:n+1},(_,i)=>{
      const angle=i/n*Math.PI*2,c=Math.cos(angle),s=Math.sin(angle);
      const dx=rx*Math.sign(c)*Math.abs(c)**.76;
      const dz=rz*Math.sign(s)*Math.abs(s)**.79;
      const top=height+.34*c+.17*Math.cos(2*angle);
      const arch=Math.max(0,s)*(.89+.17*c);
      return {x:x+dx,z:z+dz,dx,dz,top,cut:sill+rise*arch**2.2};
    });
    const outer=(q,h)=>p(q.x,h,q.z);
    const inset=(q,h)=>p(q.x-q.dx*.045,h,q.z-q.dz*.045);
    const skin= (mat,a,b)=>{
      const vertices=[],indices=[];
      for(const q of ring) vertices.push(a(q),b(q));
      for(let i=0;i<n;i++) indices.push(i*2,i*2+2,i*2+1,i*2+1,i*2+2,i*2+3);
      villa.face(mat,vertices,indices);
    };
    skin(white,q=>outer(q,q.top),q=>outer(q,q.cut));
    skin(white,q=>outer(q,q.cut),q=>inset(q,q.cut-.075));
    skin(white,q=>outer(q,q.top),q=>inset(q,q.top-.19));
    skin(white,q=>outer(q,.12),q=>outer(q,sill));
    const roofLevel=height-.41;
    const roof=[p(x,roofLevel,z),...ring.map(q=>inset(q,roofLevel))];
    villa.face(stone,roof,Array.from({length:n},(_,i)=>[0,i+2,i+1]).flat());
    const edge=ring.map(q=>outer(q,q.top));
    villa.tube(white,edge,.072);
    for(let i=0;i<n/2;i+=3) {
      const a=ring[i],b=ring[i+3];
      if(Math.max(a.cut,b.cut)<sill+.12) continue;
      villa.face(glass,[inset(a,sill),inset(b,sill),inset(b,b.cut),inset(a,a.cut)],[0,1,2,0,2,3]);
      bar(trims,[a.x-a.dx*.046,sill,a.z-a.dz*.046],[a.x-a.dx*.046,a.cut,a.z-a.dz*.046],.058);
    }
    for(let row=0;row<solarRows;row++){
      for(let col=0;col<6;col++) {
        box(trims,x+(col-2.5)*rx*.204,roofLevel+.04,z+(row-(solarRows-1)/2)*rz*.39,rx*.205,.12,rz*.365);
        box(solar,x+(col-2.5)*rx*.204,roofLevel+.118,z+(row-(solarRows-1)/2)*rz*.39,rx*.189,.034,rz*.33);
      }
    }
  }

  wing({x:-8.3,z:-.85,rx:9.7,rz:6.5,height:6.68,rise:5.24,sill:.27,solarRows:3});
  wing({x:7.2,z:1.05,rx:8.6,rz:6.7,height:3.73,rise:2.91,sill:.24,solarRows:2});
  // The outer ribbon follows the hero villa’s diagonal from the high
  // volume down to the roof of the rounded lower wing.
  const ribbon=[];
  for(let i=0;i<=44;i++) {
    const t=i/44;
    const ease=t*t*(3-2*t);
    const x=-2.2+16.9*t, h=6.78-3.16*ease;
    const z=3.02+3.20*Math.sin(t*Math.PI*.82);
    const width=.89+.72*Math.sin(t*Math.PI);
    ribbon.push([p(x,h,z),p(x,h-.08,z-width),p(x,h-.51,z),p(x,h-.43,z-width)]);
  }
  const ribbonSurface=(a,b)=>{
    const v=ribbon.flatMap(row=>[row[a],row[b]]);
    const indices=Array.from({length:ribbon.length-1},(_,i)=>
      [2*i,2*i+1,2*i+2,2*i+1,2*i+3,2*i+2]).flat();
    villa.face(white,v,indices);
  };
  for(const [a,b] of [[0,1],[0,2],[2,3],[1,3]]) ribbonSurface(a,b);
  villa.tube(white,ribbon.map(row=>row[0]),.088);
  box(stone,-6.1,.092,1,16.8,.18,6.2);
  box(stone,7.2,.092,2,15.6,.18,6.7);
  for(const [x,z] of [[-10,-1.15],[-5.7,-.45],[6.1,1.8],[10.2,1.55]]) {
    box(timber,x,.27,z,2.95,.30,1.03);
    box(linen,x,.51,z,2.72,.22,.86);
    box(linen,x,.79,z-.38,2.72,.48,.20);
    box(timber,x,.51,z+1.62,1.61,.09,.74);
    for(const side of [-1,1]) box(trims,x+side*.64,.30,z+1.62,.078,.39,.51);
  }
  villa.finish();
}
