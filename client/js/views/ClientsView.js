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
        <table class="spec-t ord-t cl-t">
          <thead><tr><th>Клиент</th><th>Телефон</th><th>Адрес</th><th>Источник</th><th>Заказов</th><th>Сумма</th><th>Долг</th><th>Последний заказ</th></tr></thead>
          <tbody>
            <tr v-for="c in clients" :key="c.id" @click="$router.push('/clients/' + c.id)">
              <td class="ord-t__cl"><b>{{ c.name }} <span v-if="c.type === 'company'" class="pill pill--xs pill--gray">юрлицо</span></b><small v-if="c.contact_person || c.email">{{ c.contact_person || c.email }}</small></td>
              <td class="nowrap">{{ c.phone }}</td>
              <td class="ord-t__obj"><span>{{ c.address || '—' }}</span></td>
              <td class="muted small">{{ c.source || '—' }}</td>
              <td class="c">{{ c.orders_count }}</td>
              <td class="r ord-t__sum">{{ money(c.total) }}</td>
              <td class="r nowrap"><span v-if="c.debt > 0" class="ord-debt">{{ money(c.debt) }}</span><span v-else class="ord-none">—</span></td>
              <td class="c ord-t__date">{{ c.last_order_at ? date(c.last_order_at) : '—' }}</td>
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
