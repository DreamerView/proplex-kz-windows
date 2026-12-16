/**
 * Ряд раскроя полотна москитной сетки (SVG). Ряд — поперечный отрез рулона: по горизонтали — длина по рулону,
 * по вертикали — ширина рулона. Куски — в цвете изделия, подписаны размером «628×1974» и «С1 · 0010/1 №2»;
 * не занятое кусками — отход (штриховка). Одинаковые ряды (×N) рисуются одним: rows — все такие ряды,
 * подпись куска собирается по всем («0010/1 №1,2»). Размер рисунка — в px: k — px на 1 мм (иначе height / ширина рулона).
 */
import { NO_MARK, markBase } from '../markColors.js';

let seq = 0;

/** Метка куска коротко: «2026-0010/1#2» → «0010/1 №2»; несколько («A#1 + A#2 + B») — по изделиям: «0010/1 №1,2 + 0010/3». */
export function clothMark(s) {
  const by = new Map();
  for (const x of String(s || '').split(' + ')) {
    if (!x) continue;
    const [b, i] = x.split('#');
    if (!by.has(b)) by.set(b, []);
    if (i) by.get(b).push(i);
  }
  return [...by].map(([b, is]) => b.replace(/^\d{4}-/, '') + (is.length ? ' №' + is.join(',') : '')).join(' + ');
}

/** Подряд идущие одинаковые ряды одного рулона — одной строкой: n «1–3», count, rows (для подписей кусков). */
export function groupRows(rows) {
  const sig = (r) => r.sig || r.len + '|' + (r.pieces || []).map((p) => `${p.w}x${p.h}@${p.x}:${p.y}`).join(',');
  const out = [];
  for (const r of rows || []) {
    const last = out[out.length - 1];
    if (last && last.sig === sig(r) && last.roll === r.roll) { last.rows.push(r); continue; }
    out.push({ sig: sig(r), roll: r.roll, rows: [r] });
  }
  return out.map((g) => {
    const a = g.rows[0], b = g.rows[g.rows.length - 1];
    return { ...g, row: a, n: g.rows.length > 1 ? `${a.n}–${b.n}` : String(a.n), count: g.rows.length };
  });
}

/**
 * Нарезка профиля рамки сетки (строка meshes[] листа задания): отрезки w и h (с вычетом на уголки) и угол реза —
 * москитный профиль режут всегда прямо, под 90° (рамку собирают на уголках); у старых данных — по размеру рамки;
 * система без профиля рамки (sku '') — null.
 */
export const meshCut = (m) => (m.sku === '' ? null : { w: m.cut_w ?? m.w, h: m.cut_h ?? m.h, a: 90 });

/** Метки j-го куска во всех рядах группы — одной строкой «A#1 + A#2». */
export const pieceMarks = (rows, j) => rows.map((r) => r.pieces[j]?.mark).filter(Boolean).join(' + ');

/** Сетки j-го куска во всех рядах группы: «С1», у разных створок — «С1,2». */
export function pieceLabel(rows, j) {
  const ls = [...new Set(rows.map((r) => String(r.pieces[j]?.label || '')).filter(Boolean))];
  return ls.length > 1 && ls.every((l) => /^С\d+$/.test(l)) ? 'С' + ls.map((l) => l.slice(1)).join(',') : ls.join(', ');
}

