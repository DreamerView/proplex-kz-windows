import { computed, ref } from 'vue';

/**
 * Выбор заказов для закупки и раскроя: карточки с галочкой, статусом и числом изделий,
 * быстрый выбор («В работе», «Все»), поиск при длинном списке и главная кнопка внизу.
 * В слот по умолчанию страница кладёт свои параметры (раскрой — пила, кант, хлыст).
 */
export default {
  name: 'OrderPicker',
  props: {
    orders: { type: Array, default: () => [] },
    statuses: { type: Object, default: () => ({}) },
    tone: { type: Object, default: () => ({}) },
    modelValue: { type: Array, default: () => [] },
    title: { type: String, default: 'Заказы' },
    hint: { type: String, default: '' },
    action: { type: String, default: 'Рассчитать' },
    busy: { type: Boolean, default: false },
    /** Статусы кнопки «В работе». */
    work: { type: Array, default: () => ['contract', 'prepaid', 'production'] },
  },
  emits: ['update:modelValue', 'run'],
  template: `
    <section class="card opick no-print">
      <header class="opick__head">
        <div class="opick__title"><b>{{ title }}</b><small v-if="hint">{{ hint }}</small></div>
        <input v-if="orders.length > 8" v-model.trim="q" class="opick__q" type="search" placeholder="Найти: номер или клиент">
        <div class="seg seg--xs opick__quick">
          <button type="button" @click="pickWork" :title="'Отметить заказы в статусах: ' + work.map((k) => statuses[k] || k).join(', ')">В работе</button>
          <button type="button" @click="set(shown.map((o) => o.id))">Все</button>
          <button type="button" :disabled="!modelValue.length" @click="set([])">Снять</button>
        </div>
      </header>
      <div v-if="orders.length" class="opick__grid">
        <button v-for="o in shown" :key="o.id" type="button" class="opick__card" :class="{ 'is-on': on(o.id) }" :aria-pressed="on(o.id)" @click="toggle(o.id)">
          <span class="opick__box" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
          <span class="opick__main"><b>№ {{ o.number }}</b><small>{{ o.items_qty }} изд.</small></span>
          <span class="opick__cl" :title="o.client_name">{{ o.client_name || 'без клиента' }}</span>
          <span class="opick__meta"><span class="pill pill--xs" :class="'pill--' + (tone[o.status] || 'gray')">{{ statuses[o.status] || o.status }}</span><small v-if="o.jobs" class="opick__warn" :title="'Заказ уже в задании ' + o.jobs">уже в {{ o.jobs }}</small></span>
        </button>
      </div>
      <p v-else class="muted small">Заказов пока нет — они появятся здесь, когда в «Заказах» будут изделия.</p>
      <slot></slot>
      <footer class="opick__foot">
        <span class="opick__sel" :class="{ 'is-empty': !modelValue.length }">{{ selText }}</span>
        <slot name="foot"></slot>
        <button type="button" class="btn" :disabled="!modelValue.length || busy" @click="$emit('run')">{{ busy ? 'Считаем…' : action }} <span aria-hidden="true">→</span></button>
      </footer>
    </section>
  `,
  setup(props, { emit }) {
    const q = ref('');
    const shown = computed(() => {
      const s = q.value.toLowerCase();
      return s ? props.orders.filter((o) => (o.number + ' ' + (o.client_name || '')).toLowerCase().includes(s)) : props.orders;
    });
    const on = (id) => props.modelValue.includes(id);
    const set = (ids) => emit('update:modelValue', ids);
    const toggle = (id) => set(on(id) ? props.modelValue.filter((x) => x !== id) : [...props.modelValue, id]);
    const pickWork = () => set(props.orders.filter((o) => props.work.includes(o.status)).map((o) => o.id));
    const plural = (n, a, b, c) => { const m = n % 100, k = n % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };
    const selText = computed(() => {
      const ids = props.modelValue;
      if (!ids.length) return 'Отметьте заказы — щелчком по карточке или кнопкой «В работе»';
      const items = props.orders.filter((o) => ids.includes(o.id)).reduce((a, o) => a + (+o.items_qty || 0), 0);
      return 'Отмечено ' + ids.length + ' ' + plural(ids.length, 'заказ', 'заказа', 'заказов') + ' · ' + items + ' ' + plural(items, 'изделие', 'изделия', 'изделий');
    });
    return { q, shown, on, set, toggle, pickWork, selText };
  },
};
