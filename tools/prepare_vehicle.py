"""Generate the original Fjäll GT vehicle geometry for the game."""
import math
import sys
from pathlib import Path

import bpy

out = Path(sys.argv[sys.argv.index("--") + 1])
bpy.ops.wm.read_factory_settings(use_empty=True)

def material(name, color, roughness, metallic=0, glow=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    shader = m.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Emission Color"].default_value = (*color, 1)
    shader.inputs["Emission Strength"].default_value = glow
    return m

paint = material("Body | sandstone metallic", (.49, .37, .24), .28, .63)
trim = material("Graphite trim", (.022, .028, .033), .35, .32)
rubber = material("Tyre rubber", (.017, .021, .025), .87)
alloy = material("Brushed alloy", (.34, .37, .39), .31, .88)
windows = material("Cabin glass", (.065, .11, .13), .16, .4)
lamp = material("Daytime LEDs", (.79, .92, 1), .23, .06, 2)
tail = material("Rear LEDs", (.9, .031, .014), .29, .02, 2.4)
leather = material("Saddle leather", (.2, .085, .049), .62)
dial = material("Warm instrument glass", (.19,.35,.37), .26, .11, .47)
tread = material("Tyre shoulders", (.023,.025,.026), .75)

def mesh(name, verts, faces, mat, smooth=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    item = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(item)
    item.data.materials.append(mat)
    for face in item.data.polygons:
        face.use_smooth = smooth
    return item

def box(name, position, size, mat, radius=.035, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=position)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    if radius:
        bevel = obj.modifiers.new("Edge radius", "BEVEL")
        bevel.width = radius
        bevel.segments = 3
        obj.modifiers.new("Weighted normals", "WEIGHTED_NORMAL")
    if parent:
        obj.parent = parent
    return obj

def cylinder(name, position, radius, depth, mat, parent, segments=40):
    bpy.ops.mesh.primitive_cylinder_add(vertices=segments, radius=radius, depth=depth, location=position, rotation=(0, math.pi / 2, 0))
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(mat)
    for poly in obj.data.polygons:
        poly.use_smooth = len(poly.vertices) == 4
    bevel = obj.modifiers.new("Shoulder", "BEVEL")
    bevel.width = .018
    bevel.segments = 3
    obj.parent = parent

def empty(name, position=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = position
    return obj


def tyre_details(wheel, sign):
    vertices, faces = [], []
    for step in range(36):
        for side in (-1, 1):
            angle = math.tau*step/36 + side*.022
            start = len(vertices)
            for x,radius,tangent in [
                (-.042,.348,-.017),(.042,.348,-.023),(.042,.348,.008),(-.042,.348,.015),
                (-.042,.356,-.017),(.042,.356,-.023),(.042,.356,.008),(-.042,.356,.015),
            ]:
                vertices.append((side*.063+x,
                                 math.sin(angle)*radius + math.cos(angle)*tangent,
                                 math.cos(angle)*radius - math.sin(angle)*tangent))
            faces.extend(tuple(start+i for i in face) for face in [
                (0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),
            ])
    mesh("Moulded tyre tread", vertices, faces, tread).parent = wheel
    cylinder("Brake rotor", (sign*.145,0,0), .205, .011, alloy, wheel)

# The front points along Blender -Y, which is +Z after glTF export.
shell = empty("Exterior")
sections = [
    (-2.27, .66, .55, .31), (-2.11, .86, .70, .25), (-1.62, .96, .79, .25),
    (-1.02, .94, .84, .29), (-.48, .92, .88, .30), (.38, .94, .88, .30),
    (1.15, .98, .89, .29), (1.77, .94, .80, .26), (2.15, .83, .72, .32), (2.25, .72, .64, .38),
]
verts = []
for y, w, t, low in sections:
    verts.extend([(x * w, y, z) for x, z in [
        (-.82, low), (-.98, low + .09), (-1, t - .15), (-.91, t - .045),
        (-.67, t), (.67, t), (.91, t - .045), (1, t - .15),
        (.98, low + .09), (.82, low),
    ]])
faces = [tuple(range(10)), tuple(range(99, 89, -1))]
for i in range(len(sections) - 1):
    for j in range(10):
        k = (j + 1) % 10
        faces.append((i * 10 + j, (i + 1) * 10 + j, (i + 1) * 10 + k, i * 10 + k))
mesh("Sculpted body", verts, [tuple(reversed(face)) for face in faces], paint, True).parent = shell

# Separate the opaque exterior glass for a clear view from inside.
cabin = mesh("Glasshouse", [
    (-.76,-.94,.849),(.76,-.94,.849),(.79,1.53,.84),(-.79,1.53,.84),
    (-.56,-.35,1.34),(.56,-.35,1.34),(.58,.79,1.32),(-.58,.79,1.32),
], [(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)], windows)
cabin.parent = shell
mesh("Roof", [(-.57,-.36,1.34),(.57,-.36,1.34),(.59,.81,1.32),(-.59,.81,1.32),
    (-.48,-.33,1.38),(.48,-.33,1.38),(.50,.78,1.36),(-.50,.78,1.36)],
    [(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)], paint, True).parent = shell

for sign in (-1,1):
    box("Front light", (sign*.60,-2.175,.59), (.45,.075,.065), lamp, parent=shell)
    box("Tail light", (sign*.54,2.203,.64), (.43,.05,.075), tail, parent=shell)
    box("Side mirror", (sign*.92,-.42,1.02), (.26,.23,.12), paint, parent=shell)
    box("Sill", (sign*.86,0,.284), (.15,2.01,.09), trim, parent=shell)
    for axle, y in [("Front", -1.38), ("Rear", 1.39)]:
        wheel = empty(f"Wheel {axle} {'L' if sign < 0 else 'R'}", (sign*.895,y,.36))
        cylinder("Tyre", (0,0,0), .355,.255,rubber,wheel)
        tyre_details(wheel, sign)
        cylinder("Wheel barrel", (sign*.133,0,0), .265,.020,trim,wheel)
        cylinder("Wheel hub", (sign*.158,0,0), .083,.025,alloy,wheel)
        for i in range(8):
            angle = i * math.tau / 8
            spoke = box("Alloy spoke", (sign*.148,-math.sin(angle)*.16,math.cos(angle)*.16),
                        (.028,.037,.19),alloy,.006,wheel)
            spoke.rotation_euler.x = angle

box("Front intake", (0,-2.239,.42), (1.19,.067,.18), trim, .025, shell)
box("Rear diffuser", (0,2.18,.35), (1.46,.20,.145), trim, parent=shell)
box("Cockpit dashboard", (0,-.77,.91), (1.7,.42,.20), trim)
box("Instrument panel", (-.39,-.57,1.02), (.33,.13,.075), trim)
for x in (-.47,-.31):
    box("Recessed instrument lens", (x,-.500,1.027), (.126,.010,.05), dial,.005)
box("Centre display", (.095,-.540,1.046), (.24,.025,.095), dial,.009)
box("Centre console", (0,.08,.695), (.27,1.05,.23), leather)
for x in (-.42,.42):
    box("Seat bolster", (x,.40,.64), (.47,.54,.18), leather, .078)
    seat = box("Seat back", (x,.69,.93), (.47,.19,.64), leather, .083)
    seat.rotation_euler.x = -.2
bpy.ops.mesh.primitive_torus_add(major_segments=36, minor_segments=10, location=(-.39,-.39,.96),
                                rotation=(math.pi*.38,0,0), major_radius=.16, minor_radius=.028)
bpy.context.object.name = "Steering wheel"
bpy.context.object.data.materials.append(trim)

bpy.ops.object.select_all(action="DESELECT")
bpy.ops.export_scene.gltf(filepath=str(out.resolve()), export_format="GLB", export_apply=True)
