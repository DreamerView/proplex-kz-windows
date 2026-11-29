/**
 * Сечения: армирование (форма + стороны) и ПВХ-профиль (схема с камерами и армирующей камерой).
 * Правило «подходит» — то же, что server/Calc/Section.php.
 */
export const SHAPES = [
  { v: 'U', t: 'П-образное', hint: 'полка × спинка × полка' },
  { v: 'box', t: 'Замкнутое (труба)', hint: 'a × b × a × b — все стороны' },
  { v: 'C', t: 'С-образное', hint: 'загиб × полка × спинка × полка × загиб' },
  { v: 'L', t: 'Г-образное (уголок)', hint: 'a × b' },
  { v: 'hat', t: 'Омега (Ш)', hint: 'полка × стенка × спинка × стенка × полка' },
  { v: 'strip', t: 'Штрипс (полоса)', hint: 'ширина' },
];
const DIRS = {
  strip: [[1, 0]], L: [[0, 1], [1, 0]], U: [[0, 1], [1, 0], [0, -1]], box: [[1, 0], [0, 1], [-1, 0], [0, -1]],
  C: [[-1, 0], [0, 1], [1, 0], [0, -1], [-1, 0]], hat: [[1, 0], [0, -1], [1, 0], [0, 1], [1, 0]],
};

export function sides(shape, dims) {
  let n = String(dims || '').split(/[x×х*]/).map((v) => parseFloat(v.replace(',', '.'))).filter((v) => v > 0);
  if (shape === 'box' && n.length === 2) n = [n[0], n[1], n[0], n[1]];
  return n;
}

/** Точки ломаной сечения (мм) и габарит. */
export function trace(shape, dims, t = 1.5) {
  const dirs = DIRS[shape], s = sides(shape, dims);
  if (!dirs || !s.length) return null;
  if (shape === 'strip') return { pts: [[0, 0], [s[0], 0]], w: s[0], h: t, minX: 0, minY: 0 };
  let x = 0, y = 0;
  const pts = [[0, 0]];
  dirs.forEach(([dx, dy], i) => { x += dx * (s[i] || 0); y += dy * (s[i] || 0); pts.push([x, y]); });
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  return { pts, w: Math.max(Math.max(...xs) - minX, t), h: Math.max(Math.max(...ys) - minY, t), minX, minY };
}

export const bbox = (a) => { const tr = trace(a.shape, a.dims, +a.thickness_mm || 1.5); return tr ? [tr.w, tr.h] : null; };

/** Подходит ли армирование к профилю → [bool, причина]. */
export function fits(reinf, profile) {
  const ids = String(reinf.fit_ids || '').split(',').map((v) => +v).filter(Boolean);
  if (ids.length) return ids.includes(+profile.id) ? [true, 'привязано вручную'] : [false, 'не в списке профилей'];
  const b = bbox(reinf), cw = +profile.chamber_w || 0, ch = +profile.chamber_h || 0;
  if (!b || cw <= 0 || ch <= 0) return [true, 'размеры не заданы'];
  for (const [w, h] of [[b[0], b[1]], [b[1], b[0]]]) {
    if (w <= cw + 0.5 && h <= ch + 0.5 && cw - w <= 10 && ch - h <= 10) return [true, 'по размеру камеры'];
  }
  const f = (v) => +v.toFixed(1);
  return [false, `сечение ${f(b[0])}×${f(b[1])} не входит в камеру ${f(cw)}×${f(ch)} мм`];
}

/**
 * Момент инерции тонкостенного сечения, см⁴ (как Section::inertia): [по глубине профиля (изгиб от ветра), по высоте].
 */
export function inertia(shape, dims, t = 1.5) {
  // Наружные размеры → осевая линия стенок
  const dirs = DIRS[shape], s = sides(shape, dims).map((v) => Math.max(v - t, t));
  if (shape === 'strip' && s.length) s[0] += t;
  if (!dirs || !s.length || !(t > 0)) return null;
  const segs = [];
  let x = 0, y = 0;
  dirs.forEach(([dx, dy], i) => {
    const len = s[i] || 0;
    if (len <= 0) return;
    segs.push({ a: len * t, mx: x + dx * len / 2, my: y + dy * len / 2, len, h: dy === 0 });
    x += dx * len; y += dy * len;
  });
  const area = segs.reduce((v, g) => v + g.a, 0);
  if (!area) return null;
  const cx = segs.reduce((v, g) => v + g.a * g.mx, 0) / area, cy = segs.reduce((v, g) => v + g.a * g.my, 0) / area;
  let iy = 0, ix = 0;
  for (const g of segs) {
    const long = t * g.len ** 3 / 12, thin = g.len * t ** 3 / 12;
    iy += (g.h ? long : thin) + g.a * (g.mx - cx) ** 2;
    ix += (g.h ? thin : long) + g.a * (g.my - cy) ** 2;
  }
  return [Math.round(iy / 100) / 100, Math.round(ix / 100) / 100];
}

/** Жёсткость армирования, см⁴: заданная вручную или расчётная по сечению. */
export function stiffness(r) {
  if (+r.j_cm4 > 0) return +r.j_cm4;
  const j = inertia(r.shape, r.dims, +r.thickness_mm || 1.5);
  return j ? j[0] : null;
}

/** Вписать ломаную сечения в квадрат size: возвращает путь в координатах SVG. */
function fitPath(tr, box, pad) {
  const k = (box - 2 * pad) / Math.max(tr.w, tr.h, 1);
  const ox = (box - tr.w * k) / 2 - tr.minX * k, oy = (box - tr.h * k) / 2 - tr.minY * k;
  return { d: tr.pts.map(([x, y], i) => `${i ? 'L' : 'M'}${(ox + x * k).toFixed(1)} ${(oy + y * k).toFixed(1)}`).join(' '), k };
}

