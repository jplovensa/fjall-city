// Origins and rotations register the furnished models to the city paving.
// Each Solara prototype can be shared by several plots without extra downloads.
import { landmark } from "./district-sites.js";

export const showroomSites = {
  landmark: { asset: "fjall-hall", version: "swept-canopy",
    plots: [[landmark.x, landmark.y-6.42*landmark.scale, landmark.z, landmark.yaw]],
    scale:landmark.scale },
  shelter: { asset: "shelter-of-sky", layers: ["shelter-of-sky-detail"], plots: [[-28.0, 8.22, 63.7, -.07]] },
  forest: { asset: "forest-sanctuary", plots: [[-164.0, 10.60, 85.1, .12]] },
  estate: { asset: "solara-estate", plots: [[112, 6.58, -67, Math.PI]] },
  waterfront: { asset: "solara-one-bedroom", plots: [
    [117, 5.71, -135, 0], [91, 5.63, -132, .09], [144, 5.56, -136, -.06], [172, 5.45, -128, -.12],
  ] },
  suites: { asset: "solara-two-bedroom", plots: [
    [92, 6.07, -22, Math.PI], [124, 5.94, -24, Math.PI + .08],
    [157, 6.18, -53, Math.PI], [181, 5.58, -78, Math.PI],
  ] },
};

export function showroomPoint(plot, [x, y, z]) {
  const [east, elevation, south, yaw] = plot;
  const u = Math.cos(yaw), v = Math.sin(yaw);
  return [east + u * x + v * z, elevation + y, south - v * x + u * z];
}

export const showroomPointAt = (id, point) => showroomPoint(showroomSites[id].plots[0], point);

export const showroomRooms = {
  shelter: [
    { label: "Villa exterior", eye: [15,9,23], feet: [-4.1,0,5.7], target: [0,1.2,0] },
    { label: "Living and dining", eye: [.8,1.65,-.4], feet: [.8,0,-.4], target: [-1.95,.75,1] },
    { label: "Kitchen", eye: [.3,1.65,.65], feet: [.3,0,.65], target: [-1.9,1.1,-3.15] },
    { label: "West bedroom", eye: [-6.1,1.65,2.6], feet: [-6.1,0,2.6], target: [-4.4,.85,.4] },
    { label: "East bedroom", eye: [6.1,1.65,2.6], feet: [6.1,0,2.6], target: [4.5,.85,.4] },
  ],
  forest: [
    { label: "Woodland setting", eye: [37,16,18], feet: [14,.15,-.85], target: [13.35,1.2,-8] },
    { label: "Pool courtyard", eye: [15.6,2.45,-5.5], feet: [15.9,.15,-5.35], target: [12.86,1.07,-6.78] },
    { label: "Living and dining", eye: [15.8,1.85,-8.63], feet: [15.8,.45,-8.63], target: [13.58,1.12,-10.53] },
    { label: "Kitchen pavilion", eye: [23,2.08,-6.18], feet: [23,.45,-6.18], target: [19.95,1.45,-7.36] },
    { label: "West garden suite", eye: [9.05,2,-10.44], feet: [9.05,.45,-10.44], target: [6.64,1.16,-12.1] },
    { label: "East garden suite", eye: [18.07,2,-10.46], feet: [18.07,.45,-10.46], target: [20.48,1.16,-12.1] },
    { label: "Bathing pavilion", eye: [8.65,2.03,-6.22], feet: [8.65,.45,-6.22], target: [7.32,1.35,-7.63] },
  ],
  estate: [
    { label: "Family estate", eye: [-33,20,-39], feet: [0,.43,-9.5], target: [0,3.9,.5] },
    { label: "Estate great room", eye: [12.2,5.65,3.1], feet: [12.2,4.03,3.1], target: [9.7,4.8,-.2] },
    { label: "Estate kitchen", eye: [16.7,5.65,-1.8], feet: [16.7,4.03,-1.8], target: [14.1,4.85,-4.2] },
    { label: "Estate primary suite", eye: [2.2,9.25,-9.1], feet: [2.2,7.63,-9.1], target: [2.2,8.4,-11.8] },
    { label: "Estate pool terrace", eye: [13,5.65,7.7], feet: [13,4.03,7.7], target: [21,4,11.5] },
  ],
  waterfront: [
    { label: "One-bedroom villa", eye: [15,8,16], feet: [5.35,.528,1.62], target: [0,1.3,0] },
    { label: "One-bedroom living", eye: [.75,2.148,.95], feet: [.75,.528,.95], target: [-1.7,1.1,.9] },
    { label: "One-bedroom suite", eye: [-3.45,2.148,1.1], feet: [-3.45,.528,1.1], target: [-5.6,1,-.2] },
  ],
  suites: [
    { label: "Two-bedroom villa", eye: [18,11,20], feet: [8.1,.72,5.2], target: [0,1.8,0] },
    { label: "Two-bedroom living", eye: [7.8,2.34,-3], feet: [7.8,.72,-3], target: [4.9,1.3,-3.6] },
    { label: "Two-bedroom suite 1", eye: [-9.3,2.34,1.6], feet: [-9.3,.72,1.6], target: [-7.6,1.2,1.1] },
    { label: "Two-bedroom suite 2", eye: [-1.2,2.34,1.6], feet: [-1.2,.72,1.6], target: [-3,1.2,1.1] },
  ],
};

export const solaraSites = ["estate", "waterfront", "suites"];
