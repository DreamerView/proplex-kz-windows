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
final class Control
{
    public const STATUSES = ['new' => 'создаётся', 'active' => 'работает', 'suspended' => 'приостановлена', 'deleting' => 'удаляется', 'deleted' => 'удалена'];
    public const CHANNELS = ['release' => 'проверенные версии (release)', 'main' => 'сразу все версии (main)'];
    public const COPY_TASKS = ['backup' => 'резервная копия', 'update' => 'обновить программу', 'reset_admin' => 'новый пароль администратора'];
    public const SERVER_TASKS = ['create' => 'создать сайт фирмы', 'delete' => 'удалить сайт фирмы'];
    /** Копия сообщает о себе не чаще, сек. */
    private const EVERY = 300;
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

    /** Сообщить о себе; acks — ответы на выполненные команды. Команды из ответа выполняются (кроме ответа на acks). */
    public static function ping(array $acks = []): array
    {
        $key = (string)Env::get('CONTROL_KEY');
        $body = json_encode(['ts' => time(), 'stats' => $acks ? null : self::stats(), 'acks' => $acks], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $url = rtrim((string)Env::get('CONTROL_URL'), '/') . '/api/control/ping';
        $raw = self::http($url, $body, ['X-Pw-Copy: ' . Env::get('CONTROL_CODE'), 'X-Pw-Sign: ' . Licence::sign($body, $key)]);
        $res = json_decode($raw, true);
        if (!is_array($res) || !isset($res['lic'], $res['lic_sig'])) throw new \RuntimeException('Панель ответила непонятно: ' . mb_substr($raw, 0, 200));
        if (!Licence::store((string)$res['lic'], (string)$res['lic_sig'])) throw new \RuntimeException('Подпись лицензии не сходится — проверьте CONTROL_KEY в .env');
        self::note(['ok_at' => date('c'), 'error' => null]);
        if ($acks) return $res;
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
        $q = $pdo->prepare('SELECT id, role FROM ' . Database::table('users') . ' WHERE login = ?');
        $q->execute([$login]);
        $u = $q->fetch();
        if ($u) {
            $pdo->prepare('UPDATE ' . Database::table('users') . " SET password_hash = ?, active = 1, role = 'admin' WHERE id = ?")->execute([$hash, $u['id']]);
            Audit::log('users', (int)$u['id'], 'update', "Пароль администратора $login задан поставщиком программы");
            return "Пароль пользователя $login заменён" . ($u['role'] !== 'admin' ? ', роль — администратор' : '');
        }
        $pdo->prepare('INSERT INTO ' . Database::table('users') . " (login, name, role, password_hash, active) VALUES (?, ?, 'admin', ?, 1)")
            ->execute([$login, $name !== '' ? mb_substr($name, 0, 120) : 'Администратор', $hash]);
        Audit::log('users', (int)$pdo->lastInsertId(), 'create', "Администратор $login создан поставщиком программы");
        return "Создан администратор $login";
    }

    /** Служебные сведения о копии (без заказов, клиентов и сотрудников — только числа). */
    public static function stats(): array
    {
        $out = ['base_path' => BASE_PATH, 'php' => PHP_VERSION, 'sapi' => PHP_SAPI, 'time' => date('c')];
        $try = function (string $k, callable $f) use (&$out) {
            try { $out[$k] = $f(); } catch (\Throwable $e) { $out[$k] = null; }
        };
        $try('version', fn() => Updater::localVersion()['version']);
        $try('update', function () {
            $s = Updater::state();
            return ['sha' => isset($s['sha']) ? substr((string)$s['sha'], 0, 7) : null, 'error' => $s['error'] ?? null, 'at' => $s['updated_at'] ?? ($s['installed_at'] ?? null),
                'available' => $s['available'] ?? null, 'branch' => Updater::branch(), 'manual' => Updater::manual()];
        });
        $pdo = Database::pdo();
        $t = fn(string $n) => Database::table($n);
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
        return (string)Env::get('CONTROL_PANEL', '') === '1';
    }

    /** Вошедший — владелец: администратор и (если задан CONTROL_OWNERS) его логин в списке. */
    public static function owner(): bool
    {
        if (!self::panel()) return false;
        $u = Auth::user();
        if (!$u || ($u['role'] ?? '') !== 'admin' || !empty($u['legacy'])) return false;
        $list = array_filter(array_map('trim', explode(',', (string)Env::get('CONTROL_OWNERS', ''))));
        return !$list || in_array((string)$u['login'], $list, true);
    }

    public static function needOwner(): void
    {
        if (!self::panel()) throw new HttpException('Не найдено', 404);
        if (!self::owner()) throw new HttpException('Панель копий открыта только владельцу программы', 403);
    }

    private static function t(string $n): string
    {
        return Database::table($n);
    }

    /** Строка копии по id или коду. */
    public static function copy(int|string $key): array
    {
        $q = Database::pdo()->prepare('SELECT * FROM ' . self::t('ctl_copies') . (is_int($key) ? ' WHERE id = ?' : ' WHERE code = ?'));
        $q->execute([$key]);
        return $q->fetch() ?: throw new HttpException('Копия не найдена', 404);
    }

    /** Лицензия копии — строка JSON, которую копия проверит подписью. */
    public static function licence(array $c): string
    {
        $seats = json_decode((string)($c['seats'] ?? ''), true);
        $mods = json_decode((string)($c['modules'] ?? ''), true);
        return json_encode([
            'code' => $c['code'], 'firm' => $c['name'], 'plan' => (string)($c['plan'] ?? ''),
            'seats' => is_array($seats) ? $seats : (object)[], 'modules' => is_array($mods) ? $mods : (object)[],
            'paid_until' => $c['paid_until'] ?: null, 'grace_days' => (int)$c['grace_days'],
            'status' => $c['status'] === 'suspended' ? 'suspended' : 'active',
            'notice' => (string)($c['notice'] ?? ''), 'contact' => (string)Env::get('CONTROL_CONTACT', ''),
            'issued_at' => date('c'),
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    /** Тело запроса /control/ping как пришло (null — из php://input; стенд без веб-сервера подставляет своё). */
    public static ?string $raw = null;

    /** POST /control/ping — копия сообщает о себе (без входа; проверка — подпись ключом копии). */
    public static function receive(Request $r): array
    {
        if (!self::panel()) throw new HttpException('Не найдено', 404);
        $code = (string)($_SERVER['HTTP_X_PW_COPY'] ?? '');
        $sig = (string)($_SERVER['HTTP_X_PW_SIGN'] ?? '');
        $raw = self::$raw ?? (string)file_get_contents('php://input');
        if (!preg_match('/^[a-z0-9-]{2,40}$/', $code) || $sig === '') throw new HttpException('Нет подписи', 403);
        $q = Database::pdo()->prepare('SELECT * FROM ' . self::t('ctl_copies') . " WHERE code = ? AND status NOT IN ('deleted')");
        $q->execute([$code]);
        $c = $q->fetch();
        if (!$c || !hash_equals(Licence::sign($raw, (string)$c['secret']), $sig)) throw new HttpException('Подпись не сходится', 403);
        $in = json_decode($raw, true);
        if (!is_array($in) || abs(time() - (int)($in['ts'] ?? 0)) > 600) throw new HttpException('Часы копии и панели расходятся больше чем на 10 минут', 409);
        $pdo = Database::pdo();
        if (is_array($in['stats'] ?? null)) {
            $s = $in['stats'];
            $ver = trim(($s['version'] ? 'v' . $s['version'] : '') . ' ' . ($s['update']['sha'] ?? ''));
            $pdo->prepare('UPDATE ' . self::t('ctl_copies') . ' SET stats = ?, version = ?, update_error = ?, last_seen_at = NOW(),'
                . " docroot = COALESCE(docroot, ?), status = IF(status = 'new', 'active', status) WHERE id = ?")
                ->execute([json_encode($s, JSON_UNESCAPED_UNICODE), mb_substr($ver, 0, 80), !empty($s['update']['error']) ? 1 : 0,
                    is_string($s['base_path'] ?? null) ? mb_substr($s['base_path'], 0, 255) : null, $c['id']]);
        } else {
            $pdo->prepare('UPDATE ' . self::t('ctl_copies') . ' SET last_seen_at = NOW() WHERE id = ?')->execute([$c['id']]);
        }
        foreach (is_array($in['acks'] ?? null) ? $in['acks'] : [] as $a) {
            $pdo->prepare('UPDATE ' . self::t('ctl_tasks') . " SET status = ?, result = ?, finished_at = NOW() WHERE id = ? AND copy_id = ? AND runner = 'copy'")
                ->execute([!empty($a['ok']) ? 'done' : 'error', mb_substr((string)($a['msg'] ?? ''), 0, 2000), (int)($a['id'] ?? 0), $c['id']]);
        }
        $cmds = [];
        if (empty($in['acks'])) {
            $tq = $pdo->prepare('SELECT id, kind, payload FROM ' . self::t('ctl_tasks') . " WHERE copy_id = ? AND runner = 'copy' AND status = 'queued' ORDER BY id LIMIT 5");
            $tq->execute([$c['id']]);
            foreach ($tq->fetchAll() as $t) {
                $cmds[] = ['id' => (int)$t['id'], 'kind' => $t['kind'], 'data' => json_decode((string)$t['payload'], true) ?: []];
                $pdo->prepare('UPDATE ' . self::t('ctl_tasks') . " SET status = 'sent', started_at = NOW() WHERE id = ?")->execute([$t['id']]);
            }
        }
        $lic = self::licence(self::copy((int)$c['id']));
        $cj = json_encode($cmds, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        return ['lic' => $lic, 'lic_sig' => Licence::sign($lic, (string)$c['secret']), 'cmds' => $cj, 'cmds_sig' => Licence::sign($cj, (string)$c['secret'])];
    }

    /** Состояние оплаты строки копии: как его видит сама копия (Licence::state). */
    public static function payState(array $c): array
    {
        $paid = (string)($c['paid_until'] ?? '');
        $days = $paid !== '' ? Licence::daysTo($paid) : null;
        $grace = (int)$c['grace_days'];
        $mode = 'ok';
        if ($c['status'] === 'suspended') $mode = 'suspended';
        elseif ($days !== null && $days < -$grace) $mode = 'readonly';
        elseif ($days !== null && $days < 0) $mode = 'grace';
        elseif ($days !== null && $days <= Licence::WARN_DAYS) $mode = 'warn';
        return ['mode' => $mode, 'days_left' => $days];
    }

    /** Последние коммиты веток на GitHub (кэш 10 минут) — какая копия отстала. */
    public static function heads(): array
    {
        $f = BASE_PATH . '/storage/control-heads.json';
        $c = is_file($f) ? json_decode((string)file_get_contents($f), true) : null;
        if (is_array($c) && (int)($c['at'] ?? 0) > time() - 600) return $c['heads'];
        $heads = [];
        try {
            $body = self::http('https://github.com/' . Updater::repo() . '.git/info/refs?service=git-upload-pack');
            foreach (['main', 'release'] as $b) {
                if (preg_match('~([0-9a-f]{40}) refs/heads/' . $b . '(?=[\x00\s])~', $body, $m)) $heads[$b] = substr($m[1], 0, 7);
            }
        } catch (\Throwable $e) {
            return is_array($c) ? $c['heads'] : [];
        }
        @file_put_contents($f, json_encode(['at' => time(), 'heads' => $heads]));
        return $heads;
    }

    /** Скрипт сервера (bin/provision.php) давно не запускался — задачи сервера никто не выполнит. */
    public static function runner(): array
    {
        $at = (int)@filemtime(BASE_PATH . '/storage/.provision');
        return ['at' => $at ? date('Y-m-d H:i:s', $at) : null, 'alive' => $at > time() - 300];
    }

    /** Напоминания об оплате (из bin/cron.php главной программы, не чаще раза в час). */
    public static function remindAll(): void
    {
        if (!self::panel()) return;
        $f = BASE_PATH . '/storage/.ctl_remind';
        if ((int)@filemtime($f) > time() - 3600) return;
        @touch($f);
        try {
            $rows = Database::pdo()->query('SELECT * FROM ' . self::t('ctl_copies') . " WHERE status IN ('active', 'new') AND paid_until IS NOT NULL")->fetchAll();
        } catch (\Throwable $e) {
            return; // панель ещё не обновила базу (083)
        }
        foreach ($rows as $c) {
            $days = Licence::daysTo((string)$c['paid_until']);
            // За 10, 5, 3, 1 день и в последний день; после — раз в 3 дня, пока не оплатят (не дольше месяца)
            $kind = in_array($days, self::REMIND_AT, true) ? "d$days" : ($days < 0 && $days >= -30 && $days % 3 === 0 ? "late$days" : null);
            if ($kind === null) continue;
            $kind .= ':' . $c['paid_until'];
            $q = Database::pdo()->prepare('SELECT COUNT(*) FROM ' . self::t('ctl_reminders') . ' WHERE copy_id = ? AND kind = ?');
            $q->execute([$c['id'], $kind]);
            if ((int)$q->fetchColumn()) continue;
            self::remind($c, $kind, false);
        }
    }

    /** Напомнить фирме: письмо (если задан CONTROL_MAIL_FROM и почта фирмы) и запись в журнал. Плашка в программе фирмы — сама, по лицензии. */
    public static function remind(array $c, string $kind, bool $manual): array
    {
        $days = $c['paid_until'] ? Licence::daysTo((string)$c['paid_until']) : null;
        $when = $c['paid_until'] ? date('d.m.Y', strtotime((string)$c['paid_until'])) : '';
        $text = $days === null ? 'Напоминаем об оплате программы Proplex Windows.'
            : ($days >= 0 ? "Программа Proplex Windows оплачена до $when — осталось дней: $days. Пожалуйста, продлите оплату заранее."
                : "Оплата программы Proplex Windows закончилась $when. Программа перейдёт в режим «только просмотр» через "
                    . max(0, (int)$c['grace_days'] + $days + 1) . ' дн. Пожалуйста, оплатите.');
        if ((float)$c['fee'] > 0) $text .= "\nСумма в месяц: " . number_format((float)$c['fee'], 0, ',', ' ') . ' ' . $c['currency'] . '.';
        if (($contact = (string)Env::get('CONTROL_CONTACT', '')) !== '') $text .= "\nПо вопросам оплаты: $contact.";
        $channel = 'list';
        $from = (string)Env::get('CONTROL_MAIL_FROM', '');
        $to = trim((string)($c['contact_email'] ?? ''));
        if ($from !== '' && filter_var($to, FILTER_VALIDATE_EMAIL)) {
            $ok = @mail($to, mb_encode_mimeheader('Оплата программы Proplex Windows', 'UTF-8'), $text,
                "From: $from\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit");
            $channel = $ok ? 'email' : 'email_fail';
        }
        Database::pdo()->prepare('INSERT INTO ' . self::t('ctl_reminders') . ' (copy_id, kind, channel, note, sent_at) VALUES (?, ?, ?, ?, NOW())')
            ->execute([$c['id'], mb_substr(($manual ? 'manual:' : '') . $kind, 0, 40), $channel, mb_substr($text, 0, 500)]);
        return ['channel' => $channel, 'text' => $text];
    }

    /** Поставить задачу (копии — придёт с её следующим сообщением; серверу — выполнит bin/provision.php). */
    public static function task(?int $copyId, string $runner, string $kind, array $payload = []): int
    {
        Database::pdo()->prepare('INSERT INTO ' . self::t('ctl_tasks') . " (copy_id, runner, kind, payload, status, created_by, created_at) VALUES (?, ?, ?, ?, 'queued', ?, NOW())")
            ->execute([$copyId, $runner, $kind, json_encode($payload, JSON_UNESCAPED_UNICODE), mb_substr((string)(Auth::user()['name'] ?? 'сервер'), 0, 120)]);
        return (int)Database::pdo()->lastInsertId();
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
