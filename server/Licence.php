<?php
declare(strict_types=1);

namespace App;

/**
 * Лицензия копии программы (у каждой фирмы своя копия, docs/ПАНЕЛЬ-КОПИЙ.md).
 *
 * Лицензию выдаёт панель копий на win.proplex.kz: тариф, места по группам ролей, модули, «оплачено до», льготные дни,
 * «приостановлено» и сообщение владельца. Копия получает её сама (Control::ping, раз в 5 минут) и хранит в файле
 * storage/licence.json вместе с подписью (HMAC ключом CONTROL_KEY из .env этой копии). Файл, а не база: загрузка
 * резервной копии или выгрузки не может подменить лицензию. Подпись не сходится — лицензии как бы нет.
 *
 * В .env нет CONTROL_URL / CONTROL_KEY (наша программа, копия без панели) — всё как прежде: ни мест, ни сроков.
 * Лицензия ещё не пришла (панель недоступна при первом запуске) — рабочие запросы закрыты.
 */
final class Licence
{
    /** Группы мест: название и роли. Сборщик / монтажник (worker) — по участку: цех или монтаж. Дилер (dealer) — не сотрудник: места не занимает. */
    public const GROUPS = [
        'admin' => ['Администраторы', ['admin']],
        'office' => ['Офис', ['manager', 'technologist', 'accountant', 'measurer']],
        'install' => ['Монтажники', ['installer']],
        'shop' => ['Цех', ['shop']],
    ];
    /** С какого числа дней до конца оплаты показывать напоминание. */
    public const WARN_DAYS = 10;

    private static ?array $lic = null;
    private static bool $read = false;

    public static function file(): string
    {
        return BASE_PATH . '/storage/licence.json';
    }

    /** Копия подключена к панели (в .env есть адрес панели, код и ключ копии). */
    public static function managed(): bool
    {
        return (string)Env::get('CONTROL_URL', '') !== '' && (string)Env::get('CONTROL_CODE', '') !== '' && strlen((string)Env::get('CONTROL_KEY', '')) >= 32;
    }

    /** Подпись строки лицензии ключом копии. */
    public static function sign(string $json, string $key): string
    {
        return hash_hmac('sha256', $json, $key);
    }

    /** Действующая лицензия (подпись сошлась, код совпал) или null. */
    public static function data(): ?array
    {
        if (self::$read) return self::$lic;
        self::$read = true;
        if (!self::managed()) return self::$lic = null;
        $raw = @file_get_contents(self::file());
        $f = $raw ? json_decode($raw, true) : null;
        if (!is_array($f) || !is_string($f['lic'] ?? null) || !is_string($f['sig'] ?? null)) return self::$lic = null;
        if (!hash_equals(self::sign($f['lic'], (string)Env::get('CONTROL_KEY')), $f['sig'])) {
            error_log('Licence: подпись лицензии не сходится — лицензия не принята');
            return self::$lic = null;
        }
        $l = json_decode($f['lic'], true);
        if (!is_array($l) || (string)($l['code'] ?? '') !== (string)Env::get('CONTROL_CODE')) return self::$lic = null;
        return self::$lic = $l;
    }

    /** Сохранить лицензию от панели (строка и подпись — как пришли). false — подпись не сходится. */
    public static function store(string $json, string $sig): bool
    {
        if (!self::managed() || !hash_equals(self::sign($json, (string)Env::get('CONTROL_KEY')), $sig)) return false;
        $l = json_decode($json, true);
        if (!is_array($l) || (string)($l['code'] ?? '') !== (string)Env::get('CONTROL_CODE')) return false;
        $tmp = self::file() . '.tmp';
        if (@file_put_contents($tmp, json_encode(['lic' => $json, 'sig' => $sig, 'at' => date('c')], JSON_UNESCAPED_UNICODE)) === false) return false;
        if (!@rename($tmp, self::file())) return false;
        self::$read = false;
        return true;
    }

    /** Сегодня по времени программы (Y-m-d). */
    private static function today(): string
    {
        return date('Y-m-d');
    }

    /** Дней от сегодня до даты (отрицательное — дата прошла). */
    public static function daysTo(string $date, ?string $from = null): int
    {
        $a = new \DateTimeImmutable($from ?? self::today());
        $b = new \DateTimeImmutable($date);
        return (int)$a->diff($b)->format('%r%a');
    }

