import { onDropPodSite } from "./drop-pod-site.js";
import { blocksPlanting } from "./collection-clearance.js";
import { onFactorySite } from "./factory-site.js";

// The original sanctuary used a single faceted canopy mesh. Keep the
// entrance, pool terrace and near pavilion camera clear when replanting.
const sanctuaryTrees = [
  [-181,10.50,98,5.2,0], [-177,10.81,91,6.2,0], [-172,10.40,76,6.7,0],
  [-172,10.57,61,6.1,0], [-166,10.44,56,5.4,0], [-163,10.47,86,5.6,0],
  [-164,10.45,95,5.3,0], [-170,10.48,101,5.6,0], [-153,10.50,63,5.9,0],
  [-146,10.50,62,5.8,0], [-142,10.54,58,5.0,0], [-135,10.68,57,6.2,0],
  [-136,11.02,65,5.0,0], [-128,10.63,71,6.1,0], [-128,10.50,77,5.7,0],
  [-127,10.72,85,5.2,0], [-119,10.49,93,5.8,0], [-133,10.40,104,5.3,0],
  [-150,10.74,102,5.4,0], [-121,10.50,67,5.9,0],
];

const dropPodPalms = [
  [-103,7.69,137,6.8,1], [-102,7.12,152,5.3,1], [-95,7.29,134,6.9,1],
  [-87,6.79,139,5.2,1], [-87,6.97,149,5.8,1], [-78,6.56,134,6.6,1],
  [-73,6.64,147,5.9,1], [-65,7.16,134,5.1,1], [-59,7.51,136,6.2,1],
  [-56,7.56,149,6.8,1], [-50,8.07,136,5.8,1], [-40,8.18,134,6.3,1],
  [-36,8.17,146,5.2,1], [-31,8.18,135,5.8,1], [-22,8.18,133,6.7,1],
  [-16,8.18,143,6.3,1], [-19,7.04,155,5.3,1], [-91,7.22,160,6.9,1],
  [-72,6.99,161,5.7,1], [-51,7.51,160,6.1,1], [-35,7.87,163,6,1],
];

function rng(seed) {
  let value = seed;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

export function placeCityTrees(planting,navigation) {
  const random = rng(771);
  const trees = [];
  for (const [x,y,z,height,kind] of [...planting.filter(([x,,z])=>!onDropPodSite(x,z)), ...sanctuaryTrees, ...dropPodPalms]) {
    if (onFactorySite(x,z) || blocksPlanting(x,z)) continue;
    const scale = kind ? height/3.54 : (height+1.54)/3.39;
    const width = scale*(kind?.83:.69)*(.82+random()*.43);
    const yaw = random()*Math.PI*2;
    const lean = (random()-.5)*(kind?.07:.11);
    const depth = width*(.88+random()*.24);
    const trunkRadius = Math.max(.14, (kind?.13:.18)*Math.max(width,depth));
    if (navigation) {
      // Move the few surveyed trunks on asphalt to the verge, using the same
      // position for the rendered tree and its collision cylinder.
      const road=navigation.roadHeight(x,z);
      if (road!==null && Math.abs(road-y)<.85) {
        let verge;
        for(let d=1.5;d<=7.5 && !verge;d+=.65) {
          for(let i=0;i<16;i++) {
            const angle=yaw+i*Math.PI/8,a=x+Math.cos(angle)*d,b=z+Math.sin(angle)*d;
            const ground=navigation.walkHeight(a,b,y+.75);
            const clear=ground!==null && Math.abs(ground-y)<1.25 && !onFactorySite(a,b) &&
              !blocksPlanting(a,b) && !navigation.vehicleBlocked(a,ground,b,yaw) &&
              [[0,0],[.63,0],[-.63,0],[0,.63],[0,-.63]].every(([u,v])=>navigation.roadHeight(a+u,b+v)===null);
            if (clear) { verge={x:a,y:ground-.056,z:b}; break; }
          }
        }
        if (verge) trees.push({...verge,kind,scale,width,depth,yaw,lean,trunkRadius});
        continue;
      }
    }
    trees.push({x,y:y-.056,z,kind,scale,width,depth,yaw,lean,trunkRadius});
  }
  return trees;
}
