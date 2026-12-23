<?php
/**
 * Скрипт сервера для панели копий (docs/ПАНЕЛЬ-КОПИЙ.md). Его раз в минуту запускает планировщик Plesk от root:
 *
 *   php /var/www/vhosts/<подписка>/<папка главной программы>/bin/provision.php
 *
 * 1. Берёт задачи сервера из базы главной программы и выполняет их командами Plesk:
 *    create — создать сайт фирмы: сайт в подписке, PHP, база и её пользователь, файлы программы (ветка release/main
 *             с GitHub), .env, закрытие служебных папок в nginx, SSL Let's Encrypt, справочник и первый администратор;
 *    delete — удалить сайт фирмы: сначала её полная выгрузка базы — к нам в storage/control/final, потом база и сайт.
 * 2. Запускает bin/cron.php каждой копии от её системного пользователя: связь с панелью, резервные копии, обновления,
 *    архив PDF — даже если на сайт фирмы никто не заходит.
 *
 * Веб-программа сама на сервере ничего не создаёт: у неё нет прав root, а у этого скрипта нет входа из интернета.
 * Каждый шаг записывается в задачу (видно в панели). Ошибка — задача «ошибка», шаги можно повторить (--task=N):
 * уже сделанное (сайт, база, файлы, .env) пропускается.
 *
 *   --dry-run   только показать, что было бы сделано (можно не от root, ничего не меняет)
 *   --task=N    выполнить задачу N (в том числе повторить после ошибки)
 *   --no-cron   не запускать bin/cron.php копий
 *
 * Настройки — в .env главной программы: CONTROL_WEBSPACE (подписка, в которой создаются сайты, например proplex.kz),
 * CONTROL_PHP_HANDLER (как у главной программы, список — plesk bin php_handler --list), CONTROL_PHP_BIN
 * (по умолчанию /opt/plesk/php/8.4/bin/php), CONTROL_SSL_EMAIL, CONTROL_VHOSTS (по умолчанию /var/www/vhosts).
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require dirname(__DIR__) . '/server/bootstrap.php';

use App\Database;
use App\Env;

$opt = getopt('', ['dry-run', 'task:', 'no-cron']);
$dry = isset($opt['dry-run']);
if (!Env::loaded() || !App\Control::panel()) {
    fwrite(STDERR, "Это не панель копий: в .env нет CONTROL_PANEL=1\n");
    exit(2);
}
if (!$dry && function_exists('posix_geteuid') && posix_geteuid() !== 0) {
    fwrite(STDERR, "Нужен root (планировщик Plesk: задача от имени root). Проверка без изменений: --dry-run\n");
    exit(2);
}
$lock = fopen(BASE_PATH . '/storage/.provision.lock', 'c');
if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) exit(0); // предыдущий запуск ещё работает
if (!$dry) @touch(BASE_PATH . '/storage/.provision');

final class Prov
{
    public static bool $dry = false;
    /** @var list<string> */
    public static array $log = [];
    public static int $task = 0;

    public static function cfg(string $k, string $def = ''): string
    {
        return trim((string)(Env::get($k) ?? $def)) ?: $def;
    }

    public static function say(string $s): void
    {
        $line = date('H:i:s') . ' ' . $s;
        self::$log[] = $line;
        echo $line, "\n";
        if (self::$task && !self::$dry) {
            Database::pdo()->prepare('UPDATE ' . Database::table('ctl_tasks') . ' SET result = ? WHERE id = ?')
                ->execute([mb_substr(implode("\n", self::$log), -8000), self::$task]);
        }
    }

    /** Команда без оболочки (аргументы как есть). Пароли — только в env, в журнал не попадают. */
    public static function run(array $cmd, array $env = [], bool $mayFail = false): array
    {
        self::say('$ ' . implode(' ', array_map(fn($a) => preg_match('/^[\w.\/:@=+,-]+$/u', (string)$a) ? $a : escapeshellarg((string)$a), $cmd)));
        if (self::$dry) return [0, ''];
        $p = proc_open($cmd, [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, null, $env ? $env + getenv() : null);
        if (!is_resource($p)) throw new RuntimeException('Не удалось запустить ' . $cmd[0]);
        $out = stream_get_contents($pipes[1]) . stream_get_contents($pipes[2]);
        $code = proc_close($p);
        if ($code !== 0 && !$mayFail) throw new RuntimeException("Команда завершилась с кодом $code: " . mb_substr(trim($out), 0, 800));
        return [$code, $out];
    }

    public static function plesk(array $args, array $env = [], bool $mayFail = false): array
    {
        return self::run(['plesk', 'bin', ...$args], $env, $mayFail);
    }

    public static function pass(int $n = 24): string
    {
        $abc = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        $s = '';
        for ($i = 0; $i < $n; $i++) $s .= $abc[random_int(0, strlen($abc) - 1)];
        return $s;
    }

    public static function owner(string $path): array
    {
        $u = function_exists('posix_getpwuid') ? posix_getpwuid((int)@fileowner($path)) : false;
        $g = function_exists('posix_getgrgid') ? posix_getgrgid((int)@filegroup($path)) : false;
        return [$u['name'] ?? '', $g['name'] ?? 'psacln'];
    }

    public static function http(string $url): int
    {
        if (self::$dry) return 200;
        $ch = curl_init($url);
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_NOBODY => false, CURLOPT_TIMEOUT => 20, CURLOPT_FOLLOWLOCATION => false, CURLOPT_SSL_VERIFYPEER => false]);
        curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        curl_close($ch);
        return $code;
    }

    /** Файлы программы: архив ветки с GitHub → папка сайта (кроме того, что там уже лежит от Plesk). */
    public static function files(string $root, string $branch): void
    {
        if (is_file("$root/server/Updater.php")) { self::say('Файлы программы уже на месте — пропускаю'); return; }
        $plesk = ['index.html', 'css', 'img', 'favicon.ico', '.well-known', 'cgi-bin', 'test', 'robots.txt', 'plesk-stat'];
        $extra = array_diff(array_map('basename', glob("$root/{,.}[!.]*", GLOB_BRACE) ?: []), $plesk);
        if ($extra) throw new RuntimeException("В папке сайта $root есть чужие файлы (" . implode(', ', array_slice($extra, 0, 8)) . ') — программу туда не ставлю');
        $repo = App\Updater::repo();
        $url = "https://codeload.github.com/$repo/zip/refs/heads/$branch";
        self::say("Скачиваю программу: $url");
        if (self::$dry) return;
        // Рядом с папкой сайта (тот же диск): rename папок между дисками не работает
        $zipPath = dirname($root) . '/.pw_' . bin2hex(random_bytes(4)) . '.zip';
        $tmp = dirname($root) . '/.pw_' . bin2hex(random_bytes(4));
        try {
            file_put_contents($zipPath, App\Control::http($url, null, [], 120));
            $zip = new ZipArchive();
            if ($zip->open($zipPath) !== true) throw new RuntimeException('Архив программы не открывается');
            $zip->extractTo($tmp);
            $zip->close();
            $src = (glob("$tmp/*", GLOB_ONLYDIR) ?: [])[0] ?? '';
            if (!is_file("$src/server/Updater.php")) throw new RuntimeException('В архиве нет программы');
            self::rm("$src/server/Owner");
            self::rm("$src/bin/provision.php");
            foreach (['index.html', 'css', 'img', 'favicon.ico', 'test'] as $f) self::rm("$root/$f");
            foreach (array_merge(glob("$src/*") ?: [], glob("$src/.[!.]*") ?: []) as $f) {
                if (basename($f) === '.git' || basename($f) === '.github') continue;
                rename($f, "$root/" . basename($f));
            }
            // Как у установки из архива: обновления — от этой версии (Updater сравнит с GitHub при первой проверке)
            @mkdir("$root/storage/logs", 0775, true);
        } finally {
            @unlink($zipPath);
            self::rm($tmp);
        }
    }

    public static function rm(string $p): void
    {
        if (is_link($p) || is_file($p)) { @unlink($p); return; }
        if (!is_dir($p)) return;
        foreach (array_merge(glob("$p/*") ?: [], glob("$p/.[!.]*") ?: []) as $f) self::rm($f);
        @rmdir($p);
    }

    /** Строки .env новой копии. */
    public static function env(array $c, array $t, string $dbUser, string $dbPass): string
    {
        $q = fn(string $v) => '"' . str_replace(['"', '\\', "\n", "\r"], '', $v) . '"'; // .env без экранирования — кавычки убрать
        $self = rtrim(self::cfg('CONTROL_SELF_URL', (string)Env::get('APP_URL', '')), '/');
        return implode("\n", [
            'APP_NAME=' . $q((string)$c['name']), 'APP_ENV=production', 'APP_DEBUG=false', 'APP_URL=https://' . $t['domain'], 'APP_TIMEZONE=' . self::cfg('APP_TIMEZONE', 'Asia/Almaty'), '',
            'DB_HOST=localhost', 'DB_PORT=3306', "DB_DATABASE={$t['db_name']}", "DB_USERNAME=$dbUser", 'DB_PASSWORD=' . $q($dbPass), 'DB_CHARSET=utf8mb4', 'DB_PREFIX=pw_', '',
            'CORS_ORIGINS=', '',
            '# Обновления: ветка ' . $c['channel'] . ($c['channel'] === 'release' ? ', только кнопкой «Обновить»' : ', сами'),
            'UPDATE_BRANCH=' . $c['channel'], 'UPDATE_AUTO=0', '',
            '# Панель копий: лицензия, места, оплата (docs/ПАНЕЛЬ-КОПИЙ.md)',
            "CONTROL_URL=$self", "CONTROL_CODE={$c['code']}", "CONTROL_KEY={$c['secret']}", '',
        ]);
    }
}
Prov::$dry = $dry;

