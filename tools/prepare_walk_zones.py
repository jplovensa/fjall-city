"""Bake walkable floors and wall triangles in each collection stop.

python tools/prepare_walk_zones.py source.glb src/walk-zones.json public/assets/walk
The source uses Blender X/Y for the ground plane and Z for elevation.
"""
import json
import struct
import sys
from pathlib import Path

import numpy as np

source, config, output = map(Path, sys.argv[1:])
zones = json.loads(config.read_text())
output.mkdir(parents=True, exist_ok=True)
data = source.read_bytes()
size = struct.unpack_from("<I", data, 12)[0]
model = json.loads(data[20:20 + size])
start = 28 + size
types = {5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}

def read_accessor(index):
    accessor = model["accessors"][index]
    view = model["bufferViews"][accessor["bufferView"]]
    offset = start + view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
    dtype = np.dtype(types[accessor["componentType"]])
    length = {"SCALAR": 1, "VEC3": 3}[accessor["type"]]
    stride = view.get("byteStride", dtype.itemsize * length)
    return np.ndarray((accessor["count"], length), dtype=dtype, buffer=data, offset=offset, strides=(stride, dtype.itemsize))

def meshes(index, ancestors, transform):
    node = model["nodes"][index]
    names = (*ancestors, node["name"])
    transform = transform @ np.array(node.get("matrix", np.eye(4).ravel())).reshape((4, 4), order="F")
    if "mesh" in node:
        for primitive in model["meshes"][node["mesh"]]["primitives"]:
            xyz = read_accessor(primitive["attributes"]["POSITION"])
            triangles = read_accessor(primitive["indices"]).reshape(-1, 3)
            vertices = xyz @ transform[:3, :3].T + transform[:3, 3]
            yield names, vertices[triangles]
    for child in node.get("children", []):
        yield from meshes(child, names, transform)

def intersects(triangles, bounds):
    x0, z0, x1, z1 = bounds
    lo = triangles.min(axis=1)
    hi = triangles.max(axis=1)
    return (hi[:, 0] >= x0) & (lo[:, 0] <= x1) & (hi[:, 1] >= -z1) & (lo[:, 1] <= -z0)

def split_faces(triangles):
    normals = np.cross(triangles[:, 1] - triangles[:, 0], triangles[:, 2] - triangles[:, 0])
    area = np.linalg.norm(normals, axis=1)
    valid = area >= .001
    slope = abs(normals[:, 2]) / np.maximum(area, 1e-7)
    return triangles[valid & (slope >= .58)], triangles[valid & (slope < .72)]

root = model["scenes"][model.get("scene", 0)]["nodes"][0]
selected = {name for zone in zones.values() for name in zone["roots"]}
architecture = [(names, triangles) for names, triangles in meshes(root, (), np.eye(4)) if selected.intersection(names)]

for key, zone in zones.items():
    # The factory is built in the browser and already has its own surveyed
    # slabs, ramps and obstacles in factory-site.js.
    if not zone["roots"]:
        continue
    floors, walls = [], []
    for names, triangles in architecture:
        if not set(zone["roots"]).intersection(names):
            continue
        name = names[-1].lower()
        if key == "hall" and any(term in name for term in ("solar cell", "panel border", "glulam", "soffit", "fascia", "standing shell")):
            continue
        if "foliage" in name or ("canopy" in name and key == "hall"):
            continue
        if key == "forest" and name in {"finish | 4c663c", "finish | 61583f"}:
            continue
        floor, wall = split_faces(triangles[intersects(triangles, zone["bounds"])])
        floors.append(floor)
        walls.append(wall)
    parts = []
    for patches in (floors, walls):
        coords = np.concatenate(patches, axis=0)
        # Signed centimetres are sufficient for this metre-scale city model.
        values = np.rint(coords * 100)
        if values.min() < -32768 or values.max() > 32767:
            raise ValueError(f"{key} extends beyond the signed-centimetre format")
        rounded = values.astype("<i2")
        canonical = np.sort(rounded.view([("x", "<i2"), ("y", "<i2"), ("z", "<i2")]).reshape(-1, 3), axis=1)
        _, indices = np.unique(canonical, return_index=True, axis=0)
        parts.append(rounded[np.sort(indices)].ravel())
    with (output / (key + ".bin")).open("wb") as file:
        file.write(struct.pack("<II", *(len(part) for part in parts)))
        for part in parts:
            file.write(part.tobytes())
    print(key, *(f"{len(part)//9:,}" for part in parts), "surface/wall triangles")
