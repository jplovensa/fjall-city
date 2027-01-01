import { architecturalModel } from "./architecture-kit.js";
import { applyMaps, makePbr } from "./render-materials.js";
import { cityPiers, islandPiers } from "./harbor-sites.js";

export function buildHarbor(world) {
  const {scene,shadows}=world;
  const p=(name,color,rough,metal)=>makePbr(scene,name,color,rough,metal);
  const mineral=applyMaps(p("Harbor honed limestone",[.84,.76,.61],.77),"campus-mineral",{maps:"dn",normal:.26});
  const deck=applyMaps(p("Oiled coastal teak",[.63,.41,.24],.72),"oak",{maps:"dn",normal:.30});
  const timber=applyMaps(p("Harbor dark timber soffit",[.46,.27,.16],.59),"oak",{maps:"dn",normal:.26});
  const graphite=p("Coastal powder-coated graphite",[.045,.071,.065],.44,.40);
  const green=p("Harbor dark green enamel",[.027,.178,.151],.38,.40);
  const brass=p("Satin architectural bronze",[.54,.34,.15],.42,.62);
  const light=p("Harbor warm architectural lighting",[1,.83,.54],.29);
  light.emissiveColor.set(.94,.69,.35);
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
  harbor.finish();
}
