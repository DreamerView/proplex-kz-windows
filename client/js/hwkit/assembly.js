/**
 * Схема сборки фурнитуры одной створки — как в каталоге: детали створки разнесены вокруг её контура,
 * ответные части рамы — ещё дальше, у каждой детали номер, в середине створки — список.
 *
 * Детали берутся из parts.js в своём «каноническом» виде (деталь створки — как на верхней стороне,
 * цапфами наружу; угловая — как правый верхний угол) и ставятся на свою сторону поворотом.
 */
import { partScene, PART } from './parts.js';

const R = (n) => Math.round(n * 100) / 100;
// аффинные матрицы [a b c d e f], как у SVG matrix()
const mul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
const tr = (x, y) => [1, 0, 0, 1, x, y];
const rt = (deg) => { const a = (deg * Math.PI) / 180, c = Math.round(Math.cos(a) * 1e9) / 1e9, s = Math.round(Math.sin(a) * 1e9) / 1e9; return [c, s, -s, c, 0, 0]; };
const ap = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Поворот рабочей стороной к створке: для деталей створки — наружу, для деталей рамы — внутрь. */
const OUT = { top: 0, right: 90, bottom: 180, left: -90 };
const IN = { top: 180, right: -90, bottom: 0, left: 90 };

/**
 * Типовой комплект поворотно-откидной створки. o: { W, H, hinge: 'right' | 'left' }.
 * Возвращает список установленных деталей: { key, no, side, at, L, opt } — по нему рисуется схема.
 */
export function standardKit(o = {}) {
  const W = o.W ?? 640, H = o.H ?? 1100, j = 8;
  const kit = [];
  const La = 108, Lt = 130, Ls = 62, LsB = 190;
  // сторона ручки — слева, петли — справа (зеркало для левых — потом, целиком)
  kit.push({ key: 'corner', corner: 'tl', opt: { La, Lb: La } });
  kit.push({ key: 'corner_tilt', corner: 'bl', opt: { La, Lb: Lt } });
  const dL = H - La - Lt - 2 * j;
  kit.push({ key: 'drive', side: 'left', at: La + j, L: dL, opt: { L: dL, c: La + j + dL - H / 2, cams: [70, dL - 70] } });
  const sL = W - La - Ls - 2 * j;
  kit.push({ key: 'scissors', side: 'top', at: La + j, L: sL, opt: { L: sL } });
  kit.push({ key: 'corner_stay', corner: 'tr', opt: { La: Ls, Lb: LsB } });
  const mL = W - La - j - 74;
  kit.push({ key: 'mid_lock', side: 'bottom', at: La + j, L: mL, opt: { L: mL, cams: [mL * 0.55] } });
  if (H > 800) kit.push({ key: 'mid_press', side: 'right', at: H * 0.55 - 48, L: 96, opt: { part: 'sash' } });
  // петли — группой над правым верхним углом и под правым нижним (ответные планки стоят ниже/выше их)
  kit.push({ key: 'hinge_sash_top', hinge: 'top', dx: 30, dy: -62 });
  kit.push({ key: 'pin', hinge: 'top', dx: 78, dy: -50 });
  kit.push({ key: 'hinge_frame_top', hinge: 'top', dx: 116, dy: -48 });
  kit.push({ key: 'hinge_sash_bottom', hinge: 'bottom', dx: 30, dy: 96 });
  kit.push({ key: 'hinge_frame_bottom', hinge: 'bottom', dx: 92, dy: 118 });
  return { W, H, kit };
}

