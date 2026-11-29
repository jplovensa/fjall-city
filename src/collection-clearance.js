// Exclude the citywide planting scatter where its mature crowns would intrude
// into covered rooms, glazing, and visitor aisles. The authored gardens stay.
const buildings = [
  [-23.4, -9.65, 14.35, 9.65],
  [-37.5, 57.4, -18.55, 68.96],
  [9.0, 62.7, 22.4, 73.7],
  [-161.35, 72.5, -139.75, 83.8],
  [90.7, -79.7, 133.0, -55.15],
];
const shoreVillas = [[91, -132], [117, -135], [144, -136], [172, -128],
  [92, -22], [124, -24], [157, -53], [181, -78]];

export function blocksPlanting(x, z) {
  return buildings.some(([west, north, east, south]) => x >= west && x <= east && z >= north && z <= south) ||
    shoreVillas.some(([cx, cz]) => Math.abs(cx - x) <= 6.8 && Math.abs(cz - z) <= 4.8);
}
