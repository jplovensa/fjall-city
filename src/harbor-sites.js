import { hillInteriorViews, hillVillaInteriorBlocks, hillVillaPlans } from "./hill-villa-plans.js";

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
  deck(121,125,-297,-291,5.82,5.63),
  deck(125,129,-297,-291,5.63,4.30),
  deck(129,133,-297,-291,4.30,3.36),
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
export const ribbonPierView = {label:"Ribbon Pier",eye:[155,6.15,-291],target:[56,10,-378],feet:islandHarbor.feet,
  walkLook:[123,6.5,-294],
  description:"Follow the limestone promenade from the pier to the hillside villas, with two overlooks above the lagoon."};

export const hills = [
  {title:"Headland Villa",x:-143,z:-324,y:40.65,style:"headland",footings:[38.7,35.2,37.7,34.4]},
  {title:"Crest Villa",x:-111,z:-328,y:31.25,style:"crest",footings:[27.2,26.1,29.2,27.8]},
  {title:"Contour Villa",x:-78,z:-315,y:28.25,style:"contour",footings:[25,23.5,25.4,23.3]},
  {title:"Tideview Villa",x:-46,z:-306,y:24.15,style:"tideview",footings:[22.8,19.9,21,18.7]},
  {title:"Cove Villa",x:-17,z:-304,y:17.65,style:"cove",footings:[16.35,13.57,15.29,14.03]},
  {title:"Lagoon Villa",x:19,z:-307,y:10.85,style:"lagoon",footings:[8.11,6.70,8.76,6.92]},
  {title:"Garden Villa",x:-113,z:-357,y:28.3,style:"garden",footings:[25.32,23.66,25.93,23.77]},
  {title:"Grove Villa",x:-79,z:-347,y:24.8,style:"grove",footings:[20.46,18.13,22.98,21.12]},
];

// Surveyed levels follow the existing island terrain. Terrace, circulation and
// visitor collision share the same deck geometry.
const promenade = [
  [-143,40.65,-314],[-141,39.15,-305],[-135,37.85,-302],[-127,34.35,-309],[-119,32.75,-314],
  [-111,31.25,-318],[-106,31.25,-315],[-96,30.25,-311],[-87,29.15,-306.6],[-78,28.25,-305],
  [-70,27.26,-301.5],[-60,25.25,-298],[-46,24.15,-296],[-35,22.2,-294],[-25,19.85,-291],
  [-17,17.65,-294],[-9,16.6,-290],[-2,15.05,-287.8],[7,13.35,-288],[13,12.35,-291],
  [19,10.85,-297],[28,9.05,-296],[34,8.55,-294],
];
const gardenLoop = [
  promenade[3],[-125,32.8,-324],[-124,31.55,-334],[-123,29.95,-342],[-113,28.3,-347],
  [-105,27.0,-348],[-98,25.15,-345],[-87,25.15,-339],[-79,24.8,-337],[-69,24.55,-334],
  [-64,24.30,-325],[-63,24.75,-315],[-62,25.25,-305],promenade[11],
];
export function pathDeck(points,half) {
  const edges=points.map(([x,y,z,width=half],i)=>{
    const before=points[Math.max(0,i-1)],after=points[Math.min(points.length-1,i+1)];
    const dx=after[0]-before[0],dz=after[2]-before[2],length=Math.hypot(dx,dz);
    return [[x+dz/length*width,y,z-dx/length*width],[x-dz/length*width,y,z+dx/length*width]];
  });
  return edges.slice(1).map((p,i)=>[edges[i][0],p[0],p[1],edges[i][1]]);
}
export const hillPromenade=pathDeck(promenade,1.8);
export const hillGardenLoop=pathDeck(gardenLoop,1.26);
export function hillWalkSurfaces(quad,maxGrade=.24){
  const [a,b,c,d]=quad;
  const rise=b[1]-a[1];
  if(Math.abs(rise)/Math.hypot(b[0]-a[0],b[2]-a[2])<=maxGrade)return [quad];
  const count=Math.ceil(Math.abs(rise)/.17);
  const at=(from,to,t,y)=>[from[0]+(to[0]-from[0])*t,y,from[2]+(to[2]-from[2])*t];
  return Array.from({length:count},(_,i)=>{
    const lo=i/count,hi=(i+1)/count,y=a[1]+rise*(lo+hi)/2;
    return [at(a,b,lo,y),at(a,b,hi,y),at(d,c,hi,y),at(d,c,lo,y)];
  });
}
export const hillSpur=pathDeck([promenade[1],[-142,39.15,-299],[-141.8,39.15,-296.5]],1.44);
export const hillLookouts=[
  {title:"Headland Belvedere",x:-142,y:39.15,z:-293.75,deck:deck(-148,-136,-297,-290.4,39.15),
    ground:[38.0,36.5,38.0,36.7],look:[-93,19,-266]},
  {title:"Lagoon Terrace",x:39.8,y:8.55,z:-294,deck:deck(33.7,45.9,-298,-289.9,8.55),
    ground:[7.1,5.9,7.3,5.7],look:[81,5,-304]},
];
export const villaDecks=hills.map(({x,y,z})=>deck(x-6.6,x+10.2,z-6.5,z+6.5,y));
export const hillAccessDecks=hills.map(({x,y,z})=>deck(x-1.45,x+1.45,z+6.5,z+10.9,y));
export const hillDecks=[...villaDecks,...hillAccessDecks,...[...hillPromenade,...hillGardenLoop].flatMap(hillWalkSurfaces),...hillSpur,
  ...hillLookouts.map(({deck})=>deck)];

