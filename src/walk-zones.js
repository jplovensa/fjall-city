import { cityHarborBounds, islandPierBounds } from "./harbor-sites.js";
import { cliffGardenContains, ribbonRailTriangles } from "./ribbon-walk.js";
import { bridgeBounds, civicBounds } from "./district-sites.js";
import { coastalBounds, coastalOrigin } from "./coastal-estate-site.js";
import { isReplacedEstateFitting } from "./ribbon-estate-plans.js";
import { podBounds } from "./drop-pod-site.js";
import zones from "./walk-zones.json" with { type: "json" };
import { showroomSites } from "./showroom-sites.js";
import { TriangleSurface } from "./navigation.js";

const podZone = { bounds: podBounds, siteFloor: true, minHeight: 4.95 };
const builtZones = {
  "drop-pods":podZone, hall:{bounds:civicBounds,siteFloor:true},
  bridge:{bounds:bridgeBounds,siteFloor:true}, harbor:{bounds:cityHarborBounds,siteFloor:true},
  "coastal-estate":{bounds:[coastalBounds[0],coastalBounds[1],islandPierBounds[2],coastalBounds[3]],detailedWalls:true,origin:coastalOrigin,minHeight:1.8},
};
const getZone = id => builtZones[id] ?? zones[id];
export const usesSiteFloor = id => getZone(id).siteFloor === true;

const CELL = 2.5;
const FOOT = .32;
const HEAD = 1.62;
const RADIUS = .23;
const STEP_UP = .38;
const STEP_DOWN = .49;

function gridKey(x, north) {
  return Math.floor(x / CELL) + Math.floor(north / CELL) * 65536;
}

function clipAtHeight(vertices, level, side) {
  const next = [];
  let previous = vertices[vertices.length - 1];
  for (const current of vertices) {
    const a = (previous[2] - level) * side;
    const b = (current[2] - level) * side;
    if ((a < 0) !== (b < 0)) {
      const fraction = a / (a - b);
      next.push([
        previous[0] + (current[0] - previous[0]) * fraction,
        previous[1] + (current[1] - previous[1]) * fraction,
        level,
      ]);
    }
    if (b >= 0) next.push(current);
    previous = current;
  }
  return next;
}

function overlapsCircle(vertices, x, north, radius) {
  let inside = false, area = 0;
  for (let i = 0; i < vertices.length; i++) {
    const [ax, ay] = vertices[i];
    const [bx, by] = vertices[(i + 1) % vertices.length];
    const dx = bx - ax, dy = by - ay;
    area += ax * by - bx * ay;
    const square = dx * dx + dy * dy;
    const t = square ? Math.max(0, Math.min(1, ((x - ax) * dx + (north - ay) * dy) / square)) : 0;
    if ((x - ax - dx * t) ** 2 + (north - ay - dy * t) ** 2 < radius ** 2) return true;
    if ((ay > north) !== (by > north) && x < ax + dx * (north - ay) / dy) inside = !inside;
  }
  return inside && Math.abs(area) > 1e-5;
}

class WalkWalls {
  constructor(triangles, skip) {
    this.cells = new Map();
    for (let i = 0; i < triangles.length; i += 9) {
      const vertices = [0, 3, 6].map((offset) => triangles.subarray(i + offset, i + offset + 3));
      if(skip?.(vertices))continue;
      const lo = [0, 1, 2].map((axis) => Math.min(...vertices.map((p) => p[axis])));
      const hi = [0, 1, 2].map((axis) => Math.max(...vertices.map((p) => p[axis])));
      const item = { lo, hi, vertices };
      for (let x = Math.floor((lo[0] - RADIUS) / CELL); x <= Math.floor((hi[0] + RADIUS) / CELL); x++) {
        for (let y = Math.floor((lo[1] - RADIUS) / CELL); y <= Math.floor((hi[1] + RADIUS) / CELL); y++) {
          const key = x + y * 65536;
          if (!this.cells.has(key)) this.cells.set(key, []);
          this.cells.get(key).push(item);
        }
      }
    }
  }

  hits(x, north, feet) {
    const triangles = this.cells.get(gridKey(x, north));
    if (!triangles) return false;
    const bottom = feet + FOOT, top = feet + HEAD;
    for (const { lo, hi, vertices } of triangles) {
      if (hi[2] < bottom || lo[2] > top || hi[0] + RADIUS < x || lo[0] - RADIUS > x ||
          hi[1] + RADIUS < north || lo[1] - RADIUS > north) continue;
      let poly = lo[2] < bottom ? clipAtHeight(vertices, bottom, 1) : vertices;
      if (!poly.length) continue;
      if (hi[2] > top) poly = clipAtHeight(poly, top, -1);
      if (poly.length && overlapsCircle(poly, x, north, RADIUS)) return true;
    }
    return false;
  }
}

