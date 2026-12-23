<?php
declare(strict_types=1);

namespace App\Calc;

use App\Env;
use App\HttpException;
use App\Request;

/** ÐšÑÑˆ Ñ‚Ð¾Ð»ÑŒÐºÐ¾ Ð´Ð»Ñ Ð²Ñ‹Ð´Ð°Ñ‡Ð¸ ÑÐ¿Ñ€Ð°Ð²Ð¾Ñ‡Ð½Ð¸ÐºÐ°. Ð Ð°ÑÑ‡Ñ‘Ñ‚ Ð¸ ÑÐ¾Ñ…Ñ€Ð°Ð½ÐµÐ½Ð¸Ðµ Ñ‡Ð¸Ñ‚Ð°ÑŽÑ‚ Ð‘Ð” Ð½Ð°Ð¿Ñ€ÑÐ¼ÑƒÑŽ. */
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
        // Ð¡Ð¼ÐµÐ½Ð° Ð¿Ð¾ÐºÐ¾Ð»ÐµÐ½Ð¸Ñ Ð½Ðµ Ð¿Ð¾Ð·Ð²Ð¾Ð»ÑÐµÑ‚ ÑÑ‚Ð°Ñ€Ð¾Ð¼Ñƒ Ð·Ð°Ð¿Ñ€Ð¾ÑÑƒ Ð²ÐµÑ€Ð½ÑƒÑ‚ÑŒ ÑƒÑÑ‚Ð°Ñ€ÐµÐ²ÑˆÐ¸Ðµ Ñ†ÐµÐ½Ñ‹ Ð² ÐºÑÑˆ.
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
            // Ñîõðàíÿåì ðàçëè÷èå ìåæäó ïóñòûì îáúåêòîì è ìàññèâîì â ïàðàìåòðàõ ôóðíèòóðû.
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

    /** Ð¡Ð»Ð¾Ñ‚ Ð¾ÑÐ²Ð¾Ð±Ð¾Ð¶Ð´Ð°ÐµÑ‚ÑÑ Ð¿Ñ€Ð¸ Ð·Ð°Ð²ÐµÑ€ÑˆÐµÐ½Ð¸Ð¸ Ð¾Ð±Ñ€Ð°Ð±Ð¾Ñ‚Ñ‡Ð¸ÐºÐ°, Ð² Ñ‚Ð¾Ð¼ Ñ‡Ð¸ÑÐ»Ðµ Ð¿Ñ€Ð¸ Ð²Ñ‹Ð³Ñ€ÑƒÐ·ÐºÐµ CSV. */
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
        throw new HttpException('Ð Ð°ÑÐºÑ€Ð¾Ð¹ Ð·Ð°Ð½ÑÑ‚. ÐŸÐ¾Ð²Ñ‚Ð¾Ñ€Ð¸Ñ‚Ðµ Ð·Ð°Ð¿Ñ€Ð¾Ñ Ñ‡ÐµÑ€ÐµÐ· Ð½ÐµÑÐºÐ¾Ð»ÑŒÐºÐ¾ ÑÐµÐºÑƒÐ½Ð´.', 429, ['cut_busy'=>true]);
    }

    public static function observe(Request $r): void
    {
        $start = $_SERVER['REQUEST_TIME_FLOAT'] ?? microtime(true);
        // Ð¢Ð¾Ð»ÑŒÐºÐ¾ Ñ‚Ð¸Ð¿ Ð¾Ð¿ÐµÑ€Ð°Ñ†Ð¸Ð¸, ÑÑ‚Ð°Ñ‚ÑƒÑ Ð¸ Ð²Ñ€ÐµÐ¼Ñ. ÐÐµ Ð¿Ð¸ÑˆÐµÐ¼ URL, Ð´Ð°Ð½Ð½Ñ‹Ðµ Ñ„Ð¸Ñ€Ð¼Ñ‹ Ð¸ Ñ‚ÐµÐ»Ð¾ Ð·Ð°Ð¿Ñ€Ð¾ÑÐ°.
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
