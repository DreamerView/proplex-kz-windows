import { auth, can, loadMe } from './auth.js';
import { api } from './api.js';

const NAV = [
  { group: 'Работа', items: [
    { to: '/', label: 'Обзор', icon: '◧', match: (p) => p === '/', caps: ['orders', 'orders.view'] },
    { to: '/orders', label: 'Заказы', icon: '▤', match: (p) => p.startsWith('/orders'), caps: ['orders', 'orders.view'] },
    { to: '/clients', label: 'Клиенты', icon: '☺', match: (p) => p.startsWith('/clients'), caps: ['clients', 'orders'] },
    { to: '/purchase', label: 'Закупка (потребность)', icon: '⇪', match: (p) => p === '/purchase', caps: ['purchase', 'purchase.view'] },
    { to: '/purchase-orders', label: 'Заказы поставщикам', icon: '⇄', match: (p) => p.startsWith('/purchase-orders'), caps: ['purchase', 'purchase.view'] },
    { to: '/stock', label: 'Склад', icon: '▣', match: (p) => p.startsWith('/stock'), caps: ['purchase', 'purchase.view', 'jobs', 'cutting'] },
    { to: '/jobs', label: 'Задания в цех', icon: '⚒', match: (p) => p.startsWith('/jobs'), caps: ['jobs', 'jobs.view'] },
    { to: '/cutting', label: 'Раскрой и оптимизация', icon: '✂', match: (p) => p.startsWith('/cutting'), caps: ['cutting', 'cutting.view'] },
    { to: '/calc', label: 'Быстрый расчёт', icon: '⊞', match: (p) => p.startsWith('/calc'), caps: ['calc'] },
  ] },
  { group: 'Настройки', items: [
    { to: '/bases', label: 'Профильные базы', icon: '⌘', match: (p) => p.startsWith('/bases'), caps: ['catalog', 'rules'] },
    { to: '/hw-kits', label: 'Комплектации фурнитуры', icon: '🔩', match: (p) => p.startsWith('/hw-kits'), caps: ['catalog'] },
    { to: '/rules', label: 'Настройки конструктора', icon: '⚙', match: (p) => p.startsWith('/rules'), caps: ['rules'] },
    { to: '/catalog', label: 'Материалы и цены', icon: '▦', match: (p) => p.startsWith('/catalog'), caps: ['catalog'] },
    { to: '/company', label: 'Компания и КП', icon: '✎', match: (p) => p.startsWith('/company'), caps: ['company'] },
  ] },
  { group: 'Администрирование', items: [
    { to: '/users', label: 'Пользователи', icon: '👥', match: (p) => p.startsWith('/users'), caps: ['users'] },
    { to: '/history', label: 'История изменений', icon: '🕘', match: (p) => p.startsWith('/history'), caps: ['catalog', 'rules', 'users'] },
    { to: '/system', label: 'Обновления и копии', icon: '⛁', match: (p) => p.startsWith('/system'), caps: ['system'] },
  ] },
];

function readRail() {
  try { return localStorage.getItem('ui.rail') || 'auto'; } catch (e) { return 'auto'; }
}

export default {
  name: 'App',
  template: `
    <div class="shell" :class="{ 'shell--bare': bare, 'shell--rail': rail }">
      <aside v-if="!bare" class="sidebar" :class="{ 'is-open': menuOpen }">
        <router-link to="/" class="brand" @click="menuOpen = false">
          <span class="brand__mark">P</span>
          <span><b>Proplex</b> Windows<small>калькулятор окон</small></span>
        </router-link>
        <nav v-for="g in nav" :key="g.group" class="side-nav">
          <div class="side-nav__title">{{ g.group }}</div>
          <router-link v-for="i in g.items" :key="i.to" :to="i.to" class="side-nav__link"
                       :class="{ 'is-active': i.match($route.path) }" :title="rail ? i.label : null" @click="menuOpen = false">
            <span class="side-nav__icon">{{ i.icon }}</span><span class="side-nav__txt">{{ i.label }}</span>
          </router-link>
        </nav>
        <!-- Узкое меню: на ноутбуке и планшете само, на широком экране — по кнопке -->
        <button type="button" class="side-rail" @click="toggleRail" :title="rail ? 'Развернуть меню' : 'Свернуть меню в иконки — больше места для работы'">
          <span class="side-nav__icon">{{ rail ? '»' : '«' }}</span><span class="side-nav__txt">{{ rail ? 'Развернуть меню' : 'Свернуть меню' }}</span></button>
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
          <button class="icon-btn burger" @click="menuOpen = !menuOpen" aria-label="Меню">☰</button>
          <h1 class="topbar__title">{{ $route.meta.title }}</h1>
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
    </div>
  `,
  data: () => ({ auth, menuOpen: false, pwOpen: false, pw: { current: '', next: '', msg: '', ok: false }, railPref: readRail(), vw: window.innerWidth }),
  mounted() {
    this.onResize = () => { this.vw = window.innerWidth; };
    window.addEventListener('resize', this.onResize);
  },
  unmounted() { window.removeEventListener('resize', this.onResize); },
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
      return NAV.map((g) => ({ ...g, items: g.items.filter((i) => !i.caps || can(...i.caps)) })).filter((g) => g.items.length);
    },
    initials() {
      return String(this.auth.user?.name || '?').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
    },
  },
  methods: {
    can,
    toggleRail() {
      this.railPref = this.rail ? 'full' : 'rail';
      try { localStorage.setItem('ui.rail', this.railPref); } catch (e) { /* без памяти браузера — до перезагрузки */ }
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
