import { ref, watch, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../api.js';
import { money, date } from '../format.js';
import ClientForm from '../components/ClientForm.js';

export default {
  name: 'ClientsView',
  components: { ClientForm },
  template: `
    <div class="toolbar">
      <input class="search" v-model.trim="q" placeholder="Поиск: имя, телефон, e-mail, БИН/ИИН">
      <button class="btn" @click="creating = !creating">+ Новый клиент</button>
    </div>
    <section v-if="creating" class="card card--accent">
      <h2 class="card__title">Новый клиент</h2>
      <client-form @saved="(c) => $router.push('/clients/' + c.id)" @cancel="creating = false"/>
    </section>
    <section class="card">
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <p v-else-if="!clients.length" class="muted empty">{{ q ? 'Никого не нашли.' : 'Клиентов пока нет.' }}</p>
      <div v-else class="table-wrap">
        <table class="table table--hover">
          <thead><tr><th>Клиент</th><th>Телефон</th><th>Адрес</th><th>Источник</th><th class="r">Заказов</th><th class="r">Сумма</th><th class="r">Долг</th><th>Последний заказ</th></tr></thead>
          <tbody>
            <tr v-for="c in clients" :key="c.id" @click="$router.push('/clients/' + c.id)">
              <td><b>{{ c.name }}</b> <span v-if="c.type === 'company'" class="pill pill--gray">юрлицо</span><br><small class="muted">{{ c.contact_person || c.email }}</small></td>
              <td>{{ c.phone }}</td>
              <td><small>{{ c.address }}</small></td>
              <td><small class="muted">{{ c.source }}</small></td>
              <td class="r">{{ c.orders_count }}</td>
              <td class="r">{{ money(c.total) }}</td>
              <td class="r" :class="{ 'text-danger': c.debt > 0 }">{{ money(c.debt) }}</td>
              <td>{{ c.last_order_at ? date(c.last_order_at) : '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  `,
  setup() {
    const clients = ref([]);
    const q = ref('');
    const error = ref('');
    const creating = ref(false);
    const load = async () => {
      try {
        clients.value = (await api.clients({ q: q.value })).data;
      } catch (e) {
        error.value = e.message;
      }
    };
    let t = null;
    watch(q, () => { clearTimeout(t); t = setTimeout(load, 250); });
    onMounted(load);
    return { clients, q, error, creating, money, date };
  },
};
