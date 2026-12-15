/*
 * Штрихкод Code 128 (набор B: цифры, латиница, - / . #) — SVG для этикеток.
 * Ширина модуля в мм (0,3 мм — 2–3 точки термопринтера 203/300 dpi), высота — в мм; поля по 10 модулей.
 * Символы вне набора B (кириллица) отбрасываются: в код кладут номера, не названия.
 */
const P = ('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 '
  + '223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 '
  + '132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 '
  + '331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 '
  + '241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 '
  + '131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112').split(' ');
const QUIET = 10;

/** Полосы кода: [{x, w}] в модулях и общая ширина в модулях. */
export function code128(text) {
  const s = String(text).replace(/[^\x20-\x7e]/g, '');
  const vals = [104, ...[...s].map((c) => c.charCodeAt(0) - 32)];
  const check = vals.reduce((sum, v, i) => sum + v * (i || 1), 0) % 103;
  const bars = [];
  let x = QUIET;
  for (const v of [...vals, check, 106]) {
    [...P[v]].forEach((d, i) => {
      const w = +d;
      if (i % 2 === 0) bars.push({ x, w });
      x += w;
    });
  }
  return { bars, width: x + QUIET, text: s };
}

export default {
  name: 'Barcode',
  props: {
    value: { type: String, required: true },
    module: { type: Number, default: 0.3 }, // мм
    height: { type: Number, default: 7 },   // мм
    text: { type: Boolean, default: true },
  },
  computed: {
    code() { return code128(this.value); },
  },
  template: `
    <span class="bcode">
      <svg :viewBox="'0 0 ' + code.width + ' 10'" preserveAspectRatio="none" :style="{ width: code.width * module + 'mm', height: height + 'mm' }" aria-hidden="true">
        <rect v-for="(b, i) in code.bars" :key="i" :x="b.x" y="0" :width="b.w" height="10" fill="#000"/>
      </svg>
      <span v-if="text" class="bcode__t">{{ code.text }}</span>
    </span>`,
};
