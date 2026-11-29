// The source entrance is the survey anchor for the rebuilt villa.
export const veilSite = {
  origin: [18.2, 7.24, 72.8],
  entrance: [-40.05, 0, 0],
  yaw: Math.PI / 15,
};

export function veilPoint([x, y, z]) {
  const { origin, entrance, yaw } = veilSite;
  const dx = x - entrance[0], dz = z - entrance[2];
  return [
    origin[0] + Math.cos(yaw) * dx + Math.sin(yaw) * dz,
    origin[1] + y - entrance[1],
    origin[2] - Math.sin(yaw) * dx + Math.cos(yaw) * dz,
  ];
}
