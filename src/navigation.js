import { cityPiers, hillDecks, cityPierBlocks, hillBlocks, islandPiers, islandPierBlocks } from "./harbor-sites.js";
import { ribbonFloors, ribbonObstacles } from "./ribbon-walk.js";
import { estateFurniture, furnitureBlocks } from "./ribbon-furniture-layout.js";
import { pods, podTriangles, podWalls } from "./drop-pod-site.js";
import { campus, campusObstacles, campusTriangles } from "./campus-site.js";
import { bridgeDecks, bridgeBlocks, civicDecks, civicBlocks, surface } from "./district-sites.js";
import { factoryTriangles, factoryObstacles } from "./factory-site.js";

// The binary uses Blender X/Y as the ground plane and Z as elevation.
const CELL = 12;
const hullRadius = .87;
const axleOffsets = [-1.23, 0, 1.23];
const keyAt = (x,z) => Math.floor(x/CELL) + 65536*Math.floor(z/CELL);
const walkBlocks = obstacles => Float32Array.from(obstacles.flatMap(
  ([x0,y0,z0,x1,y1,z1]) => [x0,-z1,y0,x1,-z0,y1]));

export class TriangleSurface {
  constructor(values, cell = CELL) {
    this.cell = cell;
    this.values = values;
    this.cells = new Map();
    for (let i = 0; i < values.length; i += 9) {
      const minX = Math.floor(Math.min(values[i], values[i + 3], values[i + 6]) / cell);
      const maxX = Math.floor(Math.max(values[i], values[i + 3], values[i + 6]) / cell);
      const minY = Math.floor(Math.min(values[i + 1], values[i + 4], values[i + 7]) / cell);
      const maxY = Math.floor(Math.max(values[i + 1], values[i + 4], values[i + 7]) / cell);
      for (let x = minX; x <= maxX; x++) {
        for (let y = minY; y <= maxY; y++) {
          const key = x + 65536 * y;
          if (!this.cells.has(key)) this.cells.set(key, []);
          this.cells.get(key).push(i);
        }
      }
    }
  }

  height(x, y, ceiling = Infinity) {
    const candidates = this.cells.get(Math.floor(x / this.cell) + 65536 * Math.floor(y / this.cell));
    if (!candidates) return null;
    let height = null;
    const p = this.values;
    for (const i of candidates) {
      const dx = x - p[i], dy = y - p[i + 1];
      const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1];
      const vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1];
      const det = ux * vy - uy * vx;
      if (Math.abs(det) < 1e-5) continue;
      const a = (dx * vy - dy * vx) / det;
      const b = (ux * dy - uy * dx) / det;
      if (a >= -.001 && b >= -.001 && a + b <= 1.001) {
        const h = p[i + 2] + a * (p[i + 5] - p[i + 2]) + b * (p[i + 8] - p[i + 2]);
        if (h <= ceiling && (height === null || h > height)) height = h;
      }
    }
    return height;
  }
}

export class CityNavigation {
  constructor(buffer, drivingWalls, trees = []) {
    const [drive, walk, blocks] = new Uint32Array(buffer, 0, 3);
    this.roads = new TriangleSurface(new Float32Array(buffer, 12, drive));
    this.footpaths = new TriangleSurface(new Float32Array(buffer, 12 + drive * 4, walk));
    this.factoryRoads = new TriangleSurface(factoryTriangles(true));
    this.factoryFloor = new TriangleSurface(factoryTriangles(false));
    this.podFloor = new TriangleSurface(podTriangles());
    this.podBlocks = Float32Array.from(pods.flatMap(podWalls).flatMap(([x0,y0,z0,x1,y1,z1]) => [x0,-z1,y0,x1,-z0,y1]));
    this.districts = Object.fromEntries(Object.entries({
      hall:[civicDecks,civicBlocks], bridge:[bridgeDecks,bridgeBlocks],
      harbor:[cityPiers,cityPierBlocks], "coastal-hills":[hillDecks,hillBlocks],
    }).map(([id,[decks,blocks]])=>[id,{floor:new TriangleSurface(surface(decks)),blocks:walkBlocks(blocks)}]));
    this.islandPier = {floor:new TriangleSurface(surface([...islandPiers,...ribbonFloors])),
      blocks:walkBlocks([...islandPierBlocks,...ribbonObstacles,...furnitureBlocks(estateFurniture)])};
    this.campusFloor = new TriangleSurface(campusTriangles());
    const originalBlocks = new Float32Array(buffer, 12 + (drive + walk) * 4, blocks);
    const obstacles = [...factoryObstacles, ...campusObstacles].flatMap(([x0, y0, z0, x1, y1, z1]) => [x0, -z1, y0, x1, -z0, y1]);
    this.blocks = new Float32Array(blocks + obstacles.length);
    this.blocks.set(originalBlocks);
    this.blocks.set(obstacles, blocks);
    this.vehicleCells = new Map();
    // The glazed pedestrian entries are wider than a car but are not driveways.
    const vehicleEntries=[["office",1],["studio",1],["lab",1],["lab",-1]].map(([id,side])=>{
      const [x,y,z]=campus[id].origin, [width,depth]=campus[id].size;
      const front=z+side*depth*.5;
      return [x-width*.5,y-.24,front-.15,x+width*.5,y+2.7,front+.15];
    });
    const extras = [this.podBlocks, ...Object.values(this.districts).map(district=>district.blocks)];
    for (const boxes of [Float32Array.from(obstacles),walkBlocks(vehicleEntries),...extras]) {
      for (let i=0;i<boxes.length;i+=6) {
        const [x0,n0,y0,x1,n1,y1]=boxes.subarray(i,i+6);
        this.indexVehicleObstacle({x0,z0:-n1,x1,z1:-n0,y0,y1});
      }
    }
    this.addVehicleTrees(trees);
    if (drivingWalls) {
      const input=new Int16Array(drivingWalls);
      for (let i=0;i<input.length;i+=6) {
        const [ax,az,bx,bz,y0,y1]=Array.from(input.subarray(i,i+6),value=>value*.1);
        const dx=bx-ax,dz=bz-az,squared=dx*dx+dz*dz;
        if (!squared) continue;
        this.indexVehicleObstacle({
          x0:Math.min(ax,bx),z0:Math.min(az,bz),x1:Math.max(ax,bx),z1:Math.max(az,bz),y0,y1,
          ax,az,dx,dz,squared,
        });
      }
    }
  }

