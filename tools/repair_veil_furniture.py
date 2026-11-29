"""Clean, closed furniture meshes for the street-level Veil of Light room."""
import math

import bmesh
import bpy
from mathutils import Matrix


def repair_veil_furniture(root, material):
    linen = material("Veil smooth sand upholstery", (.62,.51,.37), .91)
    olive = material("Veil olive upholstery", (.25,.27,.155), .88)
    teak = material("Veil restored teak furniture", (.38,.225,.127), .64)
    bronze = material("Veil restored bronze fittings", (.069,.049,.031), .49, .52)
    shade = material("Veil woven lamp shades", (.57,.405,.228), .91)
    clay = material("Veil unglazed ceramic", (.27,.127,.075), .86)

    def finish(obj, name, surface):
        obj.name = "Veil | " + name
        obj.data.materials.append(surface)
        obj.parent = root
        obj.matrix_parent_inverse = root.matrix_world.inverted()

    def solid(mesh, name, surface, radius, smooth):
        mesh.normal_update()
        if radius:
            edges = [edge for edge in mesh.edges if edge.is_manifold and edge.calc_face_angle() > .24]
            result = bmesh.ops.bevel(mesh, geom=edges, offset=radius, segments=4, affect="EDGES", clamp_overlap=True)
            for face in result["faces"]:
                face.smooth = True
        if smooth:
            for face in mesh.faces:
                if abs(face.normal.z) < .96:
                    face.smooth = True
        data = bpy.data.meshes.new(name)
        mesh.to_mesh(data)
        mesh.free()
        obj = bpy.data.objects.new(name, data)
        bpy.context.scene.collection.objects.link(obj)
        finish(obj, name, surface)

    def block(name, at, size, surface, radius, angle=0):
        mesh = bmesh.new()
        transform = Matrix.Translation(at) @ Matrix.Rotation(angle,4,"Z") @ Matrix.Diagonal((*size,1))
        bmesh.ops.create_cube(mesh, size=1, matrix=transform)
        solid(mesh, name, surface, radius, False)

    def turned(name, at, radius, height, surface, rim=.014, top=None):
        mesh = bmesh.new()
        bmesh.ops.create_cone(mesh, segments=36, radius1=radius, radius2=radius if top is None else top,
                              depth=height, cap_ends=True, matrix=Matrix.Translation(at))
        solid(mesh, name, surface, rim, True)

    # Cut only loose object surfaces, leaving glazing, floors and joinery in place.
    replace_seating = {
        "6d7552", "7b815f", "e9e2cf", "878077", "cfb993", "a5a49f", "b5b5b5",
        "cdc1aa", "987b60", "af8156", "b19b61", "786f68", "ece3d2", "c1c1c1", "c6c6c6",
    }
    planters = [(11.852,-74.17),(21.688,-72.075),(16.253,-62.15),(11.31,-64.015)]
    for obj in tuple(root.children):
        if obj.type != "MESH":
            continue
        key = obj.name.split(" | ")[-1].split(".")[0]
        if key not in replace_seating | {"a79674"}:
            continue
        matrix = obj.matrix_world
        mesh = bmesh.new()
        mesh.from_mesh(obj.data)
        discard = []
        for face in mesh.faces:
            x, y, z = matrix @ face.calc_center_median()
            pendant = key == "a79674" and 13 < x < 14.03 and -70 < y < -65.85 and 9.34 < z < 9.82
            dining = key in replace_seating and 12.15 < x < 15.62 and -69.15 < y < -65.10 and 7.223 < z < 8.44
            sitting = key in replace_seating and 17.93 < x < 20.14 and -65.55 < y < -64.01 and 7.232 < z < 8.36
            planter = key == "987b60" and z < 7.69 and any(math.hypot(x-a,y-b)<.34 for a,b in planters)
            if pendant or dining or sitting or planter:
                discard.append(face)
        if discard:
            bmesh.ops.delete(mesh, geom=discard, context="FACES")
            if not mesh.faces:
                bpy.data.objects.remove(obj, do_unlink=True)
                mesh.free()
                continue
            if obj.data.users > 1:
                obj.data = obj.data.copy()
            mesh.to_mesh(obj.data)
            obj.data.update()
        mesh.free()

    profile = [(.235,7.205),(.268,7.24),(.301,7.66),(.296,7.685),
               (.263,7.685),(.264,7.643),(.241,7.26)]
    count = 40
    for x,y in planters:
        vertices = [(x+r*math.cos(math.tau*i/count),y+r*math.sin(math.tau*i/count),z)
                    for r,z in profile for i in range(count)]
        faces = [(j*count+i,j*count+(i+1)%count,(j+1)*count+(i+1)%count,(j+1)*count+i)
                 for j in range(len(profile)-1) for i in range(count)]
        faces.append(tuple(reversed(range(count))))
        faces.append(tuple(range(len(vertices)-count, len(vertices))))
        data = bpy.data.meshes.new("Continuous ceramic planter")
        data.from_pydata(vertices, [], faces)
        planter = bpy.data.objects.new("Veil terrace planter", data)
        bpy.context.scene.collection.objects.link(planter)
        for face in data.polygons:
            face.use_smooth = len(face.vertices) == 4
        finish(planter, "Ceramic planter", clay)

    for x,y,r,z in [(13.464,-69.68,.37,9.59),(13.59,-66.13,.315,9.48)]:
        turned("Pendant cord",(x,y,z+.44),.008,.62,bronze,0)
        turned("Woven pendant shade",(x,y,z),r,.235,shade,.021,top=r*.47)
        turned("Warm ceramic diffuser",(x,y,z-.117),r*.74,.018,linen,.005)

    tx, ty = 13.53, -66.27
    turned("Round dining tabletop",(tx,ty,7.93),.685,.078,teak)
    turned("Dining table pedestal",(tx,ty,7.55),.202,.69,teak,.028,top=.162)
    turned("Dining table recessed base",(tx,ty,7.235),.32,.062,bronze)
    for angle in [-.26,1.311,2.882,4.453]:
        c,s=math.cos(angle),math.sin(angle)
        x,y=tx+.91*c,ty+.91*s
        def chair_point(a,b,z):
            return (x+a*c-b*s,y+a*s+b*c,z)
        for a,b in [(-.14,-.176),(-.14,.176),(.14,-.176),(.14,.176)]:
            block("Dining chair tapered leg",chair_point(a,b,7.421),(.043,.043,.442),teak,.009,angle)
        block("Dining chair frame",chair_point(0,0,7.645),(.44,.46,.058),teak,.017,angle)
        block("Dining chair linen seat",chair_point(0,0,7.694),(.421,.424,.078),olive,.035,angle)
        for b in (-.178,.178):
            block("Dining chair back post",chair_point(.185,b,7.857),(.043,.042,.452),teak,.012,angle)
        block("Dining chair shaped back",chair_point(.181,0,8.015),(.078,.44,.173),teak,.035,angle)

    sx,sy,angle = 19.03,-64.71,math.radians(12)
    cs,sn=math.cos(angle),math.sin(angle)
    def sofa_point(a,b,z):
        return (sx+a*cs-b*sn,sy+a*sn+b*cs,z)
    block("Recessed sofa plinth",sofa_point(0,0,7.31),(1.81,.74,.17),teak,.045,angle)
    block("Sofa frame",sofa_point(0,0,7.46),(2.00,.91,.27),linen,.104,angle)
    for a in (-.435,.435):
        block("Sofa seat",sofa_point(a,.068,7.595),(.843,.675,.155),linen,.071,angle)
        block("Sofa back",sofa_point(a,-.31,7.855),(.853,.232,.398),linen,.107,angle)
    for a in (-.923,.923):
        block("Sofa rounded arm",sofa_point(a,-.006,7.672),(.217,.903,.297),linen,.105,angle)
    for a,yaw in [(-.64,.20),(.68,-.13)]:
        block("Loose olive cushion",sofa_point(a,-.161,7.838),(.32,.145,.288),olive,.065,angle+yaw)
