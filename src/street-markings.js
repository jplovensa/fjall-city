import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import { readRoadSections, laneAt } from "./traffic-network.js";
import { makePbr } from "./render-materials.js";

const distance = (a, b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
const lerp = (a,b,t) => [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const centre = (a,b) => lerp(a,b,.5);

function strip(data, a, b, width, navigation) {
  const length = distance(a,b);
  if (length < .04) return;
  const offset = [(b[1]-a[1])*width/(2*length),(a[0]-b[0])*width/(2*length)];
  const corners = [a,b,b,a].map(([x,n],i) => {
    const sign = i < 2 ? 1 : -1;
    const east = x+offset[0]*sign, north = n+offset[1]*sign;
    const ground = navigation.roadHeight(east,-north);
    return ground === null ? null : [east,ground+.033,-north];
  });
  if (corners.some(p => p === null)) return;
  const start = data.positions.length/3;
  data.positions.push(...corners.flat());
  data.indices.push(start,start+1,start+2,start,start+2,start+3);
}

export function addStreetPaint(scene, roads, navigation, junctions=[]) {
  const corridors = Object.values(roads).map(readRoadSections);
  const data = new VertexData();
  data.positions = [];
  data.indices = [];
  for (const road of corridors) {
    let travelled = 0;
    for (let i=1; i<road.length; i++) {
      const a=road[i-1], b=road[i];
      const length=distance(a.centre,b.centre);
      const slices=Math.max(1,Math.ceil(length/1.4));
      for (let j=0; j<slices; j++) {
        const t0=j/slices,t1=(j+1)/slices;
        const midway=lerp(a.centre,b.centre,(t0+t1)/2);
        const join = corridors.some(other => other!==road && other.some(section=>distance(section.centre,midway)<6.7));
        if (join || travelled + length*t0 < 4 || i >= road.length-1) continue;
        if ((travelled+length*t0)%7.8 < 2.65) {
          strip(data,lerp(a.centre,b.centre,t0),lerp(a.centre,b.centre,t1),.12,navigation);
        }
        for (const edge of [0,1]) {
          const from=lerp(a.edges[edge],a.centre,.13),to=lerp(b.edges[edge],b.centre,.13);
          strip(data,lerp(from,to,t0),lerp(from,to,t1),.10,navigation);
        }
      }
      travelled+=length;
    }
  }
  for (const junction of junctions) for (const stop of junction.approaches) {
    const lane=laneAt(stop.road,stop.line,stop.direction);
    const half=stop.road.narrow ? lane.width*.40 : lane.width*.213;
    strip(data,[lane.x-lane.dz*half,-lane.z-lane.dx*half],
      [lane.x+lane.dz*half,-lane.z+lane.dx*half],.28,navigation);
  }
  data.normals=[];
  VertexData.ComputeNormals(data.positions,data.indices,data.normals);
  const paint = new Mesh("Coastal street paint",scene);
  data.applyToMesh(paint);
  paint.material=makePbr(scene,"Weathered ivory road paint",[.66,.65,.53],.89);
  paint.material.backFaceCulling=false;
  paint.isPickable=false;
  paint.receiveShadows=true;
  paint.freezeWorldMatrix();
  return paint;
}

export function makeRouteChevrons(scene, navigation) {
  const model = new Mesh("Route chevron",scene);
  const data = new VertexData();
  data.positions = [-.50,0,-.22, 0,0,.46, .50,0,-.22, .27,0,-.31, 0,0,.07, -.27,0,-.31];
  data.indices = [0,1,4,0,4,5,1,2,3,1,3,4];
  data.normals = [];
  VertexData.ComputeNormals(data.positions,data.indices,data.normals);
  data.applyToMesh(model);
  model.material = makePbr(scene,"Route paint",[.79,.54,.20],.85);
  model.material.emissiveColor.set(.24,.13,.04);
  model.material.backFaceCulling = false;
  model.isPickable=false;
  const marks=[model,...Array.from({length:5},(_,i)=>model.createInstance("Route chevron "+i))];
  for(const mark of marks) mark.isPickable=false;
  const place = (path, start) => {
    for (const [index,mark] of marks.entries()) {
      const at=start+index;
      const from=path[at], to=path[at+1];
      if (!from || !to || distance(from,to)<2) {
        mark.setEnabled(false);
        continue;
      }
      const [x,north]=centre(from,to);
      const y=navigation.roadHeight(x,-north);
      if (y===null) {
        mark.setEnabled(false);
        continue;
      }
      mark.position.set(x,y+.055,-north);
      mark.rotation.y=Math.atan2(to[0]-from[0],from[1]-to[1]);
      mark.setEnabled(true);
    }
  };
  place([],0);
  return place;
}
