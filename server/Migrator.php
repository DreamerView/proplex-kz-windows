<?php
declare(strict_types=1);

namespace App;

/**
 * Автообновление базы: файлы database/migrations/*.sql применяются по порядку имён, каждый — один раз,
 * с журналом (таблица schema_migrations) и резервной копией перед обновлением.
 *
 * Новая база: schema.sql → seed.sql → все миграции.
 * Рабочая база без журнала (обновлялась вручную): по структуре таблиц определяется последний применённый файл
 * (последний CREATE TABLE / ALTER … ADD COLUMN в файле есть в базе) — он и все до него отмечаются применёнными.
 */
final class Migrator
{
    /** Имя блокировки MySQL — своё у каждой базы: блокировки общие на весь сервер MySQL, а копии программы разных фирм друг друга не ждут */
    private const LOCK = "LEFT(CONCAT('pw_migrate:', DATABASE()), 64)";
    /** Метка «база обновлена до файла …» (имя последнего файла + какая база): обычный запрос сверяет её с папкой без запросов к базе */
    private const DONE = '/storage/.migrated';
    /** Метку всё же сверять с базой раз в DONE_TTL секунд — базу могли загрузить в обход программы (phpMyAdmin) */
    private const DONE_TTL = 600;
    /** Метка неудачного обновления (файл, время, ошибка): обычные запросы не повторяют его FAIL_PAUSE секунд */
    private const FAILED = '/storage/.migrate_failed';
    private const FAIL_PAUSE = 900;
    /** Копию перед обновлением не делать заново, если такая же есть за последние сутки (повтор после ошибки) */
    private const BACKUP_REUSE = 86400;
    private static bool $journalOk = false;

    /** Забыть проверку журнала (после загрузки базы из файла журнал другой). */
    public static function reset(): void
    {
        self::$journalOk = false;
        @unlink(BASE_PATH . self::DONE);
    }

    /**
     * Применить ожидающие обновления (если есть). → ['applied' => [...], 'backup' => ?string].
     * $auto — вызов из обычного запроса: по метке .migrated без запросов к базе; после неудачи — пауза FAIL_PAUSE
     * (сайт работает, обновление повторит кнопка «Обновить базу» или запрос через 15 минут). Без $auto — всегда проверить и применить.
     */
    public static function ensure(bool $auto = false): array
    {
        $none = ['applied' => [], 'backup' => null];
        if ($auto && (self::isDone() || self::failedRecently())) return $none;
        $pending = self::pending();
        if (!$pending) { self::markDone(); return $none; }
        $pdo = Database::pdo();
        // Одновременно обновляет только один запрос; остальные ждут его (до 60 с)
        if ((int)$pdo->query('SELECT GET_LOCK(' . self::LOCK . ', 60)')->fetchColumn() !== 1) {
            throw new HttpException('База обновляется — повторите через минуту', 503);
        }
        try {
            $pending = self::pending(); // пока ждали, мог обновить другой запрос
            if (!$pending) { self::markDone(); return $none; }
            @unlink(BASE_PATH . self::DONE);
            @set_time_limit(600); // сотни команд подряд не должны оборваться по времени на полпути
            $again = (string)(self::failed()['file'] ?? ''); // файл, на котором обновление базы оборвалось в прошлый раз
            $file = $pending[0];
            try {
                $fresh = !self::tableExists('settings');
                // Одна копия на обновление: при повторе после ошибки на этом же файле — та, что сделана перед первой попыткой.
                // Без метки неудачи — всегда новая (та же метка у другой базы или после загрузки копии — не та база)
                $label = 'before_' . preg_replace('/\.sql$/', '', $pending[0]);
                $reuse = (self::failed()['file'] ?? '') === $pending[0] ? Backup::recent($label, self::BACKUP_REUSE) : null;
                $backup = $fresh ? null : ($reuse ?? Backup::create($label));
                $applied = [];
                if ($fresh) {
                    foreach (['schema.sql', 'seed.sql'] as $file) self::run(BASE_PATH . '/database/' . $file, $file);
                }
                foreach ($pending as $file) {
                    self::run(BASE_PATH . '/database/migrations/' . $file, $file, $file === $again);
                    $pdo->prepare('INSERT INTO ' . Database::table('schema_migrations') . ' (name, applied_at) VALUES (?, NOW())')->execute([$file]);
                    $applied[] = $file;
                }
            } catch (\Throwable $e) {
                error_log('Migrator: ' . $file . ': ' . $e->getMessage());
                @file_put_contents(BASE_PATH . self::FAILED, json_encode(['file' => $file, 'time' => date('Y-m-d H:i:s'), 'error' => $e->getMessage(),
                    'sig' => self::filesSig($file)], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE), LOCK_EX);
                throw $e;
            }
            self::markDone();
            return ['applied' => $applied, 'backup' => $backup];
        } finally {
            $pdo->query('SELECT RELEASE_LOCK(' . self::LOCK . ')');
        }
    }

