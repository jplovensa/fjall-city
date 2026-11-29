"""Collection finishes and model repairs applied before the Blender district bake."""
import math
import random

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from repair_veil_furniture import repair_veil_furniture


def material(name, color, roughness=.72, metallic=0):
    result = bpy.data.materials.get("Architecture | " + name)
    if result:
        return result
    result = bpy.data.materials.new("Architecture | " + name)
    result.use_nodes = True
    shader = result.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metallic
    result.diffuse_color = (*color, 1)
    return result


PALETTES = {
    "shelter": {
        "a3a381": ("Shelter mineral render", (.57,.50,.40)),
        "d6d1c2": ("Shelter warm lime plaster", (.74,.67,.55)),
        "514d4a": ("Shelter standing-seam roof", (.13,.14,.141), .39, .56),
        "b5996e": ("Shelter teak deck", (.48,.30,.15)),
        "997153": ("Shelter oiled teak furniture", (.31,.169,.085)),
        "735439": ("Shelter end-grain teak furniture", (.24,.138,.068)),
        "e0dad2": ("Shelter woven floor rug", (.59,.51,.42), .96),
        "7f7c79": ("Shelter limestone floor", (.62,.58,.52)),
        "000000": ("Shelter charcoal frames", (.046,.048,.045), .41, .63),
    },
    "veil": {
        "e7ddc9": ("Veil pale lime plaster", (.78,.68,.55)),
        "987b60": ("Veil smoked teak screens", (.42,.25,.123)),
        "a38b70": ("Veil clay roof", (.47,.325,.21), .66),
        "9b693d": ("Veil oiled teak joinery", (.42,.24,.12)),
        "d5cebd": ("Veil sand limestone", (.68,.57,.42)),
        "7f7c79": ("Veil limestone floor", (.62,.55,.44)),
        "000000": ("Veil bronze frames", (.071,.052,.035), .38, .59),
    },
    "forest": {
        "784625": ("Forest charred timber cladding", (.246,.128,.063)),
        "b1a593": ("Forest warm lime plaster", (.60,.53,.40)),
        "201413": ("Forest folded zinc roof", (.075,.083,.078), .43, .64),
        "e2c585": ("Forest teak terrace", (.49,.365,.192)),
        "a58363": ("Forest teak furniture", (.35,.215,.12)),
        "3e3c36": ("Forest basalt floor", (.21,.218,.198)),
        "d6d1c2": ("Forest ivory mineral render", (.66,.59,.48)),
        "6a9d37": ("Forest island meadow", (.40,.45,.29)),
        "046580": ("Forest reflecting pool water", (.034,.193,.186), .16, 0),
    },
    "solara": {
        "f5f4ee": ("Solara shell mineral render", (.79,.73,.62)),
        "dbcfb2": ("Solara honed limestone floor", (.62,.54,.41)),
        "d8c9a8": ("Solara sand limestone", (.68,.58,.42)),
        "243e50": ("Solara standing-seam roof", (.095,.142,.151), .37, .59),
        "6c5b44": ("Solara dark bronze frames", (.081,.063,.041), .39, .60),
        "ece7da": ("Solara warm lime plaster", (.74,.66,.52)),
        "5b4433": ("Solara walnut furniture", (.23,.135,.071)),
    },
    "ribbon": {
        "776d60": ("Ribbon umber timber cladding", (.33,.235,.15)),
        "bcaa8d": ("Ribbon sand limestone", (.62,.53,.393)),
        "f3e7d4": ("Ribbon ivory mineral render", (.71,.61,.51)),
        "a8a8a0": ("Ribbon zinc roof", (.31,.321,.29), .44, .57),
    },
}


