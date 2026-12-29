// Экран входа планшета цеха — первая страница планшета участка: плитки сотрудников этого участка (кто уже работает,
// на паузе, на смене, ушёл) во весь экран без прокрутки, касание — PIN — и сразу работа: приход отмечается сам,
// незаконченное задание открывается. На любом устройстве — логин и пароль. После первого входа по паролю — придумать PIN.
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue';
import { useRouter } from 'vue-router';
import { S, take, boot, toast, clock, dayLong, rememberPw, setStation, outDone } from './store.js';
import { post } from './net.js';
import { Icon, StationIcon, Sheet, Avatar, buzz } from './ui.js';
import { LangSwitch } from '../i18n.js';

// Состояние сотрудника сегодня — подпись на плитке
const STATE = { work: 'работает', pause: 'пауза', left: 'ушёл' };
// Плитка: не крупнее и не мельче этого (px); мельче — список листается внутри, а не сжимается до нечитаемого
const TILE_MAX = 240, TILE_MIN = 132;

export { Avatar };

/** Клавиатура PIN: точки, 0–9, стереть, войти. */
export const PinPad = {
  name: 'PinPad',
  components: { SxIcon: Icon },
  props: { busy: Boolean, error: String, title: String, max: { type: Number, default: 6 } },
  emits: ['done', 'cancel'],
  template: `
    <div class="sx-pin">
      <div class="sx-pin__title">{{ title }}</div>
      <div class="sx-pin__dots" :class="{ 'is-bad': error }" :key="shake"><i v-for="k in Math.max(4, pin.length)" :key="k" :class="{ 'is-on': k <= pin.length }"></i></div>
      <p class="sx-pin__err" role="alert">{{ error || ' ' }}</p>
      <div class="sx-pin__keys">
        <button v-for="d in [1,2,3,4,5,6,7,8,9]" :key="d" type="button" class="sx-key" :disabled="busy" @click="press(String(d))">{{ d }}</button>
        <button type="button" class="sx-key sx-key--soft" :disabled="busy" @click="$emit('cancel')">Отмена</button>
        <button type="button" class="sx-key" :disabled="busy" @click="press('0')">0</button>
        <button type="button" class="sx-key sx-key--soft" :disabled="busy || !pin" @click="erase" aria-label="Стереть"><sx-icon name="backspace"/></button>
      </div>
      <button type="button" class="sx-btn sx-btn--go sx-btn--xl sx-pin__ok" :disabled="busy || pin.length < 4" @click="$emit('done', pin)">
        <span v-if="busy" class="sx-loader"><i></i><i></i><i></i></span><template v-else><sx-icon name="login"/>Войти</template>
      </button>
    </div>`,
  setup(props, { emit }) {
    const pin = ref('');
    const shake = ref(0);
    const press = (d) => {
      buzz(8);
      if (pin.value.length < props.max) pin.value += d;
      if (pin.value.length === props.max) emit('done', pin.value);
    };
    const erase = () => { pin.value = pin.value.slice(0, -1); };
    // Неверный PIN — точки трясутся (каждый раз заново) и стираются
    watch(() => props.error, (e) => { if (e) { pin.value = ''; shake.value++; buzz([30, 40, 30]); } });
    const onKey = (e) => {
      if (props.busy) return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') erase();
      else if (e.key === 'Enter' && pin.value.length >= 4) emit('done', pin.value);
      else if (e.key === 'Escape') emit('cancel');
    };
    onMounted(() => window.addEventListener('keydown', onKey));
    onUnmounted(() => window.removeEventListener('keydown', onKey));
    return { pin, shake, press, erase };
  },
};