    /** Последняя неудача обновления (для страницы «Система») или null. */
    public static function failed(): ?array
    {
        $raw = @file_get_contents(BASE_PATH . self::FAILED);
        $f = $raw === false ? null : json_decode($raw, true);
        return is_array($f) ? $f : null;
    }

    /** Недавняя неудача с теми же файлами: исправленный или новый файл обновления (пришёл с GitHub) пробуется сразу. */
    private static function failedRecently(): bool
    {
        if ((int)@filemtime(BASE_PATH . self::FAILED) <= time() - self::FAIL_PAUSE) return false;
        $f = self::failed();
        return $f === null || ($f['sig'] ?? '') === self::filesSig((string)($f['file'] ?? ''));
    }

    /** Отпечаток папки обновлений: имена файлов и содержимое файла, на котором была ошибка. */
    private static function filesSig(string $file): string
    {
        $file = basename($file);
        $path = BASE_PATH . '/database/migrations/' . $file;
        if (!is_file($path)) $path = BASE_PATH . '/database/' . $file;
        return md5(implode('|', self::files()) . '|' . (is_file($path) ? md5_file($path) : ''));
    }

    /**
     * Текст метки: последний файл обновлений, отпечаток всего списка файлов и база (другая база в .env или чужая копия метки — не совпадёт).
     * Отпечаток списка — файл с меньшим номером, пришедший позже (064 после 065), тоже сбрасывает метку.
     */
    private static function doneText(): string
    {
        $files = self::files();
        $db = implode('|', array_map(fn($k) => (string)Env::get($k, ''), ['DB_HOST', 'DB_PORT', 'DB_DATABASE', 'DB_PREFIX']));
        return (end($files) ?: '') . "\n" . md5(implode('|', $files)) . "\n" . md5($db) . "\n";
    }

    private static function isDone(): bool
    {
        $f = BASE_PATH . self::DONE;
        if ((int)@filemtime($f) <= time() - self::DONE_TTL) return false;
        return @file_get_contents($f) === self::doneText();
    }

    private static function markDone(): void
    {
        @unlink(BASE_PATH . self::FAILED);
        @file_put_contents(BASE_PATH . self::DONE, self::doneText(), LOCK_EX);
    }

    /** Файлы обновлений, которых нет в журнале (журнал создаётся и заполняется для существующей базы при первом вызове). */
    public static function pending(): array
    {
        self::journal();
        $done = Database::pdo()->query('SELECT name FROM ' . Database::table('schema_migrations'))->fetchAll(\PDO::FETCH_COLUMN);
        return array_values(array_diff(self::files(), $done));
    }

    /** Состояние для страницы «Система»: применённые, ожидающие. */
    public static function status(): array
    {
        $pending = self::pending();
        $rows = Database::pdo()->query('SELECT name, applied_at FROM ' . Database::table('schema_migrations') . ' ORDER BY name')->fetchAll();
        return ['files' => count(self::files()), 'applied' => $rows, 'pending' => $pending, 'failed' => $pending ? self::failed() : null];
    }

    private static function files(): array
    {
        $list = array_map('basename', glob(BASE_PATH . '/database/migrations/*.sql') ?: []);
        sort($list, SORT_STRING);
        return $list;
    }