def add_paving(obj):
    """Fit laid stone courses to each authored terrace polygon and elevation."""
    matrix = obj.matrix_world
    top = max((matrix @ v.co).z for v in obj.data.vertices)
    corners = {(round(p.x, 4), round(p.y, 4)) for v in obj.data.vertices
               for p in [matrix @ v.co] if p.z > top - .001}
    if len(corners) != 4:
        return
    center = tuple(sum(p[i] for p in corners) / 4 for i in (0, 1))
    points = [Vector(p) for p in sorted(corners, key=lambda p: math.atan2(p[1]-center[1], p[0]-center[0]))]
    a = points[1] - points[0]
    b = points[3] - points[0]
    width, depth = a.length, b.length
    a.normalize()
    b.normalize()
    if abs(a.dot(b)) > .03:
        return
    rng = random.Random(obj.name)
    palette = [material("Terrace limestone course "+str(i), tuple(c*factor for c in (.61,.54,.41)))
               for i, factor in enumerate((.93,.98,1.02,1.07))]
    mortar = material("Terrace limestone joints", (.30,.278,.234))
    obj.data.materials.clear()
    obj.data.materials.append(mortar)
    for polygon in obj.data.polygons:
        polygon.material_index = 0
    # Leave room for position quantization in the district GLB. Keeping the
    # grout bed below the source level prevents stones and joints intersecting.
    inverse = matrix.inverted()
    for vertex in obj.data.vertices:
        point = matrix @ vertex.co
        if point.z > top-.001:
            point.z -= .032
            vertex.co = inverse @ point
    vertices, faces, tones = [], [], []
    rows = math.ceil(depth / .78)
    columns = math.ceil(width / 1.23)
    for r in range(rows):
        v0, v1 = r*depth/rows, (r+1)*depth/rows
        edges = [0] + [(c+.5*(r%2))*width/columns for c in range(1, columns)] + [width]
        for u0,u1 in zip(edges, edges[1:]):
            faces.append(tuple(range(len(vertices),len(vertices)+4)))
            for u,v in [(u0+.009,v0+.009),(u1-.009,v0+.009),(u1-.009,v1-.009),(u0+.009,v1-.009)]:
                pos = points[0] + u*a + v*b
                vertices.append((pos.x,pos.y,top+.020))
            tones.append(rng.randrange(len(palette)))
    mesh = bpy.data.meshes.new(obj.name+" | laid stone")
    mesh.from_pydata(vertices,[],faces)
    for shade in palette:
        mesh.materials.append(shade)
    for polygon, tone in zip(mesh.polygons,tones):
        polygon.material_index = tone
    detail = bpy.data.objects.new(obj.name+" | laid stone",mesh)
    bpy.context.scene.collection.objects.link(detail)
    detail.parent = obj.parent
    if detail.parent:
        detail.matrix_parent_inverse = detail.parent.matrix_world.inverted()
    bpy.context.view_layer.update()


def finish_shell(obj, world):
    """Assign the roof, fascia, soffit and walls on the authored curved shell."""
    finishes = [
        material("Shelter standing-seam roof", (.13,.14,.141), .39, .56),
        material("Shelter warm teak soffit", (.47,.30,.157)),
        material("Shelter mineral render", (.57,.50,.40)),
    ]
    slots = []
    for finish in finishes:
        slots.append(len(obj.data.materials))
        obj.data.materials.append(finish)
    normal_matrix = world.to_3x3().inverted().transposed()
    for face in obj.data.polygons:
        z = (world @ face.center).z
        slope = (normal_matrix @ face.normal).normalized().z
        if z > 10.78 and slope > .33:
            face.material_index = slots[0]
        elif z > 10.43 and slope < -.32:
            face.material_index = slots[1]
        else:
            face.material_index = slots[2]
        # Shade the curved shell continuously while keeping its fascia sharp.
        if z > 10.78 and abs(slope) > .38:
            face.use_smooth = True


def add_roof_seams(obj, world):
    """Project raised standing seams onto Shelter of Sky's roof skin."""
    roof = [world @ vertex.co for vertex in obj.data.vertices]
    bvh = BVHTree.FromPolygons(roof, [face.vertices[:] for face in obj.data.polygons])
    x0, y0, z0 = (min(v[i] for v in roof) for i in range(3))
    x1, y1, z1 = (max(v[i] for v in roof) for i in range(3))
    vertices, faces = [], []
    for i in range(1, round((x1-x0)/.61)):
        x = x0 + .61*i
        last = None
        for j in range(math.ceil((y1-y0)/.15)):
            y = y0 + .10 + .15*j
            hit, normal, _, _ = bvh.ray_cast(Vector((x,y,z1+1)), Vector((0,0,-1)))
            if hit is None or abs(normal.z) < .31 or hit.z < z0+.08:
                last = None
                continue
            row = [(x+dx,y,hit.z+dz) for dx,dz in [(-.017,.004),(0,.039),(.017,.004)]]
            if last is not None and abs(vertices[last+1][2]-row[1][2]) < .18:
                now = len(vertices)
                faces.extend([(last,last+1,now+1,now),(last+1,last+2,now+2,now+1)])
            last = len(vertices)
            vertices.extend(row)
    if not faces:
        return
    mesh = bpy.data.meshes.new("Shelter raised roof seams")
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(material("Shelter roof seam caps", (.182,.172,.148), .40, .62))
    seams = bpy.data.objects.new(mesh.name, mesh)
    bpy.context.scene.collection.objects.link(seams)
    seams.parent = obj.parent
    if seams.parent:
        seams.matrix_parent_inverse = seams.parent.matrix_world.inverted()


