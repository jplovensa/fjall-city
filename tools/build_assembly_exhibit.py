"""Author the EPS panel assembly exhibit and its two weighted workers in Blender.

blender -b -t 8 -P tools/build_assembly_exhibit.py -- sam-unpacked.glb drew.glb assembly.glb assembly.blend
"""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector, Quaternion

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fit_worker import fit_worker, keep_slots

source, worker, game, master = map(lambda s: Path(s).resolve(), sys.argv[sys.argv.index("--") + 1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
scene = bpy.context.scene
scene.render.fps = 24
scene.frame_start, scene.frame_end = 0, 288
original = next(item for item in scene.objects if item.type == "ARMATURE")

original.rotation_mode = "XYZ"
def sample_clip(label):
    action = next(clip for clip in bpy.data.actions if clip.name.startswith(label))
    original.animation_data_clear()
    original.animation_data_create().action = action
    result = []
    for frame in range(0, 49, 2):
        scene.frame_set(frame)
        result.append({bone.name: bone.matrix_basis.copy() for bone in original.pose.bones})
    return result

rest = sample_clip("Idle_Standing")
gait = sample_clip("Walk_Relaxed")
original.animation_data_clear()
bpy.context.view_layer.update()
actors = []
worker_meshes = [
    obj for obj in scene.objects if obj.type == "MESH" and any(
        mod.type == "ARMATURE" and mod.object == original for mod in obj.modifiers)
]
for obj in list(scene.objects):
    if obj.type == "MESH" and (obj not in worker_meshes or obj.name.startswith("Phone")):
        if obj in worker_meshes:
            worker_meshes.remove(obj)
        bpy.data.objects.remove(obj, do_unlink=True)

def pbr(name, color, roughness, metallic=0):
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*color, 1)
    material.use_nodes = True
    bsdf = material.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return material

trim = pbr("Basalt safety hardware", (.08,.104,.112), .44, .45)
rail = pbr("Satin galvanized jigs", (.35,.43,.43), .36, .72)
eps = pbr("EPS cut core", (.91,.93,.89), .93)
face = pbr("Matte board facings", (.67,.71,.66), .76)
endcap = pbr("Cutaway board edge", (.52,.57,.52), .84)
mark = pbr("Jig alignment marks", (.92,.52,.08), .57)
tape = pbr("Reflective vest trim", (.72,.79,.75), .27, .32)

def box(name, center, size, material, bevel=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    item = bpy.context.object
    item.name = name
    item.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    item.data.materials.append(material)
    if bevel:
        detail = item.modifiers.new("Soft edges", "BEVEL")
        detail.width, detail.segments = bevel, 2
        item.modifiers.new("Weighted corner normals", "WEIGHTED_NORMAL")
    return item

def recolour(source, name, value):
    material = source.copy()
    material.name = name
    bsdf = material.node_tree.nodes.get("Principled BSDF")
    # Keep the woven garment texture, tint it with the uniform colour.
    base = bsdf.inputs["Base Color"]
    if base.is_linked:
        link = base.links[0]
        previous = link.from_socket
        material.node_tree.links.remove(link)
        mix = material.node_tree.nodes.new("ShaderNodeMixRGB")
        mix.blend_type = "MULTIPLY"
        mix.inputs[0].default_value = 1
        mix.inputs[2].default_value = (*value, 1)
        material.node_tree.links.new(previous, mix.inputs[1])
        material.node_tree.links.new(mix.outputs[0], base)
    else:
        base.default_value = (*value, 1)
    bsdf.inputs["Roughness"].default_value = .77
    return material

def parent_bone(item, rig, bone):
    bpy.context.view_layer.update()
    world = item.matrix_world.copy()
    item.parent = rig
    item.parent_type = "BONE"
    item.parent_bone = bone
    bpy.context.view_layer.update()
    item.matrix_world = world

def add_helmet(rig, color, label):
    plastic = pbr(label + " safety helmet", color, .32)
    x,y,z = rig.matrix_world @ rig.pose.bones["head"].tail
    z += .007
    levels = [(0,.121,.143),(.026,.121,.135),(.062,.105,.119),(.099,.078,.095),(.121,.037,.049),(.125,.007,.008)]
    vertices = [(x + rx*math.cos(i*math.tau/48),y + ry*math.sin(i*math.tau/48),z+h)
                for h,rx,ry in levels for i in range(48)]
    faces = [(j*48+i,j*48+(i+1)%48,(j+1)*48+(i+1)%48,(j+1)*48+i)
             for j in range(len(levels)-1) for i in range(48)]
    mesh = bpy.data.meshes.new(label + " helmet mould")
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    for face_ in mesh.polygons:
        face_.use_smooth = True
    obj = bpy.data.objects.new(label+" hard hat",mesh)
    scene.collection.objects.link(obj)
    obj.data.materials.append(plastic)
    parent_bone(obj,rig,"head")
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=12, location=(x,y-.037,z-.011))
    brim=bpy.context.object
    brim.name=label+" helmet brim"
    brim.scale=(.134,.177,.018)
    brim.data.materials.append(plastic)
    for poly in brim.data.polygons: poly.use_smooth=True
    parent_bone(brim,rig,"head")

drew_meshes = fit_worker(worker, original, rest[0])
original.animation_data_clear()
for bone in original.pose.bones:
    bone.matrix_basis = Matrix.Identity(4)

for label, scale, garment, helmet in [
    ("Panel installer", .98, (1.0,.57,.13), (.93,.68,.105)),
    ("Assembly technician", 1.045, (.61,.91,.43), (.91,.93,.89)),
]:
    rig = original.copy()
    rig.data = original.data.copy()
    rig.name = label + " rig"
    scene.collection.objects.link(rig)
    rig.rotation_mode = "XYZ"
    rig.scale *= scale
    is_drew = label == "Panel installer"
    wardrobe = [obj for obj in worker_meshes if obj.name.startswith(("male_casualsuit","shoes","Original skinned ankle"))]
    parts = [(obj,True) for obj in drew_meshes] + [(obj,False) for obj in wardrobe] if is_drew else [(obj,False) for obj in worker_meshes]
    for obj,transferred in parts:
        duplicate = obj.copy()
        duplicate.data = obj.data.copy()
        scene.collection.objects.link(duplicate)
        duplicate.name = label + " / " + obj.name
        duplicate.parent = rig
        if transferred:
            duplicate.modifiers.new("Transferred worker skin", "ARMATURE").object = rig
        else:
            for modifier in duplicate.modifiers:
                if modifier.type == "ARMATURE":
                    modifier.object = rig
            if is_drew and obj.name.startswith("male_casualsuit"):
                keep_slots(duplicate, lambda name: "original bottom" in name)
        for index, material in enumerate(duplicate.data.materials):
            if "original top" in material.name:
                duplicate.data.materials[index] = recolour(material,label+" high visibility workwear",garment)
            elif "original bottom" in material.name:
                duplicate.data.materials[index] = recolour(material,label+" graphite work trousers",(.19,.24,.23))
    for bone in rig.pose.bones:
        bone.rotation_mode="QUATERNION"
    bpy.context.view_layer.update()
    if not is_drew:
        add_helmet(rig,helmet,label)
        for direction, y in [("chest", -.134), ("back", .12)]:
            for x in [-.072,.072]:
                band=box(label+" reflective "+direction+" tape",(x,y,1.277*scale),
                         (.023,.012,.145*scale),tape,.003)
                parent_bone(band,rig,"spine_03")
    actors.append(rig)
for obj in worker_meshes + drew_meshes + [original]:
    bpy.data.objects.remove(obj,do_unlink=True)

assembly = bpy.data.objects.new("Sliding composite panel",None)
scene.collection.objects.link(assembly)
for prefix,root_x,width,root in [
    ("Reference panel",-.825,1.55,None),("Panel being installed",0,1.53,assembly),
]:
    z = 1.15 if root is None else 0
    panel = [
        box(prefix+" • EPS core",(root_x,0,z),(width,.137,1.97),eps,.009),
        box(prefix+" • front facing",(root_x,-.084,z),(width,.018,1.97),face,.003),
        box(prefix+" • back facing",(root_x,.084,z),(width,.018,1.97),face,.003),
        box(prefix+" • adhesive and mesh line A",(root_x,-.071,z),(width,.005,1.97),mark,.001),
        box(prefix+" • adhesive and mesh line B",(root_x,.071,z),(width,.005,1.97),mark,.001),
        box(prefix+" • edge profile",(root_x+width/2-.016,0,z),(.025,.154,1.97),endcap,.003),
    ]
    if root:
        for item in panel: item.parent=root

for x in [-1.50,-.69,.08,.92,1.62]:
    box("Temporary support foot",(x,0,.055),(.14,.65,.11),trim,.02)
box("Demonstration frame guide",(.12,0,.134),(3.64,.24,.075),rail,.012)
box("Alignment strip",(.066,-.128,.179),(.056,.028,.009),mark,.002)
box("Reference panel stand",(-1.68,.119,.98),(.07,.07,1.70),trim,.007)
prop=box("Frame rear brace",(-1.66,.38,.59),(.07,.07,1.16),trim,.007)
prop.rotation_euler.x=.525

def smoother(t):
    t=min(1,max(0,t))
    return t*t*(3-2*t)

def range_t(t,a,b):
    return smoother((t-a)/(b-a))

def aim_joint(bone, source, direction):
    if direction.length < 1e-7 or source.length < 1e-7:
        return
    delta=source.normalized().rotation_difference(direction.normalized())
    pose=bone.matrix.copy()
    rotation=delta.to_matrix().to_4x4()
    revised=rotation@pose
    revised.translation=pose.translation
    bone.matrix=revised

def reach(rig, side, world_goal, amount):
    upper, fore, wrist=[rig.pose.bones[name+side] for name in ("upperarm_","lowerarm_","hand_")]
    inverse=rig.matrix_world.inverted()
    shoulder, elbow=upper.head.copy(),fore.head.copy()
    old=wrist.head.copy()
    goal=old.lerp(inverse@Vector(world_goal),amount)
    length1=(elbow-shoulder).length
    length2=(old-elbow).length
    turn=1 if side=="l" else -1
    delta=goal-shoulder
    axis=delta.normalized()
    d=max(abs(length1-length2)+.014,min(delta.length,length1+length2-.014))
    projection=(d*d+length1*length1-length2*length2)/(2*d)
    flex=math.sqrt(max(0,length1*length1-projection*projection))
    preferred=Vector((turn*.42,-.14,-1))
    pole=(preferred-axis*preferred.dot(axis)).normalized()
    desired=shoulder+axis*projection+pole*flex
    aim_joint(upper,elbow-shoulder,desired-shoulder)
    bpy.context.view_layer.update()
    aim_joint(fore,wrist.head-fore.head,shoulder+axis*d-fore.head)
    bpy.context.view_layer.update()

def blend_pose(a, b, weight):
    p, q, scale = a.decompose()
    other_p, other_q, other_scale = b.decompose()
    return Matrix.LocRotScale(p.lerp(other_p,weight), q.slerp(other_q,weight),
                              scale.lerp(other_scale,weight))

def actor_path(index, t):
    align=range_t(t,3.5,7.7)
    ending=range_t(t,10.25,12)
    approach=range_t(t,.13,2.42 if index else 1.62)
    shuffle=range_t(t,3.65,6.05)
    if index:
        return ((1.45-.16*approach-.490*shuffle-.055*align+.17*ending,
                 -1.64+1.07*approach+.085*range_t(t,4.15,6.15)-.605*ending,0),
                math.pi+.22+.13*align+.26*ending)
    return ((-.55+.13*approach,-1.12+.55*approach-.30*ending,0),
            math.pi-.19-.25*ending)

# Foot contacts guide the root during the approach, side step and release.
# Stationary stages use the donor's fixed stance while the upper body moves.
footsteps = [
    {"l":[(.15,.66),(10.52,11.15)], "r":[(.75,1.53),(11.17,11.86)]},
    {"l":[(.14,.56),(1.18,1.63),(3.68,4.3),(5.06,5.61),(10.32,10.91)],
     "r":[(.61,1.10),(1.70,2.38),(4.37,4.99),(5.62,6.15),(10.97,11.84)]},
]
feet = []
for rig in actors:
    for bone in rig.pose.bones:
        bone.matrix_basis = rest[0][bone.name]
    bpy.context.view_layer.update()
    feet.append({side:rig.pose.bones["foot_"+side].matrix.copy() for side in ("l","r")})

def step_goal(index, side, t, rig):
    base=feet[index][side]
    def contact(time):
        location, yaw=actor_path(index,time)
        return Vector(location)+Quaternion((0,0,1),yaw) @ (base.translation*rig.scale.z)
    prior=0
    for a,b in footsteps[index][side]:
        if t<a:
            break
        if t<b:
            progress=(t-a)/(b-a)
            goal=contact(prior).lerp(contact(b),smoother(progress))
            goal.z+=.082*math.sin(math.pi*progress)**2
            return goal,math.sin(math.pi*progress)
        prior=b
    return contact(prior),0

for frame in range(0,289,2):
    t=frame/24
    align=range_t(t,3.5,7.7)
    lift=range_t(t,3.0,4.0)*(1-range_t(t,7.1,8.2))
    retreat=range_t(t,10.25,12)
    panel_x=1.38-.662*align
    assembly.location=(panel_x,-.016*(1-align),1.152+.036*lift)
    assembly.rotation_euler.y=math.radians(-1.15)*lift
    assembly.keyframe_insert(data_path="location",frame=frame)
    assembly.keyframe_insert(data_path="rotation_euler",frame=frame)
    for index,rig in enumerate(actors):
        approach_end=2.42 if index else 1.62
        approach=range_t(t,.13,approach_end)
        walk_in=range_t(t,.10,.55)*(1-range_t(t,approach_end-.39,approach_end))
        side_step=range_t(t,3.68,4.08)*(1-range_t(t,5.52,6.08)) if index else 0
        step_back=range_t(t,10.28,10.63)*(1-range_t(t,11.67,12.0))
        move=max(walk_in,side_step*.55,step_back*.73)
        gait_time=t*.72 if t<3.5 else (t-3.5)*.85 if t<7.8 else (t-10.05)
        walk_sample=gait[round(gait_time*12)%24]
        idle=rest[round(t*8)%24]
        for name,mat in idle.items():
            held_pose = rest[0][name] if name.startswith(("thigh_","calf_","foot_","ball_")) else mat
            rig.pose.bones[name].matrix_basis=blend_pose(held_pose,walk_sample[name],move)
        location,yaw=actor_path(index,t)
        rig.location=location
        rig.rotation_euler.z=yaw
        bpy.context.view_layer.update()
        # Preserve the donor's knee arcs. During a step, correct the hips
        # toward the supported foot with a bounded, blended root offset.
        shift=Vector((0,0,0))
        weight_total=0
        for side in ("l","r"):
            goal,lift=step_goal(index,side,t,rig)
            distance=goal-rig.matrix_world@rig.pose.bones["foot_"+side].head
            weight=(1-lift)**2
            shift+=distance*weight
            weight_total+=weight
        if weight_total > 1e-5:
            shift /= weight_total
            shift.z=min(.031,max(-.025,shift.z))
            if shift.length>.105:
                shift=shift.normalized()*.105
            rig.location += shift*.63
            bpy.context.view_layer.update()
        checking=range_t(t,7.70,8.50)*(1-range_t(t,9.45,10.18))
        head=rig.pose.bones["head"]
        head.rotation_quaternion @= Quaternion((1,0,0),(-.055 if index else -.09)*checking)
        shoulder=rig.pose.bones["spine_03"]
        shoulder.rotation_quaternion @= Quaternion((0,0,1),(-.055 if index else .05)*checking)
        bpy.context.view_layer.update()
        hand_mix=range_t(t,1.48 if not index else 2.18,3.30)
        if hand_mix>.001:
            for side in ["l","r"]:
                release=range_t(t,8.04 if side=="r" else 9.27,9.14 if side=="r" else 10.38)
                if index:
                    x=panel_x+(-.35 if side=="l" else .11)
                    y=-.115+.011*align
                    z=1.188+(.12 if side=="l" else -.11)+.035*lift
                else:
                    x=-.61 if side=="l" else -.21
                    y=-.115
                    z=1.255+(.065 if side=="r" else -.155)
                # Release hands independently and bring the leading hand to
                # the seam as the crew inspects it.
                if side=="r" and index and 8.0<t<10.1:
                    x=x*(1-checking)+checking*.20
                    z+=.27*checking
                    release*=1-.48*checking
                reach(rig,side,(x,y,z),hand_mix*(1-release))
        rig.keyframe_insert(data_path="location",frame=frame)
        rig.keyframe_insert(data_path="rotation_euler",frame=frame)
        for bone in rig.pose.bones:
            for channel in ("location","rotation_quaternion","scale"):
                bone.keyframe_insert(data_path=channel,frame=frame,group=bone.name)
    bpy.context.view_layer.update()

# A neutral studio setup makes the master ready for animation review.
bpy.ops.object.camera_add(location=(4.7,-6.0,3.25))
camera=bpy.context.object
camera.rotation_euler=(Vector((.06,-.28,1.09))-camera.location).to_track_quat("-Z","Y").to_euler()
camera.data.lens=50
scene.camera=camera
for name,location,power,size in [
    ("Key softbox",(2.2,-4.2,5.0),625,4.0),
    ("Rim softbox",(-3,2.4,4),470,3.0),
    ("Fill softbox",(4.1,1.9,3.7),235,3.2),
]:
    bpy.ops.object.light_add(type="AREA", location=location)
    area=bpy.context.object
    area.name=name
    area.data.energy=power
    area.data.shape="DISK"
    area.data.size=size
    area.rotation_euler=(Vector((0,0,1))-area.location).to_track_quat("-Z","Y").to_euler()

scene.view_settings.view_transform="AgX"
scene.frame_set(0)
bpy.ops.export_scene.gltf(filepath=str(game),export_format="GLB",export_yup=True,
    export_animations=True,export_animation_mode="SCENE",export_frame_range=True,
    export_cameras=False,export_lights=False,export_all_influences=False,
    export_force_sampling=True, export_apply=False)

floor = pbr("Neutral studio floor", (.28,.32,.32), .83)
box("Studio floor for review", (0,0,-.045), (200,200,.065), floor)
scene.world = bpy.data.worlds.new("Studio fill")
scene.world.use_nodes = True
background = scene.world.node_tree.nodes.get("Background")
background.inputs[0].default_value = (.42,.48,.49,1)
background.inputs[1].default_value = .40
scene.render.engine = "CYCLES"
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1500, 1020
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(master),compress=True)
