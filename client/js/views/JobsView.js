import { ref, reactive, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { date, today, STATUS_TONE } from '../format.js';

const JOB_TONE = { new: 'blue', in_work: 'orange', done: 'green' };

export default {
  name: 'JobsView',
  template: `
    <div class="toolbar">
      <p class="muted" style="margin: 0; flex: 1">Задание в цех объединяет заказы, даёт маркировку изделиям, документы для участков и доску выполнения по этапам.</p>
      <button class="btn" @click="creating = !creating">+ Новое задание</button>
    </div>

    <section v-if="creating" class="card card--accent">
      <div class="card__head">
        <h2 class="card__title">Новое задание в цех</h2>
        <div class="btn-row">
          <button class="btn btn--ghost btn--sm" @click="pickStatus(['contract', 'prepaid'])">Договор и предоплата</button>
          <button class="btn btn--ghost btn--sm" @click="form.order_ids = []">Снять все</button>
        </div>
      </div>
      <div class="order-picks">
        <label v-for="o in candidates" :key="o.id" class="order-pick" :class="{ 'is-on': form.order_ids.includes(o.id) }">
          <input type="checkbox" :value="o.id" v-model="form.order_ids">
          <b>№ {{ o.number }}</b><span class="muted small">{{ o.client_name || 'без клиента' }} · {{ o.items_qty }} изд.<template v-if="o.jobs"> · <span class="text-danger">уже в {{ o.jobs }}</span></template></span>
          <span class="pill" :class="'pill--' + tone[o.status]">{{ statuses[o.status] }}</span>
        </label>
      </div>
      <div class="form__row">
        <label class="field"><span>Название (необязательно)</span><input v-model.trim="form.title" placeholder="Партия на неделю, бригада 1…"></label>
        <label class="field"><span>Срок готовности</span><input type="date" v-model="form.due_date"></label>
      </div>
      <label class="check"><input type="checkbox" v-model="form.set_status"> Перевести заказы в статус «В производстве»</label>
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <div class="btn-row"><button class="btn" :disabled="!form.order_ids.length || busy" @click="create">Создать задание ({{ form.order_ids.length }} зак.)</button></div>
    </section>

    <section class="card">
      <p v-if="!jobs.length" class="muted empty">Заданий пока нет.</p>
      <div v-else class="table-wrap">
        <table class="table table--hover">
          <thead><tr><th>№</th><th>Создано</th><th>Название</th><th>Заказы</th><th class="r">Изделий</th><th>Срок</th><th>Статус</th><th style="width: 200px">Готовность</th></tr></thead>
          <tbody>
            <tr v-for="j in jobs" :key="j.id" @click="$router.push('/jobs/' + j.id)">
              <td><b>{{ j.number }}</b></td><td>{{ date(j.created_at) }}</td><td>{{ j.title || '—' }}</td>
              <td class="small">{{ j.orders.join(', ') }}</td><td class="r">{{ j.units }}</td>
              <td :class="{ 'text-danger': overdue(j) }">{{ j.due_date ? date(j.due_date) : '—' }}</td>
              <td><span class="pill" :class="'pill--' + jobTone[j.status]">{{ j.status_label }}</span></td>
              <td><div class="progress"><i :style="{ width: j.progress + '%' }"></i></div><small class="muted">{{ j.progress }}%</small></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  `,
  setup() {
    const route = useRoute();
    const router = useRouter();
    const jobs = ref([]);
    const candidates = ref([]);
    const statuses = ref({});
    const creating = ref(route.query.new === '1');
    const busy = ref(false);
    const error = ref('');
    const form = reactive({
      order_ids: (route.query.orders || '').split(',').filter(Boolean).map(Number),
      title: '', due_date: '', set_status: true,
    });

    const overdue = (j) => j.due_date && j.status !== 'done' && j.due_date < today();
    const pickStatus = (list) => (form.order_ids = candidates.value.filter((o) => list.includes(o.status)).map((o) => o.id));

    async function create() {
      busy.value = true;
      error.value = '';
      try {
        const { data } = await api.createJob(form);
        router.push(`/jobs/${data.id}`);
      } catch (e) {
        error.value = e.errors ? Object.values(e.errors).join('; ') : e.message;
      } finally {
        busy.value = false;
      }
    }

    onMounted(async () => {
      const [j, c] = await Promise.all([api.jobs(), api.purchaseCandidates()]);
      jobs.value = j.data;
      candidates.value = c.data.filter((o) => +o.items_qty > 0);
      statuses.value = c.statuses;
    });

    return { jobs, candidates, statuses, creating, busy, error, form, overdue, pickStatus, create, date, tone: STATUS_TONE, jobTone: JOB_TONE };
  },
};
