import { ref, computed, onMounted } from 'vue';
import { api } from '../api.js';
import { money, date, STATUS_TONE } from '../format.js';

export default {
  name: 'DashboardView',
  template: `
    <p v-if="error" class="alert alert--error">{{ error }}</p>
    <p v-if="unprotected" class="alert alert--error">⚠ Программа открыта без пароля. На хостинге задайте APP_PASSWORD в файле .env — иначе клиенты, цены и маржа доступны всем, кто знает адрес.</p>
    <div class="kpis">
      <div class="kpi"><span>Заказы в работе</span><b>{{ active.length }}</b><small>без завершённых и отказов</small></div>
      <div class="kpi"><span>Сумма в работе</span><b>{{ money(sum(active, 'total')) }}</b><small>маржа {{ money(sum(active, 'margin')) }}</small></div>
      <div class="kpi kpi--warn"><span>Долги клиентов</span><b>{{ money(debt) }}</b><small>по заказам с договором и дальше</small></div>
      <div class="kpi"><span>Оплачено всего</span><b>{{ money(sum(orders, 'paid')) }}</b><small>{{ orders.length }} заказов</small></div>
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
    const debt = computed(() => orders.value.filter((o) => debtStages.includes(o.status)).reduce((a, o) => a + Math.max(0, +o.debt), 0));
    const sum = (list, f) => list.reduce((a, o) => a + (+o[f] || 0), 0);
    const max = computed(() => Math.max(1, ...Object.values(counts.value).map(Number)));
    const barWidth = (key) => `${((counts.value[key] || 0) / max.value) * 100}%`;

    onMounted(async () => {
      try {
        const h = await fetch('/api/health').then((r) => r.json());
        const local = /\.local$|^localhost$|^127\./.test(location.hostname);
        unprotected.value = !h.protected && !local;
        const r = await api.orders();
        orders.value = r.data;
        statuses.value = r.statuses;
        counts.value = r.counts;
      } catch (e) {
        error.value = e.message;
      }
    });
    return { orders, statuses, counts, error, unprotected, active, debt, sum, barWidth, money, date, tone: STATUS_TONE };
  },
};
