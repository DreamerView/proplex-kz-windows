import { ref, computed, onMounted } from 'vue';
import { auth, can } from '../auth.js';
import { api } from '../api.js';
import { money, date, STATUS_TONE } from '../format.js';

export default {
  name: 'DashboardView',
  template: `
    <p v-if="error" class="alert alert--error">{{ error }}</p>
    <p v-if="unprotected" class="alert alert--error">⚠ Программа открыта без пароля: клиенты, цены и маржа доступны всем, кто знает адрес.
      <router-link to="/login" class="btn btn--xs">Создать администратора</router-link> — после этого вход только по логину и паролю.</p>
    <!-- Сегодня: что сделать — замеры, монтажи, просрочки, оплаты -->
    <section class="card today">
      <div class="card__head"><h2 class="card__title">Сегодня, {{ todayText }}</h2><span v-if="loading" class="muted small">загрузка…</span></div>
      <p v-if="!loading && !todayGroups.length" class="muted">Всё спокойно: на сегодня нет замеров и монтажей, просрочек и неоплаченных договоров.</p>
      <div v-else class="today__grid">
        <div v-for="g in todayGroups" :key="g.key" class="today__box" :class="'today__box--' + g.tone">
          <div class="today__head"><span>{{ g.icon }} {{ g.title }}</span><b>{{ g.list.length }}</b></div>
          <router-link v-for="o in g.list.slice(0, 5)" :key="o.id" :to="'/orders/' + o.id" class="today__row">
            <span>№ {{ o.number }} · {{ o.client_name || 'без клиента' }}</span><small class="muted">{{ g.note(o) }}</small></router-link>
          <router-link v-if="g.list.length > 5" :to="'/orders'" class="small">ещё {{ g.list.length - 5 }} →</router-link>
        </div>
      </div>
    </section>
    <div class="kpis">
      <div class="kpi"><span>Заказы в работе</span><b>{{ active.length }}</b><small>без завершённых и отказов</small></div>
      <div class="kpi"><span>Сумма в работе</span><b>{{ money(sum(active, 'total')) }}</b><small v-if="canCost">маржа {{ money(sum(active, 'margin')) }}</small><small v-else>сумма заказов в работе</small></div>
      <div class="kpi kpi--warn"><span>Долги клиентов</span><b>{{ money(debt) }}</b><small>по заказам с договором и дальше</small></div>
      <div class="kpi kpi--blue"><span>Оплачено всего</span><b>{{ money(sum(orders, 'paid')) }}</b><small>{{ orders.length }} заказов</small></div>
    </div>

    <div class="grid-2">
      <section class="card">
        <div class="card__head"><h2 class="card__title">Воронка заказов</h2><router-link to="/orders" class="link-more">Все заказы →</router-link></div>
        <div class="funnel">
          <router-link v-for="(label, key) in statuses" :key="key" :to="'/orders?status=' + key" class="funnel__row">
            <span class="pill" :class="'pill--' + tone[key]">{{ label }}</span>
            <span class="funnel__bar"><i :style="{ width: barWidth(key) }"></i></span>
            <b>{{ counts[key] || 0 }}</b>
          </router-link>
        </div>
      </section>

      <section class="card">
        <div class="card__head"><h2 class="card__title">Последние заказы</h2>
          <div class="btn-row"><router-link to="/calc" class="btn btn--ghost btn--sm">Быстрый расчёт</router-link><router-link to="/orders?new=1" class="btn btn--sm">+ Заказ</router-link></div>
        </div>
        <p v-if="!orders.length" class="muted">Заказов пока нет — начните с «+ Заказ».</p>
        <div v-else class="list">
          <router-link v-for="o in orders.slice(0, 8)" :key="o.id" :to="'/orders/' + o.id" class="list__row">
            <div><b>№ {{ o.number }}</b> <span class="muted">· {{ date(o.created_at) }}</span><br><small class="muted">{{ o.client_name || 'без клиента' }}</small></div>
            <span class="pill" :class="'pill--' + tone[o.status]">{{ o.status_label }}</span>
            <b class="r">{{ money(o.total) }}</b>
          </router-link>
        </div>
      </section>
    </div>
  `,
  setup() {
    const orders = ref([]);
    const statuses = ref({});
    const counts = ref({});
    const error = ref('');
    const unprotected = ref(false);
    const active = computed(() => orders.value.filter((o) => !['done', 'lost'].includes(o.status)));
    const debtStages = ['contract', 'prepaid', 'production', 'ready', 'installing', 'done'];
    const loading = ref(true);
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const todayIso = iso(new Date());
    const todayText = new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
    const days = (d) => Math.round((new Date(todayIso) - new Date(String(d).slice(0, 10))) / 86400000);
    /** Что сделать сегодня — по датам и статусам заказов. */
    const todayGroups = computed(() => {
      const live = orders.value.filter((o) => !['done', 'lost'].includes(o.status));
      return [
        { key: 'measure', icon: '📐', title: 'Замеры сегодня', tone: 'blue', list: live.filter((o) => o.measure_date === todayIso), note: (o) => o.object_address || '' },
        { key: 'install', icon: '🔧', title: 'Монтажи сегодня', tone: 'blue', list: live.filter((o) => o.install_date === todayIso), note: (o) => o.object_address || '' },
        { key: 'late', icon: '⏰', title: 'Монтаж просрочен', tone: 'red', list: live.filter((o) => o.install_date && o.install_date < todayIso && o.status !== 'installing'),
          note: (o) => 'был ' + date(o.install_date) + ' · ' + o.status_label },
        { key: 'pay', icon: '💳', title: 'Договор без оплаты', tone: 'amber', list: live.filter((o) => o.status === 'contract' && !(+o.paid > 0)), note: (o) => money(o.total) },
        { key: 'ready', icon: '📦', title: 'Готовы — нет даты монтажа', tone: 'amber', list: live.filter((o) => o.status === 'ready' && !o.install_date), note: () => 'назначьте монтаж' },
        { key: 'stale', icon: '💤', title: 'Заявки без движения 3+ дня', tone: 'gray', list: live.filter((o) => o.status === 'new' && days(o.updated_at || o.created_at) >= 3),
          note: (o) => days(o.updated_at || o.created_at) + ' дн.' },
      ].filter((g) => g.list.length);
    });
    const debt = computed(() => orders.value.filter((o) => debtStages.includes(o.status)).reduce((a, o) => a + Math.max(0, +o.debt), 0));
    const sum = (list, f) => list.reduce((a, o) => a + (+o[f] || 0), 0);
    const max = computed(() => Math.max(1, ...Object.values(counts.value).map(Number)));
    const barWidth = (key) => `${((counts.value[key] || 0) / max.value) * 100}%`;

    onMounted(async () => {
      try {
        const h = await fetch('/api/health').then((r) => r.json());
        const local = /\.local$|^localhost$|^127\./.test(location.hostname);
        // Опасно, только пока нет пользователей (вход по логинам не включён) и не задан общий пароль APP_PASSWORD
        unprotected.value = auth.setup && !h.protected && !local;
        const r = await api.orders();
        orders.value = r.data;
        statuses.value = r.statuses;
        counts.value = r.counts;
      } catch (e) {
        error.value = e.message;
      } finally {
        loading.value = false;
      }
    });
    return { loading, todayText, todayGroups, canCost: can('cost'), orders, statuses, counts, error, unprotected, active, debt, sum, barWidth, money, date, tone: STATUS_TONE };
  },
};
