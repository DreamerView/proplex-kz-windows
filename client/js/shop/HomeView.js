// Главный экран планшета: одна строка итога дня (сделано, часы, начислено, смена — приход, «Закончить смену»),
// что сейчас в работе, задания участка карточками с кольцом прогресса, сделанные. Экран во всю высоту, листается только список.
import { ref, computed, onMounted, onUnmounted, onBeforeUnmount, watch, nextTick } from 'vue';
import { useRouter } from 'vue-router';
import { S, stationOf, toast, serverNow, clock, timer, hours, money, plural, due, hm, dayLong, arrive as markIn, endShift } from './store.js';
import { get, act, onAct, net, pendingMine, queueBusy } from './net.js';
import { Icon, StationIcon, Ring, Sheet, Avatar, PAUSE_ICON, buzz } from './ui.js';

// Последний список заданий по участкам: из задания Home открывается сразу с ним (без скелета и повторного «въезда» карточек),
// свежий подгружается следом. Только для вошедшего сотрудника — у другого свои отметки и начисления.
const cache = new Map();
let cacheUser = null;
// Где был список участка: из задания назад — на то же место
const scrollAt = new Map();
// Действия сотрудника, принятые сервером (и паузы отсюда): после них ответ списка, запрошенный раньше,
// и запомненное «Сейчас в работе» уже неверны
let acts = 0;
onAct(() => { acts++; });

// Часы планшета (S.now) идут каждую секунду. Всё, что от них зависит, — в маленьких компонентах и вычисляемых строках:
// каждую секунду перерисовывается только цифра таймера, а не весь экран с карточками заданий.

/** Время в работе «Сейчас в работе»: раз в секунду меняется только эта цифра. */
const NowTimer = {
  name: 'NowTimer',
  props: { from: [Number, String] },
  template: `<div class="sx-now__timer">{{ text }}</div>`,
  setup(props) {
    return { text: computed(() => timer((serverNow() - +props.from) / 1000)) };
  },
};

/** Срок задания на карточке. Пересчёт дешёвый, а перерисовка — только когда меняется текст (раз в сутки). */
const DuePill = {
  name: 'DuePill',
  components: { SxIcon: Icon },
  props: { s: { type: String, default: '' } },
  template: `<span v-if="d.text" class="sx-pill" :class="d.cls"><sx-icon name="calendar"/>{{ d.text }}</span>`,
  setup(props) {
    // строка — одинаковая каждую секунду, поэтому d не меняется и карточка не перерисовывается
    const key = computed(() => { const x = due(props.s); return x ? (({ bad: 'sx-pill--bad', warn: 'sx-pill--warm' })[x.tone] || '') + '\n' + x.text : ''; });
    const d = computed(() => { const [cls, text] = key.value.split('\n'); return { cls, text: text || '' }; });
    return { d };
  },
};

/** Как обратиться: «Имя Фамилия» → имя; «Фамилия Имя Отчество» → имя. */
export function callName(name) {
  const w = String(name || '').trim().split(/\s+/).filter(Boolean);
  return w.length >= 3 ? w[1] : w[0] || '';
}

