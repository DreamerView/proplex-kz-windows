"""
Детали фурнитуры для программы — модели и картинки из Blender (реалистичный металл, свет, отражения).

Запуск без окна (Blender 4.2+ / 5.x), из папки проекта:
  "C:\\Program Files\\Blender Foundation\\Blender 5.2\\blender.exe" -b --factory-startup --python bin/blender/hw_parts.py -- keeper_agb

Что получается (в client/):
  img/hw/<деталь>.webp    — картинка для схемы сборки, значков и карточек: ракурс как у остальных деталей в
                            client/js/hwkit/parts.js (длина вдоль X, поворот YAW, глубина сжата вдвое), прозрачный фон;
  img/hw/<деталь>_m.webp  — то же с зеркальным клеймом: схема левой створки зеркалится целиком, клеймо читается;
  models/hw/<деталь>.glb  — модель для живого 3D (мм; оси как в Blender: X — вдоль детали, Y — поперёк, Z — высота).
В конце печатает BOX — рамку картинки в координатах схемы; её вписать в parts.js (PHOTO).

Размеры — те же, что у рисунка детали в parts.js (тот же каталог производителя), поэтому картинка встаёт на схему
на место прежнего рисунка.
"""
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
K = 0.28           # глубина на схеме (parts.js: K): детали почти с торца, как на листах каталога
YAW = 0.4          # поворот детали на схеме (parts.js: YAW)
# Свой поворот детали (parts.js: PHOTO, пятое число): ответная планка — вдоль стороны рамы, без поворота, как на листе каталога
PART_YAW = {'keeper_agb': 0.0}
# Свой взгляд на деталь: ответная планка — лицом, сверху-спереди (как 8.1 на листе AGB: видны пальцы и два самореза),
# в натуральную величину (без сжатия глубины схемы)
PART_K = {'keeper_agb': 2.2}
LIGHT = (-0.5, -0.62, 1.0)  # свет: слева, спереди, сверху (parts.js: LIGHT)
PPM = 14           # пикселей картинки на миллиметр
MARGIN = 1.0       # поле вокруг детали, мм
P = math.pi


def arc(cx, cy, r, a0, a1, n):
    return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cy + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def mesh_obj(name, bm):
    me = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def loft(name, stations, sec):
    """Тело по сечениям поперёк детали (y, z) вдоль X — как в parts.js; торцы закрыты."""
    bm = bmesh.new()
    rings = [[bm.verts.new((x, y, z)) for (y, z) in sec(x)] for x in stations]
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return mesh_obj(name, bm)


def prism(name, pts, z0, z1):
    """Призма по контуру в плане (x, y) от z0 до z1."""
    bm = bmesh.new()
    bot = [bm.verts.new((x, y, z0)) for x, y in pts]
    top = [bm.verts.new((x, y, z1)) for x, y in pts]
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((bot[i], bot[j], top[j], top[i]))
    bm.faces.new(list(reversed(bot)))
    bm.faces.new(top)
    return mesh_obj(name, bm)


def cone(name, x, y, z0, z1, r0, r1, seg=40):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r0, radius2=r1, depth=z1 - z0)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(x, y, (z0 + z1) / 2))
    return mesh_obj(name, bm)


def apply_mod(ob, mod):
    with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob]):
        bpy.ops.object.modifier_apply(modifier=mod.name)


def boolean(ob, cutter, op='DIFFERENCE'):
    m = ob.modifiers.new('bool', 'BOOLEAN')
    m.operation = op
    m.object = cutter
    m.solver = 'EXACT'
    apply_mod(ob, m)
    bpy.data.objects.remove(cutter, do_unlink=True)


