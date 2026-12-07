import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { NodeIO, getBounds } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { ceramicSurface, wcBowl, wcSeat } from "../src/drop-pod-bath-mesh.js";
import { podBathroom, podFitout, studioTable } from "../src/drop-pod-layout.js";
import { podOutline, shellSpan } from "../src/drop-pod-profile.js";
import { loftLevel, podFront, podPoint, podRooms, pods, promenade, stairFront, stairLeft, stairRight, stairRun, stairStringer } from "../src/drop-pod-site.js";

import { CityNavigation } from "../src/navigation.js";
import { WalkZone } from "../src/walk-zones.js";

function checkCeramic(label,profile,closed) {
  const {vertices,indices}=ceramicSurface(profile,48,closed);
  const edges=new Map();
  let volume=0;
  for(let i=0;i<indices.length;i+=3) {
    const ids=indices.slice(i,i+3);
    const [a,b,c]=ids.map(id=>vertices[id]);
    const u=b.map((v,k)=>v-a[k]),w=c.map((v,k)=>v-a[k]);
    const normal=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];
    assert.ok(Math.hypot(...normal)>1e-8,label+" has a zero-area face");
    volume+=a.reduce((sum,v,k)=>sum+v*normal[k],0)/6;
    for(let j=0;j<3;j++) {
      const from=ids[j],to=ids[(j+1)%3];
      const key=[Math.min(from,to),Math.max(from,to)].join(":");
      const [count,direction]=edges.get(key)??[0,0];
      edges.set(key,[count+1,direction+Math.sign(to-from)]);
    }
  }
  assert.ok(volume>0,label+" faces point inward");
  assert.ok([...edges.values()].every(([count,direction])=>count===2 && direction===0),label+" has a gap or inconsistent faces");
}
checkCeramic("WC bowl",wcBowl,false);
checkCeramic("WC seat",wcSeat,true);

await MeshoptDecoder.ready;
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({"meshopt.decoder": MeshoptDecoder})
  .read(fileURLToPath(new URL("../public/assets/veil-of-light.glb",import.meta.url)));

function modelVertices(node) {
  const m=node.getWorldMatrix();
  const {min,max}=getBounds(node);
  const x0=(min[0]+max[0])/2, y0=min[1], z0=(min[2]+max[2])/2;
  const points=[];
  for(const primitive of node.getMesh().listPrimitives()) {
    const positions=primitive.getAttribute("POSITION");
    const point=[];
    for(let i=0;i<positions.getCount();i++) {
      const [x,y,z]=positions.getElement(i,point);
      points.push([
        m[0]*x+m[4]*y+m[8]*z+m[12]-x0,
        m[1]*x+m[5]*y+m[9]*z+m[13]-y0,
        m[2]*x+m[6]*y+m[10]*z+m[14]-z0,
      ]);
    }
  }
  return points;
}

const navigation=Uint8Array.from(readFileSync(new URL("../public/assets/navigation.bin",import.meta.url))).buffer;
const zone=new WalkZone(new CityNavigation(navigation),"drop-pods");
function walkSegment(from,to,label) {
  const segments=Math.max(1,Math.ceil(Math.hypot(to[0]-from[0],to[2]-from[2])/.035));
  let ground=from[1];
  for(let i=0;i<=segments;i++) {
    const t=i/segments;
    const x=from[0]+(to[0]-from[0])*t, z=from[2]+(to[2]-from[2])*t;
    ground=zone.sample(x,z,ground);
    assert.notEqual(ground,null,label+" is blocked");
  }
  assert.ok(Math.abs(ground-to[1])<.025,label+" ends on the wrong level");
}

const models=new Map(doc.getRoot().listNodes()
  .filter(node=>node.getExtras().itemId && node.getMesh())
  .map(node=>[node.getExtras().itemId,node]));