export default {
  name: 'HomeView',
  components: { SxIcon: Icon, StationIcon, SxRing: Ring, SxSheet: Sheet, Avatar, NowTimer, DuePill },
  template: `
    <div class="sx-home">
      <!-- Итог дня одной строкой. Пока цифры не пришли — заглушки того же размера: строка не дёргается -->
      <header class="sx-hello">
        <p class="sx-hello__hi"><b>{{ greet }}{{ me ? ', ' + me : '' }}</b><span class="sx-cap">{{ dayText }}</span></p>
        <div class="sx-stats">
          <template v-if="today">
            <span class="sx-stat" :title="today.count + ' ' + word(today.count) + ' сегодня'"><sx-icon name="checks"/><b>{{ today.count }}</b><small>{{ word(today.count) }}</small></span>
            <span class="sx-stat" title="В работе сегодня"><sx-icon name="clock"/><b>{{ hours(today.hours) }}</b><small class="sx-stat__opt">в работе</small></span>
            <span v-if="today.amount != null && S.settings.show_pay" class="sx-stat sx-stat--money" title="Начислено сегодня"><sx-icon name="wallet"/><b>{{ money(today.amount) }}</b></span>
          </template>
          <template v-else><i class="sx-stat sx-stat--skel" aria-hidden="true"></i><i class="sx-stat sx-stat--skel" aria-hidden="true"></i></template>
        </div>
        <div class="sx-hello__shift">
          <template v-if="att">
            <span v-if="att.open" class="sx-stat sx-stat--on"><i class="sx-live"></i><b>На смене{{ att.in_at ? ' с ' + hm(att.in_at) : '' }}</b></span>
            <button v-else-if="att.out_at" type="button" class="sx-stat sx-stat--btn" :disabled="busy" title="Снова на работе — отметить приход" @click="askIn"><sx-icon name="home"/><b>Смена закрыта в {{ hm(att.out_at) }}</b></button>
            <button v-else type="button" class="sx-btn sx-btn--go sx-btn--sm" :disabled="busy" @click="arrive"><sx-icon name="login"/>Отметить приход</button>
          </template>
          <button v-if="canEnd" type="button" class="sx-btn sx-btn--soft sx-btn--sm" @click="askEnd()"><sx-icon name="logout"/>Закончить смену</button>
        </div>
      </header>

      <!-- Участок и «Сейчас в работе» в одной строке (на узком экране — своей строкой с местом под неё всегда) -->
      <div class="sx-home__bar">
        <h2 class="sx-home__st"><station-icon :st="st" size="sm"/><span>{{ st ? st.name : 'Задания' }}</span><span class="sx-count">{{ jobs ? todo.length : '…' }}</span></h2>
        <button type="button" class="sx-iconbtn sx-iconbtn--soft" :class="{ 'is-spin': loading }" :disabled="loading" @click="load(true)" aria-label="Обновить" title="Обновить"><sx-icon name="refresh"/></button>
        <div class="sx-home__now">
          <transition name="sx-pop" mode="out-in">
            <section v-if="cur" key="now" class="sx-now" @click="open(cur.job_id, cur.station)">
              <div class="sx-now__live"><sx-icon :name="curSt && curSt.view ? 'st-' + curSt.view : 'play'"/></div>
              <div class="sx-now__txt"><small>Сейчас в работе{{ cur.station !== S.station ? ' · ' + stName(cur.station) : '' }}</small><b>Задание {{ cur.number }}</b></div>
              <now-timer :from="cur.started_ms"/>
              <div class="sx-now__acts">
                <button type="button" class="sx-btn sx-btn--glass" @click.stop="pause(cur)"><sx-icon name="pause"/>Пауза</button>
                <button type="button" class="sx-btn sx-btn--light">Открыть<sx-icon name="arrow-r"/></button>
              </div>
            </section>
            <p v-else key="idle" class="sx-now sx-now--idle"><sx-icon name="play"/>Откройте задание и нажмите «Начать»</p>
          </transition>
        </div>
      </div>

      <!-- Список заданий — листается внутри, экран стоит на месте -->
      <div ref="list" class="sx-home__list">
        <p v-if="error" class="sx-alert sx-alert--bad"><sx-icon name="wifi-off"/>{{ error }}</p>
        <div v-if="!jobs && !error" class="sx-skel" aria-hidden="true"><i></i><i></i><i></i><i></i></div>

        <template v-if="jobs">
          <div v-if="todo.length" class="sx-jobs">
            <article v-for="(j, k) in todo" :key="j.id" class="sx-job" :class="['is-' + (j.my ? j.my.state : 'idle'), { 'is-late': j.overdue }]"
              :style="rise ? { animationDelay: Math.min(k, 10) * 45 + 'ms' } : { animation: 'none' }" @click="open(j.id)">
              <div class="sx-job__top">
                <div class="sx-job__id"><small>Задание</small><b>{{ j.number }}</b></div>
                <sx-ring :value="pct(j)" :size="50" :stroke="5"><b>{{ pct(j) }}%</b></sx-ring>
              </div>
              <ul class="sx-job__orders">
                <li v-for="o in j.orders.slice(0, 2)" :key="o.number"><span class="sx-job__ono">№ {{ o.number }}</span><span v-if="o.client" class="sx-job__cl">{{ o.client }}</span></li>
                <li v-if="j.orders.length > 2" class="sx-muted">и ещё {{ plural(j.orders.length - 2, 'заказ', 'заказа', 'заказов') }}</li>
              </ul>
              <p v-if="j.title" class="sx-job__title">{{ j.title }}</p>
              <footer class="sx-job__foot">
                <span class="sx-job__left"><b>{{ j.total - j.done }}</b> из {{ j.total }} осталось</span>
                <due-pill :s="j.due_date || ''"/>
                <span v-if="j.my && j.my.state === 'work'" class="sx-pill sx-pill--go"><i class="sx-live"></i>в работе</span>
                <span v-else-if="j.my" class="sx-pill sx-pill--warm"><sx-icon name="pause"/>{{ j.my.reason }} {{ hm(j.my.at) }}</span>
                <span v-else-if="j.working.length" class="sx-stack" :title="'Работает: ' + j.working.map((w) => w.name).join(', ')">
                  <avatar v-for="w in j.working.slice(0, 3)" :key="w.id" :name="w.name" size="sm"/>
                </span>
              </footer>
            </article>
          </div>
          <section v-else class="sx-card sx-empty">
            <div class="sx-empty__ico"><sx-icon name="checks"/></div>
            <h2>Заданий для участка нет</h2>
            <p class="sx-muted">Новые задания появятся здесь сами, как только технолог отправит заказы в цех.</p>
          </section>

          <details v-if="finished.length" class="sx-more">
            <summary>Сделано на участке <span class="sx-count">{{ finished.length }}</span><sx-icon name="chev-d"/></summary>
            <div class="sx-jobs">
              <article v-for="j in finished" :key="j.id" class="sx-job is-done" @click="open(j.id)">
                <div class="sx-job__top">
                  <div class="sx-job__id"><small>Задание</small><b>{{ j.number }}</b></div>
                  <span class="sx-pill sx-pill--ok"><sx-icon name="check"/>{{ j.total }} шт</span>
                </div>
                <ul class="sx-job__orders"><li v-for="o in j.orders.slice(0, 2)" :key="o.number"><span class="sx-job__ono">№ {{ o.number }}</span><span v-if="o.client" class="sx-job__cl">{{ o.client }}</span></li></ul>
              </article>
            </div>
          </details>
        </template>
      </div>

      <!-- Пауза: причина -->
      <sx-sheet :open="!!pausing" label="Причина паузы" @close="pausing = null">
        <div class="sx-modal__head"><h2>Пауза — почему?</h2><button type="button" class="sx-iconbtn" @click="pausing = null" aria-label="Закрыть"><sx-icon name="x"/></button></div>
        <div class="sx-reasons">
          <button v-for="(t, k) in S.pauses" :key="k" type="button" class="sx-reason" :class="{ 'sx-reason--end': k === 'shift_end' }" @click="choose(k)"><span class="sx-reason__ico"><sx-icon :name="PAUSE_ICON[k] || 'pause'"/></span>{{ t }}</button>
        </div>
      </sx-sheet>

      <!-- Конец смены и приход — переспросить: это отметки в табеле -->
      <sx-sheet :open="!!ask" size="sm" :label="askView ? askView.title : ''" @close="ask = null">
        <template v-if="askView">
          <div class="sx-modal__head"><h2>{{ askView.title }}</h2></div>
          <p class="sx-muted" v-if="askView.text">{{ askView.text }}</p>
          <div class="sx-row">
            <button type="button" class="sx-btn sx-btn--lg" :class="askView.tone === 'bad' ? 'sx-btn--bad' : 'sx-btn--go'" :disabled="!ask" @click="confirm">{{ askView.ok }}</button>
            <button type="button" class="sx-btn sx-btn--ghost sx-btn--lg" @click="ask = null">Отмена</button>
          </div>
        </template>
      </sx-sheet>
    </div>`,
  setup() {
    const router = useRouter();
    if (cacheUser !== (S.user?.id || null)) { cache.clear(); scrollAt.clear(); cacheUser = S.user?.id || null; }
    const jobs = ref(null);
    const cur = ref(null);
    const today = ref(null);
    const rise = ref(true); // карточки «въезжают» по очереди — только когда список показывается впервые
    const error = ref('');
    const loading = ref(false);
    const busy = ref(false);
    const pausing = ref(null);
    const ask = ref(null);
    const askView = ref(null); // что показывать, пока окно плавно закрывается
    const list = ref(null);
    watch(ask, (v) => { if (v) askView.value = v; });
    // Начать с запомненного списка участка. «Сейчас в работе» из него — только если с тех пор сотрудник ничего не нажимал
    function fromCache(code) {
      const h = cache.get(code);
      jobs.value = h ? h.jobs : null;
      cur.value = h && h.acts === acts && !pendingMine() ? h.cur : null;
      today.value = h ? h.today : null;
      rise.value = !h;
    }
    fromCache(S.station);
    const st = computed(() => stationOf(S.station));
    const curSt = computed(() => (cur.value ? stationOf(cur.value.station) : null));
    const stName = (code) => stationOf(code)?.name || code;
    const att = computed(() => S.user?.attendance || null);
    // «Закончить смену» — когда есть что закончить: отмечен приход или идёт работа
    const canEnd = computed(() => !!(att.value?.open || cur.value));
    const todo = computed(() => (jobs.value || []).filter((j) => j.done < j.total));
    const finished = computed(() => (jobs.value || []).filter((j) => j.done >= j.total).slice(0, 20));
    const pct = (j) => (j.total ? Math.floor((j.done / j.total) * 100) : 0);
    const me = computed(() => callName(S.user?.name));
    const greet = computed(() => {
      const h = new Date(serverNow()).getHours();
      return h >= 5 && h < 12 ? 'Доброе утро' : h >= 12 && h < 17 ? 'Добрый день' : h >= 17 && h < 23 ? 'Добрый вечер' : 'Доброй ночи';
    });
    const word = (n) => plural(n, 'изделие', 'изделия', 'изделий').replace(/^\d+ /, '');
    // Дата в шапке: строка меняется раз в сутки — экран из-за неё каждую секунду не перерисовывается
    const dayText = computed(() => dayLong(S.now));

    // Действия сотрудника ещё в очереди или уходят — сервер ответил бы без них (снятая пауза «вернулась» бы с тикающим таймером).
    // Тогда список не трогаем: он обновится сам, когда они уйдут (наблюдение за очередью ниже). Пустой экран — всё же заполнить.
    const busyQueue = () => !!jobs.value && queueBusy();
    let again = false;
    let alive = true; // экран закрыт — поздний ответ не пишем ни на экран, ни в запомненный список
    async function load(manual) {
      if (!S.station || !alive) return;
      // Запрос уже идёт — повторить, когда он закончится (раньше такое обновление просто терялось)
      if (loading.value) { again = true; return; }
      if (!manual && busyQueue()) return; // ручное — идёт: успешный запрос заодно отправит очередь сразу, без ожидания повтора
      const code = S.station, seen = acts, who = S.user?.id || null;
      loading.value = true;
      try {
        const r = await get(`/shop/tasks?station=${encodeURIComponent(code)}`);
        // Пока шёл запрос, экран закрыли или на планшет вошёл другой сотрудник — чужой список не запоминать
        if (!alive || who !== (S.user?.id || null) || who !== cacheUser) { again = false; return; }
        // Пока шёл запрос, сервер принял действие или сменили участок — ответ устарел, запросить заново
        if (seen !== acts || code !== S.station) { again = true; return; }
        // И ручное обновление тоже: успешный запрос сам отправил очередь (net.call), список придёт следом — уже с ней
        if (busyQueue()) return;
        cache.set(code, { jobs: r.jobs, cur: r.current, today: r.today, acts });
        jobs.value = r.jobs;
        cur.value = r.current;
        today.value = r.today;
        error.value = '';
      } catch (e) {
        // Нет связи — оставляем то, что уже на экране
        if (alive && (manual || !jobs.value)) error.value = e.message;
      } finally {
        loading.value = false;
        if (again && alive) { again = false; load(); }
      }
    }
    const open = (id, station) => router.push({ path: `/shop/job/${id}`, query: station && station !== S.station ? { station } : {} });

    function pause(c) { pausing.value = c; }
    // «Конец смены» заодно отмечает уход — одним случайным касанием рядом с «Поломкой» его не нажать: сначала переспросить
    function choose(reason) {
      if (reason !== 'shift_end') { doPause(reason); return; }
      const c = pausing.value;
      pausing.value = null;
      if (c) askEnd(c);
    }
    // Закончить смену — и без начатой работы (тогда это просто уход)
    function askEnd(c = cur.value) {
      const at = clock(serverNow());
      const out = att.value?.open ? ` Уход будет отмечен в ${at}.` : '';
      ask.value = {
        title: 'Закончить смену?',
        text: c ? `Работа над заданием ${c.number || ''} встанет на паузу.${out}`.replace('  ', ' ') : out.trim() || 'Работа на сегодня закончится.',
        ok: 'Закончить смену', tone: 'bad', yes: () => finishShift(c),
      };
    }
    function finishShift(c) {
      acts++; // ответ списка, запрошенный до ухода, уже не показывать
      buzz(15);
      cur.value = null;
      endShift(c ? { job_id: c.job_id, station: c.station } : null);
    }
    const confirm = () => { const a = ask.value; ask.value = null; a?.yes(); };
    function doPause(reason, c = pausing.value) {
      pausing.value = null;
      if (!c) return;
      acts++; // ответ списка, запрошенный до паузы, уже не показывать
      act({ type: 'pause', job_id: c.job_id, station: c.station, reason });
      buzz(15);
      cur.value = null;
      toast('Пауза: ' + S.pauses[reason]);
      // Список обновится сам, когда пауза уйдёт на сервер (наблюдение за очередью ниже)
    }
    async function arrive() {
      busy.value = true;
      try { await markIn(); } catch (e) { toast(e.message, 'bad'); } finally { busy.value = false; }
    }
    // Смена уже закрыта, а сотрудник вернулся (забыл, переработка) — приход заново, но не случайным касанием
    function askIn() {
      ask.value = { title: 'Снова на работе?', text: `Будет отмечен приход в ${clock(serverNow())}.`, ok: 'Отметить приход', yes: arrive };
    }

    let poll = null;
    onMounted(() => {
      load();
      poll = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 30000);
      // Из задания назад — список на том же месте
      const y = scrollAt.get(S.station);
      if (y && jobs.value) nextTick(() => { if (list.value) list.value.scrollTop = y; });
    });
    onBeforeUnmount(() => { if (list.value && S.station) scrollAt.set(S.station, list.value.scrollTop); });
    onUnmounted(() => { alive = false; clearInterval(poll); });
    watch(() => S.station, (c) => { fromCache(c); error.value = ''; load(); if (list.value) list.value.scrollTop = 0; });
    // Отметки, ушедшие после восстановления связи, — обновить список
    watch(() => net.queue.length, (n, o) => { if (n < o) load(); });
    return { S, PAUSE_ICON, jobs, cur, curSt, today, rise, error, loading, busy, pausing, ask, askView, list, st, stName, att, canEnd, todo, finished, pct, me, greet, word, dayText,
      load, open, pause, choose, askEnd, confirm, doPause, arrive, askIn, hours, money, plural, hm };
  },
};
