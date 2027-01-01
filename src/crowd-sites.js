import { labHosts, labWalkers } from "./lab-people.js";
import { campusPoint } from "./campus-site.js";
import { showroomPoint, showroomSites } from "./showroom-sites.js";
import { veilPoint } from "./veil-site.js";

const standing = (model, point, yaw, look = 0) => ({ model, point, yaw, look });
const walking = (model, point, to, look = 0) => ({ model, point, to, look });
const pair = (point, yaw, models, looks = [0, 1]) => {
  const [x, y, z] = point;
  return [
    standing(models[0], point, yaw, looks[0]),
    standing(models[1], [x + 1.25 * Math.sin(yaw), y, z + 1.25 * Math.cos(yaw)], yaw + Math.PI + .14, looks[1]),
  ];
};
const at = (id, point) => showroomPoint(showroomSites[id].plots[0], point);

export const crowdSites = [
  { name: "Fjäll Hall courtyard", zone: "hall", cast: [
    ...pair([-18.8, 6.41, 1], 1.85, ["maya", "sam"]),
    ...pair([-10.4, 6.41, 4.66], 1.76, ["harper", "hiker"], [1, 0]),
    standing("hiker", [9.3, 6.41, -4.4], -.8, 1),
    walking("sam", [-3, 6.41, -5.5], [4, 6.41, -5.5], 1),
    walking("maya", [18, 6.42, 9.4], [22.5, 6.42, 9.4], 1),
  ] },
  { name: "Shelter of Sky", zone: "shelter", cast: [
    ...pair(at("shelter", [-4.5, 0, 7.7]), .58, ["maya", "sam"], [1, 0]),
    standing("harper", at("shelter", [-.25, 0, -.85]), -1.35),
  ] },
  { name: "Veil of Light", zone: "veil", cast: [
    ...pair(veilPoint([-41.5, .016, -5.55]), Math.PI / 2 + Math.PI / 15, ["harper", "sam"], [1, 1]),
    standing("maya", veilPoint([-40.65, 0, 2.22]), -.24, 1),
  ] },
  { name: "Forest Sanctuary", zone: "forest", cast: [
    ...pair(at("forest", [14.82, .15, -5.52]), -1.55, ["hiker", "maya"], [0, 1]),
    standing("sam", at("forest", [21.9, .45, -6.13]), -2.1, 1),
    walking("sam", at("forest", [11, .15, -.85]), at("forest", [18.6, .15, -.85]), 1),
  ] },
  { name: "Solara Tide estate", zone: "estate", cast: [
    ...pair(at("estate", [13, 4.03, 6.25]), -Math.PI / 2, ["harper", "maya"]),
    standing("sam", at("estate", [11.04, 4.03, 3.15]), -.8, 1),
  ] },
  ...["waterfront", "suites"].flatMap((zone) => showroomSites[zone].plots.map((plot, index) => {
    const waterfront = zone === "waterfront";
    const front = waterfront ? [5.35, .528, .28] : [8.65, .72, 4.13];
    const models = index % 2 ? ["hiker", "maya"] : ["sam", "harper"];
    const cast = pair(front, waterfront ? -Math.PI / 2 : Math.PI / 2, models, [index % 3, (index + 1) % 3]);
    if (!index) cast.push(standing("maya", waterfront ? [.75, .528, -.2] : [7.8, .72, -4.22], -1.5, 2));
    return {
      name: `Solara Tide ${zone} ${index + 1}`, zone,
      plot, referencePlot: showroomSites[zone].plots[0],
      cast: cast.map(actor => ({
        ...actor, yaw: actor.yaw + plot[3], samplePoint: showroomPoint(showroomSites[zone].plots[0], actor.point),
        point: showroomPoint(plot, actor.point),
      })),
    };
  })),
  { name: "Materials Lab", zone: "campus", cast: [
    ...labHosts.map(host => ({ ...host, host })),
    ...labWalkers,
  ] },
  { name: "Fjäll Group Office", zone: "campus", cast: [
    ...pair(campusPoint("office", [0, 0, 3.5]), 1.57, ["harper", "sam"]),
    standing("maya", campusPoint("office", [5.4, 0, 1.62]), -.65, 2),
  ] },
  { name: "GreenShift Studio", zone: "campus", cast: [
    ...pair(campusPoint("studio", [2.6, 0, 1.9]), 1.57, ["sam", "harper"], [2, 2]),
    standing("hiker", campusPoint("studio", [-1.8, 0, 2.82]), -2.45, 1),
  ] },
  { name: "Workers’ shelter", zone: "campus", cast: [
    ...pair(campusPoint("workers", [2.7, 0, .24]), 1.57, ["worker", "sam"], [0, 2]),
    standing("worker", campusPoint("workers", [.45, 0, -2.04]), -1.3, 1),
  ] },
  { name: "EPS factory visitor route", zone: "campus", cast: [
    ...pair([137.55, 7.55, 172.61], -1.52, ["worker", "harper"], [0, 2]),
    walking("worker", [135.5, 7.55, 155.2], [141.4, 7.55, 155.2], 1),
    standing("sam", [145.6, 7.55, 153.1], 1.2, 2),
  ] },
  { name: "Arrival boulevard", cast: [
    ...pair([-43, 5.45, -142.2], 1.4, ["hiker", "sam"]),
    ...pair([-33.9, 5.45, -144], -1.55, ["harper", "maya"]),
    walking("sam", [26, 5.85, -145], [32, 5.85, -145], 1),
  ] },
  { name: "East garden promenade", cast: [
    ...pair([6, 5.52, -104], 1.3, ["maya", "hiker"], [1, 0]),
    walking("sam", [16, 5.35, -104], [23, 5.35, -104], 2),
    ...pair([28, 4.1, -86], 2.55, ["hiker", "harper"]),
  ] },
  { name: "Bathhouse gardens", cast: [
    ...pair([-76, 6, -132], 1.7, ["sam", "maya"]),
    standing("hiker", [-74, 5.7, -131], -1.9, 1),
  ] },
  { name: "Orchard ridge", cast: [
    ...pair([-93, 10.32, 72], -.65, ["hiker", "maya"]),
    walking("sam", [-94, 10.33, 68], [-90, 10.6, 65], 1),
  ] },
  { name: "Village path", cast: [
    ...pair([-28, 8.5, 114.5], 1.68, ["sam", "harper"], [0, 2]),
    walking("maya", [-22, 8.5, 115], [-15, 8.5, 116], 2),
  ] },
  { name: "Fjäll Harbor pier", cast: [
    standing("worker", [-12.9,3.48,-188.6], 1.07, 1),
    walking("maya", [-8.2,3.48,-190.2], [-8.2,3.48,-182.6], 2),
  ] },
  { name: "Ribbon Pier landing", cast: [
    standing("harper", [142.2,3.36,-298.4], 1.80, 2),
    walking("sam", [141.6,3.36,-295.8], [146.2,3.36,-295.8], 1),
  ] },
  { name: "East neighbourhood", cast: [
    ...pair([62, 6.45, 24], 1.7, ["maya", "sam"], [2, 1]),
    ...pair([88, 6.58, 35], 1.57, ["harper", "hiker"]),
    walking("sam", [74, 6.65, 26], [82, 6.8, 26], 2),
    walking("harper", [144, 6.45, 23], [151, 6.45, 23], 1),
    ...pair([165, 6.7, 27], 1.57, ["harper", "maya"]),
    ...pair([186, 6.48, 29], 1.7, ["hiker", "sam"], [1, 2]),
  ] },
];

// Check each walking segment against the tour's floor and obstacle data.
export function placeCrowdActor(actor, site, city, walkZone) {
  const { point, to, samplePoint = point } = actor;
  const length = to ? Math.hypot(to[0] - point[0], to[2] - point[2]) : 0;
  const count = Math.ceil(length / .2);
  const heights = [];
  for (let i = 0; i <= count; i++) {
    const [x, y, z] = count ? point.map((value, axis) => value + (to[axis] - value) * i / count) : samplePoint;
    let floor;
    if (walkZone) {
      floor = walkZone.sample(x, z, y, { up: .30, down: .38 });
    } else {
      floor = city.walkHeight(x, z, y + .35);
      const road = city.roadHeight(x, z);
      if (floor !== null && (Math.abs(floor - y) > .4 || city.blocksWalking(x, floor, z, .33) ||
          (road !== null && floor <= road + .078))) floor = null;
    }
    if (floor === null) return null;
    heights.push(floor + (site.plot ? site.plot[1] - site.referencePlot[1] : 0));
  }
  return { length, heights };
}
