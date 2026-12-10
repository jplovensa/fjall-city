"""Bake the GX-100 crew and roller jig into a scrub-safe glTF timeline.

blender -b -t 4 -P tools/rebuild_gx100_assembly.py -- worker.glb workshop.glb [workshop.blend]
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Quaternion, Vector

arguments = [Path(value).resolve() for value in sys.argv[sys.argv.index("--") + 1:]]
source, output, *master = arguments
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
scene = bpy.context.scene
scene.render.fps = 24
scene.frame_start = 0
scene.frame_end = 336

lead = next(obj for obj in scene.objects if obj.type == "ARMATURE")
idle = next(action for action in bpy.data.actions if action.name.startswith("idle"))
walk = next(action for action in bpy.data.actions if action.name.startswith("walk"))
parts = list(lead.children)
for obj in list(scene.objects):
    if obj not in parts and obj != lead:
        bpy.data.objects.remove(obj, do_unlink=True)


def clip(action, end):
    lead.animation_data_clear()
    lead.animation_data_create().action = action
    result = []
    for frame in range(end + 1):
        scene.frame_set(frame)
        result.append({bone.name: bone.matrix_basis.decompose() for bone in lead.pose.bones})
    return result


rest = clip(idle, 144)
gait = clip(walk, 48)
lead.animation_data_clear()
lead.name = "Foreman rig"
mate = lead.copy()
mate.data = lead.data.copy()
scene.collection.objects.link(mate)
mate.name = "Panel installer rig"
for original in parts:
    part = original.copy()
    part.data = original.data
    scene.collection.objects.link(part)
    part.parent = mate
    part.name = original.name.replace("Assembly technician", "Panel installer")
    for modifier in part.modifiers:
        if modifier.type == "ARMATURE":
            modifier.object = mate


def material(name, rgb, roughness, metal=0):
    result = bpy.data.materials.new(name)
    result.diffuse_color = (*rgb, 1)
    result.use_nodes = True
    shader = result.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*rgb, 1)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metal
    return result


glove = material("Graphite coated work gloves", (.085, .105, .116), .81)
helmet_a = material("Foreman warm-white HDPE helmet", (.86, .89, .83), .37)
helmet_b = material("Installer orange HDPE helmet", (.93, .45, .08), .40)
silver = material("Reflective uniform banding", (.64, .72, .68), .48, .20)
for rig, scale, fabric_name, fabric_color, helmet in [
    (lead, 1.045, "Foreman flame-orange work shirt", (.75,.22,.045), helmet_a),
    (mate, .996, "Installer deep teal work shirt", (.03,.23,.20), helmet_b),
]:
    rig.scale = (scale,) * 3
    rig.rotation_mode = "QUATERNION"
    for bone in rig.pose.bones:
        bone.rotation_mode = "QUATERNION"
    for obj in rig.children:
        if obj.type != "MESH":
            continue
        if "casualsuit" in obj.name:
            obj.data = obj.data.copy()
            source_fabric = obj.data.materials[0]
            fabric = source_fabric.copy()
            fabric.name = fabric_name
            shader = fabric.node_tree.nodes.get("Principled BSDF")
            shader.inputs["Base Color"].default_value = (*fabric_color,1)
            shader.inputs["Roughness"].default_value = .84
            obj.data.materials[0] = fabric
        if "helmet" in obj.name.lower() or "hard hat" in obj.name.lower():
            for slot in obj.material_slots:
                if "helmet" in slot.material.name.lower():
                    slot.link = "OBJECT"
                    slot.material = helmet
        if "anatomical body" in obj.name:
            if rig == lead:
                # Keep one continuous, skinned hand surface. The glove material
                # follows the existing wrist loops and every articulated digit.
                obj.data.materials.append(glove)
                groups = {group.index for group in obj.vertex_groups if group.name.startswith(
                    ("hand_", "thumb_", "index_", "middle_", "ring_", "pinky_"))}
                hand = {
                    v.index for v in obj.data.vertices
                    if sum(item.weight for item in v.groups if item.group in groups) > .48
                }
                for polygon in obj.data.polygons:
                    if all(vertex in hand for vertex in polygon.vertices):
                        polygon.material_index = len(obj.data.materials) - 1

EPS = material("EPS cut core", (.81, .85, .83), .91)
board = material("Matte board facings", (.66, .69, .62), .82)
mesh = material("Fibreglass reinforcement", (.51, .53, .36), .92)
bond = material("PU adhesive", (.46, .31, .13), .84)
steel = material("Brushed steel tracks", (.24, .31, .33), .35, .76)
paint = material("Powder coated jig base", (.055, .093, .106), .51, .38)
rubber = material("Textured rubber handles", (.034, .045, .051), .83)
safety = material("Amber fixture hardware", (.74, .33, .048), .49, .22)
line = material("White alignment witness marks", (.81, .86, .81), .61)
rail = material("Galvanised temporary braces", (.37, .45, .45), .38, .7)


def shape(name, centre, size, finish, owner=None, bevel=.005):
    bpy.ops.mesh.primitive_cube_add(size=1, location=centre)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(finish)
    if bevel:
        edge = obj.modifiers.new("Manufactured edge radius", "BEVEL")
        edge.width = bevel
        edge.segments = 2
        obj.modifiers.new("Weighted face normals", "WEIGHTED_NORMAL")
    if owner:
        obj.parent = owner
    return obj


def rod(name, start, end, radius, finish, owner=None):
    start, end = Vector(start), Vector(end)
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=radius, depth=(end-start).length,
                                      location=(start+end)/2)
    obj = bpy.context.object
    obj.name = name
    obj.rotation_euler = (end-start).to_track_quat("Z", "Y").to_euler()
    obj.data.materials.append(finish)
    for polygon in obj.data.polygons:
        polygon.use_smooth = len(polygon.vertices) == 4
    if owner:
        obj.parent = owner
    return obj


def locator(name, at, owner=None):
    obj = bpy.data.objects.new(name, None)
    scene.collection.objects.link(obj)
    obj.parent = owner
    obj.location = at
    obj.empty_display_size = .065
    return obj


def add_reflective_trims(coat):
    # Split the skinned shirt at the exact tape edges. BMesh interpolates
    # the UVs and vertex weights at the cuts, including along the side seams.
    mesh_edit = bmesh.new()
    mesh_edit.from_mesh(coat.data)
    inverse = coat.matrix_world.inverted()
    normals = coat.matrix_world.to_3x3().transposed()
    bands = [(1.155,1.191), (1.240,1.269)]
    for height in [edge for band in bands for edge in band]:
        bmesh.ops.bisect_plane(mesh_edit, geom=[*mesh_edit.verts,*mesh_edit.edges,*mesh_edit.faces],
                              dist=.00003, plane_co=inverse@Vector((0,0,height)),
                              plane_no=normals@Vector((0,0,1)))
    for x in [-.225,.225]:
        bmesh.ops.bisect_plane(mesh_edit, geom=[*mesh_edit.verts,*mesh_edit.edges,*mesh_edit.faces],
                              dist=.00003, plane_co=inverse@Vector((x,0,0)),
                              plane_no=normals@Vector((1,0,0)))
    coat.data.materials.append(silver)
    trim_slot = len(coat.data.materials)-1
    for face in mesh_edit.faces:
        vertex = coat.matrix_world @ face.calc_center_median()
        if face.material_index == 0 and abs(vertex.x) < .225 and any(low < vertex.z < high for low,high in bands):
            face.material_index = trim_slot
    mesh_edit.to_mesh(coat.data)
    mesh_edit.free()


bpy.context.view_layer.update()
for rig in (lead,mate):
    add_reflective_trims(next(obj for obj in rig.children if "casualsuit" in obj.name))

panel = locator("Sliding composite panel", (0, 0, 0))
for title, owner, x in [("Fixed GX-100 panel", None, -.766), ("Sliding GX-100 panel", panel, 0)]:
    shape(title+" – expanded polystyrene", (x, 0, 1.135), (1.522,.125,1.888), EPS, owner, .003)
    for direction, face in [(-1, "front"), (1, "rear")]:
        shape(title+" – "+face+" polyurethane bond", (x,direction*.064,1.135), (1.522,.003,1.887), bond, owner, 0)
        shape(title+" – "+face+" fibre reinforcement", (x,direction*.0668,1.135), (1.522,.0024,1.886), mesh, owner, 0)
        shape(title+" – "+face+" Kalsi board", (x,direction*.076,1.135), (1.522,.015,1.889), board, owner, .002)
for x in [-1.36,-.45,.66,1.63,2.25]:
    shape("Flush jig foot", (x,0,.042), (.19,.60,.08), paint, bevel=.013)
for y in [-.145,.145]:
    shape("Low-profile guide track", (.45,y,.094), (3.95,.059,.066), steel, bevel=.008)
shape("Fixed bed", (-.795,0,.149), (1.55,.36,.101), paint, bevel=.012)
shape("Moving roller saddle", (0,0,.154), (1.61,.35,.087), paint, panel, .010)
for x in [-.53,.53]:
    rod("Roller axle", (x,-.179,.126), (x,.179,.126), .029, rail, panel)
    for y in [-.181,.181]:
        rod("Visible amber hub", (x,y-.012,.126), (x,y+.012,.126), .055, safety, panel)
for x in [-1.31,-.24]:
    rod("Rear triangular brace", (x,.09,1.36), (x,.63,.098), .026, rail)
    shape("Brace base shoe", (x,.57,.043), (.19,.24,.076), paint)
for x in [-1.25,-.35,.40,1.18,1.77]:
    shape("Bay floor markings", (x,-.38,.004), (.045,.265,.004), safety, bevel=0)
for x in [-.038,.038]:
    shape("Joint witness line", (x,-.093,.55), (.028,.014,.032), line, bevel=.001)


grip_y = -.216
grip_radius = .019
finger_clearance = .009


def grips(name, owner, x, z):
    for dx in [-.065,.065]:
        shape(name+" clamp pad", (x+dx,-.098,z), (.048,.033,.076), paint, owner)
        rod(name+" steel standoff", (x+dx,-.108,z), (x+dx,grip_y,z), .015, safety, owner)
    rod(name+" rubber grip", (x-.067,grip_y,z), (x+.067,grip_y,z), grip_radius, rubber, owner)
    return Vector((x,grip_y,z))


# Anatomical left points towards -X when the crew faces the panel.
handles = [
    {"l": grips("Foreman left", None, -.97,1.26), "r": grips("Foreman right",None,-.55,1.20)},
    {"l": grips("Installer left",panel,-.22,1.26), "r": grips("Installer right",panel,.22,1.20)},
]


def ease(value):
    value = min(1, max(0, value))
    return value * value * (3 - 2 * value)


def phase(t, start, end):
    return ease((t-start)/(end-start))


def window(t, start, on, off, end):
    return phase(t,start,on) * (1-phase(t,off,end))


def mix(a, b, amount):
    return a+(b-a)*amount


def yaw(angle):
    return Quaternion((0,0,1), angle)


def aim(bone, source, desired):
    if min(source.length_squared, desired.length_squared) < 1e-10:
        return
    pose = bone.matrix.copy()
    result = source.normalized().rotation_difference(desired.normalized()).to_matrix().to_4x4() @ pose
    result.translation = pose.translation
    bone.matrix = result


def solve_chain(upper, lower, endpoint, target, preferred, lengths):
    origin = upper.head.copy()
    axis = (target-origin).normalized()
    bend = (preferred-axis*preferred.dot(axis)).normalized()
    a,b = lengths
    distance = max(abs(a-b)+.003,min(a+b-.003,(target-origin).length))
    along = (distance*distance+a*a-b*b)/(2*distance)
    elbow = origin+axis*along+bend*math.sqrt(max(0,a*a-along*along))
    aim(upper,lower.head-origin,elbow-origin)
    bpy.context.view_layer.update()
    aim(lower,endpoint()-lower.head,origin+axis*distance-lower.head)
    bpy.context.view_layer.update()
    return origin+axis*distance


def bone_vector(bone):
    child = next(iter(bone.children), None)
    return (child.head if child else bone.tail) - bone.head


def aim_digit(rig, bone, at, weight):
    local = rig.matrix_world.inverted() @ at - bone.head
    original = bone_vector(bone)
    if local.length_squared > 1e-10:
        direction = original.normalized().lerp(local.normalized(), weight)
        aim(bone, original, direction)
        bpy.context.view_layer.update()


def wrap_fingers(rig, side, bar, weight):
    # The sleeve and palm keep their weighted skin. Place the actual phalanges
    # on successive chords around the rubber cylinder, in the handle's frame.
    radius = grip_radius + finger_clearance
    for name in ("index","middle","ring","pinky"):
        for digit in (1,2,3):
            bone = rig.pose.bones[f"{name}_{digit:02}_{side}"]
            base = rig.matrix_world @ bone.head
            span = (rig.matrix_world.to_3x3() @ bone_vector(bone)).length
            near = math.hypot(base.y-bar.y,base.z-bar.z)
            theta = math.atan2(base.z-bar.z,base.y-bar.y)
            cosine = (near**2+radius**2-span**2)/(2*max(near,.001)*radius)
            angle = theta-math.acos(max(-1,min(1,cosine)))
            finish = Vector((radius*math.cos(angle),radius*math.sin(angle)))
            radial = Vector((base.y-bar.y,base.z-bar.z))
            segment = finish - radial
            nearest = max(0,min(1,-radial.dot(segment)/max(segment.length_squared,1e-9)))
            clearance = grip_radius + .005
            if near > clearance and (radial + nearest*segment).length < clearance:
                # A long phalanx cannot follow a tight chord through the
                # rubber. Use the tangent so the finger pad meets its surface.
                unit = radial / near
                clockwise = Vector((unit.y,-unit.x))
                along = clearance / near
                finish = radial + span*(clockwise*along-unit*math.sqrt(1-along**2))
            goal = Vector((base.x,bar.y+finish.x,bar.z+finish.y))
            aim_digit(rig,bone,goal,weight)

    # Oppose the fingers with the thumb on the near side of the same grip.
    inward = 1 if side=="l" else -1
    for digit, distance, height in [(1,-.050,.017),(2,-.029,-.004),(3,-.023,-.014)]:
        thumb = rig.pose.bones[f"thumb_{digit:02}_{side}"]
        aim_digit(rig,thumb,bar+Vector((.031*inward,distance,height)),weight)


def attach_hand(rig, side, bar, blend, press, curl):
    bones = rig.pose.bones
    upper, fore, hand = [bones[name+side] for name in ("upperarm_", "lowerarm_", "hand_")]
    inverse = rig.matrix_world.inverted()
    middle = bones["middle_01_"+side]
    palm_length = (rig.matrix_world.to_3x3() @ (middle.head-hand.head)).length
    # The old target only placed the wrist, pushing the knuckles through the
    # bar. Register the palm by its middle knuckle before solving the arm.
    knuckle = (bar + Vector((0,-.009,.029))).lerp(Vector((.037,-.157,1.38)),press)
    direction = Vector((0,1,-.04)).lerp(Vector((0,1,.05)),press).normalized()
    wrist_target = knuckle-direction*palm_length
    wrist = hand.head.copy()
    local = wrist.lerp(inverse@wrist_target,blend)
    turn = -1 if side=="l" else 1
    guide = inverse.to_3x3() @ Vector((turn*.47,-.24,-1))
    solve_chain(upper,fore,lambda:hand.head.copy(),local,guide,
                ((fore.head-upper.head).length,(wrist-fore.head).length))
    palm = middle.head-hand.head
    forward = (inverse.to_3x3() @ direction).normalized()*palm.length
    aim(hand,palm,palm.lerp(forward,blend))
    bpy.context.view_layer.update()
    axis = (middle.head-hand.head).normalized()
    across = bones["index_01_"+side].head-bones["pinky_01_"+side].head
    desired = inverse.to_3x3() @ Vector((-turn,0,0))
    plane = lambda vec: (vec-axis*axis.dot(vec)).normalized()
    a,b = plane(across),plane(desired)
    twist = math.atan2(axis.dot(a.cross(b)),a.dot(b))
    pose = hand.matrix.copy()
    rolled = Quaternion(axis,twist*blend).to_matrix().to_4x4()@pose
    rolled.translation = pose.translation
    hand.matrix = rolled
    bpy.context.view_layer.update()
    if curl > .001:
        wrap_fingers(rig,side,bar,curl)
    if press > .001:
        for name in ("index","middle","ring","pinky"):
            for digit in (1,2,3):
                finger = bones[f"{name}_{digit:02}_{side}"]
                point = rig.matrix_world @ finger.head
                aim_digit(rig,finger,point+Vector((0,.075,.002)),press*blend)
    return (rig.matrix_world@middle.head-knuckle).length


# Each row defines a swing and the next ground contact. Contacts stay fixed
# until that foot swings again, including the two weight transfers at the jig.
steps = [
    {
        "l":[(.20,.81,-.94,-1.24),(1.43,2.04,-.94,-.74),(11.07,11.64,-.98,-1.10),(12.39,13.05,-1.02,-1.57)],
        "r":[(.86,1.41,-.54,-1.03),(2.11,2.67,-.53,-.68),(11.68,12.32,-.56,-1.37),(13.05,13.73,-.63,-1.68)],
    },
    {
        "l":[(.22,.79,1.17,-1.47),(1.41,1.99,1.16,-.89),(2.66,3.18,1.16,-.69),
             (4.31,4.94,.86,-.69),(5.84,6.44,.53,-.69),(11.58,12.17,.59,-1.29),(12.92,13.67,.67,-1.66)],
        "r":[(.83,1.39,1.55,-1.22),(2.02,2.57,1.54,-.72),(5.02,5.71,1.25,-.70),
             (6.51,7.25,.92,-.68),(10.96,11.56,.96,-1.06),(12.21,12.86,1.06,-1.55)],
    }
]
start_feet = [
    {"l":(-.94,-1.60),"r":(-.54,-1.73)},
    {"l":(1.17,-1.89),"r":(1.55,-2.02)},
]


def contact(index, side, t, shoe_height):
    x,y = start_feet[index][side]
    for start,end,nx,ny in steps[index][side]:
        if t < start:
            break
        if t < end:
            p = (t-start)/(end-start)
            lift = math.sin(math.pi*p)**2
            return Vector((mix(x,nx,ease(p)),mix(y,ny,ease(p)),shoe_height+.072*lift)), lift, p
        x,y = nx,ny
    return Vector((x,y,shoe_height)),0,0


def apply_pose(rig, index, t, feet):
    speed = max(feet[side][1] for side in ("l","r"))
    walk_mix = speed * (1-window(t,3.0,3.8,10.5,11.3))*.73
    work = window(t,2.25+index*.35,3.95,9.92,10.87)
    effort = window(t,4.02,4.62,7.12,8.22)
    check = window(t,8.31,8.87,9.74,10.22)
    moving = phase(t,4.15,7.7)
    stride = int((t*(22 if not index else 24) + index*15)%48)
    base = rest[round((t*24+index*35)%144)]
    for bone in rig.pose.bones:
        name = bone.name
        a, q, size = base[name]
        b, r, other_size = gait[stride][name]
        blend = walk_mix if name.startswith(("spine","clavicle","upperarm","lowerarm","hand","neck")) else 0
        bone.location = a.lerp(b,blend)
        bone.rotation_quaternion = q.slerp(r,blend)
        bone.scale = size.lerp(other_size,blend)
    turn = math.pi + (-.105 if not index else .105- .25*moving) + (.21 if index else -.15)*phase(t,10.65,13.6)
    rig.rotation_quaternion = yaw(turn)
    midpoint = (feet["l"][0]+feet["r"][0])*.5
    # A smooth transfer towards the planted leg is smaller than a footfall.
    transfer = (feet["l"][1]-feet["r"][1])*.052
    rig.location = (midpoint.x+transfer,midpoint.y-.028+.067*work+.026*effort,
                    -.018-.022*effort-.014*check+.018*speed)
    chest = rig.pose.bones["spine_03"]
    chest.rotation_quaternion @= Quaternion((1,0,0),-.08*work-.035*effort-.04*check)
    rig.pose.bones["head"].rotation_quaternion @= Quaternion((0,0,1),(.13 if not index else -.17)*check)
    bpy.context.view_layer.update()


feet_pose = []
for rig in (lead,mate):
    for bone in rig.pose.bones:
        p,q,s = rest[0][bone.name]
        bone.location, bone.rotation_quaternion, bone.scale = p,q,s
    bpy.context.view_layer.update()
    foot_data = {}
    for side in ("l","r"):
        bones = rig.pose.bones
        foot,calf,thigh = [bones[k+side] for k in ("foot_","calf_","thigh_")]
        foot_data[side] = (
            foot.matrix.to_quaternion(), (rig.matrix_world @ foot.head).z,
            calf.matrix.inverted() @ foot.head,
            ((calf.head-thigh.head).length,(foot.head-calf.head).length),
        )
    feet_pose.append(foot_data)


def lock_feet(rig, foot_data, goals):
    planted_errors = []
    heel_clearance = 0
    for side,(goal,_,_) in goals.items():
        hip = rig.matrix_world @ rig.pose.bones["thigh_"+side].head
        reach = sum(foot_data[side][3]) * rig.scale.z - .012
        horizontal_sq = (hip.x-goal.x)**2 + (hip.y-goal.y)**2
        limit = math.sqrt(max(0,reach**2-horizontal_sq))
        heel_clearance = max(heel_clearance,hip.z-goal.z-limit)
    rig.location.z -= heel_clearance
    bpy.context.view_layer.update()
    inverse = rig.matrix_world.inverted()
    for side, (goal, lift, p) in goals.items():
        foot,calf,thigh = [rig.pose.bones[k+side] for k in ("foot_","calf_","thigh_")]
        rotation,_,tip,lengths = foot_data[side]
        target = inverse@goal
        locked = solve_chain(thigh,calf,lambda:calf.matrix@tip,target,
                             inverse.to_3x3()@Vector((0,1,0)),lengths)
        tilt = Quaternion((1,0,0),.35*lift*math.cos(math.pi*p))
        pose = (tilt@rotation).to_matrix().to_4x4()
        pose.translation = locked
        foot.matrix = pose
        bpy.context.view_layer.update()
        if lift < .001:
            planted_errors.append((rig.matrix_world@foot.head-goal).length)
    return planted_errors


for mark, frame in [("Approach and brace",0),("Roll and seat",96),("Inspect and release",198)]:
    scene.timeline_markers.new(mark,frame=frame)

contact_errors = []
foot_errors = []
for frame in range(scene.frame_end+1):
    t = frame/scene.render.fps
    progress = .065*phase(t,4.02,4.52) + .87*phase(t,4.45,7.38) + .065*phase(t,7.26,8.15)
    panel.location.x = mix(1.405,.760,progress)
    panel.keyframe_insert(data_path="location",frame=frame)
    for index,rig in enumerate((lead,mate)):
        info = feet_pose[index]
        goals = {side:contact(index,side,t,info[side][1]) for side in ("l","r")}
        apply_pose(rig,index,t,goals)
        foot_errors.extend(lock_feet(rig,info,goals))
        for side in ("l","r"):
            start = (2.15 if not index else 2.68) + (.12 if side=="r" else 0)
            grip = handles[index][side].copy()
            if index:
                grip.x += panel.location.x
            check = window(t,8.30,8.92,9.58,10.30) if index and side=="l" else 0
            release = 9.79 if side=="r" else 10.18
            hold = window(t,start,3.90,release,release+.75)
            curl = window(t,start+.48,3.93,release-.20,release+.17)
            if index and side=="l":
                curl *= 1-window(t,8.16,8.30,10.30,10.49)
            if hold > .001:
                error = attach_hand(rig,side,grip,hold,check,curl)
                if 4.00 <= t <= 8.15:
                    contact_errors.append(error)
        for channel in ("location","rotation_quaternion"):
            rig.keyframe_insert(data_path=channel,frame=frame)
        for bone in rig.pose.bones:
            for channel in ("location","rotation_quaternion","scale"):
                bone.keyframe_insert(data_path=channel, frame=frame, group=bone.name)
    if frame % 72 == 0:
        print("Baked",frame,"/",scene.frame_end,flush=True)

print("Maximum knuckle target drift during seating: %.1f mm" % (1000*max(contact_errors)),flush=True)
print("Maximum planted-foot drift: %.1f mm" % (1000*max(foot_errors)),flush=True)
for obj in (panel,lead,mate):
    obj.animation_data.action.name = "GX-100 assembly — " + obj.name
    for curve in obj.animation_data.action.fcurves:
        for item in curve.keyframe_points:
            item.interpolation = "LINEAR"

scene.frame_set(0)
bpy.ops.export_scene.gltf(filepath=str(output),export_format="GLB",export_yup=True,
    export_animations=True,export_animation_mode="SCENE",export_nla_strips=False,
    export_frame_range=True,export_frame_step=1,export_cameras=False,export_lights=False,
    export_all_influences=False,export_force_sampling=True,export_apply=True)

if master:
    camera = bpy.data.objects.new("Grip and joint review", bpy.data.cameras.new("Workshop lens"))
    scene.collection.objects.link(camera)
    scene.camera = camera
    camera.location = (2.7,-4.7,2.41)
    camera.rotation_euler = (Vector((.1,-.24,1.10))-camera.location).to_track_quat("-Z","Y").to_euler()
    camera.data.lens = 42
    shape("Review studio floor",(0,0,-.038),(200,200,.062),material("Factory concrete",(.18,.22,.22),.88))
    for name, location, power, size in [
        ("Key softbox",(2.2,-4.2,5.0),725,4.0),
        ("Rim softbox",(-3,2.4,4),510,3.0),
        ("Fill softbox",(4.1,1.9,3.7),260,3.2),
    ]:
        light=bpy.data.lights.new(name,"AREA")
        light.energy,light.shape,light.size=power,"DISK",size
        obj=bpy.data.objects.new(name,light)
        scene.collection.objects.link(obj)
        obj.location=location
        obj.rotation_euler=(-Vector(location)).to_track_quat("-Z","Y").to_euler()
    scene.render.engine="CYCLES"
    scene.cycles.samples=24
    scene.cycles.use_denoising=True
    scene.render.resolution_x,scene.render.resolution_y=1500,900
    scene.render.resolution_percentage=100
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(master[0]),compress=True)
