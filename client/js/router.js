import { createRouter, createWebHistory } from 'vue-router';
import DashboardView from './views/DashboardView.js';
import ConstructorView from './views/ConstructorView.js';
import OrdersView from './views/OrdersView.js';
import OrderView from './views/OrderView.js';
import KpView from './views/KpView.js';
import DocumentView from './views/DocumentView.js';
import ClientsView from './views/ClientsView.js';
import ClientView from './views/ClientView.js';
import CatalogView from './views/CatalogView.js';
import RulesView from './views/RulesView.js';
import CompanyView from './views/CompanyView.js';
import PurchaseView from './views/PurchaseView.js';
import BasesView from './views/BasesView.js';
import PurchaseOrdersView from './views/PurchaseOrdersView.js';
import StockView from './views/StockView.js';
import CuttingView from './views/CuttingView.js';
import JobsView from './views/JobsView.js';
import JobView from './views/JobView.js';
import NotFoundView from './views/NotFoundView.js';
import LoginView from './views/LoginView.js';
import UsersView from './views/UsersView.js';
import SystemView from './views/SystemView.js';
import HistoryView from './views/HistoryView.js';
import InstallView from './views/InstallView.js';
import HwKitsView from './views/HwKitsView.js';
import { auth, loadMe, can } from './auth.js';

// History API: красивые URL без #. Apache (.htaccess) отдаёт index.html на любой путь.
export const router = createRouter({
  history: createWebHistory('/'),
  routes: [
    { path: '/', component: DashboardView, meta: { title: 'Обзор', caps: ['orders', 'orders.view'] } },
    { path: '/calc', component: ConstructorView, meta: { title: 'Быстрый расчёт', ctor: true, caps: ['calc'] } },
    { path: '/calc/:id(\\d+)', component: ConstructorView, meta: { title: 'Расчёт', ctor: true, caps: ['calc', 'orders', 'orders.view'] } },
    { path: '/orders', component: OrdersView, meta: { title: 'Заказы', caps: ['orders', 'orders.view'] } },
    { path: '/orders/:id(\\d+)', component: OrderView, meta: { title: 'Заказ', caps: ['orders', 'orders.view'] } },
    { path: '/orders/:orderId(\\d+)/items/new', component: ConstructorView, meta: { title: 'Новое изделие', ctor: true } },
    { path: '/orders/:orderId(\\d+)/items/:id(\\d+)', component: ConstructorView, meta: { title: 'Изделие', ctor: true } },
    { path: '/orders/:id(\\d+)/kp', component: KpView, meta: { title: 'Коммерческое предложение', bare: true } },
    { path: '/documents/:id(\\d+)', component: DocumentView, meta: { title: 'Документ', bare: true } },
    // Для клиента по ссылке — без входа
    { path: '/s/d/:token([a-f0-9]{32})', component: DocumentView, meta: { title: 'Документ', bare: true, public: true } },
    { path: '/s/kp/:token([a-f0-9]{32})', component: KpView, meta: { title: 'Коммерческое предложение', bare: true, public: true } },
    { path: '/purchase', component: PurchaseView, meta: { title: 'Закупка (потребность)', caps: ['purchase', 'purchase.view'] } },
    { path: '/purchase-orders', component: PurchaseOrdersView, meta: { title: 'Заказы поставщикам', caps: ['purchase', 'purchase.view'] } },
    { path: '/purchase-orders/:id(\\d+)', component: PurchaseOrdersView, meta: { title: 'Заказ поставщику', caps: ['purchase', 'purchase.view'] } },
    { path: '/stock', component: StockView, meta: { title: 'Склад', caps: ['purchase', 'purchase.view', 'jobs', 'cutting'] } },
    { path: '/cutting', component: CuttingView, meta: { title: 'Раскрой и оптимизация', caps: ['cutting', 'cutting.view'] } },
    { path: '/jobs', component: JobsView, meta: { title: 'Задания в цех', caps: ['jobs', 'jobs.view'] } },
    { path: '/jobs/:id(\\d+)', component: JobView, meta: { title: 'Задание в цех', caps: ['jobs', 'jobs.view'] } },
    { path: '/clients', component: ClientsView, meta: { title: 'Клиенты', caps: ['clients', 'orders', 'orders.view'] } },
    { path: '/clients/:id(\\d+)', component: ClientView, meta: { title: 'Клиент', caps: ['clients', 'orders', 'orders.view'] } },
    { path: '/rules/:tab?', component: RulesView, meta: { title: 'Настройки конструктора', caps: ['rules'] } },
    { path: '/bases', component: BasesView, meta: { title: 'Профильные и фурнитурные базы', caps: ['catalog', 'rules'] } },
    { path: '/hw-kits/:id(\\d+)?', component: HwKitsView, meta: { title: 'Комплектации фурнитуры', caps: ['catalog'] } },
    { path: '/catalog/:table?', component: CatalogView, meta: { title: 'Материалы и цены', caps: ['catalog'] } },
    { path: '/company', component: CompanyView, meta: { title: 'Компания и КП', caps: ['company'] } },
    { path: '/install', component: InstallView, meta: { title: 'Установка', bare: true, public: true } },
    { path: '/login', component: LoginView, meta: { title: 'Вход', bare: true, public: true } },
    { path: '/users', component: UsersView, meta: { title: 'Пользователи', caps: ['users'] } },
    { path: '/system', component: SystemView, meta: { title: 'Обновления и копии', caps: ['system'] } },
    { path: '/history', component: HistoryView, meta: { title: 'История изменений', caps: ['catalog', 'rules', 'users'] } },
    { path: '/:pathMatch(.*)*', component: NotFoundView, meta: { title: 'Страница не найдена' } },
  ],
  scrollBehavior: () => ({ top: 0 }),
});

/** Вход и права: без входа — на экран входа; без права на страницу — на первую доступную. */
const HOME = [['/', ['orders', 'orders.view']], ['/jobs', ['jobs', 'jobs.view']], ['/calc', ['calc']], ['/catalog', ['catalog']], ['/rules', ['rules']]];
router.beforeEach(async (to) => {
  if (!auth.loaded) {
    try { await loadMe(); } catch (e) {
      // Программа не установлена (нет базы / база пустая) — мастер установки; иначе сервер недоступен — страница как есть
      if (e.errors && e.errors.install) return to.path === '/install' ? true : '/install';
      return true;
    }
  }
  if (to.meta.public) return true;
  if (!auth.user) return { path: '/login', query: to.fullPath !== '/' ? { next: to.fullPath } : {} };
  if (to.meta.caps && !can(...to.meta.caps)) {
    const home = HOME.find(([p, c]) => !c || can(...c));
    return home && home[0] !== to.path ? home[0] : false;
  }
  return true;
});
window.addEventListener('pw:unauthorized', async () => {
  await loadMe().catch(() => {});
  if (!auth.user && router.currentRoute.value.path !== '/login') router.push({ path: '/login', query: { next: router.currentRoute.value.fullPath } });
});

router.afterEach((to) => {
  document.title = `${to.meta.title} — Proplex Windows`;
});
