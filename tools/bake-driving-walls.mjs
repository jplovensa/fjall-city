// Export compact car-height wall segments from the city and furnished showrooms.
import { readFileSync, writeFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { CityNavigation } from "../src/navigation.js";

const assets = new URL("../public/assets/", import.meta.url);
const asset = name => readFileSync(new URL(name, assets));
const navigation = new CityNavigation(Uint8Array.from(asset("navigation.bin")).buffer);
const segments = new Map();

function add(a, b, c) {
  const ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2];
  const vx=c[0]-a[0], vy=c[1]-a[1], vz=c[2]-a[2];
  const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
  if (Math.abs(ny) > Math.hypot(nx,nz)*.30 || Math.hypot(nx,nz)<.02) return;
  const lo=Math.min(a[1],b[1],c[1]), hi=Math.max(a[1],b[1],c[1]);
  if (hi-lo<.55) return;
  const [p,q,length]=[[a,b],[b,c],[a,c]]
    .map(([p,q])=>[p,q,Math.hypot(p[0]-q[0],p[2]-q[2])]).sort((u,v)=>v[2]-u[2])[0];
  if (length<.45 || length>72) return;
  const x=(p[0]+q[0])/2,z=(p[2]+q[2])/2;
  if (Math.abs(x)>278 || Math.abs(z)>258) return;
  const ground=navigation.vehicleGround(x,z,lo+.80);
  if (ground===null || lo>ground+1.35 || hi<ground+.50) return;
  let first=[Math.round(p[0]*10),Math.round(p[2]*10)];
  let second=[Math.round(q[0]*10),Math.round(q[2]*10)];
  if (first[0]>second[0] || (first[0]===second[0] && first[1]>second[1])) [first,second]=[second,first];
  const geometry=[...first,...second];
  const key=geometry.join(",");
  const low=Math.floor(lo*10), high=Math.ceil(hi*10);
  const existing=segments.get(key);
  if (!existing) segments.set(key,[...geometry,low,high]);
  else if (existing[4]<=high && existing[5]>=low) {
    existing[4]=Math.min(low,existing[4]);
    existing[5]=Math.max(high,existing[5]);
  } else segments.set(key+","+low,[...geometry,low,high]);
}

for (const zone of ["shelter","veil","forest","estate","waterfront","suites"]) {
  const bytes=asset("walk/"+zone+".bin");
  const [floor,walls]=new Uint32Array(bytes.buffer,bytes.byteOffset,2);
  const vertices=new Int16Array(bytes.buffer,bytes.byteOffset+8+floor*2,walls);
  for (let i=0;i<vertices.length;i+=9) {
    const point=j=>[vertices[i+j]/100,vertices[i+j+2]/100,-vertices[i+j+1]/100];
    add(point(0),point(3),point(6));
  }
}

await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.decoder":MeshoptDecoder});
const model=await io.readBinary(asset("fjall-city.glb"));
for (const node of model.getRoot().listNodes()) {
  const mesh=node.getMesh();
  if (!mesh || !/Arrival boulevard|Lookout deck|promenade|orchard|courtyard|Bathhouse/i.test(mesh.getName())) continue;
  const m=node.getWorldMatrix();
  for (const primitive of mesh.listPrimitives()) {
    const material=primitive.getMaterial()?.getName() ?? "";
    if (/road asphalt|paver joint|flowers|sedge|shallows|water|grass|sand/i.test(material)) continue;
    const positions=primitive.getAttribute("POSITION").getArray();
    const indices=primitive.getIndices().getArray();
    const point=index=>{
      const [x,y,z]=positions.subarray(index*3,index*3+3);
      return [x*m[0]+y*m[4]+z*m[8]+m[12],x*m[1]+y*m[5]+z*m[9]+m[13],x*m[2]+y*m[6]+z*m[10]+m[14]];
    };
    for (let i=0;i<indices.length;i+=3) add(point(indices[i]),point(indices[i+1]),point(indices[i+2]));
  }
}

const output=Buffer.alloc(segments.size*12);
let cursor=0;
for (const segment of segments.values()) for (const value of segment) {
  output.writeInt16LE(value,cursor);
  cursor+=2;
}
writeFileSync(new URL("driving-walls.bin",assets),output);
console.log(segments.size,"vehicle collision segments,",output.length,"bytes");
