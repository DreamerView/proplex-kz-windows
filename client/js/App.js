import { auth, can, loadMe } from './auth.js';
import { api, slot } from './api.js';
import { money, verName } from './format.js';
import { i18n, LANGS, setLang } from './i18n.js';

// Меню: в боковой панели — крупные разделы, их части — вкладками в шапке страницы (ничего не потеряно, движений меньше)
const t = (to, label, match, caps) => ({ to, label, match, caps });
const NAV = [
  { group: 'Работа', items: [
    { label: 'Быстрый расчёт', icon: '⚡', tabs: [t('/calc', 'Быстрый расчёт', (p) => p.startsWith('/calc'), ['calc'])] },
    { label: 'Заказы и клиенты', icon: '▤', tabs: [
      t('/orders', 'Заказы', (p) => p.startsWith('/orders'), ['orders', 'orders.view']),
      t('/clients', 'Клиенты', (p) => p.startsWith('/clients'), ['clients', 'orders']),
    ] },
    { label: 'Снабжение', icon: '⇄', tabs: [
      t('/purchase', 'Потребность', (p) => p === '/purchase', ['purchase', 'purchase.view']),
      t('/purchase-orders', 'Заказы поставщикам', (p) => p.startsWith('/purchase-orders'), ['purchase', 'purchase.view']),
      t('/stock', 'Склад', (p) => p.startsWith('/stock') && !p.startsWith('/stock/kit'), ['purchase', 'purchase.view', 'jobs', 'cutting']),
      // Комплектация к заказам (пена, ленты, анкеры…): чек-лист склада к приезду клиента
      t('/stock/kit', 'Комплектация к выдаче', (p) => p.startsWith('/stock/kit'), ['purchase', 'purchase.view', 'jobs', 'jobs.view']),
    ] },
    { label: 'Производство', icon: '⚒', tabs: [
      t('/jobs', 'Задания в цех', (p) => p === '/jobs' || /^\/jobs\/\d/.test(p), ['jobs', 'jobs.view']),
      // Раскрой без задания — только тем, кто не видит заданий (у остальных раскрой профиля и стекла — шаги задания)
      { ...t('/cutting', 'Раскрой', (p) => p === '/cutting' || p.startsWith('/cutting/'), ['cutting', 'cutting.view']), when: () => !can('jobs', 'jobs.view') },
      // Дополнительный модуль: вкладка видна, когда он включён (администратору — всегда, чтобы включить)
      { ...t('/jobs/floor', 'Цех на планшетах', (p) => p.startsWith('/jobs/floor'), ['shop', 'hr', 'reports']), when: () => auth.modules.shop || can('system') },
    ] },
    // Сборщики и монтажники: документы, посещаемость, обучение и тесты
    { label: 'Отдел кадров', icon: '☺', tabs: [
      t('/hr', 'Сотрудники', (p) => p === '/hr' || p.startsWith('/hr/staff'), ['hr']),
      t('/hr/attendance', 'Посещаемость', (p) => p.startsWith('/hr/attendance'), ['hr']),
      t('/hr/training', 'Обучение', (p) => p.startsWith('/hr/training'), ['training', 'hr']),
      t('/hr/settings', 'Пороги и смена', (p) => p.startsWith('/hr/settings'), ['hr']),
    ] },
  ] },
  { group: 'Настройки', items: [
    { label: 'Сборка окна', icon: '⌘', tabs: [
      t('/bases', 'Профильные системы', (p) => p.startsWith('/bases'), ['catalog', 'rules']),
      t('/hw-kits', 'Фурнитура', (p) => p.startsWith('/hw-kits'), ['catalog']),
      t('/rules', 'Правила конструктора', (p) => p.startsWith('/rules'), ['rules']),
    ] },
    { label: 'Материалы и цены', icon: '▦', tabs: [t('/catalog', 'Материалы и цены', (p) => p.startsWith('/catalog'), ['catalog'])] },
  ] },
  { group: 'Администрирование', items: [
    { label: 'Администрирование', icon: '⛁', tabs: [
      t('/users', 'Сотрудники и роли', (p) => p.startsWith('/users'), ['users']),
      t('/dealers', 'Дилеры', (p) => p.startsWith('/dealers'), ['users']),
      t('/company', 'Компания и КП', (p) => p.startsWith('/company'), ['company']),
      t('/history', 'История', (p) => p.startsWith('/history'), ['catalog', 'rules', 'users']),
      t('/system', 'Обновления', (p) => p.startsWith('/system'), ['system']),
      // Панель копий других фирм: лицензии, места, оплата — только владельцу главной программы
      { ...t('/control', 'Базы и лицензии', (p) => p.startsWith('/control'), ['system']), when: () => auth.control },
    ] },
  ] },
];

