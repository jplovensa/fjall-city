"""Blender 4.3+: blender -b -t 8 -P tools/prepare_city.py -- input.glb public/assets [editorial.jpg]"""
import json
import math
import sys
from collections import defaultdict
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from finish_architecture import finish_architecture

source, output, *preview = sys.argv[sys.argv.index("--") + 1:]
out = Path(output).resolve()
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path(source).resolve()))
bpy.context.view_layer.update()
city = bpy.data.objects.get("Fjäll City")
finish_architecture(city)
groups = defaultdict(list)
roads = {
    "Arrival boulevard", "Inland loop road", "Waterfront district road",
    "Ribbon access road", "Forest approach", "Signature villa lane",
}
water = {"Lombok coastline and horizon", "Continuous freshwater mirror"}
collision = {"drive": [], "walk": [], "block": []}
map_lines = defaultdict(list)

def material_settings(name):
    if name.startswith("architecture | "):
        if any(k in name for k in ("timber", "teak", "soffit", "walnut")):
            return "wood", .61, 0, 1.15
        if any(k in name for k in ("limestone", "plaster", "render", "basalt")):
            return "stone", .84, 0, 1.4
        if any(k in name for k in ("zinc roof", "standing-seam roof", "pool water")):
            return "smooth", None, None, .64
        if "island meadow" in name:
            return "turf", .94, 0, 2.9
        if any(k in name for k in ("upholstery", "woven")):
            return "fabric", .92, 0, .18
        if "clay roof" in name:
            return "stone", .70, 0, .76
        return "", None, None, 1
    if any(k in name for k in ("grass", "meadow", "sedge")):
        return "turf", .92, .02, 2.4
    if "asphalt" in name:
        return "asphalt", .91, .02, 2.8
    if any(k in name for k in ("timber", "teak", "bark")):
        return "wood", .67, .0, 1.8
    if any(k in name for k in ("solar", "glass")):
        return "", .19 if "solar" in name else .23, .39 if "solar" in name else .18, 1
    if any(k in name for k in ("stone", "travertine", "paving", "pavers", "concrete", "sand", "textured", "rammed", "wall finish", "rock")):
        return "stone", .78, .0, 2
    return "", .73, .0, 1

def normal_image(name):
    size = 256
    rng = np.random.default_rng(sum(ord(c) for c in name))
    light = rng.normal(0, 1, (size, size))
    softened = (light + np.roll(light, 1, 0) + np.roll(light, 1, 1)) / 3
    x = np.arange(size) * (2 * math.pi / size)
    if name == "wood":
        field = .7 * np.sin(x[:, None] * 19 + .6 * np.sin(x[None, :] * 3)) + softened * .13
        strength = .27
    elif name == "fabric":
        field = .28 * (np.sin(x[:,None]*29) + np.sin(x[None,:]*31)) + softened*.12
        strength = .18
    elif name == "stone":
        field = (.3 * np.sin(x[:, None] * 12) * np.cos(x[None, :] * 17)) + softened * .53
        strength = .26
    else:
        field = softened
        strength = .44 if name == "turf" else .33
    u, v = (np.roll(field, -1, axis=i) - np.roll(field, 1, axis=i) for i in (1, 0))
    normals = np.stack((u * strength, v * strength, np.ones_like(field)), axis=-1)
    normals /= np.linalg.norm(normals, axis=-1)[..., None]
    pixels = np.ones((size, size, 4), dtype=np.float32)
    pixels[:, :, :3] = normals * .5 + .5
    image = bpy.data.images.new(name + " detail normal", size, size, alpha=False)
    image.colorspace_settings.name = "Non-Color"
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    return image

images = {}
for material in bpy.data.materials:
    name = material.name.lower()
    pattern, roughness, metallic, _tile = material_settings(name)
    shader = material.node_tree.nodes.get("Principled BSDF")
    if not shader:
        continue
    if roughness is not None:
        shader.inputs["Roughness"].default_value = roughness
        shader.inputs["Metallic"].default_value = metallic
    if any(k in name for k in ("water", "shallows")):
        shader.inputs["Metallic"].default_value = .12
        shader.inputs["Roughness"].default_value = .18
    if pattern and pattern != "smooth":
        if pattern not in images:
            images[pattern] = normal_image(pattern)
        texture = material.node_tree.nodes.new("ShaderNodeTexImage")
        texture.image = images[pattern]
        normal = material.node_tree.nodes.new("ShaderNodeNormalMap")
        normal.inputs["Strength"].default_value = .66
        material.node_tree.links.new(texture.outputs["Color"], normal.inputs["Color"])
        material.node_tree.links.new(normal.outputs["Normal"], shader.inputs["Normal"])

