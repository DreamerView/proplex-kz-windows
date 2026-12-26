<?php
declare(strict_types=1);

namespace App;

final class HttpException extends \RuntimeException
{
    public function __construct(string $message, public readonly int $status = 400, public readonly array $errors = [])
    {
        parent::__construct($message, $status);
    }
}

final class Request
{
    private ?array $json = null;

    public function __construct(
        public readonly string $method,
        public readonly string $path,
        public readonly array $query,
    ) {}

    public static function capture(): self
    {
        $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
        // Всё после /api — путь маршрута; работает и в корне домена, и в подпапке.
        $path = (string)preg_replace('#^.*?/api(?=/|$)#', '', $uri);
        return new self(strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET'), '/' . trim($path, '/'), $_GET);
    }

    public function json(): array
    {
        if ($this->json === null) {
            $raw = file_get_contents('php://input') ?: '';
            $data = $raw === '' ? [] : json_decode($raw, true);
            if (!is_array($data)) {
                throw new HttpException('Некорректный JSON', 400);
            }
            $this->json = $data;
        }
        return $this->json;
    }
}

final class Response
{
    public static function json(mixed $data, ?int $status = null): never
    {
        if ($status !== null) {
            http_response_code($status);
        }
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
        // Битые байты UTF-8 (импорт из Excel/1С) — заменить на «�», а не терять весь ответ
        $out = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($out === false) {
            // Не кодируется (INF/NAN в числах и т. п.) — понятная ошибка 500 вместо пустого ответа 200
            $msg = json_last_error_msg();
            error_log('Response::json: ' . $msg . ' — ' . ($_SERVER['REQUEST_METHOD'] ?? '') . ' ' . ($_SERVER['REQUEST_URI'] ?? ''));
            http_response_code(500);
            $out = json_encode(['error' => 'Ошибка ответа сервера: ' . $msg], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
        }
        echo $out;
        exit;
    }
}

final class Router
{
    private array $routes = [];
    /** Записи по этим адресам справочник конструктора не меняют — его кэш не сбрасывается (см. KEEP_CATALOG в client/js/api.js). */
    private const KEEP_CATALOG = '#^/(calc|calculations|orders|order-costs|order-events|payments|clients|documents|jobs|me|hr|training|shop|stock|remnants|purchase-orders|files|hw-kits/\d+/(?:try|coverage)|hardware/\d+/preview|prices/parse|prices/unified/(?:export|preview)|system/backup|dealers?|order-kit|kit-picking|kit-articles)(/|$)#';

    /** {id} — число, остальные {param} — латиница/подчёркивание. */
    /** caps — право на маршрут: «orders|orders.view» — любое из; пусто — любой вошедший. */
    public function add(string $method, string $pattern, callable $handler, string $caps = ''): void
    {
        $regex = preg_replace_callback('#\{(\w+)\}#', fn($m) => "(?P<{$m[1]}>" . ($m[1] === 'id' ? '\d+' : ($m[1] === 'token' ? '[a-f0-9]{32}' : '[a-z_]+')) . ')', $pattern);
        $this->routes[] = [$method, "#^$regex$#", $handler, $caps];
    }

    public function dispatch(Request $request): never
    {
        $pathMatched = false;
        foreach ($this->routes as [$method, $regex, $handler, $caps]) {
            if (!preg_match($regex, $request->path, $m)) {
                continue;
            }
            $pathMatched = true;
            if ($method === $request->method) {
                if ($caps !== '') Auth::need(...explode('|', $caps));
                $params = array_filter($m, 'is_string', ARRAY_FILTER_USE_KEY);
                $slot = $method === 'GET' && in_array($request->path, ['/cutting', '/cutting/glass', '/cutting/spacers'], true)
                    ? \App\Calc\Workload::slot() : null;
                try {
                    $result = $handler($request, $params);
                } finally {
                    if (is_resource($slot)) fclose($slot);
                    // Записи, которые справочник конструктора не меняют (заказы, оплаты, клиенты, цех, кадры…), его кэш не
                    // сбрасывают — тот же список, что KEEP_CATALOG в client/js/api.js. Иначе под нагрузкой кэш не живёт и секунды.
                    if ($method !== 'GET' && !preg_match(self::KEEP_CATALOG, $request->path)) \App\Calc\Workload::invalidate();
                }
                Response::json($result);
            }
        }
        throw $pathMatched
            ? new HttpException('Метод не поддерживается', 405)
            : new HttpException('Маршрут не найден', 404);
    }
}

/** CSV для Excel: ячейки, начинающиеся с = + - @, Excel выполняет как формулу — экранируем апострофом. */
final class Csv
{
    public static function safe(array $row): array
    {
        return array_map(fn($v) => is_string($v) && $v !== '' && preg_match('/^[=+\-@\t\r]/', $v) && !is_numeric(str_replace(',', '.', $v)) ? "'" . $v : $v, $row);
    }
}
