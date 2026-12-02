import { ref, computed } from 'vue';

/**
 * Деление ячейки импостами — картинками.
 * Сетка: наводите на клетки и щёлкните — «столбцов × рядов» (как вставка таблицы).
 * Готовые схемы: фрамуга сверху / снизу, Т (фрамуга над двумя), ⊥ (две над одной).
 * Событие pick: { kind: 'grid', cols, rows } | { kind: 'top' | 'bottom' | 'T' | 'iT' }.
 */
const PRESETS = [
  { kind: 'top', t: 'Фрамуга сверху', d: 'M3 3h22v22H3z M3 10h22' },
  { kind: 'bottom', t: 'Фрамуга снизу', d: 'M3 3h22v22H3z M3 18h22' },
  { kind: 'T', t: 'Фрамуга над двумя частями (Т)', d: 'M3 3h22v22H3z M3 10h22 M14 10v15' },
  { kind: 'iT', t: 'Две части над одной (⊥)', d: 'M3 3h22v22H3z M3 18h22 M14 3v15' },
];

export default {
  name: 'SplitPicker',
  props: { maxCols: { type: Number, default: 4 }, maxRows: { type: Number, default: 3 }, compact: { type: Boolean, default: false } },
  emits: ['pick'],
  template: `
    <div class="spk" :class="{ 'spk--compact': compact }">
      <div class="spk__row">
        <div class="spk__grid" @mouseleave="hc = 0; hr = 0" :style="{ gridTemplateColumns: 'repeat(' + maxCols + ', 1fr)' }" title="Наведите и щёлкните: столбцов × рядов">
          <button v-for="k in maxCols * maxRows" :key="k" type="button" class="spk__cell"
            :class="{ 'is-on': col(k) <= hc && row(k) <= hr }"
            @mouseenter="hc = col(k); hr = row(k)" @focus="hc = col(k); hr = row(k)" @click="pickGrid(col(k), row(k))"
            :aria-label="col(k) + ' × ' + row(k)"></button>
        </div>
        <span class="spk__or">или</span>
        <div class="spk__presets">
          <button v-for="p in PRESETS" :key="p.kind" type="button" class="spk__pre" :title="p.t" @click="$emit('pick', { kind: p.kind })"
            @mouseenter="tip = p.t" @mouseleave="tip = ''">
            <svg viewBox="0 0 28 28"><path :d="p.d"/></svg></button>
        </div>
      </div>
      <span class="spk__label">{{ label }}</span>
    </div>`,
  setup(props, { emit }) {
    const hc = ref(0), hr = ref(0), tip = ref('');
    const col = (k) => ((k - 1) % props.maxCols) + 1;
    const row = (k) => Math.floor((k - 1) / props.maxCols) + 1;
    const label = computed(() => {
      if (tip.value) return tip.value;
      if (!hc.value) return 'Сетка — сколько частей по ширине и высоте; справа — готовые схемы';
      if (hc.value === 1 && hr.value === 1) return 'Без деления';
      const p = [];
      if (hc.value > 1) p.push(hc.value + ' по ширине');
      if (hr.value > 1) p.push(hr.value + ' по высоте');
      return p.join(' × ');
    });
    function pickGrid(c, r) { if (c > 1 || r > 1) emit('pick', { kind: 'grid', cols: c, rows: r }); }
    return { PRESETS, hc, hr, tip, col, row, label, pickGrid };
  },
};
