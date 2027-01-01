export const ribbonPropIds = {
  sofa:"living-sofa", coffee:"living-table", lounge:"living-chair-a", cane:"dining-chair-0",
  plant:"living-plant", rug:"living-rug", pendant:"living-pendant", side:"terrace-table",
  bed:"guest-bed", console:"living-console",
};

// Dimensions and angles are in world metres. Each item faces local +Z before
// placement, so the same oriented footprint can be used by the walk mesh.
export const hillsideFurniture = [
  ["rug",-3.48,.012,-3.35,4.28,.016,2.92],
  ["sofa",-3.35,.013,-4.19,3.18,.82,1.03],
  ["coffee",-3.30,.013,-2.88,1.62,.45,.79],
  ["lounge",4.47,.013,-3.54,1.01,.87,.92,-.82],
  ["side",5.01,.014,-4.58,.53,.48,.54],
  ["plant",5.16,.014,4.79,.59,1.45,.54],
  ["console",1.48,.013,-5.31,2.04,.83,.50],
  ["pendant",-4.28,2.24,1.18,.63,.77,.63],
  ["cane",-3.46,.013,.44,.53,.86,.57,-Math.PI/2],
  ["cane",-3.46,.013,1.92,.53,.86,.57,-Math.PI/2],
  ["lounge",7.01,.012,-5.21,.93,.85,.91,.52],
  ["lounge",8.84,.012,-5.21,.93,.85,.91,-.48],
  ["side",7.93,.013,-5.31,.46,.42,.46],
];

export function furnitureBlocks(items, origin=[0,0,0]) {
  return items.flatMap(([id,a,h,d,width,height,depth,angle=0])=>{
    if(id==="rug"||h>1.62)return [];
    const [x,y,z]=[origin[0]+a,origin[1]+h,origin[2]+d];
    const c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
    const dx=(width*c+depth*s)/2, dz=(width*s+depth*c)/2;
    return [[x-dx,y,z-dz,x+dx,y+height,z+dz]];
  });
}

export const estateFurniture = [
  // The west suite retains the original positions of the bed and nightstands.
  ["rug",-37.65,14.764,-451.94,3.25,.018,3.24],
  ["bed",-37.60,14.759,-451.91,2.19,1.18,2.23,Math.PI],
  ["plant",-35.17,14.762,-454.04,.52,1.34,.53],
  ["side",-40.28,14.763,-453.62,.46,.51,.46],
  // A reading lounge beside the Cliff Suites' newly opened garden edge.
  ["rug",43.95,4.164,-432.47,4.28,.013,3.17,.20],
  ["sofa",44.00,4.164,-433.45,2.94,.85,1.04,.20],
  ["coffee",44.32,4.165,-432.08,1.57,.46,.72,.20],
  ["lounge",46.67,4.166,-431.72,1.02,.87,.94,-1.85],
  ["lounge",41.64,4.166,-431.55,1.02,.87,.94,2.15],
  ["plant",46.68,4.166,-433.62,.71,1.63,.68],
  ["console",49.35,4.166,-429.17,1.88,.89,.43,2.9],
  // Main House lounge between the entry and the original dining room.
  ["rug",41.72,7.012,-397.33,5.30,.02,3.66,-.18],
  ["sofa",41.57,7.011,-398.54,3.37,.87,1.01,-.18],
  ["coffee",41.75,7.013,-397.13,1.84,.48,.83,-.18],
  ["lounge",43.94,7.012,-396.55,1.09,.91,.96,-2.21],
  ["lounge",39.52,7.012,-396.34,1.09,.91,.96,2.20],
  ["plant",38.31,7.015,-394.83,.76,1.67,.71],
  ["side",44.14,7.012,-397.93,.51,.47,.51],
  // The arrival wing uses its stair as a backdrop for a smaller reception group.
  ["rug",80.64,2.812,-373.05,4.62,.02,3.10,.37],
  ["sofa",80.81,2.812,-374.26,3.13,.85,1.01,.37],
  ["coffee",80.55,2.813,-372.89,1.54,.45,.79,.37],
  ["lounge",78.33,2.812,-372.40,1.03,.85,.93,1.88],
  ["lounge",82.64,2.812,-371.96,1.03,.85,.93,-2.28],
  ["plant",83.38,2.814,-373.49,.61,1.46,.60],
  ["side",78.89,2.814,-374.07,.48,.48,.50],
];

export function offsetFurniture(items, [x,y,z]) {
  return items.map(([id,a,h,d,...dimensions])=>[id,x+a,y+h,z+d,...dimensions]);
}
