<?php
declare(strict_types=1);

namespace App;

/** Минимальный загрузчик .env без зависимостей (Composer на хостинге не нужен). */
final class Env
{
    private static array $vars = [];
    private static bool $loaded = false;

    /** Нет файла — программа ещё не установлена: мастер установки (/install) создаст его. */
    public static function load(string $file): void
    {
        if (!is_file($file)) return;
        self::$loaded = true;
        foreach (file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
            $line = trim($line);
            if ($line === '' || $line[0] === '#' || !str_contains($line, '=')) {
                continue;
            }
            [$key, $value] = array_map('trim', explode('=', $line, 2));
            if (preg_match('/^(["\'])(.*)\1$/s', $value, $m)) {
                $value = $m[2];
            } else {
                $value = trim((string)preg_replace('/\s+#.*$/', '', $value));
            }
            self::$vars[$key] = $value;
        }
    }

    public static function loaded(): bool
    {
        return self::$loaded;
    }

    /** Значение на время запроса (после записи .env мастером установки). */
    public static function set(string $key, string $value): void
    {
        self::$vars[$key] = $value;
        self::$loaded = true;
    }

    public static function get(string $key, mixed $default = null): mixed
    {
        $value = self::$vars[$key] ?? getenv($key);
        if ($value === false || $value === null) {
            return $default;
        }
        return match (strtolower((string)$value)) {
            'true' => true,
            'false' => false,
            'null' => null,
            default => $value,
        };
    }
}
