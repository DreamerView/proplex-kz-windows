/**
 * Карта раскроя одного листа стекла (SVG в миллиметрах): стёкла с номером и размером, деловые остатки —
 * зелёной штриховкой с размером, отход (кромка, полоски) — серой, тонкие линии — резы от края до края заготовки.
 * Высокий лист рисуется лёжа (поворот на 90°) — так карта крупнее; размеры стёкол подписаны как в заказе (Ш×В).
 */
let seq = 0;

export default {
  name: 'GlassSheet',
  props: {
    sheet: { type: Object, required: true },
    /** Цвет стекла по метке «заказ/изделие». */
    color: { type: Function, required: true },
    /** Подпись метки под размером (на экране); при печати — только номер и размер. */
    print: { type: Boolean, default: false },
    showCuts: { type: Boolean, default: true },
  },
  template: `
    <svg class="gsheet" :class="{ 'gsheet--print': print }" :viewBox="box" preserveAspectRatio="xMidYMid meet" role="img"
         :aria-label="'Лист ' + sheet.w + '×' + sheet.h + ' мм, стёкол ' + sheet.placed.length">
      <defs>
        <pattern :id="id + 'w'" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="40" height="40" fill="#eef1f4"/><rect width="9" height="40" fill="#d5dbe2"/>
        </pattern>
        <pattern :id="id + 'r'" width="44" height="44" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="44" height="44" fill="#e7f5ec"/><rect width="10" height="44" fill="#bfe3cb"/>
        </pattern>
        <linearGradient :id="id + 'g'" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".08"/>
        </linearGradient>
      </defs>
      <!-- Лист: всё, что не стекло и не деловой остаток, — отход (кромка, полоски) -->
      <rect x="0" y="0" :width="VW" :height="VH" :fill="'url(#' + id + 'w)'" stroke="#5f6b79" :stroke-width="sw * 1.6"/>
      <g v-for="(f, k) in frees" :key="'f' + k">
        <rect :x="f.x" :y="f.y" :width="f.w" :height="f.h" :fill="f.useful ? 'url(#' + id + 'r)' : 'url(#' + id + 'w)'"
              :stroke="f.useful ? '#3f9a62' : 'none'" :stroke-width="sw" :stroke-dasharray="f.useful ? (sw * 6) + ' ' + (sw * 4) : null"/>
        <text v-if="f.useful && f.fs" :x="f.x + f.w / 2" :y="f.y + f.h / 2" :font-size="f.fs" class="gsheet__rem">ДО {{ f.size }}</text>
      </g>
      <g v-for="(p, j) in pieces" :key="'p' + j">
        <rect :x="p.x" :y="p.y" :width="p.w" :height="p.h" :fill="p.fill" stroke="#46515e" :stroke-width="sw"/>
        <rect :x="p.x" :y="p.y" :width="p.w" :height="p.h" :fill="'url(#' + id + 'g)'" opacity=".55"/>
        <title>{{ p.title }}</title>
        <template v-if="p.fs">
          <text :x="p.cx" :y="p.cy - (p.sub ? p.fs * 0.42 : 0)" :font-size="p.fs" class="gsheet__size"><tspan class="gsheet__n">{{ p.n }}</tspan> {{ p.size }}</text>
          <text v-if="p.sub" :x="p.cx" :y="p.cy + p.fs * 0.72" :font-size="p.fs * 0.62" class="gsheet__mark">{{ p.sub }}</text>
        </template>
        <text v-else-if="p.fsN" :x="p.cx" :y="p.cy" :font-size="p.fsN" class="gsheet__size"><tspan class="gsheet__n">{{ p.n }}</tspan></text>
      </g>
      <!-- Резы -->
      <g v-if="showCuts" class="gsheet__cuts">
        <line v-for="(c, k) in cuts" :key="'c' + k" :x1="c.x1" :y1="c.y1" :x2="c.x2" :y2="c.y2" stroke="#1f2a36" :stroke-width="sw * 0.9" stroke-opacity=".55"/>
      </g>
      <!-- Размеры листа -->
      <text :x="VW / 2" :y="-pad * 0.38" :font-size="dimFs" class="gsheet__dim">{{ VW }} мм</text>
      <text :x="-pad * 0.38" :y="VH / 2" :font-size="dimFs" class="gsheet__dim" :transform="'rotate(-90 ' + (-pad * 0.38) + ' ' + (VH / 2) + ')'">{{ VH }} мм</text>
    </svg>
  `,
  data: () => ({ id: 'gs' + (++seq) }),
  computed: {
    /** Высокий лист — лёжа: координаты меняются местами (x ↔ y). */
    T() { return this.sheet.h > this.sheet.w; },
    VW() { return this.T ? this.sheet.h : this.sheet.w; },
    VH() { return this.T ? this.sheet.w : this.sheet.h; },
    pad() { return Math.max(this.VW, this.VH) * 0.06; },
    box() { return `${-this.pad} ${-this.pad} ${this.VW + this.pad * 1.3} ${this.VH + this.pad * 1.3}`; },
    /** Толщина линий — в мм листа, чтобы на карте любого размера была одинаковой. */
    sw() { return Math.max(this.VW, this.VH) / 520; },
    dimFs() { return this.pad * 0.5; },
    minFs() { return Math.max(this.VW, this.VH) / (this.print ? 95 : 85); },
    pieces() {
      return this.sheet.placed.map((p, j) => {
        const r = this.tr(p);
        const mark = String(p.piece.mark || '');
        const size = `${p.piece.w}×${p.piece.h}`;
        const n = String(j + 1);
        // Шрифт: строка «N  Ш×В» должна влезть по ширине, две строки — по высоте
        const chars = size.length + n.length + 1;
        let fs = Math.min(r.w * 0.9 / (chars * 0.58), r.h * 0.3, Math.max(this.VW, this.VH) / 22);
        const sub = !this.print && mark && r.h > fs * 2.6 && r.w > mark.length * fs * 0.62 * 0.58 ? mark : '';
        if (fs < this.minFs) fs = 0;
        const fsN = fs ? 0 : Math.min(r.w * 0.8 / (n.length * 0.6), r.h * 0.6, this.minFs * 1.2);
        return {
          ...r, n, size, sub, fs, fsN: fsN >= this.minFs * 0.55 ? fsN : 0, cx: r.x + r.w / 2, cy: r.y + r.h / 2,
          fill: this.color(mark),
          title: `№ ${n} · ${size} мм${p.rot ? ' (повёрнуто)' : ''}${mark ? ' · ' + mark : ''}${p.piece.label ? ' · ' + p.piece.label : ''}`,
        };
      });
    },
    frees() {
      return this.sheet.free.map((f) => {
        const r = this.tr(f);
        const size = `${f.w}×${f.h}`;
        const fs = Math.min(r.w * 0.9 / ((size.length + 3) * 0.58), r.h * 0.35, Math.max(this.VW, this.VH) / 26);
        return { ...r, useful: f.useful, size, fs: fs >= this.minFs * 0.8 ? fs : 0 };
      });
    },
    cuts() {
      return this.sheet.cuts.map((c) => (this.T ? { x1: c.y1, y1: c.x1, x2: c.y2, y2: c.x2 } : c));
    },
  },
  methods: {
    tr(r) { return this.T ? { x: r.y, y: r.x, w: r.h, h: r.w } : { x: r.x, y: r.y, w: r.w, h: r.h }; },
  },
};
