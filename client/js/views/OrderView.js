import { ref, reactive, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { can } from '../auth.js';
import { money, num, date, today, shortNo, STATUS_TONE } from '../format.js';
import WindowDrawing from '../components/WindowDrawing.js';
import ClientPicker from '../components/ClientPicker.js';
import OrderDocuments from '../components/OrderDocuments.js';
import OrderCosts from '../components/OrderCosts.js';
import ObjectProgress from '../components/ObjectProgress.js';
import StageBar from '../components/StageBar.js';

export default {
  name: 'OrderView',
  components: { WindowDrawing, ClientPicker, OrderDocuments, OrderCosts, ObjectProgress, StageBar },
  template: `
    <p v-if="error" class="alert alert--error">{{ error }}</p>
    <div v-if="!o" class="muted">Загрузка…</div>
    <template v-else>
      <!-- Шапка заказа: кто, где, когда и деньги — одним взглядом -->
      <header class="ohero">
        <div class="ohero__top">
          <div class="ohero__id">
            <router-link to="/orders" class="back">← Заказы</router-link>
            <h2 class="ohero__title">
              <span :title="'Полный номер ' + o.number">Заказ № {{ shortNo(o.number) }}</span>
              <small class="muted">от {{ date(o.created_at) }}</small>
              <span class="pill ohero__status" :class="'pill--' + tone[o.status]">{{ statuses[o.status] || o.status }}</span>
            </h2>
            <div class="ohero__who">
              <router-link v-if="o.client" :to="'/clients/' + o.client.id" class="ohero__client"><span class="ohero__ava">{{ initials(o.client.name) }}</span>{{ o.client.name }}</router-link>
              <button v-else type="button" class="link-btn" @click="pickClient = true; scrollTo('.oclient')">👤 выбрать клиента</button>
              <a v-if="o.client?.phone" :href="'tel:' + o.client.phone" class="ohero__chip">📞 {{ o.client.phone }}</a>
              <span v-if="o.object_address" class="ohero__chip">📍 {{ o.object_address }}</span>
              <span v-if="o.manager" class="ohero__chip" title="Ответственный">👷 {{ o.manager }}</span>
              <label class="check check--sm obj-toggle" title="Объектовый заказ: учёт изготовления, отгрузок, монтажа, приёмки и брака по каждому изделию">
                <input type="checkbox" :checked="+o.is_object" @change="patch({ is_object: $event.target.checked })"> объектовый заказ</label>
            </div>
          </div>
          <div class="ohero__acts">
            <div class="btn-row btn-row--tight">
              <select class="status-select" :class="'pill--' + tone[o.status]" :value="o.status" title="Статус заказа" @change="patch({ status: $event.target.value })">
                <option v-for="(label, key) in statuses" :key="key" :value="key">{{ label }}</option>
              </select>
              <!-- Следующий шаг по статусу — главная кнопка -->
              <button v-if="next" type="button" class="btn btn--sm next-step" :title="next.hint" @click="next.go()">{{ next.label }} →</button>
            </div>
            <div class="btn-row btn-row--tight ohero__links">
              <router-link :to="'/orders/' + o.id + '/kp'" class="btn btn--ghost btn--xs" :class="{ 'is-disabled': !o.items.length }">📄 КП</router-link>
              <router-link :to="'/jobs?new=1&orders=' + o.id" class="btn btn--ghost btn--xs" :class="{ 'is-disabled': !o.items.length }">🏭 В цех</router-link>
              <router-link :to="'/cutting?orders=' + o.id" class="btn btn--ghost btn--xs" :class="{ 'is-disabled': !o.items.length }">✂ Раскрой</router-link>
              <router-link :to="'/cutting/glass?orders=' + o.id" class="btn btn--ghost btn--xs" :class="{ 'is-disabled': !o.items.length }" title="Раскрой стекла стеклопакетов по листам">▭ Стекло</router-link>
              <router-link :to="'/purchase?orders=' + o.id" class="btn btn--ghost btn--xs" :class="{ 'is-disabled': !o.items.length }">🚚 Поставщикам</router-link>
              <button class="icon-btn icon-btn--danger" title="Удалить заказ" @click="removeOrder">🗑</button>
            </div>
          </div>
        </div>
        <div class="okpi">
          <div class="okpi__t okpi__t--sum"><span>Сумма заказа</span><b>{{ money(o.total) }}</b><small>{{ num(o.items_qty, 0) }} шт<template v-if="area > 0"> · {{ num(area, 2) }} м²</template></small></div>
          <button type="button" class="okpi__t okpi__t--paid" title="Внести оплату" @click="payOpen = true; scrollTo('.totals-card')">
            <span>Оплачено</span><b>{{ money(o.paid) }}</b>
            <div class="progress progress--thin"><i :style="{ width: paidPct + '%' }"></i></div><small>{{ num(paidPct, 0) }}% от суммы</small></button>
          <div class="okpi__t" :class="o.debt > 0 ? 'okpi__t--debt' : 'okpi__t--ok'"><span>{{ o.debt > 0 ? 'Долг клиента' : 'Долга нет' }}</span><b>{{ money(Math.max(0, o.debt)) }}</b>
            <small v-if="o.debt < 0">переплата {{ money(-o.debt) }}</small><small v-else-if="o.debt > 0 && o.total > 0">осталось {{ num(100 - paidPct, 0) }}%</small></div>
          <div class="okpi__t"><span>Замер</span><b>{{ o.measure_date ? date(o.measure_date) : '—' }}</b><small>{{ when(o.measure_date) }}</small></div>
          <div class="okpi__t" :class="{ 'okpi__t--soon': soon(o.install_date) }"><span>Монтаж</span><b>{{ o.install_date ? date(o.install_date) : '—' }}</b><small>{{ o.install_date ? when(o.install_date) : 'не назначен' }}</small></div>
          <div v-if="canCost" class="okpi__t"><span>Прибыль</span><b :class="o.profit < 0 ? 'text-danger' : 'text-ok'">{{ money(o.profit) }}</b><small>{{ num(profitPct, 1) }}% от суммы</small></div>
        </div>
      </header>
      <!-- Этапы заказа: где он сейчас и что дальше; щелчок по шагу — перевести на этот этап -->
      <stage-bar v-if="orderStages.length" class="order-stages" :stages="orderStages" :status="o.status" :label="statuses[o.status]" :editable="canEdit"
                 @pick="(st) => st !== o.status && confirm('Перевести заказ на этап «' + (statuses[st] || st) + '»?') && patch({ status: st })"/>
      <p v-if="saved" class="toast">Сохранено</p>
      <!-- Фиксация: с договора цех, раскрой и закупка считаются по зафиксированной спецификации -->
      <div v-if="o.frozen" class="frozen-bar">
        <span>🔒 Спецификация зафиксирована {{ o.frozen_at ? date(o.frozen_at) : '' }} — цех, раскрой и закупка считаются по ней; новые цены и правила справочников на заказ не влияют.</span>
        <button v-if="canEdit" type="button" class="btn btn--ghost btn--xs" :disabled="refreshing" @click="refreshSpec">↻ Обновить по текущим справочникам</button>
      </div>
      <p v-if="refreshMsg" class="alert alert--info">{{ refreshMsg }}</p>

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
                  <small v-if="canCost" class="muted">себест. {{ money(it.total_cost) }}</small>
                  <div class="btn-row btn-row--tight">
                    <router-link :to="'/orders/' + o.id + '/items/' + it.id" class="icon-btn" title="Изменить">✎</router-link>
                    <button class="icon-btn" title="Копия" @click="duplicate(it)">⧉</button>
                    <button class="icon-btn icon-btn--danger" title="Удалить" @click="removeItem(it)">✕</button>
                  </div>
                </div>
              </article>
            </div>
          </section>

          <order-documents :order="o" @changed="load"/>
          <object-progress v-if="+o.is_object && o.items.length" :order="o" :stages="stages" @update="apply"/>
          <order-costs :order="o" :kinds="costKinds" :risk-pct="riskDefault || 3" @update="apply"/>
        </div>

        <div class="stack stack--tight">
          <!-- Клиент и объект: контакты, адрес, сроки, ответственный -->
          <section class="card card--tight oclient">
            <div class="card__head"><h3 class="card__title">Клиент и объект</h3>
              <button class="btn btn--ghost btn--xs" @click="pickClient = !pickClient">{{ pickClient ? 'Отмена' : o.client ? 'Сменить' : 'Выбрать' }}</button></div>
            <client-picker v-if="pickClient" @pick="setClient" @cancel="pickClient = false"/>
            <div v-else-if="o.client" class="oclient__who">
              <span class="oclient__ava">{{ initials(o.client.name) }}</span>
              <div class="oclient__info">
                <router-link :to="'/clients/' + o.client.id"><b>{{ o.client.name }}</b></router-link>
                <small v-if="o.client.contact_person || o.client.bin_iin" class="muted">{{ [o.client.contact_person, o.client.bin_iin ? 'БИН/ИИН ' + o.client.bin_iin : ''].filter(Boolean).join(' · ') }}</small>
                <div class="oclient__links">
                  <a v-if="o.client.phone" :href="'tel:' + o.client.phone">📞 {{ o.client.phone }}</a>
                  <a v-if="o.client.phone" :href="'https://wa.me/' + digits(o.client.phone)" target="_blank" rel="noopener">WhatsApp</a>
                  <a v-if="o.client.email" :href="'mailto:' + o.client.email">✉ {{ o.client.email }}</a>
                  <span v-if="!o.client.phone && !o.client.email" class="muted small">нет телефона и e-mail — <router-link :to="'/clients/' + o.client.id">дополнить</router-link></span>
                </div>
              </div>
            </div>
            <button v-else type="button" class="client-empty" @click="pickClient = true">👤 Контрагент не выбран — нажмите, чтобы найти или создать</button>
            <div class="oclient__obj">
              <label class="oclient__addr"><span>📍 Адрес объекта</span><input :value="o.object_address" placeholder="улица, дом, квартира, этаж" @change="patch({ object_address: $event.target.value })"></label>
              <label><span>📐 Замер</span><input type="date" :value="o.measure_date" @change="patch({ measure_date: $event.target.value })"></label>
              <label><span>🔧 Монтаж</span><input type="date" :value="o.install_date" @change="patch({ install_date: $event.target.value })"></label>
              <label v-if="team.length" class="oclient__addr"><span>👷 Ответственный</span>
                <select :value="o.manager_id || ''" @change="patch({ manager_id: +$event.target.value || null })">
                  <option value="">—</option><option v-for="u in team" :key="u.id" :value="u.id">{{ u.name }}</option></select></label>
              <label v-else class="oclient__addr"><span>👷 Менеджер</span><input :value="o.manager" @change="patch({ manager: $event.target.value })"></label>
            </div>
            <details class="fold" :open="!!o.notes">
              <summary>Заметки <small>{{ o.notes ? 'есть' : 'нет' }}</small></summary>
              <textarea rows="3" :value="o.notes" placeholder="подъезд, домофон, особенности проёмов…" @change="patch({ notes: $event.target.value })"></textarea>
            </details>
          </section>
          <!-- Смета и оплата -->
          <section class="card card--tight totals-card">
            <div class="card__head"><h3 class="card__title">Смета и оплата</h3><span class="pill" :class="o.debt > 0 ? 'pill--amber' : 'pill--green'">{{ o.debt > 0 ? 'долг ' + money(o.debt) : 'оплачено' }}</span></div>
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
            <div v-if="canCost" class="econ">
              <div><span>Себестоимость изделий</span><span>− {{ money(o.items_cost) }}</span></div>
              <div v-if="o.costs_bill > 0"><span>Доп. расходы (в цене)</span><span>− {{ money(o.costs_bill) }}</span></div>
              <div v-if="o.costs_own > 0"><span>Наши доп. расходы, риски</span><span>− {{ money(o.costs_own) }}</span></div>
              <div><span>Налог <input class="econ__tax" type="number" step="0.5" min="0" max="50" :value="o.tax_pct ?? ''" :placeholder="taxDefault"
                  title="Налог с выручки, %. Пусто — по умолчанию из «Компания и КП»" @change="patch({ tax_pct: $event.target.value })"> %</span><span>− {{ money(o.tax) }}</span></div>
              <div class="econ__profit"><span>Прибыль</span><b :class="o.profit < 0 ? 'text-danger' : 'text-ok'">{{ money(o.profit) }} <small>{{ num(profitPct, 1) }}%</small></b></div>
            </div>
          </section>


          <!-- История заказа: статусы, оплаты, документы, позиции, фиксация — кто и когда -->
          <section class="card order-hist">
            <details class="fold" @toggle="$event.target.open && loadHistory()">
              <summary>История заказа <small>{{ history ? history.length : '' }}</small></summary>
              <ul class="order-hist__list">
                <li v-for="e in history || []" :key="e.id"><span class="muted small">{{ e.created_at.slice(0, 16) }} · {{ e.user_name || 'программа' }}</span><span>{{ e.summary }}</span></li>
                <li v-if="history && !history.length" class="muted small">Пока пусто.</li>
              </ul>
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
    const orderStages = ref([]);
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
    /** Площадь изделий заказа, м². */
    const area = computed(() => (o.value?.items || []).reduce((t, it) => t + (+it.snapshot?.totals?.area_m2 || 0) * (+it.quantity || 1), 0));
    const initials = (n) => String(n || '').replace(/^(ТОО|ИП|АО|ООО|ТДО)\s+/i, '').replace(/[«»"]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
    const digits = (p) => String(p || '').replace(/\D/g, '').replace(/^8(?=\d{10}$)/, '7');
    /** Через сколько дней дата (или сколько прошло). */
    const days = (d) => (d ? Math.round((new Date(d + 'T00:00:00') - new Date(today() + 'T00:00:00')) / 86400000) : null);
    const when = (d) => {
      const n = days(d);
      if (n === null) return 'не назначен';
      if (n === 0) return 'сегодня';
      if (n === 1) return 'завтра';
      if (n === -1) return 'вчера';
      return n > 0 ? 'через ' + n + ' дн.' : Math.abs(n) + ' дн. назад';
    };
    const soon = (d) => { const n = days(d); return n !== null && n >= 0 && n <= 3; };
    const profitPct = computed(() => (o.value?.total > 0 ? (o.value.profit / o.value.total) * 100 : 0));
    const marginPct = computed(() => (o.value?.total > 0 ? (o.value.margin / o.value.total) * 100 : 0));

    const apply = (r) => {
      o.value = r.data;
      statuses.value = r.statuses;
      orderStages.value = r.order_stages || [];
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
    // ----- Команда, история, фиксация, следующий шаг -----
    const team = ref([]);
    api.team().then((r) => (team.value = r.data)).catch(() => {});
    const history = ref(null);
    const loadHistory = async () => { try { history.value = (await api.audit({ order_id: route.params.id, limit: 200 })).data; } catch { history.value = []; } };
    const canEdit = computed(() => can('orders'));
    const refreshing = ref(false);
    const refreshMsg = ref('');
    async function refreshSpec() {
      if (!confirm('Пересчитать зафиксированную спецификацию по текущим ценам, правилам и составу фурнитуры? Цены позиций для клиента не меняются — меняется то, что идёт в цех, раскрой и закупку.')) return;
      refreshing.value = true;
      try {
        const r = await api.refreshSpec(o.value.id);
        o.value = r.data;
        const ch = r.refresh?.changed || [];
        refreshMsg.value = ch.length ? 'Обновлено. Изменилось позиций: ' + ch.length + ' — ' + ch.map((c) => c.name).join(', ') : 'Обновлено — состав и себестоимость не изменились.';
        if (history.value) loadHistory();
      } catch (e) { error.value = e.message; } finally { refreshing.value = false; }
    }
    const scrollTo = (sel) => document.querySelector(sel)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    /** Следующий шаг по статусу: что сделать дальше. */
    const next = computed(() => {
      const x = o.value;
      if (!x || !can('orders')) return null;
      const id = x.id;
      const go = (path) => () => router.push(path);
      if (!x.items.length) return { label: 'Добавить изделие', hint: 'Рассчитать первое изделие заказа', go: go('/orders/' + id + '/items/new') };
      switch (x.status) {
        case 'draft':
          return { label: 'Указать клиента', hint: 'Черновик станет заявкой, когда у заказа появится клиент', go: () => { pickClient.value = true; scrollTo('.oclient'); } };
        case 'new': case 'measure': case 'measured':
          return { label: 'Сделать КП', hint: 'Коммерческое предложение клиенту', go: go('/orders/' + id + '/kp') };
        case 'offer':
          return { label: 'Выдать договор', hint: 'Договор в «Документах» — заказ станет «Договор подписан», спецификация зафиксируется', go: () => scrollTo('.docs-card') };
        case 'contract':
          return can('payments') ? { label: 'Внести предоплату', hint: 'Оплата переведёт заказ в «Предоплата получена»', go: () => { payOpen.value = true; scrollTo('.totals-card'); } } : null;
        case 'prepaid':
          return can('jobs') ? { label: 'Передать в цех', hint: 'Задание в цех — заказ станет «В производстве»', go: go('/jobs?new=1&orders=' + id) } : null;
        case 'production':
          return { label: 'Задание в цехе', hint: 'Когда цех отметит все этапы, заказ сам станет «Готов к монтажу»', go: go('/jobs') };
        case 'ready':
          return x.install_date
            ? { label: 'Начать монтаж', hint: 'Статус «Монтаж»', go: () => patch({ status: 'installing' }) }
            : { label: 'Назначить монтаж', hint: 'Укажите дату монтажа', go: () => { scrollTo('.oclient__obj'); } };
        case 'installing':
          return { label: 'Завершить заказ', hint: 'Монтаж выполнен — статус «Завершён»', go: () => { if (confirm('Заказ выполнен полностью?')) patch({ status: 'done' }); } };
        default:
          return null;
      }
    });
    const canCost = computed(() => can('cost'));
    return { area, initials, digits, when, soon, scrollTo,
      team, history, loadHistory, canEdit, refreshing, refreshMsg, refreshSpec, next, canCost,
      o, show, statuses, orderStages, confirm: (m) => window.confirm(m), payMethods, costKinds, stages, taxDefault, riskDefault, profitPct, apply, error, saved, pickClient, payOpen, pay, paidPct, marginPct, sections, SECTIONS,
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
