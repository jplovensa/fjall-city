const chair = Math.PI / 2;
// Centres and footprints are local to the finished floor. The same layout supplies collision.
export const podInteriors = {
  m: [
    ["living-sofa",-1.94,1.47,-chair,[.65,.82,.77],1.84,1.10,.79],
    ["living-table",-1.82,.47,0,.49,.70,.70,.36],
    ["entry-rug",-1.83,.92,0,1.14],
    ["entry-plant",2.36,2.05,0,.60,.51,.51,1.0],
  ],
  p: [
    ["living-chair-a",-2.01,1.40,-.83,.81,.85,.85,.81],
    ["living-chair-b",1.79,1.49,2.35,.79,.85,.85,.78],
    ["terrace-table",-1.53,.72,0,.72,.40,.40,.46],
    ["living-rug",.02,1.35,0,.57],
    ["entry-plant",2.51,.34,.7,.63,.52,.52,1.04],
  ],
  s: [
    ["living-sofa",-2.49,1.56,-chair,[.73,.90,.85],2.12,1.22,.86],
    ["living-table",-1.65,.43,0,.55,.80,.80,.38],
    ["living-chair-a",2.00,1.42,2.17,.91,.96,.95,.90],
    ["living-rug",-.88,1.34,0,.76],
    ["living-plant",3.02,2.3,.74,.65,.54,.54,1.2],
  ],
  studio: [
    ["study-desk",-2.46,1.61,chair,[.81,.79,.81],1.36,.68,1.0],
    ["dining-chair-0",-2.51,2.28,Math.PI,.90,.51,.51,.75],
    ["living-chair-b",2.20,1.01,1.92,.87,.87,.89,.84],
    ["terrace-table",2.87,1.74,.18,.79,.45,.45,.51],
    ["entry-rug",-.11,2.33,0,1.20],
    ["living-olive",3.07,2.35,1,.60,.53,.53,1.01],
  ],
  v: [
    ["living-sofa",-2.64,1.29,-chair,[.73,.92,.86],2.11,1.18,.89],
    ["living-table",-2.41,2.22,0,.53,.76,.76,.37],
    ["living-chair-a",2.34,1.71,2.13,.95,1.0,.97,.94],
    ["living-chair-b",2.58,.29,1.13,.84,.87,.89,.83],
    ["terrace-table",3.06,1.08,.35,.90,.51,.51,.59],
    ["living-rug",-1.71,1.40,0,.84],
    ["living-plant",3.53,2.33,.3,.69,.57,.60,1.29],
  ],
};

export function podFurnitureWalls(id) {
  return podInteriors[id].flatMap(([,x,z,,,w,d,h]) => w
    ? [[x-w/2,0,z-d/2,x+w/2,h,z+d/2]] : []);
}

