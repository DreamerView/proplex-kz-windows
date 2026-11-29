const NAV = [
  { group: 'Работа', items: [
    { to: '/', label: 'Обзор', icon: '◧', match: (p) => p === '/' },
    { to: '/orders', label: 'Заказы', icon: '▤', match: (p) => p.startsWith('/orders') },
    { to: '/clients', label: 'Клиенты', icon: '☺', match: (p) => p.startsWith('/clients') },
    { to: '/purchase', label: 'Заказы поставщикам', icon: '⇪', match: (p) => p.startsWith('/purchase') },
    { to: '/jobs', label: 'Задания в цех', icon: '⚒', match: (p) => p.startsWith('/jobs') },
    { to: '/cutting', label: 'Раскрой и оптимизация', icon: '✂', match: (p) => p.startsWith('/cutting') },
    { to: '/calc', label: 'Быстрый расчёт', icon: '⊞', match: (p) => p.startsWith('/calc') },
  ] },
  { group: 'Настройки', items: [
    { to: '/rules', label: 'Настройки конструктора', icon: '⚙', match: (p) => p.startsWith('/rules') },
    { to: '/catalog', label: 'Материалы и цены', icon: '▦', match: (p) => p.startsWith('/catalog') },
    { to: '/company', label: 'Компания и КП', icon: '✎', match: (p) => p.startsWith('/company') },
  ] },
];

export default {
  name: 'App',
  template: `
    <div class="shell" :class="{ 'shell--bare': bare }">
      <aside class="sidebar" :class="{ 'is-open': menuOpen }">
        <router-link to="/" class="brand" @click="menuOpen = false">
          <span class="brand__mark">P</span>
          <span><b>Proplex</b> Windows<small>калькулятор окон</small></span>
        </router-link>
        <nav v-for="g in NAV" :key="g.group" class="side-nav">
          <div class="side-nav__title">{{ g.group }}</div>
          <router-link v-for="i in g.items" :key="i.to" :to="i.to" class="side-nav__link"
                       :class="{ 'is-active': i.match($route.path) }" @click="menuOpen = false">
            <span class="side-nav__icon">{{ i.icon }}</span>{{ i.label }}
          </router-link>
        </nav>
      </aside>
      <div class="workspace">
        <header class="topbar">
          <button class="icon-btn burger" @click="menuOpen = !menuOpen" aria-label="Меню">☰</button>
          <h1 class="topbar__title">{{ $route.meta.title }}</h1>
          <!-- Сюда страницы выносят свою панель (конструктор — шаблоны изделий) -->
          <div id="topbar-slot" class="topbar__slot"></div>
        </header>
        <main class="page">
          <router-view :key="viewKey" />
        </main>
      </div>
    </div>
  `,
  data: () => ({ NAV, menuOpen: false }),
  computed: {
    bare() {
      return this.$route.meta.bare === true;
    },
    // Конструктор не перемонтируется при сохранении (new → /:id), остальные страницы — по адресу.
    viewKey() {
      return this.$route.meta.ctor ? 'ctor' : this.$route.path;
    },
  },
};