def rebuild_terrace_upholstery(obj):
    """Replace the thin, fragmented lounger upholstery with closed cushions."""
    placement = obj.parent
    angle = math.radians(12)
    weave = material("Shelter oatmeal upholstery", (.69,.58,.44), .91)
    pillow = material("Shelter ivory upholstery", (.77,.71,.60), .94)
    for x,y in [(-30.085,-66.16),(-24.725,-64.95)]:
        for label, center, size, radius, finish in [
            ("Terrace seat cushion", (x,y,8.655), (.935,1.94,.218), .061, weave),
            ("Terrace lumbar pillow", (x-.139,y+.654,8.815), (.647,.342,.102), .047, pillow),
        ]:
            bpy.ops.mesh.primitive_cube_add(size=1, location=center)
            cushion = bpy.context.object
            cushion.name = "Shelter " + label
            cushion.dimensions = size
            bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
            cushion.rotation_euler.z = angle
            cushion.data.materials.append(finish)
            bevel = cushion.modifiers.new("Rounded upholstered seams", "BEVEL")
            bevel.width, bevel.segments = radius, 5
            for face in cushion.data.polygons:
                face.use_smooth = True
            cushion.modifiers.new("Upholstery corner normals", "WEIGHTED_NORMAL")
            bpy.ops.object.convert(target="MESH")
            bpy.context.view_layer.update()
            cushion.parent = placement
            cushion.matrix_parent_inverse = placement.matrix_world.inverted()
    bpy.data.objects.remove(obj, do_unlink=True)


def finish_architecture(city):
    veil = bpy.data.objects.get("Veil of Light")
    if veil:
        repair_veil_furniture(veil, material)
        bpy.context.view_layer.update()
    for obj in list(bpy.context.scene.objects):
        if obj.type != "MESH":
            continue
        root = obj
        while root.parent and root.parent != city:
            root = root.parent
        district = root.name.split(" | ")[0]
        world = obj.matrix_world.copy()
        location = sum((world @ Vector(p) for p in obj.bound_box), Vector()) / 8
        if district == "15" and -24 < location.x < 20 and -12 < location.y < 12:
            bpy.data.objects.remove(obj, do_unlink=True)
            continue
        if district == "08" and obj.name in {"Foliage | 37511a", "Finish | 4c663c", "Finish | 61583f"}:
            bpy.data.objects.remove(obj, do_unlink=True)
            continue
        if district in {"03", "07", "08", "09", "10", "13", "14"} and obj.data.users > 1:
            obj.data = obj.data.copy()
        if obj.name.startswith("Paved lot surround | "):
            add_paving(obj)
        place = {"07":"ribbon", "08":"forest", "10":"solara"}.get(district)
        if district == "09":
            place = "shelter" if location.x < 0 else "veil"
        if not place:
            continue
        if place == "shelter" and obj.name == "Finish | cdc5b8":
            rebuild_terrace_upholstery(obj)
            continue
        palette = PALETTES[place]
        for index, current in enumerate(obj.data.materials):
            if not current:
                continue
            name = current.name
            label, _, code = name.partition(" | ")
            if place == "shelter" and label == "Finish" and code == "a3a381":
                finish_shell(obj, world)
                break
            if place == "shelter" and label == "Finish" and code == "514d4a":
                add_roof_seams(obj, world)
            if label in {"Finish", "Wall finish"} and code in palette:
                obj.data.materials[index] = material(*palette[code])
            if place == "solara" and label == "Glass" and code == "59bcb5":
                pool = material("Solara pool water", (.022,.255,.242), .21)
                obj.data.materials[index] = pool
