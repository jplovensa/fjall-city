import { veilPoint } from "./veil-site.js";

const veilStart = (feet, target) => {
  const [x, , z] = veilPoint(target);
  return { zone: "veil", feet: veilPoint(feet), look: [x,z] };
};

// First-person starting points use the same metre-scale coordinates as the
// city model. Secondary viewpoints can start visitors closer to a detail.
export const visitStarts = {
  hall: [
    { zone: "hall", feet: [5, 6.42, 15.6], look: [-6, 1] },
    { zone: "hall", feet: [2.5, 6.42, 5.6], look: [-9, -.5] },
  ],
  shelter: [
    { zone: "shelter", feet: [-29, 8.28, 72.2], look: [-27, 62] },
    { zone: "shelter", feet: [-33.4, 8.28, 66.6], look: [-28, 62.5] },
  ],
  veil: [
    veilStart([-40.05,-.07,1.1], [-40.05,1,-4.8]),
    veilStart([-40.05,0,.48], [-40.05,1,-4.8]),
    veilStart([-42.25,.016,-4.4], [-39.35,.98,-6.35]),
    veilStart([-41.65,.016,-4.55], [-38.5,.98,-1.7]),
    veilStart([-42.1,2.96,-3.1], [-38.7,3.9,-5.1]),
  ],
  forest: [
    { zone: "forest", feet: [-145, 10.64, 88.5], look: [-152, 76] },
    { zone: "forest", feet: [-141.7, 10.65, 86.5], look: [-151.9, 78.2] },
    { zone: "forest", feet: [-154.5, 10.7, 78.1], look: [-145, 78.9] },
  ],
  solara: [
    { zone: "estate", feet: [113, 7.04, -83.0], look: [113, -66] },
    { zone: "waterfront", feet: [113, 6.12, -138], look: [119, -131] },
    { zone: "suites", feet: [94.5, 6.26, -13.0], look: [92.5, -22.0] },
  ],
  factory: [
    { zone: "factory", feet: [146.9, 7.55, 153.15], look: [124, 155] },
    { zone: "factory", feet: [139, 7.55, 155.2], look: [119, 159] },
    { zone: "factory", feet: [138, 7.55, 171.6], look: [132.5, 175] },
    { zone: "factory", feet: [128.7, 7.55, 178.2], look: [126.5, 174.3] },
  ],
};