/** Схема сборки: SVG и список деталей (номер, название, количество). */
export function assemblyScheme({ W, H, kit }) {
  const g = 24, gf = 92;
  const placed = [];
  const put = (key, m, opt, side, extra = {}) => {
    const sc = partScene(key, opt);
    const [x0, y0, x1, y1] = sc.b;
    const q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => ap(m, x, y));
    const bb = [Math.min(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[0])), Math.max(...q.map((p) => p[1]))];
    const no = extra.no ?? PART[key].no;
    placed.push({ key, no, side, bb, m, sc, ...extra });
    return sc;
  };
  const cams = []; // { x, y, side, kind }
  const sideOf = (x, y, vx, vy) => (Math.abs(vx) > Math.abs(vy) ? (y < H / 2 ? 'top' : 'bottom') : (x < W / 2 ? 'left' : 'right'));
  for (const it of kit) {
    if (it.side) {
      const s = it.side, L = it.L;
      const m = s === 'top' ? tr(it.at, -g)
        : s === 'bottom' ? mul(tr(it.at + L, H + g), rt(180))
          : s === 'left' ? mul(tr(-g, it.at + L), rt(-90))
            : mul(tr(W + g, it.at), rt(90));
      const sc = put(it.key, m, it.opt, s);
      for (const c of sc.cams) { const [x, y] = ap(m, c.x, 0); cams.push({ x, y, side: s, kind: c.kind, of: it.key }); }
    } else if (it.corner) {
      const m = { tr: tr(W + g, -g), tl: mul(tr(-g, -g), rt(-90)), bl: mul(tr(-g, H + g), rt(180)), br: mul(tr(W + g, H + g), rt(90)) }[it.corner];
      const sc = put(it.key, m, it.opt, it.corner);
      const o = ap(m, 0, 0);
      for (const c of sc.cams) {
        const [x, y] = c.leg === 'a' ? ap(m, -c.d, 0) : ap(m, 0, c.d);
        cams.push({ x, y, side: sideOf(x, y, x - o[0], y - o[1]), kind: c.kind, of: it.key });
      }
    } else if (it.hinge) {
      const m = it.hinge === 'top' ? tr(W + it.dx, it.dy) : tr(W + it.dx, H + it.dy);
      put(it.key, m, it.opt, it.hinge === 'top' ? 'hinge-top' : 'hinge-bottom');
    }
  }
  // ответные части на раме — напротив каждой цапфы
  for (const c of cams) {
    const key = c.of === 'mid_press' ? 'mid_press' : c.kind === 'tilt' ? 'keeper_tilt' : 'keeper';
    const opt = key === 'mid_press' ? { part: 'frame' } : {};
    const sc = partScene(key, opt);
    const cx = (sc.b[0] + sc.b[2]) / 2;
    const at = c.side === 'top' ? [c.x, -gf] : c.side === 'bottom' ? [c.x, H + gf] : c.side === 'left' ? [-gf, c.y] : [W + gf, c.y];
    const m = mul(tr(at[0], at[1]), mul(rt(IN[c.side]), tr(-cx, 0)));
    put(key, m, opt, c.side, { frame: true });
  }
  // номера: один на номер — у первой детали, снаружи; если место занято — сдвигаем вдоль стороны
  const seen = new Set(), badges = [];
  const free = (c, self) => !placed.some((q) => q !== self && c[0] + 17 > q.bb[0] && c[0] - 17 < q.bb[2] && c[1] + 17 > q.bb[1] && c[1] - 17 < q.bb[3])
    && !badges.some((b) => Math.hypot(b.at[0] - c[0], b.at[1] - c[1]) < 34)
    && !(c[0] + 17 > 0 && c[0] - 17 < W && c[1] + 17 > 0 && c[1] - 17 < H);
  for (const p of placed) {
    if (!p.no || seen.has(p.no)) continue;
    seen.add(p.no);
    const [x0, y0, x1, y1] = p.bb, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, d = 30;
    const base = {
      top: [cx, y0 - d], bottom: [cx, y1 + d], left: [x0 - d, cy], right: [x1 + d, cy],
      tl: [x0 - d * 0.7, y0 - d * 0.7], tr: [x1 + d, y0 + 24], bl: [x0 - d * 0.7, y1 + d * 0.7], br: [x1 + d * 0.7, y1 + d * 0.7],
      'hinge-top': [cx, y0 - d], 'hinge-bottom': [cx, y1 + d],
    }[p.side] || [x1 + d, cy];
    const along = p.side === 'left' || p.side === 'right' ? [0, 1] : [1, 0];
    let at = base;
    for (const s of [0, 34, -34, 68, -68, 102, -102, 140, -140]) {
      const c = [base[0] + along[0] * s, base[1] + along[1] * s];
      if (free(c, p)) { at = c; break; }
    }
    const near = [Math.min(Math.max(at[0], x0), x1), Math.min(Math.max(at[1], y0), y1)];
    badges.push({ no: p.no, at, near });
  }
  // общий размер
  const all = placed.map((p) => p.bb).concat(badges.map((b) => [b.at[0] - 16, b.at[1] - 16, b.at[0] + 16, b.at[1] + 16]), [[0, 0, W, H]]);
  const X0 = Math.min(...all.map((b) => b[0])) - 10, Y0 = Math.min(...all.map((b) => b[1])) - 10;
  const X1 = Math.max(...all.map((b) => b[2])) + 10, Y1 = Math.max(...all.map((b) => b[3])) + 10;
  // список по номерам
  const count = new Map();
  for (const p of placed) if (p.no) count.set(p.no, (count.get(p.no) || 0) + 1);
  // строка списка: название, артикул ФУТУРУСС (серия), количество
  const list = [...count.entries()].sort((a, b) => a[0] - b[0]).map(([no, qty]) => {
    const p = Object.values(PART).find((q) => q.no === no);
    return { no, qty, name: p?.name || '', sku: p?.sku || '' };
  });
  const rowText = (r) => r.name + (r.sku ? ' · ' + r.sku : '') + (r.qty > 1 ? ' — ' + r.qty + ' шт' : '');

  const pw = 64; // профиль створки
  let svg = '<svg class="asm" viewBox="' + [X0, Y0, X1 - X0, Y1 - Y0].map(R).join(' ') + '">'
    + '<rect class="asm-sash" x="0" y="0" width="' + W + '" height="' + H + '" rx="2"/>'
    + '<rect class="asm-glass" x="' + pw + '" y="' + pw + '" width="' + (W - 2 * pw) + '" height="' + (H - 2 * pw) + '"/>';
  for (const b of badges) svg += '<line class="asm-lead" data-no="' + b.no + '" x1="' + R(b.at[0]) + '" y1="' + R(b.at[1]) + '" x2="' + R(b.near[0]) + '" y2="' + R(b.near[1]) + '"/>';
  for (const p of placed) svg += '<g class="asm-part' + (p.frame ? ' asm-frame' : '') + '" data-no="' + p.no + '" transform="matrix(' + p.m.map(R).join(' ') + ')">' + p.sc.svg() + '</g>';
  for (const b of badges) svg += '<g class="asm-badge" data-no="' + b.no + '"><circle cx="' + R(b.at[0]) + '" cy="' + R(b.at[1]) + '" r="14"/><text x="' + R(b.at[0]) + '" y="' + R(b.at[1] + 5.4) + '">' + b.no + '</text></g>';
  // список — в середине створки
  // кегль — чтобы самое длинное название уместилось в стекло
  const avail = W - 2 * pw - 70, longest = Math.max(...list.map((r) => rowText(r).length));
  const fs = R(Math.max(9, Math.min(17, avail / (longest * 0.52))));
  const rowH = Math.round(fs * 2), lx = pw + 22, ly = H / 2 - (list.length * rowH) / 2 + 12;
  svg += '<g class="asm-list" style="font-size:' + fs + 'px">';
  list.forEach((r, i) => {
    const y = ly + i * rowH;
    svg += '<g class="asm-row" data-no="' + r.no + '"><rect x="' + (lx - 10) + '" y="' + R(y - rowH / 2) + '" width="' + (W - 2 * pw - 24) + '" height="' + (rowH - 2) + '" rx="6"/>'
      + '<circle cx="' + (lx + 4) + '" cy="' + y + '" r="12"/><text class="n" x="' + (lx + 4) + '" y="' + (y + 4.6) + '">' + r.no + '</text>'
      + '<text class="t" style="font-size:' + fs + 'px" x="' + (lx + 26) + '" y="' + (y + 6) + '">' + esc(r.name) + (r.sku ? '<tspan class="sku" fill-opacity=".6"> · ' + esc(r.sku) + '</tspan>' : '') + (r.qty > 1 ? ' — ' + r.qty + ' шт' : '') + '</text></g>';
  });
  svg += '</g></svg>';
  return { svg, list };
}
