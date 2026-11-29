// Measurements refer to the floor-centred asset bounds, before rotating furniture.
export const furnitureModels = {
  sofa:          { source:"villa", id:"living-sofa" },
  lounge:        { source:"villa", id:"living-chair-a" },
  coffee:        { source:"villa", id:"living-table" },
  side:          { source:"villa", id:"terrace-table" },
  cane:          { source:"villa", id:"dining-chair-0" },
  study:         { source:"villa", id:"study-desk" },
  plant:         { source:"villa", id:"living-plant" },
  rug:           { source:"villa", id:"living-rug" },
  "task-chair":  { source:"office-chair" },
  workbench:     { source:"desks", id:"Workstation bench" },
  director:      { source:"desks", id:"Director desk" },
  meeting:       { source:"desks", id:"Meeting table" },
  prototype:     { source:"desks", id:"Prototype table" },
};

const right = Math.PI/2;
const facing = Math.PI;
// [asset, x, z, rotation, scale, optional collision width and depth]
// Collision is kept on the real footprint, with low rugs ignored.
// The upholstered assets were supplied facing sideways. Aim from the measured
// seat front instead of assuming every source model faces positive Z.
const fronts={ sofa:-Math.PI/2, lounge:Math.PI/2, cane:0, "task-chair":0 };
function seat(asset,x,z,towardX,towardZ,scale,footprint,style) {
  return [asset,x,z,Math.atan2(towardX-x,towardZ-z)-fronts[asset],scale,footprint,style];
}

export const furnitureLayout = {
  office: [
    seat("sofa",-6.83,3.09,-5.15,3.09,.88,[1.50,2.79],"teal"),
    seat("lounge",-4.57,2.05,-5.35,3.18,.91,[.85,.83]),
    seat("lounge",-4.57,4.28,-5.35,3.18,.91,[.85,.83]),
    ["coffee",-5.35,3.16,0,.58,[1.42,1.42]],
    ["rug",-5.70,3.14,0,.82],
    ["plant",-8.04,4.60,0,.88,[.52,.52]],
    ["plant",7.96,4.68,1.22,.87,[.51,.51]],
    ["plant",-4.22,-4.98,1.22,.70,[.49,.49]],
    ["plant",2.58,-4.30,.22,.73,[.53,.53]],
    ["plant",0,0,.37,.43,null,"default",1.008],
    ["director",-6.45,-4.38,facing,.93,[2.42,.97]],
    seat("task-chair",-6.45,-5.30,-6.45,-4.38,.87,[.67,.69]),
    seat("cane",-7.06,-3.28,-7.06,-4.38,.91,[.57,.57]),
    seat("cane",-5.84,-3.28,-5.84,-4.38,.91,[.57,.57]),
    ["meeting",5.91,-4.06,0,.96,[3.42,1.29]],
    ...[-1.08,0,1.08].flatMap(dx=>[
      seat("cane",5.91+dx,-3.02,5.91+dx,-4.06,.90,[.57,.57]),
      seat("cane",5.91+dx,-5.12,5.91+dx,-4.06,.90,[.57,.57]),
    ]),
    ["workbench",5.56,2.62,0,.93,[4.27,1.02]],
    ...[-1.2276,0,1.2276].map(dx=>
      seat("task-chair",5.56+dx,3.59,5.56+dx,2.62,.90,[.67,.69])),
  ],
  studio: [
    ["workbench",-4.65,-3.64,0,1,[4.28,1.02]],
    ["workbench",-4.65,-.70,0,1,[4.28,1.02]],
    ...[-3.33,-4.65,-5.97].flatMap(x=>[
      ["task-chair",x,-2.71,facing,.96,[.67,.69]],
      ["task-chair",x,.23,facing,.96,[.67,.69]],
    ]),
    ["lounge",-6.47,2.34,Math.PI+.27,1.02,[.82,.83],"teal"],
    ["lounge",-4.81,2.50,-.38,1.0,[.82,.83]],
    ["side",-5.64,2.80,0,.94,[.53,.53]],
    ["rug",-5.29,2.68,.17,.61],
    ["plant",-7.16,3.86,.37,1.02,[.55,.55]],
    ["plant",6.97,3.79,1.17,1.01,[.55,.55]],
    ["plant",7.10,-4.27,-.24,.86,[.51,.51]],
    ["prototype",4.13,-.82,.07,1,[3.46,1.53]],
    ["lounge",5.79,2.44,-right,.86,[.82,.83],"teal"],
    ["side",6.33,2.92,0,.76,[.52,.52]],
  ],
};

export function furnitureObstacles(id) {
  return (furnitureLayout[id] || []).flatMap(([,x,z,angle,scale,footprint])=>{
    if(!footprint) return [];
    const c=Math.abs(Math.cos(angle)), s=Math.abs(Math.sin(angle));
    const [w,d]=footprint;
    const dx=(c*w+s*d)*scale/2, dz=(s*w+c*d)*scale/2;
    return [[x-dx,z-dz,x+dx,z+dz]];
  });
}