    /**
     * Состояние: mode — free (без лицензии), ok, warn (скоро платить), grace (оплата просрочена, льготные дни),
     * readonly (только просмотр), suspended (доступ приостановлен). Для шапки программы и проверки запросов.
     */
    public static function state(): array
    {
        $l = self::data();
        if (!$l) return ['mode' => 'free', 'managed' => self::managed()];
        $paid = (string)($l['paid_until'] ?? '');
        $grace = max(0, (int)($l['grace_days'] ?? 5));
        $days = $paid !== '' ? self::daysTo($paid) : null;
        $mode = 'ok';
        if (($l['status'] ?? 'active') === 'suspended' || (!empty($l['modules']['strict_expiry']) && $days !== null && $days < 0)) $mode = 'suspended';
        elseif ($days !== null && $days < -$grace) $mode = 'readonly';
        elseif ($days !== null && $days < 0) $mode = 'grace';
        elseif ($days !== null && $days <= self::WARN_DAYS) $mode = 'warn';
        return [
            'mode' => $mode, 'managed' => true, 'plan' => (string)($l['plan'] ?? ''), 'firm' => (string)($l['firm'] ?? ''),
            'paid_until' => $paid ?: null, 'days_left' => $days, 'grace_days' => $grace,
            'readonly_from' => $paid !== '' ? date('Y-m-d', strtotime("$paid +" . ($grace + 1) . ' days')) : null,
            'notice' => (string)($l['notice'] ?? ''), 'contact' => (string)($l['contact'] ?? ''),
            'modules' => is_array($l['modules'] ?? null) ? $l['modules'] : [],
        ];
    }

    /**
     * Обновление, которое разрешил владелец программы (ключ update лицензии, «Обновления фирм» в панели копий):
     * ['sha', 'build', 'label', 'date', 'title', 'note', 'offered_at'] или null — разрешения нет, эта версия уже стоит
     * либо она старее установленной. Ставит её администратор фирмы сам: «Обновления и копии» → «Обновить».
     */
    public static function offer(): ?array
    {
        $o = self::data()['update'] ?? null;
        if (!is_array($o) || !preg_match('/^[0-9a-f]{40}$/D', (string)($o['sha'] ?? ''))) return null;
        if ($o['sha'] === (string)(Updater::state()['sha'] ?? '')) return null;
        $build = isset($o['build']) && is_numeric($o['build']) ? (int)$o['build'] : null;
        $here = Updater::localVersion()['version'];
        if ($build !== null && $here !== null && $build < $here) return null;
        $str = static fn(string $k, int $len): ?string => is_string($o[$k] ?? null) && trim($o[$k]) !== '' ? mb_substr(trim($o[$k]), 0, $len) : null;
        $label = $str('label', 40);
        $date = $str('date', 10);
        return ['sha' => (string)$o['sha'], 'build' => $build,
            'label' => $label !== null && preg_match('/^[0-9.]+$/D', $label) ? $label : null,
            'date' => $date !== null && preg_match('/^\d{4}-\d\d-\d\d$/D', $date) ? $date : null,
            'title' => $str('title', 255), 'note' => $str('note', 1000), 'offered_at' => $str('offered_at', 25)];
    }

    /** Модуль выключен лицензией (true — включён или лицензии нет, решает сама программа). */
    public static function module(string $name): bool
    {
        $l = self::data();
        if (!$l || !is_array($l['modules'] ?? null) || !array_key_exists($name, $l['modules'])) return true;
        return (bool)$l['modules'][$name];
    }

    /** Группа места для роли (сборщик / монтажник — по участку: install — монтаж, иначе цех). Пусто — роль места не занимает. */
    public static function groupOf(string $role, ?string $area = null): string
    {
        if ($role === 'worker') return $area === 'install' ? 'install' : 'shop';
        foreach (self::GROUPS as $g => [, $roles]) if (in_array($role, $roles, true)) return $g;
        return '';
    }

    /** Занято мест по группам: активные пользователи (уволенный — неактивный — место освобождает). */
    public static function used(?int $except = null): array
    {
        $out = array_fill_keys(array_keys(self::GROUPS), 0);
        $q = Database::pdo()->prepare('SELECT u.role, s.area FROM ' . Database::table('users') . ' u LEFT JOIN ' . Database::table('staff')
            . ' s ON s.user_id = u.id WHERE u.active = 1 AND u.id <> ?');
        $q->execute([$except ?? 0]);
        foreach ($q->fetchAll() as $u) {
            $g = self::groupOf((string)$u['role'], $u['area'] ?? null);
            if ($g !== '') $out[$g]++;
        }
        return $out;
    }

