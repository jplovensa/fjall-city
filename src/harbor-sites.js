export const cityHarbor = {id:"harbor", title:"Fjäll Harbor", berth:[1.10,0,-189], feet:[-9,3.48,-184]};
export const islandHarbor = {id:"coastal-estate", title:"Ribbon Pier", berth:[152.8,0,-293], feet:[145,3.36,-294]};

const deck = (x0,x1,z0,z1,a,b=a) => [[x0,a,z0],[x1,b,z0],[x1,b,z1],[x0,a,z1]];
const ramp = (x0,x1,z0,z1,a,b) => [[x0,a,z0],[x1,a,z0],[x1,b,z1],[x0,b,z1]];
export const cityPiers = [
  ramp(-12,-6,-173,-159.4,3.48,4.13),
  deck(-12,-6,-180,-173,3.48),
  deck(-15.5,-2.5,-195,-180,3.48),
];
export const islandPiers = [
  deck(121,133,-297,-291,5.82,3.36),
  deck(133,140,-297,-291,3.36),
  deck(140,149.45,-302,-286,3.36),
];
export const cityHarborBounds = [-15.5,-195,-2.5,-159.4];
export const islandPierBounds = [120,-302,150,-285];
export const cityPierBlocks = [
  [-15.5,3.48,-195,-15.34,5,-180],[-2.65,3.48,-195,-2.5,5,-180],
  [-15.5,3.48,-195,-2.5,5,-194.85],
  [-15.5,3.48,-180.16,-12,5,-179.98],[-6,3.48,-180.16,-2.5,5,-179.98],
  [-14.6,3.48,-193,-12.8,4.56,-180.5],
];
export const islandPierBlocks = [
  [149.29,3.36,-302,149.45,5,-286],
  [140,3.36,-302,149.45,5,-301.84],[140,3.36,-286.16,149.45,5,-286],
  [143,3.36,-290,148.5,4.45,-287.3],
];
export const ferryRoute = [
  cityHarbor.berth,[1.10,0,-205],[5,0,-222],[38,0,-240],
  [91,0,-249],[141,0,-262],[152.8,0,-278],islandHarbor.berth,
];

export const harborViews = [
  {label:"Harbor approach",eye:[21,16,-175],target:[-8,3.9,-184],feet:[-8.8,3.87,-165]},
  {label:"Departure pier",eye:[15,11,-203],target:[-5,3.2,-187],feet:cityHarbor.feet},
];
export const ribbonPierView = {label:"Ribbon Pier",eye:[162,13,-303],target:[140,3.55,-293],feet:islandHarbor.feet,
  description:"The ferry lands at Ribbon Pier on the east shore. Walk ashore or head up to the hillside villas."};

export const hills = [
  {title:"Crest Villa", x:-111,z:-328,y:31.25,style:"crest", footings:[27.2,26.1,29.2,27.8]},
  {title:"Contour Villa",x:-78,z:-315,y:28.25,style:"contour",footings:[25,23.5,25.4,23.3]},
  {title:"Tideview Villa",x:-46,z:-306,y:24.15,style:"tideview",footings:[22.8,19.9,21,18.7]},
];
export const hillBounds = [-124,-338,-28,-289];

const trail = [
  [-111,31.25,-318],[-106,31.25,-315],[-96,30.25,-311],
  [-87,29.15,-306.6],[-78,28.25,-305],[-70,27.26,-301.5],
  [-60,25.25,-298],[-46,24.15,-296],[-35,23.24,-294],
];
// A continuous ribbon shares its edge coordinates between the renderer and collision.
function pathDeck(points,half) {
  const edges=points.map(([x,y,z],i)=>{
    const before=points[Math.max(0,i-1)],after=points[Math.min(points.length-1,i+1)];
    const dx=after[0]-before[0],dz=after[2]-before[2],length=Math.hypot(dx,dz);
    return [[x+dz/length*half,y,z-dx/length*half],[x-dz/length*half,y,z+dx/length*half]];
  });
  return edges.slice(1).map((p,i)=>[edges[i][0],p[0],p[1],edges[i][1]]);
}
export const hillTrailDecks=pathDeck(trail,1.33);
export const villaDecks=hills.map(({x,y,z})=>deck(x-6.6,x+10.2,z-6.5,z+6.5,y));
const accessDecks=hills.map(({x,y,z})=>deck(x-1.45,x+1.45,z+6.4,z+10.85,y));
export const hillDecks=[...villaDecks,...accessDecks,...hillTrailDecks];
export const hillBlocks=hills.flatMap(({x,y,z})=>[
  [x-6.35,y,z-5.7,x-6.13,y+3.4,z+5.75],
  [x+5.9,y,z-5.7,x+6.1,y+3.4,z+5.75],
  [x-6.23,y,z-5.8,x+6.03,y+3.4,z-5.6],
  [x-6.23,y,z+5.58,x-1.15,y+3.4,z+5.82],
  [x+1.15,y,z+5.58,x+6.03,y+3.4,z+5.82],
  [x+9.96,y,z-6.5,x+10.15,y+1.2,z+6.5],
  [x+6.03,y,z-6.5,x+10.08,y+1.2,z-6.33],
  [x+6.03,y,z+6.32,x+10.08,y+1.2,z+6.5],
  [x-4.8,y,z-4.75,x-1.4,y+.94,z-3.65],
  [x+.8,y,z-2.3,x+2.85,y+.62,z-1.13],
  [x+3.88,y,z-4.68,x+5.31,y+.81,z-3.48],
]);
export const hillViews=[
  {label:"Hillside aerial",eye:[-18,59,-240],target:[-82,28,-315],feet:[-46,24.15,-295.9],
    description:"Three villas sit at different elevations on the same ridge. Walk the terraces to see where each floor steps away from the hill."},
  ...hills.map(({x,y,z,title})=>({label:title,eye:[x+19,y+7,z+16],target:[x+4.3,y+1.45,z-1.8],
    feet:[x+.25,y,z+3.1]})),
  {label:"Ridge walk",eye:[-36,29,-293],target:[-92,30,-318],feet:[-46,24.15,-295.9]},
];
