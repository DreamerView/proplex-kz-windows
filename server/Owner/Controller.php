<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Audit;
use App\Auth;
use App\Control;
use App\Database;
use App\Env;
use App\HttpException;
use App\Licence;
use App\Request;

/**
 * Панель копий (только владелец главной программы, docs/ПАНЕЛЬ-КОПИЙ.md): фирмы, лицензии и места, оплата и напоминания,
 * версии и состояние копий, команды копиям, создание и удаление сайтов фирм (задачи для bin/provision.php).
 */
final class ControlController
{
    private const TASKS = Control::COPY_TASKS + ['user_password'=>'выдать временный пароль'];

    private static function t(string $n): string
    {
        return Database::table($n);
    }

    /** Копия сообщает о себе (без входа, подпись ключом копии). */
    public static function ping(Request $r): array
    {
        return Control::receive($r);
    }

    /** Проверять именно установленный пакет, а не случайный файл, оставшийся на сервере. */
    private static function compatibleBuild(): ?string
    {
        $state = \App\Updater::state();
        $sha = $state['sha'] ?? '';
        $migration = '200_owner_password_change.sql';
        $required = ['database/migrations/' . $migration, 'server/Auth.php', 'server/Users.php',
            'server/Controllers/SystemController.php', 'server/Control.php', 'client/js/router.js',
            'client/js/views/LoginView.js', 'client/js/api.js', 'api/index.php'];
        if (!is_string($sha) || !preg_match('/^[0-9a-f]{40}$/D', $sha) || !empty($state['progress'])
            || !is_array($state['files'] ?? null) || array_diff($required, $state['files'])) return null;
        foreach ($required as $file) if (!is_file(BASE_PATH . '/' . $file)) return null;
        try {
            $pdo = Database::pdo();
            $q = $pdo->prepare('SELECT 1 FROM ' . self::t('schema_migrations') . ' WHERE name = ?');
            $q->execute([$migration]);
            if (!$q->fetchColumn()) return null;
            $pdo->query('SELECT must_change_password FROM ' . self::t('users') . ' WHERE 1=0');
        } catch (\PDOException $e) {
            return null;
        }
        return $sha;
    }

    /** Список копий со сводкой. */
    public static function index(): array
    {
        Control::needOwner();
        $heads = Control::heads();
        $rows = Database::pdo()->query('SELECT * FROM ' . self::t('ctl_copies') . " WHERE status <> 'deleted' ORDER BY name")->fetchAll();
        $offers = self::offersByCopy();
        $out = array_map(fn($c) => self::row($c, $heads) + ['offer' => $offers[(int)$c['id']]['active'] ?? null, 'offer_last' => $offers[(int)$c['id']]['last'] ?? null], $rows);
        $sum = ['copies' => count($out), 'online' => 0, 'late' => 0, 'soon' => 0, 'fee' => 0.0, 'readonly' => 0, 'suspended' => 0];
        foreach ($out as $c) {
            $sum['online'] += $c['online'] ? 1 : 0;
            $sum['late'] += in_array($c['pay']['mode'], ['grace', 'readonly'], true) ? 1 : 0;
            $sum['soon'] += $c['pay']['mode'] === 'warn' ? 1 : 0;
            $sum['readonly'] += $c['pay']['mode'] === 'readonly' ? 1 : 0;
            $sum['suspended'] += $c['status'] === 'suspended' ? 1 : 0;
            $sum['fee'] += $c['status'] !== 'deleted' ? (float)$c['fee'] : 0;
        }
        $tasks = Database::pdo()->query('SELECT t.id, t.copy_id, t.runner, t.kind, t.status, t.result, t.created_by, t.created_at, t.finished_at, c.name copy_name FROM '
            . self::t('ctl_tasks') . ' t LEFT JOIN ' . self::t('ctl_copies') . ' c ON c.id = t.copy_id ORDER BY t.id DESC LIMIT 30')->fetchAll();
        return ['data' => $out, 'summary' => $sum, 'heads' => $heads, 'provision'=>(string)Env::get('CONTROL_PROVISION')==='1', 'runner' => Control::runner(), 'tasks' => array_map(self::task(...), $tasks),
            'self' => ['name' => (string)(CrmController::setting('company_name') ?: 'Эта программа'), 'stats' => Control::stats(), 'channel' => \App\Updater::branch()],
            'groups' => array_map(fn($g, $k) => ['g' => $k, 't' => $g[0]], Licence::GROUPS, array_keys(Licence::GROUPS)),
            'supports_password_change'=>self::compatibleBuild() !== null,
            // Версия, которую можно разрешить фирмам: установленная здесь (и ранее разрешённые — выдать её же другим фирмам)
            'release'=>self::release(), 'offer_versions'=>self::offerVersions(),
            'profiles'=>Database::pdo()->query('SELECT code,name,brand FROM '.self::t('systems').' WHERE active=1 ORDER BY brand,name')->fetchAll(),
            'hw_brands'=>self::hwBrands(),
            'permissions'=>Auth::CAPS, 'roles'=>array_map(fn($x)=>$x[0],Auth::ROLES),
            'sites'=>array_values(preg_grep('/^[a-z0-9-]{2,40}$/D',array_map('trim',explode(',',(string)Env::get('CONTROL_SITES',''))))),
            'statuses' => Control::STATUSES, 'channels' => Control::CHANNELS, 'copy_tasks' => self::TASKS,
            'domain' => (string)Env::get('CONTROL_DOMAIN', ''), 'mail' => (string)Env::get('CONTROL_MAIL_FROM', '') !== ''];
    }

