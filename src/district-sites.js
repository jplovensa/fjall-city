export const civic = { x:-4, y:6.46, z:0, rx:19, rz:15 };
export const landmark = { x:63, y:6.67, z:18.2, scale:.79, yaw:Math.PI/2 };
export const landmarkPoint = (x,z) => [landmark.x+z*landmark.scale,landmark.z-x*landmark.scale];
export const bridge = { x:0, y:6.56, z:-55, start:-36, end:34, half:2.45 };
export const bridgeStation = { x:24, y:bridge.y, z:-61 };

export const civicCases = [
  { title:"Shelter of Sky", caption:"A low roof frames open sky around shaded living courts.", x:-17.5,z:5.8,style:"shelter" },
  { title:"Veil of Light", caption:"Layered screens filter daylight into private outdoor rooms.", x:-7,z:-10.0,style:"veil" },
  { title:"Forest Sanctuary", caption:"Pavilions step through the trees along a wooded slope.", x:7.5,z:-7.8,style:"forest" },
  { title:"Solara Tide", caption:"Terraces connect the family estate to the waterfront.", x:6.8,z:7.2,style:"solara" },
];

export const civicViews = [
  { label:"Dome 360°", eye:[37,23,29], target:[-4,10.8,0], feet:[14,civic.y,10] },
  { label:"Oculus gallery", eye:[10,8.38,1], target:[-4,11.5,0], feet:[13.1,civic.y,1] },
  ...civicCases.map(({title,caption,x,z})=>({
    label:title,description:caption,
    eye:[x*.72-1.12,8.70,z*.63], target:[x,8.05,z], feet:[x*.77-.92,civic.y,z*.73],
  })),
];

export const landmarkViews = [
  { label:"Curved roofline",eye:[94,22,2],target:[62,10.5,21],feet:[69,landmark.y,25] },
  { label:"Under the timber ribs",eye:[68.9,8.78,25.1],target:[61.6,10.3,21],feet:[68.9,landmark.y,25.1] },
];

export const bridgeViews = [
  {label:"Lagoon span",eye:[53,26,-25],target:[0,6.7,-55],feet:[29,bridge.y,-55]},
  {label:"Deck crossing",eye:[-20,8.6,-54.72],target:[19,8.6,-55],feet:[-25,bridge.y,-55]},
  {label:"Hybrid cutaway",eye:[29,10.7,-56.6],target:[24,7.87,-61.1],feet:[25.5,bridge.y,-58.05],
    description:"Inspect an enlarged section of the deck. The steel frame carries the span and EPS forms the lightweight core of the deck modules."},
];

const flat = (x0,x1,z0,z1,y) => [[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]];
export const bridgeDecks = [
  flat(-28,28,bridge.z-bridge.half,bridge.z+bridge.half,bridge.y),
  [[bridge.start,5.57,bridge.z-bridge.half],[-28,bridge.y,bridge.z-bridge.half],
    [-28,bridge.y,bridge.z+bridge.half],[bridge.start,5.57,bridge.z+bridge.half]],
  flat(28,bridge.end,bridge.z-bridge.half,bridge.z+bridge.half,bridge.y),
  flat(17.5,30.0,-64.9,bridge.z-bridge.half,bridge.y),
];
export const bridgeBounds = [bridge.start,-64.9,bridge.end,bridge.z+bridge.half];
export const bridgeBlocks = [
  [bridge.start,5.57,bridge.z+2.32,bridge.end,bridge.y+1.12,bridge.z+2.47],
  [bridge.start,5.57,bridge.z-2.47,17.5,bridge.y+1.12,bridge.z-2.32],
  [30,bridge.y,bridge.z-2.47,bridge.end,bridge.y+1.12,bridge.z-2.32],
  [17.8,bridge.y,-64.85,29.85,bridge.y+1.18,-64.62],
  [17.55,bridge.y,-64.85,17.76,bridge.y+1.18,-57.50],
  [29.78,bridge.y,-64.85,30.0,bridge.y+1.18,-57.50],
  [21.2,bridge.y,-62.78,26.8,bridge.y+2.0,-59.55],
];
export const civicColumns = Array.from({length:16},(_,i)=>{
  const t=(i+.5)*Math.PI/8;
  return [civic.x+civic.rx*Math.cos(t),civic.z+civic.rz*Math.sin(t)];
});
export const civicBlocks = [
  ...civicColumns.map(([x,z])=>[x-.32,civic.y,z-.32,x+.32,civic.y+4,z+.32]),
  ...civicCases.map(({x,z})=>[x-1.35,civic.y,z-.91,x+1.35,civic.y+2.6,z+.91]),
];
export const civicBounds = [-32,-19,27,20];
export const civicDecks = [flat(-32,27,-19,20,civic.y)];
export const landmarkBounds = [54,5,72,36];
export const landmarkDecks = [flat(54,72,5,36,landmark.y)];
export const landmarkBlocks = [
  ...[-18.6,-8.6,1.4,10.5].flatMap(x=>[-8.14,8.14].map(z=>{
    const [a,b]=landmarkPoint(x,z);
    return [a-.29,landmark.y,b-.29,a+.29,landmark.y+4,b+.29];
  })),
  ...[[-14,-5.85],[-4.85,5.85],[6.1,5.85],[6.1,-5.85]].map(([x,z])=>{
    const [a,b]=landmarkPoint(x,z);
    return [a-.25,landmark.y,b-1.10,a+.25,landmark.y+.35,b+1.10];
  }),
];
export const surface = decks => decks.flatMap(quad=>[0,1,2,0,2,3].flatMap(i=>{
  const [x,y,z]=quad[i]; return [x,-z,y];
}));
