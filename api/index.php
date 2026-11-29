<?php
declare(strict_types=1);

use App\Auth;
use App\Controllers\AdminController;
use App\Controllers\CalcController;
use App\Controllers\CrmController;
use App\Controllers\CuttingController;
use App\Controllers\DocumentController;
use App\Controllers\HardwareController;
use App\Controllers\HealthController;
use App\Controllers\ObjectController;
use App\Controllers\PriceController;
use App\Controllers\ProductionController;
use App\Controllers\PurchaseController;
use App\Env;
use App\HttpException;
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

// Конструктор и расчёт
$router->add('GET', '/catalog', fn() => CalcController::catalog());
$router->add('POST', '/calc', CalcController::calculate(...));
$router->add('GET', '/systems/{id}/check', CalcController::systemCheck(...));

// Позиции (изделия): в заказе или отдельные расчёты
$router->add('GET', '/calculations', CalcController::index(...));
$router->add('POST', '/calculations', CalcController::store(...));
$router->add('GET', '/calculations/{id}', CalcController::show(...));
$router->add('PUT', '/calculations/{id}', CalcController::update(...));
$router->add('DELETE', '/calculations/{id}', CalcController::destroy(...));
$router->add('POST', '/calculations/{id}/duplicate', CalcController::duplicate(...));

// Клиенты
$router->add('GET', '/clients', CrmController::clients(...));
$router->add('POST', '/clients', CrmController::storeClient(...));
$router->add('GET', '/clients/{id}', CrmController::client(...));
$router->add('PUT', '/clients/{id}', CrmController::updateClient(...));
$router->add('DELETE', '/clients/{id}', CrmController::destroyClient(...));

// Заказы, оплаты, КП
$router->add('GET', '/orders', CrmController::orders(...));
$router->add('POST', '/orders', CrmController::storeOrder(...));
$router->add('GET', '/orders/{id}', CrmController::order(...));
$router->add('PUT', '/orders/{id}', CrmController::updateOrder(...));
$router->add('DELETE', '/orders/{id}', CrmController::destroyOrder(...));
$router->add('POST', '/orders/{id}/payments', CrmController::storePayment(...));
$router->add('DELETE', '/payments/{id}', CrmController::destroyPayment(...));
// Доп. расходы заказа и ход объекта
$router->add('POST', '/orders/{id}/costs', ObjectController::storeCost(...));
$router->add('PUT', '/order-costs/{id}', ObjectController::updateCost(...));
$router->add('DELETE', '/order-costs/{id}', ObjectController::destroyCost(...));
$router->add('POST', '/orders/{id}/events', ObjectController::storeEvent(...));
$router->add('DELETE', '/order-events/{id}', ObjectController::destroyEvent(...));
$router->add('GET', '/orders/{id}/kp', CrmController::kp(...));

// Состав фурнитуры: шаблон Excel для поставщика и загрузка
$router->add('GET', '/hardware/{id}/template', HardwareController::template(...));
$router->add('POST', '/hardware/{id}/import', HardwareController::import(...));
$router->add('POST', '/hardware/{id}/preview', HardwareController::preview(...));

// Прайс номенклатуры: выгрузить / загрузить Excel; назначить поставщика отмеченным
$router->add('GET', '/prices/export', PriceController::export(...));
$router->add('POST', '/prices/import', PriceController::import(...));
$router->add('POST', '/articles/supplier', PriceController::assignSupplier(...));

// Документы заказа: договор, счёт на оплату
$router->add('GET', '/orders/{id}/documents', DocumentController::index(...));
$router->add('POST', '/orders/{id}/documents', DocumentController::store(...));
$router->add('GET', '/documents/{id}', DocumentController::show(...));
$router->add('DELETE', '/documents/{id}', DocumentController::destroy(...));

// Заказы поставщикам: ?orders=1,2[&format=csv&part=materials|glass&supplier=ID]
$router->add('GET', '/purchase', PurchaseController::show(...));
$router->add('GET', '/purchase/candidates', fn() => PurchaseController::candidates());

// Раскрой и оптимизация по заказам: ?orders=1,2[&kerf=&trim=&remnant_min=&whip=&format=csv]
$router->add('GET', '/cutting', CuttingController::show(...));

// Задания в цех: этапы, доска выполнения, документы для участков
$router->add('GET', '/jobs', fn() => ProductionController::index());
$router->add('POST', '/jobs', ProductionController::store(...));
$router->add('GET', '/jobs/{id}', ProductionController::show(...));
$router->add('PUT', '/jobs/{id}', ProductionController::update(...));
$router->add('DELETE', '/jobs/{id}', ProductionController::destroy(...));
$router->add('POST', '/jobs/{id}/progress', ProductionController::progress(...));
$router->add('GET', '/jobs/{id}/sheets', ProductionController::sheets(...));

// Справочники и настройки: systems, articles, glass, hardware, colors, sash_limits, kit_rules, settings
$router->add('GET', '/admin/{table}', AdminController::index(...));
$router->add('POST', '/admin/{table}', AdminController::store(...));
$router->add('PUT', '/admin/{table}/{id}', AdminController::update(...));
$router->add('DELETE', '/admin/{table}/{id}', AdminController::destroy(...));

try {
    $request = Request::capture();
    if ($request->path !== '/health') {
        Auth::check();
    }
    $router->dispatch($request);
} catch (HttpException $e) {
    Response::json(['error' => $e->getMessage(), 'errors' => $e->errors ?: null], $e->status);
} catch (\Throwable $e) {
    error_log((string)$e);
    Response::json(['error' => Env::get('APP_DEBUG') ? $e->getMessage() : 'Внутренняя ошибка сервера'], 500);
}
