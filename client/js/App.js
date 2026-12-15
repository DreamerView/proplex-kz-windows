import { auth, can, loadMe } from './auth.js';
import { api } from './api.js';

// Меню: в боковой панели — крупные разделы, их части — вкладками в шапке страницы (ничего не потеряно, движений меньше)
const t = (to, label, match, caps) => ({ to, label, match, caps });

/**
 * Значки меню для темы «Apple»: свои простые линейные рисунки (поле 20×20, линия задаётся в CSS, цвет — currentColor).
 * tint — цвет плитки раздела (системная палитра). В «Классике» и «Океане» меню рисуется прежними символами (icon).
 */
const ICONS = {
  calc: 'M6 2.75h8A2.25 2.25 0 0 1 16.25 5v10A2.25 2.25 0 0 1 14 17.25H6A2.25 2.25 0 0 1 3.75 15V5A2.25 2.25 0 0 1 6 2.75ZM6.75 5.75h6.5v2.5h-6.5ZM7 11.5h.01M10 11.5h.01M13 11.5h.01M7 14.25h.01M10 14.25h.01M13 14.25h.01',
  orders: 'M5.5 2.75h9a1.75 1.75 0 0 1 1.75 1.75v11a1.75 1.75 0 0 1-1.75 1.75h-9a1.75 1.75 0 0 1-1.75-1.75v-11A1.75 1.75 0 0 1 5.5 2.75ZM7 7h6M7 10h6M7 13h3.5',
  supply: 'M10 2.75l6.25 3.4v7.7L10 17.25l-6.25-3.4v-7.7ZM3.75 6.15 10 9.6l6.25-3.45M10 9.6v7.65M6.9 4.45l6.25 3.45',
  production: 'M2.75 16.25V9.5L7 12.1V9.5l4.25 2.6V4.25h4.5v12ZM6.25 14.25h1.5M10.25 14.25h1.5',
  hr: 'M7.75 9.25a2.75 2.75 0 1 0 0-5.5 2.75 2.75 0 0 0 0 5.5ZM2.75 16.25c.45-2.85 2.4-4.5 5-4.5s4.55 1.65 5 4.5M13.5 9.25a2.25 2.25 0 1 0 0-4.5M14.75 11.95c1.45.4 2.3 1.85 2.5 4.3',
  window: 'M4.75 2.75h10.5a2 2 0 0 1 2 2v10.5a2 2 0 0 1-2 2H4.75a2 2 0 0 1-2-2V4.75a2 2 0 0 1 2-2ZM10 2.75v14.5M12.4 8.9v2.2',
  tag: 'M4.5 2.75h5.8l6.95 6.95-7.55 7.55-6.95-6.95V4.5a1.75 1.75 0 0 1 1.75-1.75ZM7 8.25a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5Z',
  admin: 'M3 6.25h7.5M14.5 6.25H17M3 13.75h2.5M9.5 13.75H17M12.5 8.25a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM7.5 15.75a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  sidebar: 'M4.5 3.25h11a2 2 0 0 1 2 2v9.5a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-9.5a2 2 0 0 1 2-2ZM7.75 3.25v13.5',
  burger: 'M3.5 5.5h13M3.5 10h13M3.5 14.5h13',
  check: 'M4.75 10.5l3.5 3.5 7-7.75',
};
const NAV = [
  { group: 'Работа', items: [
    { label: 'Быстрый расчёт', icon: '⊞', svg: ICONS.calc, tint: '#007aff', tabs: [t('/calc', 'Быстрый расчёт', (p) => p.startsWith('/calc'), ['calc'])] },
    { label: 'Заказы и клиенты', icon: '▤', svg: ICONS.orders, tint: '#ff9500', tabs: [
      t('/orders', 'Заказы', (p) => p.startsWith('/orders'), ['orders', 'orders.view']),
      t('/clients', 'Клиенты', (p) => p.startsWith('/clients'), ['clients', 'orders']),
    ] },
    { label: 'Снабжение', icon: '⇄', svg: ICONS.supply, tint: '#30b0c7', tabs: [
      t('/purchase', 'Потребность', (p) => p === '/purchase', ['purchase', 'purchase.view']),
      t('/purchase-orders', 'Заказы поставщикам', (p) => p.startsWith('/purchase-orders'), ['purchase', 'purchase.view']),
      t('/stock', 'Склад', (p) => p.startsWith('/stock'), ['purchase', 'purchase.view', 'jobs', 'cutting']),
    ] },
    { label: 'Производство', icon: '⚒', svg: ICONS.production, tint: '#5856d6', tabs: [
      t('/jobs', 'Задания в цех', (p) => p === '/jobs' || /^\/jobs\/\d/.test(p), ['jobs', 'jobs.view']),
      // Раскрой профиля и стекла по заказам без задания (внутри задания они — его шаги); профиль ↔ стекло — переключателем на странице
      t('/cutting', 'Раскрой без задания', (p) => p === '/cutting' || p.startsWith('/cutting/'), ['cutting', 'cutting.view']),
      // Дополнительный модуль: вкладка видна, когда он включён (администратору — всегда, чтобы включить)
      { ...t('/jobs/floor', 'Цех на планшетах', (p) => p.startsWith('/jobs/floor'), ['shop', 'hr', 'reports']), when: () => auth.modules.shop || can('system') },
    ] },
    // Сборщики и монтажники: документы, посещаемость, обучение и тесты
    { label: 'Отдел кадров', icon: '☺', svg: ICONS.hr, tint: '#34c759', tabs: [
      t('/hr', 'Сотрудники', (p) => p === '/hr' || p.startsWith('/hr/staff'), ['hr']),
      t('/hr/attendance', 'Посещаемость', (p) => p.startsWith('/hr/attendance'), ['hr']),
      t('/hr/training', 'Обучение', (p) => p.startsWith('/hr/training'), ['training', 'hr']),
      t('/hr/settings', 'Пороги и смена', (p) => p.startsWith('/hr/settings'), ['hr']),
    ] },
  ] },
  { group: 'Настройки', items: [
    { label: 'Сборка окна', icon: '⌘', svg: ICONS.window, tint: '#af52de', tabs: [
      t('/bases', 'Профильные системы', (p) => p.startsWith('/bases'), ['catalog', 'rules']),
      t('/hw-kits', 'Фурнитура', (p) => p.startsWith('/hw-kits'), ['catalog']),
      t('/rules', 'Правила конструктора', (p) => p.startsWith('/rules'), ['rules']),
    ] },
    { label: 'Материалы и цены', icon: '▦', svg: ICONS.tag, tint: '#ff2d55', tabs: [t('/catalog', 'Материалы и цены', (p) => p.startsWith('/catalog'), ['catalog'])] },
  ] },
  { group: 'Администрирование', items: [
    { label: 'Администрирование', icon: '⛁', svg: ICONS.admin, tint: '#8e8e93', tabs: [
      t('/users', 'Пользователи и права', (p) => p.startsWith('/users'), ['users']),
      t('/company', 'Компания и КП', (p) => p.startsWith('/company'), ['company']),
      t('/history', 'История изменений', (p) => p.startsWith('/history'), ['catalog', 'rules', 'users']),
      t('/system', 'Обновления и копии', (p) => p.startsWith('/system'), ['system']),
    ] },
  ] },
];