  addVehicleTrees(trees) {
    for (const {x,y,z,trunkRadius:r} of trees) {
      this.indexVehicleObstacle({x0:x-r,z0:z-r,x1:x+r,z1:z+r,y0:y-.35,y1:y+2.05,
        ax:x,az:z,r,kind:"tree"});
    }
  }

  roadHeight(x, z) {
    const road = this.roads.height(x, -z);
    const apron = this.factoryRoads.height(x, -z);
    if (road === null) return apron;
    return apron === null ? road : Math.max(apron, road);
  }

  walkHeight(x, z, ceiling = Infinity) {
    for (const {floor} of Object.values(this.districts)) {
      const height = floor.height(x, -z, ceiling);
      if (height !== null) return height;
    }
    const landing = this.islandPier.floor.height(x, -z, ceiling);
    if (landing !== null) return landing;
    const pods = this.podFloor.height(x, -z, ceiling);
    if (pods !== null) return pods;
    const campus = this.campusFloor.height(x, -z, ceiling);
    if (campus !== null) return campus;
    const floor = this.factoryFloor.height(x, -z, ceiling);
    if (floor !== null) return floor;
    const path = this.footpaths.height(x, -z, ceiling);
    const road = this.roads.height(x, -z, ceiling);
    if (path === null) return road;
    return road === null ? path : Math.max(path, road);
  }

  vehicleGround(x,z,ceiling) {
    if (Math.abs(x)>=277 || Math.abs(z)>=257) return null;
    const street=this.roadHeight(x,z);
    const road=street!==null && street<=ceiling ? street : null;
    const ground=this.walkHeight(x,z,ceiling);
    const floor=ground===null ? road : road===null ? ground : Math.max(road,ground);
    return floor!==null && floor>.45 ? floor : null;
  }

  indexVehicleObstacle(obstacle) {
    const { x0,z0,x1,z1 }=obstacle;
    for (let col=Math.floor((x0-hullRadius)/CELL);col<=Math.floor((x1+hullRadius)/CELL);col++) {
      for (let row=Math.floor((z0-hullRadius)/CELL);row<=Math.floor((z1+hullRadius)/CELL);row++) {
        const key=col+65536*row;
        if (!this.vehicleCells.has(key)) this.vehicleCells.set(key,[]);
        this.vehicleCells.get(key).push(obstacle);
      }
    }
  }

  vehicleContact(x,y,z,yaw,fromX=x,fromZ=z,fromYaw=yaw) {
    const sin=Math.sin(yaw), cos=Math.cos(yaw);
    const oldSin=Math.sin(fromYaw), oldCos=Math.cos(fromYaw);
    let hit;
    for (const axle of axleOffsets) {
      const px=x+sin*axle,pz=z+cos*axle;
      const items=this.vehicleCells.get(keyAt(px,pz));
      if (!items) continue;
      for (const wall of items) {
        if (wall.y1<y+.32 || wall.y0>y+1.39 || px<wall.x0-hullRadius || px>wall.x1+hullRadius
            || pz<wall.z0-hullRadius || pz>wall.z1+hullRadius) continue;
        const depth=shapeContact(wall,px,pz);
        if (depth>=hullRadius || (hit && depth>=hit.depth)) continue;
        const previous=shapeContact(wall,fromX+oldSin*axle,fromZ+oldCos*axle);
        // Permit escape after clipping a corner, or when nudged against a wall by a peer.
        if (depth>previous+1e-5) continue;
        const normal=depth<=.00001 ? shapeContact(wall,fromX+oldSin*axle,fromZ+oldCos*axle,true)
          : shapeContact(wall,px,pz,true);
        hit={...normal,depth,axle,kind:wall.kind ?? "structure"};
      }
    }
    return hit;
  }

