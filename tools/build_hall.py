"""Build Fjäll Hall's solar pavilion and furniture for export to the city."""
import math
import sys
from collections import defaultdict

import bpy
from mathutils import Vector

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)

def finish(name, rgb, roughness, metalness=0, emission=0):
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*rgb, 1)
    material.use_nodes = True
    shader = material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*rgb, 1)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metalness
    if emission:
        shader.inputs["Emission Color"].default_value = (*rgb, 1)
        shader.inputs["Emission Strength"].default_value = emission
    return material

oak = finish("Oiled glulam | Fjäll Hall", (.37, .206, .102), .61)
wood = finish("Smoked teak | Fjäll Hall", (.23, .115, .051), .67)
aluminium = finish("Anodised graphite | Fjäll Hall", (.055, .077, .085), .32, .75)
stone = finish("Honed limestone | Fjäll Hall", (.55, .49, .38), .84)
solar = [
    finish("Photovoltaic laminate " + str(i) + " | Fjäll Hall", rgb, .26, .46)
    for i, rgb in enumerate(((.047,.079,.107),(.053,.087,.117),(.060,.096,.131)))
]
light = finish("Warm opal diffuser | Fjäll Hall", (1, .69, .36), .35, emission=1.3)
groups = defaultdict(list)

def point(x, y, z):
    return (x, -z, y)

def assign(obj, material, name):
    obj.name = name
    obj.data.materials.append(material)
    groups[name, material].append(obj)
    return obj

def box(name, material, center, size, bevel=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=point(*center))
    obj = bpy.context.object
    obj.scale = (size[0], size[2], size[1])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        mod = obj.modifiers.new("Rounded edges", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        mod = obj.modifiers.new("Weighted normals", "WEIGHTED_NORMAL")
        for mod in list(obj.modifiers):
            bpy.ops.object.modifier_apply(modifier=mod.name)
    assign(obj, material, name)

def pillar(name, material, a, b, radius):
    start, end = Vector(point(*a)), Vector(point(*b))
    axis = end - start
    bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=radius, depth=axis.length,
                                      location=(start+end)/2)
    obj = bpy.context.object
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = axis.to_track_quat('Z', 'Y')
    for face in obj.data.polygons:
        face.use_smooth = len(face.vertices) == 4
    assign(obj, material, name)

def roof(x, z):
    u = (x + 4.25) / 18
    v = z / 9
    return 10.25 + 2.78*math.cos(1.28*u) + .96*v*v + .92*u*v + .46*math.sin(math.pi*u)*v

def edge_offset(x, z):
    u = (x + 4.25) / 18
    return z * (1.025 + .080*u*u + .065*math.cos(math.pi*u))

def strip(name, material, x0, x1, z0, z1, top, depth, columns, rows=1):
    mesh = bpy.data.meshes.new(name)
    vertices, faces = [], []
    stride = rows + 1
    surface_size = (columns + 1) * stride
    for offset in (0, -depth):
        for col in range(columns + 1):
            x = x0 + (x1 - x0) * col / columns
            for row in range(stride):
                z = z0 + (z1 - z0) * row / rows
                vertices.append(point(x, roof(x,z) + top + offset, edge_offset(x,z)))
    for col in range(columns):
        for row in range(rows):
            a = col * stride + row
            quad = (a, a + 1, a + stride + 1, a + stride)
            faces.extend((quad, tuple(i + surface_size for i in reversed(quad))))
    boundary = (
        [i for i in range(stride)] +
        [col * stride + rows for col in range(1, columns + 1)] +
        [columns * stride + row for row in reversed(range(rows))] +
        [col * stride for col in reversed(range(1, columns))]
    )
    for i, a in enumerate(boundary):
        b = boundary[(i + 1) % len(boundary)]
        faces.append((b, a, a + surface_size, b + surface_size))
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    uv = mesh.uv_layers.new(name="Physical timber grain")
    for face in mesh.polygons:
        for index in face.loop_indices:
            x, neg_z, y = vertices[mesh.loops[index].vertex_index]
            uv.data[index].uv = (x / 2.8, (-neg_z if abs(face.normal.z) > .5 else y) / .45)
    obj = bpy.data.objects.new(name,mesh)
    bpy.context.scene.collection.objects.link(obj)
    assign(obj,material,name)

strip("Continuous aluminium roof skin", aluminium, -22, 13.5, -8.85, 8.85, 0, .20, 72, 48)
for i in range(24):
    z = -8.53 + i*.723
    strip("Curved glulam ribs", oak, -21.95, 13.45, z-.072,z+.072, -.19,.39,48)
    for j in range(16):
        x = -21.79 + j*2.19
        strip("Framed photovoltaic modules", solar[(i+j*7)%3],
              x+.028,x+2.16,z-.337,z+.337,.026,.026,4)

for z in (-8.14, 8.14):
    for x in (-18.6,-8.6,1.4,10.5):
        pillar("Courtyard columns", aluminium, (x,6.405,z),
               (x+(.20 if x<0 else -.20),roof(x,z)-.43,edge_offset(x,z)),.154)
        box("Limestone column shoes", stone, (x,6.53,z),(.51,.25,.51),.025)
        branch_x = x + (1.34 if x < 0 else -1.34)
        branch_z=z-.48*math.copysign(1,z)
        pillar("Raking steel braces", aluminium, (x,roof(x,z)-1.37,z),
               (branch_x,roof(branch_x,branch_z)-.40,edge_offset(branch_x,branch_z)),.061)

for z in (-5.42,0,5.42):
    strip("Concealed graphite lighting channels", aluminium, -20.9, 12.4, z-.042,z+.042, -.581,.062,42)
    strip("Warm linear light", light, -20.8, 12.3, z-.024,z+.024, -.639,.012,42)

# The central oval outlines the suspended city mark without changing the
# footprint or obstructing the hall’s pedestrian aisle.
for i in range(72):
    a,b=(2*math.pi*k/72 for k in (i,i+1))
    def oval(t,y):
        return (-4.15+2.25*math.cos(t),y,2.65*math.sin(t))
    pillar("Suspended bronze halo",aluminium,oval(a,10.20),oval(b,10.20),.039)
    pillar("Halo lighting",light,oval(a,10.16),oval(b,10.16),.018)
for z in (-2.22,2.22):
    pillar("Logo suspension",aluminium,(-4.15,9.91,z),(-4.15,roof(-4.15,z)-.40,z),.021)
box("Fjäll City suspended sign backing",aluminium,(-4.15,9.59,0),(.16,1.03,4.74),.08)

for x,z in ((-14.0,-5.85),(-4.85,5.85),(6.1,5.85),(6.1,-5.85)):
    for dx in (-1.08,1.08):
        box("Bench feet", stone, (x+dx,6.56,z),(.36,.31,.56),.035)
    for row in range(6):
        box("Solid teak seating", wood, (x,6.77,z+(.096*row-.24)),(2.77,.112,.084),.016)

# Batch static geometry by architectural use and material. Collision uses the
# named columns and benches, while the existing plaza supplies the grade.
for objects in groups.values():
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects)>1:
        bpy.ops.object.join()

bpy.ops.export_scene.gltf(filepath=sys.argv[-1], export_format="GLB", export_apply=True)
