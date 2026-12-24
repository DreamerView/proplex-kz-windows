import { createRouter, createWebHistory } from 'vue-router';
import NotFoundView from './views/NotFoundView.js';
import LoginView from './views/LoginView.js';
import { auth, loadMe, can } from './auth.js';
import { api } from './api.js';
import { setTitle } from './i18n.js';

// Страницы грузятся, когда их открывают: список заказов не тянет за собой конструктор, раскрой и кадры (вся программа — 1,7 МБ JS)
const ConstructorView = () => import('./views/ConstructorView.js');
const OrdersView = () => import('./views/OrdersView.js');
const OrderView = () => import('./views/OrderView.js');
const KpView = () => import('./views/KpView.js');
const DrawingView = () => import('./views/DrawingView.js');
const DocumentView = () => import('./views/DocumentView.js');
const ClientsView = () => import('./views/ClientsView.js');
const ClientView = () => import('./views/ClientView.js');
const CatalogView = () => import('./views/CatalogView.js');
const RulesView = () => import('./views/RulesView.js');
const CompanyView = () => import('./views/CompanyView.js');
const PurchaseView = () => import('./views/PurchaseView.js');
const BasesView = () => import('./views/BasesView.js');
const PurchaseOrdersView = () => import('./views/PurchaseOrdersView.js');
const StockView = () => import('./views/StockView.js');
const CuttingView = () => import('./views/CuttingView.js');
const GlassCutView = () => import('./views/GlassCutView.js');
const SpacerCutView = () => import('./views/SpacerCutView.js');
const JobsView = () => import('./views/JobsView.js');
const JobView = () => import('./views/JobView.js');
const ShopAdminView = () => import('./views/ShopAdminView.js');
const UsersView = () => import('./views/UsersView.js');
const SystemView = () => import('./views/SystemView.js');
// Панель владельца — модуль с сервера. Ему передаётся версия адреса файлов (/v/<версия>/client/…), по которой загружена
// сама программа: свои файлы (api.js, format.js) он берёт по тому же адресу. Без версии браузер годами держит старые
// /client/js/… (так настроен хостинг), и после обновления панель не открывалась: в старом файле нет новых функций.
const ASSET_VER = (/\/v\/([\w.-]{1,40})\/client\//.exec(import.meta.url) || [])[1] || '';
const ControlView = () => import('/api/control/view' + (ASSET_VER ? '?v=' + encodeURIComponent(ASSET_VER) : ''));
const HistoryView = () => import('./views/HistoryView.js');
const InstallView = () => import('./views/InstallView.js');
const HwKitsView = () => import('./views/HwKitsView.js');
const CabinetView = () => import('./views/CabinetView.js');
const LessonView = () => import('./views/LessonView.js');
const TestView = () => import('./views/TestView.js');
const HrView = () => import('./views/HrView.js');
const HrSettingsView = () => import('./views/HrView.js').then((m) => m.HrSettingsView);
const HrPersonView = () => import('./views/HrPersonView.js');
const HrAttendanceView = () => import('./views/HrAttendanceView.js');
const TrainingAdminView = () => import('./views/TrainingAdminView.js');
const TrainingLessonView = () => import('./views/TrainingLessonView.js');
const TrainingTestView = () => import('./views/TrainingTestView.js');
// Раздел дилера (роль dealer) и администрирование дилеров
const DealerOrdersView = () => import('./views/DealerOrdersView.js');
const DealerOrderView = () => import('./views/DealerOrderView.js');
const DealerKpView = () => import('./views/DealerKpView.js');
const DealersView = () => import('./views/DealersView.js');
const KitSheetView = () => import('./views/KitSheetView.js');
const MaterialsView = () => import('./views/MaterialsView.js');
const KitPickingView = () => import('./views/KitPickingView.js');
// Обучение дилера: список, урок и тест — экраны сотрудника с данными раздела дилера
const DealerTrainingView = () => import('./views/DealerTrainingView.js');
const DealerLessonView = () => import('./views/DealerTrainingView.js').then((m) => m.DealerLessonView);
const DealerTestView = () => import('./views/DealerTrainingView.js').then((m) => m.DealerTestView);

// Вошёл, а ни одного раздела по правам нет (например, только «оплаты») — понятная страница вместо пустой
const NoAccessView = {
  name: 'NoAccessView',
  template: `
    <section class="card center">
      <h1 class="title">Нет доступа</h1>
      <p class="muted">У вашей учётной записи нет прав ни на один раздел программы. Попросите администратора добавить права.</p>
    </section>
  `,
};

// History API: красивые URL без #. Apache (.htaccess) отдаёт index.html на любой путь.
export const router = createRouter({
  history: createWebHistory('/'),
  routes: [
    // «Обзор» убран: главное (деньги, напоминания на сегодня) — вверху списка заказов
    { path: '/', redirect: '/orders' },
    // dealerOk — открыто и дилеру: конструктор сам переходит на /dealer/* (цена дилера, его заказы)
    { path: '/calc', component: ConstructorView, meta: { title: 'Быстрый расчёт', ctor: true, caps: ['calc'], dealerOk: true } },
    { path: '/calc/:id(\\d+)', component: ConstructorView, meta: { title: 'Расчёт', ctor: true, caps: ['calc', 'orders', 'orders.view'], dealerOk: true } },
    // КП по быстрому расчёту, который ещё не сохранён в заказ: изделие из расчёта, заказчик — «Частное лицо»
    { path: '/calc/kp', component: KpView, meta: { title: 'Коммерческое предложение', bare: true, caps: ['calc'] } },
    { path: '/calc/drawing', component: DrawingView, meta: { title: 'Чертёж изделия', bare: true, caps: ['calc'] } },
    { path: '/orders', component: OrdersView, meta: { title: 'Заказы', caps: ['orders', 'orders.view'] } },
    { path: '/orders/:id(\\d+)', component: OrderView, meta: { title: 'Заказ', caps: ['orders', 'orders.view'] } },
    { path: '/orders/:orderId(\\d+)/items/new', component: ConstructorView, meta: { title: 'Новое изделие', ctor: true } },
    { path: '/orders/:orderId(\\d+)/items/:id(\\d+)', component: ConstructorView, meta: { title: 'Изделие', ctor: true } },
    { path: '/orders/:id(\\d+)/kp', component: KpView, meta: { title: 'Коммерческое предложение', bare: true } },
    // Комплектация заказа: накладная (?check=1 — чек-лист склада)
    { path: '/orders/:id(\\d+)/kit-invoice', component: KitSheetView, meta: { title: 'Накладная на комплектацию', bare: true, caps: ['orders', 'orders.view', 'docs', 'purchase', 'purchase.view'] } },
    { path: '/orders/:id(\\d+)/materials', component: MaterialsView, meta: { title: 'Спецификация материалов', bare: true, caps: ['orders', 'orders.view', 'docs', 'purchase', 'purchase.view'] } },
    { path: '/documents/:id(\\d+)', component: DocumentView, meta: { title: 'Документ', bare: true } },
    // Для клиента по ссылке — без входа
    { path: '/s/d/:token([a-f0-9]{32})', component: DocumentView, meta: { title: 'Документ', bare: true, public: true } },
    { path: '/s/kp/:token([a-f0-9]{32})', component: KpView, meta: { title: 'Коммерческое предложение', bare: true, public: true } },
    { path: '/purchase', component: PurchaseView, meta: { title: 'Закупка (потребность)', caps: ['purchase', 'purchase.view'] } },
    { path: '/purchase-orders', component: PurchaseOrdersView, meta: { title: 'Заказы поставщикам', caps: ['purchase', 'purchase.view'] } },
    { path: '/purchase-orders/:id(\\d+)', component: PurchaseOrdersView, meta: { title: 'Заказ поставщику', caps: ['purchase', 'purchase.view'] } },
    { path: '/stock', component: StockView, meta: { title: 'Склад', caps: ['purchase', 'purchase.view', 'jobs', 'cutting'] } },
    // Комплектация к выдаче (пена, ленты, анкеры… к заказам): чек-лист склада
    { path: '/stock/kit', component: KitPickingView, meta: { title: 'Комплектация к выдаче', caps: ['purchase', 'purchase.view', 'jobs', 'jobs.view', 'orders', 'orders.view'] } },
    { path: '/cutting', component: CuttingView, meta: { title: 'Раскрой и оптимизация', caps: ['cutting', 'cutting.view'] } },
    { path: '/cutting/glass', component: GlassCutView, meta: { title: 'Раскрой стекла', caps: ['cutting', 'cutting.view'] } },
    { path: '/cutting/spacers', component: SpacerCutView, meta: { title: 'Раскрой рамок стеклопакетов', caps: ['cutting', 'cutting.view'] } },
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
    { path: '/users', component: UsersView, meta: { title: 'Сотрудники и роли', caps: ['users'] } },
    // Дилеры: фирмы, скидки, менеджер, реквизиты для их КП, входы (Администрирование)
    { path: '/dealers', component: DealersView, meta: { title: 'Дилеры', caps: ['users'] } },
    // Раздел дилера (роль dealer, meta.dealer): его заказы, изделия в черновике (конструктор), КП его клиенту
    { path: '/dealer', component: DealerOrdersView, meta: { title: 'Мои заказы', dealer: true } },
    { path: '/dealer/orders/:id(\\d+)', component: DealerOrderView, meta: { title: 'Заказ', dealer: true } },
    { path: '/dealer/orders/:orderId(\\d+)/items/new', component: ConstructorView, meta: { title: 'Новое изделие', ctor: true, dealer: true } },
    { path: '/dealer/orders/:orderId(\\d+)/items/:id(\\d+)', component: ConstructorView, meta: { title: 'Изделие', ctor: true, dealer: true } },
    { path: '/dealer/orders/:id(\\d+)/kp', component: DealerKpView, meta: { title: 'КП для клиента', bare: true, dealer: true } },
    { path: '/dealer/orders/:id(\\d+)/kit-invoice', component: KitSheetView, meta: { title: 'Накладная на комплектацию', bare: true, dealer: true } },
    // КП по расчёту, ещё не сохранённому в заказ (изделия и цены для клиента — из памяти браузера)
    { path: '/dealer/kp', component: DealerKpView, meta: { title: 'КП для клиента', bare: true, dealer: true } },
    // Обучение дилера: уроки и тесты по цеху и монтажу, которые завод открыл дилерам
    { path: '/dealer/training', component: DealerTrainingView, meta: { title: 'Обучение', dealer: true } },
    { path: '/dealer/training/lesson/:id(\\d+)', component: DealerLessonView, meta: { title: 'Урок', dealer: true } },
    { path: '/dealer/training/test/:id(\\d+)', component: DealerTestView, meta: { title: 'Тест', dealer: true } },
    { path: '/system', component: SystemView, meta: { title: 'Обновления и копии', caps: ['system'] } },
    // Панель копий других фирм — только владелец главной программы (сервер проверяет сам)
    { path: '/control', component: ControlView, meta: { title: 'Базы и лицензии', caps: ['system'] } },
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
    { path: '/no-access', component: NoAccessView, meta: { title: 'Нет доступа' } },
    { path: '/:pathMatch(.*)*', component: NotFoundView, meta: { title: 'Страница не найдена' } },
  ],
  scrollBehavior: () => ({ top: 0 }),
});

/**
 * Вход и права: без входа — на экран входа; без права на страницу — на первую доступную.
 * Здесь все разделы, которые открывает какое-нибудь право (права — как у маршрутов выше): иначе пользователь, скажем,
 * только со снабжением после входа видел бы пустую страницу.
 */
const HOME = [['/orders', ['orders', 'orders.view']], ['/jobs', ['jobs', 'jobs.view']], ['/calc', ['calc']], ['/clients', ['clients']],
  ['/purchase', ['purchase', 'purchase.view']], ['/cutting', ['cutting', 'cutting.view']], ['/catalog', ['catalog']], ['/rules', ['rules']],
  ['/hr', ['hr']], ['/hr/training', ['training']], ['/jobs/floor', ['shop', 'reports']], ['/company', ['company']], ['/users', ['users']], ['/system', ['system']]];
/** Первая доступная страница (кроме except); ни одной — «Нет доступа» (кабинет /me — только сборщикам, остальным сервер отвечает 403). */
const homeFor = (except) => HOME.find(([p, c]) => p !== except && can(...c))?.[0] || '/no-access';

/** Сервер или база временно недоступны: подсказка внизу экрана с кнопкой «Повторить» (страница остаётся); пусто — убрать. */
function serverDown(text) {
  let el = document.getElementById('pw-down');
  if (!text) { el?.remove(); return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'pw-down';
    el.className = 'toast';
    el.setAttribute('role', 'alert');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn--xs';
    b.textContent = 'Повторить';
    b.addEventListener('click', () => location.reload());
    el.append(document.createElement('span'), ' ', b);
    document.body.append(el);
  }
  el.firstChild.textContent = text;
}

/** Ответ «программа не установлена»: правда ли так (тогда мастер установки) или база работающей программы временно недоступна. */
async function notInstalled(e) {
  if (e.errors.install !== 'db') return true; // база пустая — мастер
  try {
    const s = await api.installStatus();
    return s.step === 'data' || (s.step === 'db' && !!s.can_edit_db); // can_edit_db — программа ещё ни разу не работала
  } catch (x) {
    return false;
  }
}

router.beforeEach(async (to) => {
  // Ссылка для клиента (КП, документ) — без входа: не ждать проверки входа
  if (to.meta.public && to.path.startsWith('/s/')) return true;
  if (!auth.loaded) {
    try {
      await loadMe();
      serverDown('');
    } catch (e) {
      if (to.path === '/install') return true;
      // Программа не установлена (нет базы / база пустая) — мастер установки
      if (e.errors && e.errors.install && await notInstalled(e)) return '/install';
      // Иначе сервер или база временно недоступны — страница как есть (её запросы покажут ошибку) и «Повторить»
      serverDown(e.message || 'Сервер недоступен — повторите через минуту');
      return true;
    }
  }
  if (auth.user?.must_change_password && to.path !== '/login') return {path:'/login'};
  if (to.meta.public) return true;
  if (!auth.user) return { path: '/login', query: to.fullPath !== '/' ? { next: to.fullPath } : {} };
  // Сборщик / монтажник — только в своём кабинете (пока не прошёл регистрацию — только её экран, /me);
  // остальным кабинет не нужен (уроки видны в «Отдел кадров → Обучение»)
  if (to.path === '/control' && !auth.control) return '/';
  if (auth.user.role === 'worker') return to.meta.worker && (!auth.user.onboard || to.path === '/me') ? true : '/me';
  // Дилер — только свой раздел (заказы, расчёт, КП своему клиенту); любой другой адрес — его заказы. Остальным раздел дилера не нужен
  if (auth.user.role === 'dealer') return to.meta.dealer || to.meta.dealerOk ? true : '/dealer';
  if (to.meta.worker) return homeFor();
  if (to.meta.dealer) return homeFor();
  // «Нет доступа» — только если и правда некуда; права добавили — на свою страницу
  if (to.path === '/no-access') { const h = homeFor(); return h === '/no-access' ? true : h; }
  if (to.meta.caps && !can(...to.meta.caps)) return homeFor(to.path);
  return true;
});

// Страница не загрузилась: программу обновили, а вкладка открыта со старой версией, или оборвалась связь —
// перезагрузить на нужный адрес, но не чаще раза в минуту (файл и правда сломан — не зациклиться, а сказать)
router.onError((err, to) => {
  const msg = String(err?.message || err);
  if (err?.name !== 'SyntaxError' && !/dynamically imported module|Importing a module script failed|module script/i.test(msg)) return;
  let last = 0;
  try { last = +sessionStorage.getItem('pw.reloadAt') || 0; } catch (e) { /* хранилище закрыто */ }
  if (Date.now() - last <= 60000) { serverDown('Страница не загрузилась — проверьте связь и обновите страницу'); return; }
  // Сначала — отвечает ли сервер. Связи нет — перезагрузка открыла бы вместо программы страницу браузера «Нет интернета»,
  // и пропало бы всё, что набрано на текущей странице; тогда — только подсказка, страница остаётся
  fetch('/', { method: 'HEAD', cache: 'no-store', credentials: 'same-origin' }).then((r) => r.ok, () => false).then((ok) => {
    if (!ok) { serverDown('Нет связи с сервером — страница не открылась. Проверьте связь и повторите'); return; }
    try { sessionStorage.setItem('pw.reloadAt', String(Date.now())); } catch (e) { serverDown('Страница не загрузилась — обновите страницу'); return; }
    location.assign(to?.fullPath || location.href);
  });
});

// Сессия закончилась: api.js шлёт событие не чаще раза в 2 с, а loadMe одновременных вызовов — один запрос (api.me)
window.addEventListener('pw:unauthorized', async () => {
  await loadMe().catch(() => {});
  if (!auth.user && router.currentRoute.value.path !== '/login') router.push({ path: '/login', query: { next: router.currentRoute.value.fullPath } });
});

router.afterEach((to, from, failure) => {
  setTitle(to.meta.title, auth.brand.name || 'Proplex Windows');
  // Страница открылась — подсказка «не загрузилась» больше не нужна (о недоступном сервере — пока вход не проверен, её снимает проверка входа)
  if (!failure && auth.loaded) serverDown('');
});

