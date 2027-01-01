import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { TriangleSurface } from "./navigation.js";

export const coastalGroundPattern = /^(?:Ground(?: pale)?|Cliff (?:ochre|pale|shadow))$/;

export function surveyCoastalGround(meshes) {
  const triangles = [];
  const point = new Vector3();
  for (const mesh of meshes) {
    if (!coastalGroundPattern.test(mesh.material?.name ?? "")) continue;
    const vertices = mesh.getVerticesData("position");
    const indices = mesh.getIndices();
    if (!vertices || !indices) continue;
    const matrix = mesh.computeWorldMatrix(true);
    const world = new Float32Array(vertices.length);
    for (let i = 0; i < vertices.length; i += 3) {
      point.fromArray(vertices, i);
      Vector3.TransformCoordinatesToRef(point, matrix, point);
      world.set([point.x, -point.z, point.y], i);
    }
    for (const index of indices) {
      const offset = index * 3;
      triangles.push(world[offset], world[offset + 1], world[offset + 2]);
    }
  }
  const terrain = new TriangleSurface(new Float32Array(triangles), 6);
  return (x, z) => terrain.height(x, -z);
}
