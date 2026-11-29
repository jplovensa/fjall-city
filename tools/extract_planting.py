"""Extract the original planting positions from Fjäll City's source glTF export.

Usage: python tools/extract_planting.py city.glb public/assets/planting.json
"""
import json
import struct
import sys
from pathlib import Path
import numpy as np
from scipy import sparse
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

source, target = map(Path, sys.argv[1:])
data = source.read_bytes()
size = struct.unpack_from("<I", data, 12)[0]
model = json.loads(data[20:20 + size])
start = 28 + size
types = {5123: "<u2", 5125: "<u4", 5126: "<f4"}
width = {"SCALAR": 1, "VEC3": 3}

def accessor(index):
    info = model["accessors"][index]
    view = model["bufferViews"][info["bufferView"]]
    offset = start + view.get("byteOffset", 0) + info.get("byteOffset", 0)
    dtype = np.dtype(types[info["componentType"]])
    rank = width[info["type"]]
    stride = view.get("byteStride", dtype.itemsize * rank)
    return np.ndarray((info["count"], rank), buffer=data, dtype=dtype, offset=offset, strides=(stride, dtype.itemsize))

plants = []
for node in model["nodes"]:
    name = node.get("name", "").lower()
    if "trunk" not in name or "mesh" not in node:
        continue
    if not any(word in name for word in ("broadleaf", "palm", "canopy", "shade tree", "avenue", "grove")):
        continue
    primitive = model["meshes"][node["mesh"]]["primitives"][0]
    xyz = accessor(primitive["attributes"]["POSITION"])
    coords, inverse = np.unique(xyz.round(3), return_inverse=True, axis=0)
    faces = inverse[accessor(primitive["indices"]).reshape(-1, 3)]
    a, b = faces[:, [0, 1, 2]].ravel(), faces[:, [1, 2, 0]].ravel()
    graph = sparse.coo_matrix((np.ones(len(a), dtype=bool), (a, b)), shape=(len(coords), len(coords)))
    n, labels = connected_components(graph, directed=False)
    order = np.argsort(labels, kind="stable")
    ids = np.split(order, np.flatnonzero(np.diff(labels[order])) + 1)
    for rows in ids:
        if len(rows) < 6:
            continue
        p = coords[rows]
        bottom = p[:, 2].min()
        height = p[:, 2].max() - bottom
        if height < .62:
            continue
        x, y = p[p[:, 2] < bottom + .12, :2].mean(axis=0)
        # Position and height are authored in Blender's metre-scale Z-up coordinates.
        plants.append([round(float(x), 2), round(float(bottom), 2), round(float(-y), 2), round(float(height), 2), int("palm" in name)])
# Palm trunks were authored as separate rings. Merge their original sections.
palms = np.array([p[:4] for p in plants if p[4]])
links = cKDTree(palms[:, [0, 2]]).query_pairs(.43, output_type="ndarray")
graph = sparse.coo_matrix((np.ones(len(links)), (links[:, 0], links[:, 1])), shape=(len(palms), len(palms)))
_, groups = connected_components(graph, directed=False)
plants = [p for p in plants if not p[4]]
for group in np.unique(groups):
    rows = palms[groups == group]
    index = np.argmin(rows[:, 1])
    x, y, z, _ = rows[index]
    height = (rows[:, 1] + rows[:, 3]).max() - y
    if height > 1.35:
        plants.append([*[round(value, 2) for value in (x, y, z, height)], 1])
target.write_text(json.dumps(plants, separators=(",", ":")) + "\n")
print(f"{len(plants)} trees; {sum(p[4] for p in plants)} palms")
