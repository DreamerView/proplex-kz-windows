<?php
declare(strict_types=1);

namespace App\Calc;

use App\Env;
use App\HttpException;
use App\Request;

/** Кэш только для выдачи справочника. Расчёт и сохранение читают БД напрямую. */
final class Workload
{
    private static function prefix(): string
    {
        $key = [BASE_PATH, Env::get('DB_HOST'), Env::get('DB_PORT'), Env::get('DB_DATABASE'),
            Env::get('DB_PREFIX'), filemtime(__FILE__), @filemtime(BASE_PATH . '/README.md')];
        return BASE_PATH . '/storage/win-' . hash('sha256', serialize($key));
    }

    public static function invalidate(): void
    {
        $base = self::prefix();
        // Смена поколения не позволяет старому запросу вернуть устаревшие цены в кэш.
        @file_put_contents($base . '.generation', bin2hex(random_bytes(12)), LOCK_EX);
        @unlink($base . '.catalog');
    }

    public static function catalog(callable $build): array
    {
        $ttl = max(0, min(60, (int)Env::get('CATALOG_TTL', 15)));
        if (!$ttl || \App\Licence::managed()) return $build();
        $base = self::prefix();
        $path = $base . '.catalog';
        $gen = (string)@file_get_contents($base . '.generation');
        $read = static function () use ($gen, $path, $ttl): ?array {
            // Сохраняем различие между пустым объектом и массивом в параметрах фурнитуры.
            $item = @unserialize((string)@file_get_contents($path), ['allowed_classes'=>[\stdClass::class]]);
            return is_array($item) && ($item['generation'] ?? null) === $gen
                && ($item['time'] ?? 0) > time() - $ttl && is_array($item['data'] ?? null)
                ? $item['data'] : null;
        };
        if (($hit = $read()) !== null) return $hit;
        $lock = @fopen($base . '.lock', 'c');
        if (!$lock) return $build();
        try {
            if (!flock($lock, LOCK_EX)) return $build();
            if (($hit = $read()) !== null) return $hit;
            $data = $build();
            $bytes = serialize(['generation'=>$gen, 'time'=>time(), 'data'=>$data]);
            if ($gen === (string)@file_get_contents($base . '.generation')) {
                $tmp = $path . '.part';
                if (@file_put_contents($tmp, $bytes) !== strlen($bytes) || !@rename($tmp, $path)) @unlink($tmp);
            }
            return $data;
        } finally {
            fclose($lock);
        }
    }

    /** Слот освобождается при завершении обработчика, в том числе при выгрузке CSV. */
    public static function slot()
    {
        $max = max(0, min(32, (int)Env::get('CUT_SLOTS', 2)));
        $base = self::prefix();
        for ($i = 0; $i < $max; $i++) {
            $f = @fopen("$base.cut$i", 'c');
            if (!$f) return null;
            if (flock($f, LOCK_EX | LOCK_NB)) return $f;
            fclose($f);
        }
        if (!$max) return null;
        header('Retry-After: 2');
        throw new HttpException('Раскрой занят. Повторите запрос через несколько секунд.', 429, ['cut_busy'=>true]);
    }

    public static function observe(Request $r): void
    {
        $start = $_SERVER['REQUEST_TIME_FLOAT'] ?? microtime(true);
        // Только тип операции, статус и время. Не пишем URL, данные фирмы и тело запроса.
        $group = explode('/', trim($r->path, '/'))[0];
        if (!in_array($group, ['catalog','calc','cutting','orders','admin','prices','system','jobs','clients','purchase','dealer','hardware'], true)) $group = 'other';
        register_shutdown_function(static function () use ($start, $group) {
            $ms = (int)round((microtime(true) - $start) * 1000);
            $code = (int)http_response_code();
            $threshold = (int)Env::get('SLOW_API_MS', 1500);
            if ($code >= 500 || $code === 429 || ($threshold > 0 && $ms >= $threshold)) {
                error_log("PW_API group=$group status=$code ms=$ms");
            }
        });
    }
}
