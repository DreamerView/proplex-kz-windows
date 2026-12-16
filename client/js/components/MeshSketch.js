/**
 * Москитная сетка рисунком (вид спереди), как её собирают в цеху: рамка из профиля на уголках, полотно,
 * поперечина (если есть), ручки снизу; размеры рамки — размерными линиями. Рисунок в px: вписывается в max × max.
 * Подписи — у сторон рамки: длина отрезка профиля (с вычетом на уголки) и сколько штук.
 */
let seq = 0;

export default {
  name: 'MeshSketch',
  props: {
    w: { type: Number, required: true },
    h: { type: Number, required: true },
    frameW: { type: Number, default: 25 },
    cross: { type: Number, default: 0 },
    cutW: { type: Number, default: 0 },
    cutH: { type: Number, default: 0 },
    crossLen: { type: Number, default: 0 },
    handles: { type: Number, default: 2 },
    max: { type: Number, default: 190 },
  },
  setup() { return { uid: 'msk' + (++seq) }; },
  computed: {
    k() { return Math.min(this.max / Math.max(1, this.w), this.max / Math.max(1, this.h)); },
    // поля: слева — высота, снизу — ширина, справа и сверху — немного воздуха под ручки и подписи
    pad() { return { l: 30, t: 8, r: 10, b: 30 }; },
    W() { return Math.round(this.w * this.k); },
    H() { return Math.round(this.h * this.k); },
    fw() { return Math.max(5, Math.min(14, this.frameW * this.k)); },
    vw() { return this.W + this.pad.l + this.pad.r; },
    vh() { return this.H + this.pad.t + this.pad.b; },
    x0() { return this.pad.l; },
    y0() { return this.pad.t; },
    // поперечина — посередине высоты
    cy() { return this.y0 + this.H / 2; },
    tabs() {
      const n = Math.max(0, Math.min(4, this.handles | 0));
      if (!n) return [];
      return Array.from({ length: n }, (_, i) => this.x0 + (this.W * (i + 1)) / (n + 1));
    },
  },
  template: `
    <svg class="msk" :viewBox="'0 0 ' + vw + ' ' + vh" :width="vw" :height="vh" role="img"
         :aria-label="'Москитная сетка ' + w + ' × ' + h + ' мм' + (cross ? ', с поперечиной' : '')">
      <defs>
        <pattern :id="uid + 'p'" width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M0 0H5M0 0V5" stroke="#6b7684" stroke-width=".55" stroke-opacity=".55" fill="none"/></pattern>
      </defs>
      <!-- полотно -->
      <rect :x="x0" :y="y0" :width="W" :height="H" fill="#eef2f5"/>
      <rect :x="x0" :y="y0" :width="W" :height="H" :fill="'url(#' + uid + 'p)'"/>
      <!-- рамка из профиля: четыре отрезка, на углах — уголки -->
      <g class="msk__frame">
        <rect :x="x0" :y="y0" :width="W" :height="fw"/>
        <rect :x="x0" :y="y0 + H - fw" :width="W" :height="fw"/>
        <rect :x="x0" :y="y0" :width="fw" :height="H"/>
        <rect :x="x0 + W - fw" :y="y0" :width="fw" :height="H"/>
        <rect v-if="cross" :x="x0 + fw" :y="cy - fw / 2" :width="W - 2 * fw" :height="fw" class="msk__cross"/>
      </g>
      <g class="msk__corner">
        <rect :x="x0" :y="y0" :width="fw" :height="fw"/><rect :x="x0 + W - fw" :y="y0" :width="fw" :height="fw"/>
        <rect :x="x0" :y="y0 + H - fw" :width="fw" :height="fw"/><rect :x="x0 + W - fw" :y="y0 + H - fw" :width="fw" :height="fw"/>
      </g>
      <rect :x="x0 + .5" :y="y0 + .5" :width="W - 1" :height="H - 1" class="msk__edge"/>
      <rect :x="x0 + fw" :y="y0 + fw" :width="W - 2 * fw" :height="H - 2 * fw" class="msk__edge"/>
      <!-- ручки снизу -->
      <rect v-for="(x, i) in tabs" :key="i" :x="x - 6" :y="y0 + H - 1" width="12" height="6" rx="2" class="msk__tab"/>
      <!-- длины отрезков профиля — у своих сторон -->
      <text v-if="cutW" :x="x0 + W / 2" :y="y0 + fw + 11" class="msk__cut">{{ cutW }}<tspan class="msk__x"> ×2</tspan></text>
      <text v-if="cutH" :transform="'translate(' + (x0 + fw + 11) + ' ' + (y0 + H / 2) + ') rotate(-90)'" class="msk__cut">{{ cutH }}<tspan class="msk__x"> ×2</tspan></text>
      <text v-if="cross && crossLen" :x="x0 + W / 2" :y="cy - fw / 2 - 3" class="msk__cut">{{ crossLen }}</text>
      <!-- размеры рамки -->
      <g class="msk__dim">
        <path :d="'M' + x0 + ' ' + (y0 + H + 14) + 'H' + (x0 + W) + 'M' + x0 + ' ' + (y0 + H + 9) + 'v10M' + (x0 + W) + ' ' + (y0 + H + 9) + 'v10'"/>
        <path :d="'M' + (x0 - 14) + ' ' + y0 + 'V' + (y0 + H) + 'M' + (x0 - 19) + ' ' + y0 + 'h10M' + (x0 - 19) + ' ' + (y0 + H) + 'h10'"/>
      </g>
      <text :x="x0 + W / 2" :y="y0 + H + 27" class="msk__size">{{ w }}</text>
      <text :transform="'translate(' + (x0 - 19) + ' ' + (y0 + H / 2) + ') rotate(-90)'" class="msk__size">{{ h }}</text>
    </svg>`,
};
