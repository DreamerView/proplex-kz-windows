import { ref, reactive, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { date, today, STATUS_TONE } from '../format.js';
import OrderPicker from '../components/OrderPicker.js';
import ColsTool, { ColGrip } from '../components/ColsTool.js';
import { useCols } from '../tableCols.js';
import { jobNo, plural } from '../components/ShopNow.js';
import { sortJobs, matchesWords } from '../productionNav.js';

const JOB_TONE = { new: 'blue', in_work: 'orange', done: 'green' };
const MAX_CLIENTS = 3; // строк клиентов в строке задания; больше — «+N клиентов»
/** Номер заказа без года: «2026-0012» → «0012» (полный — в подсказке). */
const orderNo = (n) => { const m = /^\d{4}-(\d+)$/.exec(String(n ?? '')); return m ? m[1] : String(n ?? ''); };
/** Строка для поиска: без «№», «ё» → «е», в нижнем регистре. */
const norm = (s) => String(s ?? '').toLowerCase().replace(/ё/g, 'е').replace(/№/g, ' ');

export default {
  name: 'JobsView',
  components: { OrderPicker, ColsTool, ColGrip },
  template: `
    <!-- Шапка: фильтр по состоянию, поиск и новое задание (строка «Цех сейчас» — на доске цеха, здесь не нужна) -->
<div class="desk-bar prod-listbar">

<dialog ref="listFilter" class="desk-modal" aria-label="Фильтр заданий" @click.self="$refs.listFilter.close()">
 <div><header><b>Фильтр заданий</b><button type="button" aria-label="Закрыть" @click="$refs.listFilter.close()">×</button></header>
         <button class="desk-choice" type="button" :class="{ 'is-active': !jf }" @click="jf = ''">Все <i>{{ matched.length }}</i></button>
        <button class="desk-choice" v-for="(t, k) in JOB_NAMES" :key="k" type="button" :class="{ 'is-active': jf === k }" @click="jf = k">{{ t }} <i>{{ counts[k] }}</i></button>
<label class="prod-check"><input type="checkbox" v-model="onlyLate"> Только просроченные</label>
 <hr><label class="prod-sort">Порядок<select v-model="sort"><option value="recent">Новые сверху</option><option value="due">Ближайший срок сверху</option><option value="oldest">Старые сверху</option></select></label>
<button type="button" class="btn btn--sm" @click="$refs.listFilter.close()">Готово</button>
 </div>
</dialog>
        <button class="btn" @click="openCreate">{{ creating ? 'Отмена' : '+ Задание' }}</button>
        <button type="button" class="prod-reload" title="Обновить задания" aria-label="Обновить задания" :disabled="loading" @click="loadJobs"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M16 8a6 6 0 1 0 0 5M16 3v5h-5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        <div class="prod-totals" aria-live="polite" v-if="jobs.length || !loading"><span><b>{{shownJobs.length}}</b> {{plural(shownJobs.length, 'задание', 'задания', 'заданий')}}</span><span><b>{{totals.units}}</b> изд.</span><span><b>{{m2(totals.area)}}</b> м²</span><button v-if="overdueCount" type="button" class="prod-late" :aria-pressed="onlyLate" @click="onlyLate=!onlyLate;jf=''">{{overdueCount}} просрочено</button></div>
<div class="desk-find">
  <input type="search" class="desk-q" v-model.trim="q" placeholder="Задание, заказ, клиент" aria-label="Поиск заданий">
  <button type="button" class="desk-filter" :class="{'is-on':!!(jf || onlyLate || sort !== 'recent')}" :aria-pressed="!!(jf || onlyLate || sort !== 'recent')" title="Фильтр" aria-label="Фильтр" aria-haspopup="dialog" @click="$refs.listFilter.showModal()">
    <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M2 3H18L12 10V16L8 18V10Z"/></svg>
  </button>
  <cols-tool :cols="cols" label="Колонки заданий"/>
  <button type="button" class="desk-clear"  :class="{ 'prod-hidden': !(jf || onlyLate || sort !== 'recent') }" :disabled="!(jf || onlyLate || sort !== 'recent')" aria-label="Сбросить фильтр" title="Сбросить фильтр" @click="jf='';onlyLate=false;sort='recent'">×</button>
</div>
</div>

    <!-- Новое задание: заказы строками по дате; заказы, которые уже в цеху (в другом задании), сюда не попадают -->
    <order-picker v-if="creating" v-model="form.order_ids" :orders="candidates" :statuses="statuses" :tone="tone" :busy="busy || candidateBusy" :work="['contract', 'prepaid']" flat
                  title="Новое задание в цех" hint="заказы, которые уже в цеху, сюда не попадают" action="Создать задание" @run="create">
      <div class="opt-grid jobs-new">
        <label class="opt-f"><span>Название (необязательно)</span><span class="ig"><input v-model.trim="form.title" placeholder="Партия на неделю, бригада 1…"></span></label>
        <label class="opt-f"><span>Срок готовности</span><span class="ig"><input type="date" v-model="form.due_date"></span></label>
        <label class="sw"><input type="checkbox" v-model="form.set_status"><span class="sw__track"></span>
          <span class="sw__t">Заказы — «В производстве»<small>сменить статус заказов</small></span></label>
      </div>
      <div v-if="review" class="alert" role="alert">
        <b>Проверка технологом · {{review.review.length}} замеч.</b>
        <ul style="max-height:24vh;overflow:auto"><li v-for="(line,i) in review.review" :key="i">{{line}}</li></ul>
        <label class="check"><input type="checkbox" v-model="approved"> Замечания проверены технологом. Разрешаю запуск.</label>
      </div>
      <p v-if="candidateBusy" class="muted" role="status">Загрузка заказов…</p><p v-if="error" class="alert alert--error">{{ error }}</p>
    </order-picker>

    <!-- Список заданий: строка — задание, главное — какие клиенты и заказы внутри -->
    <section class="card jl desk-list prod-joblist" :aria-busy="loading">
      <p v-if="loadError" class="alert alert--error">{{ loadError }} <button type="button" class="link-btn" @click="loadJobs">Повторить</button></p>
      <p v-if="loading && !jobs.length" class="muted empty" role="status">Загрузка заданий…</p>
      <p v-else-if="!jobs.length && !loadError" class="muted empty">Заданий пока нет — нажмите «+ Задание» и отметьте заказы.</p>
<p v-else-if="jobs.length && !shownJobs.length" class="muted empty">Заданий не найдено</p>
      <div v-else-if="shownJobs.length" class="jl-list" :class="{ 'is-cols': cols.custom }" :style="cols.custom ? { '--jl-cols': cols.tracks, '--jl-areas': cols.areas } : null">
        <div class="jl-head" aria-hidden="true">
          <span v-for="c in cols.list" :key="c.k" :class="c.cls" :style="cols.custom ? { gridArea: c.k } : null">{{ c.t }}<col-grip v-if="c.fixed!=='end'" :cols="cols" :k="c.k"/></span>
        </div>
        <div v-for="(j, i) in shownJobs" :key="j.id" class="jl-row prod-row" :class="['jl-row--' + j.status, { 'is-late': j.late }]" @click="openJob(j)">
          <span class="jl-no">{{ i + 1 }}</span>
          <span class="jl-job">
            <router-link :to="'/jobs/' + j.id" @click.stop class="prod-joblink" :title="'Задание ' + j.number"><b>{{ j.short }}</b></router-link>
            <small v-if="j.title" :title="j.title">{{ j.title }}</small>
          </span>
          <span class="jl-cl">
            <span v-for="g in j.shown" :key="g.key" class="jl-cl__row" :title="g.orders.map(o=>o.number).join(', ')">
              <b v-if="g.client !== null" class="jl-cl__name" :class="{ 'is-none': g.client === '' }" :title="g.client || 'Заказ без клиента'">{{ g.client || 'без клиента' }}</b>
              <span v-for="o in g.orders.slice(0,3)" :key="o.id" class="jl-ord" :title="'Заказ ' + o.number + (o.units !== null ? ' — ' + o.units + ' ' + plural(o.units, 'изделие', 'изделия', 'изделий') : '')">№{{ orderNo(o.number) }}<small v-if="o.units !== null"> · {{ o.units }} изд.</small></span><small v-if="g.orders.length>3" class="prod-more-orders" :title="g.orders.map(o=>'№'+orderNo(o.number)).join(', ')">+{{g.orders.length-3}}</small>
            </span>
            <span v-if="j.more" class="jl-cl__more" :title="j.allClients">+{{ j.more }} {{ plural(j.more, 'клиент', 'клиента', 'клиентов') }}</span>
            <span v-if="!j.shown.length" class="jl-none">нет заказов</span>
          </span>
          <span class="jl-units"><b>{{ j.units }}</b> изд.</span>
          <span class="jl-m2" :title="'Площадь изделий задания: ' + m2(j.m2) + ' м²'"><b>{{ +j.m2 ? m2(j.m2) : '—' }}</b><small class="jl-narrow"> м²</small></span>
          <span class="jl-date" :title="'Создано ' + dateTime(j.created_at)"><small class="jl-narrow">Создано </small>{{ date(j.created_at) }} <small>{{String(j.created_at||"").slice(11,16)}}</small></span>
          <span class="jl-prog" :title="'Готовность ' + j.pct + '% — доля отмеченных этапов по изделиям'">
            <i class="jl-prog__bar"><i :style="{ width: j.pct + '%' }"></i></i><b>{{ j.pct }}%</b>
          </span>
          <span class="jl-due" :class="{ 'is-late': j.late, 'is-today': j.today, 'is-none': !j.due_date }" :title="j.due_date ? 'Срок готовности ' + date(j.due_date) + (j.late ? ' · просрочено ' + j.lateDays + ' дн.' : '') : 'Срок готовности не задан'">
            <template v-if="j.late"><b>Проср. {{ j.lateDays }} дн.</b><small>до {{ date(j.due_date) }}</small></template>
            <template v-else-if="j.today"><b>срок сегодня</b></template>
            <template v-else-if="j.due_date">до {{ date(j.due_date) }}</template>
            <template v-else>не задан</template>
          </span>
          <span class="jl-st"><span class="pill pill--xs" :class="'pill--' + (jobTone[j.status] || 'gray')">{{ j.status_label }}</span></span>
          <span class="prod-rowacts">
            <router-link :to="'/jobs/' + j.id + '?step=shop'" @click.stop title="Ход производства" aria-label="Ход производства"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="3" width="14" height="14" rx="2"/><path d="M3 8h14M8 8v9m2.5-4 1.5 1.5 3-3"/></svg></router-link>
            <router-link :to="'/jobs/' + j.id + '?step=blank'" @click.stop title="Бланк задания" aria-label="Бланк задания"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M5 2.5h7l3 3v12H5zM8 8h4M8 11h4M8 14h4"/></svg></router-link>
          </span>
        </div>
      </div>
    </section>
  `,
  setup() {
    /** Колонки списка (в порядке широкого экрана): порядок и ширину пользователь настраивает сам — кнопка рядом с фильтром. */
    const cols = useCols('jobs', [
      { k: 'no', t: '№', fixed: 'start', cls: 'jl-no', w: '28px', min: 26 }, { k: 'date', t: 'Создано', cls: 'jl-c', w: '86px', min: 60 },
      { k: 'job', t: 'Задание', w: 'minmax(105px,135px)', min: 70 }, { k: 'cl', t: 'Клиенты и заказы', w: 'minmax(0,1fr)', min: 120 },
      { k: 'units', t: 'Изделий', cls: 'jl-c', w: '70px', min: 50 }, { k: 'm2', t: 'м²', cls: 'jl-c', w: '60px', min: 44 },
      { k: 'prog', t: 'Готовность', w: 'minmax(92px,126px)', min: 70 }, { k: 'due', t: 'Срок', w: '116px', min: 70 }, { k: 'st', t: 'Статус', w: '104px', min: 70 }, { k: 'act', t: '', fixed: 'end', cls: 'prod-rowacts', w: '68px' },
    ]);
    const route = useRoute();
    const router = useRouter();
    const jobs = ref([]);
    const loading = ref(true);
    const loadError = ref('');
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
    const q = ref('');
    const sort = ref('recent');
    const candidateBusy = ref(false);
    let candidateReady = false;
    const JOB_NAMES = { new: 'Новые', in_work: 'В работе', done: 'Готово' };
    const overdue = (j) => j.due_date && j.status !== 'done' && j.due_date < today();
    const pickStatus = (list) => (form.order_ids = candidates.value.filter((o) => list.includes(o.status)).map((o) => o.id));

    /** Задания для списка: клиенты с их заказами, срок, строка для поиска. */
    const rows = computed(() => {
      const now = today();
      return jobs.value.map((j) => {
        // order_list — с сервера (заказ, клиент, изделий); без него — только номера заказов
        const list = Array.isArray(j.order_list) ? j.order_list
          : (j.orders || []).map((n) => ({ id: n, number: n, client: undefined, units: null }));
        const by = new Map();
        for (const o of list) {
          const client = o.client === undefined ? null : String(o.client ?? '').trim();
          const key = client === null ? '\u0000' : client;
          if (!by.has(key)) by.set(key, { key, client, orders: [] });
          by.get(key).orders.push({ id: o.id, number: o.number, units: o.units === null || o.units === undefined ? null : +o.units });
        }
        // Заказы без клиента — в конце
        const groups = [...by.values()].sort((a, b) => (a.client === '') - (b.client === ''));
        const cut = groups.length > MAX_CLIENTS;
        const shown = cut ? groups.slice(0, MAX_CLIENTS - 1) : groups;
        const due = j.due_date ? String(j.due_date).slice(0, 10) : '';
        const late = !!overdue({ ...j, due_date: due });
        return {
          ...j, due_date: due, short: jobNo(j) || j.number, shown, late, pct: Math.min(100, Math.max(0, Math.round(+j.progress || 0))),
          more: cut ? groups.length - shown.length : 0,
          allClients: groups.map((g) => (g.client || 'без клиента') + ' — ' + g.orders.map((o) => '№' + orderNo(o.number)).join(', ')).join('\n'),
          today: due !== '' && j.status !== 'done' && due === now,
          lateDays: late ? Math.max(1, Math.round((Date.parse(now) - Date.parse(due)) / 864e5)) : 0,
          hay: norm([j.number, jobNo(j), j.title, ...list.flatMap((o) => [o.number, orderNo(o.number), o.client])].filter((v) => v !== null && v !== undefined).join(' ')),
        };
      });
    });
    /** Поиск: все слова запроса должны найтись (клиент, № заказа или задания, название). */
    const matched = computed(() => {
      return rows.value.filter((j) => matchesWords(j.hay, q.value));
    });
    const counts = computed(() => {
      const c = { new: 0, in_work: 0, done: 0 };
      for (const j of matched.value) if (j.status in c) c[j.status]++;
      return c;
    });
    const onlyLate=ref(false);
    const filtered=computed(()=>sortJobs(matched.value.filter(j=>!jf.value || j.status===jf.value), sort.value));
    const overdueCount=computed(()=>matched.value.filter(j=>j.late).length);
    const shownJobs=computed(()=>onlyLate.value?filtered.value.filter(j=>j.late):filtered.value);
    const totals=computed(()=>({late:filtered.value.filter(j=>j.late).length,
      units:shownJobs.value.reduce((s,j)=>s+(+j.units||0),0),area:shownJobs.value.reduce((s,j)=>s+(+j.m2||0),0)}));

    const review=ref(null),approved=ref(false);
    async function create() {
      if(busy.value)return;
      if(review.value&&!approved.value&&review.value.orders===JSON.stringify(form.order_ids)){
        error.value='Подтвердите проверку перед запуском.';return;
      }
      busy.value = true;
      error.value = '';
      try {
        const { data } = await api.createJob({...form,review_key:approved.value?review.value?.review_key:null});
        router.push(`/jobs/${data.id}?step=blank`);
      } catch (e) {
        approved.value=false;
        review.value=e.errors?.review_key?{...e.errors,orders:JSON.stringify(form.order_ids)}:null;
        if(review.value)return;
        error.value = (e.errors && Object.values(e.errors).join('; ')) || e.message;
      } finally {
        busy.value = false;
      }
    }

    const openJob = (j) => router.push('/jobs/' + j.id);
    async function loadJobs() {
      loading.value = true; loadError.value = '';
      try { jobs.value = (await api.jobs()).data; } catch (e) { loadError.value = e.message; } finally { loading.value = false; }
    }
    async function loadCandidates() {
      if (candidateBusy.value || candidateReady) return;
      candidateBusy.value = true; error.value = '';review.value=null;approved.value=false;
      // Заказы для нового задания — по правам снабжения или раскроя (у цеха их нет — список заданий всё равно виден)
      for (const list of [api.purchaseCandidates, api.cuttingCandidates]) {
        try {
          const c = await list();
          // Заказ уже в задании (в цеху) — второй раз не предлагаем
          candidates.value = c.data.filter((o) => +o.items_qty > 0 && !String(o.jobs ?? '').trim());
          statuses.value = c.statuses;
          // Заказы из ссылки («В цех» у заказа), которых нет в списке, — не отмечаем: уже в цеху или без изделий
          const ok = new Set(candidates.value.map((o) => o.id));
          if (form.order_ids.some((id) => !ok.has(id))) {
            form.order_ids = form.order_ids.filter((id) => ok.has(id));
            error.value = 'Заказ из ссылки не добавлен: он уже в задании в цех или в нём нет изделий.';
          }
          candidateReady = true; break;
        } catch (e) { /* нет прав на этот список — следующий */ }
      }
      if (!candidateReady) error.value = 'Не удалось загрузить доступные заказы. Закройте и откройте создание задания, чтобы повторить.';
      candidateBusy.value = false;
    }
    function openCreate() {
      creating.value = !creating.value;
      if (creating.value) { candidateReady = false; loadCandidates(); }
    }
    onMounted(() => { loadJobs(); if (creating.value) loadCandidates(); });

    const m2 = (v) => (+v || 0).toLocaleString('ru-RU', { maximumFractionDigits: 1, minimumFractionDigits: 0 });
    /** «2026-12-17 10:05:00» → «17.12.2026 10:05» — когда задание создано (передано в цех). */
    const dateTime = (v) => { const t = String(v ?? '').slice(11, 16); return date(v) + (t ? ' ' + t : ''); };
    return { review,approved,cols, jf, q, sort, overdueCount, loadJobs, openJob, openCreate, candidateBusy, JOB_NAMES, matched, counts, shownJobs, totals, onlyLate, jobs, loading, loadError, candidates, statuses, creating, busy, error, form, overdue, pickStatus, create,
      date, dateTime, m2, orderNo, plural, tone: STATUS_TONE, jobTone: JOB_TONE };
  },
};


