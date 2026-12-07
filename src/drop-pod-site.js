import { loftLevel, podFitout, podFurnitureWalls } from "./drop-pod-layout.js";

// Areas are from the commercial offering. Mesh dimensions are for the virtual showroom.
export const podFinishes = [
  ["volcanic", "Volcanic render"],
  ["shingle", "Wood shingles"],
  ["earth", "Earth render"],
  ["bamboo", "Bamboo cladding"],
];

export const pods = [
  { id: "m", title: "M-Grade", area: 40, origin: [-97, 7.92, 142], width: 6.98, depth: 6.42, height: 4.12, finish: "volcanic",
    copy: "An open bedroom and lounge with a minibar, built-in storage and an en suite." },
  { id: "p", title: "P-Grade", area: 40, balcony: 11, origin: [-80, 7.48, 141], width: 7.2, depth: 6.36, height: 4.45, finish: "shingle",
    copy: "A guest suite with a furnished veranda, a sitting area and an en suite." },
  { id: "s", title: "S-Grade", area: 64, balcony: 11, origin: [-63, 7.90, 145], width: 9.1, depth: 7.85, height: 4.84, finish: "earth",
    copy: "A larger villa with a defined bedroom and separate spaces to sit and dine." },
  { id: "studio", title: "S-Grade Studio", area: 64, balcony: 11, origin: [-44, 8.58, 141], width: 9.1, depth: 7.85, height: 4.84, finish: "bamboo",
    copy: "An independent living layout with a built-in kitchen and dining area." },
  { id: "v", title: "V-Grade", area: 81, balcony: 11, origin: [-24, 8.56, 143], width: 9.8, depth: 8.72, height: 6.35, finish: "volcanic",
    copy: "A two-level villa with living and kitchen downstairs and a bedroom and wardrobe on the mezzanine." },
];

export const podAssemblyOrigin = [-65,8.43,175];

export const podBounds = [-104, 135, -17, 158];
export const podPoint = (pod, [x, y, z]) => [pod.origin[0] + x, pod.origin[1] + y, pod.origin[2] + z];
export const podFront = pod => pod.depth / 2 - .56;
export const verandaEnd = pod => pod.depth / 2 + (pod.balcony ? 1.65 : 1.17);
export const promenade = pods.map(pod => [pod.origin[0], pod.origin[1], 154.6]);
export { loftLevel };

export function podRooms(pod) {
  const z=pod.depth/2;
  const {bed,bathroom,lounge}=podFitout(pod);
  const studio=pod.id==="studio", featured=pod.id==="p";
  const rooms = [
    { label:"Veranda", eye:featured?[4.8,2.35,z+7.8]:[4.3,4.05,z+10.05], target:featured?[.08,1.75,z-1.15]:[-2.7,pod.height*.34,.2], look:[0,1.42,-1.10], feet:[0,0,z+.78] },
    { label:studio?"Studio kitchen":"Living area", eye:featured?[.26,1.66,z-.96]:[.30,1.76,z-1.02],
      target:lounge.focus,
      feet:[.30,0,z-1.04], walkFov:featured?.89:undefined,portraitFov:featured?1.06:1.26 },
  ];
  const target=[bed.x,bed.y+.52,bed.z+.10];
  if (pod.id==="v") {
    rooms.push({label:"Stair",eye:[-.22,1.74,3.14],target:[(stairLeft+stairRight)/2,1.24,.68],
      feet:[-.22,0,3.14],walkFov:1.11,portraitFov:1.34});
    rooms.push({label:"Mezzanine",eye:[.83,loftLevel+1.62,-1.31],target,
      feet:[.81,loftLevel,-1.32],walkFov:1.06,portraitFov:1.36});
  } else {
    rooms.push({label:"Bedroom",eye:featured?[.18,1.64,.95]:[-.04,1.76,.70],target,feet:[-.04,0,.70],portraitFov:featured?1.05:1.28});
  }
  const bathEntry=(bathroom.opening[0]+bathroom.opening[1])/2;
  const {vanity,shower}=bathroom;
  rooms.push({label:"Bathroom",eye:featured?[.18,1.62,bathEntry+.075]:[.26,1.71,bathEntry],feet:[-.22,0,bathEntry],
    target:[vanity.x,1.29,vanity.z-.087],walkFov:featured?.98:1.08,portraitFov:featured?1.21:1.41});
  const showerEye=[bathroom.right-.31,1.62,shower.z+.16];
  rooms.push({label:"Shower",eye:showerEye,feet:[showerEye[0],0,showerEye[2]],
    target:[shower.x-.12,1.12,shower.z-.07],walkFov:1.19,portraitFov:1.49});
  return rooms;
}

