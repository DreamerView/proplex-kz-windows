// Экран задания на планшете: сначала — что за изделия и заказ (эскизы листаются пальцем), потом «Начать»,
// пауза с причиной, другой заказ, «Сделано» по каждому изделию. Отметки сразу видны на экране, на сервер уходят очередью.
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import WindowDrawing from '../components/WindowDrawing.js';
import { ProductDetail, JobMaps, MAPS_TAB } from './panels.js';
import { S, stationOf, toast, serverNow, timer, due, hm, clock, plural, PALETTE } from './store.js';
import { get, post, act, onAct, onActFail, net, queueBusy } from './net.js';
import { Icon, StationIcon, Ring, Sheet, PAUSE_ICON, buzz, calm } from './ui.js';

const DESC = { size: 'Размер', system: 'Профиль', glass: 'Стеклопакет', hardware: 'Фурнитура', color: 'Цвет', opening: 'Открывание', extras: 'Дополнительно' };
const MANY = 12; // больше — компактные номера

/** Кнопка-отметка изделия: кружок с галочкой, которая «дорисовывается» при отметке. */
const UnitBtn = {
  name: 'UnitBtn',
  props: { label: String, cls: String, who: String, compact: Boolean },
  emits: ['tap'],
  template: `
    <button type="button" class="sx-unit" :class="cls" :title="who" :aria-pressed="/is-done/.test(cls || '')" @click="$emit('tap')">
      <span class="sx-unit__box"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
      <span class="sx-unit__txt"><b>{{ label }}</b><small v-if="!compact">{{ who || 'ещё не сделано' }}</small></span>
    </button>`,
};

/** Время в работе: каждую секунду перерисовывается только эта цифра, а не весь экран с сетками изделий. */
const WorkTimer = {
  name: 'WorkTimer',
  props: { from: { type: [Number, String], required: true } },
  template: `<b class="sx-actbar__timer">{{ text }}</b>`,
  setup(props) {
    return { text: computed(() => timer((serverNow() - +props.from) / 1000)) };
  },
};

// Конфетти «Готово»: раскладка постоянная (без случайных чисел), выглядит живо
const CONFETTI = Array.from({ length: 22 }, (_, i) => ({
  '--x': `${(i * 47 + 11) % 100}%`, '--dx': `${((i * 71) % 180) - 90}px`, '--r': `${((i * 97) % 720) - 360}deg`,
  '--d': `${1.7 + (i % 5) * 0.22}s`, '--w': `${(i % 7) * 0.06}s`, '--c': ['#2c8f7c', '#e0a43a', '#5a8fd6', '#d9645a', '#7cc29a', '#b08be0'][i % 6],
}));

