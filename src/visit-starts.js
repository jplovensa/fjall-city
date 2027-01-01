import { harborViews, hillViews } from "./harbor-sites.js";
import { bridgeViews, civicViews } from "./district-sites.js";
import { coastalViews } from "./coastal-estate-site.js";
import { pods, podPoint, podRooms } from "./drop-pod-site.js";
import { campus, campusPoint } from "./campus-site.js";
import { veilPoint } from "./veil-site.js";
import { showroomPointAt, showroomRooms, solaraSites } from "./showroom-sites.js";

const roomStarts = id => showroomRooms[id].map(({ feet, target }) => {
  const [x, , z] = showroomPointAt(id, target);
  return { zone: id, feet: showroomPointAt(id, feet), look: [x,z] };
});

const veilStart = (feet, target) => {
  const [x, , z] = veilPoint(target);
  return { zone: "veil", feet: veilPoint(feet), look: [x,z] };
};

// First-person starting points use the same metre-scale coordinates as the
// city model. Secondary viewpoints can start visitors closer to a detail.
const campusStarts = id => campus[id].rooms.map(([, , target, feet]) => {
  const [x,,z]=campusPoint(id,target);
  return { zone:"campus", feet:campusPoint(id,feet), look:[x,z] };
});

const districtStarts = (id, views) => views.map(({feet,target,walkLook=target}) => ({
  zone:id, feet, look:[walkLook[0],walkLook[2]], targetHeight:walkLook[1],
}));

export const visitStarts = {
  "drop-pods": pods.flatMap(pod => podRooms(pod).map(({feet,target,look}) => {
    const [x,y,z] = podPoint(pod,look ?? target);
    return { zone: "drop-pods", feet: podPoint(pod,feet), look: [x,z], targetHeight: y };
  })),
  lab: campusStarts("lab"),
  studio: campusStarts("studio"),
  office: campusStarts("office"),
  workers: campusStarts("workers"),
  hall: districtStarts("hall", civicViews),
  "coastal-estate": districtStarts("coastal-estate", coastalViews),
  harbor: districtStarts("harbor", harborViews),
  "coastal-hills": districtStarts("coastal-hills", hillViews),
  bridge: districtStarts("bridge", bridgeViews),
  shelter: roomStarts("shelter"),
  veil: [
    veilStart([-40.05,-.07,1.1], [-40.05,1,-4.8]),
    veilStart([-40.05,0,.48], [-40.05,1,-4.8]),
    veilStart([-42.25,.016,-4.4], [-39.35,.98,-6.35]),
    veilStart([-41.65,.016,-4.55], [-38.5,.98,-1.7]),
    veilStart([-42.1,2.96,-3.1], [-38.7,3.9,-5.1]),
  ],
  forest: roomStarts("forest"),
  solara: solaraSites.flatMap(roomStarts),
  factory: [
    { zone: "campus", feet: [146.9, 7.55, 153.15], look: [124, 155] },
    { zone: "campus", feet: [139, 7.55, 155.2], look: [119, 159] },
    { zone: "campus", feet: [138, 7.55, 171.6], look: [132.5, 175] },
    { zone: "campus", feet: [128.7, 7.55, 178.2], look: [126.5, 174.3] },
  ],
};
