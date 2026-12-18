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
K = 0.12           # глубина на схеме (parts.js: K): детали сбоку, как на листах каталога
YAW = 0.4          # поворот детали на схеме (parts.js: YAW)
# Свой поворот детали (parts.js: PHOTO, пятое число): ответная планка — вдоль стороны рамы, без поворота, как на листе каталога
PART_YAW = {'keeper_agb': 0.0,
            # остальные — как сцена их рисунка в parts.js: петли и накладки — HY 0,25, винт — 0,2, детали вдоль планки — без поворота
            'support_agb': 0.25, 'covers_agb_top': 0.25, 'covers_agb_bottom': 0.25, 'keeper_cap_agb': math.pi / 2, 'screw_agb': 0.2, 'pin_agb': 0.0,
            'dss_agb': 0.0, 'dss_keeper_agb': 0.0, 'joint_plate_agb': 0.0, 'cam_agb': 0.0, 'cam_agb9': 0.0, 'cam_agb_rivet': 0.0,
            'gearbox_agb': 0.0, 'hinge_sash_bottom_agb': 0.25, 'hinge_frame_bottom_agb': 0.25}
# Свой взгляд на деталь: ответная планка и заглушка винтов — лицом, сверху-спереди (как 8.1 и 8.2 на листе AGB: у планки видны
# пальцы и два самореза, у заглушки — ширина и вогнутые бока; заглушка поперёк планки, как надета на неё),
# в натуральную величину (без сжатия глубины схемы)
PART_K = {'keeper_agb': 2.2, 'keeper_cap_agb': 2.2}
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
    bsdf.inputs['Base Color'].default_value = (0.56, 0.58, 0.61, 1)   # серый металл, не белёсый
    bsdf.inputs['Metallic'].default_value = 1.0
    bsdf.inputs['Roughness'].default_value = 0.3
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 1.6
    noise.inputs['Detail'].default_value = 6
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (0.44, 0.44, 0.44, 1)   # матовее: литьё не «отсвечивает» на схеме
    ramp.color_ramp.elements[1].color = (0.54, 0.54, 0.54, 1)
    nt.links.new(noise.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], bsdf.inputs['Roughness'])
    return mat


# Материалы деталей: цвет (линейный), металл, шероховатость и её разброс (шум — неровный блеск литья и штамповки)
MATS = {
    'steel': ((0.56, 0.58, 0.60), 1.0, 0.44, 0.10),    # сталь с гальваникой «серебро» — серая, матовая, без белых бликов
    'zinc': ((0.50, 0.51, 0.53), 1.0, 0.48, 0.12),     # литьё цинка «серебро» — чуть матовее, с зерном литья
    'dark': ((0.035, 0.038, 0.043), 0.0, 0.40, 0.10),  # тёмно-серый пластик
    'black': ((0.010, 0.011, 0.013), 0.0, 0.36, 0.08),  # чёрный пластик
    'white': ((0.92, 0.92, 0.90), 0.0, 0.30, 0.06),    # белый пластик накладок (другой цвет — тонирует parts.js)
    'silver': ((0.50, 0.52, 0.55), 0.6, 0.50, 0.10),  # серебристый пластик заглушек
}
_mats = {}


def mat(kind):
    if kind in _mats:
        return _mats[kind]
    color, metal, rough, spread = MATS[kind]
    m = bpy.data.materials.new('hw ' + kind)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Metallic'].default_value = metal
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 1.6
    noise.inputs['Detail'].default_value = 6
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (rough, rough, rough, 1)
    ramp.color_ramp.elements[1].color = (rough + spread, rough + spread, rough + spread, 1)
    nt.links.new(noise.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], bsdf.inputs['Roughness'])
    if kind == 'zinc':
        # зерно литья: мелкая неровность поверхности — плоская грань не «пластиковая»
        grain = nt.nodes.new('ShaderNodeTexNoise')
        grain.inputs['Scale'].default_value = 9.0
        grain.inputs['Detail'].default_value = 4
        bump = nt.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = 0.06
        bump.inputs['Distance'].default_value = 0.02
        nt.links.new(grain.outputs['Fac'], bump.inputs['Height'])
        nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    _mats[kind] = m
    return m