export class WalkZone {
  constructor(city, id, buffer = null, coastalTerrain) {
    if(id==="coastal-hills")id="coastal-estate";
    this.city = city;
    const config = getZone(id);
    this.district = id === "drop-pods" ? {floor:city.podFloor,blocks:city.podBlocks} : city.districts[id];
    this.bounds = config.bounds;
    this.pier = id === "coastal-estate" ? city.islandPier : undefined;
    if(this.pier){
      this.hillWalls=city.districts["coastal-hills"].blocks;
      this.ribbonRails=new WalkWalls(Float32Array.from(ribbonRailTriangles));
      this.coastalTerrain=coastalTerrain;
    }
    this.detailedWalls = config.detailedWalls;
    this.pool = config.pool;
    this.minHeight = config.minHeight ?? -Infinity;
    this.plot = showroomSites[id]?.plots[0];
    this.siteFloor = config.siteFloor;
    this.origin = config.origin ?? [0,0,0];
    if (buffer) {
      const [floorCount, wallCount] = new Uint32Array(buffer, 0, 2);
      const data = Float32Array.from(new Int16Array(buffer, 8), (value) => value / 100);
      this.floors = new TriangleSurface(data.subarray(0, floorCount), 3);
      const [east,elevation,south]=this.origin;
      const skip=this.pier ? ([a,b,c])=>isReplacedEstateFitting([
        east+(a[0]+b[0]+c[0])/3,elevation+(a[2]+b[2]+c[2])/3,south-(a[1]+b[1]+c[1])/3,
      ],undefined,elevation+Math.max(a[2],b[2],c[2])) : undefined;
      this.walls = new WalkWalls(data.subarray(floorCount, floorCount + wallCount),skip);
    }
  }

  ground(x, z, ceiling) {
    if (this.district) return this.district.floor.height(x, -z, ceiling);
    const scene = this.city.walkHeight(x, z, ceiling);
    if (this.siteFloor) return scene;
    const [east,elevation,south] = this.origin;
    let local = this.floors.height(x-east, south-z, ceiling-elevation);
    if(local!==null&&this.coastalTerrain&&cliffGardenContains(x,z)){
      // The authored walk data includes both suites and pre-excavation
      // ground. Ignore the removed ground layer and retain the actual slabs.
      const soil=this.coastalTerrain(x,z);
      if(soil>4.04&&Math.abs(local+elevation-soil)<.024)
        local=this.floors.height(x-east,south-z,soil-elevation-.025);
    }
    const model = local === null ? null : local+elevation;
    if (scene === null) return model;
    return model === null ? scene : Math.max(scene, model);
  }

  sample(x, z, height, { up = STEP_UP, down = STEP_DOWN } = {}) {
    const [x0, z0, x1, z1] = this.bounds;
    if (x < x0 + RADIUS || x > x1 - RADIUS || z < z0 + RADIUS || z > z1 - RADIUS) return null;
    if (this.pool) {
      const [east, , south, yaw] = this.plot;
      const dx = x - east, dz = z - south;
      const localX = Math.cos(yaw) * dx - Math.sin(yaw) * dz;
      const localZ = Math.sin(yaw) * dx + Math.cos(yaw) * dz;
      const [left, right, front, back] = this.pool;
      if (localX > left && localX < right && localZ > front && localZ < back) return null;
    }
    const floor = this.ground(x, z, height + up);
    if (floor === null || floor < Math.max(this.minHeight, height - down) ||
        (!this.detailedWalls && this.city.blocksWalking(x, floor, z, RADIUS, this.district?.blocks)) ||
        (this.pier && this.city.blocksWalking(x, floor, z, RADIUS, this.pier.blocks)) ||
        (this.hillWalls && this.city.blocksWalking(x,floor,z,RADIUS,this.hillWalls)) ||
        this.ribbonRails?.hits(x,-z,floor) ||
        this.walls?.hits(x-this.origin[0], this.origin[2]-z, floor-this.origin[1])) return null;
    return floor;
  }

  start([x, height, z]) {
    for (const distance of [0, .4, .75, 1.2, 1.8, 2.6, 3.6]) {
      for (let k = 0; k < (distance ? 12 : 1); k++) {
        const angle = k * Math.PI / 6;
        const a = x + Math.sin(angle) * distance;
        const b = z + Math.cos(angle) * distance;
        const ground = this.sample(a, b, height, { up: .53, down: 1.05 });
        if (ground !== null) return { x: a, y: ground, z: b };
      }
    }
    throw new Error("No walkable start inside this viewpoint.");
  }
}

export function makeWalkLoader(city, assetRoot, coastalTerrain) {
  const loaded = new Map();
  return (id) => {
    if(id==="coastal-hills")id="coastal-estate";
    if (!loaded.has(id)) {
      const promise = usesSiteFloor(id) ? Promise.resolve(new WalkZone(city, id))
        : fetch(assetRoot + "walk/" + id + ".bin" + (id === "veil" ? "?v=furnished-veil" : "?v=furnished-collection"))
          .then((response) => {
            if (!response.ok) throw new Error("Couldn’t load the walkable area.");
            return response.arrayBuffer();
          })
          .then((buffer) => new WalkZone(city, id, buffer, coastalTerrain));
      loaded.set(id, promise);
      promise.catch(() => loaded.delete(id));
    }
    return loaded.get(id);
  };
}
