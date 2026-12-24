<?php
declare(strict_types=1);

namespace App;

/**
 * Панель копий (docs/ПАНЕЛЬ-КОПИЙ.md): главная программа (win.proplex.kz, в .env CONTROL_PANEL=1) ведёт список копий
 * других фирм — лицензии, места, оплату, напоминания, версии и задачи; копии раз в 5 минут сами сообщают о себе.
 *
 * Связь только от копии к панели: POST /api/control/ping с подписью тела (HMAC ключом копии). В ответ — лицензия
 * (подписана тем же ключом, копия хранит её в storage/licence.json) и команды (резервная копия, обновление, новый
 * пароль администратора). Входящих запросов к копиям нет: панель не знает их паролей и баз, видит только служебное.
 *
 * Создать сайт фирмы на сервере (поддомен, база, SSL, файлы) веб-программа не может и не должна: панель ставит
 * задачу, её выполняет bin/provision.php — его раз в минуту запускает планировщик Plesk от root.
 */
if (is_file(__DIR__.'/Owner/Operations.php')) {
    require_once __DIR__.'/Owner/Operations.php';
} else {
    trait OwnerOperations { public static function remindAll(): void {} }
}

final class Control
{
    use OwnerOperations;
    public const STATUSES = ['new' => 'создаётся', 'active' => 'работает', 'suspended' => 'приостановлена', 'deleting' => 'удаляется', 'deleted' => 'удалена'];
    public const CHANNELS = ['release' => 'проверенные версии (release)', 'main' => 'основная ветка (main)'];
    public const COPY_TASKS = ['user_create'=>'добавить сотрудника','user_edit'=>'изменить доступ','sync_version'=>'версия главного сайта','backup' => 'резервная копия', 'update' => 'обновить программу', 'reset_admin' => 'новый пароль администратора'];
    public const SERVER_TASKS = ['create' => 'создать сайт фирмы', 'delete' => 'удалить сайт фирмы'];
    /** Копия сообщает о себе не чаще, сек. */
    private const EVERY = 300;
    /** По сигналу панели копия выходит на связь не чаще, сек. */
    private const POKE_EVERY = 10;
    /** Напоминания об оплате: за сколько дней. */
    public const REMIND_AT = [10, 5, 3, 1, 0];

    // ---------------------------------------------------------------- копия ----------------------------------------------------------------

    /** После запроса и из bin/cron.php: пора — сообщить панели о себе и получить лицензию. Ошибки не мешают работе. */
    public static function tick(): void
    {
        if (!Licence::managed()) return;
        $f = BASE_PATH . '/storage/.ctl_ping';
        if ((int)@filemtime($f) > time() - self::EVERY) return;
        @touch($f);
        try {
            self::ping();
        } catch (\Throwable $e) {
            self::note(['error' => $e->getMessage(), 'at' => date('c')]);
            error_log('Control ping: ' . $e->getMessage());
        }
    }

    /**
     * POST /link/poke — панель просит копию выйти на связь сейчас: владелец разрешил или отозвал обновление.
     * Копия сразу забирает свежую лицензию (без команд: их выполнит ближайшая фоновая работа — метка связи сброшена).
     * Без входа; проверка — подпись ключом копии и время запроса. fresh — лицензия получена сейчас.
     */
    public static function poked(?string $raw = null): array
    {
        $key = (string)Env::get('CONTROL_KEY');
        if (!Licence::managed()) throw new HttpException('Не найдено', 404);
        $raw ??= (string)file_get_contents('php://input');
        $in = json_decode($raw, true);
        if (!is_array($in) || !hash_equals(Licence::sign($raw, $key), (string)($_SERVER['HTTP_X_PW_SIGN'] ?? '')) || abs(time() - (int)($in['ts'] ?? 0)) > 600)
            throw new HttpException('Подпись не сходится', 403);
        $f = BASE_PATH . '/storage/.ctl_poke';
        clearstatcache(true, $f);
        if ((int)@filemtime($f) > time() - self::POKE_EVERY) return ['ok' => true, 'fresh' => false];
        @touch($f);
        @unlink(BASE_PATH . '/storage/.ctl_ping');
        try {
            self::ping([], true);
            return ['ok' => true, 'fresh' => true];
        } catch (\Throwable $e) {
            self::note(['error' => $e->getMessage(), 'at' => date('c')]);
            return ['ok' => true, 'fresh' => false];
        }
    }

