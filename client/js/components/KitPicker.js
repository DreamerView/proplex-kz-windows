import { ref, reactive, computed } from 'vue';
import { money, num } from '../format.js';

/** Количество: «1,5» → 1.5; пусто или не число — 0. */
export const qtyNum = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
/** Шаг количества по единице: штуки — 1, метры и прочее — тоже 1 (дробное можно вписать). */
export const qtyText = (v) => num(v, +v % 1 ? (Math.round(+v * 10) === +v * 10 ? 1 : 2) : 0);

/**
 * Выбор товаров для комплектации (пена, ленты, анкеры, ручки, откосы…): поиск, группы, количество кнопками − / +,
 * цена за единицу и сумма. «Добавить» → событие add({ article_id, qty }). Товары и цены — с сервера (catalog).
 * В заказе уже есть — показано «в заказе: N».
 */
export default {
  name: 'KitPicker',
  props: {
    catalog: { type: Array, default: () => [] },
    /** Строки комплектации заказа — чтобы показать «в заказе: N». */
    lines: { type: Array, default: () => [] },
    loading: Boolean,
    busy: Boolean,
  },
  emits: ['add', 'close'],
  template: `
    <div class="kpk">
      <div class="kpk__bar">
        <input v-model.trim="q" type="search" class="kpk__q" placeholder="Найти: пена, лента, анкер…" aria-label="Найти товар">
        <button type="button" class="dlr-ib" title="Закрыть выбор" aria-label="Закрыть выбор" @click="$emit('close')">×</button>
      </div>
      <p v-if="loading" class="muted">Загрузка…</p>
      <p v-else-if="!catalog.length" class="muted">Товаров для комплектации пока нет — завод их ещё не открыл. Спросите менеджера.</p>
      <p v-else-if="!groups.length" class="muted">Ничего не нашлось.</p>
      <div v-for="g in groups" :key="g.t" class="kpk__grp">
        <div class="kpk__gt">{{ g.t }} <small>{{ g.list.length }}</small></div>
        <div v-for="a in g.list" :key="a.id" class="kpk__row" :class="{ 'is-in': inOrder(a.id) > 0 }">
          <div class="kpk__name"><b>{{ a.name }}</b>
            <small><template v-if="a.sku">{{ a.sku }} · </template>{{ money(a.price) }} за {{ a.unit || 'шт' }}<template v-if="inOrder(a.id) > 0"> · в заказе: {{ qtyText(inOrder(a.id)) }} {{ a.unit || 'шт' }}</template></small></div>
          <div class="kpk__step" role="group" :aria-label="'Количество: ' + a.name">
            <button type="button" class="kpk__pm" aria-label="Меньше" :disabled="qty(a) <= 1" @click="setQty(a, qty(a) - 1)">−</button>
            <input type="number" inputmode="decimal" min="0" step="any" :value="qty(a)" :aria-label="'Сколько: ' + a.name" @focus="$event.target.select()" @change="setQty(a, $event.target.value)">
            <button type="button" class="kpk__pm" aria-label="Больше" @click="setQty(a, qty(a) + 1)">+</button>
          </div>
          <b class="kpk__sum">{{ money(qty(a) * a.price) }}</b>
          <button type="button" class="btn btn--sm kpk__add" :disabled="busy || !(qty(a) > 0)" @click="add(a)">Добавить</button>
        </div>
      </div>
    </div>
  `,
  setup(props, { emit }) {
    const q = ref('');
    const qtys = reactive({});
    const qty = (a) => (qtys[a.id] ?? 1);
    const setQty = (a, v) => { const n = Math.round(qtyNum(v) * 1000) / 1000; qtys[a.id] = n > 0 ? n : 1; };
    const inOrder = (id) => props.lines.filter((l) => l.article_id === id).reduce((s, l) => s + (+l.qty || 0), 0);
    /** Группы товаров (как в номенклатуре), по поиску — артикул или название. */
    const groups = computed(() => {
      const s = q.value.toLowerCase();
      const out = new Map();
      for (const a of props.catalog) {
        if (s && ![a.name, a.sku, a.category].some((x) => String(x || '').toLowerCase().includes(s))) continue;
        const k = a.category || 'Прочее';
        if (!out.has(k)) out.set(k, []);
        out.get(k).push(a);
      }
      return [...out].map(([t, list]) => ({ t, list }));
    });
    function add(a) {
      emit('add', { article_id: a.id, qty: qty(a) });
      qtys[a.id] = 1;
    }
    return { q, groups, qty, setQty, inOrder, add, money, qtyText };
  },
};