/** Меню дилера (роль dealer): расчёт по его цене и его заказы — больше ничего. badge — события, ждущие его действия. */
const DEALER_NAV = (path, badge = 0, badgeTitle = null) => [{ group: 'Дилер', items: [
  { label: 'Расчёт', icon: '⊞', tabs: [t('/calc', 'Расчёт', (p) => p.startsWith('/calc'))], to: '/calc', active: path.startsWith('/calc') },
  { label: 'Мои заказы', icon: '▤', tabs: [t('/dealer', 'Мои заказы', (p) => p.startsWith('/dealer') && !p.startsWith('/dealer/training'))], to: '/dealer',
    active: path.startsWith('/dealer') && !path.startsWith('/dealer/training'), badge, badgeTitle },
  // Обучение: уроки по цеху и монтажу, открытые заводом дилерам (пусто — страница так и скажет)
  { label: 'Обучение', icon: '✎', tabs: [t('/dealer/training', 'Обучение', (p) => p.startsWith('/dealer/training'))], to: '/dealer/training', active: path.startsWith('/dealer/training') },
] }];

/** События дилеру: подпись строки уведомления. */
const DEALER_EV = { ready: 'Готов — можно забирать', soon: 'Скоро готов', returned: 'Возвращён на правку', offered: 'Ответ менеджера', declined: 'Ответ менеджера' };
/** События дилеру, которые ждут его действия, — в счётчике меню (готов, предложение с доплатой, возвращён на правку). */
const DEALER_ACT = ['ready', 'offered', 'returned'];

