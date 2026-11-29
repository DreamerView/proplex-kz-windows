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
import CuttingView from './views/CuttingView.js';
import JobsView from './views/JobsView.js';
import JobView from './views/JobView.js';
import NotFoundView from './views/NotFoundView.js';

// History API: красивые URL без #. Apache (.htaccess) отдаёт index.html на любой путь.
export const router = createRouter({
  history: createWebHistory('/'),
  routes: [
    { path: '/', component: DashboardView, meta: { title: 'Обзор' } },
    { path: '/calc', component: ConstructorView, meta: { title: 'Быстрый расчёт', ctor: true } },
    { path: '/calc/:id(\\d+)', component: ConstructorView, meta: { title: 'Расчёт', ctor: true } },
    { path: '/orders', component: OrdersView, meta: { title: 'Заказы' } },
    { path: '/orders/:id(\\d+)', component: OrderView, meta: { title: 'Заказ' } },
    { path: '/orders/:orderId(\\d+)/items/new', component: ConstructorView, meta: { title: 'Новое изделие', ctor: true } },
    { path: '/orders/:orderId(\\d+)/items/:id(\\d+)', component: ConstructorView, meta: { title: 'Изделие', ctor: true } },
    { path: '/orders/:id(\\d+)/kp', component: KpView, meta: { title: 'Коммерческое предложение', bare: true } },
    { path: '/documents/:id(\\d+)', component: DocumentView, meta: { title: 'Документ', bare: true } },
    { path: '/purchase', component: PurchaseView, meta: { title: 'Заказы поставщикам' } },
    { path: '/cutting', component: CuttingView, meta: { title: 'Раскрой и оптимизация' } },
    { path: '/jobs', component: JobsView, meta: { title: 'Задания в цех' } },
    { path: '/jobs/:id(\\d+)', component: JobView, meta: { title: 'Задание в цех' } },
    { path: '/clients', component: ClientsView, meta: { title: 'Клиенты' } },
    { path: '/clients/:id(\\d+)', component: ClientView, meta: { title: 'Клиент' } },
    { path: '/rules/:tab?', component: RulesView, meta: { title: 'Настройки конструктора' } },
    { path: '/catalog/:table?', component: CatalogView, meta: { title: 'Материалы и цены' } },
    { path: '/company', component: CompanyView, meta: { title: 'Компания и КП' } },
    { path: '/:pathMatch(.*)*', component: NotFoundView, meta: { title: 'Страница не найдена' } },
  ],
  scrollBehavior: () => ({ top: 0 }),
});

router.afterEach((to) => {
  document.title = `${to.meta.title} — Proplex Windows`;
});
