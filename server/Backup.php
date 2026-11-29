<?php
declare(strict_types=1);

namespace App;

/**
 * Резервные копии базы средствами PHP (на хостинге нет mysqldump): структура и данные таблиц программы
 * (с префиксом DB_PREFIX) в storage/backup/*.sql.gz. Ежедневная копия — при первом запросе дня, хранятся последние KEEP.
 */
final class Backup
{
    private const KEEP = 14;

    public static function dir(): string
    {
        $d = BASE_PATH . '/storage/backup';
        if (!is_dir($d)) @mkdir($d, 0775, true);
        return $d;
    }

    /** Создать копию; → имя файла. */
    public static function create(string $label = 'manual'): string
    {
        @set_time_limit(300);
        $pdo = Database::pdo();
        $prefix = (string)Env::get('DB_PREFIX', '');
        $name = preg_replace('/[^\w.-]+/', '_', $label) . '_' . date('Ymd_His') . '.sql' . (function_exists('gzopen') ? '.gz' : '');
        $path = self::dir() . '/' . $name;
        $gz = str_ends_with($name, '.gz');
        $fh = $gz ? gzopen($path, 'wb6') : fopen($path, 'wb');
        if (!$fh) throw new HttpException('Не удалось создать файл резервной копии в storage/backup', 500);
        $w = fn(string $s) => $gz ? gzwrite($fh, $s) : fwrite($fh, $s);
        $w("-- Proplex Windows: резервная копия базы " . date('Y-m-d H:i:s') . "\nSET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS = 0;\n\n");
        $tables = $pdo->query('SHOW TABLES')->fetchAll(\PDO::FETCH_COLUMN);
        foreach ($tables as $t) {
            if ($prefix !== '' && !str_starts_with($t, $prefix)) continue;
            $create = $pdo->query("SHOW CREATE TABLE `$t`")->fetch(\PDO::FETCH_NUM)[1];
            $w("DROP TABLE IF EXISTS `$t`;\n$create;\n");
            $rows = $pdo->query("SELECT * FROM `$t`", \PDO::FETCH_NUM);
            $batch = [];
            foreach ($rows as $r) {
                $batch[] = '(' . implode(',', array_map(fn($v) => $v === null ? 'NULL' : $pdo->quote((string)$v), $r)) . ')';
                if (count($batch) >= 200) { $w("INSERT INTO `$t` VALUES\n" . implode(",\n", $batch) . ";\n"); $batch = []; }
            }
            if ($batch) $w("INSERT INTO `$t` VALUES\n" . implode(",\n", $batch) . ";\n");
            $w("\n");
        }
        $w("SET FOREIGN_KEY_CHECKS = 1;\n");
        $gz ? gzclose($fh) : fclose($fh);
        self::prune();
        return $name;
    }

    /** Ежедневная копия: если сегодня ещё не было ни одной. */
    public static function daily(): void
    {
        $today = date('Ymd');
        foreach (self::list() as $b) if (str_contains($b['name'], '_' . $today . '_')) return;
        $lock = self::dir() . '/.daily.lock';
        $fh = @fopen($lock, 'c');
        if (!$fh || !flock($fh, LOCK_EX | LOCK_NB)) return;
        try {
            self::create('daily');
        } catch (\Throwable $e) {
            error_log('Backup::daily: ' . $e->getMessage());
        } finally {
            flock($fh, LOCK_UN);
            fclose($fh);
        }
    }

    public static function list(): array
    {
        $out = [];
        foreach (glob(self::dir() . '/*.sql*') ?: [] as $f) {
            $out[] = ['name' => basename($f), 'size' => filesize($f), 'time' => date('Y-m-d H:i:s', filemtime($f))];
        }
        usort($out, fn($a, $b) => strcmp($b['time'], $a['time']));
        return $out;
    }

    /** Путь к файлу копии по имени (только из папки копий). */
    public static function path(string $name): string
    {
        $name = basename($name);
        $p = self::dir() . '/' . $name;
        if (!preg_match('/^[\w.-]+\.sql(\.gz)?$/', $name) || !is_file($p)) throw new HttpException('Копия не найдена', 404);
        return $p;
    }

    /** Оставить последние KEEP ежедневных копий (копии перед обновлениями и ручные — не трогать). */
    private static function prune(): void
    {
        $daily = array_values(array_filter(self::list(), fn($b) => str_starts_with($b['name'], 'daily_')));
        foreach (array_slice($daily, self::KEEP) as $b) @unlink(self::dir() . '/' . $b['name']);
    }
}