/** Придумать PIN (два раза) — подтверждается паролем (если пароль только что ввели — не спрашиваем снова). */
export const PinSetup = {
  name: 'PinSetup',
  components: { SxIcon: Icon },
  props: { password: { type: String, default: '' } },
  emits: ['done', 'skip'],
  template: `
    <div class="sx-card sx-pinset">
      <div class="sx-pinset__head"><span class="sx-logo"><sx-icon name="key"/></span><h2>PIN для входа на планшете</h2></div>
      <p class="sx-muted">4–6 цифр. На планшете участка вы будете входить так: своё фото → PIN. Пароль остаётся для телефона и компьютера.</p>
      <div class="sx-pinset__grid">
        <label class="sx-field"><span>Новый PIN</span><input v-model="a" class="sx-input sx-input--pin" inputmode="numeric" maxlength="6" autocomplete="off" type="password"></label>
        <label class="sx-field"><span>Ещё раз</span><input v-model="b" class="sx-input sx-input--pin" inputmode="numeric" maxlength="6" autocomplete="off" type="password"></label>
        <label v-if="!password" class="sx-field sx-field--wide"><span>Ваш пароль (для подтверждения)</span><input v-model="pw" class="sx-input" type="password" autocomplete="current-password"></label>
      </div>
      <p v-if="error" class="sx-alert sx-alert--bad"><sx-icon name="alert"/>{{ error }}</p>
      <div class="sx-row">
        <button type="button" class="sx-btn sx-btn--go sx-btn--lg" :disabled="busy" @click="save"><sx-icon name="check"/>{{ busy ? 'Сохраняю…' : 'Сохранить PIN' }}</button>
        <button type="button" class="sx-btn sx-btn--ghost sx-btn--lg" :disabled="busy" @click="$emit('skip')">Позже</button>
      </div>
    </div>`,
  setup(props, { emit }) {
    const a = ref(''), b = ref(''), pw = ref(''), error = ref(''), busy = ref(false);
    async function save() {
      error.value = '';
      if (!/^\d{4,6}$/.test(a.value)) { error.value = 'PIN — от 4 до 6 цифр'; return; }
      if (a.value !== b.value) { error.value = 'PIN не совпадает — введите ещё раз'; return; }
      busy.value = true;
      try {
        const r = await post('/shop/pin', { pin: a.value, password: props.password || pw.value });
        S.user = r.user;
        toast('PIN сохранён — на планшете входите по нему');
        emit('done');
      } catch (e) { error.value = e.message; } finally { busy.value = false; }
    }
    return { a, b, pw, error, busy, save };
  },
};

