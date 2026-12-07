export const civic = { x:-4, y:6.46, z:0, rx:19, rz:15 };
export const landmark = { x:63, y:6.67, z:18.2, scale:.79, yaw:Math.PI/2 };
export const landmarkPoint = (x,z) => [landmark.x+z*landmark.scale,landmark.z-x*landmark.scale];
export const bridge = { x:0, y:6.56, z:-55, start:-36, end:34, half:2.45 };
export const bridgeStation = { x:24, y:bridge.y, z:-61 };

export const knowledgeDisplays = [
  { title:"Design to manufacture", lines:["Set the layout and openings early.","Coordinate the panel layout before production."], x:-17.5,z:5.8 },
  { title:"GX-100 panels", lines:["An EPS core sits between reinforced facings.","Explore the layup and pressing at the factory."], x:-7,z:-10.0 },
  { title:"RoR roofing", lines:["Compare reinforced liquid rubber and shingles.","Visit the Materials Lab to see both finishes."], x:7.5,z:-7.8 },
  { title:"BEMMELS", lines:["Continuous basalt fibres form an open braid.","See the forming sequence at the Materials Lab."], x:6.8,z:7.2 },
];

export const civicViews = [
  { label:"Dome 360°", eye:[37,23,29], target:[-4,10.8,0], feet:[14,civic.y,10] },
  { label:"Oculus gallery", eye:[10,8.38,1], target:[-4,11.5,0], feet:[13.1,civic.y,1] },
  ...knowledgeDisplays.map(({title,lines,x,z})=>({
    label:title,description:lines.join(" "),desktopOffset:.25,
    eye:[x*.60-1.60,8.30,z*.49], target:[x,8.06,z], feet:[x*.72-1.12,civic.y,z*.64],
  })),
];

export const landmarkViews = [
  { label:"Curved villa",desktopOffset:.22,eye:[96,28,-1],target:[64,9.50,19],feet:[70.2,landmark.y,22] },
  { label:"Glazed elevation",eye:[75,8.80,9],target:[64,9.10,20],feet:[70.3,landmark.y,13] },
];

export const bridgeViews = [
  {label:"Lagoon span",eye:[53,26,-25],target:[0,6.7,-55],feet:[29,bridge.y,-55]},
  {label:"Deck crossing",eye:[-20,8.6,-54.72],target:[19,8.6,-55],feet:[-25,bridge.y,-55]},
  {label:"Hybrid cutaway",desktopOffset:.22,eye:[30.2,10.25,-55.3],target:[24,7.87,-61.1],feet:[25.5,bridge.y,-58.05],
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
  ...knowledgeDisplays.map(({x,z})=>[x-1.78,civic.y,z-.43,x+1.78,civic.y+2.25,z+.43]),
];
export const civicBounds = [-32,-19,27,20];
export const civicDecks = [flat(-32,27,-19,20,civic.y)];
export const landmarkBounds = [54,5,72,36];
export const landmarkDecks = [flat(54,72,5,36,landmark.y)];
const villaFootprints = [[-8.3,-.85,9.7,6.5],[7.2,1.05,8.6,6.7]];
export const landmarkBlocks = villaFootprints.flatMap(([x,z,rx,rz])=>
  Array.from({length:18},(_,i)=>{
    const a=-1+i/9,b=a+1/9;
    const width=rz*(1-Math.min(Math.abs(a),Math.abs(b))**(1/.76))**.395;
    const [left,front]=landmarkPoint(x+rx*b,z-width);
    const [right,back]=landmarkPoint(x+rx*a,z+width);
    return [left,landmark.y,front,right,landmark.y+5.5,back];
  }));
export const surface = decks => decks.flatMap(quad=>[0,1,2,0,2,3].flatMap(i=>{
  const [x,y,z]=quad[i]; return [x,-z,y];
}));
