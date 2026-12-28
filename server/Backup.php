<?php
declare(strict_types=1);

namespace App;

/**
 * Резервные копии базы средствами PHP (на хостинге нет mysqldump): структура и данные таблиц программы
 * (с префиксом DB_PREFIX) в storage/backup/*.sql.gz. Ежедневная копия — после ответа на первый запрос дня (или из bin/cron.php),
 * хранятся последние KEEP ежедневных и KEEP_BEFORE копий перед обновлениями.
 *
 * Выгрузка = та же копия (export_*.sql.gz). Таблицы берутся из базы, а не из списка, — новые таблицы будущих версий
 * попадают в выгрузку сами. В копии есть журнал обновлений базы, поэтому старую выгрузку можно загрузить в новую
 * версию программы: после загрузки недостающие обновления применяются (Migrator). Первая строка — паспорт файла (FORMAT).
 */
final class Backup
{
    private const KEEP = 14;
    private const KEEP_EXPORT = 5;
    private const KEEP_BEFORE = 10;                   // копий перед обновлениями базы и загрузками (before_*)
    public const FORMAT = 'proplex-windows-db';

    /**
     * Выгрузка справочника для новой фирмы (catalog): с данными — только эти таблицы (без префикса). Остальные — заказы, клиенты,
     * расчёты, оплаты, документы, файлы, задания в цех, цех на планшетах, склад, заказы поставщикам, журнал, пользователи,
     * сотрудники, обучение — только структура. Список «что взять», а не «что оставить»: таблица будущей версии, которой здесь нет,
     * уйдёт пустой — чужая фирма не получит наших данных по ошибке. Уроки и тесты загрузятся у неё сами (training_seeded = 0).
     */
    public const CATALOG = ['schema_migrations', 'settings', 'systems', 'articles', 'brands', 'sash_limits', 'kit_rules', 'glazing_rules', 'bead_fit',
        'system_hardware', 'system_off', 'reinf_catalog', 'glass', 'glass_options', 'glass_bars', 'glass_sheets', 'hardware', 'hw_catalogs', 'hw_articles',
        'hw_items', 'hw_options', 'hw_option_items', 'hw_params', 'colors', 'acc_colors', 'mosq_systems', 'mosq_meshes', 'mosq_kit', 'wall_types', 'mount_fixings', 'seam_layers', 'install_services', 'hw_kits', 'coatings', 'price_rules', 'price_marks', 'product_templates',
        'doc_templates', 'stages', 'shop_stations', 'suppliers'];
    /** Реквизиты фирмы в выгрузке справочника — как в новой базе (миграции 002, 010); прочие company_* — пустые. */
    private const COMPANY_SEED = ['company_name' => 'ТОО «Ваша компания»', 'company_bin' => '', 'company_address' => 'г. Алматы',
        'company_phone' => '+7 (700) 000-00-00', 'company_email' => '', 'company_site' => '', 'company_bank' => '', 'company_city' => 'Алматы',
        'company_director' => 'Иванов И. И.', 'company_director_post' => 'Директор', 'company_basis' => 'Устава', 'company_accountant' => '',
        'company_iik' => 'KZ000000000000000000', 'company_bank_name' => 'АО «Банк»', 'company_bik' => 'XXXXKZKA', 'company_kbe' => '17'];
    /** Тексты КП, счёта и сообщения клиенту: если в них наше название, телефон, БИН… — вернуть исходный текст (миграции 002, 010, 042). */
    private const TEXT_SEED = [
        'kp_lead_time' => '10–14 рабочих дней с момента предоплаты',
        'kp_payment_terms' => 'Предоплата 70% при заключении договора, остаток 30% — после монтажа.',
        'kp_warranty' => 'Профиль и стеклопакеты — 5 лет, фурнитура — 2 года, монтажные работы — 3 года.',
        'kp_footer' => 'Спасибо за обращение! Бесплатный замер и консультация — по телефону компании.',
        'invoice_note' => 'Оплата данного счёта означает согласие с условиями договора и поставки. Уведомление об оплате обязательно, в противном случае не гарантируется наличие товара. Товар отпускается по факту прихода денег на р/с Поставщика.',
        'send_text' => 'Здравствуйте{, имя}! {документ} от {компания}: {ссылка}',
    ];
    /** Всегда так в выгрузке справочника: модуль цеха новой фирме включает поставщик; уроки и тесты загрузятся из seed.json. */
    private const CATALOG_SET = ['module_shop' => '0', 'training_seeded' => '0'];
    /** Наши реквизиты в шаблонах договоров → подстановка (новая фирма увидит свои). */
    private const TPL_KEYS = ['company_name' => '{компания.название}', 'company_bin' => '{компания.бин}', 'company_phone' => '{компания.телефон}',
        'company_address' => '{компания.адрес}', 'company_director' => '{компания.руководитель}'];