/** Создать сайт фирмы. */
function createSite(array $task, array $c): void
{
    $t = json_decode((string)$task['payload'], true) ?: [];
    $domain = (string)($t['domain'] ?? '');
    $db = (string)($t['db_name'] ?? '');
    if (!preg_match('/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/', $domain)) throw new RuntimeException("Неверный адрес «{$domain}»");
    if (!preg_match('/^[a-z0-9_]{3,32}$/', $db)) throw new RuntimeException("Неверное имя базы «{$db}»");
    $ws = Prov::cfg('CONTROL_WEBSPACE');
    $handler = Prov::cfg('CONTROL_PHP_HANDLER');
    if ($ws === '' || $handler === '') throw new RuntimeException('В .env главной программы нужны CONTROL_WEBSPACE и CONTROL_PHP_HANDLER (docs/ПАНЕЛЬ-КОПИЙ.md)');
    $vhosts = rtrim(Prov::cfg('CONTROL_VHOSTS', '/var/www/vhosts'), '/');
    $root = "$vhosts/$ws/$domain";
    $php = Prov::cfg('CONTROL_PHP_BIN', '/opt/plesk/php/8.4/bin/php');

    Prov::say("Сайт $domain в подписке $ws");
    [$code] = Prov::plesk(['site', '--info', $domain], [], true);
    if ($code !== 0 || Prov::$dry) Prov::plesk(['site', '--create', $domain, '-webspace-name', $ws, '-www-root', $domain, '-hosting', 'true']);
    else Prov::say('Сайт уже есть — пропускаю');
    Prov::plesk(['site', '--update', $domain, '-php', 'true', '-php_handler_id', $handler]);
    if (!Prov::$dry && !is_dir($root)) throw new RuntimeException("Папка сайта $root не появилась — проверьте CONTROL_VHOSTS и CONTROL_WEBSPACE");
    [$sysUser, $sysGroup] = Prov::$dry ? ['<пользователь подписки>', 'psacln'] : Prov::owner($root);
    if ($sysUser === '' || $sysUser === 'root') throw new RuntimeException("Не понял, чей это сайт (владелец папки $root)");

    Prov::say("База $db");
    $dbUser = substr('u_' . $db, 0, 32);
    $envFile = "$root/.env";
    if (!is_file($envFile)) {
        $dbPass = Prov::pass();
        [$code] = Prov::plesk(['database', '--info', $db], [], true);
        if ($code !== 0 || Prov::$dry) Prov::plesk(['database', '--create', $db, '-domain', $domain, '-type', 'mysql']);
        else Prov::say('База уже есть — пропускаю');
        // Пароль — в переменной окружения (не виден в списке процессов): -passwd '' и PSA_PASSWORD
        Prov::plesk(['database', '--create-dbuser', $dbUser, '-passwd', '', '-domain', $domain, '-server', Prov::cfg('CONTROL_DB_SERVER', 'localhost:3306'), '-database', $db],
            ['PSA_PASSWORD' => $dbPass]);
        Prov::files($root, (string)$c['channel']);
        Prov::say('Файл настроек .env');
        if (!Prov::$dry) {
            file_put_contents($envFile, Prov::env($c, $t + ['db_name' => $db], $dbUser, $dbPass));
            chmod($envFile, 0640);
        }
    } else {
        Prov::say('.env уже есть — база, пользователь базы и файлы не трогаю');
        Prov::files($root, (string)$c['channel']);
    }
    Prov::run(['chown', '-R', "$sysUser:$sysGroup", $root]);

    // Служебные папки закрыты и тогда, когда nginx отдаёт файлы сам (копии базы .sql.gz, архив PDF)
    $conf = "$vhosts/system/$domain/conf/vhost_nginx.conf";
    Prov::say("Закрываю служебные папки в nginx: $conf");
    if (!Prov::$dry) {
        @mkdir(dirname($conf), 0755, true);
        file_put_contents($conf, implode("\n", array_map(fn($d) => "location ^~ /$d/ { return 404; }", ['storage', 'database', 'server', 'bin', 'docs', 'tests'])) . "\n");
    }
    Prov::run(['plesk', 'sbin', 'httpdmng', '--reconfigure-domain', $domain]);

    $mail = Prov::cfg('CONTROL_SSL_EMAIL');
    if ($mail !== '') {
        [$code, $out] = Prov::plesk(['extension', '--exec', 'letsencrypt', 'cli.php', '-d', $domain, '-m', $mail], [], true);
        if ($code !== 0) Prov::say('ВНИМАНИЕ: сертификат SSL не получен (DNS ещё не обновился?). Повторите задачу позже или выпустите в Plesk: ' . mb_substr(trim($out), 0, 300));
    } else {
        Prov::say('ВНИМАНИЕ: CONTROL_SSL_EMAIL не задан — сертификат SSL выпустите в Plesk вручную');
    }

    Prov::say('Справочник нашей программы и первый администратор');
    $cat = Prov::$dry ? '/tmp/katalog.sql.gz' : App\Backup::catalog();
    $dst = "$root/storage/backup/katalog_setup" . (function_exists('gzopen') ? '.sql.gz' : '.sql'); // как «Скачать справочник»
    try {
        if (!Prov::$dry) {
            @mkdir(dirname($dst), 0775, true);
            copy($cat, $dst);
            chown($dst, $sysUser);
        }
        [$code, $out] = Prov::run(['runuser', '-u', $sysUser, '--', $php, "$root/bin/setup.php", '--install', "--catalog=$dst",
            '--admin-login=' . ($t['admin_login'] ?? 'admin'), '--admin-name=' . ($t['admin_name'] ?? 'Администратор')], ['PW_ADMIN_HASH' => (string)($t['admin_hash'] ?? '')], true);
        if ($code !== 0) throw new RuntimeException('Установка программы: ' . mb_substr(trim($out), 0, 800));
        if (trim($out) !== '') Prov::say(trim($out));
    } finally {
        if (!Prov::$dry) { @unlink($dst); @unlink($cat); }
    }

    Prov::run(['runuser', '-u', $sysUser, '--', $php, "$root/bin/cron.php"], [], true);
    if (!Prov::$dry) {
        $h = Prov::http("https://$domain/api/health");
        Prov::say("Проверка: https://$domain/api/health — ответ $h" . ($h === 200 ? '' : ' (нет 200: SSL или DNS ещё не готовы?)'));
        if (Prov::http("https://$domain/storage/.htaccess") === 200) Prov::say('ВНИМАНИЕ: папка storage открыта из интернета — добавьте директивы nginx в Plesk вручную (docs/ПАНЕЛЬ-КОПИЙ.md)');
        Database::pdo()->prepare('UPDATE ' . Database::table('ctl_copies') . ' SET docroot = ?, sys_user = ?, db_name = ? WHERE id = ?')->execute([$root, $sysUser, $db, $c['id']]);
    }
}

