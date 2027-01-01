export const streetPlaces = [
  { id: "hall", name: "Fjäll Hall", area: "Civic Quarter", point: [38, -22], visit: "hall" },
  { id: "factory", name: "GX-100 Factory", area: "Arrival Boulevard", point: [148, -164], visit: "factory" },
  { id: "harbor", name: "Harbour Bend", area: "Waterfront", point: [42, 80], visit: "harbor" },
  { id: "solara", name: "Solara Tide", area: "Waterfront", point: [206, 91], visit: "solara" },
  { id: "forest", name: "Forest Sanctuary", area: "Forest Approach", point: [-183, -119], visit: "forest" },
  { id: "veil", name: "Veil of Light", area: "Signature Villa Lane", point: [18, -34], visit: "veil" },
];

export const roadDistance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const grid = 2;
const directions = [[2,0],[-2,0],[0,2],[0,-2],[2,2],[-2,2],[2,-2],[-2,-2]];
const keyOf = ([x, north]) => (x + 280) * 512 + north + 240;

function queue() {
  const nodes = [];
  return {
    get length() { return nodes.length; },
    push(node) {
      let i = nodes.length;
      nodes.push(node);
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (nodes[parent].score <= node.score) break;
        nodes[i] = nodes[parent];
        i = parent;
      }
      nodes[i] = node;
    },
    pop() {
      const best = nodes[0];
      const last = nodes.pop();
      if (!nodes.length) return best;
      let i = 0;
      while (2 * i + 1 < nodes.length) {
        let child = 2 * i + 1;
        if (child + 1 < nodes.length && nodes[child + 1].score < nodes[child].score) child++;
        if (last.score <= nodes[child].score) break;
        nodes[i] = nodes[child];
        i = child;
      }
      nodes[i] = last;
      return best;
    },
  };
}

export function makeStreetRouter(navigation) {
  const heights = new Map();
  const height = ([x,north]) => navigation.roadHeight(x,-north);
  function gridHeight(p) {
    const key = keyOf(p);
    if (!heights.has(key)) heights.set(key, height(p));
    return heights.get(key);
  }

  function clear(a, b) {
    const slices = Math.max(1, Math.ceil(roadDistance(a,b) / .7));
    let previous = height(a);
    if (previous === null) return false;
    for (let i = 1; i <= slices; i++) {
      const t = i / slices;
      const y = height([a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t]);
      if (y === null || Math.abs(y-previous) > .36) return false;
      previous = y;
    }
    return true;
  }

  function snap(point) {
    const [x,north] = point.map(v => Math.round(v / grid) * grid);
    let result, nearest = Infinity;
    for (let dx = -4; dx <= 4; dx += grid) {
      for (let dn = -4; dn <= 4; dn += grid) {
        const candidate = [x+dx,north+dn];
        const distance = roadDistance(point,candidate);
        if (distance < nearest && gridHeight(candidate) !== null && clear(point,candidate)) {
          nearest = distance;
          result = candidate;
        }
      }
    }
    return result;
  }

  return function route(from, to) {
    const start = snap(from), goal = snap(to);
    if (!start || !goal) return null;
    const pending = queue();
    const origin = { point:start, cost:0, score:roadDistance(start,goal) };
    const visited = new Map([[keyOf(start),0]]);
    pending.push(origin);
    while (pending.length) {
      const node = pending.pop();
      const [x,north] = node.point;
      if (node.cost > visited.get(keyOf(node.point))) continue;
      if (x === goal[0] && north === goal[1]) {
        const path = [to];
        for (let link = node; link; link = link.previous) path.push(link.point);
        path.push(from);
        path.reverse();
        // Refine within the collision surface and keep enough points for guidance.
        const result = [path[0]];
        for (let i=1; i<path.length;) {
          let next=Math.min(i+5,path.length-1);
          while (next>i && !clear(result.at(-1),path[next])) next--;
          if (roadDistance(result.at(-1),path[next]) > .05) result.push(path[next]);
          i=next+1;
        }
        return result;
      }
      for (const [dx,dn] of directions) {
        const point = [x+dx,north+dn];
        if (point[0] < -265 || point[0] > 245 || point[1] < -225 || point[1] > 145) continue;
        const key = keyOf(point);
        const cost = node.cost + Math.hypot(dx,dn);
        if ((visited.get(key) ?? Infinity) <= cost || gridHeight(point) === null || !clear(node.point,point)) continue;
        visited.set(key,cost);
        pending.push({point,cost,score:cost+roadDistance(point,goal),previous:node});
      }
    }
    return null;
  };
}