export const hillBlocks=[...hills.flatMap(({x,y,z,style})=>[
  [x-6.35,y,z-5.7,x-6.13,y+3.4,z+5.75],
  [x+5.9,y,z-5.7,x+6.1,y+3.4,z+5.75],
  [x-6.23,y,z-5.8,x+6.03,y+3.4,z-5.6],
  [x-6.23,y,z+5.58,x-1.15,y+3.4,z+5.82],
  [x+1.15,y,z+5.58,x+6.03,y+3.4,z+5.82],
  [x+9.96,y,z-6.5,x+10.15,y+1.2,z+6.5],
  [x+6.03,y,z-6.5,x+10.08,y+1.2,z-6.33],
  [x+6.03,y,z+6.32,x+10.08,y+1.2,z+6.5],
  [x+6.30,y,z+4.47,x+9.03,y+.60,z+5.33],
  ...hillVillaInteriorBlocks(hillVillaPlans[style],[x,y,z]),
]),...hillLookouts.flatMap(({x,y,z})=>[
  [x+4.69,y,z-1.7,x+4.97,y+3.10,z+3.10],
  [x+3.90,y,z-1.23,x+4.76,y+.56,z+2.47],
  [x+1.17,y,z-1.56,x+1.29,y+3.10,z-1.44],
  [x+1.17,y,z+2.84,x+1.29,y+3.10,z+2.96],
])];
export const hillViews=[
  {label:"Island masterplan",group:"island",eye:[-28,79,-171],target:[-50,22,-329],desktopOffset:.045,fov:.81,portraitFov:1.30,portraitDistance:1.65,feet:[-46,24.15,-295.9],
    description:"Eight villas step from the limestone headland to the lagoon. Choose a villa to see its floor plan in the walkthrough."},
  {label:"Ridge walk",group:"island",eye:[-36,27,-293],target:[-92,30,-318],feet:[-46,24.15,-295.9]},
  ...hillLookouts.map(({title,x,y,z,look})=>({label:title,group:"island",eye:[x,y+1.68,z],target:look,feet:[x,y,z]})),
  ...hills.flatMap(({x,y,z,title,style})=>{
    const plan=hillVillaPlans[style];
    return [
      {label:"Terrace",group:style,title,eye:[x+19,y+5.3,z+17],target:[x+2.8,y+1.53,z-.25],
        fov:.79,portraitFov:1.11,portraitDistance:1.24,feet:[x+.07,y,z+7.38],
        walkLook:[x+.08,y+1.6,z+3.28],description:plan.description},
      ...hillInteriorViews(plan).map(({label,eye,look,height,description,portraitFov=1.15})=>({
        label,group:style,title,interior:true,eye:[x+eye[0],y+1.61,z+eye[1]],feet:[x+eye[0],y,z+eye[1]],
        target:[x+look[0],y+height,z+look[1]],fov:.91,portraitFov,description:description??plan.description,
      })),
    ];
  }),
];

