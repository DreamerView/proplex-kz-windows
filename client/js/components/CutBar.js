/**
 * Хлыст на карте раскроя в виде профиля: отрезки с резом 45° (трапеция), 90° или V,
 * пропил пилы — тёмная щель между отрезками, обрезка торца, деловой остаток и отход — штриховкой.
 * Форма — SVG в миллиметрах по длине (растягивается), подписи — HTML поверх, чтобы текст не искажался.
 */
const MITER = 55; // смещение уса на карте, мм (≈ ширина профиля)

let seq = 0;

export default {
  name: 'CutBar',
  props: {
    bar: { type: Object, required: true },
    whip: { type: Number, required: true },
    kerf: { type: Number, default: 4 },
    trim: { type: Number, default: 0 },
    /** Кант в конце хлыста (null — как в начале). */
    trimEnd: { type: Number, default: null },
    /** Компактно (ниже, мельче подписи); print — для печатной формы. */
    compact: { type: Boolean, default: false },
    print: { type: Boolean, default: false },
    color: { type: Function, required: true },
  },
  template: `
    <div class="cbar" :class="{ 'cbar--compact': compact, 'cbar--print': print }">
      <svg class="cbar__svg" :viewBox="'0 0 ' + whip + ' 100'" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient :id="id + 'g'" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".18" stop-color="#fff" stop-opacity=".25"/>
            <stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset=".82" stop-color="#000" stop-opacity=".1"/>
            <stop offset="1" stop-color="#000" stop-opacity=".28"/>
          </linearGradient>
          <pattern :id="id + 'h'" width="40" height="100" patternUnits="userSpaceOnUse" patternTransform="skewX(-35)">
            <rect width="40" height="100" fill="#f3f4f6"/><rect width="6" height="100" fill="#dfe3e8"/>
          </pattern>
          <pattern :id="id + 'r'" width="40" height="100" patternUnits="userSpaceOnUse" patternTransform="skewX(-35)">
            <rect width="40" height="100" fill="#f4faf6"/><rect width="6" height="100" fill="#d3e9db"/>
          </pattern>
        </defs>
        <!-- Тело хлыста (пустой профиль) -->
        <rect x="0" y="8" :width="whip" height="84" rx="0" fill="#f6f7f9" stroke="#c3cad3" stroke-width="1" vector-effect="non-scaling-stroke"/>
        <!-- Обрезка торца -->
        <rect v-if="trim > 0" x="0" y="8" :width="trim" height="84" :fill="'url(#' + id + 'h)'"/>
        <!-- Отрезки -->
        <g v-for="(p, i) in layout.pieces" :key="i">
          <polygon :points="p.points" :fill="color(p.mark)" stroke="#5f6b79" stroke-width="1" vector-effect="non-scaling-stroke"/>
          <polygon :points="p.points" :fill="'url(#' + id + 'g)'"/>
          <line :x1="p.x" :x2="p.x + p.len" y1="30" y2="30" stroke="#000" stroke-opacity=".12" stroke-width="1" vector-effect="non-scaling-stroke"/>
          <!-- Пропил -->
          <rect v-if="kerf > 0" :x="p.kerfX" y="4" :width="Math.max(kerf, whip / 900)" height="92" fill="#2b323a" opacity=".85"/>
        </g>
        <!-- Остаток -->
        <rect v-if="layout.free > 0" :x="layout.end" y="8" :width="layout.free" height="84" :fill="'url(#' + id + (bar.remnant ? 'r' : 'h') + ')'"/>
        <!-- Кант в конце -->
        <rect v-if="tEnd > 0" :x="whip - tEnd" y="8" :width="tEnd" height="84" :fill="'url(#' + id + 'h)'"/>
      </svg>
      <div class="cbar__labels">
        <span v-for="(p, i) in layout.pieces" :key="i" class="cbar__lbl" :style="{ left: pct(p.x), width: pct(p.len) }"
              :title="p.mark + ' · ' + p.label + ' · ' + p.len + ' мм · рез ' + angleText(p.angle)">
          <b>{{ Math.round(p.len) }}</b><small v-if="!print">{{ p.mark }}<template v-if="p.angle !== 45"> · {{ angleText(p.angle) }}</template></small>
        </span>
        <span v-if="layout.free > 0" class="cbar__lbl cbar__lbl--free" :class="{ 'is-remnant': bar.remnant }" :style="{ left: pct(layout.end), width: pct(layout.free) }"
              :title="bar.remnant ? 'Деловой остаток — на склад' : 'Отход'">
          <b>{{ Math.round(bar.free) }}</b><small>{{ bar.remnant ? 'деловой остаток' : 'отход' }}</small>
        </span>
      </div>
    </div>
  `,
  data: () => ({ id: 'cb' + (++seq) }),
  computed: {
    tEnd() { return this.trimEnd ?? this.trim; },
    layout() {
      let x = this.trim;
      const pieces = this.bar.pieces.map((p, i) => {
        const len = +p.len;
        const a = p.angle;
        // Усы чередуем, как режут на пиле — отрезки «вкладываются» друг в друга
        const flip = i % 2 === 1;
        let pts;
        if (a === 45 || a === '45') {
          pts = flip
            ? [[x, 8], [x + len, 8], [x + len - MITER, 92], [x + MITER, 92]]
            : [[x + MITER, 8], [x + len - MITER, 8], [x + len, 92], [x, 92]];
        } else if (a === 'V') {
          pts = [[x, 8], [x + len, 8], [x + len - MITER / 2, 50], [x + len, 92], [x, 92], [x + MITER / 2, 50]];
        } else {
          pts = [[x, 8], [x + len, 8], [x + len, 92], [x, 92]];
        }
        const out = { ...p, len, x, points: pts.map((q) => q.join(',')).join(' '), kerfX: x + len };
        x += len + this.kerf;
        return out;
      });
      const end = Math.min(this.whip - this.tEnd, x);
      return { pieces, end, free: Math.max(0, this.whip - this.tEnd - end) };
    },
  },
  methods: {
    pct(v) { return (v / this.whip * 100) + '%'; },
    angleText(a) { return a === 'V' ? 'V-рез' : `${a}°`; },
  },
};