    /** Места: [{g, t, limit|null, used}] — для страницы «Пользователи». null — лицензии нет. */
    public static function seats(): ?array
    {
        $l = self::data();
        if (!$l) return null;
        $lim = is_array($l['seats'] ?? null) ? $l['seats'] : [];
        $used = self::used();
        $out = [];
        foreach (self::GROUPS as $g => [$t]) {
            $v = $lim[$g] ?? null;
            $out[] = ['g' => $g, 't' => $t, 'limit' => $v === null || $v === '' ? null : (int)$v, 'used' => $used[$g]];
        }
        return $out;
    }

    /**
     * Можно ли добавить (включить) пользователя с этой ролью: иначе 409 с понятным текстом.
     * except — сам пользователь (при смене роли / участка он уже может занимать место в группе).
     */
    public static function checkSeat(string $role, ?string $area = null, ?int $except = null): void
    {
        $l = self::data();
        if (!$l) return;
        $g = self::groupOf($role, $area);
        if ($g === '') return;
        $lim = $l['seats'][$g] ?? null;
        if ($lim === null || $lim === '') return;
        $used = self::used($except)[$g];
        if ($used + 1 > (int)$lim) {
            throw new HttpException('Лимит мест по лицензии: ' . mb_strtolower(self::GROUPS[$g][0]) . " — $used из $lim. "
                . 'Чтобы добавить сотрудника, отключите кого-то из этой группы или обратитесь к поставщику программы', 409);
        }
    }

    /**
     * Проверка запроса по лицензии: «только просмотр» — запись закрыта (кроме входа и резервной копии);
     * «приостановлено» — закрыто всё, кроме входа и скачивания своих данных (копии базы и архива заказов).
     */
    public static function denied(): array
    {
        return (array)(self::data()['modules']['deny'] ?? []);
    }

    public static function restricted(): bool
    {
        return isset(self::data()['modules']['systems']);
    }

    public static function allowsSystem(array $row): bool
    {
        $codes = self::data()['modules']['systems'] ?? null;
        return $codes === null || (is_array($codes) && in_array((string)($row['code'] ?? ''), $codes, true));
    }

    public static function filterSystems(array $rows): array
    {
        return self::restricted() ? array_values(array_filter($rows, self::allowsSystem(...))) : $rows;
    }

    /**
     * Бренды фурнитуры по лицензии (modules.hw_brands): ключа нет — разрешены все. Сравнение по названию бренда без учёта регистра.
     * Набор без бренда — собственный набор фирмы, он остаётся доступным.
     */
    public static function hwRestricted(): bool
    {
        return is_array(self::data()['modules']['hw_brands'] ?? null);
    }

    public static function allowsHwBrand(?string $brand): bool
    {
        $list = self::data()['modules']['hw_brands'] ?? null;
        $b = mb_strtolower(trim((string)$brand));
        if (!is_array($list) || $b === '') return true;
        foreach ($list as $x) if (mb_strtolower(trim((string)$x)) === $b) return true;
        return false;
    }

    private static ?array $hwBrands = null;

    /** Название бренда по id (справочник брендов читается раз за запрос). */
    public static function hwBrandName(mixed $brandId): string
    {
        if (self::$hwBrands === null) {
            self::$hwBrands = [];
            try {
                foreach (Database::pdo()->query('SELECT id, name FROM ' . Database::table('brands'))->fetchAll() as $b) self::$hwBrands[(int)$b['id']] = (string)$b['name'];
            } catch (\Throwable) {
                // справочника брендов ещё нет — все наборы считаются без бренда
            }
        }
        return self::$hwBrands[(int)$brandId] ?? '';
    }

    /** Набор, каталог (brand_id) или комплект алюминия (текст brand) разрешённого бренда. */
    public static function allowsHwRow(array $row): bool
    {
        if (!self::hwRestricted()) return true;
        $name = (array_key_exists('brand_id', $row) ? self::hwBrandName($row['brand_id']) : '') ?: (string)($row['brand'] ?? '');
        return self::allowsHwBrand($name);
    }

    public static function filterHardware(array $rows): array
    {
        return self::hwRestricted() ? array_values(array_filter($rows, self::allowsHwRow(...))) : $rows;
    }

