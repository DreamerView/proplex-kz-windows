import { reactive, computed } from 'vue';
import { api } from '../api.js';
import { val } from '../val.js';
import { money, today } from '../format.js';
import Ico, { closeDd } from './Ico.js';

/**
 * Доп. расходы заказа: доставка, разгрузка, брак, переделка, риски, налоги…
 * «В цене» — добавляется к сумме для клиента; «наш» — расход фирмы (уменьшает прибыль).
 * Сумма — количество × цена или процент от суммы заказа. Виды — одним меню «+ Расход» (по умолчанию в цене / наши).
 */
export default {
  name: 'OrderCosts',
  components: { Ico },
  directives: { val },
  props: { order: { type: Object, required: true }, kinds: { type: Object, default: () => ({}) }, riskPct: { type: Number, default: 3 }, readonly: Boolean },
  emits: ['update'],
  template: `
    <section class="ov-sec ov-costs">
      <div class="ov-sec__head">
        <h3 class="ov-h">Доп. расходы
          <small v-if="list.length">в цене {{ money(billShown) }} · наши {{ money(order.costs_own) }}</small><small v-else>нет</small></h3>
        <span class="ov-sp"></span>
        <details v-if="!readonly" class="ov-dd ov-dd--end">
          <summary class="ov-add ov-add--quiet"><ico n="plus"/>Расход</summary>
          <div class="ov-menu ov-menu--kinds">
            <template v-for="g in groups" :key="g.t"><b class="ov-menu__group">{{ g.t }}</b>
              <button v-for="key in g.keys" :key="key" type="button" @click="closeDd($event); add(key)">{{ kinds[key][0] }}</button></template>
          </div>
        </details>
      </div>
      <fieldset v-if="list.length" class="ov-costlist" :disabled="readonly">
        <div v-for="c in list" :key="c.id" class="ov-cost" :class="{ 'is-own': !+c.billable }" :title="off(c) ? LOCK_TIP : null">
          <input class="ov-in ov-cost__name" v-val="c.name" :title="c.name" :disabled="off(c)" @change="save(c, { name: $event.target.value })">
          <input class="ov-in ov-cost__note" v-val="c.note" placeholder="примечание" :disabled="off(c)" @change="save(c, { note: $event.target.value })">
          <span v-if="c.pct !== null" class="ov-cost__calc">
            <input class="ov-in ov-in--num" type="number" step="0.1" min="0" v-val="+c.pct" title="Процент от суммы заказа" :disabled="off(c)" @change="save(c, { pct: $event.target.value })"><span>% от заказа</span>
            <button type="button" class="ov-link" title="Считать суммой" :disabled="off(c)" @click="save(c, { pct: null, qty: 1, price: c.sum })">₸</button>
          </span>
          <span v-else class="ov-cost__calc">
            <input class="ov-in ov-in--num" type="number" step="any" min="0" v-val="+c.qty" title="Количество" :disabled="off(c)" @change="save(c, { qty: $event.target.value })"><span>×</span>
            <input class="ov-in ov-in--num" type="number" step="any" min="0" v-val="+c.price" title="Цена" :disabled="off(c)" @change="save(c, { price: $event.target.value })">
            <button type="button" class="ov-link" title="Считать процентом от суммы заказа" :disabled="off(c)" @click="save(c, { pct: riskPct })">%</button>
          </span>
          <b class="ov-num">{{ money(c.sum) }}</b>
          <!-- под замком «в цене» ↔ «наш» не переключается: меняется сумма заказа -->
          <button type="button" class="ov-who" :class="+c.billable ? 'is-bill' : 'is-own'" :disabled="locked" @click="save(c, { billable: !+c.billable })"
                  :title="locked ? LOCK_TIP : +c.billable ? 'Добавлено к сумме заказа для клиента. Нажмите — сделать нашим расходом' : 'Наш расход: уменьшает прибыль. Нажмите — добавить в цену клиенту'">{{ +c.billable ? 'в цене' : 'наш' }}</button>
          <button v-if="!readonly && !off(c)" type="button" class="ov-ib ov-ib--xs ov-ib--danger ov-cost__x" title="Удалить" @click="remove(c)"><ico n="x"/></button>
        </div>
      </fieldset>
      <p v-if="st.err" class="alert alert--error">{{ st.err }}</p>
    </section>
  `,
  setup(props, { emit }) {
    const st = reactive({ err: '' });
    const run = async (fn) => {
      st.err = '';
      // errors часто пустой объект — тогда текст ошибки (например, отказ из-за замка заказа)
      try { emit('update', await fn()); } catch (e) { st.err = e.errors && Object.keys(e.errors).length ? Object.values(e.errors).join('; ') : e.message; }
    };
    const add = (kind) => run(() => api.addCost(props.order.id, {
      kind, qty: 1, price: 0, ...(kind === 'risk' ? { pct: props.riskPct || 3 } : {}), cost_date: today(),
    }));
    const save = (c, data) => run(() => api.updateCost(c.id, data));
    const remove = (c) => confirm(`Удалить «${c.name}»?`) && run(() => api.deleteCost(c.id));
    // Заказ под замком: расходы «в цене клиенту» (входят в сумму заказа) не меняются; наши — можно
    const LOCK_TIP = 'Заказ закрыт замком — расходы в цене клиенту не меняются';
    const locked = computed(() => !!props.order?.locked_at);
    const off = (c) => locked.value && !!+c.billable;
    /** Меню видов: сначала те, что обычно в цене клиенту, потом наши расходы (эмодзи с сервера не показываем). Под замком — только наши. */
    // Комплектация (kind = kit) — своим блоком «Комплектация» в заказе: здесь её нет ни в списке, ни в меню, ни в сумме «в цене»
    const list = computed(() => (props.order.costs || []).filter((c) => c.kind !== 'kit'));
    const billShown = computed(() => Math.max(0, (+props.order.costs_bill || 0) - (+props.order.kit_summary?.sum || 0)));
    const groups = computed(() => {
      const keys = Object.keys(props.kinds || {}).filter((k) => k !== 'kit');
      return [
        { t: 'Обычно в цене клиенту', keys: locked.value ? [] : keys.filter((k) => props.kinds[k][2]) },
        { t: 'Наши расходы', keys: keys.filter((k) => !props.kinds[k][2]) },
      ].filter((g) => g.keys.length);
    });
    return { st, add, save, remove, money, groups, list, billShown, closeDd, LOCK_TIP, locked, off };
  },
};
