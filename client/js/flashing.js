/**
 * Отлив или нащельник по размерам: полоса металла, согнутая по сторонам A, B, C…
 * Сторона — { l: размер, a: угол до следующей стороны, d: куда гнуть (1 / −1) }.
 * Развёртка — сумма сторон, без поправки на гиб. То же правило — в server/Calc/Flashing.php.
 */
export const MAX_SIDES = 8;
export const WHERE = [{ k: 'bottom', t: 'Снизу' }, { k: 'top', t: 'Сверху' }, { k: 'left', t: 'Слева' }, { k: 'right', t: 'Справа' }];
export const SHAPES = [
  { k: 'drip', t: 'Отлив', kind: 'drip', d: [-1, 1, 1], where: ['bottom'], hint: 'A — к раме, B — вылет, C — капельник' },
  { k: 'corner', t: 'Уголок', kind: 'casing', d: [-1, 1], where: ['left', 'top', 'right'], hint: 'Две полки' },
  { k: 'zed', t: 'Z-образный', kind: 'casing', d: [-1, 1, 1], where: ['left', 'top', 'right'], hint: 'Полки в разные стороны' },
  { k: 'channel', t: 'П-образный', kind: 'casing', d: [-1, -1, 1], where: ['left', 'top', 'right'], hint: 'Полки в одну сторону' },
  { k: 'strip', t: 'Полоса', kind: 'casing', d: [1], where: ['left', 'top', 'right'], hint: 'Без гибов' },
  { k: 'free', t: 'Своя форма', kind: 'casing', d: [1], where: ['left', 'top', 'right'], hint: 'До 8 сторон' },
];
export const letter = (i) => String.fromCharCode(65 + i);
export const mm = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
const real = (v) => v !== '' && v != null && Number.isFinite(+v);
export const sideOk = (s) => real(s?.l) && +s.l > 0 && +s.l <= 3000 && (!real(s.a) || (+s.a >= 0 && +s.a <= 180));
export const flat = (f) => Math.round((f?.sides || []).reduce((a, s) => a + (real(s.l) ? +s.l : 0), 0) * 10) / 10;
export const ready = (f) => !!f?.sides?.length && f.sides.length <= MAX_SIDES && f.sides.every(sideOk) && (+f.len > 0 || !!f.where?.length);

/** Новая деталь; sides — размеры, которые вводили для этой формы в прошлый раз. */
export function blank(shape, sides, add = 0) {
  const s = SHAPES.find((x) => x.k === shape) || SHAPES[0];
  return { shape: s.k, kind: s.kind, face: 1, where: [...s.where], add: s.kind === 'drip' ? add : 0, len: 0, qty: 1,
    sides: sides?.length ? sides.map((x) => ({ l: x.l, a: x.a ?? 90, d: x.d })) : s.d.map((d) => ({ l: '', a: 90, d })) };
}

/** Габарит изделия или блока с доборами — от него длина детали. */
export function boxOf(g, unit) {
  if (!unit) return { w: +(g?.outer?.w ?? g?.width ?? 0), h: +(g?.outer?.h ?? g?.height ?? 0) };
  const f = (g?.frames || []).find((x) => x.path === unit);
  if (!f) return null;
  const add = (side) => (g.addons || []).filter((a) => a.unit === unit && a.side === side).reduce((s, a) => s + (+a.size || 0), 0);
  return { w: +f.w + add('left') + add('right'), h: +f.h + add('top') + add('bottom') };
}
/** Отрезки: [{ where, len, qty }] — одинаковые длины вместе. */
export function pieces(f, box) {
  const qty = Math.max(1, Math.round(+f.qty || 1)), r = (v) => Math.round(v * 10) / 10;
  if (+f.len > 0) return [{ where: f.where || [], len: r(+f.len), qty }];
  const out = new Map();
  for (const { k } of WHERE) {
    if (!box || !f.where?.includes(k)) continue;
    const len = r((k === 'top' || k === 'bottom' ? box.w : box.h) + (+f.add || 0));
    if (len <= 0) continue;
    const p = out.get(len) || { where: [], len, qty: 0 };
    p.where.push(k); p.qty += qty; out.set(len, p);
  }
  return [...out.values()];
}
export const whereText = (list) => WHERE.filter((w) => list?.includes(w.k)).map((w) => w.t.toLowerCase()).join(', ');
export const shapeName = (f) => (f.kind === 'drip' ? 'Отлив' : 'Нащельник');