    /** Журнал обновлений; для рабочей базы без журнала — отметить уже применённые по структуре. */
    private static function journal(): void
    {
        if (self::$journalOk) return;
        $pdo = Database::pdo();
        if (!self::tableExists('schema_migrations')) {
            $pdo->exec('CREATE TABLE IF NOT EXISTS ' . Database::table('schema_migrations') . ' (
                `name` VARCHAR(120) NOT NULL PRIMARY KEY,
                `applied_at` DATETIME NOT NULL,
                `note` VARCHAR(160) NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci');
            if (self::tableExists('settings')) {
                $files = self::files();
                $cut = -1;
                for ($i = count($files) - 1; $i >= 0; $i--) {
                    $probe = self::probe(BASE_PATH . '/database/migrations/' . $files[$i]);
                    if ($probe === null) continue;
                    if (self::probeHolds($probe)) { $cut = $i; break; }
                }
                $ins = $pdo->prepare('INSERT IGNORE INTO ' . Database::table('schema_migrations') . " (name, applied_at, note) VALUES (?, NOW(), 'найдено в базе')");
                for ($i = 0; $i <= $cut; $i++) $ins->execute([$files[$i]]);
            }
        }
        self::$journalOk = true;
    }

    /** Признак применённого файла: последний CREATE TABLE или ALTER TABLE … ADD [COLUMN] в нём. */
    private static function probe(string $path): ?array
    {
        $sql = self::stripComments((string)file_get_contents($path));
        $hits = [];
        if (preg_match_all('/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?`?(\w+)`?/i', $sql, $m, PREG_OFFSET_CAPTURE)) {
            foreach ($m[1] as $k => $t) $hits[$m[0][$k][1]] = ['table' => $t[0]];
        }
        if (preg_match_all('/ALTER\s+TABLE\s+`?(\w+)`?\s+ADD\s+(?:COLUMN\s+)?`?(\w+)`?/i', $sql, $m, PREG_OFFSET_CAPTURE)) {
            foreach ($m[1] as $k => $t) {
                if (in_array(strtoupper($m[2][$k][0]), ['INDEX', 'KEY', 'UNIQUE', 'PRIMARY', 'CONSTRAINT', 'FOREIGN'], true)) continue;
                $hits[$m[0][$k][1]] = ['table' => $t[0], 'column' => $m[2][$k][0]];
            }
        }
        if (!$hits) return null;
        ksort($hits);
        return end($hits);
    }

    private static function probeHolds(array $p): bool
    {
        $pdo = Database::pdo();
        $q = $pdo->prepare('SELECT COUNT(*) FROM information_schema.' . (isset($p['column']) ? 'columns' : 'tables')
            . ' WHERE table_schema = DATABASE() AND table_name = ?' . (isset($p['column']) ? ' AND column_name = ?' : ''));
        $q->execute(isset($p['column']) ? [$p['table'], $p['column']] : [$p['table']]);
        return (int)$q->fetchColumn() > 0;
    }

    private static function tableExists(string $name): bool
    {
        $q = Database::pdo()->prepare('SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?');
        $q->execute([Env::get('DB_PREFIX', '') . $name]);
        return (int)$q->fetchColumn() > 0;
    }

    /** Выполнить SQL-файл по одной команде; ошибка — с номером команды и началом её текста. */
    private static function run(string $path, string $label, bool $again = false): void
    {
        $pdo = Database::pdo();
        foreach (self::split((string)file_get_contents($path)) as $n => $stmt) {
            try {
                $q = $pdo->query($stmt);
                if ($q) $q->closeCursor();
            } catch (\PDOException $e) {
                // Повтор файла после сбоя посередине: колонка или индекс из его начала уже добавлены (или уже удалены) в прошлый раз.
                // ALTER TABLE не откатывается, без этого файл не прошёл бы уже никогда и держал все следующие обновления
                if ($again && preg_match('/^\s*ALTER\s+TABLE\b/i', $stmt) && in_array((int)($e->errorInfo[1] ?? 0), [1060, 1061, 1091], true)) {
                    error_log("Migrator: $label, команда " . ($n + 1) . ' уже применена: ' . $e->getMessage());
                    continue;
                }
                throw new HttpException("Обновление базы «{$label}», команда " . ($n + 1) . ': ' . $e->getMessage()
                    . ' — ' . mb_substr(preg_replace('/\s+/', ' ', $stmt), 0, 160), 500);
            }
        }
    }

    private static function stripComments(string $sql): string
    {
        return implode("\n", self::split($sql));
    }

    /** Разбить SQL на команды по «;» вне строк и комментариев. */
    public static function split(string $sql): array
    {
        $out = [];
        $cur = '';
        $len = strlen($sql);
        $q = null;
        for ($i = 0; $i < $len; $i++) {
            $ch = $sql[$i];
            if ($q !== null) {
                $cur .= $ch;
                if ($ch === '\\' && $q !== '`' && $i + 1 < $len) { $cur .= $sql[++$i]; continue; }
                if ($ch === $q) {
                    if ($i + 1 < $len && $sql[$i + 1] === $q) { $cur .= $sql[++$i]; continue; } // '' внутри строки
                    $q = null;
                }
                continue;
            }
            if ($ch === '-' && substr($sql, $i, 2) === '--' && ($i + 2 >= $len || ctype_space($sql[$i + 2]))) {
                $nl = strpos($sql, "\n", $i);
                $i = $nl === false ? $len : $nl;
                $cur .= "\n";
                continue;
            }
            if ($ch === '#') {
                $nl = strpos($sql, "\n", $i);
                $i = $nl === false ? $len : $nl;
                $cur .= "\n";
                continue;
            }
            if ($ch === '/' && substr($sql, $i, 2) === '/*') {
                $end = strpos($sql, '*/', $i + 2);
                $i = $end === false ? $len : $end + 1;
                $cur .= ' ';
                continue;
            }
            if ($ch === "'" || $ch === '"' || $ch === '`') { $q = $ch; $cur .= $ch; continue; }
            if ($ch === ';') {
                if (trim($cur) !== '') $out[] = trim($cur);
                $cur = '';
                continue;
            }
            $cur .= $ch;
        }
        if (trim($cur) !== '') $out[] = trim($cur);
        return $out;
    }
}
