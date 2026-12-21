# -*- coding: utf-8 -*-
"""
Сборка файла базы AL HAUSE (алюминий) для загрузки в «Профильные базы → Загрузить базу из файла».

    python -X utf8 database/bases/src/build_al_hause.py

Источник: каталог AL_HAUSE_Catalog_Draft_03 (версия 03, «для согласования») — артикулы, стенка, масса п.м.
(al_hause_catalog.json — карточки каталога по сериям) и размеры сечений с чертежей каталога (таблица SERIES ниже).

Чего в каталоге НЕТ и что здесь задано допущением (всё правится в программе после загрузки):
  * нахлёст створки на раму (LAP), зазор до дна фальца (5 мм) — узлов примыкания в каталоге нет;
  * длины нарезки закладных уголков, соединителей импоста, вставок фасада — в каталоге только кг/м хлыста;
  * уплотнители, крепёж, подкладки, фурнитура — в каталоге только профили; добавлены общими позициями «AH-…»;
  * цены: в каталоге нет. Профиль считается по массе: кг/м × цена за кг системы (PRICE_KG — ориентир, поправьте);
  * длина хлыста 6500 мм (со слов заказчика), отход 5 %.
"""
import json, os, datetime

HERE = os.path.dirname(os.path.abspath(__file__))
CAT = json.load(open(os.path.join(HERE, 'al_hause_catalog.json'), encoding='utf-8'))
BRAND = 'AL HAUSE'
SOURCE = 'Каталог AL HAUSE, черновик 03 (для согласования)'
# Чего в каталоге нет — поставлено типовыми значениями и ждёт подтверждения поставщиком
EST_NOTE = {
    'window': 'нахлёст створки, зазоры и вычеты под стекло, прибавка штапика, длина нарезки уголков и соединителей, уплотнители и метизы, пределы створок',
    'door': 'нахлёст створки, зазоры и вычеты под стекло, порог и штульп, длина нарезки уголков, уплотнители и метизы, пределы створок',
    'facade': 'вычет стекла от оси, опоры под стекло, длина вставок и закладных, шаг крепежа прижимной планки, уплотнители',
}
WHIP = 6500
PRICE_KG = {'cold': 5.8, 'warm': 5.8, 'facade': 5.8}   # $/кг — цена поставщика на 18.12.2026 (одна на все серии)
PRICE_KG_CUR = 'USD'
LAP = {'cold': 7, 'warm': 8}                               # нахлёст створки на раму сверх упора, мм — допущение
GAP = 5                                                    # зазор от кромки заполнения до дна фальца, мм — допущение


def card(series, sku):
    """Карточка каталога: (название, стенка мм, масса кг/м)."""
    for r in CAT[series]:
        if r['sku'] == sku:
            return r['name'], float(r['wall'].replace(',', '.')), float(r['mass'].replace(',', '.'))
    raise KeyError(f'{series}: {sku}')


def art(series, sku, role, dims=None, note=None, **kw):
    name, wall, mass = card(series, sku)
    a = {'role': role, 'category': None, 'sku': sku, 'name': f'{name} {sku}', 'unit': 'м', 'price': 0, 'currency': 'KZT', 'waste_pct': 5,
         'thickness_mm': wall, 'weight_kg_m': mass, 'dims': dims, 'whip_len': WHIP,
         'note': (note + ' · ' if note else '') + f'каталог AL HAUSE, серия {series}; стенка {wall} мм', 'active': 1, 'count_mode': 'item',
         'data_status': 'ok', 'data_source': SOURCE + f', серия {series}'}
    a.update(kw)
    if role == 'kit':  # нарезается из хлыста: расход в метрах, без отхода на раскрой
        a.update(category='Комплектующие и крепёж', waste_pct=0)
    if role == 'addon':
        a['category'] = 'Доборные элементы'
    return a


def own(sku, name, role, unit, price, note, **kw):
    """Позиция, которой в каталоге нет (уплотнитель и т. п.) — у системы своя, цена — ориентир."""
    a = {'role': role, 'category': None, 'sku': sku, 'name': name, 'unit': unit, 'price': price, 'currency': 'KZT', 'waste_pct': 5,
         'note': note, 'active': 1, 'count_mode': 'item',
         # условная позиция: в каталоге поставщика такого артикула нет
         'data_status': 'est', 'data_source': None}
    a.update(kw)
    return a


