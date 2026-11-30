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
    private const LOCK = 'pw_migrate';
    private static bool $journalOk = false;

    /** Забыть проверку журнала (после загрузки базы из файла журнал другой). */
    public static function reset(): void
    {
        self::$journalOk = false;
    }

    /** Применить ожидающие обновления (если есть). → ['applied' => [...], 'backup' => ?string]. */
    public static function ensure(): array
    {
        $pending = self::pending();
        if (!$pending) return ['applied' => [], 'backup' => null];
        $pdo = Database::pdo();
        // Одновременно обновляет только один запрос; остальные ждут его (до 60 с)
        if ((int)$pdo->query("SELECT GET_LOCK('" . self::LOCK . "', 60)")->fetchColumn() !== 1) {
            throw new HttpException('База обновляется — повторите через минуту', 503);
        }
        try {
            $pending = self::pending(); // пока ждали, мог обновить другой запрос
            if (!$pending) return ['applied' => [], 'backup' => null];
            $fresh = !self::tableExists('settings');
            $backup = $fresh ? null : Backup::create('before_' . preg_replace('/\.sql$/', '', $pending[0]));
            $applied = [];
            if ($fresh) {
                foreach (['schema.sql', 'seed.sql'] as $base) self::run(BASE_PATH . '/database/' . $base, $base);
            }
            foreach ($pending as $file) {
                self::run(BASE_PATH . '/database/migrations/' . $file, $file);
                $pdo->prepare('INSERT INTO ' . Database::table('schema_migrations') . ' (name, applied_at) VALUES (?, NOW())')->execute([$file]);
                $applied[] = $file;
            }
            return ['applied' => $applied, 'backup' => $backup];
        } finally {
            $pdo->query("SELECT RELEASE_LOCK('" . self::LOCK . "')");
        }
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
        return ['files' => count(self::files()), 'applied' => $rows, 'pending' => $pending];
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
    private static function run(string $path, string $label): void
    {
        $pdo = Database::pdo();
        foreach (self::split((string)file_get_contents($path)) as $n => $stmt) {
            try {
                $q = $pdo->query($stmt);
                if ($q) $q->closeCursor();
            } catch (\PDOException $e) {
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