def holdout(ob):
    """Невидимый заслон: где он закрывает деталь, картинка прозрачна — там на схеме планка (рисунок parts.js)."""
    m = bpy.data.materials.new('holdout')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    h = nt.nodes.new('ShaderNodeHoldout')
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(h.outputs['Holdout'], out.inputs['Surface'])
    ob.data.materials.append(m)
    ob.visible_diffuse = ob.visible_glossy = ob.visible_transmission = ob.visible_volume_scatter = False
    return ob


def finish(ob, material, bevel=0.2, seg=3, angle=30, smooth=34):
    """
    Кромки скруглены (фаска по углу), гладкое затенение, один материал на всё тело. Нормали фаски «жёсткие»: плоские
    грани остаются плоскими (иначе сглаживание наклоняет их у краёв, и грань ловит свет, как выпуклая).
    """
    with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob], selected_editable_objects=[ob]):
        if bevel:
            bpy.ops.object.shade_smooth()
            bev = ob.modifiers.new('bevel', 'BEVEL')
            bev.width = bevel
            bev.segments = seg
            bev.limit_method = 'ANGLE'
            bev.angle_limit = math.radians(angle)
            bev.use_clamp_overlap = True
            bev.harden_normals = True
            apply_mod(ob, bev)
        else:
            bpy.ops.object.shade_smooth_by_angle(angle=math.radians(smooth))
    ob.data.materials.clear()
    ob.data.materials.append(material)
    for poly in ob.data.polygons:
        poly.material_index = 0
    return ob


def dedup(pts, eps=1e-5):
    out = []
    for p in pts:
        if not out or math.dist(p, out[-1]) > eps:
            out.append(p)
    if len(out) > 2 and math.dist(out[0], out[-1]) <= eps:
        out.pop()
    return out


def rr(x0, y0, x1, y1, r=0.0, n=6):
    """Прямоугольник со скруглениями (как rrect в parts.js): r — число или [x0y0, x1y0, x1y1, x0y1]."""
    rs = r if isinstance(r, (list, tuple)) else [r] * 4
    a, b, c, d = [max(0.0, min(q, (x1 - x0) / 2, (y1 - y0) / 2)) for q in rs]
    pts = []

    def corner(cx, cy, rad, t0, px, py):
        if rad < 0.05:
            pts.append((px, py))
        else:
            pts.extend(arc(cx, cy, rad, t0, t0 + P / 2, n))
    corner(x1 - b, y0 + b, b, -P / 2, x1, y0)
    corner(x1 - c, y1 - c, c, 0, x1, y1)
    corner(x0 + d, y1 - d, d, P / 2, x0, y1)
    corner(x0 + a, y0 + a, a, P, x0, y0)
    return dedup(pts)


def band(x0, x1, y0, y1, el='round', er='round'):
    """Полоса с концами (как band в parts.js): round — полукругом, flat — прямо, square — с малым скруглением."""
    h = (y1 - y0) / 2
    r = {'round': h, 'flat': 0.0, 'square': 1.4}
    return rr(x0, y0, x1, y1, [r[el], r[er], r[er], r[el]], 9)


def circle(cx, cy, r, n=32):
    return [(cx + r * math.cos(2 * P * i / n), cy + r * math.sin(2 * P * i / n)) for i in range(n)]


def prism_xz(name, pts, y0, y1):
    """Призма по контуру в плоскости x–z от y0 до y1 (лицом к зрителю, как py в parts.js)."""
    pts = dedup(pts)
    bm = bmesh.new()
    a = [bm.verts.new((x, y0, z)) for x, z in pts]
    b = [bm.verts.new((x, y1, z)) for x, z in pts]
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(a)))
    bm.faces.new(b)
    return mesh_obj(name, bm)