    public static function dir(): string
    {
        $d = BASE_PATH . '/storage/backup';
        if (!is_dir($d)) @mkdir($d, 0775, true);
        return $d;
    }

    /**
     * Создать копию; → имя файла.
     * Файл пишется как «имя.part» и получает своё имя только целиком: оборванная копия не считается сегодняшней
     * и не попадает в список. Строки таблиц читаются потоком (без загрузки таблицы в память PHP).
     */
    public static function create(string $label = 'manual'): string
    {
        $name = preg_replace('/[^\w.-]+/', '_', $label) . '_' . date('Ymd_His') . '.sql' . (function_exists('gzopen') ? '.gz' : '');
        self::dump(self::dir() . '/' . $name, false);
        self::prune();
        return $name;
    }

    /**
     * Выгрузка справочника для новой фирмы: файл того же формата, что копия (мастер установки «Загрузить выгрузку» и restore
     * его принимают), но с данными только таблиц CATALOG; наши реквизиты — как в новой базе. → путь к временному файлу
     * (не в списке копий: восстановить его поверх своей базы отсюда нельзя). Удалить после отдачи; забытый удалит prune через час.
     */
    public static function catalog(): string
    {
        $path = self::dir() . '/catalog_' . bin2hex(random_bytes(8)) . '.part';
        self::dump($path, true);
        return $path;
    }