export default {
  name: 'ClothRow',
  props: {
    rows: { type: Array, required: true },
    rollW: { type: Number, required: true },
    /** px на 1 мм; не задано — высота рисунка height px на всю ширину рулона. */
    k: { type: Number, default: null },
    height: { type: Number, default: 120 },
    color: { type: Function, required: true },
    /** Как показать метку изделия (строка «A#1 + A#2»); по умолчанию — «0010/1 №1,2». */
    markText: { type: Function, default: null },
    /** big — планшет цеха (подписи крупнее), print — печатная форма. */
    big: { type: Boolean, default: false },
    print: { type: Boolean, default: false },
  },
  template: `
    <svg class="clr" :class="{ 'clr--big': big, 'clr--print': print }" :width="Math.round(L * K)" :height="Math.round(W * K)" :viewBox="'0 0 ' + L + ' ' + W"
         role="img" :aria-label="aria">
      <defs>
        <pattern :id="id" :width="hatch" :height="hatch" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect :width="hatch" :height="hatch" fill="#f3f4f6"/><rect :width="hatch * 0.18" :height="hatch" fill="#d5dae1"/>
        </pattern>
      </defs>
      <!-- Ряд рулона: всё, что не занято кусками, — отход -->
      <rect x="0" y="0" :width="L" :height="W" :fill="'url(#' + id + ')'" stroke="#8d96a3" :stroke-width="1.2 / K"/>
      <g v-for="(p, i) in P" :key="i">
        <title>{{ p.title }}</title>
        <rect :x="p.x" :y="p.y" :width="p.w" :height="p.h" :fill="p.fill" stroke="#4b5563" :stroke-width="1 / K"/>
        <text v-for="(t, j) in p.lines" :key="j" :x="p.cx" :y="p.cy" :transform="p.vert ? 'rotate(-90 ' + p.cx + ' ' + p.cy + ')' : null"
              text-anchor="middle" dominant-baseline="central" :font-size="t.fs / K" :font-weight="j ? 500 : 700" :dy="t.dy / K" fill="#1f2328">{{ t.t }}</text>
      </g>
      <text v-if="free" :x="free.cx" :y="free.cy" text-anchor="middle" dominant-baseline="central" :font-size="free.fs / K" fill="#5b6470">{{ free.t }}</text>
    </svg>`,
  data: () => ({ id: 'clr' + (++seq) }),
  computed: {
    row() { return this.rows[0] || { len: 0, pieces: [] }; },
    K() { return this.k || this.height / (this.rollW || 1); },
    L() { return +this.row.len || 1; },
    W() { return +this.rollW || 1; },
    // Шаг штриховки — около 7 px при любом масштабе
    hatch() { return 7 / this.K; },
    aria() { return `Ряд ${this.row.n}: ${Math.round(this.L)} мм по рулону, кусков ${this.row.pieces.length}`; },
    P() {
      const K = this.K;
      const fmt = this.markText || clothMark;
      const max = this.big ? 22 : this.print ? 9 : 13, min = this.big ? 12 : this.print ? 6 : 9;
      return this.row.pieces.map((p, j) => {
        const marks = pieceMarks(this.rows, j);
        const bases = new Set(marks.split(' + ').map(markBase));
        const mk = marks ? fmt(marks) : '';
        const lb = pieceLabel(this.rows, j);
        const size = p.size || `${Math.round(p.w)}×${Math.round(p.h)}`;
        // Подпись: размер (главное — по нему режут) и «С1 · изделие»; не влезает — короче, потом только размер
        const names = [...new Set([mk ? `${lb} · ${mk}` : lb, mk ? `${lb} ${mk.replace(/\s*№.*$/, '')}` : '', lb].filter(Boolean))];
        // Кусок на рисунке: x — вдоль рулона (y куска), y — поперёк (x куска)
        const pw = p.h * K, ph = p.w * K;
        const fit = (vert) => {
          const A = (vert ? ph : pw) - 6, T = (vert ? pw : ph) - 4;
          const f1 = Math.min(max, Math.floor(A / (size.length * 0.6)), Math.floor(T / 1.15));
          if (f1 < min) return { n: 0, fs: 0, lines: [] };
          for (const nm of names) {
            const f2 = Math.min(Math.round(f1 * 0.82), Math.floor(A / (nm.length * 0.58)));
            if (f2 >= min && (f1 + f2) * 1.15 <= T) {
              const h = (f1 + f2) * 1.1;
              return { n: 2, fs: f1, vert, lines: [{ t: size, fs: f1, dy: -h / 2 + f1 * 0.55 }, { t: nm, fs: f2, dy: h / 2 - f2 * 0.55 }] };
            }
          }
          return { n: 1, fs: f1, vert, lines: [{ t: size, fs: f1, dy: 0 }] };
        };
        const a = fit(false), b = fit(true);
        const best = b.n * 100 + b.fs > a.n * 100 + a.fs ? b : a;
        return {
          x: p.y, y: p.x, w: p.h, h: p.w, cx: p.y + p.h / 2, cy: p.x + p.w / 2, vert: !!best.vert, lines: best.lines,
          // Разные изделия в одинаковых рядах — серый (подписаны все)
          fill: bases.size === 1 ? this.color(marks) : NO_MARK,
          title: [`${lb}${mk ? ' · ' + mk : ''}`, `${size} мм`, p.rot ? 'лежит повёрнутым' : ''].filter(Boolean).join(' · '),
        };
      });
    },
    // Полоса отхода по ширине рулона — подписать, если есть место
    free() {
      const fw = +this.row.free_w || 0;
      if (fw <= 0) return null;
      const K = this.K, t = `отход ${Math.round(fw)}`;
      const fs = Math.min(this.big ? 16 : 11, Math.floor((fw * K - 2) / 1.2));
      if (fs < (this.print ? 6 : 9) || this.L * K < t.length * fs * 0.6 + 8) return null;
      return { t, fs, cx: this.L / 2, cy: this.W - fw / 2 };
    },
  },
};