    /** Бренды фурнитуры этой программы (наборы ПВХ и комплекты алюминия) — список для ограничения фирмам. */
    private static function hwBrands(): array
    {
        $out = [];
        foreach (['SELECT name FROM ' . self::t('brands') . " WHERE kind = 'hardware'", 'SELECT DISTINCT brand FROM ' . self::t('hw_kits')] as $sql) {
            try {
                foreach (Database::pdo()->query($sql)->fetchAll(\PDO::FETCH_COLUMN) as $n) {
                    $n = trim((string)$n);
                    if ($n !== '') $out[mb_strtolower($n)] ??= $n;
                }
            } catch (\PDOException) {
                // таблицы ещё нет
            }
        }
        ksort($out);
        return array_values($out);
    }

    private static function task(array $t): array
    {
        $t['title'] = self::TASKS[$t['kind']] ?? Control::SERVER_TASKS[$t['kind']] ?? $t['kind'];
        return $t;
    }

    /** Строка копии для списка (без ключа). */
    private static function row(array $c, array $heads): array
    {
        $s = json_decode((string)($c['stats'] ?? ''), true) ?: [];
        $seats = json_decode((string)($c['seats'] ?? ''), true) ?: [];
        $sha = $s['update']['sha'] ?? null;
        $head = $heads[$c['channel']] ?? null;
        return [
            'id' => (int)$c['id'], 'code' => $c['code'], 'name' => $c['name'], 'domain' => $c['domain'], 'channel' => $c['channel'], 'status' => $c['status'],
            'plan' => $c['plan'], 'seats' => $seats, 'modules' => json_decode((string)($c['modules'] ?? ''), true) ?: [],
            'fee' => (float)$c['fee'], 'currency' => $c['currency'], 'paid_until' => $c['paid_until'], 'grace_days' => (int)$c['grace_days'], 'notice' => $c['notice'],
            'contact_name' => $c['contact_name'], 'contact_phone' => $c['contact_phone'], 'contact_email' => $c['contact_email'], 'note' => $c['note'],
            'docroot' => $c['docroot'], 'db_name' => $c['db_name'], 'version' => $s['version'] ?? null, 'ui_release'=>(int)($s['ui_release']??1), 'sha' => $sha,
            'label' => is_string($s['release']['label'] ?? null) ? $s['release']['label'] : null, 'released' => is_string($s['release']['date'] ?? null) ? $s['release']['date'] : null,
            'deployed_at' => $s['update']['deployed_at'] ?? null, 'protocol' => (int)($s['owner_protocol'] ?? 0),
            'site_ok' => ($s['site'] ?? '') === $c['domain'],
            'behind' => $sha && $head ? $sha !== $head : null, 'manual' => $s['update']['manual'] ?? null, 'update_error' => (bool)$c['update_error'],
            'update_msg' => $s['update']['error'] ?? null, 'available' => $s['update']['available'] ?? null,
            'last_seen_at' => $c['last_seen_at'], 'online' => $c['last_seen_at'] && strtotime((string)$c['last_seen_at']) > time() - 900,
            'used' => $s['users']['by_group'] ?? null, 'users' => $s['users']['active'] ?? null, 'last_login' => $s['users']['last_login'] ?? null,
            'db_bytes' => $s['db_bytes'] ?? null, 'orders' => $s['orders'] ?? null, 'backups' => $s['backups'] ?? null, 'archive' => $s['archive'] ?? null,
            'disk_free' => $s['disk_free'] ?? null, 'php' => $s['php'] ?? null,
            'pay' => Control::payState($c), 'created_at' => $c['created_at'],
        ];
    }

    /** Карточка копии: оплаты, задачи, напоминания, строки для .env копии. */
    public static function show(Request $r, array $p): array
    {
        Control::needOwner();
        $c = Control::copy((int)$p['id']);
        $id = (int)$c['id'];
        if (isset($r->query['task_status'])) {
            $s=Database::pdo()->prepare('SELECT status FROM '.self::t('ctl_tasks').' WHERE copy_id=? AND id=?');
            $s->execute([$id,(int)$r->query['task_status']]);
            return ['data'=>['status'=>$s->fetchColumn() ?: null]];
        }
        $q = fn(string $sql) => (function () use ($sql, $id) {
            $s = Database::pdo()->prepare($sql);
            $s->execute([$id]);
            return $s->fetchAll();
        })();
        $stats=json_decode((string)$c['stats'],true) ?: [];
        $offers = self::offersByCopy($id);
        return ['data' => ['offer' => $offers[$id]['active'] ?? null, 'offers' => $offers[$id]['all'] ?? []] + self::row($c, Control::heads()) + [
            'staff'=>$stats['staff']??null, 'profiles'=>$stats['profiles']??null,
            'payments' => $q('SELECT * FROM ' . self::t('ctl_payments') . ' WHERE copy_id = ? ORDER BY paid_on DESC, id DESC'),
            'tasks' => array_map(self::task(...), $q('SELECT id, runner, kind, status, result, created_by, created_at, started_at, finished_at FROM ' . self::t('ctl_tasks') . ' WHERE copy_id = ? ORDER BY id DESC LIMIT 30')),
            'reminders' => $q('SELECT kind, channel, note, sent_at FROM ' . self::t('ctl_reminders') . ' WHERE copy_id = ? ORDER BY id DESC LIMIT 30'),
            'env' => self::env($c),
        ]];
    }