export default {
  name: 'LoginScreen',
  components: { Avatar, PinPad, PinSetup, SxIcon: Icon, StationIcon, SxSheet: Sheet, LangSwitch },
  template: `
    <div class="sx-login" :class="{ 'sx-login--tiles': tiles }">
      <header class="sx-login__head">
        <div class="sx-brand"><span class="sx-logo"><sx-icon name="window"/></span><span><b>{{ S.company || 'Proplex' }}</b><small>Цех</small></span></div>
        <div class="sx-login__clock"><b>{{ clock(S.now) }}</b><span class="sx-cap">{{ dayLong(S.now) }}</span></div>
      </header>

      <p v-if="S.bootError" class="sx-alert sx-alert--bad"><sx-icon name="wifi-off"/>{{ S.bootError }} <button type="button" class="sx-btn sx-btn--sm sx-btn--soft" @click="boot"><sx-icon name="refresh"/>Повторить</button></p>

      <!-- Модуль не подключён -->
      <section v-if="S.ready && !S.module && !S.bootError" class="sx-card sx-hero">
        <div class="sx-hero__ico"><sx-icon name="sliders"/></div>
        <h1>Цех на планшете не подключён</h1>
        <p class="sx-muted">Это дополнительный модуль программы. Его включает администратор: «Производство → Цех на планшетах».</p>
        <a class="sx-btn sx-btn--soft sx-btn--lg" href="/">Открыть программу<sx-icon name="arrow-r"/></a>
      </section>

      <!-- Плитки сотрудников подключённого планшета: размер — по месту на экране, чтобы все были видны сразу -->
      <template v-else-if="tiles">
        <div class="sx-login__title">
          <h1>Кто работает?</h1>
          <lang-switch class="sx-login__lang" />
          <p class="sx-login__where"><span><sx-icon name="tablet"/>Планшет «{{ S.terminal.name }}»</span><span v-if="termStation"><station-icon :st="termStation" size="xs"/>{{ termStation.name }}</span></p>
        </div>
        <div ref="grid" class="sx-people" :class="{ 'is-scroll': fit.scroll }" :style="{ '--cols': fit.cols, '--tw': fit.w + 'px', '--th': fit.h + 'px', '--ava': fit.ava + 'px' }">
          <button v-for="(w, k) in shown" :key="w.id" type="button" class="sx-person" :class="w.state ? 'is-' + w.state : ''"
            :style="{ animationDelay: Math.min(k, 12) * 35 + 'ms' }" :aria-label="w.name + (badge(w) ? ', ' + badge(w) : '')" @click="choose(w)">
            <avatar :id="w.id" :name="w.name" :photo="w.photo"/>
            <b class="sx-person__name">{{ w.name }}</b>
            <!-- Строка состояния есть всегда (пустая — тоже): обновление после входа другого сотрудника не двигает плитки -->
            <span class="sx-person__state"><span v-if="badge(w)" class="sx-person__badge"><i v-if="w.state === 'work'" class="sx-live"></i>{{ badge(w, fit.w < 150) }}</span></span>
          </button>
          <section v-if="!shown.length" class="sx-card sx-empty sx-people__empty">
            <div class="sx-empty__ico"><sx-icon name="users"/></div>
            <p v-if="hiddenN" class="sx-muted">К участку этого планшета пока никто не назначен — нажмите «Все сотрудники» ниже.</p>
            <p v-else class="sx-muted">Здесь появятся сотрудники, которые задали PIN. Первый раз войдите по логину и паролю — программа предложит придумать PIN.</p>
          </section>
        </div>
        <div class="sx-login__foot">
          <button v-if="hiddenN" type="button" class="sx-btn sx-btn--soft" @click="all = !all"><sx-icon name="users"/>{{ all ? 'Только этот участок' : 'Все сотрудники (+' + hiddenN + ')' }}</button>
          <button type="button" class="sx-btn sx-btn--ghost" @click="mode = 'password'"><sx-icon name="key"/>Войти по логину и паролю</button>
        </div>
      </template>

      <!-- PIN -->
      <sx-sheet :open="mode === 'pin' && !!who" center size="pin" :label="'Вход по PIN' + (who ? ' — ' + who.name : '')" @close="cancelPin">
        <template v-if="who">
          <div class="sx-pin__who"><avatar :id="who.id" :name="who.name" :photo="who.photo" size="lg"/><b>{{ who.name }}</b></div>
          <pin-pad :busy="busy" :error="error" title="Введите PIN" @done="pinLogin" @cancel="cancelPin"/>
        </template>
      </sx-sheet>

      <!-- Логин и пароль -->
      <section v-if="S.module && (mode === 'password' || !S.terminal)" class="sx-card sx-loginform">
        <h1><span class="sx-logo"><sx-icon name="user"/></span>Вход в цех</h1>
        <p class="sx-muted" v-if="!S.terminal">Логин и пароль — те же, что в программе. Чтобы входить по PIN, этот планшет подключают к участку (после входа администратора или мастера).</p>
        <form @submit.prevent="pwLogin" class="sx-loginform__grid">
          <label class="sx-field"><span>Логин</span><input v-model.trim="login" class="sx-input" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false"></label>
          <label class="sx-field"><span>Пароль</span><input v-model="password" class="sx-input" type="password" autocomplete="current-password"></label>
          <p v-if="error" class="sx-alert sx-alert--bad"><sx-icon name="alert"/>{{ error }}</p>
          <button type="submit" class="sx-btn sx-btn--go sx-btn--xl" :disabled="busy || !login || !password">
            <span v-if="busy" class="sx-loader"><i></i><i></i><i></i></span><template v-else><sx-icon name="login"/>Войти</template>
          </button>
          <button v-if="S.terminal" type="button" class="sx-btn sx-btn--ghost" @click="mode = 'tiles'; error = ''"><sx-icon name="arrow-l"/>К сотрудникам</button>
        </form>
      </section>
    </div>`,
  setup() {
    const router = useRouter();
    const mode = ref('tiles');
    const who = ref(null);
    const busy = ref(false);
    const error = ref('');
    const login = ref('');
    const password = ref('');
    const all = ref(false);
    const tiles = computed(() => S.module && !!S.terminal && mode.value !== 'password');
    const termStation = computed(() => S.stations.find((s) => s.code === S.terminal?.station) || null);
    // Сначала свои (назначены на участок планшета), по кнопке «Все сотрудники» — за ними остальные
    const shown = computed(() => [...S.workers.filter((w) => w.here), ...(all.value ? S.workers.filter((w) => !w.here) : [])]);
    const hiddenN = computed(() => S.workers.filter((w) => !w.here).length);
    // В узкой плитке время прихода — без «на смене» (полностью — в подписи для экранного диктора)
    const badge = (w, short = false) => (w.state === 'here' ? (w.att_in ? `${short ? 'с' : 'на смене с'} ${w.att_in}` : 'на смене') : STATE[w.state] || '');

    // Сетка плиток — под место на экране: перебираем число столбцов и берём то, при котором плитка крупнее всего.
    // Плитка чуть выше ширины (фото, имя в две строки, состояние). Совсем много людей — плитки не мельче TILE_MIN, список листается
    const grid = ref(null);
    const fit = ref({ cols: 4, w: 180, h: 200, ava: 96, scroll: false });
    function measure() {
      const el = grid.value;
      if (!el || !el.clientWidth || !el.clientHeight) return;
      const n = Math.max(1, shown.value.length);
      const W = el.clientWidth, H = el.clientHeight, G = W < 700 ? 10 : 14;
      let best = null;
      for (let c = 1; c <= n; c++) {
        const r = Math.ceil(n / c);
        const w = Math.min(TILE_MAX, (W - G * (c - 1)) / c), h = Math.min(TILE_MAX, (H - G * (r - 1)) / r);
        const s = Math.min(w / 0.82, h); // размер плитки — по меньшему из «хватает ширины» и «хватает высоты»
        if (!best || s >= best.s) best = { c, w, h, s };
      }
      let { c: cols, w, h } = best;
      const scroll = h < TILE_MIN;
      if (scroll) { cols = Math.max(1, Math.floor((W + G) / (TILE_MIN * 0.9 + G))); w = (W - G * (cols - 1)) / cols; h = TILE_MIN + 18; }
      // Фото — что остаётся от плитки за вычетом полей и промежутков (42px), строки состояния (24px) и имени в две строки
      // (2.4em при шрифте .95em — растёт со шрифтом экрана)
      const em = parseFloat(getComputedStyle(el).fontSize) || 16;
      const ava = Math.round(Math.max(44, Math.min(112, h - 66 - 2.3 * em, w - 28)));
      fit.value = { cols, w: Math.floor(w), h: Math.floor(h), ava, scroll };
    }
    let ro = null;
    function observe() {
      ro?.disconnect();
      if (!grid.value) return;
      if (window.ResizeObserver) { ro = new ResizeObserver(() => measure()); ro.observe(grid.value); }
      measure();
    }
    watch(grid, () => nextTick(observe));
    watch(() => shown.value.length, () => nextTick(measure));
    onMounted(() => nextTick(observe));
    onUnmounted(() => ro?.disconnect());

    const choose = (w) => { who.value = w; error.value = ''; mode.value = 'pin'; };
    const cancelPin = () => { if (!busy.value) { mode.value = 'tiles'; error.value = ''; } };
    // После входа по PIN: приход отмечен сам — сказать; было незаконченное задание — сразу в него,
    // иначе — список заданий (а не экран, где остановился прежний сотрудник)
    function afterPin(r) {
      if (r.auto_in) toast(`Приход отмечен в ${clock(r.auto_in.in_ms)}`);
      const res = r.resume;
      const ok = res && res.job_id && (S.user?.stations || []).includes(res.station) && S.stations.some((x) => x.code === res.station);
      if (ok) {
        setStation(res.station);
        router.replace({ path: `/shop/job/${res.job_id}`, query: { station: res.station } });
      } else if (router.currentRoute.value.path !== '/shop') router.replace('/shop');
    }
    async function pinLogin(pin) {
      busy.value = true; error.value = '';
      try {
        const r = await post('/shop/public/pin', { user_id: who.value.id, pin });
        outDone();
        take(r);
        mode.value = 'tiles';
        afterPin(r);
      } catch (e) {
        error.value = e.message;
      } finally { busy.value = false; }
    }
    async function pwLogin() {
      busy.value = true; error.value = '';
      try {
        await post('/auth/login', { login: login.value, password: password.value });
        outDone();
        // Пароль нужен ещё один раз — подтвердить новый PIN (если сотрудник его сейчас задаст); через 5 минут забываем
        rememberPw(password.value);
        password.value = '';
        await boot();
      } catch (e) {
        error.value = e.status === 401 ? 'Неверный логин или пароль' : e.message;
      } finally { busy.value = false; }
    }
    return { S, mode, who, busy, error, login, password, all, tiles, termStation, shown, hiddenN, badge, grid, fit, choose, cancelPin, pinLogin, pwLogin, boot, clock, dayLong };
  },
};
