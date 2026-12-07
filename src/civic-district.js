import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { applyMaps, makePbr, setArchitecturalGlass } from "./render-materials.js";
import { buildHallMark } from "./hall-mark.js";
import { architecturalModel } from "./architecture-kit.js";
import { bridge, bridgeDecks, bridgeStation, civic, civicCases, civicColumns, landmark, landmarkBounds } from "./district-sites.js";

export function buildCivicDistrict({scene,shadows,lowDetail}) {
  const pbr=(name,colour,roughness,metallic)=>makePbr(scene,name,colour,roughness,metallic);
  const limestone=applyMaps(pbr("Civic hand-honed limestone",[.88,.80,.68],.76),"campus-mineral",{maps:"dn",normal:.34});
  const terrazzo=applyMaps(pbr("Civic shell terrazzo",[.91,.85,.75],.71),"campus-terrazzo",{maps:"dn",repeat:3,normal:.33});
  const walnut=applyMaps(pbr("Civic laminated timber",[.59,.38,.22],.55),"oak",{maps:"dn",normal:.24});
  const bronze=pbr("Civic patinated bronze",[.55,.36,.20],.40,.71);
  const teal=pbr("Civic green enamel",[.055,.218,.194],.37,.49);
  const dark=pbr("Warm graphite",[.042,.066,.062],.52,.50);
  const steel=pbr("Bridge galvanized steel",[.44,.51,.52],.33,.77);
  const eps=applyMaps(pbr("Bridge expanded polystyrene core",[.94,.96,.90],.88),"eps",{maps:"n",normal:.49});
  const shell=pbr("Standing seam bronze roof",[.68,.49,.27],.49,.67);
  shell.backFaceCulling=false;
  shell.twoSidedLighting=true;
  const light=pbr("Warm architectural lighting",[1,.85,.56],.31);
  light.emissiveColor.set(.91,.64,.32);
  const glass=pbr("Civic low-iron skylight glass",[.57,.76,.76],.13);
  setArchitecturalGlass(glass,[.65,.78,.77],.23);
  const modelGlass=pbr("Architectural model glazing",[.093,.234,.240],.28,.29);
  const hall=architecturalModel(scene,shadows,"City Hall dome and bespoke gallery");

  const {x,y,z,rx,rz}=civic;
  hall.cylinder(limestone,x,y-.107,z,rx+1.15,rz+1.1,.212);
  hall.cylinder(limestone,x,y-.013,z,rx-.10,rz-.10,.028);
  const circle=(r,height,n=64)=>Array.from({length:n+1},(_,i)=>{
    const a=i/n*Math.PI*2;
    return [x+rx*r*Math.cos(a),height,z+rz*r*Math.sin(a)];
  });
  const oculus=.208,eave=y+4.7,rise=8.35;
  const dome=(a,r)=>[x+rx*r*Math.cos(a),eave+rise*Math.sqrt(1-r*r),z+rz*r*Math.sin(a)];
  hall.tube(bronze,circle(1,eave),.204);
  hall.tube(teal,circle(.986,eave-.34),.161);
  hall.tube(bronze,circle(oculus,dome(0,oculus)[1]),.202);
  hall.tube(light,circle(oculus,dome(0,oculus)[1]-.20),.061);
  hall.tube(light,circle(.965,eave+.45),.051);
  const bays=32,rings=[1,.984,.952,.903,.841,.759,.664,.556,.442,.318,oculus];
  for(let i=0;i<bays;i++){
    const a=i/bays*Math.PI*2,b=(i+1)/bays*Math.PI*2;
    const points=[];
    const steps=3;
    for(const r of rings) for(let k=0;k<=steps;k++) points.push(dome(a+(b-a)*k/steps,r));
    const indices=[];
    for(let j=0;j<rings.length-1;j++) for(let k=0;k<steps;k++){
      const p=j*(steps+1)+k,q=p+steps+1;
      indices.push(p,q,p+1,p+1,q,q+1);
    }
    hall.face(i%4===1 || i%4===2 ? glass : shell,points,indices);
    hall.tube(i%2?bronze:walnut,rings.map(r=>dome(a,r).map((v,j)=>j===1?v-.105:v)),i%2?.095:.163);
  }
  for(const r of [.43,.69,.876]) hall.tube(bronze,circle(r,dome(0,r)[1]-.14),.074);
  for(const [cx,cz] of civicColumns) {
    hall.cylinder(limestone,cx,y+.12,cz,.33,.33,.24);
    hall.cylinder(teal,cx,y+2.41,cz,.175,.175,4.66);
    hall.cylinder(bronze,cx,eave-.14,cz,.252,.252,.24);
  }
  const ringY=y+8.25;
  hall.tube(bronze,circle(.33,ringY),.11);
  hall.tube(light,circle(.315,ringY-.11),.047);
  for(const a of [.16,2.25,4.35]) hall.beam(dark,
    dome(a,.33),[x+rx*.33*Math.cos(a),ringY,z+rz*.33*Math.sin(a)],.038);
  hall.box(dark,x,ringY-1.12,z,.15,1.24,5.63);
  for(const side of [-1,1]) hall.beam(bronze,[x,ringY,z+side*2.33],[x,ringY-.52,z+side*2.33],.028);
  buildHallMark(scene,x,ringY-1.12,z,1.18);

  for(const c of civicCases) {
    const side=c.z>0?1:-1,signZ=c.z-side*.47;
    hall.box(limestone,c.x,y+.396,c.z,2.62,.79,1.78);
    hall.box(dark,c.x,y+.824,c.z,2.49,.076,1.57);
    hall.box(bronze,c.x,y+.78,c.z,2.58,.024,1.67);
    const h=y+.865;
    if(c.style==="shelter"){
      hall.box(terrazzo,c.x-.25,h+.14,c.z,1.54,.28,.88);
      hall.box(modelGlass,c.x-.25,h+.13,c.z+.448,1.31,.18,.024);
      hall.box(walnut,c.x+.10,h+.32,c.z,2.05,.06,1.13);
      hall.box(teal,c.x+.62,h+.019,c.z+.35,.61,.037,.41);
    } else if(c.style==="veil"){
      hall.box(modelGlass,c.x,h+.23,c.z,1.47,.46,.79);
      for(let i=0;i<11;i++) hall.box(walnut,c.x-.72+i*.138,h+.27,c.z+.42,.029,.54,.05);
      hall.box(terrazzo,c.x,h+.50,c.z,1.61,.071,.97);
    } else if(c.style==="forest"){
      for(const [dx,dz,ht] of [[-.65,.16,.20],[0,-.16,.28],[.67,.13,.35]]){
        hall.box(walnut,c.x+dx,h+ht/2,c.z+dz,.46,ht,.48);
        hall.box(dark,c.x+dx,h+ht,c.z+dz,.54,.08,.54);
        hall.cylinder(teal,c.x+dx+.26,h+.24,c.z+dz-.26,.106,.109,.46);
      }
    } else {
      hall.box(terrazzo,c.x,h+.15,c.z-.07,1.78,.30,.68);
      hall.box(modelGlass,c.x,h+.16,c.z+.275,1.52,.21,.025);
      hall.box(walnut,c.x,h+.335,c.z-.05,1.99,.06,.84);
      hall.box(teal,c.x,h+.022,c.z+.51,1.63,.034,.29);
    }
    hall.sign("BESPOKE COLLECTION",c.title,[c.caption],c.x,y+.543,signZ-side*.431,2.18,.59,side===1?Math.PI:0);
  }
  hall.finish();

  const pavilion=architecturalModel(scene,shadows,"Signature pavilion terrace");
  const [west,north,east,south]=landmarkBounds;
  const cx=(west+east)/2,cz=(north+south)/2,w=east-west,d=south-north;
  pavilion.box(limestone,cx,landmark.y-.72,cz,w,1.42,d);
  pavilion.box(limestone,cx,landmark.y-.025,cz,w-.12,.06,d-.12);
  pavilion.finish();

  const link=architecturalModel(scene,shadows,"Lagoon hybrid bridge and material station");
  for(const [i,q] of bridgeDecks.entries()){
    const points=q.map(([a,b,c])=>[a,b+.013,c]);
    link.face(i===3?terrazzo:limestone,points,[0,2,1,0,3,2]);
    for(let j=0;j<4;j++){
      const a=points[j],b=points[(j+1)%4];
      if(i===3 && j===2) continue;
      const isLong=Math.abs(b[0]-a[0])>Math.abs(b[2]-a[2]);
      if(i<3 && !isLong) continue;
      link.beam(steel,a.map((v,k)=>k===1?v-.14:v),b.map((v,k)=>k===1?v-.14:v),.24,.22);
    }
  }
  const bz=bridge.z, by=bridge.y;
  const rail=(a,b)=>{
    for(const h of [1.08,.20]){
      link.beam(dark,a.map((p,i)=>i===1?p+h:p),b.map((p,i)=>i===1?p+h:p),.052);
    }
    const span=Math.hypot(b[0]-a[0],b[2]-a[2]),n=Math.ceil(span/1.08);
    for(let i=0;i<=n;i++){
      const t=i/n, q=a.map((v,j)=>v+(b[j]-v)*t);
      link.beam(dark,q,[q[0],q[1]+1.07,q[2]],.036);
    }
  };
  rail([-28,by,bz+2.37],[34,by,bz+2.37]);
  rail([-36,5.57,bz+2.37],[-28,by,bz+2.37]);
  rail([-36,5.57,bz-2.37],[-28,by,bz-2.37]);
  rail([-28,by,bz-2.37],[17.5,by,bz-2.37]);
  rail([30,by,bz-2.37],[34,by,bz-2.37]);
  rail([17.58,by,-57.5],[17.58,by,-64.80]);
  rail([17.58,by,-64.80],[29.9,by,-64.80]);
  rail([29.9,by,-64.80],[29.9,by,-57.5]);
  for(const zz of [bz-1.87,bz+1.87]){
    link.beam(steel,[-28,by-.29,zz],[28,by-.29,zz],.29,.19);
    link.beam(steel,[-28,by-1.54,zz],[28,by-1.54,zz],.18,.16);
    for(let j=0;j<14;j++){
      const a=-28+j*4,b=a+4;
      link.beam(steel,[a,by-1.54,zz],[a,by-.29,zz],.085);
      link.beam(steel,[a,by-(j%2?.29:1.54),zz],[b,by-(j%2?1.54:.29),zz],.102);
      link.box(eps,a+2,by-.225,zz,3.80,.24,.36);
    }
  }
  for(const px of [-25,-10,9,23]){
    link.box(limestone,px,4.52,bz,1.1,4.08,3.95);
    link.box(steel,px,by-1.56,bz,1.55,.20,4.36);
  }
  const {x:sx,z:sz}=bridgeStation;
  link.box(limestone,sx,by-.57,sz,12.6,1.12,7.45);
  for(const dx of [-5.5,5.5])link.box(teal,sx+dx,by+1.73,sz-3,.20,3.44,.24);
  link.box(teal,sx,by+3.41,sz-2.93,11.36,.18,1.63);
  link.box(light,sx,by+3.28,sz-2.39,10.84,.027,.031);
  link.sign("FJÄLL GROUP  /  LAGOON BRIDGE","EPS + steel",
    ["Steel carries the span.","EPS forms the lightweight deck core."],sx,by+2.07,sz-3.02,5.86,2.14);
  link.box(limestone,sx,by+.42,sz,5.65,.84,3.18);
  link.box(dark,sx,by+.86,sz,5.42,.077,2.92);
  const core=new TransformNode("EPS core layer",scene), deck=new TransformNode("Deck surface layer",scene);
  core.parent=deck.parent=link.root;
  for(const dx of [-2,0,2])link.box(eps,sx+dx,by+1.23,sz,1.86,.28,1.62,core);
  link.box(limestone,sx,by+1.43,sz,5.94,.111,1.78,deck);
  for(const dz of [-.69,.69])link.beam(steel,[sx-2.92,by+1.02,sz+dz],[sx+2.92,by+1.02,sz+dz],.15);
  for(const dx of [-2.72,-.95,.95,2.72])link.beam(steel,[sx+dx,by+1.02,sz-.76],[sx+dx,by+1.02,sz+.76],.116);
  link.sign("BRIDGE STATION","Deck section",["Steel frame · EPS core · walking surface","Concept exhibit"],sx,by+.49,sz+1.60,4.9,.61);
  link.finish();
  return open=>{core.position.y=open ? .27 : 0;deck.position.y=open ? .57 : 0;};
}
