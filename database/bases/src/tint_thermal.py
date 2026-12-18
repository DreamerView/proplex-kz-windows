"""Выделяет термомост на сечениях алюминиевых профилей: алюминий (сплошная чёрная заливка) — серым, термовставки
(замкнутые узкие контуры между камерами) — чёрным. Размеры и цифры остаются как были.
Читает client/img/profile/alu/<артикул>.png, пишет client/img/profile/alu-t/<артикул>.png и index.json (только там, где
термомост найден). Только тёплые серии XJ: у остальных серий каталога сечения нарисованы иначе (контуром), и приём не годится.
После запуска результат просматривается глазами: рисунки, где профиль нарисован контуром (не заливкой), удаляются из папки и из index.json.
Запуск: python tint_thermal.py <папка alu> <папка alu-t>   (нужен Pillow)"""
import sys, os, json
from collections import deque
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
GREY, BLACK, WHITE = (150, 158, 168), (0, 0, 0), (255, 255, 255)


def components(mask, w, h, val):
    """Связные области пикселей mask == val (4-связность): список списков индексов."""
    seen = bytearray(w * h); out = []
    for s in range(w * h):
        if seen[s] or mask[s] != val: continue
        q = deque([s]); seen[s] = 1; comp = []
        while q:
            p = q.popleft(); comp.append(p); x = p % w
            for n in (p - w, p + w, p - 1 if x else -1, p + 1 if x < w - 1 else -1):
                if 0 <= n < w * h and not seen[n] and mask[n] == val: seen[n] = 1; q.append(n)
        out.append(comp)
    return out


def thickness(comp, mask, w, h, val):
    """Наибольшая «толщина» области: максимум по пикселям из min(длина ряда по горизонтали, по вертикали). Выборочно — каждый 3-й пиксель."""
    best = 0
    for p in comp[::3]:
        x, y = p % w, p // w
        a = b = 1
        i = x - 1
        while i >= 0 and mask[y * w + i] == val: a += 1; i -= 1
        i = x + 1
        while i < w and mask[y * w + i] == val: a += 1; i += 1
        if a <= best: continue
        i = y - 1
        while i >= 0 and mask[i * w + x] == val: b += 1; i -= 1
        i = y + 1
        while i < h and mask[i * w + x] == val: b += 1; i += 1
        best = max(best, min(a, b))
    return best


def thin_share(comp, mask, w, h):
    """Доля границы белой области, где чёрная линия за ней тоньше 6 пикселей."""
    thin = total = 0
    for p in comp:
        x, y = p % w, p // w
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if not (0 <= nx < w and 0 <= ny < h) or not mask[ny * w + nx]: continue
            run = 0
            while 0 <= nx < w and 0 <= ny < h and mask[ny * w + nx] and run < 8: run += 1; nx += dx; ny += dy
            total += 1; thin += run < 6
    return thin / total if total else 0


done = []
for fn in sorted(os.listdir(SRC)):
    if not fn.endswith('.png') or not fn.startswith('XJ-') or 'LJ' in fn: continue
    im = Image.open(os.path.join(SRC, fn)).convert('L'); w, h = im.size
    mask = bytes(1 if v < 128 else 0 for v in im.tobytes())   # 1 — чёрное
    # белые области, не связанные с краем рисунка, — замкнутые: камеры и термовставки
    cand = []
    for comp in components(mask, w, h, 0):
        xs = [p % w for p in comp]; ys = [p // w for p in comp]
        if min(xs) == 0 or min(ys) == 0 or max(xs) == w - 1 or max(ys) == h - 1: continue
        bw, bh = max(xs) - min(xs) + 1, max(ys) - min(ys) + 1
        side = max(bw, bh)
        if side < 70 or len(comp) < 350 or len(comp) / side > 24: continue   # дырки цифр, мелочь, широкие камеры
        cand.append((comp, len(comp), (min(xs), min(ys), bw, bh)))
    # термовставка обведена тонкой линией (полиамид — контуром), камера профиля — толстой стенкой алюминия:
    # берём узкие замкнутые области, у которых большая часть границы — тонкая линия
    strips = [c[0] for c in cand if thin_share(c[0], mask, w, h) >= 0.6]
    if not strips: continue
    px = [WHITE if not m else BLACK for m in mask]
    for comp in components(mask, w, h, 1):
        if len(comp) >= 1500 and thickness(comp, mask, w, h, 1) >= 5:
            for p in comp: px[p] = GREY                                 # тело профиля
    for comp in strips:
        for p in comp: px[p] = BLACK
    res = Image.new('RGB', (w, h)); res.putdata(px)
    res.quantize(8).save(os.path.join(OUT, fn), optimize=True)
    done.append(fn[:-4])
json.dump(done, open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False)
print('с термомостом:', len(done))
