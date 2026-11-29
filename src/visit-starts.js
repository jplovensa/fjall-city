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
    { zone: "veil", feet: [15, 7.22, 75.0], look: [15, 65] },
    { zone: "veil", feet: [9, 7.22, 68], look: [16, 65] },
  ],
  forest: [
    { zone: "forest", feet: [-145, 11.7, 89.5], look: [-152, 75] },
    { zone: "forest", feet: [-144, 11.5, 81.5], look: [-151, 75] },
  ],
  solara: [
    { zone: "estate", feet: [113, 7.04, -83.0], look: [113, -66] },
    { zone: "waterfront", feet: [113, 6.12, -138], look: [119, -131] },
  ],
  factory: [
    { zone: "factory", feet: [146.9, 7.55, 153.15], look: [124, 155] },
    { zone: "factory", feet: [139, 7.55, 155.2], look: [119, 159] },
    { zone: "factory", feet: [138, 7.55, 171.6], look: [132.5, 175] },
    { zone: "factory", feet: [128.7, 7.55, 178.2], look: [126.5, 174.3] },
  ],
};