for item in list(bpy.data.objects):
    if item.type != "MESH":
        continue
    world = item.matrix_world.copy()
    root = item
    while root.parent and root.parent != city:
        root = root.parent
    district = root.name.split(" | ")[0]
    name = item.name
    if item.data.users > 1:
        item.data = item.data.copy()
    item.parent = None
    item.matrix_world = Matrix.Identity(4)
    item.data.transform(world)
    mesh = item.data
    mesh.update()
    mode = None
    if name in roads:
        mode = "drive"
    elif district in {"01", "03", "05", "12", "04", "13"} and any(k in name.lower() for k in (
        "landform", "walk", "promenade", "paving", "approach", "plinth upper", "pier", "lookout deck", "plaza", "bridge timber deck",
    )) and not any(k in name.lower() for k in ("kerb", "support", "rail", "fascia", "soffit")):
        mode = "walk"
    if mode:
        mesh.calc_loop_triangles()
        coords = [(round(v.co.x, 3), round(v.co.y, 3), round(v.co.z, 3)) for v in mesh.vertices]
        for tri in mesh.loop_triangles:
            if abs(tri.normal.z) < .22:
                continue
            collision[mode].extend(value for index in tri.vertices for value in coords[index])
        if mode == "drive":
            map_lines[name] = [coords[i][:2] for tri in mesh.loop_triangles for i in tri.vertices]
    if district in {"07", "08", "09", "10", "14", "16"} and any(k in name.lower() for k in (
        "facade", "façade", "stone wall", "wall finish", "room wall", "columns", "structural column",
    )):
        coords = [v.co for v in mesh.vertices]
        if coords:
            lo = [round(min(v[i] for v in coords), 2) for i in range(3)]
            hi = [round(max(v[i] for v in coords), 2) for i in range(3)]
            if hi[2] - lo[2] > 1.1 and max(hi[0] - lo[0], hi[1] - lo[1]) < 26:
                collision["block"].append(lo + hi)
    needs_uv = any(material_settings(m.name.lower())[0] for m in mesh.materials if m)
    if needs_uv:
        uv = mesh.uv_layers.active or mesh.uv_layers.new(name="Surface detail")
        for face in mesh.polygons:
            axis = max(range(3), key=lambda i: abs(face.normal[i]))
            a, b = [(1, 2), (0, 2), (0, 1)][axis]
            material = mesh.materials[face.material_index]
            tile = material_settings(material.name.lower())[3] if material else 2
            for loop in face.loop_indices:
                coord = mesh.vertices[mesh.loops[loop].vertex_index].co
                uv.data[loop].uv = (coord[a] / tile, coord[b] / tile)
    key = name if name in water else district
    groups[key].append(item)

for item in list(bpy.data.objects):
    if item.type != "MESH":
        bpy.data.objects.remove(item, do_unlink=True)
for name, items in groups.items():
    bpy.ops.object.select_all(action="DESELECT")
    for item in items:
        item.select_set(True)
    bpy.context.view_layer.objects.active = items[0]
    if len(items) > 1:
        bpy.ops.object.join()
    merged = bpy.context.object
    merged.name = name if name in water else "District " + name

# Export coarse walkable geometry in a compact binary buffer for the browser.
collision_dir = out / "navigation.bin"
drive = np.array(collision["drive"], dtype="<f4")
walk = np.array(collision["walk"], dtype="<f4")
blocks = np.array(collision["block"], dtype="<f4")
with collision_dir.open("wb") as file:
    file.write(np.array([drive.size, walk.size, blocks.size], dtype="<u4").tobytes())
    for values in [drive, walk, blocks]:
        file.write(values.tobytes())
(out / "road-map.json").write_text(json.dumps(map_lines, separators=(",", ":")))

bpy.ops.export_scene.gltf(
    filepath=str(out / "fjall-city.glb"), export_format="GLB",
    export_materials="EXPORT", export_cameras=False, export_lights=False,
    export_apply=True, export_yup=True, export_extras=False, export_unused_images=False,
)

if preview:
    scene = bpy.context.scene
    world = bpy.data.worlds.new("Coastal atmosphere")
    scene.world = world
    world.use_nodes = True
    texture = world.node_tree.nodes.new("ShaderNodeTexSky")
    texture.sky_type = "NISHITA"
    texture.sun_elevation = math.radians(26)
    texture.sun_rotation = math.radians(215)
    texture.air_density = 1.14
    texture.dust_density = 1.25
    world.node_tree.links.new(texture.outputs["Color"], world.node_tree.nodes["Background"].inputs[0])
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = .42
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 64
    scene.cycles.use_denoising = False
    scene.view_settings.view_transform = "AgX"
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 1000
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 92
    bpy.ops.object.camera_add(location=(69, -48, 24))
    camera = bpy.context.object
    camera.rotation_euler = (Vector((-5, 7, 7)) - camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.data.lens = 45
    camera.data.clip_end = 8000
    scene.camera = camera
    scene.render.filepath = str(Path(preview[0]).resolve())
    if len(preview) > 1:
        bpy.ops.wm.save_as_mainfile(filepath=str(Path(preview[1]).resolve()), compress=True)
    bpy.ops.render.render(write_still=True)