export default {
  name: 'JobScreen',
  components: { WindowDrawing, ProductDetail, JobMaps, UnitBtn, WorkTimer, SxIcon: Icon, StationIcon, SxRing: Ring, SxSheet: Sheet },
  template: `
    <div class="sx-jobscreen">
      <p v-if="error && !d" class="sx-alert sx-alert--bad"><sx-icon name="wifi-off"/>{{ error }} <button type="button" class="sx-btn sx-btn--sm sx-btn--soft" @click="load"><sx-icon name="refresh"/>Повторить</button></p>
      <div v-if="!d && !error" class="sx-skel sx-skel--job"><i></i><i></i><i></i></div>

      <template v-if="d">
        <!-- Шапка задания -->
        <header class="sx-jhead">
          <button type="button" class="sx-iconbtn sx-iconbtn--soft sx-iconbtn--lg" @click="back" aria-label="К заданиям" title="К заданиям"><sx-icon name="arrow-l"/></button>
          <div class="sx-jhead__main">
            <p class="sx-jhead__kicker"><station-icon :st="st" size="xs"/>{{ st.name }}</p>
            <h1>Задание {{ d.job.number }} <span v-if="dueTag" class="sx-pill" :class="dueTag.tone === 'bad' ? 'sx-pill--bad' : dueTag.tone === 'warn' ? 'sx-pill--warm' : ''"><sx-icon name="calendar"/>{{ dueTag.text }}</span></h1>
            <p class="sx-jhead__orders"><span v-for="o in d.orders" :key="o.id" class="sx-ord"><b>№ {{ o.number }}</b><span v-if="o.client_name">{{ o.client_name }}</span></span></p>
          </div>
          <sx-ring :value="pctDone" :size="84" :stroke="8"><b>{{ doneN }}</b><small>из {{ total }}</small></sx-ring>
        </header>

        <p v-if="d.job.notes" class="sx-note"><sx-icon name="note"/><span>{{ d.job.notes }}</span></p>
        <ul v-if="d.errors.length" class="sx-warn"><li v-for="e in d.errors" :key="e">{{ e }}</li></ul>
        <p v-if="others.length" class="sx-banner sx-banner--soft"><span class="sx-banner__ico"><sx-icon name="users"/></span><span>Сейчас здесь же работает: <b>{{ others.map((w) => w.name).join(', ') }}</b></span></p>
        <p v-if="elsewhere" class="sx-banner"><span class="sx-banner__ico"><sx-icon name="swap"/></span><span>Вы в работе над заданием <b>{{ elsewhere.number }}</b> — «Начать» здесь поставит его на паузу.</span></p>

        <!-- Вкладки -->
        <nav class="sx-seg" :style="{ '--n': tabs.length, '--i': tabIdx }" role="tablist">
          <i class="sx-seg__pill" aria-hidden="true"></i>
          <button v-for="t in tabs" :key="t.k" type="button" role="tab" :aria-selected="tab === t.k" :class="{ 'is-on': tab === t.k }" @click="tab = t.k">
            <sx-icon :name="t.icon"/><span class="sx-seg__t">{{ t.label }}</span><small v-if="t.count !== ''">{{ t.count }}</small>
          </button>
        </nav>

        <!-- Изделия: листаются пальцем -->
        <section v-show="tab === 'items'" class="sx-carousel sx-pane">
          <div class="sx-carousel__nav">
            <button type="button" class="sx-iconbtn sx-iconbtn--soft" :disabled="idx === 0" @click="move(-1)" aria-label="Предыдущее"><sx-icon name="chev-l"/></button>
            <div class="sx-dots"><i v-for="(p, k) in products" :key="p.mark" :class="{ 'is-on': k === idx, 'is-done': productDone(p) }" :title="p.mark + ' · ' + p.name" @click="go(k)"></i></div>
            <span class="sx-carousel__count"><b>{{ idx + 1 }}</b> / {{ products.length }}</span>
            <button type="button" class="sx-iconbtn sx-iconbtn--soft" :disabled="idx >= products.length - 1" @click="move(1)" aria-label="Следующее"><sx-icon name="chev-r"/></button>
          </div>
          <div ref="track" class="sx-track" @scroll.passive="onScroll" @scrollend="onScrollEnd">
            <article v-for="(p, k) in products" :key="p.mark" class="sx-slide">
              <div class="sx-slide__head">
                <span class="sx-mark sx-mark--lg" :style="{ background: color(p.mark) }">{{ p.mark }}</span>
                <h2>{{ p.name }}</h2>
                <span class="sx-slide__size">{{ p.geometry.width }} × {{ p.geometry.height }}<small>мм</small><span class="sx-pill">{{ p.qty }} шт</span></span>
              </div>
              <div class="sx-slide__body">
                <div class="sx-slide__drawing"><window-drawing v-if="near(k)" :geometry="p.geometry"/></div>
                <div class="sx-slide__info">
                  <dl class="sx-specs"><template v-for="(label, key) in DESC" :key="key"><template v-if="p.description[key]"><dt>{{ label }}</dt><dd>{{ p.description[key] }}</dd></template></template></dl>
                  <ul v-if="warns(p).length" class="sx-warn"><li v-for="w in warns(p)" :key="w">{{ w }}</li></ul>
                </div>
              </div>
              <product-detail :view="st.view" :p="p" :meshes="d.meshes" :hint="d.hint || ''"/>
              <div class="sx-unitsblock">
                <div class="sx-unitsblock__head">
                  <h4>Отметить сделанное</h4><span>{{ unitsOf(p).length - leftOf(p).length }} / {{ unitsOf(p).length }}</span>
                  <button v-if="leftOf(p).length > 1" type="button" class="sx-btn sx-btn--go" @click="markProduct(p)"><sx-icon name="checks"/>Все {{ leftOf(p).length }} готовы</button>
                </div>
                <!-- Много одинаковых изделий — компактные номера -->
                <div class="sx-units" :class="{ 'sx-units--many': unitsOf(p).length > MANY }">
                  <unit-btn v-for="u in unitsOf(p)" :key="u.mark" :label="unitsOf(p).length > MANY ? String(u.instance) : p.qty > 1 ? '№ ' + u.instance : 'Изделие'"
                    :cls="unitClass(u.mark)" :who="unitWho(u.mark)" :compact="unitsOf(p).length > MANY" @tap="toggle(u.mark)"/>
                </div>
              </div>
            </article>
          </div>
        </section>

        <!-- По заданию целиком -->
        <!-- Монтируется при первом открытии и остаётся: раскрой листов не пересчитывается при каждом переключении вкладок -->
        <section v-if="mapsTab && mapsSeen" v-show="tab === 'maps'" class="sx-mapswrap sx-pane"><job-maps :d="d" :color="color"/></section>

        <!-- Отметки: все изделия задания -->
        <section v-show="tab === 'marks'" class="sx-card sx-grid-marks sx-pane">
          <div class="sx-grid-marks__head">
            <p><sx-icon name="info"/>Нажмите на изделие — «сделано»; на своё сделанное — отменить.</p>
            <button v-if="left.length" type="button" class="sx-btn sx-btn--go" @click="markAll"><sx-icon name="checks"/>Отметить все оставшиеся ({{ left.length }})</button>
          </div>
          <div v-for="p in products" :key="p.mark" class="sx-grid-marks__group">
            <div class="sx-grid-marks__ghead">
              <span class="sx-mark" :style="{ background: color(p.mark) }">{{ p.mark }}</span>
              <b>{{ p.name }}</b><span class="sx-muted">{{ p.geometry.width }} × {{ p.geometry.height }} мм</span>
              <span class="sx-grid-marks__cnt" :class="{ 'is-full': !leftOf(p).length }">{{ unitsOf(p).length - leftOf(p).length }} / {{ unitsOf(p).length }}</span>
              <button v-if="leftOf(p).length > 1" type="button" class="sx-btn sx-btn--soft sx-btn--sm" @click="markProduct(p)"><sx-icon name="checks"/>Все {{ leftOf(p).length }}</button>
            </div>
            <div class="sx-units" :class="{ 'sx-units--many': unitsOf(p).length > MANY }">
              <unit-btn v-for="u in unitsOf(p)" :key="u.mark" :label="unitsOf(p).length > MANY ? String(u.instance) : p.qty > 1 ? '№ ' + u.instance : 'Изделие'"
                :cls="unitClass(u.mark)" :who="unitWho(u.mark)" :compact="unitsOf(p).length > MANY" @tap="toggle(u.mark)"/>
            </div>
          </div>
        </section>

        <!-- Кнопки работы — всегда внизу -->
        <footer class="sx-actbar" :class="{ 'sx-actbar--done': finished }">
          <div class="sx-actbar__state">
            <template v-if="working">
              <span class="sx-orb sx-orb--work"><sx-icon name="play"/></span>
              <span class="sx-actbar__label"><small>В работе</small><work-timer :from="state.my.started_ms"/></span>
            </template>
            <!-- Всё отмечено: не «Не начато» с большой кнопкой, иначе легко открыть работу на готовом задании -->
            <template v-else-if="finished">
              <span class="sx-orb sx-orb--done"><sx-icon name="check"/></span>
              <span class="sx-actbar__label"><small>Задание</small><b>Всё сделано</b></span>
            </template>
            <template v-else-if="state.paused">
              <span class="sx-orb sx-orb--pause"><sx-icon name="pause"/></span>
              <span class="sx-actbar__label"><small>Пауза с {{ hm(state.paused.at) }}</small><b>{{ state.paused.reason }}</b></span>
            </template>
            <template v-else>
              <span class="sx-orb"><sx-icon name="clock"/></span>
              <span class="sx-actbar__label"><small>Задание</small><b>Не начато</b></span>
            </template>
          </div>
          <div class="sx-actbar__btns">
            <template v-if="working">
              <button type="button" class="sx-btn sx-btn--soft sx-btn--lg" @click="switchJob"><sx-icon name="swap"/>Другой заказ</button>
              <button type="button" class="sx-btn sx-btn--soft sx-btn--lg" @click="finish"><sx-icon name="stop"/>Закончить</button>
              <button type="button" class="sx-btn sx-btn--warm sx-btn--xl" @click="pausing = true"><sx-icon name="pause"/>Пауза</button>
            </template>
            <template v-else-if="finished">
              <button type="button" class="sx-btn sx-btn--soft sx-btn--lg" @click="restart"><sx-icon name="play"/>Начать снова</button>
              <button type="button" class="sx-btn sx-btn--go sx-btn--xl" @click="back"><sx-icon name="arrow-l"/>К заданиям</button>
            </template>
            <button v-else type="button" class="sx-btn sx-btn--go sx-btn--xl" @click="start"><sx-icon name="play"/>{{ state.paused ? 'Продолжить' : 'Начать работу' }}</button>
          </div>
        </footer>
      </template>

      <!-- Пауза: причина -->
      <sx-sheet :open="pausing" label="Причина паузы" @close="pausing = false">
        <div class="sx-modal__head"><h2>Пауза — почему?</h2><button type="button" class="sx-iconbtn" @click="pausing = false" aria-label="Закрыть"><sx-icon name="x"/></button></div>
        <div class="sx-reasons">
          <!-- «Конец смены» отмечает уход — отдельной плиткой внизу и только после подтверждения -->
          <button v-for="(t, k) in S.pauses" :key="k" type="button" class="sx-reason" :class="{ 'sx-reason--end': k === 'shift_end' }" @click="choose(k)"><span class="sx-reason__ico"><sx-icon :name="PAUSE_ICON[k] || 'pause'"/></span>{{ t }}</button>
        </div>
      </sx-sheet>

      <!-- Подтверждение -->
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

      <!-- Готово: все изделия задания на участке. В общем слое приложения — уход страницы (сдвиг) не уводит окно -->
      <teleport to="#sx-layer" defer>
        <transition name="sx-cele" :duration="calm ? 0 : { enter: 500, leave: 220 }">
          <div v-if="cele" class="sx-cele" @click.self="cele = false">
            <i v-for="(c, n) in CONFETTI" :key="n" class="sx-confetti" :style="c" aria-hidden="true"></i>
            <div ref="celeBox" class="sx-cele__box" role="dialog" aria-modal="true" aria-labelledby="sx-cele-h" tabindex="-1">
              <svg class="sx-cele__check" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg>
              <h2 id="sx-cele-h">Готово!</h2>
              <p>{{ celeText }}</p>
              <div class="sx-row">
                <button type="button" class="sx-btn sx-btn--go sx-btn--lg" @click="cele = false; back()"><sx-icon name="arrow-l"/>К заданиям</button>
                <button type="button" class="sx-btn sx-btn--ghost sx-btn--lg" @click="cele = false">Остаться</button>
              </div>
            </div>
          </div>
        </transition>
      </teleport>
    </div>`,
  setup() {
    const route = useRoute();
    const router = useRouter();
    const id = +route.params.id;
    const stCode = String(route.query.station || S.station || '');
    const d = ref(null);
    const state = ref({ done: {}, my: null, paused: null, working: [], total: 0, count: 0 });
    const pending = ref({}); // изделие → 'done' | 'undo' (ещё не подтверждено сервером)
    const error = ref('');
    const tab = ref('items');
    const idx = ref(0); // изделие на экране (при листании кнопкой — то, куда едем)
    const rest = ref(0); // где лента остановилась: рядом с ним чертежи остаются, пока лента едет к новому
    const track = ref(null);
    const pausing = ref(false);
    const ask = ref(null);
    const askView = ref(null); // что показывать, пока окно плавно закрывается
    watch(ask, (v) => { if (v) askView.value = v; });
    const cele = ref(false);
    const celeBox = ref(null);
    const mapsSeen = ref(false);

    const st = computed(() => d.value?.station || stationOf(stCode) || { code: stCode, name: '', icon: '', view: 'general' });
    const products = computed(() => d.value?.products || []);
    const mapsTab = computed(() => MAPS_TAB[st.value.view] || '');
    // Срок пересчитывается раз в сутки: due() читает часы, и новый объект каждую секунду перерисовывал бы весь экран
    const dayKey = computed(() => new Date(serverNow()).toDateString());
    let dueMemo = null;
    const dueTag = computed(() => {
      const s = d.value?.job.due_date || '';
      const key = `${dayKey.value}|${s}`;
      if (dueMemo?.key !== key) dueMemo = { key, tag: due(s) };
      return dueMemo.tag;
    });
    const bases = computed(() => products.value.map((p) => p.mark));
    const color = (m) => PALETTE[Math.max(0, bases.value.indexOf(String(m).split('#')[0])) % PALETTE.length];
    const warns = (p) => (p.warnings || []).filter((w) => !/цен|₸/i.test(w));

    // Отметка изделия с учётом ещё не отправленного
    const isDone = (m) => (pending.value[m] === 'done' ? true : pending.value[m] === 'undo' ? false : !!state.value.done[m]);
    // Изделия по позициям — один раз на изменение, в шаблоне только поиск (сотни изделий не перебираются на каждую кнопку)
    const unitsByBase = computed(() => {
      const m = new Map();
      for (const u of d.value?.units || []) {
        if (!m.has(u.base)) m.set(u.base, []);
        m.get(u.base).push(u);
      }
      return m;
    });
    const leftByBase = computed(() => {
      const m = new Map();
      for (const [b, us] of unitsByBase.value) m.set(b, us.filter((u) => !isDone(u.mark)).map((u) => u.mark));
      return m;
    });
    const NONE = [];
    const unitsOf = (p) => unitsByBase.value.get(p.mark) || NONE;
    const leftOf = (p) => leftByBase.value.get(p.mark) || NONE;
    const left = computed(() => (d.value?.units || []).filter((u) => !isDone(u.mark)).map((u) => u.mark));
    const total = computed(() => d.value?.units.length || 0);
    const doneN = computed(() => total.value - left.value.length);
    const pctDone = computed(() => (total.value ? Math.floor((doneN.value / total.value) * 100) : 0));
    const productDone = (p) => leftOf(p).length === 0;
    const celeText = computed(() => {
      const n = d.value ? d.value.job.number : '';
      return total.value === 1
        ? `Изделие задания ${n} сделано на участке «${st.value.name}».`
        : `Все ${plural(total.value, 'изделие', 'изделия', 'изделий')} задания ${n} сделаны на участке «${st.value.name}».`;
    });
    function unitClass(m) {
      const x = state.value.done[m];
      if (pending.value[m] === 'done') return 'is-done is-mine is-pending';
      if (pending.value[m] === 'undo') return 'is-pending';
      if (!x) return '';
      return x.mine ? 'is-done is-mine' : x.board ? 'is-done is-board' : 'is-done';
    }
    function unitWho(m) {
      if (pending.value[m]) return net.online ? 'отправляю…' : 'без связи — отправится';
      const x = state.value.done[m];
      if (!x) return '';
      return x.board ? 'отмечено на доске' : `${x.mine ? 'вы' : x.by} · ${hm(x.at)}`;
    }

    const tabs = computed(() => [
      { k: 'items', label: 'Изделия', icon: 'box', count: products.value.length },
      ...(mapsTab.value ? [{ k: 'maps', label: mapsTab.value, icon: 'layers', count: '' }] : []),
      { k: 'marks', label: 'Отметки', icon: 'grid', count: `${doneN.value}/${total.value}` },
    ]);
    const tabIdx = computed(() => Math.max(0, tabs.value.findIndex((t) => t.k === tab.value)));

    const working = computed(() => state.value.my && state.value.my.job_id === id && state.value.my.station === st.value.code);
    const elsewhere = computed(() => (state.value.my && !working.value ? state.value.my : null));
    const others = computed(() => state.value.working || []);
    // Всё отмечено и работа не идёт — задание на участке сделано
    const finished = computed(() => total.value > 0 && !left.value.length && !working.value);

    // Отметки — всегда объект «изделие → кто» (пустой список с сервера мог прийти как [])
    const norm = (x) => ({ ...x, done: x && x.done && !Array.isArray(x.done) ? x.done : {} });
    // Растёт с каждым действием и ответом на него: ответ запроса, начатого раньше, уже устарел и затёр бы свежее
    let seq = 0;
    let stale = false; // сервер отказал в действии — свериться с ним, как только очередь отправится
    async function load() {
      error.value = '';
      const was = state.value;
      try {
        const r = await get(`/shop/jobs/${id}?station=${encodeURIComponent(stCode)}`, { timeout: 40000 });
        d.value = r.data;
        // Пока грузилось, пришёл ответ на действие из очереди по этому заданию — его состояние свежее
        if (state.value === was) state.value = norm(r.data.state);
        await nextTick();
      } catch (e) { error.value = e.message; }
    }
    async function refresh() {
      if (!d.value || document.visibilityState !== 'visible') return;
      // Свои действия ещё не дошли — у сервера их пока нет, и его ответ вернул бы «Не начато» или «В работе»
      // поверх того, что уже на экране; свежее состояние придёт в ответе на действие
      if (queueBusy()) return;
      const at = seq;
      try {
        const r = await get(`/shop/jobs/${id}/state?station=${encodeURIComponent(stCode)}`);
        if (at !== seq || queueBusy()) return; // пока шёл запрос, было действие — ответ устарел
        state.value = norm(r.state);
        stale = false;
      } catch (e) { /* связь вернётся — обновим */ }
    }
    watch(queueBusy, (busy) => { if (!busy && stale) refresh(); });

    const base = () => ({ job_id: id, station: st.value.code });
    const send = (body) => { seq++; act({ ...base(), ...body }); };
    const nowStamp = () => '0000-00-00 ' + new Date(serverNow()).toTimeString().slice(0, 8);
    const workingHere = () => ({ job_id: id, station: st.value.code, started_ms: serverNow(), number: d.value.job.number });
    function start() {
      send({ type: 'start' });
      buzz(15);
      state.value = { ...state.value, my: workingHere(), paused: null };
    }
    // Всё уже отмечено — новая работа по заданию только осознанно (переделка), иначе часы идут на готовом задании
    function restart() {
      ask.value = { title: 'Начать работу снова?', text: 'Все изделия задания уже отмечены. Начинайте, только если нужна переделка: время работы снова пойдёт.', ok: 'Начать снова', yes: start };
    }
    function pause(reason) {
      pausing.value = false;
      send({ type: 'pause', reason });
      buzz(15);
      state.value = { ...state.value, my: null, paused: { reason: S.pauses[reason], at: nowStamp() } };
      if (reason === 'shift_end' && S.user.attendance?.open) {
        post('/me/attendance', { action: 'out' }).then(() => { S.user = { ...S.user, attendance: { open: false } }; toast('Уход отмечен — хорошего вечера'); }).catch(() => {});
      }
      if (reason === 'other_job' || reason === 'shift_end') back();
    }
    // «Конец смены» отмечает уход в табеле — случайное касание рядом с «Поломкой» не должно закрыть день
    function choose(reason) {
      if (reason !== 'shift_end') return pause(reason);
      pausing.value = false;
      const out = S.user?.attendance?.open;
      ask.value = { title: 'Закончить смену?', text: out ? `Работа встанет на паузу, уход будет отмечен в ${clock(serverNow())}.` : 'Работа встанет на паузу до следующей смены.',
        ok: 'Закончить смену', tone: 'bad', yes: () => pause('shift_end') };
    }
    function switchJob() {
      send({ type: 'pause', reason: 'other_job' });
      toast('Задание на паузе — выберите другое');
      back();
    }
    function finish() {
      const go = () => { send({ type: 'stop' }); toast('Работа по заданию закончена'); back(); };
      if (left.value.length) ask.value = { title: 'Закончить работу?', text: `Не отмечено ${plural(left.value.length, 'изделие', 'изделия', 'изделий')} — их можно отметить позже.`, ok: 'Закончить', yes: go };
      else go();
    }
    function markMany(marks) {
      if (!marks.length) return;
      const was = left.value.length;
      for (const m of marks) pending.value[m] = 'done';
      pending.value = { ...pending.value };
      send({ type: 'done', marks });
      buzz(marks.length > 1 ? [12, 50, 12] : 12);
      // Отметка запускает работу (так же делает сервер), а последняя на участке — заканчивает её
      if (left.value.length) { if (!working.value) state.value = { ...state.value, my: workingHere(), paused: null }; }
      else state.value = { ...state.value, my: null, paused: null };
      // Последние изделия задания отмечены — праздник
      if (was > 0 && left.value.length === 0) { cele.value = true; buzz([20, 60, 20, 60, 40]); }
    }
    function toggle(m) {
      if (pending.value[m]) return;
      const x = state.value.done[m];
      if (!x) return markMany([m]);
      if (!x.mine) { toast(x.board ? 'Отмечено на доске в программе — снять может мастер' : `Отметил ${x.by} — отменить может только он`, 'warn'); return; }
      ask.value = { title: `Отменить отметку ${m}?`, text: 'Изделие снова станет «не сделано».', ok: 'Отменить отметку', tone: 'bad', yes: () => {
        pending.value = { ...pending.value, [m]: 'undo' };
        send({ type: 'undo', marks: [m] });
      } };
    }
    const markAll = () => { ask.value = { title: `Отметить все оставшиеся (${left.value.length})?`, text: 'Все изделия задания будут отмечены как сделанные вами.', ok: 'Отметить все', yes: () => markMany(left.value) }; };
    // «Все N готовы» у изделия — тоже через подтверждение: кнопка над сеткой, промах перчаткой отметил бы всё разом
    function markProduct(p) {
      const n = leftOf(p).length;
      if (!n) return;
      ask.value = { title: `Отметить ${plural(n, 'изделие', 'изделия', 'изделий')} ${p.mark}?`, text: 'Будут отмечены как сделанные вами.', ok: 'Отметить', yes: () => markMany(leftOf(p)) };
    }
    const confirm = () => { const a = ask.value; ask.value = null; a?.yes(); };

    // Ответы сервера на действия: свежие отметки задания
    const clear = (it) => {
      const p = { ...pending.value };
      for (const m of it.body.marks || []) delete p[m];
      pending.value = p;
    };
    const offAct = onAct((r, it) => {
      seq++;
      if (it.body.job_id !== id || it.body.station !== st.value.code) return;
      if (r.state) state.value = norm(r.state);
      clear(it);
    });
    const offFail = onActFail((e, it) => {
      if (it.body.job_id !== id) return;
      clear(it);
      toast(e.message, 'bad', 6000);
      stale = true;
      refresh();
    });

    // Листание изделий: номер — по прокрутке, кнопки и точки — прокручивают (шаг — ширина изделия с промежутком)
    function step() {
      const el = track.value;
      if (!el) return 0;
      const [a, b] = el.children;
      return b ? b.offsetLeft - a.offsetLeft : el.clientWidth;
    }
    const clampIdx = (k) => Math.max(0, Math.min(products.value.length - 1, k));
    // Куда лента едет после кнопки или точки (не реактивно): пока едет, номер по прокрутке не трогаем —
    // иначе он откатывается к началу, второе быстрое нажатие теряется, а чертежи по пути то строятся, то убираются
    let target = null;
    let settleTimer = 0;
    const SETTLE_MS = 'onscrollend' in window ? 600 : 160; // без scrollend — «остановилась», если прокрутка затихла
    function settled() {
      clearTimeout(settleTimer);
      target = null;
      onScroll();
    }
    function onScroll() {
      const el = track.value, s = step();
      // Лента листается только вбок: фокус или «показать элемент» внутри изделия могли сдвинуть её по вертикали — вернуть
      if (el && el.scrollTop) el.scrollTop = 0;
      if (!el || s <= 0) return;
      if (target !== null) {
        if (Math.abs(el.scrollLeft - target * s) >= 2) {
          clearTimeout(settleTimer);
          settleTimer = setTimeout(settled, SETTLE_MS);
          return;
        }
        clearTimeout(settleTimer);
        target = null; // доехала
      }
      idx.value = clampIdx(Math.round(el.scrollLeft / s));
      rest.value = idx.value;
    }
    // Прокрутка закончилась не у цели (палец перехватил) — короткая проверка, что лента правда стоит
    function onScrollEnd() {
      if (target === null) return;
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settled, 80);
    }
    function go(k, smooth = true) {
      const el = track.value;
      if (!el) return;
      k = clampIdx(k);
      idx.value = k;
      const s = step(), x = k * s;
      // Уже стоит на нём: шаг из округлённых offsetLeft, привязка может держать ленту в паре пикселей от k·шаг
      if (Math.abs(el.scrollLeft - x) < 2 || (s > 0 && Math.round(el.scrollLeft / s) === k && Math.abs(el.scrollLeft - x) < s / 4)) {
        clearTimeout(settleTimer); target = null; rest.value = k; return;
      }
      target = k;
      el.scrollTo({ left: x, behavior: smooth && !calm.value ? 'smooth' : 'auto' });
      // Если прокрутки так и не случилось (событий нет) — цель всё равно отпустить, иначе лента «не слышит» палец
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settled, SETTLE_MS);
    }
    // Шаг от того, куда лента уже едет, а не от того, где она сейчас
    const move = (dir) => go((target !== null ? target : idx.value) + dir);
    // Чертёж — у текущего изделия, соседних и там, где лента стоит, пока едет к новому (промежуточные не строятся)
    const near = (k) => Math.abs(k - idx.value) <= 1 || Math.abs(k - rest.value) <= 1;
    // Лента — по высоте текущего изделия (иначе под коротким изделием пустое место до высоты самого длинного)
    let ro = null;
    function fit() {
      const el = track.value;
      const s = el && el.children[idx.value];
      if (s && s.offsetHeight) el.style.height = `${s.offsetHeight}px`;
    }
    function observe() {
      ro?.disconnect();
      if (!track.value) return;
      if (window.ResizeObserver) {
        ro = new ResizeObserver(() => fit());
        for (const c of track.value.children) ro.observe(c);
      }
      fit();
    }
    watch(idx, () => nextTick(fit));
    watch(() => products.value.length, () => nextTick(observe));
    // Стрелки клавиатуры (планшет с клавиатурой, компьютер мастера)
    function onKey(e) {
      // Праздник открыт: Esc закрывает его, стрелки не листают ленту под ним
      if (cele.value) { if (e.key === 'Escape') cele.value = false; return; }
      if (tab.value !== 'items' || pausing.value || ask.value || /INPUT|SELECT|TEXTAREA/.test(e.target?.tagName || '')) return;
      if (e.key === 'ArrowRight') move(1);
      else if (e.key === 'ArrowLeft') move(-1);
    }
    // Назад — по истории, если пришли со списка: иначе жест «назад» на Android вернул бы в только что оставленное задание
    const back = () => (window.history.state?.back === '/shop' ? router.back() : router.replace('/shop'));

    // Праздник: фокус в окно (экранный диктор читает его), после «Остаться» — обратно на изделие
    let celeFrom = null;
    watch(cele, (v) => {
      if (v) {
        celeFrom = document.activeElement;
        nextTick(() => celeBox.value?.focus({ preventScroll: true }));
      } else {
        const el = celeFrom;
        celeFrom = null;
        if (el?.isConnected && el.focus) el.focus({ preventScroll: true });
      }
    });

    let poll = null;
    onMounted(() => {
      load();
      poll = setInterval(refresh, 20000);
      window.addEventListener('keydown', onKey);
    });
    onUnmounted(() => { clearInterval(poll); clearTimeout(settleTimer); offAct(); offFail(); ro?.disconnect(); window.removeEventListener('keydown', onKey); });
    watch(tab, (t) => {
      if (t === 'maps') mapsSeen.value = true;
      if (t === 'items') nextTick(() => go(idx.value, false));
    });
    return { S, DESC, MANY, CONFETTI, PAUSE_ICON, calm, d, state, error, tab, tabs, tabIdx, idx, track, pausing, ask, askView, cele, celeBox, celeText, mapsSeen, st, products, mapsTab, dueTag, color, warns,
      unitsOf, leftOf, left, total, doneN, pctDone, productDone, isDone, unitClass, unitWho, working, elsewhere, others, finished, load, start, restart, pause, choose, switchJob, finish,
      markMany, markProduct, toggle, markAll, confirm, onScroll, onScrollEnd, go, move, near, back, hm };
  },
};
