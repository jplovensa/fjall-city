"""Audit original architecture surfaces and remove duplicate and degenerate faces.

python tools/repair_collection.py original.glb repaired.glb audit.json
Navigation and browser meshes should both be rebuilt from the repaired source.
"""
import copy
import json
import struct
import sys
from pathlib import Path

import numpy as np

source, target, report = map(Path, sys.argv[1:])
raw = source.read_bytes()
size = struct.unpack_from("<I", raw, 12)[0]
model = json.loads(raw[20:20 + size])
blob = bytearray(raw[28 + size:])
source_bin = bytes(blob)
destinations = {
    "hall": {"04 | Fjäll square and civic gardens", "16 | Fjäll Hall and curved solar courtyard"},
    "shelter": {"Shelter of Sky"},
    "veil": {"Veil of Light"},
    "forest": {"Fjall Forest Resort"},
    "solara": {"10 | Solara Tide Waterfront"},
}
types = {5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}

def accessor(index):
    a = model["accessors"][index]
    v = model["bufferViews"][a["bufferView"]]
    width = {"SCALAR": 1, "VEC3": 3}[a["type"]]
    dtype = np.dtype(types[a["componentType"]])
    return np.ndarray((a["count"], width), dtype=dtype, buffer=source_bin,
                      offset=v.get("byteOffset", 0) + a.get("byteOffset", 0),
                      strides=(v.get("byteStride", width*dtype.itemsize), dtype.itemsize))

def walk(index, parent, group=None):
    node = model["nodes"][index]
    group = next((key for key, roots in destinations.items() if node["name"] in roots), group)
    transform = parent @ np.array(node.get("matrix", np.eye(4).ravel())).reshape(4,4, order="F")
    if group is not None and "mesh" in node:
        yield group, node, transform
    for child in node.get("children", []):
        yield from walk(child, transform, group)

def rank(primitive, name):
    material = model["materials"][primitive["material"]].get("name", "").lower()
    if "glass" in material and "solar" not in material:
        return 3
    if "wall finish" in material or "timber" in material:
        return 2
    return 1 if "finish" in name.lower() else 0

def add_index_accessor(indices):
    typ = 5123 if indices.max() < 65536 else 5125
    indices = indices.astype(types[typ])
    while len(blob) % 4:
        blob.append(0)
    view_index = len(model["bufferViews"])
    model["bufferViews"].append({"buffer":0, "byteOffset":len(blob), "byteLength":indices.nbytes, "target":34963})
    blob.extend(indices.tobytes())
    index = len(model["accessors"])
    model["accessors"].append({"bufferView":view_index,"componentType":typ,"count":indices.size,"type":"SCALAR"})
    return index

root = model["scenes"][model.get("scene",0)]["nodes"][0]
batches = {name: [] for name in destinations}
for name, node, transform in walk(root, np.eye(4)):
    for i, p in enumerate(model["meshes"][node["mesh"]]["primitives"]):
        coords = accessor(p["attributes"]["POSITION"])
        coords = coords @ transform[:3,:3].T + transform[:3,3]
        index = accessor(p["indices"]).reshape(-1,3)
        xyz = coords[index]
        batches[name].append((node,i,p,index,xyz,rank(p,node["name"])))

audit = {}
for name, batch in batches.items():
    # Prefer the authored visible finish when two materials own the same face.
    batch.sort(key=lambda row:-row[-1])
    faces = np.concatenate([row[4] for row in batch])
    v = np.rint(faces*1000).astype("<i4")
    v = np.sort(v.view([("x","<i4"),("y","<i4"),("z","<i4")]).reshape(-1,3), axis=1)
    _, survivors = np.unique(v,axis=0,return_index=True)
    finite_area = np.linalg.norm(np.cross(faces[:,1]-faces[:,0],faces[:,2]-faces[:,0]),axis=1)>1e-7
    keep = np.zeros(len(faces),dtype=bool)
    keep[survivors] = True
    keep &= finite_area
    changes = {}
    offset = 0
    for node, i, p, index, xyz, _ in batch:
        mask = keep[offset:offset+len(index)]
        offset += len(index)
        if mask.all():
            continue
        key = id(node)
        if key not in changes:
            changes[key] = (node,copy.deepcopy(model["meshes"][node["mesh"]]),[])
        obj,mesh,empty = changes[key]
        if mask.any():
            mesh["primitives"][i]["indices"] = add_index_accessor(index[mask])
        else:
            empty.append(i)
    for node,mesh,empty in changes.values():
        mesh["primitives"] = [p for i,p in enumerate(mesh["primitives"]) if i not in empty]
        if mesh["primitives"]:
            node["mesh"] = len(model["meshes"])
            model["meshes"].append(mesh)
        else:
            node.pop("mesh")
    audit[name] = {"trianglesReviewed":len(faces),"duplicateFaces":len(faces)-len(survivors),
                   "degenerateFaces":int((~finite_area).sum()),"facesRemoved":int((~keep).sum()),
                   "primitivesRepaired":len(changes)}
model["buffers"][0]["byteLength"] = len(blob)
while len(blob)%4:
    blob.append(0)
encoded = json.dumps(model,separators=(",",":")).encode()
encoded += b" "*((-len(encoded))%4)
target.write_bytes(struct.pack("<4sIIII",b"glTF",2,28+len(encoded)+len(blob),len(encoded),0x4E4F534A)
                   + encoded + struct.pack("<II",len(blob),0x004E4942)+blob)
report.write_text(json.dumps(audit,indent=2)+"\n")
print(report.read_text(),flush=True)