/** Оформления: ключ (атрибут data-theme на <html>), название и образцы цвета для кнопки. */
export const THEMES = [
  { key: '', label: 'Классика', sw: ['#b5521d', '#f5f1eb'] },
  { key: 'ocean', label: 'Океан', sw: ['#0a6cbd', '#22c3dc'] },
  { key: 'apple', label: 'Apple', sw: ['#0a66d6', '#eef0f5'] },
];
function readTheme() {
  try { return localStorage.getItem('ui.theme') || ''; } catch (e) { return ''; }
}
export function applyTheme(key) {
  const el = document.documentElement;
  if (key) el.setAttribute('data-theme', key); else el.removeAttribute('data-theme');
}

function readRail() {
  try { return localStorage.getItem('ui.rail') || 'auto'; } catch (e) { return 'auto'; }
}

export default {
  name: 'App',
  template: `
    <div class="shell" :class="{ 'shell--bare': bare, 'shell--rail': rail }">
      <aside v-if="!bare" class="sidebar" :class="{ 'is-open': menuOpen, 'is-peek': rail && peek }" @pointerenter="sideEnter" @pointerleave="sideLeave">
        <router-link to="/" class="brand" @click="navClick">
          <span class="brand__mark">P</span>
          <span><b>Proplex</b> Windows<small>калькулятор окон</small></span>
        </router-link>
        <nav v-for="g in nav" :key="g.group" class="side-nav">
          <div class="side-nav__title">{{ g.group }}</div>
          <router-link v-for="i in g.items" :key="i.label" :to="i.to" class="side-nav__link"
                       :class="{ 'is-active': i.active }" :title="rail ? i.label : null" @click="navClick">
            <span class="side-nav__icon" :class="apple && i.svg ? 'side-nav__icon--tile' : null" :style="apple && i.tint ? { '--tile': i.tint } : null"><svg v-if="apple && i.svg" class="ui-ico" viewBox="0 0 20 20" aria-hidden="true"><path :d="i.svg" /></svg><template v-else>{{ i.icon }}</template></span><span class="side-nav__txt">{{ i.label }}</span>
          </router-link>
        </nav>
        <!-- Узкое меню: на ноутбуке и планшете само, на широком экране — по кнопке -->
        <button type="button" class="side-rail" @click="toggleRail" :title="rail ? 'Развернуть меню' : 'Свернуть меню в иконки — больше места для работы'">
          <span class="side-nav__icon"><svg v-if="apple" class="ui-ico" viewBox="0 0 20 20" aria-hidden="true"><path :d="ICONS.sidebar" /></svg><template v-else>{{ rail ? '»' : '«' }}</template></span><span class="side-nav__txt">{{ rail ? 'Развернуть меню' : 'Свернуть меню' }}</span></button>
        <!-- Оформление: «Классика», «Океан» или «Apple» — выбор в маленьком меню над кнопкой (в узком меню — сбоку), запоминается в этом браузере -->
        <button type="button" ref="themeBtn" class="side-theme" @click="toggleThemePop" @keydown.down.prevent="openThemePop" @keydown.up.prevent="openThemePop"
                aria-haspopup="menu" :aria-expanded="themeOpen ? 'true' : 'false'" :title="'Оформление: ' + themeLabel + '. Нажмите, чтобы выбрать'">
          <span class="side-nav__icon side-theme__sw"><i v-for="c in THEMES[themeIdx].sw" :key="c" :style="{ background: c }"></i></span><span class="side-nav__txt">Тема: {{ themeLabel }}</span></button>
        <!-- Кто вошёл -->
        <div v-if="auth.user" class="side-user">
          <div class="side-user__who"><span class="side-user__ava">{{ initials }}</span>
            <span><b>{{ auth.user.name }}</b><small>{{ auth.user.role_label }}</small></span></div>
          <div v-if="!auth.user.legacy" class="side-user__acts">
            <button class="link-btn" @click="pwOpen = true">Пароль</button>
            <button class="link-btn" @click="logout">Выйти</button>
          </div>
        </div>
      </aside>
      <div class="workspace">
        <header v-if="!bare" class="topbar">
          <button class="icon-btn burger" @click="menuOpen = !menuOpen" aria-label="Меню"><svg v-if="apple" class="ui-ico" viewBox="0 0 20 20" aria-hidden="true"><path :d="ICONS.burger" /></svg><template v-else>☰</template></button>
          <h1 class="topbar__title">{{ title }}</h1>
          <!-- Части раздела — вкладками (у раздела из одной страницы их нет) -->
          <nav v-if="section && section.tabs.length > 1" class="subnav">
            <router-link v-for="x in section.tabs" :key="x.to" :to="x.to" class="subnav__tab" :class="{ 'is-active': x.match($route.path) }">{{ x.label }}</router-link>
          </nav>
          <!-- Сюда страницы выносят свою панель (конструктор — шаблоны изделий) -->
          <div id="topbar-slot" class="topbar__slot"></div>
        </header>
        <!-- Пользователей нет: напоминание создать администратора -->
        <div v-if="!bare && auth.setup && can('users')" class="setup-banner">
          Программа открыта для всех по общему паролю. Создайте администратора — дальше каждый входит под своим логином, а права зависят от роли.
          <router-link to="/login" class="btn btn--xs">Создать администратора</router-link>
        </div>
        <main class="page">
          <router-view :key="viewKey" />
        </main>
      </div>

      <!-- Смена своего пароля -->
      <div v-if="pwOpen" class="modal-back" @click.self="pwOpen = false">
        <form class="pw-modal" @submit.prevent="changePw">
          <h3 class="card__title">Сменить пароль</h3>
          <label class="login__field">Текущий пароль<input v-model="pw.current" type="password" autocomplete="current-password" required></label>
          <label class="login__field">Новый пароль<input v-model="pw.next" type="password" autocomplete="new-password" placeholder="не короче 8 символов" required></label>
          <p v-if="pw.msg" class="alert" :class="pw.ok ? 'alert--ok' : 'alert--error'">{{ pw.msg }}</p>
          <div class="btn-row"><button class="btn btn--sm">Сохранить</button><button type="button" class="btn btn--ghost btn--sm" @click="pwOpen = false">Закрыть</button></div>
        </form>
      </div>

      <!-- Выбор оформления: поверх страницы (меню слева прокручивается и обрезало бы его); щелчок мимо или Esc — закрыть -->
      <teleport to="body">
        <div v-if="themeOpen" class="theme-pop-back" @click="closeThemePop(false)"></div>
        <div v-if="themeOpen" ref="themePop" class="theme-pop" :class="{ 'theme-pop--side': themeSide }" role="menu" aria-label="Оформление" :style="themePos" @keydown="themeKey">
          <div class="theme-pop__title" aria-hidden="true">Оформление</div>
          <button v-for="x in THEMES" :key="x.key" type="button" role="menuitemradio" class="theme-pop__item" :class="{ 'is-on': x.key === theme }"
                  :aria-checked="x.key === theme ? 'true' : 'false'" tabindex="-1" @click="setTheme(x.key)">
            <span class="theme-pop__sw" aria-hidden="true"><i v-for="c in x.sw" :key="c" :style="{ background: c }"></i></span>
            <span class="theme-pop__name">{{ x.label }}</span>
            <svg class="theme-pop__check" viewBox="0 0 20 20" aria-hidden="true"><path :d="ICONS.check" /></svg>
          </button>
        </div>
      </teleport>
    </div>
  `,
  data: () => ({ auth, menuOpen: false, peek: false, calm: false, pwOpen: false, pw: { current: '', next: '', msg: '', ok: false }, railPref: readRail(), vw: window.innerWidth, theme: readTheme(), THEMES, ICONS, themeOpen: false, themeSide: false, themePos: null }),
  mounted() {
    applyTheme(this.theme);
    this.onResize = () => { this.vw = window.innerWidth; };
    window.addEventListener('resize', this.onResize);
  },
  unmounted() { window.removeEventListener('resize', this.onResize); clearTimeout(this.peekT); },
  watch: {
    // перешли на другую страницу или сменился размер окна — меню выбора темы закрыть
    '$route.path'() { this.themeOpen = false; },
    vw() { this.themeOpen = false; },
  },
  computed: {
    /** Меню иконками: выбрано вручную или само на экранах 901–1439 px (ноутбук, планшет). */
    rail() {
      if (this.bare || this.vw <= 900) return false;
      return this.railPref === 'rail' || (this.railPref !== 'full' && this.vw < 1440);
    },
    bare() {
      return this.$route.meta.bare === true;
    },
    // Конструктор не перемонтируется при сохранении (new → /:id), остальные страницы — по адресу.
    viewKey() {
      return this.$route.meta.ctor ? 'ctor' : this.$route.path;
    },
    /** Меню — только разделы, на которые есть права. */
    nav() {
      const path = this.$route.path;
      return NAV.map((g) => ({
        ...g,
        items: g.items.map((i) => {
          const tabs = i.tabs.filter((x) => (!x.caps || can(...x.caps)) && (!x.when || x.when()));
          return { ...i, tabs, to: tabs[0]?.to, active: tabs.some((x) => x.match(path)) };
        }).filter((i) => i.tabs.length),
      })).filter((g) => g.items.length);
    },
    /** Заголовок: на странице-вкладке — название раздела (вкладка и так видна), на карточке (заказ, задание) — её название. */
    title() {
      const s = this.section, p = this.$route.path;
      if (s && s.tabs.length > 1 && !/^\/(orders|clients|jobs|purchase-orders|hr\/staff)\/\d+|^\/hr\/training\/(lesson|test)\//.test(p)) return s.label;
      return this.$route.meta.title;
    },
    /** Раздел, в котором открыта страница. */
    section() {
      for (const g of this.nav) for (const i of g.items) if (i.active) return i;
      return null;
    },
    themeIdx() { return Math.max(0, THEMES.findIndex((x) => x.key === this.theme)); },
    themeLabel() { return THEMES[this.themeIdx].label; },
    /** Тема «Apple»: меню рисуется значками-плитками (SVG), а не символами. */
    apple() { return this.theme === 'apple'; },
    initials() {
      return String(this.auth.user?.name || '?').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
    },
  },
  methods: {
    can,
    /** Меню выбора темы: открыть / закрыть кнопкой «Тема». */
    toggleThemePop() {
      if (this.themeOpen) this.closeThemePop(false); else this.openThemePop();
    },
    /** Открыть над кнопкой; в узком меню (одни значки) — справа от неё. Фокус — на текущей теме (стрелки, Esc). */
    openThemePop() {
      const b = this.$refs.themeBtn;
      if (!b) return;
      const r = b.getBoundingClientRect();
      this.themeSide = r.width < 120;
      this.themePos = this.themeSide
        ? { left: Math.round(r.right + 10) + 'px', bottom: Math.max(8, Math.round(window.innerHeight - r.bottom)) + 'px' }
        : { left: Math.round(r.left) + 'px', bottom: Math.round(window.innerHeight - r.top + 6) + 'px', minWidth: Math.round(Math.min(r.width, 260)) + 'px' };
      this.themeOpen = true;
      this.$nextTick(() => {
        const items = this.themeItems();
        (items.find((x) => x.getAttribute('aria-checked') === 'true') || items[0])?.focus();
      });
    },
    closeThemePop(focusBack) {
      if (!this.themeOpen) return;
      this.themeOpen = false;
      // узкое меню, раскрытое наведением, — свернуть (как после выбора раздела)
      if (this.rail && this.peek) { this.peek = false; this.calm = true; clearTimeout(this.peekT); }
      if (focusBack) this.$nextTick(() => this.$refs.themeBtn?.focus());
    },
    themeItems() {
      return [...(this.$refs.themePop?.querySelectorAll('.theme-pop__item') || [])];
    },
    /** Клавиши в меню темы: стрелки, Home/End — по пунктам; Esc — закрыть; Tab — закрыть и идти дальше. */
    themeKey(e) {
      const items = this.themeItems();
      const i = items.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); this.closeThemePop(true); return; }
      if (e.key === 'Tab') { this.closeThemePop(false); return; }
      let n = null;
      if (e.key === 'ArrowDown') n = (i + 1) % items.length;
      else if (e.key === 'ArrowUp') n = (i - 1 + items.length) % items.length;
      else if (e.key === 'Home') n = 0;
      else if (e.key === 'End') n = items.length - 1;
      if (n !== null) { e.preventDefault(); items[n]?.focus(); }
    },
    setTheme(key) {
      this.theme = key;
      applyTheme(this.theme);
      try { localStorage.setItem('ui.theme', this.theme); } catch (e) { /* без памяти браузера — до перезагрузки */ }
      this.closeThemePop(true);
    },
    toggleRail() {
      this.railPref = this.rail ? 'full' : 'rail';
      try { localStorage.setItem('ui.rail', this.railPref); } catch (e) { /* без памяти браузера — до перезагрузки */ }
      // Свернули — меню сразу узкое, хотя мышь ещё над ним; раскроется при следующем наведении
      this.peek = false;
      this.calm = this.rail;
      clearTimeout(this.peekT);
    },
    /** Узкое меню раскрывается при наведении мыши — с задержкой (мышь просто прошла мимо — не раскрывается); на касание — нет. */
    sideEnter(e) {
      if (!this.rail || this.calm || e.pointerType !== 'mouse') return;
      clearTimeout(this.peekT);
      this.peekT = setTimeout(() => { this.peek = true; }, 220);
    },
    sideLeave() {
      // открыто меню темы (оно поверх страницы) — узкое меню не сворачивать, пока его не закроют
      if (this.themeOpen) return;
      clearTimeout(this.peekT);
      this.peek = false;
      this.calm = false;
    },
    /** Выбрали раздел: меню на телефоне закрывается, раскрытое наведением узкое — сворачивается. */
    navClick() {
      this.menuOpen = false;
      if (this.rail && this.peek) { this.peek = false; this.calm = true; clearTimeout(this.peekT); }
    },
    async logout() {
      await api.logout().catch(() => {});
      await loadMe().catch(() => {});
      this.$router.push('/login');
    },
    async changePw() {
      try {
        await api.changePassword(this.pw.current, this.pw.next);
        Object.assign(this.pw, { current: '', next: '', msg: 'Пароль изменён', ok: true });
      } catch (e) {
        Object.assign(this.pw, { msg: e.errors && Object.keys(e.errors).length ? Object.values(e.errors).join('; ') : e.message, ok: false });
      }
    },
  },
};
