import { materialLab, materialLabWalls } from "./materials-lab-site.js";
import { furnitureObstacles } from "./campus-furniture.js";

// Building origins and surveyed campus elevations in city metres.
export const campus = {
  lab: materialLab,
  office: {
    origin: [165.55, 8.03, 181.65], size: [17.6,11.7],
    rooms: [
      ["Office exterior", [11.5,5.45,19.2], [0,2.14,2.15], [0,0,7.35]],
      ["Oval reception", [0,1.67,4.88], [0,1.07,.28], [.04,0,4.89]],
      ["Bespoke project gallery", [-6.07,1.65,.63], [-7.8,1.23,-.70], [-6.07,0,.63]],
      ["Material studio", [5.56,1.67,.40], [7.9,1.20,-.83], [5.56,0,.40]],
      ["Director’s room", [-5.27,1.67,-3.11], [-6.4,1.12,-4.77], [-5.27,0,-3.11]],
      ["Meeting room", [4.13,1.68,-1.83], [6.22,1.04,-4.31], [4.13,0,-1.83]],
      ["Open office", [3.01,1.68,4.5], [6.27,1.14,2.36], [3.01,0,4.5]],
    ],
  },
  studio: {
    origin: [154.2,8.00,208.05], size: [16,10],
    rooms: [
      ["Studio exterior", [12.7,7.7,15.6], [0,1.55,0], [0,0,6.15]],
      ["Digital design studio", [-.6,1.66,2.89], [-4.55,1.35,-2.18], [-.6,0,2.89]],
      ["Prototype gallery", [2.10,1.67,3.17], [4.66,1.49,-2.39], [2.10,0,3.17]],
    ],
  },
  workers: {
    origin: [135.75,7.56,195.8], size: [14.4,7.4],
    rooms: [
      ["Shelter exterior", [11.2,6.4,14.2], [0,1.45,0], [2.9,0,4.9]],
      ["Break area", [2.15,1.65,1.46], [-2.58,1.03,-.85], [2.15,0,1.46]],
      ["Water and lockers", [1.65,1.65,-1.94], [5.37,1.15,-2.65], [1.65,0,-1.94]],
    ],
  },
};

export const campusPoint = (id, p) => p.map((v,i) => v + campus[id].origin[i]);

const deck = (left, right, near, far, a, b = a) => [[left,a,near],[right,a,near],[right,b,far],[left,b,far]];
export const campusDecks = [
  ...Object.values(campus).map(({ origin:[x,y,z],size:[w,d] }) => deck(x-w/2-1.15,x+w/2+1.15,z-d/2-1.5,z+d/2+1.65,y)),
  deck(109.1,116.9,183.86,189.12,7.55),
  deck(124.89,128.82,193.54,198.55,7.55,7.56),
  deck(144.25,148.30,183.92,198.7,7.55,7.56),
  deck(142.90,148.31,193.35,198.70,7.56),
  deck(145.95,149.05,198.66,208.85,7.56,8),
  deck(146.75,151,208.80,215.02,8),
  deck(150.80,153.99,181.20,190.46,7.55),
  deck(153.96,160.20,187.05,190.45,7.55)
    .map(([x,y,z])=>[x,x>157?8.03:7.55,z]),
  deck(159.94,171.06,188.80,191.05,8.03),
  deck(164.01,167.10,187.94,189.30,8.03),
];

export function campusTriangles() {
  return campusDecks.flatMap(quad => [0,1,2,0,2,3].flatMap(i => {
    const [x,y,z]=quad[i];
    return [x,-z,y];
  }));
}

// Boxes reserve the glazing, built-in walls and furniture used in each floor plan.
const boundaries = {
  lab: materialLabWalls,
  office: [
    [-8.84,-5.85,-8.61,5.91], [8.61,-5.85,8.84,5.91], [-8.8,-5.91,8.8,-5.69],
    [-8.8,5.65,-1.36,5.90], [1.36,5.65,8.8,5.90],
    [-8.55,-2.68,-6.01,-2.55], [-4.42,-2.68,-2.84,-2.55], [2.97,-2.68,3.80,-2.55], [6.23,-2.68,8.57,-2.55],
    [-3.00,-5.65,-2.84,-2.69], [2.90,-5.65,3.04,-2.69],
    [-8.48,-2.16,-7.29,1.81], [7.28,-2.1,8.38,1.68], [-2.75,-1.29,2.79,1.25],
    [-3.0,-5.03,3.0,-4.80], [-8.24,-5.74,-4.57,-5.55], [4.29,-5.76,8.06,-5.50],
    ...furnitureObstacles("office"),
  ],
  studio: [
    [-8.08,-5.04,-7.86,4.97], [7.86,-5.04,8.08,4.97], [-8,-5.10,8,-4.88],
    [-8,4.84,-1.51,5.05], [1.51,4.84,8,5.05],
    [-.20,-4.93,.23,-2.0], [6.81,-4.85,7.78,-2.34],
    ...furnitureObstacles("studio"),
  ],
  workers: [
    [-7.16,-3.54,7.16,-3.32], [-7.02,-3.25,-6.18,.71],
    [5.75,-3.22,6.92,-1.35], [2.91,-3.29,5.62,-2.43],
    [-5.66,-1.74,-3.17,-.14], [-1.98,-1.57,.51,-.04], [-5.72,1.3,-3.82,2.21],
    [6.32,2.4,6.69,2.78], [-6.7,2.4,-6.32,2.78],
  ],
};

export const campusObstacles = Object.entries(boundaries).flatMap(([id,boxes]) => {
  const [x,y,z]=campus[id].origin;
  return boxes.map(([a,b,c,d])=>[x+a,y,z+b,x+c,y+3.7,z+d]);
});

export function inCampusPlot(x,z) {
  return campusDecks.some(([near,,far]) => x > near[0]-1.7 && x < far[0]+1.7 &&
    z > near[2]-1.7 && z < far[2]+1.7);
}
