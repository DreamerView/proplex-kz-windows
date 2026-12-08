import { ref, reactive, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { date, today, STATUS_TONE } from '../format.js';
import OrderPicker from '../components/OrderPicker.js';
import ShopNow from '../components/ShopNow.js';

const JOB_TONE = { new: 'blue', in_work: 'orange', done: 'green' };

export default {
  name: 'JobsView',
  components: { OrderPicker, ShopNow },
  template: `
    <!-- Цех сейчас: кто у станков и над каким заданием -->
    <shop-now/>

    <!-- Шапка: фильтр по состоянию и новое задание -->
    <div class="jobs-bar">
      <div class="seg jobs-bar__seg">
        <button type="button" :class="{ 'is-active': !jf }" @click="jf = ''">Все <i>{{ jobs.length }}</i></button>
        <button v-for="(t, k) in JOB_NAMES" :key="k" type="button" :class="{ 'is-active': jf === k }" @click="jf = k">{{ t }} <i>{{ jobs.filter((j) => j.status === k).length }}</i></button>
      </div>
      <span class="muted small jobs-bar__about">Задание объединяет заказы: маркировка изделий, документы для участков и доска этапов.</span>
      <button class="btn" @click="creating = !creating">{{ creating ? 'Скрыть' : '+ Новое задание' }}</button>
    </div>

    <order-picker v-if="creating" v-model="form.order_ids" :orders="candidates" :statuses="statuses" :tone="tone" :busy="busy" :work="['contract', 'prepaid']"
                  title="Новое задание в цех" hint="отметьте заказы — изделия получат маркировку и попадут на доску этапов" action="Создать задание" @run="create">
      <div class="opt-grid jobs-new">
        <label class="opt-f"><span>Название (необязательно)</span><span class="ig"><input v-model.trim="form.title" placeholder="Партия на неделю, бригада 1…"></span></label>
        <label class="opt-f"><span>Срок готовности</span><span class="ig"><input type="date" v-model="form.due_date"></span></label>
        <label class="sw"><input type="checkbox" v-model="form.set_status"><span class="sw__track"></span>
          <span class="sw__t">Заказы — «В производстве»<small>сменить статус заказов</small></span></label>
      </div>
      <p v-if="error" class="alert alert--error">{{ error }}</p>
    </order-picker>

    <section class="card">
      <p v-if="!jobs.length" class="muted empty">Заданий пока нет — нажмите «+ Новое задание» и отметьте заказы.</p>
      <p v-else-if="!shownJobs.length" class="muted empty">Нет заданий в этом состоянии.</p>
      <div v-else class="job-grid">
        <router-link v-for="j in shownJobs" :key="j.id" :to="'/jobs/' + j.id" class="job-card" :class="['job-card--' + j.status, { 'is-late': overdue(j) }]">
          <div class="job-card__head">
            <b class="job-card__no">{{ j.number }}</b>
            <span class="pill" :class="'pill--' + jobTone[j.status]">{{ j.status_label }}</span>
          </div>
          <div class="job-card__title">{{ j.title || 'Без названия' }}</div>
          <div class="job-card__orders"><span v-for="o in j.orders" :key="o" class="job-chip">№ {{ o }}</span></div>
          <div class="job-card__ring">
            <svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5" class="job-ring__bg"/>
              <circle cx="18" cy="18" r="15.5" class="job-ring__fg" :stroke-dasharray="(j.progress * 0.974) + ' 100'"/></svg>
            <b>{{ j.progress }}%</b>
          </div>
          <div class="job-card__meta">
            <span><svg class="job-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="2.5" width="11" height="11" rx="1"/><path d="M8 2.5v11M2.5 8h5.5"/></svg><b>{{ j.units }}</b> изд.</span>
            <span><svg class="job-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="3.5" width="11" height="10" rx="1.5"/><path d="M2.5 7h11M5.5 2v3M10.5 2v3"/></svg>создано {{ date(j.created_at) }}</span>
            <span :class="{ 'text-danger': overdue(j) }"><svg class="job-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8.5" r="5.5"/><path d="M8 5.5v3l2 1.5"/></svg>{{ j.due_date ? 'срок ' + date(j.due_date) + (overdue(j) ? ' · просрочено' : '') : 'срок не задан' }}</span>
          </div>
        </router-link>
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

    const jf = ref('');
    const JOB_NAMES = { new: 'Новые', in_work: 'В работе', done: 'Готово' };
    const shownJobs = computed(() => jobs.value.filter((j) => !jf.value || j.status === jf.value));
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
      try { jobs.value = (await api.jobs()).data; } catch (e) { error.value = e.message; }
      // Заказы для нового задания — по правам снабжения или раскроя (у цеха их нет — список заданий всё равно виден)
      for (const list of [api.purchaseCandidates, api.cuttingCandidates]) {
        try {
          const c = await list();
          candidates.value = c.data.filter((o) => +o.items_qty > 0);
          statuses.value = c.statuses;
          break;
        } catch (e) { /* нет прав на этот список — следующий */ }
      }
    });

    return { jf, JOB_NAMES, shownJobs, jobs, candidates, statuses, creating, busy, error, form, overdue, pickStatus, create, date, tone: STATUS_TONE, jobTone: JOB_TONE };
  },
};
