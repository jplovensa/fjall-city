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
export const furnitureLayout = {
  office: [
    ["sofa",5.64,2.44,-right,.98,[1.33,2.68],"teal"],
    ["sofa",-5.83,2.63,right,.86,[1.34,2.71],"teal"],
    ["lounge",7.23,4.09,-right,.94,[.79,.79]],
    ["lounge",-4.70,4.05,right,.92,[.79,.79]],
    ["coffee",5.61,3.73,0,.64,[1.38,1.38]],
    ["side",-6.45,3.84,0,.84,[.53,.53]],
    ["rug",5.8,3.33,0,.83],
    ["rug",-5.76,3.12,0,.72],
    ["plant",-8.04,4.54,0,.94,[.50,.50]],
    ["plant",7.98,4.77,1.22,.91,[.50,.50]],
    ["plant",-4.58,-4.92,1.22,.78,[.48,.48]],
    ["plant",2.60,-4.28,.22,.73,[.53,.53]],
    ["plant",0,0,.37,.49,null,"default",1.008],
    ["director",-6.43,-4.59,facing,.96,[2.40,.95]],
    ["task-chair",-6.45,-5.30,0,.93,[.59,.59]],
    ["cane",-6.99,-3.39,facing,.94,[.54,.54]],
    ["cane",-5.88,-3.39,facing,.94,[.54,.54]],
    ["meeting",5.97,-4.22,0,.98,[3.4,1.25]],
    ...[-1.08,0,1.08].flatMap(dx=>[
      ["cane",5.97+dx,-3.20,facing,.92,[.55,.55]],
      ["cane",5.97+dx,-5.18,1.5*Math.PI,.92,[.55,.55]],
    ]),
    ["study",.11,-3.88,right,1.01,[.79,1.59]],
    ["task-chair",.23,-3.03,facing,.92,[.58,.58]],
  ],
  studio: [
    ["workbench",-4.60,-3.27,0,1,[4.28,1.02]],
    ["workbench",-4.60,-.85,0,1,[4.28,1.02]],
    ...[-3.26,-4.60,-5.94].flatMap(x=>[
      ["task-chair",x,-2.42,0,.96,[.65,.65]],
      ["task-chair",x,.04,0,.96,[.65,.65]],
    ]),
    ["lounge",-6.47,2.34,Math.PI+.27,1.02,[.82,.83],"teal"],
    ["lounge",-4.81,2.50,-.38,1.0,[.82,.83]],
    ["side",-5.64,2.80,0,.94,[.53,.53]],
    ["rug",-5.29,2.68,.17,.61],
    ["plant",-7.16,3.86,.37,1.02,[.55,.55]],
    ["plant",6.97,3.79,1.17,1.01,[.55,.55]],
    ["plant",7.10,-4.27,-.24,.86,[.51,.51]],
    ["prototype",4.13,-.82,.07,1,[3.46,1.53]],
    ["lounge",5.67,2.51,-right,.86,[.82,.83],"teal"],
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
