import { api } from '../api.js';
import { auth, loadMe } from '../auth.js';
import { money } from '../format.js';
import StaffFiles from '../components/StaffFiles.js';
import OnboardingFlow, { DateParts } from '../components/OnboardingFlow.js';
import InstallHint from '../components/InstallHint.js';
import { SHOP_STATE, hhmmMs } from '../components/ShopNow.js';

const WD = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const WDS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
/** «2026-12-04 08:52:10» → Date по местному времени. */
export const parseDT = (s) => (s ? new Date(String(s).replace(' ', 'T')) : null);
export const hhmm = (s) => (s ? String(s).slice(11, 16) : '');
/** 3,25 → «3 ч 15 мин». */
export const dur = (h) => {
  const m = Math.max(0, Math.round((Number(h) || 0) * 60));
  return m < 60 ? `${m} мин` : `${Math.floor(m / 60)} ч${m % 60 ? ' ' + (m % 60) + ' мин' : ''}`;
};
/** Сквозная нумерация уроков (1, 2, 3…) — по порядку прохождения. */
const number = (d) => { let n = 0; for (const b of d.learn.blocks) for (const l of b.lessons) l.n = ++n; return d; };
export const dayLabel = (d) => { const x = parseDT(d + ' 12:00:00'); return `${x.getDate()} ${MON[x.getMonth()]}, ${WDS[x.getDay()]}`; };

/**
 * Личный кабинет сборщика / монтажника (только он у роли worker): смена («Пришёл / Ушёл»), учёба, профиль.
 * Сделан под телефон: крупные кнопки, вкладки внизу экрана.
 */
