// Build route hints from the same collision surfaces the walkthrough uses.
import { readFileSync, writeFileSync } from "node:fs";
import { CityNavigation } from "../src/navigation.js";
import { WalkZone, usesSiteFloor } from "../src/walk-zones.js";
import { buildingJobs } from "../src/building-jobs.js";

const asset = name => Uint8Array.from(readFileSync(new URL("../public/assets/" + name, import.meta.url))).buffer;
const city = new CityNavigation(asset("navigation.bin"));
const zones = new Map();
const width = .24;
const point = ({x, y, z}) => [x, y, z];

function clear(zone, from, to) {
  const distance = Math.hypot(from[0] - to[0], from[2] - to[2]);
  const count = Math.max(1, Math.ceil(distance / .11));
  let y = from[1];
  for (let i = 1; i <= count; i++) {
    y = zone.sample(from[0] + (to[0] - from[0]) * i / count, from[2] + (to[2] - from[2]) * i / count, y);
    if (y === null) return false;
  }
  return Math.abs(y - to[1]) < .30;
}

function findPath(zone, from, to) {
  const distance = p => Math.hypot(p[0] - to[0], p[2] - to[2]);
  const score = n => n.cost + distance(n.p);
  const todo = [{ p: from, i: 0, j: 0, cost: 0, parent: null }];
  const seen = new Set();
  while (todo.length) {
    todo.sort((a, b) => score(b) - score(a));
    const node = todo.pop();
    const {p, i, j} = node;
    const key = [i,j,Math.round(p[1]*4)].join(",");
    if (seen.has(key)) continue;
    seen.add(key);
    if (distance(p) < .76 && clear(zone, p, to)) {
      const back = [to];
      for (let link = node; link; link = link.parent) back.push(link.p);
      const path = back.reverse();
      const short = [from];
      for (let k = 1; k < path.length;) {
        let next = path.length - 1;
        while (next > k && !clear(zone, short.at(-1), path[next])) next--;
        short.push(path[next]);
        k = next + 1;
      }
      return short.map(coords => coords.map(v => +v.toFixed(4)));
    }
    for (const [dx,dz] of [[0,1],[0,-1],[1,0],[-1,0],[1,1],[-1,-1],[1,-1],[-1,1]]) {
      const x = from[0] + (i + dx) * width, z = from[2] + (j + dz) * width;
      const y = zone.sample(x,z,p[1]);
      if (y === null || !clear(zone,p,[x,y,z])) continue;
      const nextKey = [i+dx,j+dz,Math.round(y*4)].join(",");
      if (!seen.has(nextKey)) todo.push({p:[x,y,z],i:i+dx,j:j+dz,cost:node.cost+Math.hypot(dx,dz)*width,parent:node});
    }
  }
  return null;
}

const routes={};
let failures=0;
for (const job of buildingJobs) {
  const id=job.spawn.zone;
  if (!zones.has(id)) zones.set(id,new WalkZone(city,id,usesSiteFloor(id)?null:asset("walk/"+id+".bin")));
  const zone=zones.get(id);
  const resolved=[job.spawn,...job.steps].map(entry=>point(zone.start(entry.feet)));
  const paths={};
  for (let stage=-1;stage<job.steps.length-1;stage++) {
    const destinations = new Set([stage+1, ...(job.steps[stage]?.options ?? []).map(o=>o.next ?? stage+1)]);
    for (const next of destinations) {
      const path=findPath(zone,resolved[stage+1],resolved[next+1]);
      if (!path) {
        failures++;
        console.error(job.id,stage,next,resolved[stage+1],resolved[next+1]);
      } else paths[stage+":"+next]=path;
    }
  }
  routes[job.id]=paths;
}
if (failures) process.exitCode=1;
else writeFileSync(new URL("../src/job-routes.json",import.meta.url),
  "{\n" + Object.entries(routes).map(([id, paths]) => "  "+JSON.stringify(id)+": "+JSON.stringify(paths)).join(",\n")+"\n}\n");