    /** Строки для .env копии: подключить её к панели. */
    private static function env(array $c): string
    {
        $url = rtrim((string)(Env::get('CONTROL_SELF_URL') ?: Env::get('APP_URL', '')), '/');
        return "CONTROL_URL=$url\nCONTROL_CODE={$c['code']}\nCONTROL_KEY={$c['secret']}\nUPDATE_BRANCH={$c['channel']}\nUPDATE_AUTO=0\nCONTROL_PANEL=0";
    }

    /** Поля копии из запроса (create — все обязательные). */
    private static function fields(array $in, bool $create, ?int $id = null): array
    {
        $d = [];
        $err = [];
        if ($create) {
            $code = strtolower(trim((string)($in['code'] ?? '')));
            if (!preg_match('/^[a-z0-9]([a-z0-9-]{0,28}[a-z0-9])?$/', $code)) $err['code'] = 'Код: латинские буквы, цифры и дефис, 1–30 символов';
            else {
                $q = Database::pdo()->prepare('SELECT COUNT(*) FROM ' . self::t('ctl_copies') . ' WHERE code = ?');
                $q->execute([$code]);
                if ($q->fetchColumn()) $err['code'] = 'Такой код уже есть';
            }
            $d['code'] = $code;
        }
        if ($create || array_key_exists('name', $in)) {
            $n = trim((string)($in['name'] ?? ''));
            if ($n === '') $err['name'] = 'Укажите фирму';
            $d['name'] = mb_substr($n, 0, 160);
        }
        if ($create || array_key_exists('domain', $in)) {
            $dm = strtolower(trim((string)($in['domain'] ?? '')));
            $dm = preg_replace('~^https?://|/.*$~', '', $dm);
            if ($dm !== '' && !preg_match('/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/', $dm)) $err['domain'] = 'Адрес вида firma.proplex.kz';
            if ($dm === '' || $dm === 'win.proplex.kz') $err['domain']='Укажите отдельный сайт фирмы';
            $q=Database::pdo()->prepare('SELECT COUNT(*) FROM '.self::t('ctl_copies')." WHERE domain=? AND id<>? AND status<>'deleted'");
            $q->execute([$dm,$id??0]);
            if ($q->fetchColumn()) $err['domain']='Этот сайт уже подключён';
            $d['domain'] = $dm ?: null;
        }
        if (array_key_exists('channel', $in)) {
            if (!isset(Control::CHANNELS[$in['channel']])) $err['channel'] = 'Ветка: release или main';
            $d['channel'] = (string)$in['channel'];
        }
        if (array_key_exists('status', $in) && !$create) {
            if (!in_array($in['status'], ['active', 'suspended'], true)) $err['status'] = 'Работает или приостановлена';
            $d['status'] = (string)$in['status'];
        }
        if (array_key_exists('seats', $in)) {
            $s = [];
            foreach (array_keys(Licence::GROUPS) as $g) {
                $v = $in['seats'][$g] ?? null;
                if ($v === null || $v === '') continue;
                if (!is_numeric($v) || (int)$v < 0 || (int)$v > 9999) $err["seats.$g"] = 'Мест: число от 0';
                $s[$g] = (int)$v;
            }
            $d['seats'] = json_encode((object)$s);
        }
        if (array_key_exists('modules', $in)) {
            $m=(array)$in['modules'];
            $mods=['shop'=>!empty($m['shop'])];
            $deny=$m['deny']??[];
            if (!is_array($deny) || array_diff($deny,array_keys(Auth::CAPS))) throw new HttpException('Проверьте список прав',422);
            $mods['deny']=array_values(array_unique($deny));
            $mods['strict_expiry'] = !empty($m['strict_expiry']);
            if (isset($m['systems'])) {
                $codes=$m['systems'];
                if (!is_array($codes) || count($codes)>1000) throw new HttpException('Проверьте список систем',422);
                foreach ($codes as $code) if (!is_string($code) || $code==='' || strlen($code)>160) throw new HttpException('Проверьте код системы',422);
                $mods['systems']=array_values(array_unique($codes));
            }
            // Разрешённые бренды фурнитуры (нет ключа — все); пустой список запрещает все бренды, кроме наборов без бренда
            if (isset($m['hw_brands'])) {
                $hb=$m['hw_brands'];
                if (!is_array($hb) || count($hb)>300) throw new HttpException('Проверьте список фурнитуры',422);
                foreach ($hb as $x) if (!is_string($x) || trim($x)==='' || mb_strlen($x)>120) throw new HttpException('Проверьте бренд фурнитуры',422);
                $mods['hw_brands']=array_values(array_unique(array_map('trim',$hb)));
            }
            $d['modules']=json_encode($mods, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
        }
        foreach (['plan' => 80, 'notice' => 500, 'contact_name' => 120, 'contact_phone' => 40, 'note' => 5000, 'docroot' => 255, 'db_name' => 64] as $k => $len) {
            if (array_key_exists($k, $in)) $d[$k] = mb_substr(trim((string)$in[$k]), 0, $len) ?: null;
        }
        if (array_key_exists('contact_email', $in)) {
            $e = trim((string)$in['contact_email']);
            if ($e !== '' && !filter_var($e, FILTER_VALIDATE_EMAIL)) $err['contact_email'] = 'Почта указана неверно';
            $d['contact_email'] = $e ?: null;
        }
        if (array_key_exists('fee', $in)) {
            if (!is_numeric($in['fee'] ?: 0) || (float)$in['fee'] < 0) $err['fee'] = 'Сумма — число';
            $d['fee'] = round((float)($in['fee'] ?: 0), 2);
        }
        if (array_key_exists('currency', $in)) $d['currency'] = mb_substr(trim((string)$in['currency']), 0, 8) ?: '₸';
        if (array_key_exists('paid_until', $in)) {
            $v = trim((string)$in['paid_until']);
            if ($v !== '' && !CrmController::isDate($v)) $err['paid_until'] = 'Дата ГГГГ-ММ-ДД';
            $d['paid_until'] = $v ?: null;
        }
        if (array_key_exists('grace_days', $in)) $d['grace_days'] = max(0, min(90, (int)$in['grace_days']));
        if ($err) throw new HttpException('Проверьте поля', 422, $err);
        return $d;
    }

    /**
     * Новая копия. provision — создать сайт на сервере (задача для bin/provision.php): нужен адрес и первый администратор;
     * его временный пароль показывается один раз (в базе панели — только хеш). Без provision — запись для уже
     * существующей копии: в её .env добавить строки из карточки.
     */
    public static function store(Request $r): array
    {
        Control::needOwner();
        $in = $r->json();
        $d = self::fields($in, true);
        if (empty($d['paid_until']) || $d['paid_until'] < date('Y-m-d')) throw new HttpException('Укажите срок лицензии не раньше сегодняшнего дня', 422);
        if (strlen($d['code']) < 2 || $d['domain'] !== $d['code'].'.proplex.kz' || $d['code'] === 'win')
            throw new HttpException('Укажите отдельный поддомен компании в proplex.kz', 422);
        if (empty($in['modules']['strict_expiry'])) throw new HttpException('Для новой фирмы укажите ограниченный срок действия',422);
        if (empty($in['all_systems'])) {
            $codes = $in['modules']['systems'] ?? [];
            $active = Database::pdo()->query('SELECT code FROM '.self::t('systems').' WHERE active=1')->fetchAll(\PDO::FETCH_COLUMN);
            if (!$codes || array_diff($codes, $active)) throw new HttpException('Выберите действующие профильные системы', 422);
        }
        if (!isset($d['modules'])) throw new HttpException('Укажите параметры лицензии', 422);
        if (!empty($in['issue_admin']) && (int)($in['seats']['admin'] ?? 1) === 0 && ($in['seats']['admin'] ?? null) !== '')
            throw new HttpException('Предусмотрите место для первого администратора', 422);
        $d['secret'] = bin2hex(random_bytes(32));
        $d['status'] = !empty($in['blocked']) ? 'suspended' : 'new';
        $d['channel'] ??= 'release';
        $prov = !empty($in['provision']);
        if ($prov && (string)Env::get('CONTROL_PROVISION')!=='1') throw new HttpException('Создание сайтов отключено',403);
        $err = [];
        if ($prov || !empty($in['issue_admin'])) {
            if (!$d['domain']) $err['domain'] = 'Для сайта на сервере нужен адрес';
            $login = trim((string)($in['admin_login'] ?? ''));
            if (!preg_match('/^[\w.@-]{3,60}$/u', $login)) $err['admin_login'] = 'Логин администратора фирмы: 3–60 символов';
            if ($err) throw new HttpException('Проверьте поля', 422, $err);
            if ($prov) $d['db_name'] = substr('pw_' . str_replace('-', '_', $d['code']), 0, 32);
        }
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $cols = array_keys($d);
            Database::pdo()->prepare('INSERT INTO ' . self::t('ctl_copies') . ' (`' . implode('`,`', $cols) . '`) VALUES (' . implode(',', array_fill(0, count($cols), '?')) . ')')
                ->execute(array_values($d));
            $id = (int)Database::pdo()->lastInsertId();
            Audit::log('ctl_copies', $id, 'create', 'Панель копий: новая копия ' . $d['name'] . ' (' . $d['code'] . ')');
            $res = ['id' => $id];
            if ($prov) {
                $pass = Control::tempPassword();
                $res['task']=Control::task($id, 'server', 'create', ['domain' => $d['domain'], 'db_name' => $d['db_name'], 'channel' => $d['channel'],
                    'admin_login' => $login, 'admin_name' => mb_substr(trim((string)($in['admin_name'] ?? '')) ?: 'Администратор', 0, 120),
                    'admin_hash' => password_hash($pass, PASSWORD_DEFAULT)]);
                $res['admin'] = ['login' => $login, 'password' => $pass];
            }
            if (!$prov && !empty($in['issue_admin'])) {
                $pass = Control::tempPassword();
                $res['task']=Control::task($id, 'copy', 'reset_admin', ['login'=>$login,'name'=>mb_substr(trim((string)($in['admin_name']??'')) ?: 'Администратор',0,120),'hash'=>password_hash($pass,PASSWORD_DEFAULT)]);
                $res['admin']=['login'=>$login,'password'=>$pass];
            }
            $pdo->commit();
            if (isset($res['admin']) && !headers_sent()) header('Cache-Control: private, no-store');
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
        return $res;
    }

    public static function update(Request $r, array $p): array
    {
        Control::needOwner();
        $c = Control::copy((int)$p['id']);
        $d = self::fields($r->json(), false, (int)$c['id']);
        if (isset($d['domain']) && $d['domain'] !== $c['domain']) throw new HttpException('Сайт уже связан с компанией', 409);
        $effective = json_decode((string)($d['modules'] ?? $c['modules'] ?? ''), true);
        if (!empty($effective['strict_expiry']) && !(array_key_exists('paid_until',$d) ? $d['paid_until'] : $c['paid_until']))
            throw new HttpException('Укажите срок лицензии',422);
        if (!$d) return ['ok' => true];
        if (in_array($c['status'], ['deleting', 'deleted'], true)) throw new HttpException('Копия удаляется', 409);
        Database::pdo()->prepare('UPDATE ' . self::t('ctl_copies') . ' SET ' . implode(', ', array_map(fn($k) => "`$k` = ?", array_keys($d))) . ' WHERE id = ?')
            ->execute([...array_values($d), $c['id']]);
        $what = implode(', ', array_keys($d));
        Audit::log('ctl_copies', (int)$c['id'], 'update', 'Панель копий: ' . $c['name'] . " — $what" . (isset($d['status']) ? ' (' . (Control::STATUSES[$d['status']] ?? $d['status']) . ')' : ''));
        return ['ok' => true];
    }

    /** Оплата: сумма и на сколько месяцев; «оплачено до» продлевается от прежней даты (или от сегодня, если она прошла). */
    public static function addPayment(Request $r, array $p): array
    {
        Control::needOwner();
        $c = Control::copy((int)$p['id']);
        $in = $r->json();
        $on = trim((string)($in['paid_on'] ?? date('Y-m-d')));
        $amount = (float)($in['amount'] ?? 0);
        $months = max(0, min(36, (int)($in['months'] ?? 0)));
        $err = [];
        if (!CrmController::isDate($on)) $err['paid_on'] = 'Дата ГГГГ-ММ-ДД';
        if ($amount <= 0 || !CrmController::isMoney($amount)) $err['amount'] = 'Сумма больше нуля';
        if ($err) throw new HttpException('Проверьте поля', 422, $err);
        $to = $c['paid_until'];
        if ($months > 0) {
            $from = $c['paid_until'] && $c['paid_until'] >= date('Y-m-d') ? (string)$c['paid_until'] : date('Y-m-d', strtotime('-1 day'));
            $to = (new \DateTimeImmutable($from))->modify("+$months months")->format('Y-m-d');
            Database::pdo()->prepare('UPDATE ' . self::t('ctl_copies') . ' SET paid_until = ? WHERE id = ?')->execute([$to, $c['id']]);
        }
        Database::pdo()->prepare('INSERT INTO ' . self::t('ctl_payments') . ' (copy_id, paid_on, amount, months, period_to, note, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)')
            ->execute([$c['id'], $on, round($amount, 2), $months, $to, mb_substr(trim((string)($in['note'] ?? '')), 0, 255) ?: null, Auth::user()['name'] ?? null]);
        Audit::log('ctl_copies', (int)$c['id'], 'update', 'Панель копий: оплата ' . $c['name'] . ' ' . number_format($amount, 0, ',', ' ') . ($months ? " за $months мес., оплачено до $to" : ''));
        return ['paid_until' => $to];
    }

    public static function destroyPayment(Request $r, array $p): array
    {
        Control::needOwner();
        $q = Database::pdo()->prepare('SELECT * FROM ' . self::t('ctl_payments') . ' WHERE id = ?');
        $q->execute([(int)$p['id']]);
        $pay = $q->fetch() ?: throw new HttpException('Оплата не найдена', 404);
        Database::pdo()->prepare('DELETE FROM ' . self::t('ctl_payments') . ' WHERE id = ?')->execute([$pay['id']]);
        Audit::log('ctl_copies', (int)$pay['copy_id'], 'update', 'Панель копий: удалена запись об оплате ' . $pay['amount'] . ' от ' . $pay['paid_on'] . ' («оплачено до» не изменено)');
        return ['ok' => true];
    }

    /** Команда копии: резервная копия, обновление, новый пароль администратора (пароль — в ответе один раз). */
    public static function command(Request $r, array $p): array
    {
        Control::needOwner();
        $c = Control::copy((int)$p['id']);
        $in = $r->json();
        $kind = (string)($in['kind'] ?? '');
        if (!isset(self::TASKS[$kind])) throw new HttpException('Неизвестная команда', 422);
        if (in_array($c['status'], ['deleting', 'deleted'], true)) throw new HttpException('Копия удаляется', 409);
        $payload = [];
        $res = [];
        $stats=json_decode((string)$c['stats'], true) ?: [];
        if (in_array($kind,['sync_version','user_create','user_edit'],true) && empty($stats['owner_protocol']))
            throw new HttpException('Сначала подключите обновлённую копию и дождитесь связи',409);
        if ($kind==='user_create' && (int)($stats['owner_protocol'] ?? 0)<2)
            throw new HttpException('Сначала обновите копию для обязательной смены пароля',409);
        if ($kind === 'update' && !empty($stats['owner_protocol']))
            throw new HttpException('Для подключённой фирмы выберите установленную версию WIN.',409);
        if ($kind === 'sync_version') {
            if (($stats['site'] ?? '') !== $c['domain'])
                throw new HttpException('Дождитесь подтверждения адреса фирмы.',409);
            $sha = self::compatibleBuild();
            if ($sha === null)
                throw new HttpException('Сборка WIN или обновление базы для смены временного пароля ещё не готовы.',409);
            if (($in['sha'] ?? '') !== substr($sha, 0, 7))
                throw new HttpException('Сборка WIN изменилась. Обновите список и подтвердите версию заново.',409);
            $payload=['sha'=>$sha];
        }
        if ($kind==='user_password') {
            if ((int)($stats['owner_protocol']??0)<3 || ($stats['site']??'')!==$c['domain'] || !is_array($stats['staff']??null))
                throw new HttpException('Обновите сайт компании и дождитесь связи с WIN',409);
            $uid=(int)($in['id']??0);
            $login=(string)($in['login']??'');
            $before=(string)($in['before']??'');
            $match=false;
            foreach ($stats['staff'] as $row) {
                if ((int)$row['id']===$uid && $row['login']===$login && $row['role']===$before && (int)$row['active']===1) $match=true;
            }
            if (!$match || $uid<1 || !isset(Auth::ROLES[$before]) || $before==='dealer')
                throw new HttpException('Обновите список и выберите действующего сотрудника',409);
            $pass=Control::tempPassword();
            $payload=['id'=>$uid,'login'=>$login,'before'=>$before,'hash'=>password_hash($pass,PASSWORD_DEFAULT)];
            $res['account']=['login'=>$login,'password'=>$pass];
        }
        if ($kind==='user_create' || $kind==='user_edit') {
            $login=trim((string)($in['login']??''));
            $role=(string)($in['role']??'');
            $roles=array_diff(array_keys(Auth::ROLES),['worker','dealer','admin']);
            if (!is_array($stats['staff']??null)) throw new HttpException('Нет актуального списка сотрудников',409);
            $found=null;
            foreach ($stats['staff'] as $row) if (mb_strtolower($row['login'])===mb_strtolower($login)) $found=$row;
            if ($kind==='user_create') {
                if ($found) throw new HttpException('Этот логин уже занят',409);
                $name=trim((string)($in['name']??''));
                if (!preg_match('/^[\w.@-]{3,60}$/u',$login) || $name==='' || mb_strlen($name)>120 || !in_array($role,$roles,true))
                    throw new HttpException('Укажите имя, роль и логин от 3 до 60 символов',422);
                $pass=Control::tempPassword();
                $payload=compact('login','role','name')+['hash'=>password_hash($pass,PASSWORD_DEFAULT)];
                $res['account']=['login'=>$login,'password'=>$pass];
            } else {
                if (!$found || (int)$found['id']!==(int)($in['id']??0) || !is_bool($in['active']??null)) throw new HttpException('Обновите список сотрудников',409);
                if ($role!==$found['role'] && (!in_array($role,$roles,true) || !in_array($found['role'],$roles,true))) throw new HttpException('Неверная роль',422);
                if (!$in['active'] && $found['role']==='admin' && $found['active']
                    && count(array_filter($stats['staff'],static fn($u)=>$u['role']==='admin' && $u['active'])) < 2)
                    throw new HttpException('Сначала назначьте второго администратора или приостановите лицензию компании',409);
                $payload=['id'=>(int)$found['id'],'login'=>$found['login'],'before'=>$found['role'],'role'=>$role,'active'=>$in['active']];
            }
        }
        if ($kind === 'reset_admin') {
            if ((int)($stats['owner_protocol'] ?? 0) < 2) throw new HttpException('Сначала обновите копию для обязательной смены пароля',409);
            $login = trim((string)($in['login'] ?? ''));
            if (!preg_match('/^[\w.@-]{3,60}$/u', $login)) throw new HttpException('Проверьте поля', 422, ['login' => 'Логин: 3–60 символов']);
            $pass = Control::tempPassword();
            $payload = ['login' => $login, 'hash' => password_hash($pass, PASSWORD_DEFAULT), 'name' => mb_substr(trim((string)($in['name'] ?? '')), 0, 120)];
            $res['admin'] = ['login' => $login, 'password' => $pass];
        }
        if (isset($res['account']) || isset($res['admin'])) {
            $db=Database::pdo();
            $db->beginTransaction();
            try {
                $lock=$db->getAttribute(\PDO::ATTR_DRIVER_NAME)==='mysql'?' FOR UPDATE':'';
                $db->prepare('SELECT id FROM '.self::t('ctl_copies').' WHERE id=?'.$lock)->execute([$c['id']]);
                $pending=$db->prepare('SELECT payload FROM '.self::t('ctl_tasks')
                    ." WHERE copy_id=? AND status IN ('queued','sent','running') AND kind IN ('user_password','reset_admin','user_create')");
                $pending->execute([$c['id']]);
                foreach ($pending->fetchAll() as $task) {
                    $other=json_decode($task['payload'],true)['login']??'';
                    if (mb_strtolower($other)===mb_strtolower($payload['login']))
                        throw new HttpException('Пароль уже отправлен на установку. Проверьте статус в разделе «Команды».',409);
                }
                $res['task']=Control::task((int)$c['id'],'copy',$kind,$payload);
                $db->commit();
            } catch (\Throwable $e) {
                if ($db->inTransaction()) $db->rollBack();
                throw $e;
            }
            if (!headers_sent()) header('Cache-Control: private, no-store');
        } else {
            $res['task']=Control::task((int)$c['id'],'copy',$kind,$payload);
        }
        Audit::log('ctl_copies', (int)$c['id'], 'update', 'Панель копий: ' . $c['name'] . ' — команда «' . self::TASKS[$kind] . '»');
        return $res;
    }

    // ----- Обновления фирм: владелец разрешает версию, фирма ставит её сама -----

    /** Версия этой программы (WIN), которую можно разрешить фирмам: sha — только если пакет установлен целиком и база обновлена. */
    private static function release(): array
    {
        $v = \App\Updater::localVersion();
        return ['sha' => self::compatibleBuild(), 'build' => $v['version'], 'label' => $v['label'], 'date' => $v['date'], 'title' => $v['title']];
    }

    /** Строка разрешения для страницы. */
    private static function offerRow(array $o): array
    {
        return ['id' => (int)$o['id'], 'sha' => substr((string)$o['sha'], 0, 7), 'build' => $o['build'] !== null ? (int)$o['build'] : null, 'label' => $o['label'],
            'date' => $o['released_on'], 'title' => $o['title'], 'note' => $o['note'], 'status' => $o['status'], 'from_version' => $o['from_version'],
            'created_by' => $o['created_by'], 'created_at' => $o['created_at'], 'closed_at' => $o['closed_at']];
    }

    /** Разрешения по копиям: [copy_id => ['active' => действующее|null, 'last' => последнее закрытое|null, 'all' => последние 20]]. */
    private static function offersByCopy(?int $copyId = null): array
    {
        try {
            $q = Database::pdo()->prepare('SELECT * FROM ' . self::t('ctl_offers') . ($copyId ? ' WHERE copy_id = ?' : '') . ' ORDER BY id DESC LIMIT 600');
            $q->execute($copyId ? [$copyId] : []);
            $rows = $q->fetchAll();
        } catch (\PDOException) {
            return []; // база ещё не обновлена (204)
        }
        $out = [];
        foreach ($rows as $o) {
            $k = (int)$o['copy_id'];
            $out[$k] ??= ['active' => null, 'last' => null, 'all' => []];
            $r = self::offerRow($o);
            if ($o['status'] === 'offered') $out[$k]['active'] ??= $r;
            else $out[$k]['last'] ??= $r;
            if (count($out[$k]['all']) < 20) $out[$k]['all'][] = $r;
        }
        return $out;
    }

    /** Версии, которые уже разрешали (новые первыми, до 8) — чтобы выдать ту же версию другой фирме, когда WIN ушёл вперёд. */
    private static function offerVersions(): array
    {
        try {
            $rows = Database::pdo()->query('SELECT sha, build, label, released_on, title FROM ' . self::t('ctl_offers') . ' ORDER BY id DESC LIMIT 300')->fetchAll();
        } catch (\PDOException) {
            return [];
        }
        $out = [];
        foreach ($rows as $o) {
            $out[(string)$o['sha']] ??= ['sha' => substr((string)$o['sha'], 0, 7), 'build' => $o['build'] !== null ? (int)$o['build'] : null, 'label' => $o['label'],
                'date' => $o['released_on'], 'title' => $o['title']];
            if (count($out) >= 8) break;
        }
        return array_values($out);
    }

    /** Версия для выдачи по первым 7 знакам коммита: установленная на WIN сейчас или одна из ранее разрешённых. */
    private static function releaseBy(string $sha7): array
    {
        if (!preg_match('/^[0-9a-f]{7}$/D', $sha7)) throw new HttpException('Выберите версию', 422);
        $now = self::release();
        if ($now['sha'] !== null && substr($now['sha'], 0, 7) === $sha7) return $now;
        try {
            $q = Database::pdo()->prepare('SELECT sha, build, label, released_on, title FROM ' . self::t('ctl_offers') . ' WHERE sha LIKE ? ORDER BY id DESC LIMIT 1');
            $q->execute([$sha7 . '%']);
            $o = $q->fetch();
        } catch (\PDOException) {
            $o = false;
        }
        if (!$o) throw new HttpException('Версия WIN изменилась. Обновите список и подтвердите версию заново.', 409);
        return ['sha' => (string)$o['sha'], 'build' => $o['build'] !== null ? (int)$o['build'] : null, 'label' => $o['label'], 'date' => $o['released_on'], 'title' => $o['title']];
    }

    /** Почему этой фирме нельзя разрешить версию ('' — можно). */
    private static function offerBlock(array $c, array $rel): string
    {
        $s = json_decode((string)($c['stats'] ?? ''), true) ?: [];
        if (in_array($c['status'], ['deleting', 'deleted'], true)) return 'фирма удаляется';
        if (!$c['last_seen_at']) return 'сайт фирмы ещё не выходил на связь';
        if (($s['site'] ?? '') !== $c['domain']) return 'адрес сайта фирмы ещё не подтверждён';
        if ((int)($s['owner_protocol'] ?? 0) < 4) return 'у фирмы старая программа: она не покажет кнопку. Один раз установите ей версию командой в карточке фирмы → «Команды»';
        if (($s['update']['sha'] ?? '') === substr((string)$rel['sha'], 0, 7)) return 'эта версия у фирмы уже установлена';
        if ($rel['build'] !== null && (int)($s['version'] ?? 0) > $rel['build']) return 'у фирмы версия новее';
        return '';
    }

    /**
     * Разрешить выбранным фирмам поставить версию: {copies: [id…], sha: первые 7 знаков коммита, note: сообщение}.
     * Фирма получит разрешение с лицензией при следующей связи (до 5 минут); её администратор увидит версию и
     * обновится сам. Прежнее действующее разрешение фирмы заменяется. Кому не выдано и почему — в skipped.
     */
    public static function offer(Request $r): array
    {
        Control::needOwner();
        $in = $r->json();
        $ids = array_values(array_unique(array_filter(array_map('intval', (array)($in['copies'] ?? [])))));
        if (!$ids || count($ids) > 500) throw new HttpException('Выберите фирмы', 422);
        $note = mb_substr(trim((string)($in['note'] ?? '')), 0, 1000);
        $rel = self::releaseBy((string)($in['sha'] ?? ''));
        if ($rel['sha'] === null) throw new HttpException('Сборка WIN или обновление базы ещё не готовы — повторите через минуту.', 409);
        $pdo = Database::pdo();
        $done = $skipped = [];
        foreach ($ids as $id) {
            $c = Control::copy($id);
            if (($why = self::offerBlock($c, $rel)) !== '') {
                $skipped[] = ['id' => $id, 'name' => $c['name'], 'why' => $why];
                continue;
            }
            $pdo->beginTransaction();
            try {
                $pdo->prepare('UPDATE ' . self::t('ctl_offers') . " SET status = 'replaced', closed_at = NOW() WHERE copy_id = ? AND status = 'offered'")->execute([$id]);
                $pdo->prepare('INSERT INTO ' . self::t('ctl_offers') . ' (copy_id, sha, build, label, released_on, title, note, status, from_version, created_by, created_at)'
                    . " VALUES (?, ?, ?, ?, ?, ?, ?, 'offered', ?, ?, NOW())")
                    ->execute([$id, $rel['sha'], $rel['build'], $rel['label'], $rel['date'], $rel['title'] !== null ? mb_substr((string)$rel['title'], 0, 255) : null,
                        $note !== '' ? $note : null, mb_substr((string)($c['version'] ?? ''), 0, 80) ?: null, mb_substr((string)(Auth::user()['name'] ?? ''), 0, 120) ?: null]);
                $pdo->commit();
            } catch (\Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
            Audit::log('ctl_copies', $id, 'update', 'Панель копий: ' . $c['name'] . ' — разрешено обновление до ' . \App\Updater::name(['label' => $rel['label'], 'date' => $rel['date'], 'version' => $rel['build'], 'sha' => $rel['sha']]));
            $done[] = ['id' => $id, 'name' => $c['name'], 'copy' => $c];
        }
        // Сразу сообщить фирмам: каждая забирает лицензию сейчас (now), а не при обычной связи раз в 5 минут.
        // На все сигналы — не больше 25 секунд: остальные фирмы получат разрешение обычным порядком
        $t0 = microtime(true);
        foreach ($done as $i => $d) {
            $done[$i] = ['id' => $d['id'], 'name' => $d['name'], 'now' => microtime(true) - $t0 < 25 && Control::poke($d['copy'])];
        }
        return ['done' => $done, 'skipped' => $skipped];
    }

    /** Отозвать действующее разрешение у выбранных фирм: {copies: [id…]}. Вступит в силу при следующей связи (до 5 минут). */
    public static function withdraw(Request $r): array
    {
        Control::needOwner();
        $ids = array_values(array_unique(array_filter(array_map('intval', (array)($r->json()['copies'] ?? [])))));
        if (!$ids || count($ids) > 500) throw new HttpException('Выберите фирмы', 422);
        $n = 0;
        $t0 = microtime(true);
        foreach ($ids as $id) {
            $c = Control::copy($id);
            $q = Database::pdo()->prepare('UPDATE ' . self::t('ctl_offers') . " SET status = 'withdrawn', closed_at = NOW() WHERE copy_id = ? AND status = 'offered'");
            $q->execute([$id]);
            if (!$q->rowCount()) continue;
            $n++;
            Audit::log('ctl_copies', $id, 'update', 'Панель копий: ' . $c['name'] . ' — разрешение на обновление отозвано');
            if (microtime(true) - $t0 < 25) Control::poke($c);
        }
        return ['withdrawn' => $n];
    }

    public static function remind(Request $r, array $p): array
    {
        Control::needOwner();
        return Control::remind(Control::copy((int)$p['id']), 'now', true);
    }

    /** Удалить копию: сначала — её последняя резервная копия к нам, потом сайт и база (bin/provision.php). Подтверждение — адрес. */
    public static function remove(Request $r, array $p): array
    {
        Control::needOwner();
        $c = Control::copy((int)$p['id']);
        $in = $r->json();
        if (trim((string)($in['confirm'] ?? '')) !== (string)($c['domain'] ?: $c['code'])) throw new HttpException('Для подтверждения введите адрес копии: ' . ($c['domain'] ?: $c['code']), 422);
        if (!empty($in['server']) && (string)Env::get('CONTROL_PROVISION')!=='1') throw new HttpException('Удаление сайтов отключено',403);
        if (!empty($in['server']) && $c['domain']) {
            Control::task((int)$c['id'], 'server', 'delete', ['domain' => $c['domain'], 'db_name' => $c['db_name'], 'docroot' => $c['docroot']]);
            Database::pdo()->prepare('UPDATE ' . self::t('ctl_copies') . " SET status = 'deleting' WHERE id = ?")->execute([$c['id']]);
        } else {
            Database::pdo()->prepare('UPDATE ' . self::t('ctl_copies') . " SET status = 'deleted' WHERE id = ?")->execute([$c['id']]);
        }
        Audit::log('ctl_copies', (int)$c['id'], 'delete', 'Панель копий: ' . $c['name'] . (!empty($in['server']) ? ' — удаление сайта и базы с сервера' : ' — убрана из списка'));
        return ['ok' => true];
    }

    public static function cancelTask(Request $r, array $p): array
    {
        Control::needOwner();
        $n = Database::pdo()->prepare('UPDATE ' . self::t('ctl_tasks') . " SET status = 'error', payload = '{}', result = 'Отменена', finished_at = NOW() WHERE id = ? AND status = 'queued'");
        $n->execute([(int)$p['id']]);
        if (!$n->rowCount()) throw new HttpException('Задачу уже взяли в работу — отменить нельзя', 409);
        return ['ok' => true];
    }
}