export default {
  name: 'CabinetView',
  components: { StaffFiles, OnboardingFlow, DateParts, InstallHint },
  template: `
    <div class="cab">
      <header class="cab-top">
        <span class="cab-ava" @click="ready && (tab = 'profile')">
          <img v-if="d && d.staff.photo" :src="d.staff.photo.url" alt="">
          <span v-else>{{ initials }}</span>
        </span>
        <div class="cab-top__who"><b>{{ auth.user && auth.user.name }}</b><small>{{ d ? d.staff.area_label + (d.staff.position ? ' · ' + d.staff.position : '') : 'Личный кабинет' }}</small></div>
        <button type="button" class="cab-top__btn" @click="logout" title="Выйти">Выйти</button>
      </header>

      <main class="cab-main">
        <p v-if="error" class="alert alert--error">{{ error }}</p>
        <p v-if="!d && !error" class="muted cab-load">Загружаю…</p>

        <!-- ===== Регистрация при первом входе (до неё кабинет закрыт) ===== -->
        <onboarding-flow v-if="d && !ready" :d="d" @update="take" />

        <!-- ===== Смена ===== -->
        <template v-if="ready && tab === 'today'">
          <section class="cab-clock" :class="{ 'is-on': open }">
            <div class="cab-clock__time">{{ clock }}</div>
            <div class="cab-clock__date">{{ dateLong }}</div>
            <div class="cab-clock__state">
              <template v-if="open">На работе с <b>{{ hhmm(open.in_at) }}</b> · {{ dur(openHours) }}</template>
              <template v-else-if="lastToday">Смена закрыта: {{ dayLine(todaySum) }}</template>
              <template v-else>Смена начинается в {{ d.attendance.shift.start }}</template>
            </div>
            <button type="button" class="cab-big" :class="open ? 'cab-big--out' : 'cab-big--in'" :disabled="busy" @click="mark">
              {{ open ? 'Ушёл' : 'Пришёл' }} <small>{{ open ? '— отметить уход' : '— отметить приход' }}</small>
            </button>
            <button v-if="!noteOpen" type="button" class="link-btn small cab-clock__note" @click="noteOpen = true">＋ комментарий к отметке</button>
            <input v-else v-model.trim="note" class="cab-input" maxlength="255" placeholder="Например: с 8:00 был на объекте у клиента">
            <p class="cab-clock__hint">Время ставит сервер, а не телефон. Забыли отметиться — скажите в отдел кадров, там поправят.</p>
          </section>

          <!-- Цех на планшетах (модуль включён): что сделал сегодня и за месяц, где сейчас; задания — на планшете -->
          <section v-if="shop" class="card cab-card cab-floor" :class="shop.now ? 'is-' + shop.now.state : ''">
            <div class="cab-card__head"><b>Цех</b><span v-if="shop.now" class="cab-floor__st" :class="'is-' + shop.now.state">{{ shopState(shop.now.state) }}</span></div>
            <p v-if="shop.now" class="cab-floor__now">Сейчас: {{ shopNowLine }}</p>
            <div class="cab-floor__nums">
              <div><small>Сегодня</small><span><b>{{ shop.today.count }}</b> изд. · {{ dur(shop.today.hours) }}</span>
                <b v-if="shop.today.amount != null" class="cab-floor__sum">{{ money(shop.today.amount) }}</b></div>
              <div><small>{{ shopMonth }}</small><span><b>{{ shop.month.count }}</b> изд. · {{ dur(shop.month.hours) }}</span>
                <b v-if="shop.month.amount != null" class="cab-floor__sum">{{ money(shop.month.amount) }}</b></div>
            </div>
            <a href="/shop" class="cab-next">
              <span class="cab-num">⚒</span><span><b>Открыть планшет</b><small>задания участка, карты раскроя, отметки сделанного</small></span><span class="cab-next__go">›</span>
            </a>
          </section>
          <a v-else-if="auth.modules.shop && d.staff.area === 'shop'" href="/shop" class="cab-next cab-shop">
            <span class="cab-num">⚒</span><span><b>Задания цеха</b><small>карты, изделия, отметки сделанного — как на планшете у станка</small></span><span class="cab-next__go">›</span>
          </a>

          <section v-if="d.learn.progress.lessons_total" class="card cab-card">
            <div class="cab-card__head"><b>Обучение</b><button type="button" class="link-btn small" @click="tab = 'learn'">все уроки</button></div>
            <div class="cab-bar"><i :style="{ width: lessonPct + '%' }"></i></div>
            <small class="muted">Изучено {{ d.learn.progress.lessons_done }} из {{ d.learn.progress.lessons_total }} уроков · тестов сдано {{ d.learn.progress.tests_passed }} из {{ d.learn.progress.tests_total }}</small>
            <router-link v-if="nextLesson" :to="'/me/lesson/' + nextLesson.id" class="cab-next">
              <span class="cab-num">{{ nextLesson.n }}</span>
              <span><small>{{ nextLesson.done ? 'Сдайте тест по уроку' : 'Следующий урок' }}</small><b>{{ nextLesson.title }}</b></span><span class="cab-next__go">›</span>
            </router-link>
            <router-link v-else-if="d.learn.final && !d.learn.final.passed" :to="'/me/test/' + d.learn.final.id" class="cab-next">
              <span class="cab-num">✓</span><span><small>Все уроки пройдены</small><b>{{ d.learn.final.title }}</b></span><span class="cab-next__go">›</span>
            </router-link>
          </section>

          <section class="card cab-card">
            <div class="cab-card__head"><b>Мои отметки</b><small class="muted">последние 2 недели</small></div>
            <div v-for="x in d.attendance.days" :key="x.day" class="cab-day">
              <span class="cab-day__d">{{ dayLabel(x.day) }}</span>
              <span class="cab-day__t">{{ dayLine(x) }}</span>
              <span v-if="x.late" class="pill pill--xs pill--orange" title="Пришёл позже начала смены">опоздание</span>
              <span v-if="x.open && x.day !== d.attendance.now.slice(0, 10)" class="pill pill--xs pill--red" title="Не отмечен уход">нет ухода</span>
            </div>
            <p v-if="!d.attendance.days.length" class="muted small">Отметок пока нет — нажмите «Пришёл», когда начнёте работу.</p>
          </section>
        </template>

        <!-- ===== Учёба ===== -->
        <template v-if="ready && tab === 'learn'">
          <section class="card cab-card cab-prog">
            <div class="cab-prog__nums">
              <div><b>{{ d.learn.progress.lessons_done }}/{{ d.learn.progress.lessons_total }}</b><small>уроков</small></div>
              <div><b>{{ d.learn.progress.tests_passed }}/{{ d.learn.progress.tests_total }}</b><small>тестов сдано</small></div>
              <div><b>{{ d.learn.progress.tests_avg != null ? d.learn.progress.tests_avg + '%' : '—' }}</b><small>средний балл</small></div>
            </div>
            <div class="cab-bar"><i :style="{ width: lessonPct + '%' }"></i></div>
            <small class="muted">Порядок: изучите урок и видео, отметьте урок изученным и сдайте тест по нему. После всех уроков — итоговый тест; его результат учитывается руководителем.</small>
          </section>

          <section v-for="b in d.learn.blocks" :key="b.area + b.name" class="cab-block">
            <h3 class="cab-block__t">{{ b.name }}</h3>
            <router-link v-for="l in b.lessons" :key="l.id" :to="'/me/lesson/' + l.id" class="cab-lesson" :class="{ 'is-done': l.done && (!l.test || l.test.passed) }">
              <span class="cab-num">{{ l.n }}</span>
              <span class="cab-lesson__t">
                <b>{{ l.title }}</b>
                <small>
                  <template v-if="l.minutes">{{ l.minutes }} мин</template>
                  <template v-if="l.test"> · тест: {{ l.test.best != null ? 'лучший ' + l.test.best + '%' : 'не сдан' }}</template>
                </small>
              </span>
              <span v-if="l.test && l.test.passed" class="cab-badge cab-badge--ok">сдан</span>
              <span v-else-if="l.test && l.test.attempts" class="cab-badge cab-badge--bad">пересдать</span>
              <span v-else-if="l.done" class="cab-badge">изучен</span>
              <span v-else class="cab-badge cab-badge--new">›</span>
            </router-link>
          </section>

          <section v-if="d.learn.final" class="card cab-card cab-final" :class="{ 'is-ok': d.learn.final.passed }">
            <span class="cab-eyebrow">Итоговый тест</span>
            <div class="cab-card__head"><b>{{ d.learn.final.title }}</b><small class="muted">{{ d.learn.final.questions }} вопросов · проходной балл {{ d.learn.final.pass_pct }}%</small></div>
            <p v-if="d.learn.final.best != null" class="small">Лучший результат: <b>{{ d.learn.final.best }}%</b> · попыток: {{ d.learn.final.attempts }}{{ d.learn.final.passed ? ' · сдан' : ' · не сдан' }}</p>
            <p v-else-if="d.learn.progress.lessons_done < d.learn.progress.lessons_total" class="small muted">Рекомендуется сначала пройти все уроки: вопросы охватывают все темы.</p>
            <router-link :to="'/me/test/' + d.learn.final.id" class="cab-big cab-big--test">{{ d.learn.final.attempts ? 'Пройти ещё раз' : 'Пройти итоговый тест' }}</router-link>
          </section>
          <p v-if="!d.learn.blocks.length" class="muted">Уроков пока нет — их добавит руководитель.</p>
        </template>

        <!-- ===== Профиль ===== -->
        <template v-if="ready && tab === 'profile'">
          <section class="card cab-card cab-me">
            <span class="cab-ava cab-ava--xl"><img v-if="d.staff.photo" :src="d.staff.photo.url" alt=""><span v-else>{{ initials }}</span></span>
            <b class="cab-me__name">{{ d.user.name }}</b>
            <small class="muted">логин {{ d.user.login }} · {{ d.staff.area_label }}{{ d.staff.position ? ' · ' + d.staff.position : '' }}</small>
            <small v-if="d.staff.birth_date" class="muted">дата рождения {{ dmy(d.staff.birth_date) }}</small>
          </section>

          <section class="card cab-card">
            <div class="cab-card__head"><b>Фото и удостоверение</b></div>
            <staff-files :staff="d.staff" @changed="load" />
            <small class="cab-note">Файлы видят только вы и отдел кадров. По прямой ссылке посторонним они не открываются.</small>
          </section>

          <section class="card cab-card">
            <label class="cab-field"><span>Телефон</span>
              <input type="tel" inputmode="tel" autocomplete="tel" v-model.trim="f.phone" class="cab-input" placeholder="+7 7__ ___ __ __" maxlength="20"></label>
            <div class="cab-field"><span>Дата рождения</span>
              <date-parts v-model="f.birth_date" :from="yearNow - 14" :to="yearNow - 80" /></div>
            <label class="cab-field"><span>Дата выхода на работу</span>
              <input type="date" v-model="f.hired_on" class="cab-input" :max="maxDate"></label>
            <small class="cab-note">ФИО, участок и должность меняет отдел кадров.</small>
            <button type="button" class="btn" :disabled="busy || !profileDirty" @click="saveProfile">Сохранить</button>
            <p v-if="saved" class="alert alert--ok">Сохранено</p>
          </section>

          <install-hint class="card cab-card" />

          <section class="card cab-card">
            <button type="button" class="btn btn--ghost" @click="pwOpen = true">Сменить пароль</button>
            <button type="button" class="btn btn--ghost" @click="logout">Выйти из кабинета</button>
          </section>
        </template>
      </main>

      <nav v-if="ready" class="cab-tabs">
        <button v-for="t in TABS" :key="t.k" type="button" :class="{ 'is-on': tab === t.k }" @click="tab = t.k">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="t.i" /></svg>{{ t.t }}
        </button>
      </nav>

      <div v-if="pwOpen" class="modal-back" @click.self="pwOpen = false">
        <form class="pw-modal" @submit.prevent="changePw">
          <h3 class="card__title">Сменить пароль</h3>
          <input type="text" :value="d && d.user.login" autocomplete="username" hidden>
          <label class="login__field">Текущий пароль<input v-model="pw.current" type="password" autocomplete="current-password" autocapitalize="none" required></label>
          <label class="login__field">Новый пароль<input v-model="pw.next" type="password" autocomplete="new-password" autocapitalize="none" placeholder="не короче 8 символов" minlength="8" required></label>
          <p v-if="pw.msg" class="alert" :class="pw.ok ? 'alert--ok' : 'alert--error'">{{ pw.msg }}</p>
          <div class="btn-row"><button class="btn btn--sm">Сохранить</button><button type="button" class="btn btn--ghost btn--sm" @click="pwOpen = false">Закрыть</button></div>
        </form>
      </div>
    </div>
  `,
  data: () => ({
    auth, d: null, error: '', busy: false, note: '', noteOpen: false, now: Date.now(), skew: 0, pwOpen: false, saved: false,
    pw: { current: '', next: '', msg: '', ok: false }, f: { hired_on: '', phone: '', birth_date: '' }, yearNow: new Date().getFullYear(),
    // Иконки вкладок — контуром (часы, книга, человек)
    TABS: [
      { k: 'today', t: 'Смена', i: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2' },
      { k: 'learn', t: 'Обучение', i: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5' },
      { k: 'profile', t: 'Профиль', i: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0' },
    ],
  }),
  computed: {
    tab: {
      get() { return ['learn', 'profile'].includes(this.$route.query.tab) ? this.$route.query.tab : 'today'; },
      set(v) { this.$router.replace({ query: v === 'today' ? {} : { tab: v } }); },
    },
    initials() { return String(auth.user?.name || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(); },
    serverNow() { return new Date(this.now + this.skew); },
    clock() { const t = this.serverNow; return String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0'); },
    dateLong() { const t = this.serverNow; return `${WD[t.getDay()]}, ${t.getDate()} ${MON[t.getMonth()]}`; },
    /** Регистрация пройдена — открыты смена, обучение, профиль. */
    ready() { return !!this.d && !!this.d.onboarding?.done; },
    open() { return this.d?.attendance.open || null; },
    /** Работа в цеху (модуль включён, сотрудник цеха): сегодня, месяц, что делает сейчас. */
    shop() { return this.d?.shop || null; },
    shopMonth() { const m = Number(String(this.shop?.month?.month || '').slice(5, 7)); return MONTHS[m - 1] || 'Месяц'; },
    /** «работает — «Распил», задание Ц-2026-0012 с 10:15» */
    shopNowLine() {
      const x = this.shop?.now;
      if (!x) return '';
      let s = SHOP_STATE[x.state] || '';
      if (x.station_name) s += ` — «${x.station_name}»`;
      if (x.job_id) s += `, задание ${x.number || x.job_id}`;
      if (x.since_ms) s += ` с ${hhmmMs(x.since_ms)}`;
      return s;
    },
    openHours() { return this.open ? (this.serverNow - parseDT(this.open.in_at)) / 3600000 : 0; },
    todaySum() { const t = this.d?.attendance.now.slice(0, 10); return this.d?.attendance.days.find((x) => x.day === t) || null; },
    lastToday() { return this.todaySum && !this.todaySum.open; },
    lessonPct() { const p = this.d?.learn.progress; return p && p.lessons_total ? Math.round(p.lessons_done * 100 / p.lessons_total) : 0; },
    /** Что делать дальше: первый неизученный урок или урок с несданным тестом. */
    nextLesson() {
      const all = (this.d?.learn.blocks || []).flatMap((b) => b.lessons);
      return all.find((l) => !l.done) || all.find((l) => l.test && !l.test.passed) || null;
    },
    maxDate() { const t = new Date(); return `${t.getFullYear() + 1}-12-31`; },
    profileDirty() {
      const d = this.d;
      return !!d && ((this.f.hired_on || '') !== (d.staff.hired_on || '') || (this.f.phone || '') !== (d.user.phone || '') || (this.f.birth_date || '') !== (d.staff.birth_date || ''));
    },
  },
  async mounted() {
    await this.load();
    if (this.gone) return; // ушли со страницы, пока грузилось, — таймер и слушатель не нужны
    // Часы — раз в 15 секунд; смена и цех — раз в минуту и при возврате на экран (отметки с планшета видны сразу)
    let n = 0;
    this.timer = setInterval(() => { this.now = Date.now(); if (++n % 4 === 0) this.refresh(); }, 15000);
    this.onVis = () => { if (document.visibilityState === 'visible') this.refresh(); };
    document.addEventListener('visibilitychange', this.onVis);
  },
  unmounted() {
    this.gone = true;
    clearInterval(this.timer);
    document.removeEventListener('visibilitychange', this.onVis);
  },
  methods: {
    hhmm, dur, dayLabel, money,
    shopState: (s) => SHOP_STATE[s] || '',
    dmy: (s) => (s ? `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}` : ''),
    dayLine(x) { return x ? `${x.in}–${x.out || '…'}${x.hours ? ' · ' + dur(x.hours) : ''}` : ''; },
    async load() {
      try {
        this.take(await api.cabinet());
        this.error = '';
      } catch (e) { this.error = e.message; }
    },
    /** Данные кабинета с сервера (после загрузки, сохранения профиля, шага регистрации). */
    take(r) {
      this.d = number(r);
      this.sync(this.d.attendance);
      this.f = { hired_on: this.d.staff.hired_on || '', phone: this.d.user.phone || '', birth_date: this.d.staff.birth_date || '' };
      if (auth.user) auth.user.name = this.d.user.name;
      // Регистрация пройдена или снова нужна (сброс пароля) — обновить вход, чтобы открылись уроки и тесты
      if (auth.user && !!auth.user.onboard === this.d.onboarding.done) loadMe().catch(() => {});
    },
    /** Тихо обновить смену и цех, не трогая профиль (поля могут быть в правке). */
    async refresh() {
      if (!this.ready || this.busy || document.visibilityState !== 'visible' || Date.now() - (this.refreshedAt || 0) < 5000) return;
      this.refreshedAt = Date.now();
      try {
        const r = await api.cabinet();
        if (this.busy || !this.d) return;
        this.d.attendance = r.attendance;
        this.d.shop = r.shop || null;
        this.sync(r.attendance);
      } catch (e) { /* нет сети — обновим в следующий раз */ }
    },
    /** Часы на экране — по серверу (у телефона время может убегать). */
    sync(att) { this.skew = parseDT(att.now) - Date.now(); this.now = Date.now(); },
    /** Координаты, если телефон разрешит (не дольше 4 секунд; без них отметка всё равно ставится). */
    geo() {
      if (!navigator.geolocation || !window.isSecureContext) return Promise.resolve(null);
      return new Promise((ok) => {
        const t = setTimeout(() => ok(null), 4000);
        navigator.geolocation.getCurrentPosition(
          (p) => { clearTimeout(t); ok({ lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy) }); },
          () => { clearTimeout(t); ok(null); }, { enableHighAccuracy: false, timeout: 3500, maximumAge: 120000 });
      });
    },
    async mark() {
      const action = this.open ? 'out' : 'in';
      if (action === 'out' && !confirm(`Отметить уход в ${this.clock}?`)) return;
      this.busy = true;
      this.error = '';
      let ok = false;
      try {
        const r = await api.cabinetMark({ action, note: this.note, geo: await this.geo() });
        this.d.attendance = r.attendance;
        this.sync(r.attendance);
        this.note = '';
        this.noteOpen = false;
        ok = true;
        if (navigator.vibrate) navigator.vibrate(60);
      } catch (e) {
        this.error = e.message;
        await this.load();
      } finally { this.busy = false; }
      // Уход закрывает и работу в цеху — обновить карточку «Цех»
      if (ok && this.shop) { this.refreshedAt = 0; this.refresh(); }
    },
    async saveProfile() {
      this.busy = true;
      this.error = '';
      try {
        this.take(await api.cabinetProfile({ hired_on: this.f.hired_on || '', phone: this.f.phone || '', birth_date: this.f.birth_date || '' }));
        this.saved = true;
        setTimeout(() => { this.saved = false; }, 2000);
      } catch (e) {
        this.error = e.errors && Object.keys(e.errors).length ? Object.values(e.errors).join('; ') : e.message;
      } finally { this.busy = false; }
    },
    async changePw() {
      try {
        await api.changePassword(this.pw.current, this.pw.next);
        Object.assign(this.pw, { current: '', next: '', msg: 'Пароль изменён', ok: true });
      } catch (e) {
        Object.assign(this.pw, { msg: e.errors && Object.keys(e.errors).length ? Object.values(e.errors).join('; ') : e.message, ok: false });
      }
    },
    async logout() {
      await api.logout().catch(() => {});
      await loadMe().catch(() => {});
      this.$router.push('/login');
    },
  },
};
