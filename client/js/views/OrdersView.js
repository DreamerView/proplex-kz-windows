import { ref, watch, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { money, date, STATUS_TONE } from '../format.js';
import ClientPicker from '../components/ClientPicker.js';

export default {
  name: 'OrdersView',
  components: { ClientPicker },
  template: `
    <div class="toolbar">
      <input class="search" v-model.trim="q" placeholder="Поиск: номер, клиент, телефон, адрес">
      <button class="btn" @click="creating = !creating">+ Новый заказ</button>
    </div>

    <section v-if="creating" class="card card--accent">
      <h2 class="card__title">Новый заказ — выберите клиента</h2>
      <client-picker @pick="createOrder" @cancel="creating = false"/>
      <div class="btn-row" style="margin-top: 8px"><button class="btn btn--ghost btn--sm" @click="createOrder(null)">Создать без клиента</button></div>
    </section>

    <div class="chips">
      <button class="chip" :class="{ 'is-active': !status }" @click="status = ''">Все <b>{{ total }}</b></button>
      <button v-for="(label, key) in statuses" :key="key" class="chip" :class="{ 'is-active': status === key }" @click="status = key">
        <i class="dot" :class="'dot--' + tone[key]"></i>{{ label }} <b>{{ counts[key] || 0 }}</b>
      </button>
    </div>

    <section class="card">
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <p v-else-if="loading" class="muted">Загрузка…</p>
      <p v-else-if="!orders.length" class="muted empty">Заказов не найдено.</p>
      <div v-else class="table-wrap">
        <table class="table table--hover">
          <thead><tr><th>№</th><th>Дата</th><th>Клиент</th><th>Объект</th><th>Статус</th><th class="r">Изделий</th><th class="r">Сумма</th><th class="r">Оплачено</th><th class="r">Долг</th></tr></thead>
          <tbody>
            <tr v-for="o in orders" :key="o.id" @click="$router.push('/orders/' + o.id)">
              <td><b>{{ o.number }}</b></td>
              <td>{{ date(o.created_at) }}</td>
              <td>{{ o.client_name || '—' }}<br><small class="muted">{{ o.client_phone }}</small></td>
              <td><small>{{ o.object_address || '—' }}</small></td>
              <td><span class="pill" :class="'pill--' + tone[o.status]">{{ o.status_label }}</span></td>
              <td class="r">{{ o.items_qty }}</td>
              <td class="r"><b>{{ money(o.total) }}</b></td>
              <td class="r">{{ money(o.paid) }}</td>
              <td class="r" :class="{ 'text-danger': o.debt > 0 && o.status !== 'lost' }">{{ money(o.debt) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  `,
  setup() {
    const route = useRoute();
    const router = useRouter();
    const orders = ref([]);
    const statuses = ref({});
    const counts = ref({});
    const total = ref(0);
    const q = ref('');
    const status = ref(route.query.status || '');
    const loading = ref(true);
    const error = ref('');
    const creating = ref(route.query.new === '1');

    async function load() {
      try {
        const r = await api.orders({ q: q.value, status: status.value });
        orders.value = r.data;
        statuses.value = r.statuses;
        counts.value = r.counts;
        total.value = Object.values(r.counts).reduce((a, b) => a + Number(b), 0);
      } catch (e) {
        error.value = e.message;
      } finally {
        loading.value = false;
      }
    }
    let t = null;
    watch(q, () => { clearTimeout(t); t = setTimeout(load, 250); });
    watch(status, (s) => { router.replace({ query: s ? { status: s } : {} }); load(); });
    onMounted(load);

    async function createOrder(client) {
      try {
        const { data } = await api.createOrder({ client_id: client?.id || null, object_address: client?.address || '' });
        router.push(`/orders/${data.id}`);
      } catch (e) {
        error.value = e.message;
      }
    }

    return { orders, statuses, counts, total, q, status, loading, error, creating, createOrder, money, date, tone: STATUS_TONE };
  },
};
