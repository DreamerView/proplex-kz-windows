<?php
declare(strict_types=1);

use App\Auth;
use App\Controllers\AdminController;
use App\Controllers\CalcController;
use App\Controllers\CrmController;
use App\Controllers\CuttingController;
use App\Controllers\DealerController;
use App\Controllers\DocumentController;
use App\Controllers\GlassCutController;
use App\Controllers\SpacerCutController;
use App\Controllers\ShopController;
use App\Controllers\HardwareController;
use App\Controllers\HwKitController;
use App\Controllers\HealthController;
use App\Controllers\ObjectController;
use App\Controllers\PriceController;
use App\Controllers\UnifiedPriceController;
use App\Controllers\ProductionController;
use App\Controllers\PurchaseController;
use App\Controllers\StockController;
use App\Controllers\ProfileBaseController;
use App\Controllers\BaseExchangeController;
use App\Controllers\CabinetController;
use App\Controllers\FileController;
use App\Controllers\HrController;
use App\Controllers\TrainingController;
use App\Controllers\SystemController;
use App\Controllers\ControlController;
use App\Controllers\ArchiveController;
use App\Backup;
use App\Migrator;
use App\Env;
use App\HttpException;
use App\Installer;
use App\Request;
use App\Response;
use App\Router;

require dirname(__DIR__) . '/server/bootstrap.php';