def bead_ranges(pockets):
    """Карман между упором и штапиком → толщина заполнения: карман − 8 мм (2 уплотнителя по ~4), допуск ±2 без пересечений."""
    noms = sorted((p - 8, sku) for sku, p in pockets)
    out = []
    for i, (n, sku) in enumerate(noms):
        lo, hi = round(n) - 2, round(n) + 2
        if i > 0:
            lo = max(lo, (round(noms[i - 1][0]) + round(n)) // 2 + 1)
        if i + 1 < len(noms):
            hi = min(hi, (round(n) + round(noms[i + 1][0])) // 2)
        out.append((sku, max(3, lo), hi))
    return out


def rule(name, per, qty, sku, role='kit', own_=True, sort=10, **kw):
    r = {'name': name, 'per': per, 'qty': qty, 'step_mm': None, 'offset_mm': 0, 'min_qty': 0, 'cond': 'any', 'round_up': 0, 'note': None, 'active': 1, 'sort': sort,
         'article': {'sku': sku, 'role': role, 'own': own_}}
    r.update(kw)
    return r


# ---------- Общие позиции бренда (в каталоге их нет; цены — ориентир) ----------
GENERAL = [
    own('AH-GLUE', 'Клей-герметик 2К для угловых соединений алюминия, г', 'kit', 'г', 15, 'В каталоге нет. Расход ~10 г на угол — допущение'),
    own('AH-SCR-48x25', 'Саморез 4,8×25 нерж. (импост, порог, соединители)', 'kit', 'шт', 15, 'В каталоге нет', waste_pct=3),
    own('AH-PODKL', 'Подкладка под стеклопакет 100 мм', 'kit', 'шт', 35, 'В каталоге нет. 6 шт на заполнение: 2 опорные + 4 дистанционные', waste_pct=3),
    own('AH-DREN', 'Заглушка водоотводного отверстия', 'kit', 'шт', 20, 'В каталоге нет', waste_pct=3),
    own('AH-PRESS-SCR', 'Винт прижимной планки фасада 5,5×45 с шайбой EPDM', 'kit', 'шт', 45, 'В каталоге нет. Шаг 250 мм — допущение', waste_pct=3),
    own('AH-ANCHOR', 'Анкер крепления стойки фасада к перекрытию M10×100', 'kit', 'шт', 250, 'В каталоге нет. 2 шт на торец стойки — допущение', waste_pct=0),
    own('AH-SHT-LOCK', 'Шпингалет штульповой (алюминий)', 'addon', 'шт', 2500, 'В каталоге нет', waste_pct=0, conn_kind='shtulp_lock', category='Доборные элементы'),
    own('AH-SL-ROLLER', 'Ролик раздвижной створки (каретка)', 'addon', 'шт', 6000, 'В каталоге нет', waste_pct=0, conn_kind='slide_roller', category='Доборные элементы'),
    own('AH-SL-HANDLE', 'Ручка раздвижной двери', 'addon', 'шт', 9000, 'В каталоге нет', waste_pct=0, conn_kind='slide_handle', category='Доборные элементы'),
    own('AH-SIL', 'Герметик силиконовый нейтральный (стыки импоста, ригеля, примыкания), мл', 'kit', 'мл', 9, 'В каталоге нет. Расход на стык — допущение: 5 мл на Т-стык импоста, 10 мл на стык ригеля со стойкой', waste_pct=5),
    own('AH-FAC-BRACKET', 'Кронштейн крепления стойки фасада к перекрытию (стальной оцинкованный, с овальными отверстиями)', 'kit', 'шт', 3500, 'В каталоге нет (у стоек 100 и 120 есть закладной элемент -YM). 1 шт на торец стойки — допущение', waste_pct=0),
    own('AH-BOLT-M10', 'Болт М10×90 с гайкой и шайбами (стойка к кронштейну)', 'kit', 'компл', 180, 'В каталоге нет. 2 шт на торец стойки — допущение', waste_pct=0),
    own('AH-FAC-PAD', 'Уплотнительная прокладка стыка ригель — стойка (EPDM)', 'kit', 'шт', 60, 'В каталоге нет. 1 шт на стык — допущение', waste_pct=3),
    own('AH-BUTYL', 'Бутиловая лента на стыки прижимной планки и перекрёстки', 'kit', 'м', 250, 'В каталоге нет. 0,1 м на стык ригеля со стойкой — допущение'),
    own('AH-FAC-TERMO', 'Термовставка (изолятор) под прижимную планку', 'kit', 'м', 450, 'В каталоге нет. По длине прижимной планки — допущение; уточните, входит ли в систему'),
    own('AH-FAC-CAPEND', 'Заглушка торца стойки / крышки фасада', 'kit', 'шт', 150, 'В каталоге нет. 1 шт на торец стойки — допущение', waste_pct=3),
    own('AH-SL-BRUSH', 'Щёточный уплотнитель раздвижной створки', 'addon', 'м', 120, 'В каталоге нет', conn_kind='slide_brush', category='Доборные элементы'),
]
for g in GENERAL:
    g.setdefault('category', 'Комплектующие и крепёж')


def base_system(code, name, kind, grp, depth, frame_h, sash_h, mullion_h, fin, glass, sort, **kw):
    warm = grp == 'warm'
    s = {
        'code': code, 'name': name, 'kind': kind, 'material': 'alu', 'thermal': None if kind == 'facade' else ('warm' if warm else 'cold'), 'price_kg': PRICE_KG[grp], 'price_kg_cur': PRICE_KG_CUR,
        'data_status': 'est', 'data_source': SOURCE, 'data_note': EST_NOTE[kind],
        'openings': {'window': 'turn,tilt_turn,tilt,shtulp', 'door': 'door_in,door_out,shtulp', 'facade': ''}[kind],
        'depth_mm': depth, 'chambers': 3 if warm else 1, 'glass_min': glass[0], 'glass_max': glass[1],
        'frame_h': frame_h, 'sash_h': sash_h, 'mullion_h': mullion_h,
        # створка — по наружной кромке: световой проём (по упорам) + 2 × (упор + нахлёст)
        'sash_overlap': fin + LAP.get(grp, 0), 'shtulp_gap': 4,
        'glass_bite': fin, 'glass_gap': GAP, 'bead_add': fin, 'bead_butt': fin,
        'hw_axis': None, 'door_backset': None, 'falz_deduct': None, 'bead_table': 0, 'seal_pulled': 0, 'seal_pulled_pct': 0,
        # импост — до тела рамы (за упор): длиннее просвета между упорами на упор с каждого торца
        'mullion_add': fin, 'mullion_joint': 'mech', 'threshold_h': 20, 'threshold_add': 0,
        # на порог дверная створка заходит только нахлёстом (упора у порога нет)
        'threshold_overlap': LAP.get(grp) if kind == 'door' else None,
        'weld_allow': 0, 'reinf_inset': 0, 'reinf_inset_mullion': 0, 'reinf_inset_sash': None, 'reinf_inset_sq': None,
        'screw_step_frame': None, 'screw_step_sash': None, 'screw_step_mullion': None,
        'max_sash_w': 1100 if kind == 'door' else 1300, 'max_sash_h': 2400 if kind == 'door' else 2200, 'max_sash_kg': 120 if kind == 'door' else 100,
        'r_value': {'cold': 0.18, 'warm': 0.45, 'facade': 0.45}[grp], 'active': 1, 'sort': sort,
    }
    s.update(kw)
    return s


def seals(grp):
    note = 'В каталоге нет — подберите уплотнитель под систему; цена — ориентир'
    return [own('AH-EPDM-P', 'Уплотнитель притвора EPDM (рама + створка)', 'seal_contour', 'м', 160 if grp == 'warm' else 120, note),
            own('AH-EPDM-S', 'Уплотнитель остекления EPDM (наружный + внутренний)', 'seal_glass', 'м', 110, note)]


def common_rules(cleat_frame, cleat_sash, mullion_conn, per_corner=1, cross=True):
    """cleat_* — (sku, длина нарезки мм); mullion_conn — [(sku, длина мм)]; per_corner — уголков на угол (с терморазрывом — 2 камеры)."""
    r = []
    if cleat_frame:
        r.append(rule(f'Угол рамы: закладной уголок {cleat_frame[0]} × {per_corner}', 'joint_corner_frame', round(per_corner * cleat_frame[1] / 1000, 4), cleat_frame[0],
                      note=f'Нарезка {cleat_frame[1]} мм (ширина камеры) × {per_corner} на угол; расход в метрах хлыста', sort=10))
    if cleat_sash:
        r.append(rule(f'Угол створки: закладной уголок {cleat_sash[0]} × {per_corner}', 'joint_corner_sash', round(per_corner * cleat_sash[1] / 1000, 4), cleat_sash[0],
                      note=f'Нарезка {cleat_sash[1]} мм × {per_corner} на угол', sort=11))
    r.append(rule('Угол рамы: клей-герметик', 'joint_corner_frame', 10, 'AH-GLUE', own_=False, sort=12))
    r.append(rule('Угол створки: клей-герметик', 'joint_corner_sash', 10, 'AH-GLUE', own_=False, sort=13))
    for sku, ln in mullion_conn:
        r.append(rule(f'Т-стык импоста: соединитель {sku}', 'joint_t_mech', round(ln / 1000, 4), sku, note=f'Нарезка {ln} мм — допущение (в каталоге длины нет)', sort=20))
        if cross:
            r.append(rule(f'Крестовой стык: соединитель {sku} × 2', 'joint_cross', round(2 * ln / 1000, 4), sku, sort=22))
    r.append(rule('Т-стык импоста: саморезы', 'joint_t_mech', 4, 'AH-SCR-48x25', own_=False, round_up=1, sort=21))
    r.append(rule('Т-стык импоста: герметик 5 мл', 'joint_t_mech', 5, 'AH-SIL', own_=False, note='Расход — допущение', sort=21))
    r.append(rule('Крестовой стык: саморезы', 'joint_cross', 8, 'AH-SCR-48x25', own_=False, round_up=1, sort=23))
    r.append(rule('Порог: саморезы к стойкам рамы', 'joint_threshold', 2, 'AH-SCR-48x25', own_=False, round_up=1, sort=24))
    r.append(rule('Подкладки под заполнение: 6 шт', 'glass', 6, 'AH-PODKL', own_=False, round_up=1, sort=30))
    r.append(rule('Заглушки водоотвода: 2 на заполнение', 'glass', 2, 'AH-DREN', own_=False, round_up=1, sort=31))
    return r


SYSTEMS = []


def add_system(system, articles, rules):
    SYSTEMS.append({'system': system, 'articles': articles, 'sash_limits': [], 'kit_rules': rules, 'glazing_rules': [], 'bead_fit': [], 'hardware': [], 'off': []})


def beads(series_of, pockets, sash=None, bead_note='карман {p} мм между упором и штапиком'):
    """pockets: [(sku, карман мм, серия)], sash=True — штапик в створку (conn_kind = sash)."""
    out = []
    rng = {sku: (lo, hi) for sku, lo, hi in bead_ranges([(sku, p) for sku, p, _ in pockets])}
    for sku, p, ser in pockets:
        lo, hi = rng[sku]
        a = art(ser or series_of, sku, 'bead', None, bead_note.format(p=p) + f'; заполнение {lo}–{hi} мм' + (' · штапик в створку' if sash else ''),
                glass_from=lo, glass_to=hi, waste_pct=7)
        a['name'] = f"Штапик {sku} (под {lo}–{hi} мм)" + (' — в створку' if sash else '')
        if sash:
            a['conn_kind'] = 'sash'
        out.append(a)
    return out


def glass_span(*lists):
    r = [a for l in lists for a in l]
    return min(a['glass_from'] for a in r), max(a['glass_to'] for a in r)


def shtulp(series, sku, face, depth):
    return art(series, sku, 'addon', f'{face}x{depth}', 'штульп: на пассивную створку по высоте', conn_kind='shtulp')


# ================= Холодные серии (без терморазрыва) =================

# ZJYF-45X — в каталоге только 6 профилей: уголков, соединителя импоста, порога и штульпа нет
S = 'ZJYF-45X'
b = beads(S, [('ZJYF-4505', 30.6, S), ('ZJYF-4506', 13.6, S)])
add_system(base_system('AH-ZJYF45X', 'AL HAUSE ZJYF-45X', 'window', 'cold', 45, 61, 80, 82, 22, glass_span(b), 300), [
    art(S, 'ZJYF-45X01', 'frame', '61.3x45', 'лицо 39,3 / с упором 61,3; упор 22; камера 26,3'),
    art(S, 'ZJYF-45X03', 'sash', '80x54', 'створка внутрь; видимая ширина ≈80 (по чертежу, расчётно)'),
    art(S, 'ZJYF-45X04', 'sash_out', '98x54', 'створка наружу; полная ширина 97,5'),
    art(S, 'ZJYF-45X02', 'mullion', '82x44.8', 'тело 38 / с двумя упорами 82'),
    *b, *seals('cold'),
], common_rules(None, None, [], cross=False))

# ZJYF-45 — окно и дверь
S = 'ZJYF-45'
b = lambda: beads(S, [('ZJYF-4507', 31.9, S), ('ZJYF-4506', 13.9, S)])
cleats45 = [art(S, 'KDJM285', 'kit', '80x80', 'уголок рамы: нарезка 28,5 мм в камеру 28,8'),
            art(S, 'KDJM143', 'kit', '75x75', 'уголок створки внутрь: нарезка 14,3 мм в камеру 14,6'),
            art(S, 'KDJM387', 'kit', '80x80', 'уголок створки наружу: нарезка 38,7 мм в камеру 39,2 (правило — вручную, если створки наружу)'),
            art(S, 'ZJYF-4502LJ', 'kit', '26x37.8', 'соединитель импоста: вставляется в торец импоста')]
extra45 = [art(S, 'TY165', 'addon', '40x55', 'усилительный (соединительный) профиль между рамами', conn_kind='pipe', addon_size=40),
           art(S, 'TY165A', 'addon', None, 'крышка усилительного профиля TY165 — считается вместе с TY165, той же длины', conn_kind='conn_cap')]
for kind, code, nm, sort in (('window', 'AH-ZJYF45', 'AL HAUSE ZJYF-45', 310), ('door', 'AH-ZJYF45-D', 'AL HAUSE ZJYF-45 дверь', 311)):
    bb = b()
    add_system(base_system(code, nm, kind, 'cold', 45, 57, 59, 73, 15, glass_span(bb), sort), [
        art(S, 'ZJYF-4501', 'frame', '56.9x45', 'лицо 41,9 / с упором 56,9; упор 15; камера 28,8'),
        art(S, 'ZJYF-4503', 'sash', '59x54', 'створка внутрь; камера 14,6'),
        art(S, 'ZJYF-4504', 'sash_out', '84x45', 'створка наружу; полная ширина 84'),
        art(S, 'ZJYF-4502', 'mullion', '72.6x44.8', 'тело 42,6 / с двумя упорами 72,6'),
        shtulp(S, 'ZJYF-4505', 50, 45),
        art(S, 'ZJYF-4509', 'threshold', '43x19.8', 'порог 43 × 19,8'),
        *bb, *seals('cold'), *cleats45, *extra45,
    ], common_rules(('KDJM285', 28.5), ('KDJM143', 14.3), [('ZJYF-4502LJ', 26)]))

# ASP-45 — окно и дверь
S = 'ASP-45'
b = lambda: beads(S, [('ASP-4504', 26.7, S), ('ASP-4505', 11.6, S)])
aspx = lambda: [art(S, 'ASP-4503JM', 'kit', '36.5x36.5', 'уголок: нарезка 33,7 мм в камеру 34,3'),
                art(S, 'ASP-4513JM', 'kit', '36x36', 'уголок дверной створки / расширенного импоста: нарезка 66,4 мм в камеру 67'),
                art(S, 'ASP-4511', 'addon', None, 'угловая рама 90° (эркер)', conn_kind='corner'),
                art(S, 'ASP-4521', 'addon', None, 'угловая рама 135° (эркер)'),
                art(S, 'ASP-4506', 'addon', None, 'С-образный пазовый профиль'),
                art(S, 'ASP-4507', 'addon', None, 'тяга привода'),
                art(S, 'ASP-4523', 'addon', None, 'назначение в каталоге не указано')]
bb = b()
add_system(base_system('AH-ASP45', 'AL HAUSE ASP-45', 'window', 'cold', 46, 60, 77, 77, 17, glass_span(bb), 320), [
    art(S, 'ASP-4501', 'frame', '59.5x45.5', 'лицо 42,5 / с упором 59,5; упор 17; камера 34,3'),
    art(S, 'ASP-4531', 'frame', '59x45.5', 'облегчённая рама, стенка 0,8'),
    art(S, 'ASP-4503', 'sash', '76.5x45.5', 'оконная створка, полная ширина 76,5'),
    art(S, 'ASP-4533', 'sash', '76x45.5', 'облегчённая створка, стенка 0,8'),
    art(S, 'ASP-4502', 'mullion', '76.5x45.5', 'тело 42,5 / с двумя упорами 76,5'),
    art(S, 'ASP-4502JQ', 'mullion', None, 'усиленный импост'),
    art(S, 'ASP-4532', 'mullion', None, 'облегчённый импост, стенка 0,8'),
    *bb, *seals('cold'), *aspx(),
], common_rules(('ASP-4503JM', 33.7), ('ASP-4503JM', 33.7), []))
bb = b()
add_system(base_system('AH-ASP45-D', 'AL HAUSE ASP-45 дверь', 'door', 'cold', 46, 60, 110, 110, 17, glass_span(bb), 321, threshold_h=13), [
    art(S, 'ASP-4501', 'frame', '59.5x45.5', 'лицо 42,5 / с упором 59,5; упор 17; камера 34,3'),
    art(S, 'ASP-4513', 'sash', '110x45.5', 'дверная створка, полная ширина 110; камера 67'),
    art(S, 'ASP-4512', 'mullion', '110x45.5', 'расширенный импост 110'),
    art(S, 'ASP-4508', 'threshold', '40.7x13', 'порог 40,7 × 13'),
    *bb, *seals('cold'), *aspx(),
], common_rules(('ASP-4503JM', 33.7), ('ASP-4513JM', 66.4), []))

# ================= Серии с терморазрывом XJ =================
# Общая геометрия: рама 44 (комната) / 63,5 (улица, с упором 19,5); створка 85,1; дверная створка 95,1; импост 44 / 83.
# Камеры 32,5 (окно) и 42,5 (дверь, широкая рама): уголок KDJM322 (32,2) и MCJM045 (42,2) — по 2 на угол (две алюминиевые оболочки).
P65 = [('XJ-65K07', 28, 'XJ-65K'), ('XJ-65K27', 32, 'XJ-65K'), ('XJ-65K37', 40, 'XJ-65K'), ('XJ-65K17', 45, 'XJ-65K')]
P75 = [('XJ-75K07', 32, 'XJ-75K'), ('XJ-65K07', 38, 'XJ-75K'), ('XJ-65K27', 42, 'XJ-75K'), ('XJ-65K37', 50, 'XJ-75K'), ('XJ-65K17', 55, 'XJ-75K')]
P85F = [('XJ-85K07', 32, 'XJ-85K'), ('XJ-85K27', 42, 'XJ-85K')]
P85S = [('XJ-75K07', 32, 'XJ-85K'), ('XJ-65K27', 42, 'XJ-85K')]


def xj_parts(src):
    """Уголки и соединители импоста (общие для XJ), src — серия, где они есть в каталоге."""
    return [art(src, 'KDJM322', 'kit', '68x68', 'уголок рамы и оконной створки: нарезка 32,2 мм в камеру 32,5 — по 2 на угол'),
            art(src, 'MCJM045', 'kit', '81x65', 'уголок дверной створки и широкой рамы: нарезка 42,2 мм в камеру 42,5 — по 2 на угол'),
            art(src, 'XJ-65K02-LJ1', 'kit', None, 'соединитель импоста (пара с LJ2), крепится в паз рамы'),
            art(src, 'XJ-65K02-LJ2', 'kit', None, 'соединитель импоста (пара с LJ1)')]


LJ = [('XJ-65K02-LJ1', 30), ('XJ-65K02-LJ2', 30)]
XJ_FRAME = '{f}x{d}'


def xj(code, name, kind, depth, sort, frame, sashes, mullions, bead_frame, bead_sash, extra, cleat_frame=('KDJM322', 32.2), frame_h=64, sash_dims=None):
    bf = beads(None, bead_frame)
    bs = beads(None, bead_sash, sash=True) if bead_sash else []
    door = kind == 'door'
    arts = [*frame, *sashes, *mullions, *bf, *bs, *seals('warm'), *extra]
    add_system(base_system(code, name, kind, 'warm', depth, frame_h, 95 if door else 85, 83, 20, glass_span(bf, bs), sort), arts,
               common_rules(cleat_frame, ('MCJM045', 42.2) if door else ('KDJM322', 32.2), LJ, per_corner=2))


# --- XJ-65K / 1,4 (стенка 1,4; штапики, уголки и соединители — из XJ-65K) ---
S = 'XJ-65K / 1,4'
xj('AH-XJ65K14', 'AL HAUSE XJ-65K/1,4', 'window', 65, 330,
   [art(S, 'XJ-65K01-1.4', 'frame', '63.5x65', 'комната 44 / улица 63,5 (упор 19,5); камеры 32,5 × 2; терморазрыв 24')],
   [art(S, 'XJ-65K03-1.4', 'sash', '85x73', 'створка внутрь; полная ширина ≈85'), art(S, 'XJ-65K04-1.4', 'sash_out', '85x73', 'створка наружу; полная ширина 84,7')],
   [art(S, 'XJ-65K02-1.4', 'mullion', '83x64.8', 'комната 44 / улица 83'), art(S, 'XJ-65K22-1.4', 'mullion', '83x64.8', 'импост с креплением винтами (без LJ)')],
   P65, None,
   [shtulp(S, 'XJ-65K08-1.4', 56, 68.8), art(S, 'XJ-65K05-1.4', 'addon', None, 'переходный профиль (рамка-адаптер), уголок KDJM141'),
    art(S, 'XJ-65K24-1.4', 'addon', '95x73', 'дверная створка наружного открывания 1,4 (дверной системы /1,4 в каталоге нет — для подбора вручную)'),
    art('XJ-65K', 'KDJM141', 'kit', '55x55', 'уголок переходного профиля: нарезка 14,1 мм'), *xj_parts('XJ-65K')])

# --- XJ-65K ---
S = 'XJ-65K'
x65_extra = lambda: [shtulp(S, 'XJ-65K08-1.4', 56, 68.8), art(S, 'XJ-65K05-1.4', 'addon', None, 'переходный профиль (рамка-адаптер), уголок KDJM141'),
                     art(S, 'KDJM141', 'kit', '55x55', 'уголок переходного профиля: нарезка 14,1 мм'), *xj_parts(S)]
x65_door = lambda ser=S: [art(ser, 'XJ-65K10', 'addon', None, 'нижний профиль дверной створки'), art(ser, 'XJ-65K20', 'addon', '68.8x30', 'нижний профиль безбарьерной двери')]
xj('AH-XJ65K', 'AL HAUSE XJ-65K', 'window', 65, 340,
   [art(S, 'XJ-65K01', 'frame', '63.5x65', 'комната 44 / улица 63,5 (упор 19,5); камеры 32,5 × 2; терморазрыв 24')],
   [art(S, 'XJ-65K03', 'sash', '85x73', 'створка внутрь: 65,6 / 55,1; полная ≈85,1'), art(S, 'XJ-65K04', 'sash_out', '85x73', 'створка наружу: 35,6 / 85,1')],
   [art(S, 'XJ-65K02', 'mullion', '83x64.8', 'комната 44 / улица 83; соединители LJ1 + LJ2'), art(S, 'XJ-65K22', 'mullion', '83x64.8', 'импост с винтовыми каналами')],
   P65, None, x65_extra())
xj('AH-XJ65K-D', 'AL HAUSE XJ-65K дверь', 'door', 65, 341,
   [art(S, 'XJ-65K01', 'frame', '63.5x65', 'комната 44 / улица 63,5 (упор 19,5)')],
   [art(S, 'XJ-65K23', 'sash', '95x73', 'дверная створка внутрь: 75,6 / 65,1; камеры 42,5'), art(S, 'XJ-65K24', 'sash_out', '95x73', 'дверная створка наружу: 45,6 / 95,1')],
   [art(S, 'XJ-65K02', 'mullion', '83x64.8', 'комната 44 / улица 83')],
   P65, None, [art(S, 'XJ-65K09', 'threshold', '64.8x20', 'порог 64,8 × 20, с терморазрывом'), art(S, 'TY137', 'addon', '85x24', 'дверная панель-рейка 85 × 24 (заполнение вместо стекла)'),
               *x65_door(), *x65_extra()])

# --- XJ-PQ75K (рама 75 мм, створки и комплектующие — XJ-65K: в раму штапики как у 75K, в створку — как у 65K) ---
S = 'XJ-PQ75K'
P65S = [(sku, p, 'XJ-65K') for sku, p, _ in P65]
P75F = [(sku, p, 'XJ-75K') for sku, p, _ in P75]
pq_extra = lambda: [shtulp(S, 'XJ-65K08-1.4', 56, 68.8), art(S, 'XJ-65K05-1.4', 'addon', None, 'переходный профиль'), art('XJ-65K', 'KDJM141', 'kit', '55x55', 'уголок переходного профиля'), *xj_parts('XJ-65K')]
xj('AH-XJPQ75K', 'AL HAUSE XJ-PQ75K', 'window', 75, 350,
   [art(S, 'XJ-PQ75K01', 'frame', '63.5x75', 'комната 44 / улица 63,5; камеры 32,5')],
   [art(S, 'XJ-65K03', 'sash', '85x73', 'створка внутрь (из XJ-65K)'), art(S, 'XJ-65K04', 'sash_out', '85x73', 'створка наружу (из XJ-65K)')],
   [art(S, 'XJ-PQ75K02', 'mullion', '83x75', 'импост; соединитель в каталоге не указан — взяты LJ1 + LJ2')],
   P75F, P65S, pq_extra())
xj('AH-XJPQ75K-D', 'AL HAUSE XJ-PQ75K дверь (широкая рама)', 'door', 75, 351,
   [art(S, 'XJ-PQ75K11', 'frame', '76.5x75', 'широкая рама: комната 57 / улица 76,5; камеры 42,5')],
   [art('XJ-65K', 'XJ-65K23', 'sash', '95x73', 'дверная створка внутрь (из XJ-65K)'), art('XJ-65K', 'XJ-65K24', 'sash_out', '95x73', 'дверная створка наружу (из XJ-65K)')],
   [art(S, 'XJ-PQ75K02', 'mullion', '83x75', 'импост')],
   P75F, P65S, [art(S, 'XJ-65K09', 'threshold', '64.8x20', 'порог 64,8 × 20'), *x65_door(S), *pq_extra()], cleat_frame=('MCJM045', 42.2), frame_h=77)

# --- XJ-75K / 1,4 ---
S = 'XJ-75K / 1,4'
x75_extra = lambda: [shtulp('XJ-75K', 'XJ-75K08-1.4', 56, 78.8), art('XJ-75K', 'XJ-75K05-1.4', 'addon', None, 'переходный профиль (рамка-адаптер), уголок KDJM141'),
                     art('XJ-75K', 'KDJM141', 'kit', '55x55', 'уголок переходного профиля: нарезка 14,1 мм'), *xj_parts('XJ-75K')]
xj('AH-XJ75K14', 'AL HAUSE XJ-75K/1,4', 'window', 75, 360,
   [art(S, 'XJ-75K01-1.4', 'frame', '63.5x75', 'комната 44 / улица 63,5; терморазрыв 34')],
   [art(S, 'XJ-75K03-1.4', 'sash', '85x83', 'створка внутрь')],
   [art(S, 'XJ-75K02-1.4', 'mullion', '83x74.8', 'импост'), art(S, 'XJ-75K22-1.4', 'mullion', '83x74.8', 'импост с креплением винтами')],
   P75, None, x75_extra())

# --- XJ-75K ---
S = 'XJ-75K'
xj('AH-XJ75K', 'AL HAUSE XJ-75K', 'window', 75, 370,
   [art(S, 'XJ-75K01', 'frame', '63.5x75', 'комната 44 / улица 63,5 (упор 19,5); камеры 32,5 × 2; терморазрыв 34')],
   [art(S, 'XJ-75K03', 'sash', '85x83', 'створка внутрь: 65,6 / 55,1; полная 85,1'), art(S, 'XJ-75K04', 'sash_out', '85x83', 'створка наружу: 35,6 / 85,1')],
   [art(S, 'XJ-75K02', 'mullion', '83x74.8', 'комната 44 / улица 83')],
   P75, None, x75_extra())
xj('AH-XJ75K-D', 'AL HAUSE XJ-75K дверь', 'door', 75, 371,
   [art(S, 'XJ-75K01', 'frame', '63.5x75', 'комната 44 / улица 63,5')],
   [art(S, 'XJ-75K23', 'sash', '95x83', 'дверная створка внутрь: 75,6 / 65,1; камеры 42,5'), art(S, 'XJ-75K24', 'sash_out', '95x83', 'дверная створка наружу: 45,6 / 95,1')],
   [art(S, 'XJ-75K02', 'mullion', '83x74.8', 'комната 44 / улица 83')],
   P75, None, [art(S, 'XJ-75K09', 'threshold', '74.8x20', 'порог, с терморазрывом'), art(S, 'TY137', 'addon', '85x24', 'дверная панель-рейка 85 × 24'),
               art(S, 'XJ-65K10', 'addon', None, 'нижний профиль дверной створки'),
     {"role":"addon","category":"Доборные элементы","sku":"XJ-75K05","name":"Переходный профиль XJ-75K05","unit":"м","price":0,"currency":"KZT","waste_pct":5,"thickness_mm":1.6,"weight_kg_m":1.214,"dims":"45.6x74.8","whip_len":6500,"note":"переходный профиль (рамка-адаптер), уголок KDJM141 · каталог AL HAUSE, серия XJ-75K; стенка 1.6 мм","active":1,"count_mode":"item","data_status":"ok","data_source":"Kunda XJ-75K · 119_kunda_connectors"}, *x75_extra()])

# --- XJ-85K (рама 85 мм; створки — XJ-75K: в раму штапики 85K, в створку — 75K07 / 65K27) ---
S = 'XJ-85K'
x85_extra = lambda: [shtulp(S, 'XJ-75K08-1.4', 56, 78.8), art(S, 'XJ-85K05', 'addon', None, 'переходный профиль заподлицо, уголок KDJM141'),
                     art(S, 'KDJM141', 'kit', '55x55', 'уголок переходного профиля'), *xj_parts(S)]
xj('AH-XJ85K', 'AL HAUSE XJ-85K', 'window', 85, 380,
   [art(S, 'XJ-85K01', 'frame', '63.5x85', 'комната 44 / улица 63,5; камеры 32,5; терморазрыв 34')],
   [art(S, 'XJ-75K03', 'sash', '85x83', 'створка внутрь (из XJ-75K)'), art(S, 'XJ-75K04', 'sash_out', '85x83', 'створка наружу (из XJ-75K)')],
   [art(S, 'XJ-85K02', 'mullion', '83x84.8', 'комната 44 / улица 83')],
   P85F, P85S, x85_extra())
wide85 = {'role': 'frame', 'category': None, 'sku': 'XJ-85K11', 'name': 'Рама широкая XJ-85K11', 'unit': 'м', 'price': 0, 'currency': 'KZT', 'waste_pct': 5,
          'thickness_mm': 1.6, 'weight_kg_m': 1.871, 'dims': '76.5x85', 'whip_len': WHIP, 'active': 1, 'count_mode': 'item',
          'data_status': 'est', 'data_source': SOURCE + ', стр. 65 — артикул уточнить',
          'note': 'В каталоге (стр. 65) карточка подписана XJ-85K01, оболочки XJ-85K11A + XJ-65K11B — артикул уточнить. Комната 57 / улица 76,5; камеры 42,5; стенка 1,6 мм'}
xj('AH-XJ85K-D', 'AL HAUSE XJ-85K дверь (широкая рама)', 'door', 85, 381,
   [wide85],
   [art(S, 'XJ-75K23', 'sash', '95x83', 'дверная створка внутрь (из XJ-75K)'), art(S, 'XJ-75K24', 'sash_out', '95x83', 'дверная створка наружу (из XJ-75K)')],
   [art(S, 'XJ-85K02', 'mullion', '83x84.8', 'комната 44 / улица 83')],
   P85F, P85S, [art(S, 'XJ-75K09', 'threshold', '74.8x20', 'порог'), art(S, 'TY137', 'addon', '85x24', 'дверная панель-рейка'),
                art(S, 'XJ-65K10', 'addon', None, 'нижний профиль дверной створки'), *x85_extra()], cleat_frame=('MCJM045', 42.2), frame_h=77)

# --- XJ-95K (штапиков в каталоге нет — позиция-заглушка без цены) ---
S = 'XJ-95K'
def bead95():
    return [own('XJ-95K-BEAD', 'Штапик XJ-95K (в каталоге нет — уточнить артикул)', 'bead', 'м', 0, 'В разделе XJ-95K каталога штапики не показаны', glass_from=24, glass_to=52, whip_len=WHIP)]
mosq95 = lambda: [art(S, 'SC203', 'addon', None, 'рама москитной сетки'), art(S, 'SC204', 'addon', None, 'створка москитной сетки'), art(S, 'NS002', 'addon', None, 'крышка створки москитной сетки'),
                  art(S, 'XJ-95K83', 'addon', None, 'профиль створки микропроветривания'), art(S, 'XJ-95K93', 'addon', '250x71.9', 'створка микропроветривания 250 мм'),
                  art(S, 'XJ-95K05', 'addon', None, 'переходный профиль'), shtulp(S, 'XJ-95K08-1.4', 56, 90.1),
                  art('XJ-85K', 'KDJM322', 'kit', '68x68', 'уголок рамы: нарезка 32,2 мм — по 2 на угол'), art('XJ-85K', 'MCJM045', 'kit', '81x65', 'уголок дверной створки: нарезка 42,2 мм'),
                  art('XJ-85K', 'XJ-65K02-LJ1', 'kit', None, 'соединитель импоста (в разделе 95K не указан — по аналогии)'), art('XJ-85K', 'XJ-65K02-LJ2', 'kit', None, 'соединитель импоста')]
bb = bead95()
add_system(base_system('AH-XJ95K', 'AL HAUSE XJ-95K', 'window', 'warm', 96, 64, 72, 83, 20, (24, 52), 390), [
    art(S, 'XJ-95K01', 'frame', '63.5x96.3', 'комната 44 / улица 63,5; терморазрыв 45,3'),
    art(S, 'XJ-95K33', 'sash', '72x72.7', 'стекольная створка внутрь: 47,5 / 42,1; видимая ширина ≈72 — расчётно, уточнить; уголок в каталоге не указан'),
    art(S, 'XJ-95K02', 'mullion', '83x96.1', 'комната 44 / улица 83'),
    *bb, *seals('warm'), *mosq95(),
], common_rules(('KDJM322', 32.2), None, LJ, per_corner=2))
bb = bead95()
add_system(base_system('AH-XJ95K-D', 'AL HAUSE XJ-95K дверь', 'door', 'warm', 96, 64, 95, 83, 20, (24, 52), 391), [
    art(S, 'XJ-95K01', 'frame', '63.5x96.3', 'комната 44 / улица 63,5; терморазрыв 45,3'),
    art(S, 'XJ-95K24', 'sash_out', '95x94.3', 'дверная створка наружу: 45,6 / 95,1 (створки внутрь в разделе нет)'),
    art(S, 'XJ-95K02', 'mullion', '83x96.1', 'комната 44 / улица 83'),
    art(S, 'XJ-95K09', 'threshold', '86.1x20', 'порог 20 мм'),
    *bb, *seals('warm'), *mosq95(),
], common_rules(('KDJM322', 32.2), ('MCJM045', 42.2), LJ, per_corner=2))

# --- KD-115X: комбинированное окно (стеклянная створка + москитная створка) ---
S = 'KD-115X'
bf = beads(S, [('KD-115X09', 32, S), ('KD-115X19', 42, S)], bead_note='штапик глухого заполнения; карман {p} мм')
bs = beads(S, [('KD-115X10', 32, S), ('KD-115X20', 42, S)], sash=True, bead_note='штапик створки; карман {p} мм')
add_system(base_system('AH-KD115X', 'AL HAUSE KD-115X', 'window', 'warm', 115, 64, 69, 76, 28, glass_span(bf, bs), 400, glass_bite=20, sash_overlap=36), [
    art(S, 'KD-115X01', 'frame', '64x115', 'тело 36 / с упором 64 (упор 28); терморазрыв 24'),
    art(S, 'KD-75X03', 'sash', '69x73.4', 'оконная створка: 48,4 / 38,9; видимая ширина ≈69 — расчётно, уточнить'),
    art(S, 'KD-115X02', 'mullion', '76x114.8', 'тело 20 / с упорами 76'),
    *bf, *bs, *seals('warm'),
    art(S, 'SC102', 'addon', None, 'створка москитной сетки'), art(S, 'SC046A', 'addon', None, 'штапик москитной сетки'), art(S, 'YC-82C06', 'addon', None, 'дополнительная рама москитной сетки'),
], common_rules(None, None, [], cross=False))

# --- KD-TL140: раздвижная / подъёмно-раздвижная дверь на двух полозьях ---
S = 'KD-TL140'
bb = beads(S, [('KD-TL14005', 43.3, S)], bead_note='штапик дверной створки; карман {p} мм')
add_system(base_system('AH-KDTL140', 'AL HAUSE KD-TL140 раздвижная', 'window', 'warm', 140, 40, 87, 40, 20, glass_span(bb), 410,
                       openings='slide', sash_overlap=20, mullion_add=0, bead_add=0, bead_butt=20, max_sash_w=2000, max_sash_h=2800, max_sash_kg=250), [
    art(S, 'KD-TL14003', 'frame', '40x140', 'боковая рама 140 × 40 — стойки; верх и низ рамы считаются направляющими 01 и 02'),
    art(S, 'KD-TL14004', 'sash', '87x55.1', 'дверная створка: лицо 87, толщина 55,1'),
    art(S, 'KD-TL14001', 'addon', '50x140', 'верхняя направляющая 140 × 50 (вместо рамы сверху)', conn_kind='slide_frame_top'),
    art(S, 'KD-TL14002', 'addon', '40x140', 'нижняя направляющая 140 × 40 (вместо рамы снизу)', conn_kind='slide_frame_bottom'),
    art(S, 'KD-TL14006', 'addon', None, 'нижний рельс — 2 шт по ширине проёма', conn_kind='slide_rail'),
    art(S, 'KD-TL14007', 'addon', None, 'зацеп дверной створки — на стык створок', conn_kind='slide_interlock'),
    art(S, 'KD-TL14008', 'addon', None, 'боковая крышка дверной створки — 2 шт на группу, на крайние торцы створок (количество — допущение)', conn_kind='slide_sash_cap'),
    art(S, 'KD-TL14009', 'addon', None, 'крышка боковой рамы — на обе боковые стойки по высоте', conn_kind='slide_frame_cap'), art(S, 'KD-TL14010', 'addon', None, 'завершающий профиль створки'),
    *bb, *seals('warm'),
], [rule('Подкладки под заполнение: 6 шт', 'glass', 6, 'AH-PODKL', own_=False, round_up=1, sort=30)])

# ================= Фасад MQ-MK50 (стойки и ригели, лицо 50 мм) =================
# Расчёт: стойка — на всю высоту; ригель — между стойками (просвет − 2 мм); на каждый брус — прижимная планка и крышка;
# заполнение = просвет + 2 × (19 − 5) = шаг осей − 22 мм; под заполнение — 2 опоры по толщине (24 → -24, 30 / 32 → -30).
S = 'MQ-MK50'
for depth, post, alt, cx, ym, sort in ((80, 'MQ-MK5080', 'MQ-MK5080-1.7', 'MQ-MK5080CX', None, 420), (100, 'MQ-MK50100', 'MQ-MK50100-1.7', 'MQ-MK50100CX', 'MQ-MK50100-YM', 421),
                                      (120, 'MQ-MK50120', None, 'MQ-MK50120CX', 'MQ-MK50120-YM', 422)):
    sup = []
    for sku, lo, hi in (('MQ-MK5050-24', 22, 27), ('MQ-MK5050-30', 28, 34)):
        a = art(S, sku, 'bead', None, f'опора стеклопакета {lo}–{hi} мм: 2 шт по 100 мм под каждое заполнение', glass_from=lo, glass_to=hi, waste_pct=0)
        a['name'] = f'Опора стеклопакета {sku} (под {lo}–{hi} мм)'
        sup.append(a)
    arts = [art(S, post, 'frame', f'50x{depth}', f'стойка 50 × {depth}, стенка 2,0')]
    if alt:
        arts.append(art(S, alt, 'frame', f'50x{depth}', f'стойка 50 × {depth}, стенка 1,7 — облегчённая; чтобы считать ею, поставьте её первой или отключите основную'))
    arts += [art(S, 'MQ-MK5050', 'mullion', '50x61.8', 'ригель 50 × 50 (с носиком 61,8)'),
             art(S, 'MQ-MK50-YB-1', 'fac_press', '46.6x9.5', 'прижимная планка 46,6 × 9,5'),
             art(S, 'MQ-MK50-KG', 'fac_cap', '50x17', 'декоративная крышка 50 × 17'),
             *sup,
             own('AH-EPDM-F', 'Уплотнитель фасада EPDM (внутренний + наружный)', 'seal_glass', 'м', 130, 'В каталоге нет — подберите под систему; цена — ориентир'),
             art(S, 'MQ-MK5050CJ', 'kit', '45.6x21.9', 'вставка ригеля: крепление торца ригеля к стойке'),
             art(S, cx, 'kit', None, f'вставка стойки {depth}: стык стоек по высоте / посадка на закладную')]
    rules = [rule('Стык ригеля со стойкой: вставка MQ-MK5050CJ', 'joint_fac', 0.05, 'MQ-MK5050CJ', note='Нарезка 50 мм — допущение (в каталоге длины нет)', sort=10),
             rule('Стык ригеля со стойкой: саморезы', 'joint_fac', 2, 'AH-SCR-48x25', own_=False, round_up=1, sort=11),
             rule(f'Стойка: вставка {cx}', 'fac_post', 0.25, cx, note='250 мм на стойку — допущение', sort=12),
             rule('Крепление стойки: анкеры', 'fac_post_end', 2, 'AH-ANCHOR', own_=False, round_up=1, sort=14),
             rule('Прижимная планка: винты с шагом 250 мм', 'bar_fac_press', 1, 'AH-PRESS-SCR', own_=False, round_up=1, step_mm=250, offset_mm=50, min_qty=2, sort=15),
             rule('Подкладки под заполнение: 2 шт', 'glass', 2, 'AH-PODKL', own_=False, round_up=1, sort=30),
             rule('Стык ригеля со стойкой: уплотнительная прокладка', 'joint_fac', 1, 'AH-FAC-PAD', own_=False, round_up=1, sort=16),
             rule('Стык ригеля со стойкой: герметик 10 мл', 'joint_fac', 10, 'AH-SIL', own_=False, note='Расход — допущение', sort=17),
             rule('Стык ригеля со стойкой: бутиловая лента 0,1 м', 'joint_fac', 0.1, 'AH-BUTYL', own_=False, note='Расход — допущение', sort=18),
             rule('Прижимная планка: термовставка по длине', 'bar_fac_press', 0.25, 'AH-FAC-TERMO', own_=False, step_mm=250, offset_mm=0, note='Считается кусками по 250 мм по длине планки — приближённо', sort=19),
             rule('Крепление стойки: кронштейн к перекрытию', 'fac_post_end', 1, 'AH-FAC-BRACKET', own_=False, round_up=1, sort=14),
             rule('Крепление стойки: болты М10 к кронштейну', 'fac_post_end', 2, 'AH-BOLT-M10', own_=False, round_up=1, sort=14),
             rule('Торец стойки: заглушка', 'fac_post_end', 1, 'AH-FAC-CAPEND', own_=False, round_up=1, sort=20)]
    if ym:
        arts.append(art(S, ym, 'kit', None, f'закладной элемент (кронштейн) стойки {depth}, стенка 6 мм'))
        rules.insert(3, rule(f'Крепление стойки: закладной элемент {ym}', 'fac_post_end', 0.1, ym, note='Нарезка 100 мм на торец стойки — допущение', sort=13))
    add_system(base_system(f'AH-MQMK50-{depth}', f'AL HAUSE MQ-MK50 фасад (стойка {depth})', 'facade', 'facade', depth, 50, 0, 50, 19, (22, 34), sort,
                           sash_overlap=0, shtulp_gap=None, glass_bite=19, glass_gap=5, bead_add=None, bead_butt=None, mullion_add=-1,
                           max_sash_w=0, max_sash_h=0, max_sash_kg=0, chambers=1), arts, rules)

# ---------- Проверки и запись ----------
used = {a['sku'] for s in SYSTEMS for a in s['articles']}
missing = sorted({r['sku'] for rs in CAT.values() for r in rs} - used)
for s in SYSTEMS:
    skus = {(a['sku'], a['role']) for a in s['articles']}
    gen = {(g['sku'], g['role']) for g in GENERAL}
    for r in s['kit_rules']:
        ref = (r['article']['sku'], r['article']['role'])
        assert ref in (skus if r['article']['own'] else gen), (s['system']['name'], ref)
    keys = [(a['role'], a['sku'], a.get('glass_from')) for a in s['articles']]
    assert len(keys) == len(set(keys)), (s['system']['name'], [k for k in keys if keys.count(k) > 1])

out = {'format': 'proplex-windows-base', 'version': 1, 'kind': 'profile', 'exported_at': datetime.date.today().isoformat() + 'T00:00:00+05:00', 'with_prices': True,
       'brand': {'name': BRAND, 'country': None, 'site': None,
                 'note': 'Алюминий: окна, двери, фасад. По каталогу AL_HAUSE_Catalog_Draft_03 (версия 03, для согласования). Профиль — по массе (цена за кг у системы); '
                         'нахлёсты, длины нарезки уголков и цены — допущения, поправьте по своим данным'},
       'systems': SYSTEMS, 'general': GENERAL}
dst = os.path.join(os.path.dirname(HERE), 'AL-HAUSE-aluminium.pwbase.json')
json.dump(out, open(dst, 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=1)
print('systems', len(SYSTEMS), 'articles', sum(len(s['articles']) for s in SYSTEMS), 'rules', sum(len(s['kit_rules']) for s in SYSTEMS), 'general', len(GENERAL))
print('catalog skus', len({r['sku'] for rs in CAT.values() for r in rs}), 'not placed:', missing)
