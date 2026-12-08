import { createRouter, createWebHistory } from 'vue-router';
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
import GlassCutView from './views/GlassCutView.js';
import JobsView from './views/JobsView.js';
import JobView from './views/JobView.js';
import ShopAdminView from './views/ShopAdminView.js';
import NotFoundView from './views/NotFoundView.js';
import LoginView from './views/LoginView.js';
import UsersView from './views/UsersView.js';
import SystemView from './views/SystemView.js';
import HistoryView from './views/HistoryView.js';
import InstallView from './views/InstallView.js';
import HwKitsView from './views/HwKitsView.js';
import CabinetView from './views/CabinetView.js';
import LessonView from './views/LessonView.js';
import TestView from './views/TestView.js';
import HrView, { HrSettingsView } from './views/HrView.js';
import HrPersonView from './views/HrPersonView.js';
import HrAttendanceView from './views/HrAttendanceView.js';
import TrainingAdminView from './views/TrainingAdminView.js';
import TrainingLessonView from './views/TrainingLessonView.js';
import TrainingTestView from './views/TrainingTestView.js';
import { auth, loadMe, can } from './auth.js';

// History API: красивые URL без #. Apache (.htaccess) отдаёт index.html на любой путь.
export const router = createRouter({
  history: createWebHistory('/'),
  routes: [
    // «Обзор» убран: главное (деньги, напоминания на сегодня) — вверху списка заказов
    { path: '/', redirect: '/orders' },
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
    { path: '/cutting/glass', component: GlassCutView, meta: { title: 'Раскрой стекла', caps: ['cutting', 'cutting.view'] } },
    { path: '/jobs', component: JobsView, meta: { title: 'Задания в цех', caps: ['jobs', 'jobs.view'] } },
    { path: '/jobs/floor', component: ShopAdminView, meta: { title: 'Цех на планшетах', caps: ['shop', 'hr', 'reports'] } },
    { path: '/jobs/:id(\\d+)', component: JobView, meta: { title: 'Задание в цех', caps: ['jobs', 'jobs.view'] } },
    { path: '/clients', component: ClientsView, meta: { title: 'Клиенты', caps: ['clients', 'orders', 'orders.view'] } },
    { path: '/clients/:id(\\d+)', component: ClientView, meta: { title: 'Клиент', caps: ['clients', 'orders', 'orders.view'] } },
    { path: '/rules/:tab?', component: RulesView, meta: { title: 'Правила конструктора', caps: ['rules'] } },
    { path: '/bases', component: BasesView, meta: { title: 'Профильные системы', caps: ['catalog', 'rules'] } },
    { path: '/hw-kits/:id(\\d+)?', component: HwKitsView, meta: { title: 'Фурнитура', caps: ['catalog'] } },
    { path: '/catalog/:table?', component: CatalogView, meta: { title: 'Материалы и цены', caps: ['catalog'] } },
    { path: '/company', component: CompanyView, meta: { title: 'Компания и КП', caps: ['company'] } },
    { path: '/install', component: InstallView, meta: { title: 'Установка', bare: true, public: true } },
    { path: '/login', component: LoginView, meta: { title: 'Вход', bare: true, public: true } },
    { path: '/users', component: UsersView, meta: { title: 'Пользователи и права', caps: ['users'] } },
    { path: '/system', component: SystemView, meta: { title: 'Обновления и копии', caps: ['system'] } },
    { path: '/history', component: HistoryView, meta: { title: 'История изменений', caps: ['catalog', 'rules', 'users'] } },
    // Личный кабинет сборщика / монтажника — только он и открыт роли worker
    { path: '/me', component: CabinetView, meta: { title: 'Мой кабинет', bare: true, worker: true } },
    { path: '/me/lesson/:id(\\d+)', component: LessonView, meta: { title: 'Урок', bare: true, worker: true } },
    { path: '/me/test/:id(\\d+)', component: TestView, meta: { title: 'Тест', bare: true, worker: true } },
    // Отдел кадров: сотрудники, посещаемость, обучение, пороги
    { path: '/hr', component: HrView, meta: { title: 'Сотрудники', caps: ['hr'] } },
    { path: '/hr/staff/:id(\\d+)', component: HrPersonView, meta: { title: 'Сотрудник', caps: ['hr'] } },
    { path: '/hr/attendance', component: HrAttendanceView, meta: { title: 'Посещаемость', caps: ['hr'] } },
    { path: '/hr/training', component: TrainingAdminView, meta: { title: 'Обучение', caps: ['training', 'hr'] } },
    { path: '/hr/training/lesson/:id(\\d+|new)', component: TrainingLessonView, meta: { title: 'Урок', caps: ['training', 'hr'] } },
    { path: '/hr/training/test/:id(\\d+|new)', component: TrainingTestView, meta: { title: 'Итоговый тест', caps: ['training', 'hr'] } },
    { path: '/hr/settings', component: HrSettingsView, meta: { title: 'Пороги и смена', caps: ['hr'] } },
    { path: '/:pathMatch(.*)*', component: NotFoundView, meta: { title: 'Страница не найдена' } },
  ],
  scrollBehavior: () => ({ top: 0 }),
});

/** Вход и права: без входа — на экран входа; без права на страницу — на первую доступную. */
const HOME = [['/orders', ['orders', 'orders.view']], ['/jobs', ['jobs', 'jobs.view']], ['/calc', ['calc']], ['/catalog', ['catalog']], ['/rules', ['rules']],
  ['/hr', ['hr']], ['/hr/training', ['training']]];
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
  // Сборщик / монтажник — только в своём кабинете (пока не прошёл регистрацию — только её экран, /me);
  // остальным кабинет не нужен (уроки видны в «Отдел кадров → Обучение»)
  if (auth.user.role === 'worker') return to.meta.worker && (!auth.user.onboard || to.path === '/me') ? true : '/me';
  if (to.meta.worker) {
    const home = HOME.find(([, c]) => can(...c));
    return home ? home[0] : '/login';
  }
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
