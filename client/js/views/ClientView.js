import { ref, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { money, date, STATUS_TONE } from '../format.js';
import ClientForm from '../components/ClientForm.js';

export default {
  name: 'ClientView',
  components: { ClientForm },
  template: `
    <p v-if="error" class="alert alert--error">{{ error }}</p>
    <div v-if="!c" class="muted">Загрузка…</div>
    <template v-else>
      <div class="page-head">
        <div>
          <router-link to="/clients" class="back">← Клиенты</router-link>
          <h2 class="page-head__title">{{ c.name }} <span v-if="c.type === 'company'" class="pill pill--gray">юрлицо</span></h2>
          <p class="muted small">Клиент с {{ date(c.created_at) }}<template v-if="c.source"> · {{ c.source }}</template></p>
        </div>
        <div class="btn-row">
          <button class="btn" @click="newOrder">+ Новый заказ</button>
          <button class="icon-btn icon-btn--danger" title="Удалить клиента" @click="remove">🗑</button>
        </div>
      </div>

      <div class="kpis">
        <div class="kpi"><span>Заказов</span><b>{{ c.summary.orders }}</b></div>
        <div class="kpi"><span>Сумма заказов</span><b>{{ money(c.summary.total) }}</b><small>без отказов</small></div>
        <div class="kpi"><span>Оплачено</span><b>{{ money(c.summary.paid) }}</b></div>
        <div class="kpi" :class="{ 'kpi--warn': c.summary.debt > 0 }"><span>Долг</span><b>{{ money(c.summary.debt) }}</b></div>
      </div>

      <div class="grid-2">
        <section class="card">
          <h3 class="card__title">Данные клиента</h3>
          <client-form :client="c" :key="c.updated_at" @saved="load" @cancel="load"/>
        </section>
        <section class="card">
          <h3 class="card__title">Заказы клиента</h3>
          <p v-if="!c.orders.length" class="muted">Заказов пока нет.</p>
          <div class="list">
            <router-link v-for="o in c.orders" :key="o.id" :to="'/orders/' + o.id" class="list__row">
              <div><b>№ {{ o.number }}</b> <span class="muted">· {{ date(o.created_at) }}</span><br>
                <small class="muted">{{ o.object_address || 'адрес не указан' }} · {{ o.items_qty }} изд.</small></div>
              <span class="pill" :class="'pill--' + tone[o.status]">{{ o.status_label }}</span>
              <div class="r"><b>{{ money(o.total) }}</b><br><small :class="o.debt > 0 && o.status !== 'lost' ? 'text-danger' : 'muted'">долг {{ money(o.debt) }}</small></div>
            </router-link>
          </div>
        </section>
      </div>
    </template>
  `,
  setup() {
    const route = useRoute();
    const router = useRouter();
    const c = ref(null);
    const error = ref('');
    const load = async () => {
      try {
        c.value = (await api.client(route.params.id)).data;
      } catch (e) {
        error.value = e.message;
      }
    };
    async function newOrder() {
      const { data } = await api.createOrder({ client_id: c.value.id, object_address: c.value.address || '' });
      router.push(`/orders/${data.id}`);
    }
    async function remove() {
      if (!confirm(`Удалить клиента «${c.value.name}»?`)) return;
      try {
        await api.deleteClient(c.value.id);
        router.push('/clients');
      } catch (e) {
        error.value = e.message;
      }
    }
    onMounted(load);
    return { c, error, load, newOrder, remove, money, date, tone: STATUS_TONE };
  },
};