// CORS — только для доменов из CORS_ORIGINS (по умолчанию API доступен лишь с того же домена).
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowed = array_filter(array_map('trim', explode(',', (string)Env::get('CORS_ORIGINS', ''))));
if ($origin !== '' && in_array($origin, $allowed, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');
}
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$router = new Router();
$router->add('GET', '/health', fn() => HealthController::show());
// Фоновый запрос открытой программы: на хостинге без планировщика и без «ответа раньше» служебная работа идёт в нём
$router->add('GET', '/tick', fn() => ['data' => ['tick' => in_array(HealthController::jobs(), ['tick', 'inline'], true)]]);

// Конструктор и расчёт
$router->add('POST', '/calc/live-view', static function (Request $r) {
    require_once BASE_PATH . '/server/LiveSnapshot.php';
    return \App\LiveSnapshot::create($r);
}, 'calc');
$router->add('GET', '/catalog', fn() => CalcController::catalog());
$router->add('POST', '/calc/trial', AdminController::trial(...), 'calc');
$router->add('POST', '/calc', CalcController::calculate(...), 'calc');
$router->add('GET', '/calc/kp', CrmController::kpDraft(...), 'calc');
$router->add('GET', '/systems/{id}/check', CalcController::systemCheck(...), 'rules|calc');
// Профильная и фурнитурная базы
$router->add('GET', '/profile-base', ProfileBaseController::tree(...), 'catalog|rules');
$router->add('GET', '/systems/{id}/base', ProfileBaseController::show(...), 'catalog|rules');
$router->add('PUT', '/systems/{id}/access', ProfileBaseController::access(...), 'catalog|rules');
$router->add('PUT', '/hardware/{id}/systems', ProfileBaseController::hardwareSystems(...), 'catalog');
$router->add('POST', '/systems/{id}/copy', ProfileBaseController::copy(...), 'catalog|rules');
$router->add('GET', '/bases/{id}/export', BaseExchangeController::export(...), 'catalog|rules');
$router->add('POST', '/bases/import', BaseExchangeController::import(...), 'catalog');
$router->add('GET', '/systems-access', fn() => ['data' => ProfileBaseController::accessMap()]);

// Позиции (изделия): в заказе или отдельные расчёты
$router->add('GET', '/calculations', CalcController::index(...), 'orders|orders.view|calc');
$router->add('POST', '/calculations', CalcController::store(...), 'calc');
$router->add('GET', '/calculations/{id}', CalcController::show(...), 'orders|orders.view|calc');
$router->add('PUT', '/calculations/{id}', CalcController::update(...), 'calc');
$router->add('DELETE', '/calculations/{id}', CalcController::destroy(...), 'calc');
$router->add('POST', '/calculations/{id}/duplicate', CalcController::duplicate(...), 'calc');
$router->add('GET', '/orders/{id}/blank', CalcController::orderBlank(...), 'orders|orders.view');
$router->add('POST', '/orders/{id}/recalc', CalcController::recalcOrder(...), 'calc');

// Клиенты
$router->add('GET', '/clients', CrmController::clients(...), 'clients|orders|orders.view');
$router->add('POST', '/clients', CrmController::storeClient(...), 'clients');
$router->add('GET', '/clients/{id}', CrmController::client(...), 'clients|orders|orders.view');
$router->add('PUT', '/clients/{id}', CrmController::updateClient(...), 'clients');
$router->add('DELETE', '/clients/{id}', CrmController::destroyClient(...), 'clients');

// Заказы, оплаты, КП
$router->add('GET', '/orders', CrmController::orders(...), 'orders|orders.view');
$router->add('POST', '/orders', CrmController::storeOrder(...), 'orders');
$router->add('GET', '/orders/{id}', CrmController::order(...), 'orders|orders.view');
$router->add('PUT', '/orders/{id}', CrmController::updateOrder(...), 'orders');
$router->add('DELETE', '/orders/{id}', CrmController::destroyOrder(...), 'orders.delete');
// Копия заказа; замок на заказ (поставить / снять)
$router->add('POST', '/orders/{id}/copy', CrmController::copyOrder(...), 'orders');
$router->add('POST', '/orders/{id}/lock', CrmController::lockOrder(...), 'orders');
$router->add('DELETE', '/orders/{id}/lock', CrmController::unlockOrder(...), 'orders');
$router->add('POST', '/orders/{id}/payments', CrmController::storePayment(...), 'payments');
$router->add('DELETE', '/payments/{id}', CrmController::destroyPayment(...), 'payments');
// Доп. расходы заказа и ход объекта
$router->add('POST', '/orders/{id}/costs', ObjectController::storeCost(...), 'orders');
$router->add('PUT', '/order-costs/{id}', ObjectController::updateCost(...), 'orders');
$router->add('DELETE', '/order-costs/{id}', ObjectController::destroyCost(...), 'orders');
$router->add('POST', '/orders/{id}/events', ObjectController::storeEvent(...), 'orders');
$router->add('DELETE', '/order-events/{id}', ObjectController::destroyEvent(...), 'orders');
$router->add('GET', '/orders/{id}/kp', CrmController::kp(...), 'orders|orders.view');

// Состав фурнитуры: шаблон Excel для поставщика и загрузка
$router->add('GET', '/hardware/{id}/template', HardwareController::template(...), 'catalog');
$router->add('POST', '/hardware/{id}/import', HardwareController::import(...), 'catalog');
$router->add('POST', '/hardware/{id}/preview', HardwareController::preview(...), 'catalog');
// Комплектации фурнитуры: конфигуратор наборов (правила и параметры — через /admin/hw_items и /admin/hw_params)
$router->add('GET', '/hw-kits', fn() => HwKitController::index(), 'catalog');
$router->add('GET', '/hw-kits/{id}', HwKitController::show(...), 'catalog');
$router->add('POST', '/hw-kits/{id}/try', HwKitController::tryOn(...), 'catalog');
$router->add('POST', '/hw-kits/{id}/coverage', HwKitController::coverage(...), 'catalog');
$router->add('POST', '/hw-kits/{id}/copy', HwKitController::copy(...), 'catalog');

// Прайс номенклатуры: выгрузить / загрузить Excel; назначить поставщика отмеченным
$router->add('POST', '/prices/unified/export', UnifiedPriceController::export(...), 'catalog');
$router->add('POST', '/prices/unified/preview', UnifiedPriceController::preview(...), 'catalog');
$router->add('POST', '/prices/unified/apply', UnifiedPriceController::apply(...), 'catalog');
$router->add('GET', '/prices/rules', PriceController::rules(...), 'catalog');
$router->add('POST', '/prices/rules', PriceController::setRules(...), 'catalog');
$router->add('GET', '/prices/marks', PriceController::marks(...), 'catalog');
$router->add('POST', '/prices/marks', PriceController::confirmMarks(...), 'catalog');
$router->add('GET', '/prices/export', PriceController::export(...), 'catalog');
$router->add('POST', '/prices/import', PriceController::import(...), 'catalog');
$router->add('POST', '/prices/parse', PriceController::parse(...), 'catalog');
$router->add('POST', '/prices/supplier', PriceController::supplier(...), 'catalog');
$router->add('POST', '/articles/supplier', PriceController::assignSupplier(...), 'catalog|purchase');

// Документы заказа: договор, счёт на оплату
$router->add('GET', '/orders/{id}/documents', DocumentController::index(...), 'orders|orders.view|docs');
$router->add('POST', '/orders/{id}/documents', DocumentController::store(...), 'docs');
$router->add('GET', '/documents/{id}', DocumentController::show(...), 'orders|orders.view|docs');
$router->add('DELETE', '/documents/{id}', DocumentController::destroy(...), 'docs');
$router->add('POST', '/documents/{id}/share', DocumentController::share(...), 'docs|orders');
$router->add('POST', '/orders/{id}/kp/share', CrmController::kpShare(...), 'orders');
// Для клиента по ссылке — без входа (Auth пропускает GET /public/*)
$router->add('GET', '/public/doc/{token}', DocumentController::publicDoc(...));
$router->add('GET', '/public/kp/{token}', CrmController::publicKp(...));

// Заказы поставщикам: ?orders=1,2[&format=csv&part=materials|glass&supplier=ID]
$router->add('GET', '/purchase', PurchaseController::show(...), 'purchase|purchase.view');
$router->add('GET', '/purchase/candidates', fn(Request $r) => PurchaseController::candidates($r), 'purchase|purchase.view');

// Учёт материалов: заказы поставщикам, склад, списание по заданию, деловые остатки
$router->add('GET', '/purchase-orders', StockController::pos(...), 'purchase|purchase.view');
$router->add('POST', '/purchase-orders', StockController::createPo(...), 'purchase');
$router->add('GET', '/purchase-orders/{id}', StockController::po(...), 'purchase|purchase.view');
$router->add('PUT', '/purchase-orders/{id}', StockController::updatePo(...), 'purchase');
$router->add('DELETE', '/purchase-orders/{id}', StockController::deletePo(...), 'purchase');
$router->add('POST', '/purchase-orders/{id}/receive', StockController::receive(...), 'purchase');
$router->add('GET', '/stock', StockController::stock(...), 'purchase|purchase.view|jobs|cutting');
$router->add('GET', '/stock/moves', StockController::moves(...), 'purchase|purchase.view|jobs|cutting');
$router->add('POST', '/stock/adjust', StockController::adjust(...), 'purchase');
$router->add('POST', '/jobs/{id}/issue', StockController::issueJob(...), 'jobs|purchase');
$router->add('POST', '/remnants', StockController::storeRemnants(...), 'cutting|jobs');
$router->add('PUT', '/remnants/{id}/place', StockController::locateRemnant(...), 'cutting|purchase');
$router->add('DELETE', '/remnants/{id}', StockController::deleteRemnant(...), 'cutting|purchase');

// Раскрой и оптимизация по заказам: ?orders=1,2[&kerf=&trim=&remnant_min=&whip=&format=csv]
$router->add('GET', '/cutting', CuttingController::show(...), 'cutting|cutting.view');
// Заказы для выбора на страницах раскроя (список закупки виден не всем, кто видит раскрой)
$router->add('GET', '/cutting/candidates', fn() => GlassCutController::candidates(), 'cutting|cutting.view');
// Раскрой стекла: стёкла стеклопакетов заказов по видам стекла ?orders=1,2 (без заказов — только параметры)
$router->add('GET', '/cutting/glass', GlassCutController::show(...), 'cutting|cutting.view');
// Параметры раскроя стекла (кромка, зазор, какое стекло закаляют) — и для карты раскроя в «Заполнениях» быстрого расчёта
$router->add('GET', '/cutting/glass/options', fn() => GlassCutController::settings(), 'cutting|cutting.view|calc');
// Раскрой спейсера стеклопакетов и расход бутила, тиокола, сита, уголков ?orders=1,2[&pref=&mode=&bundle=&bar[группа]=] (без заказов — только параметры)
$router->add('GET', '/cutting/spacers', SpacerCutController::show(...), 'cutting|cutting.view');

// Задания в цех: этапы, доска выполнения, документы для участков
$router->add('GET', '/jobs', fn() => ProductionController::index(), 'jobs|jobs.view');
$router->add('POST', '/jobs', ProductionController::store(...), 'jobs');
$router->add('GET', '/jobs/{id}', ProductionController::show(...), 'jobs|jobs.view');
$router->add('PUT', '/jobs/{id}', ProductionController::update(...), 'jobs');
$router->add('DELETE', '/jobs/{id}', ProductionController::destroy(...), 'jobs');
$router->add('POST', '/jobs/{id}/progress', ProductionController::progress(...), 'jobs|jobs.progress');
$router->add('GET', '/jobs/{id}/sheets', ProductionController::sheets(...), 'jobs|jobs.view');
$router->add('POST', '/jobs/{id}/labels/printed', ProductionController::labelsPrinted(...), 'jobs|jobs.view'); // время печати этикеток + история заказов

// Цех на планшете (модуль): до входа — экран планшета, вход по PIN, фото (ключ планшета в X-Shop-Terminal, см. Auth::check)
$router->add('GET', '/shop/public/boot', ShopController::boot(...));
$router->add('POST', '/shop/public/pin', ShopController::pin(...));
$router->add('GET', '/shop/public/photo/{id}', ShopController::photo(...));
// Сотрудник у станка: задания участка, задание, действия (старт, пауза, сделано, отмена), свой PIN, своя выработка
$router->add('GET', '/shop/tasks', ShopController::tasks(...));
$router->add('GET', '/shop/jobs/{id}', ShopController::job(...));
$router->add('GET', '/shop/jobs/{id}/state', ShopController::jobState(...));
$router->add('POST', '/shop/act', ShopController::act(...));
$router->add('POST', '/shop/pin', ShopController::setPin(...));
$router->add('GET', '/shop/me', ShopController::mine(...));
// Управление: модуль, сейчас в цеху, сотрудники и участки, планшеты, выработка за месяц (участки и расценки — /admin/shop_stations)
$router->add('GET', '/shop/admin', fn() => ShopController::overview(), 'shop|hr|reports');
// Сейчас в цеху: кто у станка, на паузе, на смене, ушёл; сделано и часы за сегодня (главная страница, кадры, мастер)
$router->add('GET', '/shop/now', fn() => ShopController::now(), 'shop|hr|reports|jobs|jobs.view');
$router->add('PUT', '/shop/settings', ShopController::saveSettings(...), 'shop');
$router->add('PUT', '/shop/module', ShopController::module(...), 'system');
$router->add('POST', '/shop/terminals', ShopController::addTerminal(...), 'shop');
$router->add('PUT', '/shop/terminals/{id}', ShopController::updateTerminal(...), 'shop');
$router->add('DELETE', '/shop/terminals/{id}', ShopController::dropTerminal(...), 'shop');
$router->add('PUT', '/shop/workers/{id}', ShopController::setWorker(...), 'shop');
$router->add('GET', '/shop/report', ShopController::report(...), 'shop|hr|reports');

// Справочники и настройки: systems, articles, glass, hardware, colors, sash_limits, kit_rules, settings
$router->add('GET', '/material-photos', \App\Controllers\MaterialCardController::index(...), 'calc|catalog');
$router->add('GET', '/material-cards/{table}/{id}/photo', \App\Controllers\MaterialCardController::photo(...), 'calc|catalog');
$router->add('GET', '/material-cards/{table}/{id}', \App\Controllers\MaterialCardController::show(...), 'catalog');
$router->add('POST', '/material-cards/{table}/{id}/duplicate', \App\Controllers\MaterialCardController::duplicate(...), 'catalog');
$router->add('PUT', '/material-cards/{table}/{id}', \App\Controllers\MaterialCardController::save(...), 'catalog');
$router->add('GET', '/admin/{table}', AdminController::index(...));
$router->add('POST', '/admin/{table}', AdminController::store(...));
$router->add('PUT', '/admin/{table}/{id}', AdminController::update(...));
$router->add('DELETE', '/admin/{table}/{id}', AdminController::destroy(...));

// Вход и пользователи
$router->add('PUT', '/company/branding', SystemController::saveBrand(...), 'company');
$router->add('GET', '/auth/me', fn() => SystemController::me());
$router->add('POST', '/auth/login', SystemController::login(...));
$router->add('POST', '/auth/logout', fn() => SystemController::logout());
$router->add('POST', '/auth/setup', SystemController::setup(...));
$router->add('POST', '/auth/password', SystemController::password(...));
$router->add('GET', '/team', fn() => SystemController::team());
// Личные настройки интерфейса (ширина и порядок колонок) — у каждого пользователя свои
$router->add('GET', '/me/prefs', fn() => SystemController::prefs());
$router->add('PUT', '/me/prefs/{key}', SystemController::savePref(...));
$router->add('GET', '/users', fn() => SystemController::users(), 'users');
$router->add('POST', '/users', SystemController::storeUser(...), 'users');
$router->add('PUT', '/users/{id}', SystemController::updateUser(...), 'users');

// Дилеры: администрирование (входы дилера — /users с ролью dealer и dealer_id)
// Уведомление менеджеру: заказы дилеров, отправленные и ещё не принятые (адрес не «/dealer/…» — дилеру закрыт)
$router->add('GET', '/dealer-orders/new', fn() => DealerController::inbox(), 'orders|orders.view');
// Заказ дилера у менеджера: вернуть на правку (в цеху — администратор; с доплатой — предложение дилеру), отказать в изменении
$router->add('POST', '/orders/{id}/return-edit', DealerController::returnForEdit(...), 'orders');
$router->add('POST', '/orders/{id}/change-decline', DealerController::declineChange(...), 'orders');
// Комплектация заказа (пена, ленты, анкеры…): товары для дилеров, строки заказа, сборка на складе, накладная
$router->add('GET', '/kit-articles', fn() => \App\Controllers\KitController::articles(), 'orders|orders.view|purchase|purchase.view');
$router->add('POST', '/orders/{id}/kit', \App\Controllers\KitController::store(...), 'orders');
$router->add('PUT', '/order-kit/{id}', \App\Controllers\KitController::update(...), 'orders');
$router->add('DELETE', '/order-kit/{id}', \App\Controllers\KitController::destroy(...), 'orders');
$router->add('POST', '/order-kit/{id}/pick', \App\Controllers\KitController::pick(...), 'purchase|jobs|orders');
$router->add('GET', '/kit-picking', \App\Controllers\KitController::picking(...), 'purchase|purchase.view|jobs|jobs.view|orders|orders.view');
$router->add('GET', '/orders/{id}/kit-invoice', \App\Controllers\KitController::orderInvoice(...), 'orders|orders.view|docs|purchase|purchase.view');
// Спецификация материалов заказа: профиль целыми хлыстами по раскрою — к оплате и получению со склада
$router->add('GET', '/orders/{id}/materials', \App\Controllers\MaterialsController::order(...), 'orders|orders.view|docs|purchase|purchase.view');
$router->add('GET', '/dealers', fn() => DealerController::index(), 'users');
$router->add('GET', '/dealers/{id}', DealerController::show(...), 'users');
$router->add('POST', '/dealers', DealerController::store(...), 'users');
$router->add('PUT', '/dealers/{id}', DealerController::update(...), 'users');
// Раздел дилера (роль dealer видит только /dealer… — см. Auth::DEALER_PATHS; проверка роли — в DealerController)
$router->add('GET', '/dealer/me', fn() => DealerController::me());
$router->add('GET', '/dealer/catalog', fn() => DealerController::catalog());
$router->add('POST', '/dealer/calc', DealerController::calc(...));
$router->add('GET', '/dealer/orders', DealerController::orders(...));
$router->add('POST', '/dealer/orders', DealerController::storeOrder(...));
$router->add('GET', '/dealer/orders/{id}', DealerController::order(...));
$router->add('PUT', '/dealer/orders/{id}', DealerController::updateOrder(...));
$router->add('DELETE', '/dealer/orders/{id}', DealerController::destroyOrder(...));
$router->add('POST', '/dealer/orders/{id}/send', DealerController::send(...));
$router->add('GET', '/dealer/orders/{id}/kp', DealerController::kp(...));
$router->add('POST', '/dealer/orders/{id}/items', DealerController::storeItem(...));
$router->add('GET', '/dealer/items/{id}', DealerController::item(...));
$router->add('PUT', '/dealer/items/{id}', DealerController::updateItem(...));
$router->add('DELETE', '/dealer/items/{id}', DealerController::destroyItem(...));
// Дилер: комплектация заказа, изменение отправленного заказа, уведомления
$router->add('GET', '/dealer/kit-catalog', fn() => DealerController::kitCatalog());
$router->add('POST', '/dealer/orders/{id}/kit', DealerController::storeKit(...));
$router->add('PUT', '/dealer/kit/{id}', DealerController::updateKit(...));
$router->add('DELETE', '/dealer/kit/{id}', DealerController::destroyKit(...));
$router->add('GET', '/dealer/orders/{id}/kit-invoice', DealerController::kitInvoice(...));
$router->add('POST', '/dealer/orders/{id}/change-request', DealerController::changeRequest(...));
$router->add('POST', '/dealer/orders/{id}/change-accept', DealerController::changeAccept(...));
$router->add('POST', '/dealer/orders/{id}/change-decline', DealerController::changeDecline(...));
$router->add('GET', '/dealer/inbox', fn() => DealerController::dealerInbox());
// Обучение дилера: уроки и тесты, открытые дилерам (проверка роли и отметки «Открыт дилерам» — в TrainingController)
$router->add('GET', '/dealer/training', fn() => TrainingController::dealerIndex());
$router->add('GET', '/dealer/training/lessons/{id}', TrainingController::dealerLesson(...));
$router->add('POST', '/dealer/training/lessons/{id}/done', TrainingController::dealerLessonDone(...));
$router->add('GET', '/dealer/training/tests/{id}', TrainingController::dealerTest(...));
$router->add('POST', '/dealer/training/tests/{id}', TrainingController::dealerSubmit(...));
$router->add('GET', '/dealer/training/files/{id}', TrainingController::dealerFile(...));

// Личный кабинет сборщика / монтажника (роль worker видит только /me и /files — см. Auth::WORKER_PATHS)
$router->add('GET', '/me', fn() => CabinetController::show());
$router->add('PUT', '/me/profile', CabinetController::profile(...));
$router->add('POST', '/me/password', CabinetController::password(...));
$router->add('POST', '/me/onboard', fn() => CabinetController::onboard());
$router->add('POST', '/me/attendance', CabinetController::mark(...));
$router->add('GET', '/me/lessons/{id}', CabinetController::lesson(...));
$router->add('POST', '/me/lessons/{id}/done', CabinetController::lessonDone(...));
$router->add('GET', '/me/tests/{id}', CabinetController::test(...));
$router->add('POST', '/me/tests/{id}', CabinetController::submit(...));
// Файлы: загрузка кусками (фото, удостоверение, медиа уроков) и выдача с проверкой прав
$router->add('GET', '/manufacturer-manuals', fn()=>FileController::manuals());
$router->add('POST', '/files/chunk', FileController::chunk(...));
$router->add('GET', '/files/{id}', FileController::show(...));
$router->add('DELETE', '/files/{id}', FileController::destroy(...));
// Отдел кадров: сотрудники, документы, посещаемость, результаты
$router->add('GET', '/hr/staff', HrController::index(...), 'hr');
$router->add('GET', '/hr/staff/{id}', HrController::show(...), 'hr');
$router->add('PUT', '/hr/staff/{id}', HrController::update(...), 'hr');
$router->add('GET', '/hr/attendance', HrController::attendance(...), 'hr');
$router->add('POST', '/hr/attendance', HrController::storeEntry(...), 'hr');
$router->add('PUT', '/hr/attendance/{id}', HrController::updateEntry(...), 'hr');
$router->add('DELETE', '/hr/attendance/{id}', HrController::destroyEntry(...), 'hr');
$router->add('POST', '/hr/absences', HrController::storeAbsence(...), 'hr');
$router->add('DELETE', '/hr/absences/{id}', HrController::destroyAbsence(...), 'hr');
// Обучение: уроки и тесты (смотреть — отдел кадров, править — право «обучение»)
$router->add('GET', '/training', fn() => TrainingController::index(), 'training|hr');
$router->add('POST', '/training/seed', fn() => TrainingController::seedMissing(), 'training');
$router->add('GET', '/training/lessons/{id}', TrainingController::showLesson(...), 'training|hr');
$router->add('POST', '/training/lessons', TrainingController::storeLesson(...), 'training');
$router->add('PUT', '/training/lessons/{id}', TrainingController::updateLesson(...), 'training');
$router->add('DELETE', '/training/lessons/{id}', TrainingController::destroyLesson(...), 'training');
$router->add('GET', '/training/tests/{id}', TrainingController::showTest(...), 'training|hr');
$router->add('POST', '/training/tests', TrainingController::storeTest(...), 'training');
$router->add('PUT', '/training/tests/{id}', TrainingController::updateTest(...), 'training');
$router->add('DELETE', '/training/tests/{id}', TrainingController::destroyTest(...), 'training');

// Журнал изменений и отмена правки справочника
$router->add('GET', '/audit', SystemController::audit(...));
$router->add('POST', '/audit/{id}/undo', SystemController::undo(...));

// Обновления базы и резервные копии
$router->add('GET', '/system', fn() => SystemController::status(), 'system');
$router->add('POST', '/system/migrate', fn() => SystemController::migrate(), 'system');
$router->add('POST', '/system/backup', fn() => SystemController::backup(), 'system');
$router->add('POST', '/system/update', fn() => SystemController::update(), 'system');
// Ручное обновление (UPDATE_AUTO=0): проверить — какая версия и что нового; откатить последнее обновление
$router->add('GET', '/system/update/check', fn() => SystemController::updateCheck(), 'system');
$router->add('POST', '/system/update/rollback', fn() => SystemController::updateRollback(), 'system');
// Копия фирмы: версия, которую разрешил поставить владелец программы — что нового и «Обновить»
$router->add('GET', '/system/update/offered', fn() => SystemController::offered(), 'system');
$router->add('POST', '/system/update/offered', SystemController::updateOffered(...), 'system');
// Открытая страница администратора фирмы раз в минуту спрашивает, не разрешил ли владелец программы обновление
$router->add('GET', '/system/update/offer', fn() => SystemController::offerState(), 'system');
$router->add('POST', '/system/update/refresh', fn() => SystemController::offerRefresh(), 'system');
// Панель копий просит копию фирмы выйти на связь сейчас (без входа; проверка — подпись ключом копии)
$router->add('POST', '/link/poke', fn() => \App\Control::poked());
$router->add('GET', '/system/download', SystemController::download(...), 'system');
// Выгрузка всех данных (для переноса и новой установки) и загрузка из файла / из копии
$router->add('GET', '/system/export', fn() => SystemController::export(), 'system');
$router->add('POST', '/system/restore', SystemController::restore(...), 'system');
// Выгрузка справочника для новой фирмы (своя копия программы): без заказов, клиентов, пользователей
$router->add('GET', '/system/export-catalog', fn() => SystemController::exportCatalog(), 'system');

// Архив заказов в PDF (OrderArchive): включить, собрать сейчас, скачать ZIP; PDF одного заказа — кто видит заказ
$router->add('GET', '/archive', fn() => ArchiveController::status(), 'system');
$router->add('POST', '/archive/settings', ArchiveController::settings(...), 'system');
$router->add('POST', '/archive/run', fn() => ArchiveController::run(), 'system');
$router->add('GET', '/archive/zip', ArchiveController::zip(...), 'system');
$router->add('GET', '/archive/orders/{id}', ArchiveController::order(...), 'orders|orders.view');

// Панель копий (главная программа, CONTROL_PANEL=1; только владелец — проверка внутри). /control/ping — копии сообщают о себе (подпись ключом)
if (\App\Control::panel()) {
require_once BASE_PATH.'/server/Owner/Controller.php';
$router->add('GET','/control/view',static function () {
    \App\Control::needOwner();
    header('Content-Type: text/javascript; charset=utf-8');
    header('Cache-Control: private, no-store');
    // Файлы программы модуль берёт по адресу с версией, которую прислала страница (/v/<версия>/client/…) — тем же, что и
    // вся программа: по адресу без версии браузер годами отдаёт старый файл из своей памяти
    $src = require BASE_PATH.'/server/Owner/View.php';
    $ver = (string)($_GET['v'] ?? '');
    if (preg_match('/^[\w.-]{1,40}$/D', $ver)) $src = str_replace("from '/client/js/", "from '/v/$ver/client/js/", $src);
    echo $src;
    exit;
});
$router->add('POST', '/control/ping', ControlController::ping(...));
$router->add('GET', '/control', fn() => ControlController::index());
$router->add('POST', '/control/copies', ControlController::store(...));
$router->add('GET', '/control/copies/{id}', ControlController::show(...));
$router->add('PUT', '/control/copies/{id}', ControlController::update(...));
$router->add('POST', '/control/copies/{id}/payments', ControlController::addPayment(...));
$router->add('DELETE', '/control/payments/{id}', ControlController::destroyPayment(...));
$router->add('POST', '/control/copies/{id}/command', ControlController::command(...));
$router->add('POST', '/control/copies/{id}/remind', ControlController::remind(...));
$router->add('POST', '/control/copies/{id}/delete', ControlController::remove(...));
$router->add('POST', '/control/tasks/{id}/cancel', ControlController::cancelTask(...));
// Обновления фирм: разрешить выбранным фирмам поставить версию и отозвать разрешение
$router->add('POST', '/control/offers', ControlController::offer(...));
$router->add('POST', '/control/offers/withdraw', ControlController::withdraw(...));
}

// Мастер установки: база данных → с нуля или из выгрузки → администратор (/auth/setup) → вход. Без входа: работает, пока программа не установлена
$router->add('GET', '/install/status', fn() => Installer::state());
$router->add('POST', '/install/db', fn(Request $r) => Installer::saveDb($r->json()));
$router->add('POST', '/install/fresh', fn() => Installer::fresh());
$router->add('POST', '/install/restore', fn() => Installer::restore());

try {
    $request = Request::capture();
    \App\Calc\Workload::observe($request);
    // Идёт самообновление с GitHub (Updater раскладывает файлы, метка не старше 2 минут) — не выполнять смесь старого и нового кода.
    // /health и страница/кнопка обновления работают.
    $updating = (int)@filemtime(BASE_PATH . '/storage/.updating') > time() - 120;
    if (!in_array($request->path, ['/health', '/system', '/system/update', '/system/update/offered'], true) && $updating) {
        throw new HttpException('Идёт обновление программы, повторите через минуту', 503);
    }
    if (str_starts_with($request->path, '/install/')) {
        if ($request->method !== 'GET' && ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'pw') throw new HttpException('Запрос отклонён: обновите страницу', 403);
        // В .env задан пароль программы (APP_PASSWORD; копия для другой фирмы — docs/ВТОРАЯ-ФИРМА.md): загрузить данные
        // в пустую базу (выгрузка — это команды SQL) может только знающий его — окно входа браузера. Нет пароля — как прежде
        if ($request->method !== 'GET') {
            // Для клиентских копий без пароля установки запись запрещена, даже если файл .env отсутствует.
            $host = strtolower(explode(':', (string)($_SERVER['HTTP_HOST'] ?? ''))[0]);
            if ((\App\Licence::managed() || preg_match('/^[a-z0-9-]+-win\.proplex\.kz$/D', $host)) && (string)Env::get('APP_PASSWORD', '') === '')
                throw new HttpException('Установку выполняет администратор хостинга', 403);
            Auth::legacy();
        }
        $router->dispatch($request);
    }
    if ($request->path !== '/health') {
        // Не установлена — 503 и шаг мастера; иначе автообновление базы: новые файлы database/migrations — один раз (с копией перед этим).
        // Обычный запрос: без обращений к базе, если метка storage/.migrated совпадает; после ошибки — пауза 15 минут (Migrator)
        Installer::guard();
        // Во время обновления (метка .updating) базу не трогать: опрос страницы «Обновления и копии» иначе применил бы новые файлы
        // database/migrations посреди замены файлов, до проверки запуска; ручное обновление делает это само (Updater::apply)
        if (!$updating) Migrator::ensure(true);
    }
    if (str_starts_with($request->path,'/control')) {
        header('Cache-Control: private, no-store');
        if (!\App\Control::panel() || ($request->path !== '/control/ping' &&
            (($origin !== '' && $origin !== 'https://win.proplex.kz') || !in_array($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'none',['same-origin','none'],true))))
            throw new HttpException('Не найдено',404);
    }
    Auth::check($request);
    if (\App\Control::panel() && str_starts_with($request->path,'/system') && !\App\Control::owner())
        throw new HttpException('Управление сервером доступно только владельцу',403);
    // Лицензия копии (панель копий): «только просмотр» после неоплаты, «приостановлено». Без лицензии — как прежде
    \App\Licence::gate($request);
    // После ответа: ежедневная резервная копия (при первом запросе дня) и обновление с GitHub (раз в минуту, если там новый коммит).
    // Отдать ответ раньше умеют только PHP-FPM (fastcgi_finish_request) и LiteSpeed (litespeed_finish_request).
    // Иначе (CGI/FastCGI через Apache, mod_php) эта работа задержала бы ответ пользователю — её делает планировщик хостинга:
    // «php bin/cron.php» раз в минуту (он обновляет метку storage/.cron). Пока планировщика нет (метка старше 10 минут) —
    // по-старому, в запросе: иначе копии и автообновление остановились бы незаметно. Какой PHP на сервере — sapi в /api/health.
    register_shutdown_function(function () use ($request) {
        // Сигнал панели копий: ответ нужен ей сразу — фоновая работа (копия дня, команды панели) не в этом запросе
        if ($request->path === '/link/poke') return;
        if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
        elseif (function_exists('litespeed_finish_request')) litespeed_finish_request();
        elseif ((int)@filemtime(BASE_PATH . '/storage/.cron') > time() - 600) return;
        // Планировщика нет: работу берёт на себя отдельный фоновый запрос открытой программы (/api/tick, раз в минуту) —
        // его ответа никто не ждёт. Пока он приходит (метка storage/.tick свежее 3 минут), рабочие запросы не задерживаются.
        elseif ($request->path === '/tick') @touch(BASE_PATH . '/storage/.tick');
        elseif ((int)@filemtime(BASE_PATH . '/storage/.tick') > time() - 180) return;
        Backup::daily();
        try { \App\Updater::maybe(); } catch (\Throwable $e) { error_log('Updater: ' . $e->getMessage()); }
        // Связь с панелью копий (раз в 5 минут), напоминания об оплате (панель, раз в час), архив заказов в PDF (раз в 10 минут)
        foreach ([[\App\Control::class, 'tick'], [\App\Control::class, 'remindAll'], [\App\OrderArchive::class, 'tick']] as $job) {
            try { $job(); } catch (\Throwable $e) { error_log($job[0] . ': ' . $e->getMessage()); }
        }
    });
    $router->dispatch($request);
} catch (HttpException $e) {
    Response::json(['error' => $e->getMessage(), 'errors' => $e->errors ?: null], $e->status);
} catch (\Throwable $e) {
    error_log((string)$e);
    Response::json(['error' => Env::get('APP_DEBUG') ? $e->getMessage() : 'Внутренняя ошибка сервера'], 500);
}

