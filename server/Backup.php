<?php
declare(strict_types=1);

namespace App;

/**
 * Резервные копии базы средствами PHP (на хостинге нет mysqldump): структура и данные таблиц программы
 * (с префиксом DB_PREFIX) в storage/backup/*.sql.gz. Ежедневная копия — при первом запросе дня, хранятся последние KEEP.
 *
 * Выгрузка = та же копия (export_*.sql.gz). Таблицы берутся из базы, а не из списка, — новые таблицы будущих версий
 * попадают в выгрузку сами. В копии есть журнал обновлений базы, поэтому старую выгрузку можно загрузить в новую
 * версию программы: после загрузки недостающие обновления применяются (Migrator). Первая строка — паспорт файла (FORMAT).
 */
final class Backup
{
    private const KEEP = 14;
    private const KEEP_EXPORT = 5;
    public const FORMAT = 'proplex-windows-db';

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
        $tables = $pdo->query('SHOW TABLES')->fetchAll(\PDO::FETCH_COLUMN);
        $last = null;
        if (in_array($prefix . 'schema_migrations', $tables, true)) {
            $last = $pdo->query('SELECT MAX(name) FROM ' . Database::table('schema_migrations'))->fetchColumn() ?: null;
        }
        $passport = ['format' => self::FORMAT, 'version' => 1, 'prefix' => $prefix, 'last_migration' => $last, 'created' => date('Y-m-d H:i:s'),
            'app' => (string)Env::get('APP_NAME', 'Proplex Windows')];
        $w('-- ' . self::FORMAT . ' ' . json_encode($passport, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n");
        $w("-- Proplex Windows: резервная копия базы " . date('Y-m-d H:i:s') . "\nSET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS = 0;\n\n");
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

    /** Свежая выгрузка всех данных программы (хранятся последние KEEP_EXPORT); → имя файла. */
    public static function export(): string
    {
        $name = self::create('export');
        $ex = array_values(array_filter(self::list(), fn($b) => str_starts_with($b['name'], 'export_')));
        foreach (array_slice($ex, self::KEEP_EXPORT) as $b) @unlink(self::dir() . '/' . $b['name']);
        return $name;
    }

    /** Прочитать файл копии (.sql или .sql.gz) и проверить, что это база программы; → [sql, паспорт]. */
    public static function read(string $path): array
    {
        $raw = (string)file_get_contents($path);
        if (str_starts_with($raw, "\x1f\x8b")) {
            $raw = @gzdecode($raw);
            if ($raw === false) throw new HttpException('Файл повреждён: не удалось распаковать .gz', 422);
        }
        $raw = (string)preg_replace('/^\xEF\xBB\xBF/', '', $raw);
        $pass = null;
        if (preg_match('/^-- ' . self::FORMAT . ' (\{.*\})\s*$/m', substr($raw, 0, 2000), $m)) $pass = json_decode($m[1], true);
        // Копии прежних версий без паспорта: префикс — по таблице настроек
        if (!preg_match('/CREATE TABLE `(\w*?)settings`/', $raw, $m)) {
            throw new HttpException('Это не выгрузка Proplex Windows: в файле нет таблиц программы (нужен файл .sql или .sql.gz из «Обновлений и копий»)', 422);
        }
        $pass = (is_array($pass) ? $pass : []) + ['prefix' => $m[1], 'last_migration' => null, 'created' => null];
        $files = array_map('basename', glob(BASE_PATH . '/database/migrations/*.sql') ?: []);
        sort($files, SORT_STRING);
        $mine = end($files) ?: '';
        if ($pass['last_migration'] && strcmp((string)$pass['last_migration'], $mine) > 0) {
            throw new HttpException('Файл из более новой версии программы (обновление базы ' . $pass['last_migration'] . '). Сначала обновите программу, затем загрузите файл', 422);
        }
        return [$raw, $pass];
    }

    /**
     * Загрузить базу из файла: заменить все таблицы программы данными из файла, затем применить недостающие обновления.
     * Если в базе уже есть данные — перед этим резервная копия. → отчёт.
     */
    public static function restore(string $path): array
    {
        @set_time_limit(600);
        [$sql, $pass] = self::read($path);
        $pdo = Database::pdo();
        $prefix = (string)Env::get('DB_PREFIX', '');
        $from = (string)$pass['prefix'];
        $before = Database::hasTable('settings') ? self::create('before_restore') : null;
        $stmts = Migrator::split($sql);
        unset($sql);
        // Таблицы с другим префиксом (файл с другой установки) — переименовать в свои
        $fix = $from === $prefix ? null : fn(string $s) => preg_replace('/(^(?:DROP TABLE IF EXISTS|CREATE TABLE|INSERT INTO)\s+`|REFERENCES\s+`)' . preg_quote($from, '/') . '/i', '${1}' . $prefix, $s);
        $pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
        $tables = 0;
        try {
            foreach ($pdo->query('SHOW TABLES')->fetchAll(\PDO::FETCH_COLUMN) as $t) {
                if ($prefix === '' || str_starts_with($t, $prefix)) $pdo->exec("DROP TABLE IF EXISTS `$t`");
            }
            foreach ($stmts as $n => $s) {
                if ($fix) $s = $fix($s);
                if (preg_match('/^CREATE TABLE/i', $s)) $tables++;
                try {
                    $q = $pdo->query($s);
                    if ($q) $q->closeCursor();
                } catch (\PDOException $e) {
                    throw new HttpException('Загрузка остановлена на команде ' . ($n + 1) . ': ' . $e->getMessage()
                        . ($before ? ". Прежние данные — в копии $before" : ''), 422);
                }
            }
        } finally {
            $pdo->exec('SET FOREIGN_KEY_CHECKS = 1');
        }
        Migrator::reset();
        $mig = Migrator::ensure();
        return ['tables' => $tables, 'created' => $pass['created'], 'from_migration' => $pass['last_migration'], 'applied' => $mig['applied'], 'backup' => $before];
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
