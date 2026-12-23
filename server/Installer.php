<?php
declare(strict_types=1);

namespace App;

/**
 * Мастер установки (/install): 1) база данных → 2) начать с нуля или загрузить выгрузку → 3) администратор → 4) вход.
 *
 * Шаг определяется по состоянию, а не по флажкам: нет .env или база не подключается — «db»; база пустая (нет таблицы
 * настроек) — «data»; нет пользователей — «admin»; иначе — «login». Пока программа не установлена, остальное API отвечает 503
 * с {errors: {install: шаг}}, и интерфейс открывает мастер.
 *
 * Защита: настройки базы через мастер можно записать, только пока программа ни разу не работала (нет storage/.installed —
 * метка ставится при первой удачной работе с данными). Если на рабочем сайте база временно недоступна, мастер лишь
 * показывает ошибку, а не предлагает подключить другую базу. Шаг «данные» — только для пустой базы.
 */
final class Installer
{
    private const MARK = '/storage/.installed';

    public static function state(): array
    {
        $db = ['ok' => false, 'error' => null];
        if (!Env::loaded()) {
            $db['error'] = null;
        } elseif ((string)Env::get('DB_DATABASE', '') === '') {
            $db['error'] = 'В файле .env не указана база данных (DB_DATABASE)';
        } else {
            try {
                Database::pdo()->query('SELECT 1');
                $db['ok'] = true;
            } catch (\Throwable $e) {
                $db['error'] = self::dbError($e);
            }
        }
        $empty = null;
        $users = false;
        if ($db['ok']) {
            $empty = !Database::hasTable('settings');
            if (!$empty) {
                Migrator::ensure();
                self::mark();
                $users = Database::hasTable('users') && Auth::hasUsers();
            }
        }
        $step = !$db['ok'] ? 'db' : ($empty ? 'data' : (!$users && !Licence::managed() ? 'admin' : 'login'));
        $edit = !$db['ok'] && !self::marked();
        // Установленная программа: без входа — только шаг (имя базы и пользователь MySQL посторонним не нужны)
        if ($step === 'login') return ['step' => $step];
        return [
            'step' => $step,
            'env' => Env::loaded(),
            'db' => $db,
            'can_edit_db' => $edit,
            'database' => $step === 'data' ? (string)Env::get('DB_DATABASE') : null,
            'defaults' => !$edit ? null : [
                'host' => (string)Env::get('DB_HOST', 'localhost') ?: 'localhost',
                'port' => (int)Env::get('DB_PORT', 3306) ?: 3306,
                'database' => (string)Env::get('DB_DATABASE', 'proplex_windows') ?: 'proplex_windows',
                'username' => (string)Env::get('DB_USERNAME', 'root') ?: 'root',
            ],
            'upload_max' => self::uploadMax(),
            'protected' => (string)Env::get('APP_PASSWORD', '') !== '',
            'php' => PHP_VERSION,
        ];
    }

    /** Для остального API: программа должна быть установлена (иначе 503 и шаг мастера). */
    public static function guard(): void
    {
        if (!Env::loaded() || (string)Env::get('DB_DATABASE', '') === '') {
            throw new HttpException('Программа не установлена — откройте мастер установки', 503, ['install' => 'db']);
        }
        try {
            Database::pdo();
        } catch (\Throwable $e) {
            throw new HttpException('База данных недоступна: ' . self::dbError($e), 503, ['install' => 'db']);
        }
        if (!self::marked()) {
            if (!Database::hasTable('settings')) throw new HttpException('База пустая — выберите в мастере установки: начать с нуля или загрузить выгрузку', 503, ['install' => 'data']);
            self::mark();
        }
    }