const vertices=new Map();
for(const pod of pods) {
  for(const room of podRooms(pod)) {
    const [x,y,z]=podPoint(pod,room.feet);
    const feet=zone.start([x,y,z]);
    assert.ok(Math.hypot(feet.x-x,feet.y-y,feet.z-z)<.025,pod.title+" "+room.label+" walk start is obstructed");
  }
  walkSegment(promenade[pods.indexOf(pod)],podPoint(pod,[0,0,0]),pod.title+" entrance");
  const bath=podBathroom(pod), entryZ=(bath.opening[0]+bath.opening[1])/2;
  const aisle=bath.right-.31;
  const inside=podPoint(pod,[aisle,0,entryZ]);
  const nearShower=podPoint(pod,[aisle,0,bath.shower.z]);
  const inShower=podPoint(pod,[bath.shower.x,0,bath.shower.z]);
  walkSegment(podPoint(pod,[0,0,0]),podPoint(pod,[0,0,entryZ]),pod.title+" bathroom approach");
  walkSegment(podPoint(pod,[0,0,entryZ]),inside,pod.title+" bathroom doorway");
  walkSegment(inside,nearShower,pod.title+" shower approach");
  walkSegment(nearShower,inShower,pod.title+" shower entry");
  const [sx,sy,sz]=podPoint(pod,[bath.shower.x,0,bath.shower.z+bath.shower.depth/2]);
  assert.equal(zone.sample(sx,sz,sy),null,pod.title+" shower glass must block walking");
  const outer=podOutline(pod.width,pod.height,.07,-.09);
  const inner=podOutline(pod.width-.32,pod.height-.24,0,.026);
  // The renderer omits the liner's bottom panel. Below the liner edges, the exterior
  // sidewall and timber floor determine clearance rather than the omitted bottom arc.
  const liningStart=Math.max(inner[0][1],inner[16][1]);
  const {lounge,furniture}=podFitout(pod);
  const loungeShapes=[...lounge.tables,lounge.sofa,lounge.bench,pod.id==="studio"?studioTable:null].filter(Boolean);
  const checks=[];
  const floorZ=-pod.depth/2+.238, glazingZ=podFront(pod)-.035;
  function checkVolume(label,shape,footScale,footHeight) {
    const {x,z,width:w,depth:d,height:h}=shape;
    for(let y=.017;y<h;y+=.019) {
      const half=w*(y<footHeight?footScale:1)/2;
      const [lo,hi]=shellSpan(y<liningStart?outer:inner,y);
      assert.ok(x-half>=lo+.018 && x+half<=hi-.018,pod.title+" "+label+" crosses the shell");
    }
    assert.ok(z-d/2>=floorZ && z+d/2<=glazingZ,pod.title+" "+label+" crosses glazing");
    checks.push({id:label,min:[x-w/2,0,z-d/2],max:[x+w/2,h,z+d/2]});
  }
  for(const shape of loungeShapes) {
    const type=shape===lounge.sofa?"sofa":shape===lounge.bench?"bench":"table";
    checkVolume(type,shape,type==="sofa"?.69:type==="bench"?.79:.55,
      type==="sofa"?.129:type==="bench"?shape.height-.142:shape.height-.046);
  }
  const rug=lounge.rug;
  const [rugLeft,rugRight]=shellSpan(outer,.029);
  assert.ok(rug.x-rug.width/2>rugLeft && rug.x+rug.width/2<rugRight &&
    rug.z-rug.depth/2>floorZ && rug.z+rug.depth/2<glazingZ,pod.title+" rug crosses the floor perimeter");
  for(const prop of furniture) {
    if(!vertices.has(prop.id)) vertices.set(prop.id,modelVertices(models.get(prop.id)));
    const [sx,sy,sz]=Array.isArray(prop.scale)?prop.scale:[prop.scale,prop.scale,prop.scale];
    const c=Math.cos(prop.angle),s=Math.sin(prop.angle);
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(const [x,y,z] of vertices.get(prop.id)) {
      const px=prop.x+c*x*sx+s*z*sz, py=prop.y+.012+y*sy, pz=prop.z-s*x*sx+c*z*sz;
      const [lo,hi]=shellSpan(py<liningStart?outer:inner,py);
      const label=pod.title+" "+prop.id;
      assert.ok(px>=lo+.018 && px<=hi-.018,label+" crosses the shell's inside edge");
      assert.ok(pz>=-pod.depth/2+.238 && pz<=podFront(pod)-.035,label+" crosses glazing");
      [px,py,pz].forEach((n,i)=>{min[i]=Math.min(min[i],n);max[i]=Math.max(max[i],n);});
    }
    if(!prop.id.endsWith("-rug")) checks.push({id:prop.id,min,max});
  }
  if(pod.id==="v") {
    const zoneMin=[stairLeft-.24,0,stairFront-15*stairRun-.057];
    const zoneMax=[stairRight+.24,loftLevel,stairFront+.86];
    for(const item of checks){
      const overlaps=zoneMin.every((min,i)=>item.max[i]>min && item.min[i]<zoneMax[i]);
      assert.ok(!overlaps,item.id+" crosses the V-Grade stair approach or handrail clearance");
    }
  }
  for(const [i,first] of checks.entries()) {
    for(const second of checks.slice(i+1)) {
      const gap=first.min.map((lo,axis)=>{
        return Math.max(lo-second.max[axis],second.min[axis]-first.max[axis]);
      });
      assert.ok(gap.some(value=>value>=.039),`${pod.title} ${first.id} and ${second.id} have inadequate separation`);
    }
  }
}
for(let i=0;i<=120;i++) {
  const t=i/120;
  const [lowY,lowZ]=stairStringer.lower,[topY,topZ]=stairStringer.upper;
  const y=lowY+(topY-lowY)*t, z=lowZ+(topZ-lowZ)*t;
  const tread=Math.floor((stairFront-z)/stairRun)+1;
  assert.ok(y+stairStringer.radius < tread*loftLevel/15-.045,
    "V-Grade stringer breaks through the tread surface");
}
const vGrade=pods.find(pod=>pod.id==="v");
const stairTop=podPoint(vGrade,[-1.10,loftLevel,-1.60]);
const stairApproach=podPoint(vGrade,[-1.10,0,stairFront+.76]);
walkSegment(podPoint(vGrade,[0,0,stairFront+.76]),stairApproach,"V-Grade aisle to stair");
walkSegment(stairApproach,podPoint(vGrade,[-1.10,0,stairFront+.10]),"V-Grade stair base");
walkSegment(podPoint(vGrade,[-1.10,0,stairFront+.10]),stairTop,"V-Grade stairs");
walkSegment(stairTop,podPoint(vGrade,[.50,loftLevel,-1.60]),"V-Grade landing");
console.log("All five Drop Pods pass shell, glazing, furniture, bathroom and walkway checks.");
