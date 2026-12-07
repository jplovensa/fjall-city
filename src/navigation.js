import { cityPiers, hillDecks, cityPierBlocks, hillBlocks, islandPiers, islandPierBlocks } from "./harbor-sites.js";
import { pods, podTriangles, podWalls } from "./drop-pod-site.js";
import { campusObstacles, campusTriangles } from "./campus-site.js";
import { bridgeDecks, bridgeBlocks, civicDecks, civicBlocks, surface } from "./district-sites.js";
import { factoryTriangles, factoryObstacles } from "./factory-site.js";

// The binary uses Blender X/Y as the ground plane and Z as elevation.
const CELL = 12;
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
  constructor(buffer) {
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
    this.islandPier = {floor:new TriangleSurface(surface(islandPiers)),blocks:walkBlocks(islandPierBlocks)};
    this.campusFloor = new TriangleSurface(campusTriangles());
    const originalBlocks = new Float32Array(buffer, 12 + (drive + walk) * 4, blocks);
    const obstacles = [...factoryObstacles, ...campusObstacles].flatMap(([x0, y0, z0, x1, y1, z1]) => [x0, -z1, y0, x1, -z0, y1]);
    this.blocks = new Float32Array(blocks + obstacles.length);
    this.blocks.set(originalBlocks);
    this.blocks.set(obstacles, blocks);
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
