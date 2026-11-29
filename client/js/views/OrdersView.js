import { ref, watch, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { money, date, shortNo, STATUS_TONE } from '../format.js';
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

    <div class="chips chips--compact">
      <button class="chip" :class="{ 'is-active': !status }" @click="status = ''">Все <b>{{ total }}</b></button>
      <button v-for="(label, key) in statuses" :key="key" class="chip" :class="{ 'is-active': status === key }" @click="status = key">
        {{ label }} <b>{{ counts[key] || 0 }}</b>
      </button>
    </div>

    <section class="card">
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <p v-else-if="loading" class="muted">Загрузка…</p>
      <p v-else-if="!orders.length" class="muted empty">Заказов не найдено.</p>
      <div v-else class="table-wrap">
        <table class="table orders-table">
          <colgroup><col style="width: 38px"><col style="width: 64px"><col style="width: 86px"><col><col><col style="width: 130px"><col style="width: 70px"><col style="width: 120px"><col style="width: 120px"><col style="width: 120px"></colgroup>
          <thead><tr><th class="c">#</th><th class="c">№</th><th class="c">Дата</th><th>Клиент</th><th>Объект</th><th>Статус</th><th class="c">Изделий</th><th class="c">Сумма</th><th class="c">Оплачено</th><th class="c">Долг</th></tr></thead>
          <tbody>
            <tr v-for="(o, i) in orders" :key="o.id" @click="$router.push('/orders/' + o.id)" :title="'Заказ ' + o.number">
              <td class="c muted">{{ i + 1 }}</td>
              <td class="c"><b>{{ shortNo(o.number) }}</b></td>
              <td class="c">{{ date(o.created_at) }}</td>
              <td class="ot-client">{{ o.client_name || '—' }}<small v-if="o.client_phone" class="muted"> · {{ o.client_phone }}</small></td>
              <td class="ot-obj muted">{{ o.object_address || '—' }}</td>
              <td class="ot-status">{{ o.status_label }}</td>
              <td class="c">{{ o.items_qty }}</td>
              <td class="c"><b>{{ money(o.total) }}</b></td>
              <td class="c">{{ money(o.paid) }}</td>
              <td class="c" :class="{ 'text-danger': o.debt > 0 && DEBT_FROM.includes(o.status) }">{{ DEBT_FROM.includes(o.status) ? money(o.debt) : '—' }}</td>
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

    // Долг — с договора и дальше; у заявок и КП клиент ещё ничего не должен
    const DEBT_FROM = ['contract', 'prepaid', 'production', 'ready', 'installing', 'done'];
    return { DEBT_FROM, orders, statuses, counts, total, q, status, loading, error, creating, createOrder, money, date, shortNo, tone: STATUS_TONE };
  },
};