export function podWalls(pod) {
  const w = pod.width / 2, d = pod.depth / 2, z = podFront(pod);
  const segment = ([x0, y0, z0, x1, y1, z1]) => [...podPoint(pod, [x0, y0, z0]), ...podPoint(pod, [x1, y1, z1])];
  const walls = [
    [-w-.1, -.2, -d, -w+.75, 2.25, z],
    [w-.75, -.2, -d, w+.1, 2.25, z],
    [-w, 0, -d, w, 2.1, -d+.29],
    [-w, 0, z-.08, -.75, 2.6, z+.08],
    [.75, 0, z-.08, w, 2.6, z+.08],
    ...podFurnitureWalls(pod),
  ];
  if (pod.id === "v") {
    walls.push([-1.89, 0, -1.39, -1.66, loftLevel, .95], [-.68, loftLevel+.24, -.98, 1.52, loftLevel+1.08, -.9],
      [1.50, loftLevel, -d+.76, 1.60, loftLevel+1.05, -.98]);
  }
  if (pod.id === "s") walls.push([.91, 0, -.71, 2.68, 1.95, -.61]);
  return walls.map(segment);
}

// World coordinates converted to the city's Blender-style floor triangle convention.
export function podTriangles() {
  const data = [];
  function quad(a, b, c, d) {
    for (const [x,y,z] of [a,b,c,a,c,d]) data.push(x, -z, y);
  }
  function rect(pod, x0, x1, z0, z1, y) {
    quad(...[[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]].map(p => podPoint(pod,p)));
  }
  for (let i = 0; i < pods.length; i++) {
    const pod = pods[i], half = pod.width / 2, d = pod.depth / 2;
    rect(pod, -half+.52, half-.52, -d+.55, verandaEnd(pod), 0);
    rect(pod, -.91, .91, verandaEnd(pod)-.06, 154.6 - pod.origin[2], 0);
    if (pod.id === "v") {
      rect(pod, -1.61, 1.57, -d+.65, -1.395, loftLevel);
      rect(pod, -.635, 1.575, -1.4, -.935, loftLevel);
      for (let j = 0; j < 15; j++) {
        const edge = stairFront - j * stairRun;
        rect(pod, stairLeft, stairRight, edge-stairRun, edge, (j+1)*loftLevel/15);
      }
    }
    const next = promenade[i+1];
    const [x,y,z] = promenade[i];
    if (next) quad([x,y,z-1], [next[0],next[1],z-1], [next[0],next[1],z+1], [x,y,z+1]);
  }
  return Float32Array.from(data);
}

export const stairFront = 1.71;
export const stairRun = .207;
export const stairLeft = -1.68;
export const stairRight = -.67;
export const stairStringer = {
  lower: [.023, stairFront - .23],
  upper: [loftLevel - .192, stairFront - 15 * stairRun + .008],
  radius: .043,
};


export function onDropPodSite(x, z) {
  if (Math.abs(x-podAssemblyOrigin[0]) < 11 && z > 165 && z < 195) return true;
  if (x >= -100 && x <= -21 && Math.abs(z - 154.6) < 3.1) return true;
  return pods.some(pod => {
    const [px,,pz] = pod.origin;
    return (x > px-2 && x < px+7 && z > pz+3 && z < pz+13)
      || (Math.abs(x-px) < pod.width/2+1.5 && z > pz-pod.depth/2-1.8 && z < pz+verandaEnd(pod)+1.9)
      || (Math.abs(x-px) < 2.25 && z > pz && z < 156.5);
  });
}