/** Удалить сайт фирмы: выгрузка к нам, база, сайт. */
function deleteSite(array $task, array $c): void
{
    $t = json_decode((string)$task['payload'], true) ?: [];
    $domain = (string)($t['domain'] ?? '');
    $root = (string)($c['docroot'] ?: ($t['docroot'] ?? ''));
    $php = Prov::cfg('CONTROL_PHP_BIN', '/opt/plesk/php/8.4/bin/php');
    if ($root !== '' && is_file("$root/bin/setup.php")) {
        [$u] = Prov::owner($root);
        [$code, $out] = Prov::run(['runuser', '-u', $u, '--', $php, "$root/bin/setup.php", '--backup'], [], true);
        $file = trim($out);
        if ($code !== 0 || !is_file($file)) throw new RuntimeException('Не удалось сделать последнюю выгрузку базы фирмы — удаление остановлено: ' . mb_substr($file, 0, 400));
        $dir = BASE_PATH . '/storage/control/final';
        @mkdir($dir, 0770, true);
        $keep = "$dir/{$c['code']}_" . date('Ymd_His') . '_' . basename($file);
        copy($file, $keep);
        [$mu, $mg] = Prov::owner(BASE_PATH);
        Prov::run(['chown', '-R', "$mu:$mg", BASE_PATH . '/storage/control']);
        Prov::say("Последняя выгрузка базы фирмы сохранена: $keep");
    } elseif (!Prov::$dry) {
        throw new RuntimeException('Не знаю папку программы фирмы — удаление остановлено (сначала укажите папку в карточке копии)');
    }
    if (!empty($c['db_name'])) Prov::plesk(['database', '--remove', $c['db_name']], [], true);
    if ($domain !== '') Prov::plesk(['site', '--remove', $domain]);
    if (!Prov::$dry) Database::pdo()->prepare('UPDATE ' . Database::table('ctl_copies') . " SET status = 'deleted' WHERE id = ?")->execute([$c['id']]);
}