/** Оформления: ключ (атрибут data-theme на <html>), название и образцы цвета для кнопки. */
export const THEMES = [
  { key: '', label: 'Классика', sw: ['#b5521d', '#f5f1eb'] },
  { key: 'mono', label: 'Монохром', sw: ['#181818', '#ffffff'] },
  { key: 'ocean', label: 'Океан', sw: ['#0a6cbd', '#22c3dc'] },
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
      <aside v-if="!bare" class="sidebar" :class="{ 'is-open': menuOpen, 'is-peek': rail && (peek || (menuOpen && $route.meta.ctor)) }" @pointerenter="sideEnter" @pointerleave="sideLeave">
        <router-link to="/" class="brand" @click="navClick" :title="brandName" :aria-label="brandName">
          <img v-if="auth.brand.logo" :src="auth.brand.logo" class="brand-image" alt="">
          <span v-else class="brand__mark">{{brandName.slice(0,1).toUpperCase()}}</span>
          <span class="company-heading"><b>{{brandName}}</b><small v-if="verText" data-no-tr :title="'Версия программы' + (auth.version.version ? ' · сборка ' + auth.version.version : '')">{{ verText }}</small><small v-else>Версия 2</small></span>
        </router-link>
        <nav v-for="g in nav" :key="g.group" class="side-nav">
          <div class="side-nav__title">{{ g.group }}</div>
          <router-link v-for="i in g.items" :key="i.label" :to="i.to" class="side-nav__link"
                       :class="{ 'is-active': i.active }" :title="rail ? i.label : null" @click="navClick">
            <span class="side-nav__icon">{{ i.icon }}</span><span class="side-nav__txt">{{ i.label }}</span>
            <b v-if="i.badge" class="side-nav__badge" :title="i.badgeTitle">{{ i.badge }}</b>
          </router-link>
        </nav>
        <div v-if="licBanner || licNotice" class="billing-side" role="status">
          <component :is="can('system') ? 'router-link' : 'div'" :to="can('system') ? '/system' : undefined"
            class="side-nav__link billing-link" :title="[licBanner,licNotice].filter(Boolean).join(' · ')" :aria-label="licBanner || licNotice" @click="can('system') && navClick()">
            <span class="side-nav__icon" aria-hidden="true">ⓘ</span>
            <span class="side-nav__txt"><b v-if="licBanner">{{licBanner}}</b><span v-if="licNotice">{{licNotice}}</span></span>
          </component>
        </div>
        <!-- Владелец программы разрешил новую версию: ссылка остаётся и после «Позже» -->
        <div v-if="offer" class="billing-side" role="status">
          <router-link to="/system" class="side-nav__link billing-link" :title="'Доступно обновление программы: ' + offerName" @click="navClick">
            <span class="side-nav__icon" aria-hidden="true">⬆</span>
            <span class="side-nav__txt"><b>Обновление</b><span data-no-tr>{{ offerName }}</span></span>
          </router-link>
        </div>
        <!-- Узкое меню: на ноутбуке и планшете само, на широком экране — по кнопке -->
        <button type="button" class="side-rail" @click="toggleRail" :title="rail ? 'Развернуть меню' : 'Свернуть меню в иконки — больше места для работы'">
          <span class="side-nav__icon">{{ rail ? '»' : '«' }}</span><span class="side-nav__txt">{{ rail ? 'Развернуть меню' : 'Свернуть меню' }}</span></button>
        <!-- Оформление: классическое тёплое или «Океан» — запоминается в этом браузере -->
        <button type="button" class="side-theme" @click="nextTheme" :title="'Оформление: ' + themeLabel + '. Нажмите — ' + THEMES[(themeIdx + 1) % THEMES.length].label">
          <span class="side-nav__icon side-theme__sw"><i v-for="c in THEMES[themeIdx].sw" :key="c" :style="{ background: c }"></i></span><span class="side-nav__txt">Тема: {{ themeLabel }}</span></button>
        <!-- Язык интерфейса: русский или казахский — запоминается в этом браузере -->
        <button type="button" class="side-theme side-lang" data-no-tr @click="nextLang" :title="'Язык / Тіл: ' + langNow.label">
          <span class="side-nav__icon side-lang__ic">{{ langNow.short }}</span><span class="side-nav__txt">{{ langNow.label }}</span></button>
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
          <h1 class="topbar__title">{{ title }}</h1>
        <template v-if="$route.meta.ctor">
          <button v-if="menuOpen" type="button" class="wp-shade" aria-label="Закрыть меню" @click="navClick" hidden></button>
          <nav class="wp-links" aria-label="Быстрые переходы" hidden>
            <b>{{brandName}}</b>
            <template v-for="group in nav" :key="group.group">
              <template v-for="item in group.items" :key="item.label">
                <router-link v-for="link in item.tabs.filter(t=>['/calc','/orders','/clients','/stock','/dealer','/cutting'].includes(t.to))"
                  :key="link.to" :to="link.to" :class="{'is-current':link.match($route.path)}" @click="navClick">{{link.to==='/calc'?'Расчёт':link.label}}</router-link>
              </template>
            </template>
          </nav>
        </template>
          <!-- Части раздела — вкладками (у раздела из одной страницы их нет) -->
          <nav v-if="section && section.tabs.length > 1" class="subnav" ref="subnav">
            <router-link v-for="x in section.tabs" :key="x.to" :to="x.to" class="subnav__tab" :class="{ 'is-active': x.match($route.path) }">{{ x.label }}<b v-if="x.to === '/orders' && inbox.length" class="subnav__badge" :title="inboxTitle">{{ inbox.length }}</b></router-link>
          </nav>
          <!-- Администрирование: длинные пояснения на страницах скрыты — показать / скрыть одной кнопкой -->
          <button v-if="section && section.label === 'Администрирование'" type="button" class="adm-help-btn" :class="{ 'is-on': admHelp }"
                  :title="admHelp ? 'Скрыть пояснения на страницах администрирования' : 'Показать пояснения: что делает каждый блок'" @click="toggleAdmHelp">ⓘ Пояснения</button>
          <!-- Сюда страницы выносят свою панель (конструктор — шаблоны изделий) -->
          <div id="topbar-slot" class="topbar__slot"></div>
        </header>
        <!-- Пользователей нет: напоминание создать администратора -->
        <div v-if="!bare && auth.setup && can('users')" class="setup-banner">
          Программа открыта для всех по общему паролю. Создайте администратора — дальше каждый входит под своим логином, а права зависят от роли.
          <router-link to="/login" class="btn btn--xs">Создать администратора</router-link>
        </div>
        <!-- Владелец программы разрешил новую версию: обновить сейчас или позже (ставит тот, у кого есть «Обновления и копии») -->
        <div v-if="offerBanner" class="setup-banner upd-banner" role="status">
          <span>Доступно обновление программы: <b data-no-tr>{{ offerName }}</b></span>
          <router-link to="/system" class="btn btn--xs">Что нового и обновить</router-link>
          <button type="button" class="btn btn--xs btn--ghost" @click="offerLater">Позже</button>
        </div>
        <main class="page">
          <section v-if="licStop" class="card center">
            <h1 class="title">Доступ приостановлен</h1>
            <p v-if="!billingAdmin" class="muted">Обратитесь к администратору компании.</p>
            <p v-else class="muted">Доступ к программе приостановлен поставщиком. Чтобы продолжить работу, свяжитесь с ним{{ auth.licence.contact ? ': ' + auth.licence.contact : '' }}.</p>
            <p v-if="can('system')" class="muted">Ваши данные остаются вашими: полную копию базы и архив заказов в PDF можно скачать в «Обновления и копии».</p>
            <router-link v-if="can('system')" to="/system" class="btn btn--sm" style="justify-self: start">Обновления и копии</router-link>
          </section>
          <router-view v-else :key="viewKey" />
        </main>
      </div>

      <!-- Уведомление: менеджеру — дилер отправил заказ или просит его изменить; дилеру — заказ готов, скоро готов,
           возвращён на правку, ответ менеджера (висит, пока не закроют; счётчик в меню — пока событие ждёт действия) -->
      <div v-if="dToast && !bare" class="dlr-toast" role="status" aria-live="polite">
        <div class="dlr-toast__head"><b>🔔 {{ toastTitle }}</b>
          <button type="button" class="dlr-toast__x" aria-label="Закрыть" title="Закрыть" @click="dToast = null">×</button></div>
        <router-link v-for="r in dToast.slice(0, 3)" :key="r.key" :to="r.to" class="dlr-toast__row" :class="'is-' + r.kind" @click="dToast = null">
          <span><span v-if="r.tag" class="dlr-toast__tag">{{ r.tag }}</span><span><b>{{ r.title }}</b><template v-if="r.who"> · {{ r.who }}</template></span><small v-if="r.sub">{{ r.sub }}</small></span>
          <b v-if="r.sum != null" class="dlr-toast__sum">{{ money(r.sum) }}</b></router-link>
        <div class="dlr-toast__foot">
          <router-link v-if="dToast.length > 3" :to="isDealer ? '/dealer' : { path: '/orders', query: { dealer: 'all' } }" @click="dToast = null">и ещё {{ dToast.length - 3 }} — {{ isDealer ? 'мои заказы' : 'все заказы дилеров' }}</router-link>
          <button v-if="notifCanAsk" type="button" class="link-btn" @click="askNotif" title="Браузер покажет уведомление, даже когда программа свёрнута или открыта другая вкладка">Уведомлять и в фоне</button>
        </div>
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
  data: () => ({ inbox: [], dToast: null, notifCanAsk: false, auth, menuOpen: false, peek: false, calm: false, pwOpen: false, pw: { current: '', next: '', msg: '', ok: false }, railPref: readRail(), vw: window.innerWidth, admHelp: localStorage.getItem('adm.help') === '1', theme: readTheme(), THEMES, offerSkip: localStorage.getItem('pw.upd.later') || '' }),
  mounted() {
    applyTheme(this.theme);
    document.documentElement.classList.toggle('adm-help', this.admHelp);
    this.revealTab();
    this.onResize = () => { this.vw = window.innerWidth; this.revealTab(); };
    window.addEventListener('resize', this.onResize);
    // Заказы дилеров: раз в минуту и когда вкладку снова открыли
    this.inboxT = setInterval(() => this.pollInbox(), 60000);
    // Служебная работа сервера (копия дня, проверка обновления, связь с панелью) — отдельным фоновым запросом раз в минуту:
    // на хостинге без планировщика её иначе ждал бы чей-то рабочий запрос. Сервер ответит, нужна ли она вообще.
    this.tickT = setInterval(() => this.serverTick(), 60000);
    setTimeout(() => this.serverTick(), 5000);
    // Копия фирмы: не разрешил ли владелец программы обновление — раз в минуту, при переходе между страницами и когда вкладку снова открыли
    this.offerT = setInterval(() => this.pollOffer(), 60000);
    this.onVis = () => { if (!document.hidden) { this.pollInbox(); this.pollOffer(); } };
    document.addEventListener('visibilitychange', this.onVis);
    this.pollInbox();
  },
  watch: {
    // Вошли / сменили пользователя — сразу проверить; перешли на другую страницу (например, приняли заказ) — обновить счётчик
    'auth.user.id'() { this.inbox = []; this.dToast = null; this.pollInbox(); },
    '$route.path'() { this.revealTab(); if (Date.now() - (this.inboxAt || 0) > 5000) this.pollInbox(); this.pollOffer(); },
  },
  unmounted() {
    window.removeEventListener('resize', this.onResize); clearTimeout(this.peekT);
    clearInterval(this.inboxT); clearInterval(this.tickT); clearInterval(this.offerT); document.removeEventListener('visibilitychange', this.onVis);
  },
  computed: {
    /** Меню иконками: выбрано вручную или само на экранах 901–1439 px, в конструкторе до 1599 px. */
    rail() {
      if (this.bare || this.vw <= 900) return false;
      return this.railPref === 'rail' || (this.railPref !== 'full' && this.vw < (this.$route.meta.ctor ? 1600 : 1440));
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
      // Дилеру — только свой раздел: расчёт по его цене и его заказы (лицензии и оплаты программы ему не показываются)
      if (this.auth.user?.role === 'dealer') {
        const n = this.inbox.filter((e) => DEALER_ACT.includes(e.kind)).length;
        return DEALER_NAV(path, n, n ? 'Ждут вашего действия: ' + n : null);
      }
      return NAV.map((g) => ({
        ...g,
        items: g.items.map((i) => {
          const tabs = i.tabs.filter((x) => (!x.caps || can(...x.caps)) && (!x.when || x.when()));
          const badge = this.inbox.length && tabs.some((x) => x.to === '/orders') ? this.inbox.length : 0;
          return { ...i, tabs, to: tabs[0]?.to, active: tabs.some((x) => x.match(path)), badge, badgeTitle: badge ? this.inboxTitle : null };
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
    /** Выбранный язык интерфейса: { key, label, short }. */
    langNow() { return LANGS.find((l) => l.key === i18n.lang) || LANGS[0]; },
    brandName() { return this.auth.brand.name || 'Proplex Windows'; },
    /** Установленная версия под названием программы: «V 1.0.0.2 · 24.12.2026» (номера нет — «сборка 247»). */
    verText() {
      const v = this.auth.version;
      if (!v) return '';
      if (!v.label) return v.version ? 'сборка ' + v.version : '';
      return 'V ' + v.label + (v.date ? ' · ' + v.date.split('-').reverse().join('.') : '');
    },
    /** Обновление, которое разрешил владелец программы (null — нет или ставить его не этому пользователю). */
    offer() { return this.auth.updateOffer && can('system') && !this.auth.user?.must_change_password ? this.auth.updateOffer : null; },
    offerName() { return verName(this.offer); },
    /** Полоса сверху: пока не нажали «Позже» для этой версии и не на странице, где её ставят. */
    offerBanner() { return !!this.offer && !this.bare && this.offerSkip !== this.offer.sha && !this.$route.path.startsWith('/system'); },
    billingAdmin() { return this.auth.user?.role === 'admin' && !this.auth.user.must_change_password; },
    licBanner() {
      const l=this.auth.licence;
      if(!this.billingAdmin || !l) return '';
      const date=String(l.paid_until || '').split('-').reverse().join('.');
      if(l.mode==='warn') return l.days_left===0 ? 'Оплачено до сегодня' : 'Оплачено до '+date;
      if(l.mode==='grace') return 'Продлите лицензию · '+date;
      if(l.mode==='readonly') return 'Лицензия · только просмотр';
      if(l.mode==='suspended') return 'Лицензия приостановлена';
      return '';
    },
    licNotice() { return this.billingAdmin ? this.auth.licence?.notice || '' : ''; },
    /** Приостановлено: вместо страниц — объяснение (кроме «Обновления и копии» у администратора). */
    licStop() {
      return this.auth.licence?.mode === 'suspended' && !(can('system') && this.$route.path.startsWith('/system')) && !this.bare;
    },
    inboxTitle() {
      const ch = this.inbox.filter((o) => o.kind === 'change').length;
      return ch ? 'Заказы дилеров ждут ответа: ' + this.inbox.length + ' (просьб изменить: ' + ch + ')' : 'Заказы дилеров ждут приёма: ' + this.inbox.length;
    },
    isDealer() { return this.auth.user?.role === 'dealer'; },
    /** Заголовок уведомления по тому, что в нём. */
    toastTitle() {
      const l = this.dToast || [];
      if (this.isDealer) return l.length === 1 ? 'Заказ № ' + l[0].title.replace(/^№ /, '') + ': ' + (DEALER_EV[l[0].kind] || 'новости').toLowerCase() : 'Новости по заказам: ' + l.length;
      if (l.every((r) => r.kind === 'new')) return l.length === 1 ? 'Новый заказ от дилера' : 'Новые заказы от дилеров: ' + l.length;
      if (l.length === 1) return 'Дилер просит изменить заказ ' + l[0].title;
      return 'Сообщения от дилеров: ' + l.length;
    },
    initials() {
      return String(this.auth.user?.name || '?').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
    },
  },
  methods: {
    // При смене раздела и ширины окна прокручиваем только полосу вкладок.
    revealTab() {
      this.$nextTick(() => {
        const nav = this.$refs.subnav;
        const tab = nav?.querySelector('.is-active');
        if (!tab || nav.scrollWidth <= nav.clientWidth) return;
        const a = nav.getBoundingClientRect(), b = tab.getBoundingClientRect();
        if (b.left < a.left) nav.scrollLeft += b.left - a.left - 4;
        else if (b.right > a.right) nav.scrollLeft += b.right - a.right + 4;
      });
    },
    /** Пояснения в администрировании: класс на <html> — страницам не нужно ничего знать; выбор запоминается. */
    toggleAdmHelp() {
      this.admHelp = !this.admHelp;
      document.documentElement.classList.toggle('adm-help', this.admHelp);
      try { localStorage.setItem('adm.help', this.admHelp ? '1' : '0'); } catch { /* приватный режим */ }
    },
    can,
    money,
    /** Можно ли этому входу получать уведомления: менеджер, директор (заказы дилеров) или сам дилер (свои заказы); не цех. */
    inboxOn() {
      const u = this.auth.user;
      if (!u || u.legacy || u.role === 'worker') return false;
      return u.role === 'dealer' || can('orders', 'orders.view');
    },
    /** Строка уведомления: менеджеру — заказ дилера (новый или просьба изменить), дилеру — событие по его заказу. */
    toastRow(o) {
      if (this.isDealer) {
        return { key: o.id, kind: o.kind, to: '/dealer/orders/' + o.order_id, tag: DEALER_EV[o.kind] || '', title: '№ ' + o.number,
          who: o.end_client || '', sub: o.text, sum: null };
      }
      if (o.kind === 'change') {
        return { key: o.key, kind: 'change', to: '/orders/' + o.id, tag: 'Просит изменить', title: '№ ' + o.number, who: o.dealer,
          sub: String(o.change_req || '').slice(0, 140), sum: null };
      }
      return { key: o.key || 'new:' + o.id, kind: 'new', to: '/orders/' + o.id, tag: '', title: '№ ' + o.number, who: o.dealer,
        sub: o.end_client ? 'для клиента: ' + o.end_client : '', sum: o.total };
    },
    /**
     * Уведомления: менеджеру — заказы дилеров, ждущие приёма, и просьбы изменить заказ; дилеру — события по его заказам.
     * Счётчик в меню; новые (ещё не показанные на этом устройстве — по постоянному ключу события) — сообщением и уведомлением браузера.
     */
    serverTick() {
      if (!this.auth.user || this.tickOff) return;
      // Один запрос на браузер, а не на вкладку
      try {
        if (Date.now() - (+localStorage.getItem('pw.tick') || 0) < 55000) return;
        localStorage.setItem('pw.tick', String(Date.now()));
      } catch { /* приватный режим */ }
      // В общей очереди запросов: фоновые работы сервера тоже занимают процесс сайта
      slot().then((free) => fetch('/api/tick', { credentials: 'same-origin', headers: { 'X-Requested-With': 'pw' } })
        .then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && j.data && j.data.tick === false) this.tickOff = true; }).catch(() => {}).finally(free));
    },
    async pollInbox() {
      if (!this.inboxOn() || this.inboxBusy) { if (!this.inboxOn()) this.inbox = []; return; }
      this.inboxBusy = true;
      this.inboxAt = Date.now();
      const dealer = this.isDealer;
      try {
        const list = (await (dealer ? api.dealerEvents() : api.dealerInbox())).data || [];
        this.inbox = list;
        const rows = list.map((o) => this.toastRow(o));
        const key = (dealer ? 'pw.dealer.ev.' : 'pw.dealer.seen.') + this.auth.user.id;
        let seen = [];
        try { seen = JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) { seen = []; }
        // До версии 114 менеджеру запоминались номера заказов (id) — такой заказ считаем показанным как «новый»,
        // а номер меняем на ключ события (заказ, возвращённый на правку и отправленный снова, — уже новое событие)
        const oldId = (r) => (r.kind === 'new' && seen.includes(+String(r.key).split(':')[1]) ? +String(r.key).split(':')[1] : null);
        const legacy = rows.filter((r) => !seen.includes(r.key) && oldId(r) !== null);
        if (legacy.length) {
          const ids = new Set(legacy.map(oldId));
          seen = [...legacy.map((r) => r.key), ...seen.filter((x) => !ids.has(x))];
        }
        const fresh = rows.filter((r) => !seen.includes(r.key));
        if (!fresh.length) {
          if (legacy.length) try { localStorage.setItem(key, JSON.stringify(seen.slice(0, 300))); } catch (e) { /* без памяти браузера */ }
          return;
        }
        try { localStorage.setItem(key, JSON.stringify([...fresh.map((r) => r.key), ...seen].slice(0, 300))); } catch (e) { /* без памяти браузера — покажем ещё раз */ }
        const keys = new Set(fresh.map((r) => r.key));
        this.dToast = [...fresh, ...(this.dToast || []).filter((r) => !keys.has(r.key))];
        this.notifCanAsk = 'Notification' in window && Notification.permission === 'default';
        if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
          const r = fresh[0];
          const n = new Notification(fresh.length === 1 ? (dealer ? (r.tag || 'Новости по заказу') : r.kind === 'change' ? 'Дилер просит изменить заказ' : 'Новый заказ от дилера')
            : (dealer ? 'Новости по заказам: ' : 'Сообщения от дилеров: ') + fresh.length, {
            body: dealer ? r.sub : r.title + ' · ' + r.who + (r.sum != null ? ' · ' + money(r.sum) : r.sub ? ' · ' + r.sub : ''), tag: 'pw-dealer-' + r.key });
          n.onclick = () => {
            window.focus();
            this.$router.push(fresh.length === 1 ? r.to : dealer ? '/dealer' : { path: '/orders', query: { dealer: 'all' } });
            n.close();
          };
        }
      } catch (e) {
        /* нет связи — проверим в следующий раз */
      } finally {
        this.inboxBusy = false;
      }
    },
    /** Разрешить уведомления браузера (по нажатию — иначе браузер не спросит). */
    async askNotif() {
      try { await Notification.requestPermission(); } catch (e) { /* старый браузер */ }
      this.notifCanAsk = 'Notification' in window && Notification.permission === 'default';
    },
    nextLang() { setLang(LANGS[(LANGS.indexOf(this.langNow) + 1) % LANGS.length].key); },
    /** «Позже»: полосу об этой версии больше не показывать (ссылка в меню и кнопка в «Обновления и копии» остаются). */
    /** Копия фирмы, администратор: появилось или пропало разрешённое обновление (не чаще раза в 20 секунд). */
    async pollOffer() {
      if (!this.auth.user || !this.auth.licence?.managed || !can('system') || this.auth.user.must_change_password || document.hidden) return;
      if (Date.now() - (this.offerAt || 0) < 20000) return;
      this.offerAt = Date.now();
      try { this.auth.updateOffer = (await api.updateOfferState()).offer || null; } catch (e) { /* нет связи или идёт обновление — в следующий раз */ }
    },
    offerLater() {
      this.offerSkip = this.offer.sha;
      try { localStorage.setItem('pw.upd.later', this.offerSkip); } catch (e) { /* хранилище закрыто — до перезагрузки страницы */ }
    },
    nextTheme() {
      this.theme = THEMES[(this.themeIdx + 1) % THEMES.length].key;
      applyTheme(this.theme);
      try { localStorage.setItem('ui.theme', this.theme); } catch (e) { /* без памяти браузера — до перезагрузки */ }
    },
    toggleRail() {
      this.revealTab();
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