    /** При ограничении брендов фурнитуры фирма не заводит наборы снятых брендов, не выводит их из-под бренда и не переименовывает бренды. */
    private static function gateHardware(Request $r): void
    {
        if ($r->method === 'GET' || $r->method === 'DELETE' || !preg_match('~^/admin/(hardware|hw_catalogs|hw_kits|brands)(?:/(\d+))?$~', $r->path, $m)) return;
        $in = $r->json();
        $id = (int)($m[2] ?? 0);
        $cur = [];
        if ($id) {
            $q = Database::pdo()->prepare('SELECT * FROM ' . Database::table($m[1]) . ' WHERE id = ?');
            $q->execute([$id]);
            $cur = $q->fetch() ?: [];
        }
        $stop = static fn() => throw new HttpException('Бренды фурнитуры задаёт владелец лицензии', 403);
        if ($m[1] === 'brands') {
            if (($cur['kind'] ?? $in['kind'] ?? '') !== 'hardware') return;
            if ($id ? array_key_exists('name', $in) && trim((string)$in['name']) !== (string)($cur['name'] ?? '') : !self::allowsHwBrand((string)($in['name'] ?? ''))) $stop();
            return;
        }
        $key = $m[1] === 'hw_kits' ? 'brand' : 'brand_id';
        if (!array_key_exists($key, $in)) return;
        $new = $key === 'brand' ? trim((string)$in[$key]) : self::hwBrandName($in[$key]);
        $old = $key === 'brand' ? trim((string)($cur[$key] ?? '')) : self::hwBrandName($cur[$key] ?? 0);
        if (!self::allowsHwBrand($new) || ($id && !self::allowsHwBrand($old) && mb_strtolower($new) !== mb_strtolower($old))) $stop();
    }

    public static function gate(Request $r): void
    {
        if ($r->path === '/health' || $r->path === '/control/ping' || $r->path === '/link/poke' || str_starts_with($r->path, '/auth/') || str_starts_with($r->path, '/install/')) return;
        if (self::managed()) {
            if (!self::data()) throw new HttpException('Ожидаем лицензию от владельца программы. Повторите после связи с сервером.', 423);
            if (in_array($r->path, ['/system/update','/system/update/rollback','/system/restore','/system/migrate'], true))
                throw new HttpException('Обновления и восстановление доступны только поставщику программы', 403);
            if (self::restricted()) {
                if (preg_match('~^/(?:bases|systems)/(\d+)(?:/|$)~', $r->path, $m)) {
                    $q = Database::pdo()->prepare('SELECT code FROM '.Database::table('systems').' WHERE id = ?');
                    $q->execute([(int)$m[1]]);
                    if (!self::allowsSystem($q->fetch() ?: [])) throw new HttpException('Профильная система не входит в лицензию',403);
                }
                if ($r->method !== 'GET' && preg_match('~^/(?:admin/systems(?:/|$)|bases/import$|systems/\d+/copy$)~', $r->path))
                    throw new HttpException('Список систем задаёт владелец лицензии',403);
            }
            if (self::hwRestricted()) self::gateHardware($r);
        }
        $mode = self::state()['mode'];
        // Дилеру — без подробностей об оплате программы (это дела завода и поставщика программы)
        if ((Auth::user()['role'] ?? '') === 'dealer' && ($mode === 'suspended' || ($mode === 'readonly' && $r->method !== 'GET' && $r->path !== '/dealer/calc'))) {
            throw new HttpException('Приём заказов временно недоступен — обратитесь к менеджеру завода', $mode === 'suspended' ? 423 : 402);
        }
        // «Только просмотр»: чтение, резервная копия и расчёт без сохранения (POST /calc — открыть изделие и увидеть цену)
        if ($mode === 'readonly' && $r->method !== 'GET' && !in_array($r->path, ['/system/backup', '/calc', '/dealer/calc'], true)) {
            if ((Auth::user()['role']??'')!=='admin') throw new HttpException('Доступен только просмотр. Обратитесь к администратору компании.',402);
            throw new HttpException('Оплата программы просрочена — она работает только для просмотра. Свои данные можно скачать в «Обновления и копии». '
                . 'Чтобы снова работать, обратитесь к поставщику программы', 402);
        }
        if ($mode === 'suspended') {
            $free = $r->method === 'GET' && (in_array($r->path, ['/system', '/system/download', '/system/export'], true) || str_starts_with($r->path, '/archive'));
            if (!$free || !Auth::can('system')) {
                throw new HttpException('Доступ к программе приостановлен поставщиком. Администратор может скачать свои данные в «Обновления и копии»', 423);
            }
        }
    }
}