// ---- задачи сервера ----
$pdo = Database::pdo();
$T = Database::table('ctl_tasks');
$where = isset($opt['task']) ? 'id = ' . (int)$opt['task'] . " AND status IN ('queued', 'error')" : "status = 'queued'";
foreach ($pdo->query("SELECT * FROM $T WHERE runner = 'server' AND $where ORDER BY id LIMIT 3")->fetchAll() as $task) {
    if (!$dry) {
        $n = $pdo->prepare("UPDATE $T SET status = 'running', started_at = NOW(), result = NULL WHERE id = ? AND status IN ('queued', 'error')");
        $n->execute([$task['id']]);
        if (!$n->rowCount()) continue;
    }
    Prov::$task = (int)$task['id'];
    Prov::$log = [];
    try {
        $c = App\Control::copy((int)$task['copy_id']);
        Prov::say('Задача ' . $task['id'] . ': ' . (App\Control::SERVER_TASKS[$task['kind']] ?? $task['kind']) . ' — ' . $c['name']);
        match ($task['kind']) {
            'create' => createSite($task, $c),
            'delete' => deleteSite($task, $c),
            default => throw new RuntimeException('Неизвестная задача ' . $task['kind']),
        };
        Prov::say('Готово');
        if (!$dry) {
            // Хеш пароля администратора в задаче больше не нужен
            $pl = json_decode((string)$task['payload'], true) ?: [];
            unset($pl['admin_hash']);
            $pdo->prepare("UPDATE $T SET status = 'done', finished_at = NOW(), payload = ? WHERE id = ?")->execute([json_encode($pl, JSON_UNESCAPED_UNICODE), $task['id']]);
        }
    } catch (Throwable $e) {
        Prov::say('ОШИБКА: ' . $e->getMessage());
        if (!$dry) $pdo->prepare("UPDATE $T SET status = 'error', finished_at = NOW() WHERE id = ?")->execute([$task['id']]);
    }
    Prov::$task = 0;
}

// ---- cron копий ----
if (!isset($opt['no-cron']) && !$dry) {
    $php = Prov::cfg('CONTROL_PHP_BIN', '/opt/plesk/php/8.4/bin/php');
    foreach ($pdo->query('SELECT docroot FROM ' . Database::table('ctl_copies') . " WHERE status IN ('new', 'active', 'suspended') AND docroot IS NOT NULL")->fetchAll(PDO::FETCH_COLUMN) as $root) {
        if (realpath($root) === realpath(BASE_PATH) || !is_file("$root/bin/cron.php") || !is_file("$root/.env")) continue;
        [$u] = Prov::owner($root);
        if ($u === '' || $u === 'root') continue;
        // В фоне, не дольше 5 минут: копии не ждут друг друга
        exec('timeout 300 runuser -u ' . escapeshellarg($u) . ' -- ' . escapeshellarg($php) . ' ' . escapeshellarg("$root/bin/cron.php") . ' > /dev/null 2>&1 &');
    }
}
