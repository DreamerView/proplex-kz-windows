<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Audit;
use App\Auth;
use App\Backup;
use App\Database;
use App\HttpException;
use App\Migrator;
use App\Request;
use App\Users;

/** Вход, пользователи, журнал изменений, обновления базы и резервные копии. */
final class SystemController
{
    // ----- Вход -----
    public static function me(): array
    {
        return Auth::me() + ['brand'=>self::brand()];
    }

    /** Public sign-in identity, scoped to this installation. Never expose company requisites. */
    private static function brand(): array
    {
        $file=BASE_PATH.'/storage/identity.json';
        $cfg=is_file($file) ? json_decode((string)@file_get_contents($file),true) : [];
        $fallback=trim((string)(\App\Licence::data()['firm']??''));
        if ($fallback==='') $fallback=\App\Licence::managed() ? 'Компания' : 'Proplex Windows';
        return ['name'=>($cfg['name']??'') ?: $fallback,'fallback'=>$fallback,'logo'=>$cfg['logo']??''];
    }

    public static function saveBrand(Request $r): array
    {
        $u=Auth::user();
        if (($u['role']??'')!=='admin' || empty($u['id']) || !empty($u['must_change_password']) || !Auth::can('company'))
            throw new HttpException('Только для администратора компании',403);
        $in=$r->json();
        if (!is_string($in['name']??null) || !is_string($in['logo']??null))
            throw new HttpException('Укажите название и логотип',422);
        $name=trim($in['name']);
        if (mb_strlen($name)>60 || preg_match('/[\p{Cc}\p{Cf}]/u',$name))
            throw new HttpException('Название должно занимать одну строку до 60 символов',422);
        $logo=$in['logo'];
        if ($logo!=='') {
            $prefix='data:image/png;base64,';
            if (strlen($logo)>260000 || !str_starts_with($logo,$prefix)) throw new HttpException('Проверьте формат и размер логотипа',422);
            $bytes=base64_decode(substr($logo,strlen($prefix)),true);
            $info=$bytes ? @getimagesizefromstring($bytes) : false;
            if (!$info || $info[2]!==IMAGETYPE_PNG || $info[0]>256 || $info[1]>256 || $info[0]<1 || $info[1]<1)
                throw new HttpException('Не удалось прочитать логотип',422);
            if (!function_exists('imagecreatefromstring')) throw new HttpException('На сайте не включена обработка изображений',503);
            $img=@imagecreatefromstring($bytes);
            if (!$img) throw new HttpException('Повреждённое изображение',422);
            imagesavealpha($img,true);
            ob_start();
            try { $ok=imagepng($img,null,7); $png=ob_get_contents(); } finally { ob_end_clean(); }
            if (!$ok || !$png || strlen($png)>194000) throw new HttpException('Уменьшите размер логотипа',422);
            $logo=$prefix.base64_encode($png);
        }
        $data=json_encode(compact('name','logo'),JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
        $dir=BASE_PATH.'/storage';
        $temp=tempnam($dir,'brand-');
        if (!$temp) throw new HttpException('Не удалось создать файл оформления',500);
        try {
            if (file_put_contents($temp,$data,LOCK_EX)!==strlen($data) || !rename($temp,$dir.'/identity.json'))
                throw new HttpException('Не удалось сохранить оформление',500);
        } finally { if (is_file($temp)) unlink($temp); }
        Audit::log('system',null,'update','Обновлено оформление компании');
        return ['brand'=>self::brand()];
    }

    public static function login(Request $r): array
    {
        $in = $r->json();
        return Auth::login((string)($in['login'] ?? ''), (string)($in['password'] ?? ''));
    }

    public static function logout(): array
    {
        Auth::logout();
        return ['ok' => true];
    }

    public static function setup(Request $r): array
    {
        return Auth::setup($r->json());
    }

    // ----- Личные настройки интерфейса: ширина и порядок колонок в списках -----
    /** Настройки вошедшего пользователя: ключ → значение. Таблицы ещё нет (до миграции 208) — пусто. */
    public static function prefs(): array
    {
        $out = [];
        try {
            $s = Database::pdo()->prepare('SELECT pkey, value FROM ' . Database::table('user_prefs') . ' WHERE user_id = ?');
            $s->execute([(int)(Auth::user()['id'] ?? 0)]);
            foreach ($s->fetchAll() as $row) {
                $v = json_decode((string)$row['value'], true);
                if (is_array($v)) $out[$row['pkey']] = $v;
            }
        } catch (\PDOException) {
            // настройки ещё негде хранить — списки выглядят как обычно
        }
        return ['data' => $out ?: new \stdClass()];
    }

    /** Сохранить одну настройку (value — объект); пустое значение — вернуть вид по умолчанию. */
    public static function savePref(Request $r, array $p): array
    {
        $key = (string)($p['key'] ?? '');
        if (!preg_match('/^[a-z_]{1,64}$/', $key)) throw new HttpException('Неизвестная настройка', 422);
        $uid = (int)(Auth::user()['id'] ?? 0);
        $v = $r->json()['value'] ?? null;
        $t = Database::table('user_prefs');
        if (!is_array($v) || !$v) {
            Database::pdo()->prepare("DELETE FROM $t WHERE user_id = ? AND pkey = ?")->execute([$uid, $key]);
            return ['data' => ['key' => $key, 'value' => null]];
        }
        $json = json_encode($v, JSON_UNESCAPED_UNICODE);
        if ($json === false || strlen($json) > 4000) throw new HttpException('Настройка слишком большая', 422);
        $n = Database::pdo()->prepare("SELECT COUNT(*) FROM $t WHERE user_id = ? AND pkey <> ?");
        $n->execute([$uid, $key]);
        if ((int)$n->fetchColumn() >= 100) throw new HttpException('Слишком много настроек', 422);
        Database::pdo()->prepare("INSERT INTO $t (user_id, pkey, value, updated_at) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value), updated_at = VALUES(updated_at)")
            ->execute([$uid, $key, $json, date('Y-m-d H:i:s')]);
        return ['data' => ['key' => $key, 'value' => $v]];
    }

    /** Сменить свой пароль: нужен текущий. */
    public static function password(Request $r): array
    {
        $u = Auth::user();
        if (!$u || empty($u['id'])) throw new HttpException('Войдите в программу', 401);
        $in = $r->json();
        Users::changeOwnPassword((int)$u['id'], (string)($in['current'] ?? ''), (string)($in['password'] ?? ''));
        if (\App\Licence::managed() || !empty($u['must_change_password'])) Auth::logout();
        // Сборщик / монтажник сам сменил пароль — выданный администратором больше не действует
        if ($u['role'] === 'worker') Database::pdo()->prepare('UPDATE ' . Database::table('staff') . ' SET pw_temp = 0 WHERE user_id = ?')->execute([(int)$u['id']]);
        return ['ok' => true];
    }

    /** Сотрудники для выбора ответственного (имя и роль) — любому вошедшему. Сборщики / монтажники с кабинетом и дилеры заказы не ведут. */
    public static function team(): array
    {
        return ['data' => Database::pdo()->query('SELECT id, name, role FROM ' . Database::table('users') . " WHERE active = 1 AND role NOT IN ('worker', 'dealer') ORDER BY name")->fetchAll()];
    }

    // ----- Пользователи -----
    public static function users(): array
    {
        // seats — места по лицензии копии (панель копий); null — лицензии нет, мест без ограничения
        return ['data' => Users::list(), 'roles' => Auth::me()['roles'], 'cap_names' => Auth::CAPS, 'seats' => \App\Licence::seats()];
    }

    /** Учётную запись администратора создаёт и меняет только администратор: право «сотрудники» само по себе не даёт все права. */
    private static function adminOnly(array $in, ?int $id = null): void
    {
        if (Auth::can('*')) return;
        $admin = ($in['role'] ?? '') === 'admin';
        if (!$admin && $id) {
            $q = Database::pdo()->prepare('SELECT role FROM ' . Database::table('users') . ' WHERE id = ?');
            $q->execute([$id]);
            $admin = $q->fetchColumn() === 'admin';
        }
        if ($admin) throw new HttpException('Учётную запись администратора создаёт и меняет только администратор', 403);
    }

    public static function storeUser(Request $r): array
    {
        $in = $r->json();
        self::adminOnly($in);
        $id = Users::create($in);
        // Сборщик / монтажник — сразу профиль с участком (цех или монтаж)
        if (($in['role'] ?? '') === 'worker') {
            HrController::ensureStaff($id, $in['area'] ?? null);
            self::tempPassword($id); // при первом входе задаст свой пароль и заполнит профиль
        }
        return ['data' => ['id' => $id]];
    }

    public static function updateUser(Request $r, array $p): array
    {
        $in = $r->json();
        self::adminOnly($in, (int)$p['id']);
        Users::update((int)$p['id'], $in);
        if (($in['role'] ?? '') === 'worker') HrController::ensureStaff((int)$p['id'], $in['area'] ?? null);
        // Администратор задал сборщику / монтажнику новый пароль (забыл свой) — при входе тот задаст свой
        if (isset($in['password']) && $in['password'] !== '') self::tempPassword((int)$p['id']);
        return ['ok' => true];
    }

    /** Пароль сборщику / монтажнику выдал администратор: при входе сотрудник задаёт свой. */
    private static function tempPassword(int $id): void
    {
        $q = Database::pdo()->prepare('SELECT role FROM ' . Database::table('users') . ' WHERE id = ?');
        $q->execute([$id]);
        if ($q->fetchColumn() !== 'worker') return;
        HrController::ensureStaff($id);
        Database::pdo()->prepare('UPDATE ' . Database::table('staff') . ' SET pw_temp = 1 WHERE user_id = ?')->execute([$id]);
    }

    // ----- Журнал -----
    public static function audit(Request $r): array
    {
        // История заказа — с правом на заказы; справочники и всё подряд — администратору, технологу
        if (!empty($r->query['order_id'])) {
            Auth::need('orders', 'orders.view');
            // Удалённого заказа уже нет — его историю видят только те, кто видит все заказы
            if (!Auth::allOrders()) CrmController::head((int)$r->query['order_id']);
        } else Auth::need('catalog', 'rules', 'users');
        $rows = Audit::list($r->query);
        // «Спецификация обновлена» хранит себестоимость было / стало — без права «себестоимость» её не показываем
        if (!Auth::can('cost')) foreach ($rows as &$row) {
            if (($row['action'] ?? '') === 'refreeze' && is_array($row['changes']['changed'] ?? null)) {
                $row['changes']['changed'] = array_map(fn($c) => ['name' => $c['name'] ?? ''], $row['changes']['changed']);
            }
        }
        unset($row);
        return ['data' => $rows];
    }

    public static function undo(Request $r, array $p): array
    {
        $q = Database::pdo()->prepare('SELECT entity FROM ' . Database::table('audit') . ' WHERE id = ?');
        $q->execute([(int)$p['id']]);
        $entity = (string)$q->fetchColumn();
        if ($entity === 'unified_prices') return UnifiedPriceController::undo((int)$p['id']);
        if ($entity !== '' && !AdminController::undoable($entity)) throw new HttpException('Отменить отсюда можно только правку справочника', 422);
        Auth::need(...AdminController::capsFor($entity));
        return Audit::undo((int)$p['id']);
    }

    // ----- Обновления и резервные копии -----
    public static function status(): array
    {
        $size = Database::pdo()->query('SELECT ROUND(SUM(data_length + index_length) / 1048576, 1) FROM information_schema.tables WHERE table_schema = DATABASE()')->fetchColumn();
        // Лицензия и связь с панелью копий (копия фирмы), архив заказов в PDF
        $isAdmin=(Auth::user()['role']??'')==='admin';
        $link = \App\Licence::managed() ? \App\Control::link() : null;
        // managed — копия фирмы: обновления разрешает владелец программы; offer — версия, которую он разрешил поставить
        return ['migrations' => Migrator::status(), 'backups' => Backup::list(), 'db_mb' => (float)$size, 'php' => PHP_VERSION, 'update' => \App\Updater::status(),
            'managed' => \App\Licence::managed(), 'offer' => \App\Licence::offer(),
            'licence' => $isAdmin ? \App\Licence::state() : null, 'control_link' => $isAdmin ? $link : null, 'archive' => \App\OrderArchive::stats()];
    }

    /**
     * Проверить GitHub и обновить программу сейчас (не дожидаясь автоматической проверки).
     * Ручной режим (UPDATE_AUTO=0) — с копией базы и файлов; при ошибке всё возвращается (Updater::apply).
     */
    public static function update(): array
    {
        $manual = \App\Updater::manual();
        try {
            $res = $manual ? \App\Updater::apply() : \App\Updater::run(false);
        } catch (\RuntimeException $e) {
            if ($manual) Audit::log('system', null, 'update', \App\Updater::plain($e->getMessage()));
            throw new HttpException(\App\Updater::plain($e->getMessage()), 422);
        }
        if ($res['updated']) Audit::log('system', null, 'update', $res['message']);
        return $res + ['status' => self::status()];
    }

    /** Разрешил ли владелец программы обновление: коротко, для опроса открытой страницы (полоса «Доступно обновление»). */
    public static function offerState(): array
    {
        $o = \App\Licence::offer();
        return ['offer' => $o ? array_intersect_key($o, ['sha' => 1, 'label' => 1, 'date' => 1, 'build' => 1]) : null];
    }

    /**
     * «Проверить сейчас» у администратора фирмы: сразу спросить панель поставщика, не разрешил ли он новую версию
     * (обычный обмен — раз в 5 минут). Только лицензия: команды поставщика этим запросом не выполняются. Не чаще раза в 10 секунд.
     */
    public static function offerRefresh(): array
    {
        if (!\App\Licence::managed()) throw new HttpException('Здесь обновления не разрешаются поставщиком', 404);
        $f = BASE_PATH . '/storage/.ctl_ask';
        clearstatcache(true, $f);
        $ok = true;
        if ((int)@filemtime($f) <= time() - 10) {
            @touch($f);
            try {
                \App\Control::ping([], true);
            } catch (\Throwable $e) {
                error_log('Control: ' . $e->getMessage());
                $ok = false;
            }
        }
        return ['ok' => $ok, 'status' => self::status()];
    }

    /** Что нового в версии, которую разрешил поставить владелец программы (копия фирмы). */
    public static function offered(): array
    {
        $o = \App\Licence::offer();
        return ['offer' => $o, 'news' => $o ? \App\Updater::news($o['sha']) : []];
    }

    /**
     * Поставить версию, которую разрешил владелец программы (копия фирмы, кнопка «Обновить» у администратора фирмы).
     * Ставится именно разрешённый коммит — тот, что показан на странице (sha в запросе): с копией базы и файлов,
     * проверкой запуска и возвратом при ошибке (Updater::apply). После — сразу сообщить панели новую версию.
     */
    public static function updateOffered(Request $r): array
    {
        // Свежая лицензия: разрешение могли отозвать или заменить. Панель недоступна — действует сохранённая (она подписана)
        try { \App\Control::ping(); } catch (\Throwable) { }
        $o = \App\Licence::offer();
        if (!$o) throw new HttpException('Разрешённого обновления нет: его отозвали или эта версия уже установлена. Обновите страницу', 409);
        if ((string)($r->json()['sha'] ?? '') !== $o['sha']) throw new HttpException('Разрешённая версия изменилась — обновите страницу и проверьте, что ставите', 409);
        $name = \App\Updater::name(['label' => $o['label'], 'date' => $o['date'], 'version' => $o['build'], 'sha' => $o['sha']]);
        try {
            $res = \App\Updater::apply($o['sha']);
        } catch (\RuntimeException $e) {
            Audit::log('system', null, 'update', "Обновление до $name (разрешено поставщиком программы): " . \App\Updater::plain($e->getMessage()));
            throw new HttpException(\App\Updater::plain($e->getMessage()), 422);
        }
        if ($res['updated']) Audit::log('system', null, 'update', $res['message'] . ' Версию разрешил поставщик программы, установил ' . (Auth::user()['name'] ?? 'администратор'));
        try { \App\Control::ping(); } catch (\Throwable) { }
        return $res + ['status' => self::status()];
    }

    /** Только проверить: какая версия на GitHub и что в ней нового (ручной режим обновления). */
    public static function updateCheck(): array
    {
        try {
            $d = \App\Updater::check();
        } catch (\RuntimeException $e) {
            throw new HttpException(\App\Updater::plain($e->getMessage()), 422);
        }
        // Ветка и коммит — только владельцу программы
        if (!\App\Control::owner()) {
            unset($d['branch'], $d['installed']['sha'], $d['available']['sha']);
            if (isset($d['reason']) && is_string($d['reason']) && stripos($d['reason'], 'github') !== false) $d['reason'] = 'доступная версия старее установленной — обновление не нужно';
        }
        return $d;
    }

    /** Откатить последнее обновление: файлы — из снимка, база — из копии перед обновлением. */
    public static function updateRollback(): array
    {
        try {
            $res = \App\Updater::rollback();
        } catch (\RuntimeException $e) {
            throw new HttpException(\App\Updater::plain($e->getMessage()), 422);
        }
        Audit::log('system', null, 'update', 'Откат обновления: ' . $res['message']);
        return $res + ['status' => self::status()];
    }

    public static function migrate(): array
    {
        $res = Migrator::ensure();
        Audit::log('system', null, 'migrate', $res['applied'] ? 'Обновление базы: ' . implode(', ', $res['applied']) : 'Обновлений нет');
        return $res + ['status' => self::status()];
    }

    public static function backup(): array
    {
        $name = Backup::create('manual');
        Audit::log('system', null, 'backup', 'Резервная копия ' . $name);
        return ['name' => $name, 'status' => self::status()];
    }

    /** Скачать свежую выгрузку всех данных программы (файл для новой установки или переноса на другой сервер). */
    public static function export(): never
    {
        $name = Backup::export();
        Audit::log('system', null, 'export', 'Выгрузка базы ' . $name);
        $path = Backup::path($name);
        header('Content-Type: application/octet-stream');
        header('Content-Disposition: attachment; filename="proplex-windows_' . date('Y-m-d_Hi') . substr($name, strpos($name, '.sql')) . '"');
        header('Content-Length: ' . filesize($path));
        header('Cache-Control: no-store');
        readfile($path);
        exit;
    }

    /**
     * Загрузить базу: из файла (тело запроса) или из копии на сервере (?name=). Все данные заменяются данными файла,
     * перед этим — резервная копия текущих. После загрузки — выход (пользователи теперь из файла).
     */
    public static function restore(Request $r): array
    {
        $name = (string)($r->query['name'] ?? '');
        $tmp = $name === '' ? \App\Installer::upload() : null;
        // Пока таблицы заменяются, программа для остальных закрыта (503, как при обновлении): иначе записанное в эти
        // секунды пропало бы, а чужой запрос мог принять полупустую базу за новую
        $flag = BASE_PATH . '/storage/.updating';
        if ((int)@filemtime($flag) > time() - 120) throw new HttpException('Идёт обновление программы, повторите через минуту', 503);
        try {
            @touch($flag);
            $rep = Backup::restore($tmp ?? Backup::path($name), false); // справочник для новой фирмы сюда не загружать — стёр бы заказы
        } finally {
            @unlink($flag);
            if ($tmp) @unlink($tmp);
        }
        Audit::log('system', null, 'restore', 'Загружена база ' . ($name !== '' ? "из копии $name" : 'из файла') . ($rep['created'] ? ' (выгрузка от ' . $rep['created'] . ')' : '')
            . ($rep['backup'] ? "; прежние данные — в копии {$rep['backup']}" : ''));
        Auth::logout();
        return ['report' => $rep];
    }

    /** Скачать копию (файл .sql.gz — восстанавливается импортом в phpMyAdmin). */
    public static function download(Request $r): never
    {
        $path = \App\Backup::path((string)($r->query['name'] ?? ''));
        header('Content-Type: application/octet-stream');
        header('Content-Disposition: attachment; filename="' . basename($path) . '"');
        header('Content-Length: ' . filesize($path));
        header('Cache-Control: no-store');
        readfile($path);
        exit;
    }

    /**
     * Выгрузка справочника для новой фирмы (отдельная установка программы): системы, материалы, цены, фурнитура, правила,
     * настройки и шаблоны — без заказов, клиентов, пользователей, сотрудников, склада и журнала; наши реквизиты — заглушки.
     * Загружается в мастере установки новой копии («Загрузить выгрузку»), дальше — шаг «администратор».
     * Файл временный: в список копий не попадает и удаляется после отдачи.
     */
    public static function exportCatalog(): never
    {
        $path = Backup::catalog();
        try {
            Audit::log('system', null, 'export', 'Выгрузка справочника для новой фирмы');
            header('Content-Type: application/octet-stream');
            header('Content-Disposition: attachment; filename="katalog_' . date('Y-m-d') . (function_exists('gzopen') ? '.sql.gz' : '.sql') . '"');
            header('Content-Length: ' . filesize($path));
            header('Cache-Control: no-store');
            readfile($path);
        } finally {
            @unlink($path);
        }
        exit;
    }
}

