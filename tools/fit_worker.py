"""Bind a posed MakeHuman workwear asset to the animated donor armature."""
import bpy
import bmesh
from mathutils import Matrix, kdtree


def keep_slots(obj, predicate):
    """Keep only the polygons of the requested wardrobe material."""
    mesh = bmesh.new()
    mesh.from_mesh(obj.data)
    rejected = [p for p in mesh.faces if not predicate(obj.data.materials[p.material_index].name)]
    bmesh.ops.delete(mesh, geom=rejected, context="FACES")
    loose = [vertex for vertex in mesh.verts if not vertex.link_faces]
    bmesh.ops.delete(mesh, geom=loose, context="VERTS")
    mesh.to_mesh(obj.data)
    mesh.free()


def fit_worker(path, donor, bind_pose):
    for bone in donor.pose.bones:
        bone.matrix_basis = bind_pose[bone.name]
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    body = next(obj for obj in bpy.context.scene.objects if obj.name.startswith("Sam | anatomical body") and obj.type == "MESH")
    shoes = next(obj for obj in bpy.context.scene.objects if obj.name == "shoes01")

    # Use posed anatomical and footwear meshes as the skinning donor.
    points, groups = [], []
    for obj in (body, shoes):
        deformed = obj.evaluated_get(graph)
        for vert, base in zip(deformed.data.vertices, obj.data.vertices):
            if not base.groups:
                continue
            points.append(deformed.matrix_world @ vert.co)
            groups.append([(obj.vertex_groups[g.group].name, g.weight)
                           for g in base.groups if g.weight > .004])
    tree = kdtree.KDTree(len(points))
    for index, pos in enumerate(points):
        tree.insert(pos, index)
    tree.balance()
    matrices = {bone.name: bone.matrix @ bone.bone.matrix_local.inverted() for bone in donor.pose.bones}
    to_armature = donor.matrix_world.inverted()

    previous = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    bpy.context.view_layer.update()
    result = []

    for obj in sorted(set(bpy.data.objects) - previous, key=lambda part: part.name):
        if obj.type != "MESH" or obj.name == "shoes03":
            continue
        world = obj.matrix_world.copy()
        obj.data = obj.data.copy()
        obj.parent = None
        obj.matrix_world = Matrix.Identity(4)
        obj.name = "Drew / " + obj.name
        slots = {name: obj.vertex_groups.new(name=name) for name in matrices}
        rigid_head = any(word in obj.name.lower() for word in ("hair", "teeth", "brow", "lash", "hardhat", "short02", "low-poly"))
        clothes = "worksuit" in obj.name
        if clothes:
            # The donor's native weighted trousers and boots supply the lower
            # garment. Preserve Drew's visor, hi-vis shirt, hands and face.
            keep_slots(obj, lambda name: "male_worksuit01" not in name)
        for vert in obj.data.vertices:
            pos = world @ vert.co
            if rigid_head or (not clothes and pos.z > 1.57):
                weights = [("head", 1.0)]
            else:
                torso = clothes and abs(pos.x) < .215 and pos.z < 1.37
                result_weights = {}
                for _, idx, distance in tree.find_n(pos, 5):
                    for name, weight in groups[idx]:
                        if torso and not name.startswith(("pelvis","spine_")):
                            continue
                        result_weights[name] = result_weights.get(name, 0) + weight / (.015 + distance)**2
                strongest = sorted(result_weights.items(), key=lambda pair: -pair[1])[:4]
                weight_sum = sum(value for _, value in strongest)
                weights = [(name, value / weight_sum) for name, value in strongest] if weight_sum else [("spine_02" if torso else "pelvis", 1.0)]
            blended = Matrix(((0,0,0,0),(0,0,0,0),(0,0,0,0),(0,0,0,0)))
            for name, weight in weights:
                slots[name].add([vert.index], weight, "REPLACE")
                blended += matrices[name] * weight
            # Inverse-bind the imported standing pose before enabling the new armature.
            vert.co = blended.inverted_safe() @ (to_armature @ pos)
        result.append(obj)
    for obj in set(bpy.data.objects) - previous - set(result):
        bpy.data.objects.remove(obj, do_unlink=True)
    return result