  pedestrianContact(x,y,z,yaw,fromX=x,fromZ=z,fromYaw=yaw,extra=0) {
    if (!this.streetPeople) return false;
    const sin=Math.sin(yaw),cos=Math.cos(yaw);
    const oldSin=Math.sin(fromYaw),oldCos=Math.cos(fromYaw);
    const radius=hullRadius+.31+extra;
    let blocked=false;
    this.streetPeople(({x:px,y:py,z:pz},offset)=>{
      if (blocked || Math.abs(py-offset-y)>1.14 || Math.abs(px-x)>4.2+extra ||
          Math.abs(pz-z)>4.2+extra) return;
      const distance=(cx,cz,fx,fz)=>{
        const dx=px-cx,dz=pz-cz;
        const at=Math.max(-1.23,Math.min(1.23,dx*fx+dz*fz));
        return (dx-at*fx)**2+(dz-at*fz)**2;
      };
      const now=distance(x,z,sin,cos);
      blocked=now<radius*radius && now<=distance(fromX,fromZ,oldSin,oldCos)+1e-5;
    });
    return blocked;
  }

  vehicleBlocked(...args) {
    return Boolean(this.vehicleContact(...args));
  }

  blocksWalking(x, height, z, radius = .25, blocks = this.blocks) {
    const y = -z;
    const b = blocks;
    for (let i = 0; i < b.length; i += 6) {
      if (x + radius > b[i] && x - radius < b[i + 3] &&
          y + radius > b[i + 1] && y - radius < b[i + 4] &&
          height + 1.5 > b[i + 2] && height + .2 < b[i + 5]) return true;
    }
    return false;
  }
}

function shapeContact(wall,x,z,normal=false) {
  if (wall.r) {
    const dx=x-wall.ax,dz=z-wall.az,distance=Math.hypot(dx,dz);
    return normal ? {nx:distance?dx/distance:1,nz:distance?dz/distance:0} : distance-wall.r;
  }
  if (wall.squared) {
    const dx=x-wall.ax,dz=z-wall.az;
    const progress=Math.max(0,Math.min(1,(dx*wall.dx+dz*wall.dz)/wall.squared));
    const rx=dx-wall.dx*progress,rz=dz-wall.dz*progress;
    const distance=Math.hypot(rx,rz);
    if (!normal) return distance;
    if (distance>1e-6) return {nx:rx/distance,nz:rz/distance};
    const tangent=Math.sqrt(wall.squared);
    return {nx:-wall.dz/tangent,nz:wall.dx/tangent};
  }
  const dx=x-Math.max(wall.x0,Math.min(wall.x1,x));
  const dz=z-Math.max(wall.z0,Math.min(wall.z1,z));
  const distance=Math.hypot(dx,dz);
  if (distance) return normal ? {nx:dx/distance,nz:dz/distance} : distance;
  const west=x-wall.x0, east=wall.x1-x, south=z-wall.z0, north=wall.z1-z;
  const closest=Math.min(west,east,south,north);
  if (!normal) return -closest;
  if (closest===west) return {nx:-1,nz:0};
  if (closest===east) return {nx:1,nz:0};
  return {nx:0,nz:closest===south?-1:1};
}

export function selectRepairPoint(route,navigation,car,isFree) {
  const truckOffset=6.75;
  let nearest, best=Infinity;
  for (const leg of route) {
    for (let i=0;i+1<leg.length;i++) {
      const point=leg[i], toward=leg[i+1], [x,north]=point;
      const range=Math.hypot(x-car.x,north+car.z);
      if (range>=best) continue;
      const yaw=Math.atan2(toward[0]-x,north-toward[1]);
      const dx=Math.sin(yaw),dz=Math.cos(yaw);
      const floor=navigation.roadHeight(x,-north);
      if (floor===null || !isFree(x,-north) || navigation.vehicleBlocked(x,floor,-north,yaw)) continue;
      let clear=true;
      for (const distance of [3,5,truckOffset,truckOffset+2.8]) {
        const a=x+dx*distance,b=-north+dz*distance;
        const height=navigation.roadHeight(a,b);
        if (height===null || Math.abs(height-floor)>1.15 || !isFree(a,b) || navigation.vehicleBlocked(a,height,b,yaw)) {
          clear=false;
          break;
        }
      }
      if (clear) {
        nearest={point,toward,yaw,x:x+dx*truckOffset,z:-north+dz*truckOffset};
        best=range;
      }
    }
  }
  return nearest;
}