// Surveyed near-shore edge of the authored SketchUp terrain, in city metres.
export const islandCliffEdge = [
  [-164.99,44.38],[-162.9,44.52],[-160.8,44.74],[-158.7,44.71],[-156.59,44.25],[-154.5,43.41],[-152.4,42.53],[-150.3,42],
  [-148.19,42],[-146.1,42.39],[-144,42.77],[-141.9,42.82],[-139.81,42.48],[-137.7,41.93],[-135.6,41.47],[-133.5,41.21],
  [-131.41,41.04],[-129.3,40.64],[-127.2,39.84],[-125.1,38.73],[-123.01,37.68],[-120.9,37.05],[-118.8,36.98],[-116.7,37.22],
  [-114.6,37.34],[-112.5,36.94],[-110.4,36],[-108.29,34.81],[-106.2,33.72],[-104.1,32.98],[-102,32.45],[-99.89,31.86],
  [-97.8,30.99],[-95.7,29.88],[-93.6,28.85],[-91.49,28.22],[-89.4,28.1],[-87.3,28.22],[-85.2,28.13],[-83.11,27.51],
  [-81,26.33],[-78.9,24.95],[-76.8,23.79],[-74.71,23.09],[-72.6,22.78],[-70.5,22.54],[-68.4,22.11],[-66.31,21.48],
  [-64.2,20.87],[-62.1,20.52],[-60,20.53],[-57.91,20.66],[-55.8,20.56],[-53.7,19.96],[-51.6,18.92],[-49.5,17.8],
  [-47.4,17],[-45.3,16.71],[-43.19,16.83],[-41.1,17.01],[-39,16.96],[-36.9,16.65],[-34.79,16.25],[-32.7,16.03],
  [-30.6,16.23],[-28.5,16.44],[-26.39,16.39],[-24.3,15.94],[-22.2,15.23],[-20.1,14.58],[-18.01,14.37],[-15.9,14.65],
  [-13.8,15.19],[-11.7,15.64],[-9.61,15.73],[-7.5,15.48],[-5.4,15.1],[-3.3,14.84],[-1.21,14.76],[0.9,14.67],
  [3,14.35],[5.1,13.74],[7.2,13.01],[9.3,12.52],[11.4,12.51],[13.51,12.94],[15.6,13.49],[17.7,13.76],
  [19.8,13.52],[21.91,12.88],[24,12.17],[26.1,11.71],[28.2,11.54],[30.31,11.49],[32.4,11.28],[34.5,10.8],
  [36.6,10.26],[38.69,9.97],[40.8,10.15],[42.9,10.7],[45,11.24],[47.09,11.35],[49.2,10.88],[51.3,9.98],
  [53.4,9.11],[55.49,8.62],[57.6,8.61],[59.7,8.83],[61.8,8.93],[63.9,8.74],[66,8.36],[68.1,8.13],
  [70.21,8.24],[72.3,8.62],[74.4,8.94],[76.5,8.83],[78.61,8.13],[80.7,7.09],[82.8,6.18],[84.9,5.77],
  [87.01,5.9],[89.1,6.3],[91.2,6.58],[93.3,6.49],[95.39,6.11],[97.5,5.72],[99.6,5.54],[101.7,5.58],
  [103.79,5.57],[105.9,5.22],[108,4.48],[110.1,3.55],[112.19,2.86],[114.3,2.68],[116.4,3.02],[118.5,3.54],
  [120.6,3.85],[122.7,3.75],[124.8,3.3],[126.91,2.78],[129,2.46],[131.1,2.34],[133.2,2.22],[135.31,1.9],
];
