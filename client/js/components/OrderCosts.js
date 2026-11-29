import { reactive } from 'vue';
import { api } from '../api.js';
import { money } from '../format.js';

/**
 * Доп. расходы заказа: доставка, разгрузка, брак, переделка, риски, налоги…
 * «В цене» — добавляется к сумме для клиента; «наш» — расход фирмы (уменьшает прибыль).
 * Сумма — количество × цена или процент от суммы заказа.
 */
export default {
  name: 'OrderCosts',
  props: { order: { type: Object, required: true }, kinds: { type: Object, default: () => ({}) }, riskPct: { type: Number, default: 3 } },
  emits: ['update'],
  template: `
    <section class="card card--tight costs-card">
      <div class="card__head">
        <h3 class="card__title">Доп. расходы и риски
          <span class="muted small" v-if="order.costs.length">в цене {{ money(order.costs_bill) }} · наши {{ money(order.costs_own) }}</span></h3>
      </div>
      <div class="costs-quick">
        <button v-for="(k, key) in kinds" :key="key" type="button" class="chip" @click="add(key)" :title="k[2] ? 'По умолчанию — в цене для клиента' : 'По умолчанию — наш расход'">{{ k[1] }} {{ k[0] }}</button>
      </div>
      <table v-if="order.costs.length" class="table table--dense costs-table">
        <colgroup><col><col style="width: 150px"><col style="width: 100px"><col style="width: 92px"><col style="width: 26px"></colgroup>
        <tbody>
          <tr v-for="c in order.costs" :key="c.id" :class="{ 'is-own': !+c.billable }">
            <td>
              <div class="costs-name"><span class="costs-ico">{{ kinds[c.kind]?.[1] || '•' }}</span>
                <input :value="c.name" @change="save(c, { name: $event.target.value })"></div>
              <input class="costs-note" :value="c.note" placeholder="примечание, дата, кто" @change="save(c, { note: $event.target.value })">
            </td>
            <td>
              <div v-if="c.pct !== null" class="costs-calc">
                <input type="number" step="0.1" min="0" :value="+c.pct" @change="save(c, { pct: $event.target.value })"><span>% от заказа</span>
                <button type="button" class="link-btn" title="Считать суммой" @click="save(c, { pct: null, qty: 1, price: c.sum })">₸</button>
              </div>
              <div v-else class="costs-calc">
                <input type="number" step="any" min="0" :value="+c.qty" @change="save(c, { qty: $event.target.value })" title="Количество"><span>×</span>
                <input type="number" step="any" min="0" :value="+c.price" @change="save(c, { price: $event.target.value })" title="Цена">
                <button type="button" class="link-btn" title="Считать процентом от суммы заказа" @click="save(c, { pct: riskPct })">%</button>
              </div>
            </td>
            <td class="r"><b>{{ money(c.sum) }}</b></td>
            <td>
              <button type="button" class="costs-who" :class="+c.billable ? 'is-bill' : 'is-own'" @click="save(c, { billable: !+c.billable })"
                      :title="+c.billable ? 'Добавлено к сумме заказа для клиента. Нажмите — сделать нашим расходом' : 'Наш расход: уменьшает прибыль. Нажмите — добавить в цену клиенту'">
                {{ +c.billable ? 'в цене' : 'наш' }}</button>
            </td>
            <td><button class="icon-btn icon-btn--danger icon-btn--xs" title="Удалить" @click="remove(c)">✕</button></td>
          </tr>
        </tbody>
      </table>
      <p v-else class="muted small">Нажмите вид расхода выше — добавится строка. «В цене» увеличивает сумму заказа, «наш» — уменьшает прибыль.</p>
      <p v-if="st.err" class="alert alert--error">{{ st.err }}</p>
    </section>
  `,
  setup(props, { emit }) {
    const st = reactive({ err: '' });
    const run = async (fn) => {
      st.err = '';
      try { emit('update', await fn()); } catch (e) { st.err = e.errors ? Object.values(e.errors).join('; ') : e.message; }
    };
    const add = (kind) => run(() => api.addCost(props.order.id, {
      kind, qty: 1, price: 0, ...(kind === 'risk' ? { pct: props.riskPct || 3 } : {}), cost_date: new Date().toISOString().slice(0, 10),
    }));
    const save = (c, data) => run(() => api.updateCost(c.id, data));
    const remove = (c) => confirm(`Удалить «${c.name}»?`) && run(() => api.deleteCost(c.id));
    return { st, add, save, remove, money };
  },
};
