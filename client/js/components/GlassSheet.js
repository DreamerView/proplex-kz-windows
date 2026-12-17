/**
 * Карта раскроя одного листа стекла (SVG в миллиметрах): стёкла с номером и размером, деловые остатки —
 * зелёной штриховкой с размером, отход (кромка, полоски) — серой, тонкие линии — резы от края до края заготовки.
 * Высокий лист рисуется лёжа (поворот на 90°) — так карта крупнее; размеры стёкол подписаны как в заказе (Ш×В).
 * Закалённое стекло (piece.temper: 'all' | 'one') — красная пунктирная рамка внутри и «ЗАК» в углу (в печати — чёрным):
 * режется до закалки, после закалки не режется.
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
    /**
     * Размер карты на экране, CSS px ({ w, h }) — подписи считаются от него (планшет цеха): не мельче ~13 px,
     * прячутся, только если стекло совсем мало. Без px — всё как раньше (размер шрифта — доля листа).
     * zoom — во сколько раз карту увеличили поверх (щипком): мелким стёклам открываются подписи, крупные не меняются.
     */
    px: { type: Object, default: null },
    zoom: { type: Number, default: 1 },
    /** Как показать метку изделия под размером (например «Окно 3 №2»). */
    markText: { type: Function, default: null },
    /** Подписи под размером по номеру стекла на листе (одинаковые листы ×N — метки всех листов группы). */
    subs: { type: Array, default: null },
    /** Чьим цветом красить стекло по номеру на листе (×N: окно, если у всех листов группы одно, иначе '' — серый). */
    shown: { type: Array, default: null },
  },
  template: `
    <svg class="gsheet" :class="{ 'gsheet--print': print }" :viewBox="box" preserveAspectRatio="xMidYMid meet" role="img"
         :aria-label="'Лист ' + sheet.w + '×' + sheet.h + ' мм, стёкол ' + sheet.placed.length">
      <defs>
        <!-- Отход и деловой остаток — штриховкой; в печати — тонкие линии по белому (меньше краски) -->
        <pattern :id="id + 'w'" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="40" height="40" :fill="print ? '#fff' : '#eef1f4'"/><rect :width="print ? 3 : 9" height="40" :fill="print ? '#b5b5b5' : '#d5dbe2'"/>
        </pattern>
        <pattern :id="id + 'r'" width="44" height="44" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="44" height="44" :fill="print ? '#fff' : '#e7f5ec'"/><rect :width="print ? 6 : 10" height="44" :fill="print ? '#8a8a8a' : '#bfe3cb'"/>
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
        <!-- В печати стекло белое с чёрным контуром: номер и размер подписаны, цвет не нужен -->
        <rect :x="p.x" :y="p.y" :width="p.w" :height="p.h" :fill="print ? '#fff' : p.fill" :stroke="print ? '#000' : '#46515e'" :stroke-width="print ? sw * 1.3 : sw"/>
        <rect v-if="!print" :x="p.x" :y="p.y" :width="p.w" :height="p.h" :fill="'url(#' + id + 'g)'" opacity=".55"/>
        <!-- Закалка: рамка пунктиром внутри стекла (под подписью) и «ЗАК» в левом верхнем углу -->
        <rect v-if="p.temper" :x="p.x + p.ti" :y="p.y + p.ti" :width="Math.max(0, p.w - 2 * p.ti)" :height="Math.max(0, p.h - 2 * p.ti)" fill="none" class="gsheet__zakb"
              :stroke-width="sw * (print ? 1.2 : 1.6)" :stroke-dasharray="(sw * 7) + ' ' + (sw * 4)"/>
        <title>{{ p.title }}</title>
        <template v-if="p.fs">
          <text :x="p.cx" :y="p.y1" :font-size="p.fs" class="gsheet__size"><tspan class="gsheet__n">{{ p.n }}</tspan> {{ p.size }}</text>
          <text v-if="p.sub" :x="p.cx" :y="p.y2" :font-size="p.subFs" class="gsheet__mark">{{ p.sub }}</text>
        </template>
        <text v-else-if="p.fsN" :x="p.cx" :y="p.cy" :font-size="p.fsN" class="gsheet__size"><tspan class="gsheet__n">{{ p.n }}</tspan></text>
        <text v-if="p.temper && p.tfs" :x="p.x + p.ti * 2.2" :y="p.y + p.ti * 2 + p.tfs * 0.62" :font-size="p.tfs" class="gsheet__zak">ЗАК</text>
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
    dimFs() { return this.k ? Math.min(this.pad * 0.5, 15 / this.k) : this.pad * 0.5; },
    minFs() { return Math.max(this.VW, this.VH) / (this.print ? 95 : 85); },
    /** CSS-пикселей на 1 мм листа на экране (только с px): карта вписана в px целиком (meet). */
    k() {
      if (!this.px || !(this.px.w > 0) || !(this.px.h > 0)) return 0;
      const bw = this.VW + this.pad * 1.3, bh = this.VH + this.pad * 1.3;
      return Math.min(this.px.w / bw, this.px.h / bh);
    },
    pieces() {
      if (this.k) return this.piecesPx();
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
        const cy = r.y + r.h / 2;
        const fsN2 = fsN >= this.minFs * 0.55 ? fsN : 0, y1 = cy - (sub ? fs * 0.42 : 0);
        const z = this.zak(p, r, fs ? fs * 0.7 : this.minFs, this.minFs * 0.6, fs ? y1 - fs * 0.5 : fsN2 ? cy - fsN2 * 0.5 : r.y + r.h);
        return {
          ...r, n, size, sub, fs, fsN: fsN2, cx: r.x + r.w / 2, cy,
          y1, y2: cy + fs * 0.72, subFs: fs * 0.62,
          fill: this.color(this.shown && this.shown[j] != null ? this.shown[j] : mark), ...z,
          title: `№ ${n} · ${size} мм${p.rot ? ' (повёрнуто)' : ''}${mark ? ' · ' + mark : ''}${p.piece.label ? ' · ' + p.piece.label : ''}${z.zt}`,
        };
      });
    },
    frees() {
      const k = this.k, kz = k * (this.zoom || 1);
      return this.sheet.free.map((f) => {
        const r = this.tr(f);
        const size = `${f.w}×${f.h}`;
        if (k) {
          const fs = Math.min(r.w * 0.9 / ((size.length + 3) * 0.58), r.h * 0.35, Math.max(this.VW, this.VH) / 26, 20 / k);
          return { ...r, useful: f.useful, size, fs: fs * kz >= 11 ? fs : 0 };
        }
        const fs = Math.min(r.w * 0.9 / ((size.length + 3) * 0.58), r.h * 0.35, Math.max(this.VW, this.VH) / 26);
        return { ...r, useful: f.useful, size, fs: fs >= this.minFs * 0.8 ? fs : 0 };
      });
    },
    cuts() {
      return this.sheet.cuts.map((c) => (this.T ? { x1: c.y1, y1: c.x1, x2: c.y2, y2: c.x2 } : c));
    },
  },
  methods: {
    /**
     * Пометка закалки: отступ рамки (ti — у узкого стекла меньше, чтобы рамка была видна всегда), шрифт «ЗАК»
     * (tfs: want — желаемый, не мельче min; в левом верхнем углу между рамкой и подписью номера — top, верх подписи;
     * не влезает — только рамка: «ЗАК» не закрывает номер стекла), текст для подсказки (zt).
     */
    zak(p, r, want, min, top) {
      const t = p.piece.temper;
      if (!t) return { temper: null, ti: 0, tfs: 0, zt: '' };
      const ti = Math.min(this.sw * 3, r.w * 0.12, r.h * 0.12);
      const tfs = Math.min(want, (r.w - ti * 4) / (3 * 0.68), r.h * 0.24, (top - r.y - ti * 2) / 1.15);
      return { temper: t, ti, tfs: tfs >= min ? tfs : 0, zt: t === 'one' ? ' · закалка (одно стекло пакета)' : ' · закалка' };
    },
    tr(r) { return this.T ? { x: r.y, y: r.x, w: r.h, h: r.w } : { x: r.x, y: r.y, w: r.w, h: r.h }; },
    /**
     * Подписи от размера на экране: «N  Ш×В» не мельче 13 px (при увеличении щипком порог ниже — подписи появляются
     * и у мелких стёкол), сверху — не крупнее 34 px при вписанной карте; под размером — изделие, если влезает (от 12 px).
     * Не влезла строка — хотя бы номер стекла (от 11 px).
     */
    piecesPx() {
      const k = this.k, kz = k * (this.zoom || 1);
      const big = Math.max(this.VW, this.VH);
      const cap = Math.min(big / 22, 34 / k);
      const minFs = 13 / kz;
      return this.sheet.placed.map((p, j) => {
        const r = this.tr(p);
        const mark = String(p.piece.mark || '');
        const size = `${p.piece.w}×${p.piece.h}`;
        const n = String(j + 1);
        const subText = this.print ? '' : String((this.subs && this.subs[j]) || (mark ? (this.markText ? this.markText(mark) : mark) : ''));
        const chars = size.length + n.length + 1;
        let fs = Math.min(r.w * 0.9 / (chars * 0.58), r.h * 0.42, cap);
        if (fs < minFs) fs = 0;
        let subFs = 0;
        if (fs && subText) {
          subFs = Math.max(fs * 0.62, 12 / kz);
          // Строка изделия длинная — мельче, но не меньше 12 px; не влезает и так — без неё
          if (r.w * 0.92 < subText.length * subFs * 0.56) subFs = Math.max(12 / kz, r.w * 0.92 / (subText.length * 0.56));
          if (r.w * 0.92 < subText.length * subFs * 0.56 || r.h < fs * 1.2 + subFs * 1.45) subFs = 0;
        }
        const fsN = fs ? 0 : Math.min(r.w * 0.8 / (n.length * 0.6), r.h * 0.6, cap);
        const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
        const fsN2 = fsN * kz >= 11 ? fsN : 0, y1 = cy - (subFs ? subFs * 0.66 : 0);
        const z = this.zak(p, r, Math.min(cap * 0.62, Math.max(fs * 0.7, 12 / kz)), 10 / kz, fs ? y1 - fs * 0.5 : fsN2 ? cy - fsN2 * 0.5 : r.y + r.h);
        return {
          ...r, n, size, sub: subFs ? subText : '', fs, fsN: fsN2, cx, cy,
          y1, y2: cy + fs * 0.66, subFs,
          fill: this.color(this.shown && this.shown[j] != null ? this.shown[j] : mark), ...z,
          title: `№ ${n} · ${size} мм${p.rot ? ' (повёрнуто)' : ''}${mark ? ' · ' + mark : ''}${p.piece.label ? ' · ' + p.piece.label : ''}${z.zt}`,
        };
      });
    },
  },
};
