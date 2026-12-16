/**
 * Схема сборки фурнитуры створки — как в каталоге: детали разнесены вокруг створки, ответные планки — на раме,
 * у каждой детали номер, в середине створки — список комплекта (артикул, название, количество). По створкам — вкладки.
 * Данные — из расчёта: ячейки geometry.cells (отрезки деталей, цапфы с ответными планками, петли, ручка, состав hw_kit).
 */
import { computed, ref, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { sashKit, assemblyScheme } from '../hwkit/assembly.js';

const OPEN = { tilt_turn: 'поворотно-откидная', turn: 'поворотная', tilt: 'откидная', slide: 'раздвижная' };
const kindName = (type) => {
  const t = String(type || '');
  const base = Object.keys(OPEN).find((k) => t.startsWith(k));
  const hand = t.endsWith('_l') ? ', петли слева' : t.endsWith('_r') ? ', петли справа' : '';
  return (base ? OPEN[base] : '') + hand;
};

export default {
  name: 'SashAssembly',
  props: {
    cells: { type: Array, default: () => [] },
    /** Створка, открытая сначала (путь ячейки). */
    start: { type: String, default: '' },
  },
  template: `
    <div class="asm-v">
      <p v-if="!sashes.length" class="muted">Нет створок с фурнитурой — схему собрать не из чего.</p>
      <template v-else>
        <div class="asm-v__head">
          <div v-if="sashes.length > 1" class="asm-v__tabs" role="tablist">
            <button v-for="s in sashes" :key="s.path" type="button" role="tab" class="asm-v__tab" :class="{ 'is-active': s.path === cur }"
                    :aria-selected="s.path === cur" @click="cur = s.path"><b>С{{ s.n }}</b><small>{{ s.dims }}</small></button>
          </div>
          <span class="asm-v__about"><b v-if="sashes.length === 1">С{{ now.n }} · </b>{{ now.dims }} мм по фальцу · {{ now.kind }}</span>
        </div>
        <div v-if="scheme" ref="box" class="asm-v__box" :style="{ '--r': scheme.vb[2] / scheme.vb[3] }" @mouseover="hover" @mouseleave="hl = 0">
          <div class="asm-v__svg" v-html="scheme.svg"></div>
          <ol ref="list" class="asm-v__list" :style="listStyle">
            <li v-for="r in scheme.list" :key="r.no" :data-no="r.no" :class="{ 'is-hl': hl === r.no, 'is-off': !r.drawn }" :title="r.sku + ' — ' + r.name + (r.drawn ? '' : ' (нет на рисунке)')">
              <i>{{ r.no }}</i><span><b>{{ r.sku }}</b> {{ r.name }}</span><em>{{ +r.qty }} {{ r.unit }}</em>
            </li>
          </ol>
        </div>
        <p class="asm-v__note muted small">Не в масштабе: створка сжата, детали у углов — в натуральную величину. Цапфы и ответные планки стоят по расчёту, номера — строки списка. Наведите на деталь или строку — подсветится.</p>
      </template>
    </div>`,
  setup(props) {
    const sashes = computed(() => props.cells.filter((c) => c.sash && !c.no_hw && c.hw_kit?.items?.length).map((c) => ({
      path: c.path, n: c.sash.n, cell: c, kind: kindName(c.type),
      dims: Math.round(c.hw_kit.w || c.sash.w) + '×' + Math.round(c.hw_kit.h || c.sash.h),
    })));
    const cur = ref(props.start);
    const now = computed(() => sashes.value.find((s) => s.path === cur.value) || sashes.value[0] || {});
    watch(sashes, (l) => { if (!l.some((s) => s.path === cur.value)) cur.value = l[0]?.path || ''; }, { immediate: true });
    const scheme = computed(() => {
      const kit = now.value.cell ? sashKit(now.value.cell) : null;
      return kit ? assemblyScheme(kit, { listInSvg: false }) : null;
    });
    /** Список — поверх створки схемы: проценты от рамки рисунка (у рамки те же пропорции, что у viewBox). */
    const listStyle = computed(() => {
      const s = scheme.value;
      if (!s) return {};
      // место симметрично — у левой (зеркальной) створки оно там же
      const [x0, y0, w, h] = s.vb, g = s.area || s.glass;
      return { left: ((g.x - x0) / w) * 100 + '%', top: ((g.y - y0) / h) * 100 + '%', width: (g.w / w) * 100 + '%', height: (g.h / h) * 100 + '%', '--fs': fs.value + 'px' };
    });
    // Кегль списка: самый крупный (до 11 px), при котором все строки с полными названиями помещаются в стекло без прокрутки
    const list = ref(null);
    const fs = ref(11);
    const fit = () => {
      const el = list.value;
      if (!el) return;
      let f = 11;
      el.style.setProperty('--fs', f + 'px');
      while (f > 8 && el.scrollHeight > el.clientHeight + 1) { f -= 0.5; el.style.setProperty('--fs', f + 'px'); }
      fs.value = f;
    };
    let ro = null;
    onMounted(() => {
      nextTick(fit);
      if (window.ResizeObserver) { ro = new ResizeObserver(() => fit()); watch(box, (b) => { ro.disconnect(); if (b) ro.observe(b); }, { immediate: true }); }
    });
    onBeforeUnmount(() => ro?.disconnect());
    // подсветка: деталь, номер, выноска и строка списка с одним номером
    const hl = ref(0);
    const box = ref(null);
    const hover = (e) => {
      const el = e.target.closest?.('[data-no]');
      hl.value = el ? +el.dataset.no || 0 : 0;
    };
    const paint = () => {
      const svg = box.value?.querySelector('svg.asm');
      if (!svg) return;
      if (hl.value) svg.setAttribute('data-hl', hl.value); else svg.removeAttribute('data-hl');
      for (const el of svg.querySelectorAll('[data-no]')) el.classList.toggle('is-hl', +el.dataset.no === hl.value);
    };
    watch(hl, paint);
    watch(scheme, () => { hl.value = 0; nextTick(() => { paint(); fit(); }); });
    return { sashes, cur, now, scheme, listStyle, hl, box, list, hover };
  },
};