def lathe(name, prof, c=(0.0, 0.0), axis='z', seg=48):
    """Тело вращения: профиль (r, h) от оси и обратно к оси; ось z (c = x, y) или y (c = x, z)."""
    bm = bmesh.new()

    def pt(r, h, i):
        t = 2 * P * i / seg
        u, v = c[0] + r * math.cos(t), c[1] + r * math.sin(t)
        return (u, v, h) if axis == 'z' else (u, h, v)
    rings = [[bm.verts.new(pt(0, h, 0))] if r < 1e-6 else [bm.verts.new(pt(r, h, i)) for i in range(seg)] for r, h in prof]
    for a, b in zip(rings, rings[1:]):
        if len(a) == 1 and len(b) == 1:
            continue
        for i in range(seg):
            j = (i + 1) % seg
            if len(a) == 1:
                bm.faces.new((a[0], b[i], b[j]))
            elif len(b) == 1:
                bm.faces.new((a[i], a[j], b[0]))
            else:
                bm.faces.new((a[i], a[j], b[j], b[i]))
    return mesh_obj(name, bm)


def loft_rings(name, rings):
    """Тело по замкнутым срезам (точки 3D, поровну), торцы закрыты."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(vs[0])
    for a, b in zip(vs, vs[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(vs[0])))
    bm.faces.new(vs[-1])
    return mesh_obj(name, bm)


def union(*obs):
    for ob in obs[1:]:
        boolean(obs[0], ob, 'UNION')
    return obs[0]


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


# Остальные детали AGB — те же размеры и положение, что у рисунков в parts.js (координаты рисунка: x — вдоль детали,
# y — к зрителю отрицательный, z — вверх); картинка встаёт ровно на место рисунка.

def keeper_cap_agb():
    """Заглушка винтов A52102.03.44 (keeperCapAgb): гнутая скоба — пластина с вогнутыми боками, концы загнуты вниз."""
    Lc, W, H, t, rb, dip = 21.0, 12.4, 5.2, 0.7, 1.6, 1.7
    leg = [(0.0, 0.0)] + arc(rb, H - rb, rb, P, P / 2, 10) + arc(rb, H - rb, rb - t, P / 2, P, 10) + [(t, 0.0)]
    body = prism_xz('cap', leg, 0, W)
    union(body, prism_xz('leg', [(Lc - x, z) for x, z in reversed(leg)], 0, W))
    n = 28
    xs = [rb - 0.05 + (Lc - 2 * rb + 0.1) * i / n for i in range(n + 1)]
    top = [(x, dip * math.sin(P * x / Lc)) for x in xs]
    union(body, prism('top', top + [(x, W - y) for x, y in reversed(top)], H - t, H))
    return {'objs': [finish(body, mat('silver'), bevel=0.14, seg=2)], 'glb': True}


def support_agb():
    """Опора ножниц A50711 (supportAgb): пластина на раму с четырьмя отверстиями, вверху и внизу — проушины под штифт."""
    H = 86.0
    body = prism_xz('support', rr(-7.5, 0, 7.5, H - 8, 1.4), 2, 6)
    ear = [(-7.5, 2.0)] + arc(0, -7.5, 7.5, P, 2 * P, 24) + [(7.5, 2.0)]
    union(body, prism('ear', dedup(ear), 0, 6), prism('ear2', dedup(ear), H - 8, H))
    boolean(body, cone('pin', 0, -7.6, -1, H + 1, 1.7, 1.7))
    boolean(body, cone('cs', 0, -7.6, H - 1.5, H + 0.5, 1.7, 3.7))
    for z in (22.5, 36, 50, 63.5):
        boolean(body, lathe('h', [(0, 0), (1.05, 0), (1.05, 8), (0, 8)], (0, z), 'y', 24))
        boolean(body, lathe('cs', [(0, 1.5), (3.0, 1.5), (1.05, 3.45), (0, 3.45)], (0, z), 'y', 32))
    return {'objs': [finish(body, mat('zinc'), bevel=0.3)]}


def pin_agb():
    """Штифт верхней петли A50790 (pin): стальной, снизу заход, три проточки, вверху фаска."""
    prof = [(0, -1.6), (1.6, -1.6), (2.5, 0.0)]
    for z in (3, 5, 57):
        prof += [(2.5, z), (2.15, z + 0.12), (2.15, z + 0.68), (2.5, z + 0.8)]
    prof += [(2.5, 62.0), (1.4, 64.0), (0, 64.0)]
    body = lathe('pin', prof, (0, 8))
    return {'objs': [finish(body, mat('steel'), bevel=0.08, seg=2)]}


def _cover(name, outline, d, recess=None, cut=None):
    """
    Накладка петли (лист AGB 6.5): пластик, спинка плоская (y = 0), лицо — плоское к зрителю (y = -d), кромки мягко скруглены.
    outline — контур лица в x–z; recess — утопленное окно на лице (глубина 0,8); cut — сквозной вырез (вилка внизу, U-паз).
    """
    body = prism_xz(name, outline, -d, 0)
    if recess:
        boolean(body, prism_xz('rc', recess, -d - 1, -d + 0.8))
    if cut:
        boolean(body, prism_xz('ct', cut, -d - 1, 1))
    return finish(body, mat('white'), bevel=0.9, seg=4)


def covers_agb_bottom():
    """
    Нижние накладки (лист AGB 6.5, coversAgb part=bottom): слева — накладка петли створки (6.4): высокая планка, верх
    скруглён к правой кромке; справа — накладка петли рамы (6.3): длинная, по лицу окно, внизу вилка; под ней — колодка
    с U-пазом сверху (на чёрную колодку петли).
    """
    w, H = 14.0, 62.0
    a = _cover('cs', rr(-w / 2, 0, w / 2, H, [0.8, 0.8, 8.0, 1.6], 10), 8.0)
    wb, hb, cx = 13.0, 55.0, 28.0
    b = _cover('cf', rr(cx - wb / 2, 0, cx + wb / 2, hb, [0.8, 0.8, 3.2, 3.2], 8), 7.0,
               recess=rr(cx - wb / 2 + 2.2, 7.0, cx + wb / 2 - 2.2, hb - 4.0, [0, 0, 2.2, 2.2], 8),
               cut=rr(cx - 2.4, -1.0, cx + 2.4, 7.4, [0, 0, 2.4, 2.4], 8))
    wc, z0, z1 = 14.0, -18.0, -4.0
    c = _cover('cc', rr(cx - wc / 2, z0, cx + wc / 2, z1, [1.6, 1.6, 0.8, 0.8], 6), 7.0,
               recess=rr(cx - wc / 2 + 2.0, z0 + 1.8, cx + wc / 2 - 2.0, z1 - 1.8, 0.6, 4),
               cut=rr(cx - 2.6, z1 - 5.2, cx + 2.6, z1 + 1.0, [2.6, 2.6, 0, 0], 8))
    return {'objs': [a, b, c]}


def covers_agb_top():
    """
    Верхние накладки (coversAgb part=top) — в том же виде, что нижние на листе 6.5: слева — накладка верхней петли створки
    (узел ножниц в углу): короткая, верх скруглён; справа — накладка опоры ножниц на раме: длинная, по лицу окно.
    """
    w, H = 16.0, 30.0
    a = _cover('ts', rr(-w / 2, 0, w / 2, H, [1.2, 1.2, 6.0, 6.0], 10), 9.0,
               recess=rr(-w / 2 + 2.4, 3.0, w / 2 - 2.4, H - 4.0, [1.2, 1.2, 4.0, 4.0], 8))
    wb, cx = 13.0, 30.0
    b = _cover('tf', rr(cx - wb / 2, -4.0, cx + wb / 2, 82.0, [3.2, 3.2, 3.2, 3.2], 8), 7.5,
               recess=rr(cx - wb / 2 + 2.2, 2.0, cx + wb / 2 - 2.2, 76.0, 2.2, 8))
    return {'objs': [a, b]}


def dss_agb():
    """Блокиратор DSS A50190 (dssAgb): пластиковый корпус вдоль планки — тонкий хвост и толстая колодка под винт."""
    body = prism('dss', rr(0, 2, 36, 14, 1.6), 0, 4.6)
    union(body, prism('head', rr(34, 1, 60, 15, 2.2), 0, 7.2))
    boolean(body, lathe('h', [(0, -1), (1.4, -1), (1.4, 9), (0, 9)], (52, 5.4), 'y', 24))
    boolean(body, prism_xz('gap', rr(34.1, 0.3, 35.0, 4.5, 0), 0.6, 1.6))
    return {'objs': [finish(body, mat('dark'), bevel=0.35)]}


def screw_agb():
    """Винт блокиратора G01809 (screwAgb): потайная головка с крестом, резьба, острый конец."""
    body = lathe('screw', [(0, -3.0), (0.3, -3.0), (1.8, 0.0), (1.8, 22.0), (4.0, 25.0), (0, 25.0)], (0, 0), 'z', 40)
    for w, h in ((5.4, 0.8), (0.8, 5.4)):
        boolean(body, prism('x', rr(-w / 2, -h / 2, w / 2, h / 2, 0), 23.4, 26))
    finish(body, mat('steel'), bevel=0.1, seg=2)
    # резьба — винтовой гребень
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in ((1.65, 0, 0.6), (2.25, 0, 1.0), (2.25, 0, 1.2), (1.65, 0, 1.6))]
    bm.faces.new(vs)
    th = mesh_obj('thread', bm)
    sm = th.modifiers.new('screw', 'SCREW')
    sm.axis = 'Z'
    sm.angle = 2 * P
    sm.steps = sm.render_steps = 40
    sm.screw_offset = 2.6
    sm.iterations = 7
    sm.use_normal_calculate = True
    apply_mod(th, sm)
    return {'objs': [body, finish(th, mat('steel'), bevel=0)]}


def dss_keeper_agb():
    """Ответная планка DSS A52300.BF.03 (dssKeeperAgb): крыло на раме и поперёк — колодка с окном и двумя саморезами."""
    body = prism_xz('dssk', rr(0, 0, 46, 15, 4), 2.6, 5)
    union(body, prism_xz('blk', rr(15, -9, 31, 10, 2), 0, 2.7))
    for x in (13.4, 32.6):
        union(body, lathe('boss', [(0, 0.6), (1.8, 0.6), (1.8, 2.7), (0, 2.7)], (x, -6), 'y', 24))
    for z in (-5, 6):
        boolean(body, lathe('h', [(0, -1), (1.2, -1), (1.2, 7), (0, 7)], (23, z), 'y', 24))
        boolean(body, lathe('cs', [(0, -0.5), (3.3, -0.5), (1.2, 1.6), (0, 1.6)], (23, z), 'y', 32))
    boolean(body, prism_xz('win', rr(20.6, -1.6, 25.4, 2.6, 0.4), -1, 1.6))
    return {'objs': [finish(body, mat('zinc'), bevel=0.3)]}


def joint_plate_agb():
    """Соединительная планка A50194 (jointPlateAgb): накладка на стык лицевых планок, конец загнут вниз."""
    body = prism('jp', band(0, 34, 0.8, 15.2, 'square', 'square'), 2.6, 3.8)
    union(body, prism_xz('tab', [(31, 3.0), (34, 3.0), (34, -4), (31, -4)], 2, 14))
    for x in (8, 22):
        boolean(body, cone('h', x, 8, 1.5, 5, 0.9, 0.9))
        boolean(body, cone('cs', x, 8, 2.5, 4.3, 0.9, 2.7))
    return {'objs': [finish(body, mat('steel'), bevel=0.2)]}


def micro_agb():
    """Микровентиляция A51400.BF.24 (microAgb): литая колодка на раме, горка под цапфу, отверстие под саморез."""
    body = prism('mv', rr(0, 0, 36, 15, 1.6), 0, 2.4)
    union(body, prism_xz('ramp', [(10, 2.3), (32, 2.3), (32, 6.8), (24, 8.4), (13, 6.2)], 8, 15))
    boolean(body, cone('h', 6, 6, -1, 3.5, 1.0, 1.0))
    boolean(body, cone('cs', 6, 6, 1.2, 2.9, 1.0, 2.7))
    return {'objs': [finish(body, mat('zinc'), bevel=0.3)]}


# --- узлы длинных деталей AGB (планки разной длины рисует parts.js; узлы — картинками на свои места) ---

def plate_holdout(x0, x1):
    """Лицевая планка 16 × 2 мм (plate в parts.js) — заслон: её рисует схема."""
    return holdout(prism('plate', rr(x0, 0, x1, 16, 0), 0, 2))


def _cam(h):
    """Грибовидная цапфа (cam, kind mushroom): ножка Ø6,8 от лица планки, плоская широкая шляпка, шестигранник."""
    s = h - 2.6
    body = lathe('cam', [(0, 0), (3.4, 0), (3.4, s), (6.2, s), (6.2, s + 2.0), (5.4, h), (0, h)], (0, 8), 'z', 56)
    boolean(body, prism('hex', circle(0, 8, 1.35, 6), h - 1.3, h + 1))
    return finish(body, mat('steel'), bevel=0.25)


def cam_agb():
    return {'objs': [_cam(10)], 'glb': True}


def cam_agb9():
    return {'objs': [_cam(9)]}


def cam_agb_rivet():
    """Широкая головка заклёпки цапфы на тяге — под планкой (видна у её нижней кромки)."""
    body = lathe('rivet', [(0, -2.4), (5.4, -2.4), (5.4, -0.05), (0, -0.05)], (0, 8), 'z', 48)
    return {'objs': [finish(body, mat('steel'), bevel=0.3)], 'holdout': [plate_holdout(-14, 14)]}


def gearbox_agb():
    """Редуктор привода AGB (gearboxAgb, x от оси ручки): корпус под планкой, гнездо с кольцом и квадратом, бобышки под винты."""
    zinc, steel = mat('zinc'), mat('steel')
    body = prism_xz('gb', rr(-38, -4.6, 56, 0, 0.8), 2, 14)
    for x in (30, 42):
        boolean(body, prism_xz('slit', rr(x - 0.3, -4.4, x + 0.3, -0.2, 0), 1.5, 2.4))
    for s in (-1, 1):
        bx = 21.5 * s
        union(body, prism_xz('post', rr(bx - 2.2, -11.4, bx + 2.2, -4.0, 0.4), 3, 13),
              lathe('boss', [(0, 1.6), (4.6, 1.6), (4.6, 3.2), (0, 3.2)], (bx, -11.4), 'y', 40))
        boolean(body, lathe('h', [(0, 1.0), (2.4, 1.0), (2.4, 9), (0, 9)], (bx, -11.4), 'y', 32))
    union(body, lathe('hub', [(0, 1.8), (12, 1.8), (12, 3.1), (0, 3.1)], (0, -14), 'y', 64))
    boolean(body, prism_xz('sq', rr(-3.5, -17.5, 3.5, -10.5, 0.4), 0, 6))
    finish(body, zinc, bevel=0.25)
    ring = lathe('ring', [(0, 0.6), (7.6, 0.6), (7.6, 1.85), (0, 1.85)], (0, -14), 'y', 64)
    boolean(ring, lathe('rec', [(0, 0.3), (6.2, 0.3), (6.2, 1.2), (0, 1.2)], (0, -14), 'y', 64))
    boolean(ring, prism_xz('sq', rr(-3.5, -17.5, 3.5, -10.5, 0.4), 0, 6))
    finish(ring, steel, bevel=0.15)
    tab = finish(prism_xz('tab', rr(-1.4, -27.4, 1.4, -22.8, 0.4), 1.2, 2.0), steel, bevel=0.15)
    rivets = [finish(lathe('rv', [(0, 1.25), (1.2, 1.32), (1.8, 1.55), (2.0, 1.85), (2.0, 2.2), (0, 2.2)], (14.5 * s, -5.6), 'y', 32), steel, bevel=0)
              for s in (-1, 1)]
    back = finish(prism_xz('back', rr(-4.5, -18.5, 4.5, -9.5, 0), 3.3, 3.7), mat('black'), bevel=0)
    return {'objs': [body, ring, tab, back] + rivets, 'holdout': [plate_holdout(-60, 70)]}


def cyl_x(name, x0, x1, y, z, r, seg=32):
    """Цилиндр вдоль x (пальцы петель)."""
    bm = bmesh.new()
    a = [bm.verts.new((x0, y + r * math.cos(2 * P * i / seg), z + r * math.sin(2 * P * i / seg))) for i in range(seg)]
    b = [bm.verts.new((x1, y + r * math.cos(2 * P * i / seg), z + r * math.sin(2 * P * i / seg))) for i in range(seg)]
    for i in range(seg):
        j = (i + 1) % seg
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(a)))
    bm.faces.new(b)
    return mesh_obj(name, bm)


def _hole_y(body, x, z, r, cs, y_face=-2.4):
    """Отверстие сквозь пластину (лицо — y_face) с зенковкой радиуса cs."""
    boolean(body, lathe('h', [(0, y_face - 1), (r, y_face - 1), (r, 1.5), (0, 1.5)], (x, z), 'y', 28))
    if cs:
        boolean(body, lathe('cs', [(0, y_face - 0.2), (cs, y_face - 0.2), (r, y_face + cs - r), (0, y_face + cs - r)], (x, z), 'y', 32))


def hinge_sash_bottom_agb():
    """
    Нижняя петля створки A509220700 (лист AGB 6.4; hingeSashBottomAgb): плоская пластина, вверху справа — полукруглая выборка,
    по правой кромке ниже — две неглубокие выемки; слева два пальца Ø6 в створку — верхний на трети высоты сверху, нижний у низа,
    рядом с нижним — отверстие под саморез.
    """
    H, w, t = 62.0, 14.0, 2.6
    edge = ([(0, 0), (w, 0), (w, 10.5), (w - 1.3, 12.8), (w, 15.0), (w, 20.5)] + arc(w + 0.6, 23.6, 2.0, -P * 0.6, -P * 1.4, 8)[1:-1]
            + [(w, 26.8), (w, H - 3.4)] + arc(w - 2.9, H + 0.4, 2.9, 0, -P, 12)[1:-1] + [(w - 5.8, H), (0, H)])
    body = prism_xz('sn', edge, -t, 0)
    _hole_y(body, 5.6, 7.0, 1.6, 3.0, -t)
    plate = finish(body, mat('steel'), bevel=0.25)
    pins = [finish(cyl_x('pin', -L, 0.2, -t / 2, z, 2.6), mat('steel'), bevel=0.35, seg=3) for z, L in ((44.0, 17.0), (7.0, 13.0))]
    return {'objs': [plate] + pins}


def hinge_frame_bottom_agb():
    """
    Нижняя петля рамы A508120700 (лист AGB 6.3; hingeFrameBottomAgb): длинная узкая пластина, верх скруглён; сверху малое
    отверстие, под ним отверстие с зенковкой под саморез, ниже — длинный паз регулировки (вверху скруглён), он уходит в чёрную
    пластиковую колодку внизу с U-образным вырезом.
    """
    H, w, t, hb = 80.0, 13.0, 2.6, 16.0
    body = prism_xz('rn', rr(-w / 2, hb - 2, w / 2, H, [0, 0, 3.0, 3.0]), -t, 0)
    _hole_y(body, 0, H - 9.6, 1.1, 0, -t)
    _hole_y(body, 0, H - 21.5, 1.7, 3.2, -t)
    boolean(body, prism_xz('slot', [(x, z) for x, z in rr(-2.6, hb - 4, 2.6, H - 29.5, [0, 0, 2.6, 2.6])], -t - 1, 1))
    plate = finish(body, mat('steel'), bevel=0.25)
    blk = prism_xz('blk', rr(-w / 2, 0, w / 2, hb, [2.2, 2.2, 0, 0]), -t - 0.4, 0.2)
    boolean(blk, prism_xz('u', rr(-2.0, 3.2, 2.0, hb + 1, [2.0, 2.0, 0, 0]), -t - 2, 1))
    block = finish(blk, mat('black'), bevel=0.3)
    return {'objs': [plate, block]}


PARTS = {'keeper_agb': keeper_agb, 'keeper_cap_agb': keeper_cap_agb, 'support_agb': support_agb, 'pin_agb': pin_agb,
         'covers_agb_top': covers_agb_top, 'covers_agb_bottom': covers_agb_bottom, 'dss_agb': dss_agb, 'screw_agb': screw_agb,
         'dss_keeper_agb': dss_keeper_agb, 'joint_plate_agb': joint_plate_agb, 'micro_agb': micro_agb,
         'cam_agb': cam_agb, 'cam_agb9': cam_agb9, 'cam_agb_rivet': cam_agb_rivet, 'gearbox_agb': gearbox_agb,
         'hinge_sash_bottom_agb': hinge_sash_bottom_agb, 'hinge_frame_bottom_agb': hinge_frame_bottom_agb}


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


# Свет для деталей, снятых сбоку (ракурс схемы): без HDR-окружения — ровный серый «тент» и свои софтбоксы. Металл,
# повёрнутый к зрителю, отражает то, что перед деталью, — там тёмный экран и полоса света: грани серые, с переходом.
SIDE_RIG = {'env': 0.0, 'tent': ((0.8, 0.8, 0.8), 0.6), 'boxes': [
    ('key', LIGHT, (70, 240), 8.0), ('rim', (0.9, 0.7, 0.55), (36, 320), 6.0), ('side', (-1, -0.35, 0.05), (40, 260), 4.0),
    ('band', (0.3, -1, 0.12), (300, 50), 1.9), ('flag', (-0.2, -1, -0.32), (500, 150), 0.0)]}
# Свой свет детали: ответная планка снята сверху и освещена студией с HDR (подобрано на схеме), остальные — SIDE_RIG
PART_RIG = {'keeper_agb': None}


def studio(scene, center=(23, 12, 4), rig=None):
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
    bg.inputs['Strength'].default_value = 0.45 if rig is None else rig['env']
    tent = nt.nodes.new('ShaderNodeBackground')                    # светлый фотобокс вокруг
    tent.inputs['Color'].default_value = (0.82, 0.83, 0.85, 1) if rig is None else (*rig['tent'][0], 1)
    tent.inputs['Strength'].default_value = 0.46 if rig is None else rig['tent'][1]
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
    if rig is not None:
        for name, d, size, strength in rig['boxes']:
            softbox(scene, name, d, size, strength, center=center)
        return
    softbox(scene, 'key', LIGHT, (70, 240), 7.0, center=center)
    softbox(scene, 'rim', (0.9, 0.7, 0.55), (36, 320), 7.0, center=center)
    softbox(scene, 'front', (0.15, -1, 0.12), (320, 22), 2.5, center=center)
    softbox(scene, 'flag', (0.55, -0.85, -0.12), (160, 90), 0.0, center=center)     # чёрный экран: тёмная полоса — грани читаются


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


def turn(ob, yaw):
    """Поворот вокруг вертикали через начало координат (как поворот сцены в parts.js)."""
    ca, sa = math.cos(yaw), math.sin(yaw)
    p = ob.location
    ob.location.x, ob.location.y = p.x * ca - p.y * sa, p.x * sa + p.y * ca
    ob.rotation_euler.z += yaw


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    names = argv or list(PARTS)
    boxes = {}
    for name in names:
        clear_scene()
        scene = bpy.context.scene
        part = PARTS[name]()
        if 'body' in part:   # деталь целиком: тело (оно же модель для 3D) и клеймо
            part = {'objs': [part['body']], 'stamp': part.get('stamp'), 'glb': part['body']}
        objs, stamp, hold = part['objs'], part.get('stamp'), part.get('holdout', [])
        vis = objs + ([stamp] if stamp else [])
        lo = [min(v[i] for ob in vis for v in ob.bound_box) for i in range(3)]
        hi = [max(v[i] for ob in vis for v in ob.bound_box) for i in range(3)]
        studio(scene, center=[(a + b) / 2 for a, b in zip(lo, hi)], rig=PART_RIG.get(name, SIDE_RIG))
        tris = sum(len(p.vertices) - 2 for ob in objs for p in ob.data.polygons)
        if part.get('glb'):
            export_glb(part['glb'] if part['glb'] is not True else objs[0], os.path.join(ROOT, 'client', 'models', 'hw', name + '.glb'))
        # поворот схемы (YAW или свой у детали) — вокруг начала координат, как в parts.js; клеймо и заслоны — вместе с деталью
        yaw = PART_YAW.get(name, YAW)
        for ob in vis + hold:
            turn(ob, yaw)
        box = shoot(vis, os.path.join(ROOT, 'client', 'img', 'hw', name + '.webp'), PART_K.get(name))
        if stamp:
            stamp.scale.x = -1
            shoot(vis, os.path.join(ROOT, 'client', 'img', 'hw', name + '_m.webp'), PART_K.get(name))
        boxes[name] = {'box': box, 'yaw': yaw, 'tris': tris}
    print('BOX ' + json.dumps(boxes, ensure_ascii=False))

if __name__ == '__main__':
    main()