/** SVG-иконка сечения армирования (строкой — для таблиц через v-html). */
export function reinfSvg(a, size = 34) {
  const tr = trace(a.shape, a.dims, +a.thickness_mm || 1.5);
  if (!tr) return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect x="4" y="4" width="${size - 8}" height="${size - 8}" rx="3" fill="none" stroke="#c5ced8" stroke-dasharray="3 2"/><text x="${size / 2}" y="${size / 2 + 4}" font-size="11" text-anchor="middle" fill="#9aa6b2">?</text></svg>`;
  const { d, k } = fitPath(tr, size, 4);
  const sw = Math.max(1.6, (+a.thickness_mm || 1.5) * k);
  const close = a.shape === 'box' ? ' Z' : '';
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><path d="${d}${close}" fill="none" stroke="#6c7a89" stroke-width="${sw.toFixed(1)}" stroke-linejoin="miter" stroke-linecap="square"/></svg>`;
}

/**
 * Схема сечения ПВХ-профиля: габарит глубина × высота, камеры, армирующая камера (по центру)
 * и вставленное армирование (если передано и задан его габарит). Масштаб — общий, мм.
 */
export function profileSvg({ depth = 70, height = 63, chambers = 5, chamberW = 0, chamberH = 0, reinf = null, ok = true, w = 260 }) {
  const pad = 22, k = (w - 2 * pad) / depth, H = height * k + 2 * pad;
  const X = (v) => (pad + v * k).toFixed(1), Y = (v) => (pad + v * k).toFixed(1);
  let s = `<svg viewBox="0 0 ${w} ${H.toFixed(0)}" width="100%" style="max-width:${w}px">`;
  s += `<rect x="${X(0)}" y="${Y(0)}" width="${(depth * k).toFixed(1)}" height="${(height * k).toFixed(1)}" rx="4" fill="#f4f6f8" stroke="#8b98a6" stroke-width="1.6"/>`;
  // Перегородки камер (условно, поровну)
  for (let i = 1; i < chambers; i++) {
    const x = (depth / chambers) * i;
    s += `<line x1="${X(x)}" y1="${Y(2)}" x2="${X(x)}" y2="${Y(height - 2)}" stroke="#c3ccd5" stroke-width="1"/>`;
  }
  // Армирующая камера — по центру
  if (chamberW > 0 && chamberH > 0) {
    const cx = (depth - chamberW) / 2, cy = (height - chamberH) / 2;
    s += `<rect x="${X(cx)}" y="${Y(cy)}" width="${(chamberW * k).toFixed(1)}" height="${(chamberH * k).toFixed(1)}" fill="#fff" stroke="#5b8fd6" stroke-width="1.4" stroke-dasharray="4 2"/>`;
    s += `<text x="${X(cx + chamberW / 2)}" y="${Y(cy) - 4}" font-size="10" text-anchor="middle" fill="#3f72b8">камера ${chamberW}×${chamberH}</text>`;
    if (reinf) {
      const tr = trace(reinf.shape, reinf.dims, +reinf.thickness_mm || 1.5);
      if (tr) {
        // по длинной стороне камеры — длинной стороной сечения
        const rot = (tr.w >= tr.h) !== (chamberW >= chamberH);
        const rw = rot ? tr.h : tr.w, rh = rot ? tr.w : tr.h;
        const ox = cx + (chamberW - rw) / 2, oy = cy + (chamberH - rh) / 2;
        const pts = tr.pts.map(([x, y]) => (rot ? [y - tr.minY, x - tr.minX] : [x - tr.minX, y - tr.minY]));
        const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${X(ox + x)} ${Y(oy + y)}`).join(' ') + (reinf.shape === 'box' ? ' Z' : '');
        const col = ok ? '#2f8f57' : '#d23b3b';
        s += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${Math.max(1.5, (+reinf.thickness_mm || 1.5) * k).toFixed(1)}" stroke-linejoin="miter"/>`;
      }
    }
  } else {
    s += `<text x="${w / 2}" y="${(H / 2 + 4).toFixed(0)}" font-size="11" text-anchor="middle" fill="#9aa6b2">камера под армирование не задана</text>`;
  }
  // Размерные подписи
  s += `<text x="${w / 2}" y="${(H - 5).toFixed(0)}" font-size="10" text-anchor="middle" fill="#6b7785">глубина ${depth} мм</text>`;
  s += `<text x="10" y="${(H / 2).toFixed(0)}" font-size="10" text-anchor="middle" fill="#6b7785" transform="rotate(-90 10 ${(H / 2).toFixed(0)})">${height} мм</text>`;
  return s + '</svg>';
}

const SHAPE_SHORT = { U: 'П', box: 'труба', C: 'С', L: 'уголок', hat: 'омега', strip: 'штрипс' };
/** Наименование армирования из каталога — как на сервере: «207 · П 23×31,5×25 · 2,0 мм». */
export function catLabel(c) {
  const v = +c.thickness_mm;
  const t = c.thickness_mm !== null && c.thickness_mm !== '' && c.thickness_mm !== undefined
    ? v.toFixed(Math.abs(v * 10 - Math.round(v * 10)) < 1e-6 ? 1 : 2).replace('.', ',') + ' мм' : '';
  const sec = [SHAPE_SHORT[c.shape] || '', c.dims || ''].join(' ').trim();
  return [c.code, sec, t].filter(Boolean).join(' · ');
}
