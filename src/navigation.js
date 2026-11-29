// The binary uses Blender X/Y as the ground plane and Z as elevation.
const CELL = 12;

class TriangleSurface {
  constructor(values) {
    this.values = values;
    this.cells = new Map();
    for (let i = 0; i < values.length; i += 9) {
      const minX = Math.floor(Math.min(values[i], values[i + 3], values[i + 6]) / CELL);
      const maxX = Math.floor(Math.max(values[i], values[i + 3], values[i + 6]) / CELL);
      const minY = Math.floor(Math.min(values[i + 1], values[i + 4], values[i + 7]) / CELL);
      const maxY = Math.floor(Math.max(values[i + 1], values[i + 4], values[i + 7]) / CELL);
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
    const candidates = this.cells.get(Math.floor(x / CELL) + 65536 * Math.floor(y / CELL));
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
    this.blocks = new Float32Array(buffer, 12 + (drive + walk) * 4, blocks);
  }

  roadHeight(x, z) {
    return this.roads.height(x, -z);
  }

  walkHeight(x, z, ceiling = Infinity) {
    const path = this.footpaths.height(x, -z, ceiling);
    const road = this.roads.height(x, -z, ceiling);
    if (path === null) return road;
    return road === null ? path : Math.max(path, road);
  }

  blocksWalking(x, height, z, radius = .25) {
    const y = -z;
    const b = this.blocks;
    for (let i = 0; i < b.length; i += 6) {
      if (x + radius > b[i] && x - radius < b[i + 3] &&
          y + radius > b[i + 1] && y - radius < b[i + 4] &&
          height + 1.5 > b[i + 2] && height + .2 < b[i + 5]) return true;
    }
    return false;
  }
}
