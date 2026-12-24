import { ref, reactive, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { date, today, STATUS_TONE } from '../format.js';
import OrderPicker from '../components/OrderPicker.js';
import ColsTool, { ColGrip } from '../components/ColsTool.js';
import { useCols } from '../tableCols.js';
import { jobNo, plural } from '../components/ShopNow.js';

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
<div class="desk-bar">

<dialog ref="listFilter" class="desk-modal" aria-label="Фильтр заданий" @click.self="$refs.listFilter.close()">
 <div><header><b>Фильтр заданий</b><button type="button" aria-label="Закрыть" @click="$refs.listFilter.close()">×</button></header>
         <button class="desk-choice" type="button" :class="{ 'is-active': !jf }" @click="jf = '';onlyLate=false;$refs.listFilter.close()">Все <i>{{ matched.length }}</i></button>
        <button class="desk-choice" v-for="(t, k) in JOB_NAMES" :key="k" type="button" :class="{ 'is-active': jf === k }" @click="jf = k;$refs.listFilter.close()">{{ t }} <i>{{ counts[k] }}</i></button>
<label><input type="checkbox" v-model="onlyLate"> Только просроченные</label>
<button type="button" class="btn btn--sm" @click="$refs.listFilter.close()">Готово</button>
 </div>
</dialog>
        <button class="btn" @click="creating = !creating">{{ creating ? 'Скрыть' : '+ Новое задание' }}</button>
<div class="desk-find">
  <input type="search" class="desk-q" v-model.trim="q" placeholder="Поиск" aria-label="Поиск заданий">
  <button type="button" class="desk-filter" :class="{'is-on':!!(jf || onlyLate)}" :aria-pressed="!!(jf || onlyLate)" title="Фильтр" aria-label="Фильтр" aria-haspopup="dialog" @click="$refs.listFilter.showModal()">
    <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M2 3H18L12 10V16L8 18V10Z"/></svg>
  </button>
  <cols-tool :cols="cols" label="Колонки заданий"/>
  <button type="button" class="desk-clear" v-show="jf || onlyLate" aria-label="Сбросить фильтр" title="Сбросить фильтр" @click="jf='';onlyLate=false">×</button>
</div>
</div>

    <!-- Новое задание: заказы строками по дате; заказы, которые уже в цеху (в другом задании), сюда не попадают -->
    <order-picker v-if="creating" v-model="form.order_ids" :orders="candidates" :statuses="statuses" :tone="tone" :busy="busy" :work="['contract', 'prepaid']" flat
                  title="Новое задание в цех" hint="заказы, которые уже в цеху, сюда не попадают" action="Создать задание" @run="create">
      <div class="opt-grid jobs-new">
        <label class="opt-f"><span>Название (необязательно)</span><span class="ig"><input v-model.trim="form.title" placeholder="Партия на неделю, бригада 1…"></span></label>
        <label class="opt-f"><span>Срок готовности</span><span class="ig"><input type="date" v-model="form.due_date"></span></label>
        <label class="sw"><input type="checkbox" v-model="form.set_status"><span class="sw__track"></span>
          <span class="sw__t">Заказы — «В производстве»<small>сменить статус заказов</small></span></label>
      </div>
      <p v-if="error" class="alert alert--error">{{ error }}</p>
    </order-picker>

    <!-- Список заданий: строка — задание, главное — какие клиенты и заказы внутри -->
    <section class="card jl desk-list">
      <p v-if="loadError" class="alert alert--error">{{ loadError }}</p>
      <p v-else-if="loading" class="muted empty">Загрузка…</p>
      <p v-else-if="!jobs.length" class="muted empty">Заданий пока нет — нажмите «+ Новое задание» и отметьте заказы.</p>
<p v-else-if="!shownJobs.length" class="muted empty">Заданий не найдено</p>
      <div v-else class="jl-list" :class="{ 'is-cols': cols.custom }" :style="cols.custom ? { '--jl-cols': cols.tracks, '--jl-areas': cols.areas } : null">
        <div class="work-total" aria-live="polite">
          <span>Заданий <b>{{shownJobs.length}}</b></span><span>Изделий <b>{{totals.units}}</b></span><span>Площадь <b>{{m2(totals.area)}} м²</b></span>

        </div>
        <div class="jl-head" aria-hidden="true">
          <span v-for="c in cols.list" :key="c.k" :class="c.cls" :style="cols.custom ? { gridArea: c.k } : null">{{ c.t }}<col-grip :cols="cols" :k="c.k"/></span>
        </div>
        <router-link v-for="(j, i) in shownJobs" :key="j.id" :to="'/jobs/' + j.id" class="jl-row" :class="['jl-row--' + j.status, { 'is-late': j.late }]">
          <span class="jl-no">{{ i + 1 }}</span>
          <span class="jl-job">
            <b :title="'Задание ' + j.number">{{ j.short }}</b>
            <small v-if="j.title" :title="j.title">{{ j.title }}</small>
          </span>
          <span class="jl-cl">
            <span v-for="g in j.shown" :key="g.key" class="jl-cl__row">
              <b v-if="g.client !== null" class="jl-cl__name" :class="{ 'is-none': g.client === '' }" :title="g.client || 'Заказ без клиента'">{{ g.client || 'без клиента' }}</b>
              <span v-for="o in g.orders" :key="o.id" class="jl-ord" :title="'Заказ ' + o.number + (o.units !== null ? ' — ' + o.units + ' ' + plural(o.units, 'изделие', 'изделия', 'изделий') : '')">№{{ orderNo(o.number) }}<small v-if="o.units !== null"> · {{ o.units }} изд.</small></span>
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
          <span class="jl-due" :class="{ 'is-late': j.late, 'is-today': j.today, 'is-none': !j.due_date }" :title="j.due_date ? 'Срок готовности ' + date(j.due_date) : 'Срок готовности не задан'">
            <template v-if="j.late"><b>просрочено {{ j.lateDays }} дн.</b><small>до {{ date(j.due_date) }}</small></template>
            <template v-else-if="j.today"><b>срок сегодня</b></template>
            <template v-else-if="j.due_date">до {{ date(j.due_date) }}</template>
            <template v-else>не задан</template>
          </span>
          <span class="jl-st"><span class="pill pill--xs" :class="'pill--' + (jobTone[j.status] || 'gray')">{{ j.status_label }}</span></span>
        </router-link>
      </div>
    </section>
  `,
  setup() {
    /** Колонки списка (в порядке широкого экрана): порядок и ширину пользователь настраивает сам — кнопка рядом с фильтром. */
    const cols = useCols('jobs', [
      { k: 'no', t: '№', fixed: 'start', cls: 'jl-no', w: '28px', min: 26 }, { k: 'date', t: 'Создано', cls: 'jl-c', w: '86px', min: 60 },
      { k: 'job', t: 'Задание', w: 'minmax(105px,135px)', min: 70 }, { k: 'cl', t: 'Клиенты и заказы', w: 'minmax(0,1fr)', min: 120 },
      { k: 'units', t: 'Изделий', cls: 'jl-c', w: '70px', min: 50 }, { k: 'm2', t: 'м²', cls: 'jl-c', w: '60px', min: 44 },
      { k: 'prog', t: 'Готовность', w: 'minmax(92px,126px)', min: 70 }, { k: 'due', t: 'Срок', w: '116px', min: 70 }, { k: 'st', t: 'Статус', w: '116px', min: 70 },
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
      const words = norm(q.value).split(/\s+/).filter(Boolean);
      return words.length ? rows.value.filter((j) => words.every((w) => j.hay.includes(w))) : rows.value;
    });
    const counts = computed(() => {
      const c = { new: 0, in_work: 0, done: 0 };
      for (const j of matched.value) if (j.status in c) c[j.status]++;
      return c;
    });
    const onlyLate=ref(false);
    const filtered=computed(()=>matched.value.filter(j=>!jf.value || j.status===jf.value).sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||''))||b.id-a.id));
    const shownJobs=computed(()=>onlyLate.value?filtered.value.filter(j=>j.late):filtered.value);
    const totals=computed(()=>({late:filtered.value.filter(j=>j.late).length,
      units:shownJobs.value.reduce((s,j)=>s+(+j.units||0),0),area:shownJobs.value.reduce((s,j)=>s+(+j.m2||0),0)}));

    async function create() {
      busy.value = true;
      error.value = '';
      try {
        const { data } = await api.createJob(form);
        router.push(`/jobs/${data.id}?step=compose`);
      } catch (e) {
        error.value = (e.errors && Object.values(e.errors).join('; ')) || e.message;
      } finally {
        busy.value = false;
      }
    }

    onMounted(async () => {
      try { jobs.value = (await api.jobs()).data; } catch (e) { loadError.value = e.message; } finally { loading.value = false; }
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
          break;
        } catch (e) { /* нет прав на этот список — следующий */ }
      }
    });

    const m2 = (v) => (+v || 0).toLocaleString('ru-RU', { maximumFractionDigits: 1, minimumFractionDigits: 0 });
    /** «2026-12-17 10:05:00» → «17.12.2026 10:05» — когда задание создано (передано в цех). */
    const dateTime = (v) => { const t = String(v ?? '').slice(11, 16); return date(v) + (t ? ' ' + t : ''); };
    return { cols, jf, q, JOB_NAMES, matched, counts, shownJobs, totals, onlyLate, jobs, loading, loadError, candidates, statuses, creating, busy, error, form, overdue, pickStatus, create,
      date, dateTime, m2, orderNo, plural, tone: STATUS_TONE, jobTone: JOB_TONE };
  },
};