def steel_material(name='AGB steel'):
    """Литьё с гальваникой «серебро»: металл, слегка неровный блеск."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (0.80, 0.82, 0.85, 1)
    bsdf.inputs['Metallic'].default_value = 1.0
    bsdf.inputs['Roughness'].default_value = 0.3
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 1.6
    noise.inputs['Detail'].default_value = 6
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (0.34, 0.34, 0.34, 1)   # матовее: литьё не «отсвечивает» на схеме
    ramp.color_ramp.elements[1].color = (0.44, 0.44, 0.44, 1)
    nt.links.new(noise.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], bsdf.inputs['Roughness'])
    return mat


# ---------- детали ----------

def keeper_agb():
    """
    Ответная планка противовзломная AGB ARTech (A52300.35.76 / .BA.76) — размеры как у keeperAgb() в parts.js.
    Литая, симметричная: на каждом конце два «пальца» и сквозной паз между ними (вход расширен), под пальцами —
    Т-образный подрез под грибовидную цапфу, у входа снизу — язычок; пальцы плавно спускаются в ложбину,
    в ложбине два отверстия с зенковкой и клеймо AGB. Все кромки скруглены.
    """
    L, D = 46.0, 24.0
    c = L / 2
    h, fl, base, zs = 10.2, 4.0, 1.6, 5.2
    rf, ch = 2.4, 3.8
    sw, xs, hy, rm = 3.3, 7.6, 5.8, 1.0
    x1, x2 = c - 7.4, c - 2.8

    def smax(u, k):
        return u if u > k else ((u + k) ** 2) / (4 * k) if u > -k else 0.0

    def yf_at(x):
        return smax(ch - x, 1.2)

    def zt_at(x):
        if x < 3:
            return h - 1.6 * (1 - x / 3) ** 2
        if x < x1:
            return h
        if x < x2:
            return zs + (h - zs) * (1 + math.cos(P * (x - x1) / (x2 - x1))) / 2
        return zs

    def sec(x):
        x = L - x if x > c else x
        yf = yf_at(x)
        yb, zt = D - yf, zt_at(x)
        return [(yf, 0.0)] + arc(yf + rf, zt - rf, rf, P, P / 2, 10) + arc(yb - rf, zt - rf, rf, P / 2, 0, 10) + [(yb, 0.0)]

    half = [0, 0.04, 0.12, 0.25, 0.4, 0.6, 0.8, 1.0, 1.25, 1.5, 1.8, 2.1, 2.4, 2.7, 3.0, 3.3, 3.7, 4.1, 4.5, 4.9, 5.4,
            6.0, 6.8, 7.6, 8.6, 9.6, 10.6, 11.6, 12.6, 13.6, 14.6, x1]
    half += [x1 + (x2 - x1) * i / 20 for i in range(1, 21)] + [x2 + (c - x2) * i / 3 for i in range(1, 3)]
    half = sorted(set(round(v, 4) for v in half if v < c))
    stations = half + [c] + [round(L - v, 4) for v in reversed(half)]
    body = loft('keeper_agb', stations, sec)

    # язычки у входов пазов (снизу, до дна подреза)
    def rrect(x0, y0, x1_, y1, r, n=6):
        pts = []
        for cx, cy, a in ((x1_ - r, y0 + r, -P / 2), (x1_ - r, y1 - r, 0), (x0 + r, y1 - r, P / 2), (x0 + r, y0 + r, P)):
            pts += arc(cx, cy, r, a, a + P / 2, n)
        return pts

    for m in (False, True):
        pts = rrect(-1.1, D / 2 - hy + 0.8, 0.4, D / 2 + hy - 0.8, 0.5)
        if m:
            pts = [(L - x, y) for x, y in reversed(pts)]
        boolean(body, prism('tongue', pts, 0.0, base), 'UNION')

    # пазы: узкий сквозной сверху (вход расширен скруглением rm) и подрез под ним; оба конца
    def g_at(x):
        if x < 0:
            return sw + rm
        if x < rm:
            return sw + rm - math.sqrt(max(0.0, rm * rm - (rm - x) ** 2))
        if x <= xs:
            return sw
        return math.sqrt(max(0.0, sw * sw - (x - xs) ** 2))

    def gu_at(x):
        if x <= xs:
            return hy
        return hy * math.sqrt(max(0.0, 1 - ((x - xs) / sw) ** 2))

    def outline(fn, xa):
        xs_ = [xa, 0.0] + [rm * i / 10 for i in range(1, 11)] + [xs] + [xs + sw * math.sin(P / 2 * i / 24) for i in range(1, 24)]
        left = [(x, D / 2 - fn(x)) for x in xs_]
        right = [(x, D / 2 + fn(x)) for x in reversed(xs_)]
        return left + [(xs + sw, D / 2)] + right

    for m in (False, True):
        for pts, z0, z1 in ((outline(g_at, -3.0), fl - 0.02, h + 3), (outline(gu_at, -3.0), base, fl)):
            if m:
                pts = [(L - x, y) for x, y in reversed(pts)]
            boolean(body, prism('slot', pts, z0, z1))

    # два отверстия с зенковкой в ложбине
    for y in (D / 2 - 5.2, D / 2 + 5.2):
        boolean(body, cone('hole', c, y, -1.0, zs + 1.0, 1.5, 1.5))
        boolean(body, cone('sink', c, y, zs - 1.1, zs + 1.1, 1.5, 3.7))

    # все кромки скруглены (литьё)
    bev = body.modifiers.new('bevel', 'BEVEL')
    bev.width = 0.22
    bev.segments = 3
    bev.limit_method = 'ANGLE'
    bev.angle_limit = math.radians(30)
    bev.use_clamp_overlap = True
    apply_mod(body, bev)
    with bpy.context.temp_override(object=body, active_object=body, selected_objects=[body], selected_editable_objects=[body]):
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(34))
    # булевы операции оставляют пустой слот материала — один металл на всё тело
    body.data.materials.clear()
    body.data.materials.append(steel_material())
    for poly in body.data.polygons:
        poly.material_index = 0

    # клеймо AGB в ложбине — литые буквы
    cu = bpy.data.curves.new('stamp', 'FONT')
    cu.body = 'AGB'
    cu.size = 1.9
    cu.extrude = 0.06
    cu.align_x = 'CENTER'
    cu.align_y = 'CENTER'
    stamp = bpy.data.objects.new('stamp', cu)
    bpy.context.scene.collection.objects.link(stamp)
    stamp.location = (c, D / 2, zs + 0.02)
    stamp.data.materials.append(body.data.materials[0])
    return {'body': body, 'stamp': stamp}


PARTS = {'keeper_agb': keeper_agb}


# ---------- съёмка и выгрузка ----------

def clear_scene():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)


def softbox(scene, name, direction, size, strength, dist=260.0, center=(23, 12, 4)):
    """Софтбокс: светящаяся панель, камере не видна — металл отражает её как в фотостудии."""
    d = Vector(direction).normalized()
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
    bmesh.ops.scale(bm, vec=(size[0], size[1], 1), verts=bm.verts)
    ob = mesh_obj(name, bm)
    ob.location = Vector(center) + d * dist
    ob.rotation_euler = (-d).to_track_quat('Z', 'Y').to_euler()   # лицом к детали
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Strength'].default_value = strength
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
    ob.data.materials.append(mat)
    ob.visible_camera = False
    ob.visible_shadow = False
    return ob


def studio(scene):
    """
    Фотостудия для металла: тёмное окружение и софтбоксы — большой слева-спереди-сверху (как свет у рисунков деталей,
    parts.js: LIGHT), полоса справа сзади (контур), низкая полоса спереди (блик на передней кромке).
    """
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 192
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    scene.view_settings.exposure = 0.0
    world = bpy.data.worlds.new('studio') if not scene.world else scene.world
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    env = nt.nodes.new('ShaderNodeTexEnvironment')
    hdr = os.path.join(bpy.utils.system_resource('DATAFILES', path='studiolights/world'), 'studio.exr')
    env.image = bpy.data.images.load(hdr)
    bg = nt.nodes.new('ShaderNodeBackground')
    bg.inputs['Strength'].default_value = 0.45
    tent = nt.nodes.new('ShaderNodeBackground')                    # светлый фотобокс вокруг
    tent.inputs['Color'].default_value = (0.82, 0.83, 0.85, 1)
    tent.inputs['Strength'].default_value = 0.46
    add = nt.nodes.new('ShaderNodeAddShader')
    # для проверки (HW_PREVIEW=1): фон камеры — ровный серый; отражения — студия
    flat = nt.nodes.new('ShaderNodeBackground')
    flat.inputs['Color'].default_value = (0.42, 0.44, 0.47, 1)
    ray = nt.nodes.new('ShaderNodeLightPath')
    mix = nt.nodes.new('ShaderNodeMixShader')
    out = nt.nodes.new('ShaderNodeOutputWorld')
    nt.links.new(env.outputs['Color'], bg.inputs['Color'])
    nt.links.new(ray.outputs['Is Camera Ray'], mix.inputs['Fac'])
    nt.links.new(bg.outputs['Background'], add.inputs[0])
    nt.links.new(tent.outputs['Background'], add.inputs[1])
    nt.links.new(add.outputs['Shader'], mix.inputs[1])
    nt.links.new(flat.outputs['Background'], mix.inputs[2])
    nt.links.new(mix.outputs['Shader'], out.inputs['Surface'])
    scene.render.film_transparent = not os.environ.get('HW_PREVIEW')
    softbox(scene, 'key', LIGHT, (70, 240), 7.0)
    softbox(scene, 'rim', (0.9, 0.7, 0.55), (36, 320), 7.0)
    softbox(scene, 'front', (0.15, -1, 0.12), (320, 22), 2.5)
    softbox(scene, 'flag', (0.55, -0.85, -0.12), (160, 90), 0.0)     # чёрный экран: тёмная полоса — грани читаются


def view_axes(k=K):
    s = math.sqrt(1 + k * k)
    return Vector((1, 0, 0)), Vector((0, k / s, 1 / s)), Vector((0, -1 / s, k / s)), s


def shoot(objs, path, k=None):
    """Ортокамера по направлению взгляда схемы (или своему k — тогда в натуральную величину); рамка картинки в координатах схемы (SVG)."""
    scene = bpy.context.scene
    kv = K if k is None else k
    right, up, view, s = view_axes(kv)
    dg = bpy.context.evaluated_depsgraph_get()
    r0 = u0 = math.inf
    r1 = u1 = -math.inf
    for ob in objs:
        ev = ob.evaluated_get(dg)
        me = ev.to_mesh()
        for v in me.vertices:
            w = ev.matrix_world @ v.co
            r, u = w.dot(right), w.dot(up)
            r0, r1, u0, u1 = min(r0, r), max(r1, r), min(u0, u), max(u1, u)
        ev.to_mesh_clear()
    r0, r1, u0, u1 = r0 - MARGIN, r1 + MARGIN, u0 - MARGIN, u1 + MARGIN
    rx, ry = math.ceil((r1 - r0) * PPM), math.ceil((u1 - u0) * PPM)
    cr, cu = (r0 + r1) / 2, (u0 + u1) / 2
    wr, wu = rx / PPM, ry / PPM
    r0, r1, u0, u1 = cr - wr / 2, cr + wr / 2, cu - wu / 2, cu + wu / 2
    cam_data = bpy.data.cameras.new('cam')
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = max(wr, wu)
    cam_data.clip_start = 1
    cam_data.clip_end = 2000
    cam = bpy.data.objects.new('cam', cam_data)
    scene.collection.objects.link(cam)
    cam.location = right * cr + up * cu + view * 400
    cam.rotation_euler = (math.atan2(1 / s, kv / s), 0, 0)
    scene.camera = cam
    scene.render.resolution_x, scene.render.resolution_y = rx, ry
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.quality = 90
    scene.render.filepath = path
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam, do_unlink=True)
    rnd = lambda v: round(v, 2)
    m = s if k is None else 1.0
    return [rnd(r0), rnd(-u1 * m), rnd(r1 - r0), rnd((u1 - u0) * m)]


def export_glb(ob, path):
    """Модель для 3D: тело без клейма (мелкое), без поворота схемы, мм как есть."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    rot = ob.rotation_euler.copy()
    ob.rotation_euler = (0, 0, 0)
    for o in bpy.context.scene.objects:
        o.select_set(o == ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=False,
                              export_apply=True, export_texcoords=False, export_normals=True, export_materials='EXPORT')
    ob.rotation_euler = rot


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    names = argv or list(PARTS)
    boxes = {}
    for name in names:
        clear_scene()
        scene = bpy.context.scene
        studio(scene)
        part = PARTS[name]()
        body, stamp = part['body'], part.get('stamp')
        tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
        export_glb(body, os.path.join(ROOT, 'client', 'models', 'hw', name + '.glb'))
        # поворот схемы (YAW или свой у детали) — вокруг начала координат, как в parts.js; клеймо — вместе с деталью
        yaw = PART_YAW.get(name, YAW)
        for ob in (body, stamp):
            if ob:
                ob.rotation_euler.z = yaw
        if stamp:
            p = Vector((stamp.location.x, stamp.location.y))
            ca, sa = math.cos(yaw), math.sin(yaw)
            stamp.location.x, stamp.location.y = p.x * ca - p.y * sa, p.x * sa + p.y * ca
        objs = [o for o in (body, stamp) if o]
        box = shoot(objs, os.path.join(ROOT, 'client', 'img', 'hw', name + '.webp'), PART_K.get(name))
        if stamp:
            stamp.scale.x = -1
            shoot(objs, os.path.join(ROOT, 'client', 'img', 'hw', name + '_m.webp'), PART_K.get(name))
        boxes[name] = {'box': box, 'tris': tris}
    print('BOX ' + json.dumps(boxes, ensure_ascii=False))


main()
