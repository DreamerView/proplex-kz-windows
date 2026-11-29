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
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION);
        exit;
    }
}

/** Простая защита паролем (HTTP Basic) — включается, если в .env задан APP_PASSWORD. */
final class Auth
{
    public static function check(): void
    {
        $password = (string)Env::get('APP_PASSWORD', '');
        if ($password === '') {
            return;
        }
        $user = $_SERVER['PHP_AUTH_USER'] ?? null;
        $pass = $_SERVER['PHP_AUTH_PW'] ?? null;
        // На CGI/FastCGI-хостингах заголовок приходит через RewriteRule в .htaccess.
        $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
        if ($user === null && str_starts_with($header, 'Basic ')) {
            [$user, $pass] = array_pad(explode(':', (string)base64_decode(substr($header, 6)), 2), 2, '');
        }
        if (!hash_equals((string)Env::get('APP_USER', 'admin'), (string)$user) || !hash_equals($password, (string)$pass)) {
            header('WWW-Authenticate: Basic realm="Proplex Windows", charset="UTF-8"');
            throw new HttpException('Требуется авторизация', 401);
        }
    }
}

final class Router
{
    private array $routes = [];

    /** {id} — число, остальные {param} — латиница/подчёркивание. */
    public function add(string $method, string $pattern, callable $handler): void
    {
        $regex = preg_replace_callback('#\{(\w+)\}#', fn($m) => "(?P<{$m[1]}>" . ($m[1] === 'id' ? '\d+' : '[a-z_]+') . ')', $pattern);
        $this->routes[] = [$method, "#^$regex$#", $handler];
    }

    public function dispatch(Request $request): never
    {
        $pathMatched = false;
        foreach ($this->routes as [$method, $regex, $handler]) {
            if (!preg_match($regex, $request->path, $m)) {
                continue;
            }
            $pathMatched = true;
            if ($method === $request->method) {
                $params = array_filter($m, 'is_string', ARRAY_FILTER_USE_KEY);
                Response::json($handler($request, $params));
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