    /** Шаг 1: проверить подключение (при необходимости создать базу) и записать .env. */
    public static function saveDb(array $in): array
    {
        $st = self::state();
        if ($st['db']['ok']) throw new HttpException('База данных уже настроена', 409);
        if (!$st['can_edit_db']) throw new HttpException('Программа уже работала с базой — настройки меняются только в файле .env на сервере', 403);
        $host = trim((string)($in['host'] ?? 'localhost')) ?: 'localhost';
        $port = (int)($in['port'] ?? 3306) ?: 3306;
        $name = trim((string)($in['database'] ?? ''));
        $user = trim((string)($in['username'] ?? ''));
        $pass = (string)($in['password'] ?? '');
        $errors = [];
        if (!preg_match('/^[\w.\-]{1,120}$/', $host)) $errors['host'] = 'Сервер: имя или адрес, например localhost';
        if ($port < 1 || $port > 65535) $errors['port'] = 'Порт: число от 1 до 65535';
        if (!preg_match('/^[A-Za-z0-9_\-]{1,64}$/', $name)) $errors['database'] = 'Имя базы: латиница, цифры, «_» и «-»';
        if ($user === '' || preg_match('/[\r\n"]/', $user)) $errors['username'] = 'Укажите пользователя MySQL';
        if (preg_match('/[\r\n]/', $pass)) $errors['password'] = 'Пароль не должен содержать переносы строк';
        if ($errors) throw new HttpException('Проверьте поля', 422, $errors);
        try {
            $pdo = new \PDO(sprintf('mysql:host=%s;port=%d;charset=utf8mb4', $host, $port), $user, $pass, [\PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION, \PDO::ATTR_TIMEOUT => 8]);
        } catch (\Throwable $e) {
            throw new HttpException(self::dbError($e), 422);
        }
        $exists = $pdo->prepare('SELECT COUNT(*) FROM information_schema.schemata WHERE schema_name = ?');
        $exists->execute([$name]);
        $created = false;
        if (!(int)$exists->fetchColumn()) {
            if (empty($in['create'])) throw new HttpException("Базы «{$name}» нет на сервере. Отметьте «Создать базу» или создайте её в панели хостинга", 422);
            try {
                $pdo->exec("CREATE DATABASE `$name` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
                $created = true;
            } catch (\Throwable $e) {
                throw new HttpException("Не удалось создать базу «{$name}»: у пользователя нет прав. Создайте базу в панели хостинга и укажите её", 422);
            }
        }
        try {
            $pdo->exec("USE `$name`");
        } catch (\Throwable $e) {
            throw new HttpException(self::dbError($e), 422);
        }
        $scheme = (($_SERVER['HTTPS'] ?? '') === 'on' || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https') ? 'https' : 'http';
        $vals = ['DB_HOST' => $host, 'DB_PORT' => (string)$port, 'DB_DATABASE' => $name, 'DB_USERNAME' => $user, 'DB_PASSWORD' => $pass,
            'DB_CHARSET' => 'utf8mb4', 'DB_PREFIX' => (string)Env::get('DB_PREFIX', 'pw_') ?: 'pw_'];
        if (!Env::loaded()) $vals += ['APP_URL' => $scheme . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost'), 'APP_PASSWORD' => ''];
        $text = self::envText($vals);
        if (@file_put_contents(BASE_PATH . '/.env', $text) === false) {
            throw new HttpException('Подключение есть, но файл .env не записан (нет прав на папку программы). Создайте .env в корне программы с таким текстом и обновите страницу', 500,
                ['env' => $text]);
        }
        foreach ($vals as $k => $v) Env::set($k, $v);
        Database::reset();
        return self::state() + ['created' => $created];
    }

    /** Шаг 2а: начать с нуля — структура базы, начальные справочники и все обновления. */
    public static function fresh(): array
    {
        self::needEmpty();
        $res = Migrator::ensure();
        self::mark();
        return self::state() + ['applied' => count($res['applied'])];
    }

    /** Шаг 2б: загрузить выгрузку (тело запроса — файл .sql / .sql.gz). */
    public static function restore(): array
    {
        self::needEmpty();
        $tmp = self::upload();
        try {
            $rep = Backup::restore($tmp);
        } finally {
            @unlink($tmp);
        }
        self::mark();
        Audit::log('system', null, 'restore', 'Установка: загружена выгрузка' . ($rep['created'] ? ' от ' . $rep['created'] : ''));
        return self::state() + ['report' => $rep];
    }

    /** Принять файл из тела запроса во временный файл (в закрытой папке копий). */
    public static function upload(): string
    {
        $len = (int)($_SERVER['CONTENT_LENGTH'] ?? 0);
        if ($len <= 0) throw new HttpException('Файл не получен' . (self::uploadMax() ? ' (возможно, больше ' . round(self::uploadMax() / 1048576) . ' МБ — лимит сервера post_max_size)' : ''), 422);
        $tmp = Backup::dir() . '/upload_' . bin2hex(random_bytes(6)) . '.tmp';
        $in = fopen('php://input', 'rb');
        $out = fopen($tmp, 'wb');
        if (!$in || !$out) throw new HttpException('Не удалось принять файл', 500);
        stream_copy_to_stream($in, $out);
        fclose($in);
        fclose($out);
        if (!filesize($tmp)) { @unlink($tmp); throw new HttpException('Файл пустой', 422); }
        return $tmp;
    }

    private static function needEmpty(): void
    {
        $st = self::state();
        if ($st['step'] !== 'data') throw new HttpException($st['db']['ok'] ? 'В базе уже есть данные программы' : 'Сначала подключите базу данных', 409);
    }

    private static function marked(): bool
    {
        return is_file(BASE_PATH . self::MARK);
    }

    private static function mark(): void
    {
        if (!self::marked()) @file_put_contents(BASE_PATH . self::MARK, date('c') . "\n");
    }

    /** Лимит размера загружаемого файла (байт) — post_max_size. */
    private static function uploadMax(): int
    {
        $v = trim((string)ini_get('post_max_size'));
        $n = (float)$v;
        return (int)match (strtoupper(substr($v, -1))) { 'G' => $n * 1073741824, 'M' => $n * 1048576, 'K' => $n * 1024, default => $n };
    }

    /** .env: на основе текущего или .env.example, с новыми значениями (в кавычках, где нужно). */
    private static function envText(array $vals): string
    {
        $src = is_file(BASE_PATH . '/.env') ? BASE_PATH . '/.env' : BASE_PATH . '/.env.example';
        $lines = is_file($src) ? preg_split('/\r?\n/', (string)file_get_contents($src)) : ['APP_NAME="Proplex Windows"', 'APP_ENV=production', 'APP_DEBUG=false', 'APP_TIMEZONE=Asia/Almaty'];
        $q = fn(string $v) => $v === '' ? '' : (preg_match('/^[\w.\-\/:]+$/', $v) ? $v : '"' . $v . '"');
        $done = [];
        foreach ($lines as $i => $line) {
            if (preg_match('/^\s*([A-Z_]+)\s*=/', $line, $m) && array_key_exists($m[1], $vals)) {
                $lines[$i] = $m[1] . '=' . $q($vals[$m[1]]);
                $done[$m[1]] = true;
            }
        }
        foreach ($vals as $k => $v) if (empty($done[$k])) $lines[] = $k . '=' . $q($v);
        return rtrim(implode("\n", $lines)) . "\n";
    }

    /** Понятная ошибка подключения к MySQL. */
    private static function dbError(\Throwable $e): string
    {
        $m = $e->getMessage();
        $code = preg_match('/\[(\d{4})\]/', $m, $c) ? (int)$c[1] : 0;
        return match (true) {
            $code === 1045 => 'MySQL не пускает: неверный пользователь или пароль',
            $code === 1049 => 'Такой базы нет на сервере MySQL',
            $code === 1044 => 'У пользователя MySQL нет доступа к этой базе',
            $code === 2002 || $code === 2003 || str_contains($m, 'refused') => 'Сервер MySQL не отвечает: проверьте адрес и порт и что MySQL запущен',
            $code === 2005 => 'Неизвестный сервер MySQL: проверьте адрес',
            default => 'Ошибка MySQL: ' . preg_replace('/^SQLSTATE\[\w+\]\s*(\[\d+\])?\s*/', '', $m),
        };
    }
}
