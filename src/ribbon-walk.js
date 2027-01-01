import { hillWalkSurfaces, pathDeck } from "./harbor-sites.js";

// Surveyed in metres against the estate GLB. Stations run from the landward
// pier ramp to the south opening in the Lagoon Terrace guardrail.
export const ribbonWalkStations = [
  [121.25,5.808,-294,2.25],[117.7,5.86,-294,2.35],
  [114.5,5.93,-294,2.94],[111.8,6.02,-293.77,1.62],
  [108.45,7.20,-293.29],[104.2,7.99,-293.52],[99.6,7.99,-293.52],
  [95.05,7.77,-293.92],[90.35,7.63,-293.45],[85.55,7.45,-291.61],
  [82.70,7.49,-290.48],[78.00,7.49,-290.48],[74.85,7.49,-290.08],
  [71.15,7.45,-290.15],[66.9,7.37,-290.66],[62.4,7.32,-291.67],
  [58.3,7.30,-293.45],[54.0,7.51,-295.37],[49.65,8.55,-296.39,1.25],
  [45.73,8.55,-296.45,1.00],
];
export const ribbonWalk = pathDeck(ribbonWalkStations,1.50);
export const ribbonWalkSteps = quad => hillWalkSurfaces(quad,.177);
export const lagoonEntry = [-297.62,-295.36];

const deck = (x0,x1,z0,z1,y) => [[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]];
export const ribbonOverlooks = [
  {label:"Estate Overlook",deck:deck(99.68,104.12,-299.66,-294.94,7.99),open:2,
    feet:[102.1,7.99,-297.5],eye:[106.8,11,-301.7],target:[70,13,-362],
    description:"A sheltered seat looking across the gardens to the curved Ribbon Estate."},
  {label:"Bay Lookout",deck:deck(78.05,82.66,-289.04,-283.32,7.49),open:0,
    feet:[80.2,7.49,-286.9],eye:[77,10.25,-287.5],target:[112,4,-268],
    description:"Pause above the lagoon and watch the ferry cross back to Fjäll Harbor."},
];
export const ribbonFloors = [...ribbonWalk.flatMap(ribbonWalkSteps),...ribbonOverlooks.map(view=>view.deck)];
export const ribbonEdges = [
  ...ribbonWalk.flatMap((q,i)=>{
    const edges=[];
    if(i!==10)edges.push([q[0],q[1]]);
    if(i!==5)edges.push([q[3],q[2]]);
    return edges;
  }),
  ...ribbonOverlooks.flatMap(({deck,open})=>deck.flatMap((a,i)=>i===open?[]:[[a,deck[(i+1)%4]]])),
];

export const ribbonSeats = [
  {x:103.37,y:7.99,z:-297.35,angle:-Math.PI/2},
  {x:78.83,y:7.49,z:-286.63,angle:Math.PI/2},
];
export const ribbonEntry = {x:115.76,y:5.92,z:-294.04};
export const ribbonEntryPosts = [-1.51,1.51].flatMap(x=>[-2.12,2.12].map(z=>[x,z]));
export const ribbonEntryPots = [-1.74,1.74].map(z=>[1.07,z]);
export const ribbonPlaques = [
  [102.80,7.99,-298.95,"Estate Overlook","Coastal Ribbon Estate"],
  [79.0,7.49,-283.95,"Bay Lookout","Lagoon and ferry crossing"],
];
export const ribbonObstacles = [
  ...ribbonSeats.map(({x,y,z})=>[x-.36,y,z-1.13,x+.36,y+1.02,z+1.13]),
  ...ribbonPlaques.map(([x,y,z])=>[x-.695,y,z-.115,x+.695,y+1.56,z+.115]),
  ...[...ribbonEntryPosts,...ribbonEntryPots].map(([a,b],i)=>{
    const r=i<4?.085:.38;
    const {x,y,z}=ribbonEntry;
    return [x+a-r,y,z+b-r,x+a+r,y+(i<4?2.99:.70),z+b+r];
  }),
];

export const ribbonRailTriangles = ribbonEdges.flatMap(([a,b])=>{
  const point=([x,y,z],offset)=>[x,-z,y+offset];
  const a0=point(a,.21),a1=point(a,1.09),b0=point(b,.21),b1=point(b,1.09);
  return [...a0,...b0,...b1,...a0,...b1,...a1];
});

const excavation = [[43.51,-424.30],[48.17,-424.25],[67.69,-425.76],[72.15,-428.11],
  [74.68,-432.51],[75.13,-437.25],[74.04,-440.25],[30.73,-440.25],[31.29,-434.70],
  [33.42,-430.96],[37.38,-427.34]];
export const cliffGardenPlanes=excavation.map(([a,b],i)=>{
  const [x,z]=excavation[(i+1)%excavation.length];
  const dx=x-a,dz=z-b;
  return point=>-(dx*(point[2]-b)-dz*(point[0]-a))/Math.hypot(dx,dz);
});

export function cliffGardenContains(x,z){
  const point=[x,0,z];
  return cliffGardenPlanes.every(distance=>distance(point)>=-.00001);
}