/** Точки ломаной. Короткие стороны на рисунке удлинены, чтобы их было видно: эскиз не в масштабе. */
export function points(f) {
  const l = f.sides.map((s) => (sideOk(s) ? +s.l : 0)), max = Math.max(...l) || 100;
  let h = f.shape === 'strip' || f.shape === 'free' ? 0 : 90, x = 0, y = 0;
  const pts = [[0, 0]];
  f.sides.forEach((s, i) => {
    const len = Math.max(l[i] || max * 0.45, max * 0.2), r = (h * Math.PI) / 180;
    x += Math.cos(r) * len; y += Math.sin(r) * len; pts.push([x, y]);
    h += (+s.d < 0 ? -1 : 1) * (180 - (real(s.a) ? Math.min(180, Math.max(10, +s.a)) : 90)); // подвёрнутый край (0°) чуть раскрыт, иначе сливается
  });
  return pts;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** Эскиз сечения (SVG): линия металла, пунктир у окрашенной стороны, буквы с размерами и углы. */
export function sketch(f, { w = 300, h = 190, hot = -1, labels = true } = {}) {
  const raw = points(f), xs = raw.map((p) => p[0]), ys = raw.map((p) => p[1]);
  const pad = labels ? 40 : 8, x0 = Math.min(...xs), y0 = Math.min(...ys), dx = Math.max(...xs) - x0, dy = Math.max(...ys) - y0;
  const k = Math.min((w - 2 * pad) / (dx || 1), (h - 2 * pad) / (dy || 1), 1e3);
  const ox = (w - dx * k) / 2, oy = (h - dy * k) / 2, n1 = (v) => Math.round(v * 10) / 10;
  const p = raw.map(([x, y]) => [ox + (x - x0) * k, oy + (y - y0) * k]);
  const face = +f.face < 0 ? -1 : 1, seg = p.slice(1).map((b, i) => {
    const a = p[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    return { a, b, L, ux, uy, nx: uy * face, ny: -ux * face };
  });
  let out = '';
  // Лицевая сторона: линия цвета рядом с металлом
  if (labels) for (const s of seg) {
    const cut = Math.min(5, s.L / 4), o = 4.5;
    out += `<path d="M${n1(s.a[0] + s.ux * cut + s.nx * o)} ${n1(s.a[1] + s.uy * cut + s.ny * o)}L${n1(s.b[0] - s.ux * cut + s.nx * o)} ${n1(s.b[1] - s.uy * cut + s.ny * o)}" class="fl-face"/>`;
  }
  out += `<path d="M${p.map((q) => n1(q[0]) + ' ' + n1(q[1])).join('L')}" class="fl-metal"/>`;
  if (hot >= 0 && seg[hot]) out += `<path d="M${n1(seg[hot].a[0])} ${n1(seg[hot].a[1])}L${n1(seg[hot].b[0])} ${n1(seg[hot].b[1])}" class="fl-hot"/>`;
  if (labels) {
    // Подпись — с той стороны, где свободнее; при равенстве — не у окрашенной
    const spots = seg.map((s) => [0.1, 0.3, 0.5, 0.7, 0.9].map((q) => [s.a[0] + (s.b[0] - s.a[0]) * q, s.a[1] + (s.b[1] - s.a[1]) * q])), put = [];
    seg.forEach((s, i) => {
      const t = letter(i) + (sideOk(f.sides[i]) ? ' ' + mm(+f.sides[i].l) : ''), half = t.length * 3.4 + 3;
      const o = 6 + Math.abs(s.nx) * half + Math.abs(s.ny) * 8, near = [...spots.filter((_, j) => j !== i).flat(), ...put];
      const [x, y] = [-1, 1].map((d) => {
        const r = o + (d > 0 ? 5 : 0), q = [(s.a[0] + s.b[0]) / 2 + s.nx * r * d, (s.a[1] + s.b[1]) / 2 + s.ny * r * d];
        return [...q, Math.min(34, ...near.map((n) => Math.hypot((n[0] - q[0]) * 0.7, n[1] - q[1]))) + (d < 0 ? 6 : 0)];
      }).reduce((a, b) => (b[2] > a[2] ? b : a));
      put.push([x, y]);
      out += `<text x="${n1(x)}" y="${n1(y + 4)}" class="fl-t">${esc(t)}</text>`;
    });
    seg.slice(0, -1).forEach((s, i) => {
      const a = real(f.sides[i].a) ? +f.sides[i].a : 90;
      if (a === 90) return;
      const q = seg[i + 1], vx = s.nx + q.nx, vy = s.ny + q.ny, L = Math.hypot(vx, vy);
      const [cx, cy] = L > 0.2 ? [vx / L, vy / L] : [s.ux, s.uy];
      const [x, y] = [1, -1].map((d) => {
        const c = [s.b[0] + cx * 30 * d, s.b[1] + cy * 22 * d];
        return [...c, Math.min(30, ...[...spots.flat(), ...put].map((n) => Math.hypot((n[0] - c[0]) * 0.7, n[1] - c[1]))) + (d > 0 ? 4 : 0)];
      }).reduce((m, c) => (c[2] > m[2] ? c : m));
      put.push([x, y]);
      out += `<text x="${n1(x)}" y="${n1(y + 3)}" class="fl-a">${esc(mm(a))}°</text>`;
    });
  }
  return `<svg viewBox="0 0 ${w} ${h}" class="fl-svg" role="img" aria-label="${esc(shapeName(f) + ': ' + f.sides.map((s, i) => letter(i) + ' ' + (s.l || '—')).join(', '))}">${out}</svg>`;
}