    /** Записать базу в файл $path (через $path.part). $catalog — выгрузка справочника (см. catalog()). */
    private static function dump(string $path, bool $catalog): void
    {
        @set_time_limit(300);
        $pdo = Database::pdo();
        $prefix = (string)Env::get('DB_PREFIX', '');
        $part = $path . '.part';
        $gz = function_exists('gzopen');
        $fh = $gz ? @gzopen($part, 'wb6') : @fopen($part, 'wb');
        if (!$fh) throw new HttpException('Не удалось создать файл резервной копии в storage/backup', 500);
        $w = function (string $s) use ($gz, $fh): void {
            $n = $gz ? gzwrite($fh, $s) : fwrite($fh, $s);
            if ($n === false || $n < strlen($s)) throw new \RuntimeException('Резервная копия не записана (нет места на диске?)');
        };
        $buffered = $pdo->getAttribute(\PDO::MYSQL_ATTR_USE_BUFFERED_QUERY);
        $snapshot = false;
        $rows = null;
        try {
            $tables = $pdo->query('SHOW TABLES')->fetchAll(\PDO::FETCH_COLUMN);
            $last = null;
            if (in_array($prefix . 'schema_migrations', $tables, true)) {
                $last = $pdo->query('SELECT MAX(name) FROM ' . Database::table('schema_migrations'))->fetchColumn() ?: null;
            }
            $passport = ['format' => self::FORMAT, 'version' => 1, 'prefix' => $prefix, 'last_migration' => $last, 'created' => date('Y-m-d H:i:s'),
                'app' => (string)Env::get('APP_NAME', 'Proplex Windows')] + ($catalog ? ['catalog' => true] : []);
            $w('-- ' . self::FORMAT . ' ' . json_encode($passport, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n");
            $w('-- Proplex Windows: ' . ($catalog ? 'справочник для новой фирмы (без заказов, клиентов и пользователей) ' : 'резервная копия базы ') . date('Y-m-d H:i:s') . "\nSET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS = 0;\n\n");
            // Все таблицы на один момент (как mysqldump --single-transaction); внутри чужой транзакции — без снимка
            if (!$pdo->inTransaction()) { $pdo->exec('START TRANSACTION WITH CONSISTENT SNAPSHOT'); $snapshot = true; }
            $fix = !$catalog ? null : self::catalogFix(in_array($prefix . 'settings', $tables, true)
                ? $pdo->query('SELECT skey, value FROM ' . Database::table('settings'))->fetchAll(\PDO::FETCH_KEY_PAIR) : []);
            // Потоковое чтение: каждый результат дочитывается до конца, прежде чем начать следующий запрос
            $pdo->setAttribute(\PDO::MYSQL_ATTR_USE_BUFFERED_QUERY, false);
            foreach ($tables as $t) {
                if ($prefix !== '' && !str_starts_with($t, $prefix)) continue;
                $rows = $pdo->query("SHOW CREATE TABLE `$t`");
                $create = $rows->fetch(\PDO::FETCH_NUM)[1];
                $rows->closeCursor();
                $short = substr($t, strlen($prefix));
                if ($catalog && !in_array($short, self::CATALOG, true)) {
                    // Справочник: только структура, без счётчика AUTO_INCREMENT — номера у новой фирмы с начала
                    $w("DROP TABLE IF EXISTS `$t`;\n" . preg_replace('/ AUTO_INCREMENT=\d+/', '', $create) . ";\n\n");
                    continue;
                }
                $w("DROP TABLE IF EXISTS `$t`;\n$create;\n");
                $rows = $pdo->query("SELECT * FROM `$t`", $fix ? \PDO::FETCH_ASSOC : \PDO::FETCH_NUM);
                $batch = [];
                $size = 0;
                foreach ($rows as $r) {
                    if ($fix) $r = $fix($short, $r);
                    $batch[] = '(' . implode(',', array_map(fn($v) => $v === null ? 'NULL' : $pdo->quote((string)$v), $r)) . ')';
                    $size += strlen(end($batch));
                    // Команда не больше ~1 МБ: у расчётов строки большие, и 200 штук сервер мог бы не принять при восстановлении
                    if ($size >= 1048576 || count($batch) >= ($short === 'material_photos' ? 1 : 200)) { $w("INSERT INTO `$t` VALUES\n" . implode(",\n", $batch) . ";\n"); $batch = []; $size = 0; }
                }
                $rows = null;
                if ($batch) $w("INSERT INTO `$t` VALUES\n" . implode(",\n", $batch) . ";\n");
                $w("\n");
            }
            $w("SET FOREIGN_KEY_CHECKS = 1;\n");
            $ok = $gz ? gzclose($fh) : fclose($fh);
            $fh = null;
            if (!$ok || !@rename($part, $path)) throw new \RuntimeException('Резервная копия не записана в storage/backup');
        } catch (\Throwable $e) {
            // Недочитанный поток мешал бы следующим запросам этого соединения — дочитать и закрыть
            if ($rows) try { $rows->closeCursor(); } catch (\Throwable) {}
            if ($fh) $gz ? @gzclose($fh) : @fclose($fh);
            @unlink($part);
            throw $e;
        } finally {
            $pdo->setAttribute(\PDO::MYSQL_ATTR_USE_BUFFERED_QUERY, $buffered);
            if ($snapshot) try { $pdo->exec('COMMIT'); } catch (\Throwable) {}
        }
    }

    /**
     * Справочник: строки настроек и шаблонов договоров без наших реквизитов. $set — наши настройки (skey → value).
     * → fn(таблица без префикса, строка) → строка.
     */
    private static function catalogFix(array $set): \Closure
    {
        // Наши реквизиты, по которым узнаём их в текстах: заполненные (не заглушки новой базы) и не короче 4 знаков.
        // Город, «Устава», должность, Кбе — общие слова, по ним текст не сбрасываем
        $ours = [];
        foreach ($set as $k => $v) {
            $k = (string)$k;
            $v = trim((string)$v);
            if (!str_starts_with($k, 'company_') || in_array($k, ['company_city', 'company_basis', 'company_director_post', 'company_kbe'], true)) continue;
            if (mb_strlen($v) >= 4 && $v !== (self::COMPANY_SEED[$k] ?? '')) $ours[$k] = $v;
        }
        // Название без формы собственности: ТОО «Окна» → «Окна» тоже узнаём
        if (isset($ours['company_name']) && preg_match('/«([^»]{4,})»/u', $ours['company_name'], $m)) $ours['company_name_short'] = $m[1];
        $has = function (string $s) use ($ours): bool {
            foreach ($ours as $v) if (mb_stripos($s, $v) !== false) return true;
            return false;
        };
        return function (string $table, array $r) use ($ours, $has): array {
            if ($table === 'settings') {
                $k = (string)$r['skey'];
                if (str_starts_with($k, 'company_')) $r['value'] = self::COMPANY_SEED[$k] ?? '';
                elseif (isset(self::CATALOG_SET[$k])) $r['value'] = self::CATALOG_SET[$k];
                elseif (isset(self::TEXT_SEED[$k]) && $has((string)$r['value'])) $r['value'] = self::TEXT_SEED[$k];
            } elseif ($table === 'doc_templates') {
                foreach (self::TPL_KEYS as $k => $ph) if (isset($ours[$k])) $r['body'] = str_replace($ours[$k], $ph, (string)$r['body']);
            }
            return $r;
        };
    }

    /** Копия с такой меткой не старше $maxAge секунд (новейшая) — чтобы не делать вторую такую же; → имя или null. */
    public static function recent(string $label, int $maxAge): ?string
    {
        $re = '/^' . preg_quote((string)preg_replace('/[^\w.-]+/', '_', $label), '/') . '_\d{8}_\d{6}\.sql(\.gz)?$/';
        foreach (self::list() as $b) {
            if (preg_match($re, $b['name']) && filemtime(self::dir() . '/' . $b['name']) > time() - $maxAge) return $b['name'];
        }
        return null;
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
     * $catalog = false — выгрузку справочника для новой фирмы (без заказов и пользователей) не принимать: она только для мастера установки.
     */
    public static function restore(string $path, bool $catalog = true): array
    {
        @set_time_limit(600);
        [$sql, $pass] = self::read($path);
        if (!$catalog && !empty($pass['catalog'])) {
            throw new HttpException('Это выгрузка справочника для новой фирмы (без заказов, клиентов и пользователей) — она загружается только '
                . 'в мастере установки новой копии программы. Здесь загрузите полную выгрузку или резервную копию', 422);
        }
        $pdo = Database::pdo();
        $prefix = (string)Env::get('DB_PREFIX', '');
        $from = (string)$pass['prefix'];
        $before = Database::hasTable('settings') ? self::create('before_restore') : null;
        $stmts = Migrator::split($sql);
        unset($sql);
        // Таблицы с другим префиксом (файл с другой установки) — переименовать в свои
        $fix = $from === $prefix ? null : fn(string $s) => preg_replace('/(^(?:DROP TABLE IF EXISTS|CREATE TABLE|INSERT INTO)\s+`|REFERENCES\s+`)' . preg_quote($from, '/') . '/i', '${1}' . $prefix, $s);
        // Файл с другого сервера: MySQL 8 пишет utf8mb4_0900_ai_ci (MariaDB до 11.4 её не знает), MariaDB 11 — utf8mb4_uca1400_ai_ci
        // (не знает MySQL). Незнакомое этому серверу сравнение в CREATE TABLE — на utf8mb4_unicode_ci; строки данных не трогаем
        $known = array_flip(array_map('strtolower', $pdo->query('SELECT COLLATION_NAME FROM information_schema.COLLATIONS')->fetchAll(\PDO::FETCH_COLUMN)));
        $coll = fn(string $s) => preg_replace_callback('/\b(COLLATE\s*=?\s*)(utf8mb4_\w+)/i',
            fn($m) => $m[1] . (isset($known[strtolower($m[2])]) ? $m[2] : 'utf8mb4_unicode_ci'), $s);
        $pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
        $tables = 0;
        try {
            foreach ($pdo->query('SHOW TABLES')->fetchAll(\PDO::FETCH_COLUMN) as $t) {
                if ($prefix === '' || str_starts_with($t, $prefix)) $pdo->exec("DROP TABLE IF EXISTS `$t`");
            }
            foreach ($stmts as $n => $s) {
                // Программа закрыта на время загрузки (метка .updating живёт 2 минуты) — продлить на больших базах
                if ($n % 50 === 0 && is_file(BASE_PATH . '/storage/.updating')) @touch(BASE_PATH . '/storage/.updating');
                if ($fix) $s = $fix($s);
                if (preg_match('/^CREATE TABLE/i', $s)) { $tables++; $s = $coll($s); }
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

    /**
     * Ежедневная копия: если сегодня ещё не было ни одной. Метка .daily (дата последней копии) — одно чтение файла
     * вместо перебора папки на каждом запросе; после неудачи («fail время») — повтор не раньше чем через час.
     */
    public static function daily(): void
    {
        $today = date('Ymd');
        $mark = self::dir() . '/.daily';
        $m = (string)@file_get_contents($mark);
        if ($m === $today) return;
        if (str_starts_with($m, 'fail ') && (int)substr($m, 5) > time() - 3600) return;
        $has = function () use ($today): bool {
            foreach (self::list() as $b) if (str_contains($b['name'], '_' . $today . '_')) return true;
            return false;
        };
        if ($has()) { @file_put_contents($mark, $today); return; }
        $lock = self::dir() . '/.daily.lock';
        $fh = @fopen($lock, 'c');
        if (!$fh || !flock($fh, LOCK_EX | LOCK_NB)) return;
        try {
            if (!$has()) self::create('daily'); // пока проверяли, копию мог закончить другой запрос
            @file_put_contents($mark, $today);
        } catch (\Throwable $e) {
            error_log('Backup::daily: ' . $e->getMessage());
            @file_put_contents($mark, 'fail ' . time());
        } finally {
            flock($fh, LOCK_UN);
            fclose($fh);
        }
    }

    public static function list(): array
    {
        $out = [];
        foreach (glob(self::dir() . '/*.sql*') ?: [] as $f) {
            if (!preg_match('/\.sql(\.gz)?$/', $f)) continue; // недописанные *.part — не копии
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

    /**
     * Оставить последние KEEP ежедневных копий и KEEP_BEFORE копий перед обновлениями/загрузками (before_*);
     * ручные и выгрузки — не трогать, самую свежую копию — никогда. Недописанные *.part старше часа (процесс оборвался) — удалить.
     */
    private static function prune(): void
    {
        $all = self::list();
        $newest = $all[0]['name'] ?? '';
        $daily = array_values(array_filter($all, fn($b) => str_starts_with($b['name'], 'daily_')));
        $before = array_values(array_filter($all, fn($b) => str_starts_with($b['name'], 'before_')));
        foreach ([...array_slice($daily, self::KEEP), ...array_slice($before, self::KEEP_BEFORE)] as $b) {
            if ($b['name'] !== $newest) @unlink(self::dir() . '/' . $b['name']);
        }
        foreach (glob(self::dir() . '/*.part') ?: [] as $f) {
            if ((int)@filemtime($f) < time() - 3600) @unlink($f);
        }
    }
}