    /** Последняя связь с панелью (для страницы «Обновления и копии» копии). */
    public static function link(): array
    {
        $f = BASE_PATH . '/storage/control.json';
        $s = is_file($f) ? json_decode((string)file_get_contents($f), true) : null;
        return is_array($s) ? $s : [];
    }

    private static function note(array $s): void
    {
        @file_put_contents(BASE_PATH . '/storage/control.json', json_encode($s + self::link(), JSON_UNESCAPED_UNICODE), LOCK_EX);
    }

    /**
     * Сообщить о себе; acks — ответы на выполненные команды. Команды из ответа выполняются (кроме ответа на acks).
     * licOnly — только забрать лицензию: команды панель в этот раз не выдаёт (сигнал панели, Control::poked).
     */
    public static function ping(array $acks = [], bool $licOnly = false): array
    {
        if (!Licence::managed() || rtrim((string)Env::get('CONTROL_URL'),'/') !== 'https://win.proplex.kz')
            throw new \RuntimeException('Проверьте адрес панели управления');
        $key = (string)Env::get('CONTROL_KEY');
        $body = json_encode(['ts' => time(), 'stats' => self::stats(), 'acks' => $acks] + ($licOnly ? ['lic_only' => true] : []), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $url = rtrim((string)Env::get('CONTROL_URL'), '/') . '/api/control/ping';
        $raw = self::http($url, $body, ['X-Pw-Copy: ' . Env::get('CONTROL_CODE'), 'X-Pw-Sign: ' . Licence::sign($body, $key)]);
        $res = json_decode($raw, true);
        if (!is_array($res) || !isset($res['lic'], $res['lic_sig'])) throw new \RuntimeException('Панель ответила непонятно: ' . mb_substr($raw, 0, 200));
        if (!Licence::store((string)$res['lic'], (string)$res['lic_sig'])) throw new \RuntimeException('Подпись лицензии не сходится — проверьте CONTROL_KEY в .env');
        self::note(['ok_at' => date('c'), 'error' => null]);
        if ($acks || $licOnly) return $res;
        $cmds = [];
        if (isset($res['cmds'], $res['cmds_sig']) && hash_equals(Licence::sign((string)$res['cmds'], $key), (string)$res['cmds_sig'])) {
            $cmds = json_decode((string)$res['cmds'], true) ?: [];
        }
        $done = [];
        foreach ($cmds as $c) $done[] = self::run($c);
        if ($done) self::ping($done);
        return $res;
    }

    /** Выполнить команду панели → ответ {id, ok, msg}. */
    private static function run(array $c): array
    {
        $id = (int)($c['id'] ?? 0);
        $d = is_array($c['data'] ?? null) ? $c['data'] : [];
        try {
            switch ((string)($c['kind'] ?? '')) {
                case 'backup':
                    $name = Backup::create('panel');
                    Audit::log('system', null, 'backup', 'Резервная копия по команде поставщика программы: ' . $name);
                    return ['id' => $id, 'ok' => true, 'msg' => 'Копия ' . $name];
                case 'user_create':
                    $role = (string)($d['role'] ?? '');
                    if (!isset(Auth::ROLES[$role]) || in_array($role,['dealer','worker','admin'],true)) throw new \RuntimeException('Недоступная роль');
                    Users::create(['name'=>$d['name'],'login'=>$d['login'],'role'=>$role], (string)$d['hash']);
                    return ['id'=>$id,'ok'=>true,'msg'=>'Добавлен сотрудник '.$d['login']];
                case 'user_password':
                    $uid=(int)($d['id']??0);
                    $hash=(string)($d['hash']??'');
                    $login=(string)($d['login']??'');
                    $role=(string)($d['before']??'');
                    if (!Licence::managed() || $uid<1 || !$login || !isset(Auth::ROLES[$role]) || $role==='dealer'
                        || !password_get_info($hash)['algo']) throw new \RuntimeException('Недопустимая команда выдачи пароля');
                    $q=Database::pdo()->prepare('UPDATE '.Database::table('users')
                        .' SET password_hash=?, must_change_password=1, failed=0, locked_until=NULL'
                        .' WHERE id=? AND login=? AND role=? AND active=1');
                    $q->execute([$hash,$uid,$login,$role]);
                    if ($q->rowCount()!==1) throw new \RuntimeException('Данные сотрудника изменились. Обновите список');
                    Audit::log('users',$uid,'update','Выдан временный пароль через панель владельца');
                    return ['id'=>$id,'ok'=>true,'msg'=>'Временный пароль установлен для '.$login];
                case 'user_edit':
                    $q=Database::pdo()->prepare('SELECT login,role FROM '.Database::table('users').' WHERE id=?');
                    $q->execute([(int)$d['id']]);
                    $row=$q->fetch();
                    if (!$row || $row['login']!==$d['login'] || $row['role']!==$d['before']) throw new \RuntimeException('Данные изменились. Обновите список сотрудников');
                    $patch=['active'=>(bool)$d['active']];
                    if (!in_array($row['role'],['worker','dealer','admin'],true) && $row['role']!==$d['role']) {
                        if (!isset(Auth::ROLES[$d['role']]) || in_array($d['role'],['worker','dealer','admin'],true)) throw new \RuntimeException('Недоступная роль');
                        $patch+=['role'=>$d['role'],'caps'=>null];
                    }
                    Users::update((int)$d['id'],$patch);
                    return ['id'=>$id,'ok'=>true,'msg'=>'Обновлён доступ '.$row['login']];
                case 'sync_version':
                    $target=(string)($d['sha']??'');
                    $r=Updater::apply($target);
                    if ((Updater::state()['sha']??'') !== $target) throw new \RuntimeException('Версия не установлена');
                    return ['id'=>$id,'ok'=>true,'msg'=>$r['message']];
                case 'update':
                    $r = Updater::manual() ? Updater::apply() : Updater::run(false);
                    return ['id' => $id, 'ok' => true, 'msg' => (string)($r['message'] ?? 'готово')];
                case 'reset_admin':
                    return ['id' => $id, 'ok' => true, 'msg' => self::resetAdmin((string)($d['login'] ?? ''), (string)($d['hash'] ?? ''), (string)($d['name'] ?? ''))];
                default:
                    return ['id' => $id, 'ok' => false, 'msg' => 'Команда не известна этой версии программы — обновите программу'];
            }
        } catch (\Throwable $e) {
            return ['id' => $id, 'ok' => false, 'msg' => mb_substr($e->getMessage(), 0, 400)];
        }
    }

    /** Новый пароль администратора (хеш — пароль панель не хранит): есть пользователь с таким логином — ему, нет — новый администратор. */
    public static function resetAdmin(string $login, string $hash, string $name): string
    {
        if (!preg_match('/^[\w.@-]{3,60}$/u', $login) || !str_starts_with($hash, '$')) throw new \RuntimeException('Неверные логин или пароль');
        $pdo = Database::pdo();
        $q = $pdo->prepare('SELECT id, role, active FROM ' . Database::table('users') . ' WHERE login = ?');
        $q->execute([$login]);
        $u = $q->fetch();
        if ($u && $u['role'] !== 'admin') throw new \RuntimeException('Этот логин занят сотрудником другой роли');
        if (!$u || !$u['active']) Licence::checkSeat('admin');
        if ($u) {
            $pdo->prepare('UPDATE ' . Database::table('users') . " SET password_hash = ?, must_change_password = 1, failed = 0, locked_until = NULL, active = 1, role = 'admin' WHERE id = ?")->execute([$hash, $u['id']]);
            Audit::log('users', (int)$u['id'], 'update', "Пароль администратора $login задан поставщиком программы");
            return "Пароль пользователя $login заменён" . ($u['role'] !== 'admin' ? ', роль — администратор' : '');
        }
        $pdo->prepare('INSERT INTO ' . Database::table('users') . " (login, name, role, password_hash, active, must_change_password) VALUES (?, ?, 'admin', ?, 1, 1)")
            ->execute([$login, $name !== '' ? mb_substr($name, 0, 120) : 'Администратор', $hash]);
        Audit::log('users', (int)$pdo->lastInsertId(), 'create', "Администратор $login создан поставщиком программы");
        return "Создан администратор $login";
    }

    /** Служебные сведения о копии (без заказов, клиентов и паролей). */
    public static function stats(): array
    {
        $out = ['base_path' => BASE_PATH, 'php' => PHP_VERSION, 'sapi' => PHP_SAPI, 'time' => date('c')];
        $try = function (string $k, callable $f) use (&$out) {
            try { $out[$k] = $f(); } catch (\Throwable $e) { $out[$k] = null; }
        };
        $try('version', fn() => Updater::localVersion()['version']);
        // Номер версии «1.0.0.2» и её дата (version.json) — панель показывает их вместо номера сборки
        $try('release', fn() => array_intersect_key(Updater::localVersion(), ['label' => 1, 'date' => 1]));
        $try('update', function () {
            $s = Updater::state();
            return ['sha' => isset($s['sha']) ? substr((string)$s['sha'], 0, 7) : null, 'error' => $s['error'] ?? null, 'at' => $s['updated_at'] ?? ($s['installed_at'] ?? null),
                'deployed_at' => isset($s['deployed_at']) ? date('Y-m-d H:i:s', (int)$s['deployed_at']) : null,
                'available' => $s['available'] ?? null, 'branch' => Updater::branch(), 'manual' => Updater::manual()];
        });
        $pdo = Database::pdo();
        $t = fn(string $n) => Database::table($n);
        if (Licence::managed()) {
            // 4 — копия показывает администратору фирмы разрешённое обновление и ставит его по кнопке (Licence::offer);
            // 5 — по сигналу панели сразу забирает лицензию (POST /link/poke)
            $out['owner_protocol']=5;
            $out['ui_release']=2;
            $out['site']=parse_url((string)Env::get('APP_URL'),PHP_URL_HOST);
            $try('staff',fn()=> $pdo->query('SELECT id,login,name,role,active FROM '.$t('users')." WHERE role <> 'dealer' ORDER BY name")->fetchAll());
            $try('profiles',fn()=> $pdo->query('SELECT code,name,brand,active FROM '.$t('systems').' ORDER BY brand,sort,id')->fetchAll());
        }
        $try('db_bytes', fn() => (int)$pdo->query("SELECT SUM(data_length + index_length) FROM information_schema.TABLES WHERE table_schema = DATABASE()")->fetchColumn());
        $try('users', fn() => ['active' => (int)$pdo->query('SELECT COUNT(*) FROM ' . $t('users') . ' WHERE active = 1')->fetchColumn(),
            'by_group' => Licence::used(), 'last_login' => $pdo->query('SELECT MAX(last_login_at) FROM ' . $t('users'))->fetchColumn() ?: null]);
        $try('orders', fn() => ['total' => (int)$pdo->query('SELECT COUNT(*) FROM ' . $t('orders'))->fetchColumn(),
            'month' => (int)$pdo->query('SELECT COUNT(*) FROM ' . $t('orders') . ' WHERE created_at >= NOW() - INTERVAL 30 DAY')->fetchColumn(),
            'last' => $pdo->query('SELECT MAX(created_at) FROM ' . $t('orders'))->fetchColumn() ?: null]);
        $try('backups', function () {
            $l = Backup::list();
            return ['count' => count($l), 'bytes' => array_sum(array_column($l, 'size')), 'last' => $l[0]['time'] ?? null];
        });
        $try('archive', fn() => OrderArchive::stats());
        $try('disk_free', fn() => @disk_free_space(BASE_PATH) ?: null);
        return $out;
    }

    /** POST (или GET без тела) с подписью; ответ — тело. */
    public static function http(string $url, ?string $body = null, array $headers = [], int $timeout = 20): string
    {
        $headers[] = 'Content-Type: application/json';
        if (function_exists('curl_init')) {
            $ch = curl_init($url);
            $o = [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => $timeout, CURLOPT_CONNECTTIMEOUT => 10, CURLOPT_USERAGENT => 'proplex-windows-control',
                CURLOPT_HTTPHEADER => $headers, CURLOPT_FOLLOWLOCATION => false];
            if ($body !== null) $o += [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $body];
            curl_setopt_array($ch, $o);
            if (PHP_OS_FAMILY === 'Windows' && defined('CURLSSLOPT_NATIVE_CA')) curl_setopt($ch, CURLOPT_SSL_OPTIONS, CURLSSLOPT_NATIVE_CA);
            $res = curl_exec($ch);
            $code = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
            $err = curl_error($ch);
            curl_close($ch);
            if ($res === false) throw new \RuntimeException('Нет связи: ' . $err);
            if ($code >= 400) {
                $j = json_decode((string)$res, true);
                throw new \RuntimeException("Ответ $code: " . (is_array($j) && isset($j['error']) ? $j['error'] : mb_substr((string)$res, 0, 200)));
            }
            return (string)$res;
        }
        $ctx = stream_context_create(['http' => ['method' => $body === null ? 'GET' : 'POST', 'header' => implode("\r\n", $headers), 'content' => $body ?? '',
            'timeout' => $timeout, 'ignore_errors' => true, 'user_agent' => 'proplex-windows-control', 'follow_location' => 0]]);
        $res = @file_get_contents($url, false, $ctx);
        if ($res === false) throw new \RuntimeException('Нет связи (нет curl, внешние адреса закрыты)');
        return $res;
    }

    // ---------------------------------------------------------------- панель ----------------------------------------------------------------

    /** Эта программа — панель копий (в .env CONTROL_PANEL=1). */
    public static function panel(): bool
    {
        $login = trim((string)Env::get('CONTROL_OWNERS',''));
        return (string)Env::get('CONTROL_PANEL','') === '1'
            && $login !== '' && !str_contains($login, ',')
            && !Env::get('CONTROL_URL') && !Env::get('CONTROL_KEY') && !Env::get('CONTROL_CODE')
            && rtrim((string)Env::get('APP_URL'), '/') === 'https://win.proplex.kz'
            && (PHP_SAPI === 'cli' || strtolower($_SERVER['HTTP_HOST'] ?? '') === 'win.proplex.kz')
            && is_file(__DIR__.'/Owner/Operations.php');
    }

    /** Вошедший — владелец: администратор с единственным явно указанным логином. */
    public static function owner(): bool
    {
        if (!self::panel()) return false;
        $u = Auth::user();
        if (!$u || ($u['role'] ?? '') !== 'admin' || !empty($u['legacy'])) return false;
        return hash_equals((string)Env::get('CONTROL_OWNERS'), (string)$u['login']);
    }

    public static function needOwner(): void
    {
        if (!self::panel()) throw new HttpException('Не найдено', 404);
        if (!self::owner()) throw new HttpException('Панель копий открыта только владельцу программы', 403);
    }

    /** Временный пароль: 12 символов без похожих (0/O, 1/l). */
    public static function tempPassword(): string
    {
        $abc = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        $s = '';
        for ($i = 0; $i < 12; $i++) $s .= $abc[random_int(0, strlen($abc) - 1)];
        return $s;
    }
}

