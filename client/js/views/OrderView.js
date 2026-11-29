import { ref, reactive, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { money, num, date, today, shortNo, STATUS_TONE } from '../format.js';
import WindowDrawing from '../components/WindowDrawing.js';
import ClientPicker from '../components/ClientPicker.js';
import OrderDocuments from '../components/OrderDocuments.js';
import OrderCosts from '../components/OrderCosts.js';
import ObjectProgress from '../components/ObjectProgress.js';

export default {
  name: 'OrderView',
  components: { WindowDrawing, ClientPicker, OrderDocuments, OrderCosts, ObjectProgress },
  template: `
    <p v-if="error" class="alert alert--error">{{ error }}</p>
    <div v-if="!o" class="muted">Загрузка…</div>
    <template v-else>
      <div class="order-head">
        <div class="order-head__main">
          <router-link to="/orders" class="back">← Заказы</router-link>
          <h2 class="order-head__title">
            <span :title="'Полный номер ' + o.number">Заказ № {{ shortNo(o.number) }}</span>
            <template v-if="o.client"><span class="order-head__sep">·</span><router-link :to="'/clients/' + o.client.id" class="order-head__client">{{ o.client.name }}</router-link></template>
            <small class="muted">от {{ date(o.created_at) }}</small>
          </h2>
          <div class="order-head__meta muted small">
            <a v-if="o.client?.phone" :href="'tel:' + o.client.phone">{{ o.client.phone }}</a>
            <span v-if="o.object_address">📍 {{ o.object_address }}</span>
            <span v-if="o.install_date">монтаж {{ date(o.install_date) }}</span>
            <label class="check check--sm obj-toggle" title="Объектовый заказ: учёт изготовления, отгрузок, монтажа, приёмки и брака по каждому изделию">
              <input type="checkbox" :checked="+o.is_object" @change="patch({ is_object: $event.target.checked })"> объектовый заказ</label>
          </div>
        </div>
        <div class="btn-row btn-row--tight">
          <select class="status-select" :class="'pill--' + tone[o.status]" :value="o.status" @change="patch({ status: $event.target.value })">
            <option v-for="(label, key) in statuses" :key="key" :value="key">{{ label }}</option>
          </select>
          <router-link :to="'/orders/' + o.id + '/kp'" class="btn btn--sm" :class="{ 'is-disabled': !o.items.length }">КП</router-link>
          <router-link :to="'/jobs?new=1&orders=' + o.id" class="btn btn--ghost btn--sm" :class="{ 'is-disabled': !o.items.length }">В цех</router-link>
          <router-link :to="'/cutting?orders=' + o.id" class="btn btn--ghost btn--sm" :class="{ 'is-disabled': !o.items.length }">Раскрой</router-link>
          <router-link :to="'/purchase?orders=' + o.id" class="btn btn--ghost btn--sm" :class="{ 'is-disabled': !o.items.length }">Поставщикам</router-link>
          <button class="icon-btn icon-btn--danger" title="Удалить заказ" @click="removeOrder">🗑</button>
        </div>
      </div>
      <p v-if="saved" class="toast">Сохранено</p>

      <div class="order-grid order-grid--compact">
        <div class="stack stack--tight">
          <!-- Изделия -->
          <section class="card card--tight">
            <div class="card__head">
              <h3 class="card__title">Изделия <span class="muted">({{ o.items_qty }} шт · {{ money(o.items_sum) }})</span></h3>
              <router-link :to="'/orders/' + o.id + '/items/new'" class="btn btn--sm">+ Изделие</router-link>
            </div>
            <p v-if="!o.items.length" class="muted empty">В заказе пока нет изделий. Нажмите «+ Изделие» — откроется конструктор.</p>
            <div class="items">
              <article v-for="(it, i) in o.items" :key="it.id" class="item item--compact">
                <router-link :to="'/orders/' + o.id + '/items/' + it.id" class="item__thumb">
                  <window-drawing v-if="it.snapshot" :geometry="it.snapshot.geometry" compact/>
                </router-link>
                <div class="item__body">
                  <div class="item__title"><b>{{ i + 1 }}. {{ it.name }}</b>
                    <span class="muted small" v-if="it.snapshot?.description?.size">{{ it.snapshot.description.size }}</span>
                    <span v-if="it.snapshot?.warnings?.length" class="pill pill--amber" :title="it.snapshot.warnings.join('\\n')">⚠ {{ it.snapshot.warnings.length }}</span></div>
                  <dl v-if="it.snapshot" class="specs specs--compact">
                    <template v-for="(label, k) in DESC" :key="k"><template v-if="k !== 'size' && it.snapshot.description[k] && (k !== 'weight' || show.weight) && (k !== 'thermal' || show.thermal)"><dt>{{ label }}</dt><dd>{{ it.snapshot.description[k] }}</dd></template></template>
                  </dl>
                </div>
                <div class="item__price">
                  <b>{{ money(it.total_price) }}</b>
                  <small class="muted">{{ it.quantity }} × {{ money(it.total_price / it.quantity) }}</small>
                  <small class="muted">себест. {{ money(it.total_cost) }}</small>
                  <div class="btn-row btn-row--tight">
                    <router-link :to="'/orders/' + o.id + '/items/' + it.id" class="icon-btn" title="Изменить">✎</router-link>
                    <button class="icon-btn" title="Копия" @click="duplicate(it)">⧉</button>
                    <button class="icon-btn icon-btn--danger" title="Удалить" @click="removeItem(it)">✕</button>
                  </div>
                </div>
              </article>
            </div>
          </section>

          <object-progress v-if="+o.is_object && o.items.length" :order="o" :stages="stages" @update="apply"/>
          <order-costs :order="o" :kinds="costKinds" :risk-pct="riskDefault || 3" @update="apply"/>
        </div>

        <div class="stack stack--tight">
          <!-- Итоги -->
          <section class="card card--tight totals-card">
            <div class="totals__row"><span>Изделия</span><b>{{ money(o.items_sum) }}</b></div>
            <div v-if="sections.install > 0 || sections.glass > 0" class="breakdown breakdown--order">
              <div v-for="(label, key) in SECTIONS" :key="key" v-show="sections[key] > 0" class="breakdown__row"><span>в т.ч. {{ label }}</span><span></span><b>{{ money(sections[key]) }}</b></div>
            </div>
            <div class="totals__grid">
              <label>Скидка, %<input class="inline-num" type="number" min="0" max="100" step="0.5" :value="+o.discount_pct" @change="patch({ discount_pct: $event.target.value })"></label>
              <label>Доп. услуги<input class="inline-num" type="number" min="0" step="100" :value="+o.extra_price" @change="patch({ extra_price: $event.target.value })"></label>
            </div>
            <div class="totals__row muted small" v-if="o.discount > 0"><span>Скидка</span><span>− {{ money(o.discount) }}</span></div>
            <input v-if="+o.extra_price > 0" class="inline-text" :value="o.extra_note" placeholder="Что входит: доставка, демонтаж…" @change="patch({ extra_note: $event.target.value })">
            <div class="totals__row muted small" v-if="o.costs_bill > 0"><span>Доп. расходы в цене</span><span>+ {{ money(o.costs_bill) }}</span></div>
            <div class="totals__row totals__row--price"><span>Итого</span><b>{{ money(o.total) }}</b></div>
            <div class="totals__row"><span>Оплачено
                <button class="link-btn" @click="payOpen = !payOpen">{{ payOpen ? 'скрыть' : '+ внести' }}</button></span><b class="text-ok">{{ money(o.paid) }}</b></div>
            <ul v-if="o.payments.length" class="pay-list">
              <li v-for="p in o.payments" :key="p.id">
                <span>{{ date(p.paid_at) }} · {{ payMethods[p.method] || p.method }}<small v-if="p.note" class="muted"> · {{ p.note }}</small></span>
                <b>{{ money(p.amount) }}</b>
                <button class="icon-btn icon-btn--danger icon-btn--xs" title="Удалить оплату" @click="removePayment(p)">✕</button>
              </li>
            </ul>
            <form v-if="payOpen" class="pay-pop" @submit.prevent="addPayment">
              <div class="pay-pop__quick" v-if="o.debt > 0">
                <button type="button" class="chip" v-if="o.paid < o.total * 0.7" @click="pay.amount = Math.round(o.total * 0.7 - o.paid)">70%</button>
                <button type="button" class="chip" @click="pay.amount = Math.round(o.debt)">весь остаток</button>
              </div>
              <input type="number" step="any" v-model.number="pay.amount" placeholder="Сумма, ₸" class="pay-pop__sum">
              <select v-model="pay.method" title="Способ"><option v-for="(l, k) in payMethods" :key="k" :value="k">{{ l }}</option></select>
              <input type="date" v-model="pay.paid_at" title="Дата">
              <input v-model.trim="pay.note" placeholder="Комментарий" class="pay-pop__note">
              <button class="btn btn--sm pay-pop__go" :disabled="!pay.amount">Внести оплату</button>
            </form>
            <div class="totals__row totals__row--main"><span>Долг</span><b :class="{ 'text-danger': o.debt > 0 }">{{ money(o.debt) }}</b></div>
            <div class="progress"><i :style="{ width: paidPct + '%' }"></i></div>
            <!-- Экономика заказа: что остаётся после всех расходов и налога -->
            <div class="econ">
              <div><span>Себестоимость изделий</span><span>− {{ money(o.items_cost) }}</span></div>
              <div v-if="o.costs_bill > 0"><span>Доп. расходы (в цене)</span><span>− {{ money(o.costs_bill) }}</span></div>
              <div v-if="o.costs_own > 0"><span>Наши доп. расходы, риски</span><span>− {{ money(o.costs_own) }}</span></div>
              <div><span>Налог <input class="econ__tax" type="number" step="0.5" min="0" max="50" :value="o.tax_pct ?? ''" :placeholder="taxDefault"
                  title="Налог с выручки, %. Пусто — по умолчанию из «Компания и КП»" @change="patch({ tax_pct: $event.target.value })"> %</span><span>− {{ money(o.tax) }}</span></div>
              <div class="econ__profit"><span>Прибыль</span><b :class="o.profit < 0 ? 'text-danger' : 'text-ok'">{{ money(o.profit) }} <small>{{ num(profitPct, 1) }}%</small></b></div>
            </div>
          </section>

          <order-documents :order="o" @changed="load"/>

          <!-- Клиент, объект, сроки — одной карточкой -->
          <section class="card card--tight">
            <div class="card__head"><h3 class="card__title">Клиент и объект</h3>
              <button class="btn btn--ghost btn--xs" @click="pickClient = !pickClient">{{ o.client ? 'Сменить клиента' : 'Выбрать клиента' }}</button></div>
            <client-picker v-if="pickClient" @pick="setClient" @cancel="pickClient = false"/>
            <div v-else-if="o.client" class="client-box client-box--compact">
              <router-link :to="'/clients/' + o.client.id"><b>{{ o.client.name }}</b></router-link>
              <span class="muted small">{{ [o.client.contact_person, o.client.phone, o.client.email].filter(Boolean).join(' · ') }}</span>
            </div>
            <button v-else type="button" class="client-empty" @click="pickClient = true">👤 Контрагент не выбран — нажмите, чтобы найти или создать</button>
            <div class="mini-form">
              <label class="mini-form__wide">Адрес объекта<input :value="o.object_address" @change="patch({ object_address: $event.target.value })"></label>
              <label>Замер<input type="date" :value="o.measure_date" @change="patch({ measure_date: $event.target.value })"></label>
              <label>Монтаж<input type="date" :value="o.install_date" @change="patch({ install_date: $event.target.value })"></label>
              <label class="mini-form__wide">Менеджер<input :value="o.manager" @change="patch({ manager: $event.target.value })"></label>
            </div>
            <details class="fold" :open="!!o.notes">
              <summary>Заметки <small>{{ o.notes ? 'есть' : 'нет' }}</small></summary>
              <textarea rows="3" :value="o.notes" @change="patch({ notes: $event.target.value })"></textarea>
            </details>
          </section>
        </div>
      </div>
    </template>
  `,
  setup() {
    const route = useRoute();
    const router = useRouter();
    const o = ref(null);
    const statuses = ref({});
    const payMethods = ref({});
    const show = reactive({ weight: false, thermal: false });
    const costKinds = ref({});
    const stages = ref({});
    const taxDefault = ref(0);
    const riskDefault = ref(0);
    const error = ref('');
    const saved = ref(false);
    const pickClient = ref(false);
    const payOpen = ref(false);
    const pay = reactive({ paid_at: today(), method: 'cash', amount: null, note: '' });
    const id = route.params.id;

    const paidPct = computed(() => (o.value?.total > 0 ? Math.min(100, (o.value.paid / o.value.total) * 100) : 0));
    /** Сумма по разделам (изделие, стеклопакеты, сборка, монтаж) — из сохранённых расчётов позиций, по цене. */
    const sections = computed(() => {
      const out = { product: 0, glass: 0, assembly: 0, install: 0 };
      for (const it of o.value?.items || []) {
        for (const [k, v] of Object.entries(it.snapshot?.totals?.breakdown || {})) out[k] += +v.price_total || 0;
      }
      return out;
    });
    const profitPct = computed(() => (o.value?.total > 0 ? (o.value.profit / o.value.total) * 100 : 0));
    const marginPct = computed(() => (o.value?.total > 0 ? (o.value.margin / o.value.total) * 100 : 0));

    const apply = (r) => {
      o.value = r.data;
      statuses.value = r.statuses;
      payMethods.value = r.pay_methods;
      show.weight = !!r.show_weight;
      show.thermal = !!r.show_thermal;
      costKinds.value = r.cost_kinds || {};
      stages.value = r.stages || {};
      taxDefault.value = r.tax_default ?? 0;
      riskDefault.value = r.risk_default ?? 0;
    };
    const run = async (fn, flash = true) => {
      error.value = '';
      try {
        apply(await fn());
        if (flash) {
          saved.value = true;
          setTimeout(() => (saved.value = false), 1200);
        }
      } catch (e) {
        error.value = e.errors ? Object.values(e.errors).join('; ') : e.message;
      }
    };

    const load = () => run(() => api.order(id), false);
    const patch = (data) => run(() => api.updateOrder(id, data));
    const setClient = (c) => { pickClient.value = false; patch({ client_id: c.id, ...(o.value.object_address ? {} : { object_address: c.address || '' }) }); };

    async function addPayment() {
      await run(() => api.addPayment(id, pay));
      if (!error.value) { Object.assign(pay, { amount: null, note: '' }); payOpen.value = false; }
    }
    const removePayment = (p) => confirm(`Удалить оплату ${money(p.amount)}?`) && run(() => api.deletePayment(p.id));
    async function duplicate(it) {
      await api.duplicateCalculation(it.id);
      load();
    }
    async function removeItem(it) {
      if (!confirm(`Удалить изделие «${it.name}»?`)) return;
      await api.deleteCalculation(it.id);
      load();
    }
    async function removeOrder() {
      if (!confirm(`Удалить заказ № ${o.value.number} вместе с изделиями и оплатами?`)) return;
      await api.deleteOrder(id);
      router.push('/orders');
    }

    onMounted(load);
    return {
      o, show, statuses, payMethods, costKinds, stages, taxDefault, riskDefault, profitPct, apply, error, saved, pickClient, payOpen, pay, paidPct, marginPct, sections, SECTIONS,
      load, patch, setClient, addPayment, removePayment, duplicate, removeItem, removeOrder,
      money, num, date, shortNo, tone: STATUS_TONE, DESC,
    };
  },
};

export const SECTIONS = { product: 'изделия', glass: 'стеклопакеты и остекление', assembly: 'сборка', install: 'монтаж' };

export const DESC = {
  size: 'Размер', system: 'Профиль', glass: 'Стеклопакет', hardware: 'Фурнитура',
  color: 'Цвет', opening: 'Открывание', extras: 'Дополнительно', thermal: 'Теплозащита', weight: 'Масса',
};
