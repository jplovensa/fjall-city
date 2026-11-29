"""Model campus desks and casework with rounded edges and hardware in Blender."""
import math
import sys

import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def material(name, rgb, roughness, metallic=0, emission=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*rgb, 1)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Emission Color"].default_value = (*rgb, 1)
    shader.inputs["Emission Strength"].default_value = emission
    return mat


wood = material("Campus desk walnut", (.52,.38,.275), .54)
steel = material("Campus desk powdercoat", (.045,.058,.061), .36, .65)
metal = material("Campus desk satin alloy", (.42,.46,.45), .29, .76)
stone = material("Campus gallery terrazzo", (.586,.525,.412), .67)
display = material("GreenShift display glass", (.096,.17,.159), .33, .31, .06)
black = material("Campus keyboard polymer", (.067,.079,.076), .58)
led = material("Campus display indicator", (.20,.69,.48), .45, emission=.72)

root = None


def spot(x, y, z):
    return (x, -z, y)


def finish(obj, name, mat, round_edge=0):
    obj.name = name
    obj.data.materials.append(mat)
    obj.parent = root
    if round_edge:
        bevel = obj.modifiers.new("Eased edges", "BEVEL")
        bevel.width = round_edge
        bevel.segments = 4
        normal = obj.modifiers.new("Weighted normals", "WEIGHTED_NORMAL")
        normal.keep_sharp = True


def box(name, mat, center, size, bevel=.012):
    x, y, z = size
    bpy.ops.mesh.primitive_cube_add(size=1, location=spot(*center))
    ob = bpy.context.object
    ob.scale = (x, z, y)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    finish(ob, name, mat, bevel)
    return ob


def rounded(name, mat, pos, w, d, h, r):
    x, y, z = pos
    mesh = bpy.data.meshes.new(name)
    pairs = []
    for i, (a,b) in enumerate(((w/2-r,d/2-r),(-w/2+r,d/2-r),(-w/2+r,-d/2+r),(w/2-r,-d/2+r))):
        for j in range(12):
            t=(i+j/11) * math.pi/2
            pairs.append((a+math.cos(t)*r, b+math.sin(t)*r))
    size=len(pairs)
    vertices=[spot(px+x, v+y, pz+z) for v in (-h/2,h/2) for px,pz in pairs]
    faces=[tuple(range(size)),tuple(range(2*size-1,size-1,-1))]
    faces.extend((i,i+size,(i+1)%size+size,(i+1)%size) for i in range(size))
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    uv = mesh.uv_layers.new(name="Grain mapping")
    for polygon in mesh.polygons:
        for j in polygon.loop_indices:
            vert=mesh.vertices[mesh.loops[j].vertex_index].co
            uv.data[j].uv=((vert.x-x)/2.2+.5, (-vert.y-z)/1.5+.5)
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    finish(obj,name,mat,min(.022,h/3))


def leg(x,z,radius=.04):
    bpy.ops.mesh.primitive_cone_add(vertices=24,radius1=radius*.76,radius2=radius,depth=.685,location=spot(x,.373,z))
    ob=bpy.context.object
    for face in ob.data.polygons:
        face.use_smooth=len(face.vertices)==4
    finish(ob,"Tapered tubular leg",steel,.004)
    box("Recessed foot",black,(x,.022,z),(radius*1.66,.044,radius*1.66),.009)


def monitor(x):
    box("Machined monitor base",metal,(x,.815,-.115),(.326,.025,.238))
    box("Slanted monitor spine",metal,(x,1.006,-.221),(.059,.373,.043)).rotation_euler.x=-.11
    box("Bevelled monitor body",steel,(x,1.176,-.209),(.602,.362,.047),.016)
    box("IPS screen",display,(x,1.18,-.182),(.571,.329,.005),.008)
    box("Monitor status light",led,(x+.202,1.01,-.180),(.010,.006,.006),.001)
    box("Keyboard low-profile case",black,(x,.811,.195),(.337,.023,.119),.007)
    for row in range(4):
        for col in range(11):
            box("Keyboard key",steel,(x+(col-5)*.025,.824,.157+row*.022),(.019,.007,.016),0)
    rounded("Mouse shell",black,(x+.315,.827,.20),.061,.092,.046,.030)


def group(name):
    node=bpy.data.objects.new(name,None)
    scene.collection.objects.link(node)
    return node


root=group("Workstation bench")
rounded("Rounded walnut worktop",wood,(0,.755,0),4.27,1.02,.083,.24)
rounded("Recessed shadow groove",steel,(0,.702,0),4.12,.89,.052,.219)
for x in (-1.76,1.76):
    for z in (-.35,.35):
        leg(x,z)
box("Recessed cable tray",steel,(0,.603,-.205),(3.48,.139,.20),.020)
for x in (-1.32,0,1.32):
    monitor(x)

root=group("Director desk")
rounded("Rounded executive desk",wood,(0,.755,0),2.42,.97,.088,.31)
rounded("Metal desktop reveal",metal,(0,.70,0),2.34,.88,.028,.298)
rounded("Locking cabinet pedestal",wood,(-.78,.327,0),.56,.76,.65,.116)
for y in (.21,.415):
    box("Cabinet drawer seam",steel,(-.78,y,.382),(.44,.012,.016),.002)
    box("Cabinet finger pull",metal,(-.78,y+.073,.399),(.17,.025,.028),.006)
for z in (-.325,.32):
    leg(.94,z)
monitor(.05)

root=group("Meeting table")
rounded("Elliptic-ended conference tabletop",wood,(0,.755,0),3.42,1.29,.091,.60)
rounded("Satin edge below tabletop",steel,(0,.701,0),3.27,1.14,.044,.54)
for x in (-1.04,1.04):
    rounded("Steel conference table pedestal",steel,(x,.348,0),.24,.65,.70,.10)
    rounded("Conference table foot",metal,(x,.046,0),.38,.69,.071,.17)
rounded("Cable access inset",steel,(.23,.805,0),.44,.18,.016,.067)

root=group("Prototype table")
rounded("Pale terrazzo prototype island",stone,(0,.477,0),3.46,1.53,.99,.57)
rounded("Recessed graphite plinth",steel,(0,.096,0),3.17,1.27,.185,.45)
rounded("Timber display rail",wood,(0,.973,0),3.17,1.25,.046,.47)

# Join a prop’s keys, hardware and surfaces by material before exporting it.
for parent in [ob for ob in bpy.data.objects if ob.type=="EMPTY"]:
    material_groups={}
    for child in list(parent.children):
        mat=child.data.materials[0]
        material_groups.setdefault(mat,[]).append(child)
    for objects in material_groups.values():
        bpy.ops.object.select_all(action="DESELECT")
        for obj in objects:
            obj.select_set(True)
        bpy.context.view_layer.objects.active=objects[0]
        for obj in objects:
            bpy.context.view_layer.objects.active=obj
            for modifier in list(obj.modifiers):
                bpy.ops.object.modifier_apply(modifier=modifier.name)
        bpy.context.view_layer.objects.active=objects[0]
        if len(objects)>1:
            bpy.ops.object.join()

bpy.ops.export_scene.gltf(filepath=sys.argv[-1],export_format="GLB",export_apply=True)
