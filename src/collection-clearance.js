import { bridgeBounds, civicBounds } from "./district-sites.js";
import { cityHarborBounds } from "./harbor-sites.js";
import { inCampusPlot } from "./campus-site.js";
import { showroomSites } from "./showroom-sites.js";

// Reserve each building footprint plus enough room for its eaves and the
// mature crowns of the photographed trees.
const footprints = {
  shelter: [-13, 13, -8, 8],
  forest: [-1, 28, -19, 1],
  estate: [-28.5, 28.5, -19, 19],
  waterfront: [-10, 10, -5.3, 5.4],
  suites: [-12.3, 12.3, -8.8, 9.5],
};
const originalPlots = [civicBounds, bridgeBounds, cityHarborBounds, [8.2,60.1,24.9,74.9]];

function onPlot(x, z, [east, , south, angle], [left, right, near, far]) {
  const dx = x - east, dz = z - south;
  const u = Math.cos(angle), v = Math.sin(angle);
  const a = dx * u - dz * v, b = dx * v + dz * u;
  return a >= left && a <= right && b >= near && b <= far;
}

export function blocksPlanting(x, z) {
  return inCampusPlot(x,z) || originalPlots.some(([west,north,east,south]) => x >= west && x <= east && z >= north && z <= south) ||
    Object.entries(footprints).some(([id,bounds]) =>
      showroomSites[id].plots.some(plot => onPlot(x, z, plot, bounds)));
}
