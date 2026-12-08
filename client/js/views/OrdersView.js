import { ref, computed, watch, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { auth, can } from '../auth.js';
import { money, date, shortNo } from '../format.js';
import ClientPicker from '../components/ClientPicker.js';
import StageBar from '../components/StageBar.js';
import ShopNow from '../components/ShopNow.js';

/** Долг — с договора и дальше; у заявок и КП клиент ещё ничего не должен. */
const DEBT_FROM = ['contract', 'prepaid', 'production', 'ready', 'installing', 'done'];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * Заказы — главная страница работы: сверху что сделать сегодня, ниже — заказы по этапам
 * (продажа, договор и оплата, производство, монтаж, завершённые, отказы) со шкалой этапа и оплатой.
 * Сводка по деньгам (в работе, долги, оплачено) — по кнопке «Сводка». Сверху — строка «Цех сейчас» (если подключён цех на планшетах).
 */
export default {
  name: 'OrdersView',
  components: { ClientPicker, StageBar, ShopNow },
  template: `
    <p v-if="unprotected" class="alert alert--error">⚠ Программа открыта без пароля: клиенты, цены и маржа доступны всем, кто знает адрес.
      <router-link to="/login" class="btn btn--xs">Создать администратора</router-link> — после этого вход только по логину и паролю.</p>

    <!-- Цех сейчас: кто работает на планшетах, сколько сделано за сегодня (модуль цеха включён) -->
    <shop-now/>

    <!-- Сегодня: что требует внимания -->
    <div v-if="todo.length" class="ord-todo">
      <span class="ord-todo__t">Сегодня, {{ todayText }}</span>
      <button v-for="g in todo" :key="g.key" type="button" class="ord-todo__chip" :class="['ord-todo__chip--' + g.tone, { 'is-on': view === g.key }]"
              :title="g.hint" @click="setView(view === g.key ? '' : g.key)"><i></i>{{ g.title }} <b>{{ g.list.length }}</b></button>
    </div>

    <section class="card ord">
      <header class="ord__bar">
        <div class="seg ord__stages" role="tablist" aria-label="Этапы">
          <button type="button" :class="{ 'is-active': !stage && !view && !status }" @click="setStage('')">Все <i>{{ orders.length }}</i></button>
          <button v-for="s in stages" :key="s.k" type="button" :class="{ 'is-active': stage === s.k }" @click="setStage(s.k)">{{ s.t }} <i>{{ stageCount(s) }}</i></button>
        </div>
        <span class="ord__tools">
          <input class="search ord__q" v-model.trim="q" placeholder="Поиск: номер, клиент, телефон, адрес">
          <button type="button" class="btn btn--ghost ord__sumbtn" :class="{ 'is-on': showSum }" :aria-expanded="showSum" title="Деньги: в работе, долги, оплаты"
                  @click="toggleSum"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 13.5h12M4 11V7M8 11V3.5M12 11V5.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>Сводка</button>
          <button class="btn" @click="creating = !creating">＋ Новый заказ</button>
        </span>
      </header>

      <!-- Сводка по деньгам — по кнопке; щелчок по ячейке — показать эти заказы -->
      <div v-if="showSum" class="ord-sum">
        <button type="button" class="ord-sum__i" :class="{ 'is-on': view === 'active' }" @click="setView(view === 'active' ? '' : 'active')">
          <span>В работе</span><b>{{ active.length }}</b><small>заказов без завершённых и отказов</small></button>
        <button type="button" class="ord-sum__i" :class="{ 'is-on': view === 'active' }" @click="setView(view === 'active' ? '' : 'active')">
          <span>Сумма в работе</span><b>{{ money(sum(active, 'total')) }}</b>
          <small v-if="canCost">маржа {{ money(sum(active, 'margin')) }}</small><small v-else>по заказам в работе</small></button>
        <button type="button" class="ord-sum__i ord-sum__i--debt" :class="{ 'is-on': view === 'debt' }" @click="setView(view === 'debt' ? '' : 'debt')">
          <span>Долги клиентов</span><b>{{ money(debtSum) }}</b><small>{{ debtList.length }} заказов с договором и остатком</small></button>
        <button type="button" class="ord-sum__i ord-sum__i--paid" :class="{ 'is-on': view === 'paid' }" @click="setView(view === 'paid' ? '' : 'paid')">
          <span>Оплачено всего</span><b>{{ money(sum(orders, 'paid')) }}</b><small>{{ paidList.length }} заказов с оплатой</small></button>
      </div>

      <div v-if="creating" class="ord__new">
        <b>Новый заказ — выберите клиента</b>
        <client-picker @pick="createOrder" @cancel="creating = false"/>
        <button class="btn btn--ghost btn--sm" @click="createOrder(null)">Без клиента — черновик расчёта</button>
      </div>

      <p v-if="filterText" class="ord__filter">{{ filterText }} <button type="button" class="link-btn small" @click="resetFilter">показать все</button></p>
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <p v-else-if="loading" class="muted">Загрузка…</p>
      <p v-else-if="!shown.length" class="muted empty">Заказов не найдено.</p>
      <div v-else class="table-wrap">
        <table class="spec-t ord-t">
          <thead><tr><th>№</th><th>Клиент</th><th>Объект</th><th>Этап</th><th class="r">Изд.</th><th class="r">Сумма</th><th class="r">Оплачено</th><th class="r">Остаток</th><th class="r">Создан</th></tr></thead>
          <tbody>
            <tr v-for="o in shown" :key="o.id" @click="$router.push('/orders/' + o.id)" :title="'Заказ ' + o.number" :class="{ 'is-lost': o.status === 'lost' }">
              <td class="ord-t__no"><b>{{ shortNo(o.number) }}</b></td>
              <td class="ord-t__cl"><b>{{ o.client_name || 'без клиента' }}</b><small v-if="o.client_phone">{{ o.client_phone }}</small></td>
              <td class="ord-t__obj"><span>{{ o.object_address || '—' }}</span>
                <small v-if="o.measure_date && ['new', 'measure'].includes(o.status)" :class="{ 'is-today': o.measure_date === todayIso }">замер {{ date(o.measure_date) }}</small>
                <small v-else-if="o.install_date && !['done', 'lost'].includes(o.status)" :class="{ 'is-today': o.install_date === todayIso, 'is-late': o.install_date < todayIso && o.status !== 'installing' }">монтаж {{ date(o.install_date) }}</small></td>
              <td class="ord-t__st"><span class="ord-st" :class="'ord-st--' + stKind(o.status)">{{ o.status_label }}</span><stage-bar :stages="stages" :status="o.status" :label="o.status_label" mini/></td>
              <td class="r">{{ o.items_qty || '—' }}</td>
              <td class="r ord-t__sum">{{ money(o.total) }}</td>
              <td class="r ord-t__paid">
                <span v-if="+o.paid > 0 && o.status !== 'lost'" class="ord-paid" :title="'Оплачено ' + payPct(o) + ' %'">
                  <i class="ord-ring" :style="{ '--p': payPct(o) }"></i>{{ money(o.paid) }}</span>
                <span v-else class="ord-none">—</span>
              </td>
              <td class="r ord-t__rest">
                <span v-if="o.status === 'lost' || !(+o.total > 0)" class="ord-none">—</span>
                <span v-else-if="payPct(o) >= 100" class="ord-ok">✓ оплачен</span>
                <span v-else-if="DEBT_FROM.includes(o.status)" class="ord-debt" title="Договор заключён — клиент должен">{{ money(rest(o)) }}</span>
                <span v-else class="ord-none" title="Договора ещё нет — клиент пока ничего не должен">до договора</span>
              </td>
              <td class="r ord-t__date">{{ date(o.created_at) }}</td>
            </tr>
          </tbody>
          <tfoot v-if="shown.length > 1"><tr><td colspan="5">Показано {{ shown.length }}</td><td class="r">{{ money(sum(shown, 'total')) }}</td>
            <td class="r">{{ money(sum(shown, 'paid')) }}</td><td class="r ord-debt">{{ money(shownDebt) }}</td><td></td></tr></tfoot>
        </table>
      </div>
    </section>
  `,
  setup() {
    const route = useRoute();
    const router = useRouter();
    const orders = ref([]);
    const stages = ref([]);
    const statuses = ref({});
    const q = ref('');
    const stage = ref(route.query.stage || '');
    const status = ref(route.query.status || '');
    const view = ref('');
    const loading = ref(true);
    const error = ref('');
    const unprotected = ref(false);
    const creating = ref(route.query.new === '1');
    const canCost = computed(() => can('cost'));

    const todayIso = iso(new Date());
    const todayText = new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
    const days = (d) => Math.round((new Date(todayIso) - new Date(String(d).slice(0, 10))) / 86400000);
    const live = computed(() => orders.value.filter((o) => !['done', 'lost'].includes(o.status)));
    const active = computed(() => live.value.filter((o) => o.status !== 'draft'));
    const debtList = computed(() => orders.value.filter((o) => DEBT_FROM.includes(o.status) && +o.debt > 0));
    const debtSum = computed(() => debtList.value.reduce((a, o) => a + Math.max(0, +o.debt), 0));
    const paidList = computed(() => orders.value.filter((o) => +o.paid > 0));
    const sum = (list, f) => list.reduce((a, o) => a + (+o[f] || 0), 0);
    const payPct = (o) => (+o.total > 0 ? Math.min(100, Math.round((+o.paid / +o.total) * 100)) : 0);
    /** Остаток к оплате (с договора — это долг). */
    const rest = (o) => Math.max(0, +o.debt || (+o.total - +o.paid) || 0);
    const shownDebt = computed(() => shown.value.filter((o) => DEBT_FROM.includes(o.status)).reduce((a, o) => a + rest(o), 0));
    /** Вид подписи статуса: черновик, отказ, завершён — остальное обычным текстом. */
    const stKind = (st) => (['draft', 'lost', 'done'].includes(st) ? st : 'on');
    // Сводка по деньгам скрыта, пока не попросят; выбор помним в этом браузере
    const SUM_KEY = 'pw.orders.sum';
    let sumSaved = false;
    try { sumSaved = localStorage.getItem(SUM_KEY) === '1'; } catch { /* приватный режим */ }
    const showSum = ref(sumSaved);
    function toggleSum() {
      showSum.value = !showSum.value;
      if (!showSum.value && ['active', 'debt', 'paid'].includes(view.value)) view.value = '';
      try { localStorage.setItem(SUM_KEY, showSum.value ? '1' : '0'); } catch { /* не критично */ }
    }

    /** Что сделать сегодня — по датам и статусам заказов. */
    const todo = computed(() => [
      { key: 'measure', tone: 'blue', title: 'Замеры сегодня', list: live.value.filter((o) => o.measure_date === todayIso) },
      { key: 'install', tone: 'blue', title: 'Монтажи сегодня', list: live.value.filter((o) => o.install_date === todayIso) },
      { key: 'late', tone: 'red', title: 'Монтаж просрочен', hint: 'Дата монтажа прошла, а монтаж не начат',
        list: live.value.filter((o) => o.install_date && o.install_date < todayIso && o.status !== 'installing') },
      { key: 'pay', tone: 'amber', title: 'Договор без оплаты', list: live.value.filter((o) => o.status === 'contract' && !(+o.paid > 0)) },
      { key: 'ready', tone: 'amber', title: 'Готовы — нет даты монтажа', list: live.value.filter((o) => o.status === 'ready' && !o.install_date) },
      { key: 'stale', tone: 'gray', title: 'Заявки без движения 3+ дня', list: live.value.filter((o) => ['draft', 'new'].includes(o.status) && days(o.updated_at || o.created_at) >= 3) },
    ].filter((g) => g.list.length));

    const VIEWS = { active: { t: 'Заказы в работе', list: () => active.value }, debt: { t: 'Заказы с долгом', list: () => debtList.value }, paid: { t: 'Заказы с оплатой', list: () => paidList.value } };
    const viewList = computed(() => VIEWS[view.value]?.list() || todo.value.find((g) => g.key === view.value)?.list || null);
    const stageCount = (s) => orders.value.filter((o) => s.statuses.includes(o.status)).length;
    const shown = computed(() => {
      let l = viewList.value || orders.value;
      if (status.value) l = l.filter((o) => o.status === status.value);
      else if (stage.value) { const s = stages.value.find((x) => x.k === stage.value); if (s) l = l.filter((o) => s.statuses.includes(o.status)); }
      const s = q.value.toLowerCase();
      if (s) l = l.filter((o) => [o.number, o.client_name, o.client_phone, o.object_address].join(' ').toLowerCase().includes(s));
      return l;
    });
    const filterText = computed(() => {
      if (status.value) return 'Статус: «' + (statuses.value[status.value] || status.value) + '»';
      if (view.value) return (VIEWS[view.value]?.t || todo.value.find((g) => g.key === view.value)?.title || '') + ':';
      return '';
    });
    function setStage(k) { stage.value = k; status.value = ''; view.value = ''; }
    function setView(k) { view.value = k; stage.value = ''; status.value = ''; }
    function resetFilter() { view.value = ''; stage.value = ''; status.value = ''; }
    watch([stage, status], () => router.replace({ query: status.value ? { status: status.value } : stage.value ? { stage: stage.value } : {} }));

    async function load() {
      try {
        const r = await api.orders();
        orders.value = r.data;
        statuses.value = r.statuses;
        stages.value = r.stages || [];
      } catch (e) {
        error.value = e.message;
      } finally {
        loading.value = false;
      }
    }
    onMounted(async () => {
      load();
      try {
        const h = await fetch('/api/health').then((r) => r.json());
        const local = /\.local$|^localhost$|^127\./.test(location.hostname);
        // Опасно, только пока нет пользователей (вход по логинам не включён) и не задан общий пароль APP_PASSWORD
        unprotected.value = auth.setup && !h.protected && !local;
      } catch { /* не критично */ }
    });

    async function createOrder(client) {
      try {
        const { data } = await api.createOrder({ client_id: client?.id || null, object_address: client?.address || '' });
        router.push(`/orders/${data.id}`);
      } catch (e) {
        error.value = e.message;
      }
    }
    return { DEBT_FROM, orders, stages, statuses, q, stage, status, view, loading, error, unprotected, creating, canCost, todayIso, todayText,
      active, debtList, debtSum, paidList, sum, payPct, rest, shownDebt, stKind, showSum, toggleSum, todo, stageCount, shown, filterText, setStage, setView, resetFilter, createOrder,
      money, date, shortNo };
  },
};
