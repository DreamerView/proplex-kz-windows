<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Audit;
use App\Auth;
use App\Calc\Catalog;
use App\Csv;
use App\Database;
use App\Env;
use App\HttpException;
use App\Request;

/**
 * «Цех на планшете» — дополнительный модуль (включает администратор; у проданной копии — поставщик через MODULES в .env).
 *
 * Сотрудник подходит к станку, входит на планшете участка по своему PIN (или по логину и паролю на любом устройстве),
 * видит задания своего участка, смотрит изделие и заказ, жмёт «Начать», ставит паузу (с причиной), переходит на другой заказ
 * и отмечает сделанные изделия. Отметка участка, связанного с этапом цеха, ставит и галочку на доске выполнения задания.
 * По отметкам и времени работы — выработка за месяц: кому сколько изделий, часов и сколько начислить по расценкам.
 *
 * Надёжность: каждое действие с планшета приходит со своим ключом (pw_shop_acts) — повтор после обрыва Wi-Fi не задваивает
 * отметку; время действия, сделанного без связи, берётся с планшета (с поправкой на часы сервера, не старше 12 часов).
 */
final class ShopController
{
    /** Что видит участок на планшете. */
    public const VIEWS = [
        'profile' => 'Раскрой профиля', 'reinf' => 'Армирование (раскрой)', 'bead' => 'Раскрой штапика', 'mill' => 'Фрезеровка и дренаж', 'weld' => 'Сварка и сборка',
        'mullion' => 'Импосты', 'seal' => 'Уплотнитель', 'hardware' => 'Фурнитура', 'glass' => 'Резка стекла (карты листов)',
        'glazing' => 'Остекление', 'mosquito' => 'Москитные сетки', 'qc' => 'Контроль и упаковка', 'general' => 'Изделия (общее)',
        'igu' => 'Сборка стеклопакетов (раскрой спейсера, рамки)',
    ];
    /** Единица сдельной расценки. */
    public const RATE_PER = ['item' => 'за изделие', 'sash' => 'за створку', 'pane' => 'за стекло', 'm2' => 'за м² изделия'];
    /** Причины паузы — крупные кнопки на планшете. */
    public const PAUSES = ['break' => 'Перерыв', 'lunch' => 'Обед', 'material' => 'Жду материал', 'machine' => 'Поломка, наладка', 'other_job' => 'Другое задание', 'shift_end' => 'Конец смены'];
    /** Работа без паузы дольше — считается до этого предела (забыли нажать «Пауза»). */
    private const MAX_SESSION_H = 12;
    /** Приход по PIN не отмечается, если уход был меньше этого назад (вход после ночной смены или переработки за полночь). */
    private const AUTO_IN_GAP_H = 8;

    /** Порядок состояний в «Сейчас в цеху»: у станка, пауза, на смене, ушёл. */
    private const STATE_ORDER = ['work' => 0, 'pause' => 1, 'here' => 2, 'left' => 3];

    private static ?bool $on = null;
    private static array|null|false $term = false;
    private static ?array $stageCodes = null;
    private static bool $staleDone = false;

    private static function t(string $n): string
    {
        return Database::table($n);
    }

    // ---------- Модуль ----------

    /** Модули заданы в .env (MODULES=shop) — тогда включает и выключает только поставщик, переключатель в программе не действует. */
    public static function locked(): bool
    {
        return Env::get('MODULES') !== null;
    }

    public static function enabled(): bool
    {
        if (self::$on !== null) return self::$on;
        // Лицензия копии (панель копий) выключила модуль — выключен, что бы ни стояло в настройках
        if (!\App\Licence::module('shop')) return self::$on = false;
        if (self::locked()) {
            return self::$on = in_array('shop', array_map('trim', explode(',', mb_strtolower((string)Env::get('MODULES')))), true);
        }
        try {
            $v = Database::pdo()->query('SELECT value FROM ' . self::t('settings') . " WHERE skey = 'module_shop'")->fetchColumn();
        } catch (\Throwable $e) {
            $v = '0'; // база ещё не обновлена
        }
        return self::$on = (string)$v === '1';
    }

    private static function need(): void
    {
        if (!self::enabled()) throw new HttpException('Модуль «Цех на планшете» не подключён — обратитесь к администратору', 403);
    }

    public static function settings(): array
    {
        $s = Database::pdo()->query('SELECT skey, value FROM ' . self::t('settings') . " WHERE grp = 'shop'")->fetchAll(\PDO::FETCH_KEY_PAIR);
        return [
            'idle_min' => max(0, (int)($s['shop_idle_min'] ?? 3)),
            'show_pay' => (string)($s['shop_show_pay'] ?? '1') === '1',
            'undo_hours' => max(0.0, (float)($s['shop_undo_hours'] ?? 12)),
            'days' => max(1, (int)($s['shop_days'] ?? 45)),
            'auto_in' => (string)($s['shop_auto_in'] ?? '1') === '1',
        ];
    }

    /** Видит ли вошедший суммы выработки других (мастер цеха, отдел кадров, отчёты). */
    private static function seesPay(): bool
    {
        return Auth::can('shop', 'hr', 'reports');
    }

    /**
     * Работа, которую забыли поставить на паузу, закрывается через 12 часов после начала («автозакрытие»):
     * часы и так считаются не дольше, а «работает» больше не висит до завтра. Раз за запрос, дёшево (по индексу начала).
     */
    public static function closeStale(): void
    {
        if (self::$staleDone) return;
        self::$staleDone = true;
        // Не чаще раза в 5 минут на всю программу (метка storage/.shop_stale): опросы планшетов и экрана «Сейчас в цеху»
        // идут каждые 20–30 секунд, а запись в таблицу работ мешает отметкам. Автозакрытие запаздывает не больше чем на 5 минут.
        $mark = BASE_PATH . '/storage/.shop_stale';
        if (@filemtime($mark) > time() - 300) return;
        @touch($mark);
        $cut = time() - self::MAX_SESSION_H * 3600;
        try {
            Database::pdo()->prepare('UPDATE ' . self::t('shop_sessions') . ' SET ended_at = started_at + INTERVAL ' . self::MAX_SESSION_H . " HOUR, end_reason = 'auto'
                WHERE ended_at IS NULL AND started_at < ? AND started_at >= ?")->execute([date('Y-m-d H:i:s', $cut), date('Y-m-d H:i:s', $cut - 30 * 86400)]);
        } catch (\Throwable $e) {
            error_log('ShopController::closeStale: ' . $e->getMessage()); // не мешает показать экран
        }
    }

    /** Участки за этот запрос: плитки входа и сводки спрашивают их на каждого сотрудника — читаем из базы один раз. */
    private static array $stCache = [];

    /** Участки цеха (по порядку). */
    public static function stations(bool $all = false): array
    {
        if (isset(self::$stCache[(int)$all])) return self::$stCache[(int)$all];
        $rows = Database::pdo()->query('SELECT * FROM ' . self::t('shop_stations') . ($all ? '' : ' WHERE active = 1') . ' ORDER BY sort, id')->fetchAll();
        return self::$stCache[(int)$all] = array_map(fn($s) => [
            'id' => (int)$s['id'], 'code' => $s['code'], 'name' => $s['name'], 'icon' => $s['icon'] ?: '•', 'view' => $s['view'],
            'stage' => $s['stage'] ?: null, 'rate' => (float)$s['rate'], 'rate_per' => $s['rate_per'], 'active' => (bool)$s['active'],
        ], $rows);
    }

    private static function station(string $code): array
    {
        foreach (self::stations() as $s) if ($s['code'] === $code) return $s;
        throw new HttpException('Участок не найден или выключен — выберите участок заново', 422);
    }

    /** Этап доски выполнения, связанный с участком (если такой этап есть и включён). */
    private static function stageOf(array $st): ?string
    {
        self::$stageCodes ??= array_column(ProductionController::stages(), 'code');
        return $st['stage'] && in_array($st['stage'], self::$stageCodes, true) ? $st['stage'] : null;
    }

    private static function nowMs(): int
    {
        return (int)round(microtime(true) * 1000);
    }

    /** Время сервера → миллисекунды (планшет считает таймер работы по ним, без часовых поясов). */
    private static function ms(?string $dt): ?int
    {
        return $dt ? strtotime($dt) * 1000 : null;
    }

    private static function company(): string
    {
        return (string)Database::pdo()->query('SELECT value FROM ' . self::t('settings') . " WHERE skey = 'company_name'")->fetchColumn();
    }

    // ---------- Планшет и сотрудник ----------

    /** Подключённый планшет участка — по ключу из заголовка X-Shop-Terminal (или null). */
    private static function terminal(): ?array
    {
        if (self::$term !== false) return self::$term;
        $tok = (string)($_SERVER['HTTP_X_SHOP_TERMINAL'] ?? '');
        if (!preg_match('/^[a-f0-9]{48}$/', $tok)) return self::$term = null;
        $q = Database::pdo()->prepare('SELECT * FROM ' . self::t('shop_terminals') . ' WHERE token_hash = ? AND active = 1');
        $q->execute([hash('sha256', $tok)]);
        $t = $q->fetch();
        if (!$t) return self::$term = null;
        if (!$t['last_seen_at'] || strtotime((string)$t['last_seen_at']) < time() - 300) {
            Database::pdo()->prepare('UPDATE ' . self::t('shop_terminals') . ' SET last_seen_at = NOW() WHERE id = ?')->execute([$t['id']]);
        }
        return self::$term = ['id' => (int)$t['id'], 'name' => $t['name'], 'station' => $t['station'] ?: null];
    }

    private static function staffRow(int $uid): array
    {
        $q = Database::pdo()->prepare('SELECT area, photo_id, pin_hash, stations FROM ' . self::t('staff') . ' WHERE user_id = ?');
        $q->execute([$uid]);
        return $q->fetch() ?: ['area' => 'shop', 'photo_id' => null, 'pin_hash' => null, 'stations' => null];
    }

    /**
     * Кто работает на планшете: сборщик цеха (роль «Сборщик / монтажник», участок «цех»), роль «Цех»
     * и все, кто отмечает этапы или ведёт цех. Монтажникам на объекте планшет цеха не нужен.
     */
    private static function eligible(array $u, ?string $area = null): bool
    {
        if (($u['role'] ?? '') === 'worker') return ($area ?? self::staffRow((int)$u['id'])['area'] ?? 'shop') === 'shop';
        $caps = Auth::caps((string)$u['role'], $u['caps'] ?? null);
        return (bool)array_intersect(['*', 'jobs.progress', 'shop'], $caps);
    }

    /** Участки сотрудника: отмеченные ему, иначе — все включённые. */
    private static function myStations(array $staff): array
    {
        $all = array_column(self::stations(), 'code');
        $mine = array_values(array_intersect(array_filter(array_map('trim', explode(',', (string)($staff['stations'] ?? '')))), $all));
        return $mine ?: $all;
    }

    private static function allowed(array $staff, array $st): void
    {
        if (!in_array($st['code'], self::myStations($staff), true)) throw new HttpException('Участок «' . $st['name'] . '» вам не назначен — выберите свой', 403);
    }

    /** Вошедший сотрудник цеха (модуль включён, есть право, регистрация пройдена) → [пользователь, профиль]. */
    private static function worker(): array
    {
        self::need();
        $u = Auth::user();
        if (!$u || empty($u['id'])) throw new HttpException('Войдите в программу', 401);
        $uid = (int)$u['id'];
        // Профиль сотрудника и отметка регистрации — одним запросом (планшет спрашивает каждые 20–30 секунд;
        // раньше здесь были полный Auth::me и запись в базу на каждый запрос)
        $q = Database::pdo()->prepare('SELECT area, photo_id, pin_hash, stations, pw_temp, onboarded_at FROM ' . self::t('staff') . ' WHERE user_id = ?');
        $q->execute([$uid]);
        $row = $q->fetch() ?: null;
        if (!self::eligible($u, $row['area'] ?? 'shop')) throw new HttpException('Планшет цеха — для сотрудников цеха (сборщики, роль «Цех» и те, кто отмечает этапы)', 403);
        // Регистрация не пройдена — как Auth::onboardPending: нет профиля, временный пароль или нет даты регистрации
        if (($u['role'] ?? '') === 'worker' && (!$row || $row['pw_temp'] || !$row['onboarded_at'])) {
            throw new HttpException('Сначала пройдите регистрацию в личном кабинете: свой пароль, фото, данные, удостоверение', 403);
        }
        if (!$row) {
            HrController::ensureStaff($uid); // профиля ещё нет — создаётся (участок «цех»)
            return [$u, self::staffRow($uid)];
        }
        return [$u, ['area' => $row['area'], 'photo_id' => $row['photo_id'], 'pin_hash' => $row['pin_hash'], 'stations' => $row['stations']]];
    }

    /**
     * Смена (отметки «Пришёл / Ушёл») — только у роли «Сборщик / монтажник»: открыта ли (приход без ухода),
     * время прихода и последний уход за сегодня.
     */
    private static function attendance(int $uid): array
    {
        $o = HrController::openShift($uid);
        $q = Database::pdo()->prepare('SELECT MAX(out_at) FROM ' . self::t('attendance') . ' WHERE user_id = ? AND out_at >= ?');
        $q->execute([$uid, date('Y-m-d 00:00:00')]);
        return ['open' => (bool)$o, 'in_at' => $o['in_at'] ?? null, 'out_at' => $q->fetchColumn() ?: null];
    }

    /**
     * Конец смены с планшета («Конец смены» или «Ушёл»): уход по времени действия — у той отметки «Пришёл», что была
     * открыта в этот момент. Действие, пришедшее после обрыва связи на следующий день, не закроет новую смену.
     * @param int|null $rt время действия с планшета как есть (уже по часам сервера)
     */
    private static function shiftOut(int $uid, string $at, ?int $rt): void
    {
        $t = $rt ?? strtotime($at);
        if ($t < time() - 48 * 3600) return; // совсем старое действие — уход поправит отдел кадров
        HrController::lockStaff($uid);
        $o = HrController::openShift($uid, true, $t);
        if ($o) HrController::clockOut($o, date('Y-m-d H:i:s', $t));
    }

    /** Время действия с планшета как есть (без 12-часового предела), не из будущего; null — не передано. */
    private static function rawWhen(mixed $ms): ?int
    {
        $t = is_numeric($ms) ? (int)floor((float)$ms / 1000) : 0;
        return $t > 0 ? min($t, time()) : null;
    }

    private static function userInfo(array $u): array
    {
        $uid = (int)$u['id'];
        $s = self::staffRow($uid);
        $ok = self::eligible($u, $s['area'] ?? null);
        $me = Auth::me()['user'] ?? [];
        return [
            'id' => $uid, 'name' => $u['name'], 'role' => $u['role'], 'role_label' => $me['role_label'] ?? $u['role'],
            'eligible' => $ok, 'onboard' => (bool)($me['onboard'] ?? false), 'pin' => !empty($s['pin_hash']), 'photo' => !empty($s['photo_id']),
            'stations' => $ok ? self::myStations($s) : [], 'manage' => Auth::can('shop'),
            'attendance' => $u['role'] === 'worker' ? self::attendance($uid) : null,
        ];
    }

    /**
     * Сотрудники для экрана входа планшета: кто задал PIN; here — назначен на участок планшета (или на любой);
     * state — где он сегодня (work, pause, here — на смене, left — ушёл; null — сегодня не появлялся), att_in — приход «чч:мм».
     */
    private static function terminalWorkers(array $term, bool $withState = true): array
    {
        $rows = Database::pdo()->query('SELECT u.id, u.name, u.role, u.caps, s.area, s.photo_id, s.stations FROM ' . self::t('users') . ' u JOIN '
            . self::t('staff') . ' s ON s.user_id = u.id WHERE u.active = 1 AND s.pin_hash IS NOT NULL ORDER BY u.name')->fetchAll();
        $out = [];
        foreach ($rows as $r) {
            if (!self::eligible($r, $r['area'])) continue;
            $mine = self::myStations($r);
            $out[] = ['id' => (int)$r['id'], 'name' => $r['name'], 'photo' => !empty($r['photo_id']),
                'here' => !$term['station'] || in_array($term['station'], $mine, true)];
        }
        if (!$withState) return $out;
        $now = self::presence(array_column($out, 'id'));
        foreach ($out as &$w) {
            $w['state'] = $now[$w['id']]['state'] ?? null;
            $w['att_in'] = $now[$w['id']]['att_in'] ?? null;
        }
        unset($w);
        return $out;
    }

    /**
     * Кто где сегодня — общее для «Сейчас в цеху», плиток входа на планшете и личного кабинета:
     *   work  — у станка (открытая работа);
     *   pause — на паузе: последняя работа сегодня закончена паузой или переходом (не «Конец смены»), уход не отмечен;
     *   here  — на смене: приход отмечен, но не работает и не на паузе;
     *   left  — ушёл: отметил уход сегодня или закончил смену на планшете («Конец смены», «Закончить», автозакрытие).
     * Кого сегодня не было — нет в ответе.
     * @param int[]|null $uids только эти сотрудники (null — все)
     * @return array<int, array> user_id → {state, station, station_name, job_id, number, since_ms, reason, att_in, att_out}
     */
    public static function presence(?array $uids = null): array
    {
        if ($uids !== null) {
            $uids = array_values(array_unique(array_map('intval', $uids)));
            if (!$uids) return [];
        }
        self::closeStale();
        $pdo = Database::pdo();
        $only = fn(string $col) => $uids === null ? '' : " AND $col IN (" . implode(',', $uids) . ')';
        $day = date('Y-m-d 00:00:00');
        // Работа: открытая (после автозакрытия — не старше 12 часов) и законченная сегодня
        $q = $pdo->prepare('SELECT ss.user_id, ss.job_id, ss.station, ss.started_at, ss.ended_at, ss.end_reason, j.number FROM ' . self::t('shop_sessions') . ' ss LEFT JOIN '
            . self::t('jobs') . ' j ON j.id = ss.job_id WHERE ss.started_at >= ?' . $only('ss.user_id') . ' ORDER BY ss.started_at, ss.id');
        $q->execute([date('Y-m-d H:i:s', strtotime($day) - self::MAX_SESSION_H * 3600)]);
        $open = $last = [];
        foreach ($q->fetchAll() as $x) {
            $id = (int)$x['user_id'];
            if (!$x['ended_at']) $open[$id] = $x;
            elseif ($x['ended_at'] >= $day && (!isset($last[$id]) || $x['ended_at'] >= $last[$id]['ended_at'])) $last[$id] = $x;
        }
        // Отметки «Пришёл / Ушёл»: открытая смена (за 20 часов), первый приход и последний уход за сегодня
        $q = $pdo->prepare('SELECT user_id, in_at, out_at FROM ' . self::t('attendance') . ' WHERE day >= ?' . $only('user_id') . ' ORDER BY in_at');
        $q->execute([date('Y-m-d', time() - 20 * 3600)]);
        $openFrom = date('Y-m-d H:i:s', time() - 20 * 3600);
        $att = [];
        foreach ($q->fetchAll() as $x) {
            $id = (int)$x['user_id'];
            $a = $att[$id] ?? ['open' => null, 'first' => null, 'out' => null];
            if (!$x['out_at'] && $x['in_at'] >= $openFrom) $a['open'] = $x['in_at'];
            if ($x['in_at'] >= $day) $a['first'] ??= $x['in_at'];
            if ($x['out_at'] && $x['out_at'] >= $day) $a['out'] = max($a['out'] ?? '', $x['out_at']);
            $att[$id] = $a;
        }
        $names = array_column(self::stations(true), 'name', 'code');
        $hm = fn(?string $dt) => $dt ? substr($dt, 11, 5) : null;
        $out = [];
        foreach (array_unique([...array_keys($open), ...array_keys($last), ...array_keys($att)]) as $id) {
            $o = $open[$id] ?? null;
            $l = $last[$id] ?? null;
            $a = $att[$id] ?? ['open' => null, 'first' => null, 'out' => null];
            $reason = (string)($l['end_reason'] ?? '');
            $paused = $l && ($reason === 'switch' || (str_starts_with($reason, 'pause') && $reason !== 'pause:shift_end'));
            $at = null; // работа, по которой состояние (у станка или пауза)
            if ($o) {
                [$state, $since, $at] = ['work', $o['started_at'], $o];
            } elseif ($a['open']) {
                // Пауза — если поставлена в эту смену; иначе просто на смене
                [$state, $since, $at] = $paused && $l['ended_at'] >= $a['open'] ? ['pause', $l['ended_at'], $l] : ['here', $a['open'], null];
            } elseif ($a['out'] && (!$l || $l['ended_at'] <= $a['out'])) {
                [$state, $since] = ['left', $a['out']];
            } elseif ($l) {
                // Без отметок прихода (роль «Цех», мастер или приход не отмечен) — по последней работе
                [$state, $since, $at] = $paused ? ['pause', $l['ended_at'], $l] : [$reason === 'done' ? 'here' : 'left', $l['ended_at'], null];
            } else {
                continue; // только вчерашние отметки
            }
            $code = $state === 'pause' ? ($reason === 'switch' ? 'other_job' : substr($reason, 6)) : null;
            $ref = $o ?? $l; // последняя работа, открытая или законченная
            $out[$id] = ['state' => $state, 'station' => $at['station'] ?? null, 'station_name' => $at ? ($names[$at['station']] ?? $at['station']) : null,
                'job_id' => $at ? (int)$at['job_id'] : null, 'number' => $at['number'] ?? null, 'since_ms' => self::ms($since),
                'reason' => $code !== null ? (self::PAUSES[$code] ?? 'Пауза') : null,
                // Уход, после которого он снова взялся за работу (поздний «Конец смены» из очереди или работа после ухода), — не показываем
                'att_in' => $hm($a['open'] ?? $a['first']), 'att_out' => $a['open'] || ($ref && $a['out'] && $a['out'] < $ref['started_at']) ? null : $hm($a['out'])];
        }
        return $out;
    }

    // ---------- Без входа: экран планшета, PIN, фото ----------

    /** Состояние для планшета: модуль, планшет, кто вошёл, участки, сотрудники для входа по PIN. */
    public static function boot(Request $r): array
    {
        $on = self::enabled();
        $term = $on ? self::terminal() : null;
        $u = Auth::user();
        if ($on && $u && !empty($u['id'])) self::closeStale();
        $out = [
            'module' => $on, 'now' => self::nowMs(), 'company' => self::company(),
            'terminal' => $term, 'terminal_bad' => $on && !$term && !empty($_SERVER['HTTP_X_SHOP_TERMINAL']),
            'user' => $u && !empty($u['id']) ? self::userInfo($u) : null,
            'stations' => [], 'workers' => [], 'pauses' => self::PAUSES, 'settings' => null,
        ];
        if (!$on) return $out;
        $out['settings'] = self::settings();
        if ($term || $out['user']) $out['stations'] = self::stations();
        if ($term) $out['workers'] = self::terminalWorkers($term);
        return $out;
    }

    /**
     * Вход по PIN — только с подключённого планшета: {user_id, pin}. 5 ошибок подряд — пауза 5 минут (как у пароля).
     * Ответ — как boot() и ещё: auto_in — приход, отмеченный этим входом (первый вход сборщика за день), resume — куда
     * вернуться: открытая работа, иначе последняя сегодняшняя пауза на своём участке.
     */
    public static function pin(Request $r): array
    {
        self::need();
        $term = self::terminal() ?? throw new HttpException('Вход по PIN — только с подключённого планшета цеха. Войдите по логину и паролю', 403);
        $in = $r->json();
        $q = Database::pdo()->prepare('SELECT u.*, s.pin_hash, s.area FROM ' . self::t('users') . ' u JOIN ' . self::t('staff') . ' s ON s.user_id = u.id WHERE u.id = ? AND u.active = 1');
        $q->execute([(int)($in['user_id'] ?? 0)]);
        $u = $q->fetch();
        if (!$u || !$u['pin_hash'] || !self::eligible($u, $u['area'])) throw new HttpException('Сотрудник не найден — войдите по логину и паролю', 404);
        if ($u['locked_until'] && strtotime((string)$u['locked_until']) > time()) {
            throw new HttpException('Много неверных попыток — подождите 5 минут или войдите по паролю позже', 429);
        }
        $pin = (string)($in['pin'] ?? '');
        if (!preg_match('/^\d{4,6}$/', $pin) || !password_verify($pin, (string)$u['pin_hash'])) {
            Auth::failed($u);
            $left = 4 - (int)$u['failed'];
            throw new HttpException($left > 0 ? 'Неверный PIN' . ($left <= 2 ? " — осталось попыток: $left" : '') : 'Неверный PIN — вход закрыт на 5 минут', 422, ['pin' => 'Неверный PIN']);
        }
        Auth::enter($u, 'Вход на планшете цеха «' . $term['name'] . '»');
        self::closeStale();
        $uid = (int)$u['id'];
        $autoIn = self::autoIn($u, $term);
        $resume = self::resume($uid, self::staffRow($uid));
        return self::boot($r) + ['auto_in' => $autoIn, 'resume' => $resume];
    }

    /**
     * Приход по первому за день входу по PIN (настройка shop_auto_in): только сборщик, прошедший регистрацию,
     * без открытой смены, без отметок за сегодня и без ухода за последние 8 часов — случайный вход вечером
     * (или утром после ночной смены) смену заново не откроет.
     */
    private static function autoIn(array $u, array $term): ?array
    {
        if (($u['role'] ?? '') !== 'worker' || !self::settings()['auto_in'] || (Auth::me()['user']['onboard'] ?? true)) return null;
        $uid = (int)$u['id'];
        $pdo = Database::pdo();
        $at = null;
        $pdo->beginTransaction();
        try {
            HrController::lockStaff($uid);
            $q = $pdo->prepare('SELECT COUNT(*) FROM ' . self::t('attendance') . ' WHERE user_id = ? AND (day = ? OR out_at >= ?)');
            $q->execute([$uid, date('Y-m-d'), date('Y-m-d H:i:s', time() - self::AUTO_IN_GAP_H * 3600)]);
            if (!(int)$q->fetchColumn() && !HrController::openShift($uid, true)) {
                $at = date('Y-m-d H:i:s');
                HrController::clockIn($uid, $at, null, mb_substr('Планшет «' . $term['name'] . '»', 0, 255));
            }
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            error_log('ShopController::autoIn: ' . $e->getMessage()); // вход важнее — приход можно отметить кнопкой
            return null;
        }
        return $at ? ['in_at' => $at, 'in_ms' => self::ms($at)] : null;
    }

    /** Куда вернуть сотрудника после входа: открытая работа, иначе последняя сегодняшняя пауза — на участке, что ему ещё назначен. */
    private static function resume(int $uid, array $staff): ?array
    {
        $mine = self::myStations($staff);
        $pick = null;
        $my = self::mySession($uid);
        if ($my && in_array($my['station'], $mine, true)) $pick = [$my['job_id'], $my['station']];
        if (!$pick) {
            $best = -1;
            foreach (self::myPaused($uid) as $k => $p) {
                [$job, $station] = explode('|', (string)$k, 2);
                if (in_array($station, $mine, true) && $p['at_ms'] > $best) { $best = $p['at_ms']; $pick = [(int)$job, $station]; }
            }
        }
        if (!$pick) return null;
        $q = Database::pdo()->prepare('SELECT number FROM ' . self::t('jobs') . ' WHERE id = ?');
        $q->execute([$pick[0]]);
        $job = $q->fetch();
        return $job ? ['job_id' => $pick[0], 'station' => $pick[1], 'number' => $job['number'] ?: null] : null; // задание удалили — на главную
    }

    /** Фото сотрудника для экрана входа: с подключённого планшета — только тех, кто задал PIN. */
    public static function photo(Request $r, array $p): never
    {
        self::need();
        $id = (int)$p['id'];
        $term = self::terminal();
        $u = Auth::user();
        $ok = $term ? in_array($id, array_column(self::terminalWorkers($term, false), 'id'), true) : ($u && ((int)$u['id'] === $id || Auth::can('shop', 'hr')));
        $s = $ok ? self::staffRow($id) : [];
        $f = !empty($s['photo_id']) ? FileController::find((int)$s['photo_id']) : null;
        if (!$f) throw new HttpException('Фото нет', 404);
        FileController::send($f);
    }

    // ---------- Сотрудник: задания, работа, отметки ----------

    /** Задания участка: что осталось сделать, кто сейчас работает, моя работа и пауза. ?station=код */
    public static function tasks(Request $r): array
    {
        [$u, $s] = self::worker();
        $uid = (int)$u['id'];
        $st = self::station((string)($r->query['station'] ?? ''));
        self::allowed($s, $st);
        $set = self::settings();
        $pdo = Database::pdo();
        $q = $pdo->prepare('SELECT * FROM ' . self::t('jobs') . " WHERE created_at >= ? AND (status <> 'done' OR updated_at >= ?) ORDER BY id DESC LIMIT 150");
        $q->execute([date('Y-m-d H:i:s', time() - $set['days'] * 86400), date('Y-m-d H:i:s', time() - 2 * 86400)]);
        $jobs = $q->fetchAll();
        // Кто сейчас работает (открытая работа) — по всем заданиям участка разом
        $open = $pdo->prepare('SELECT ss.job_id, ss.user_id, ss.started_at, u.name FROM ' . self::t('shop_sessions') . ' ss JOIN ' . self::t('users')
            . ' u ON u.id = ss.user_id WHERE ss.ended_at IS NULL AND ss.station = ?');
        $open->execute([$st['code']]);
        $working = [];
        foreach ($open->fetchAll() as $o) $working[(int)$o['job_id']][] = ['id' => (int)$o['user_id'], 'name' => $o['name'], 'since_ms' => self::ms($o['started_at'])];
        $my = self::mySession($uid);
        $paused = self::myPaused($uid);
        // Изделия и отметки всех заданий списка — несколькими запросами на весь список, а не по запросу на каждое задание
        $jids = array_map('intval', array_column($jobs, 'id'));
        $unitsAll = ProductionController::unitsMany($jids);
        $doneAll = self::doneMaps(array_keys($unitsAll), $st, $uid);
        $out = [];
        foreach ($jobs as $j) {
            $jid = (int)$j['id'];
            $units = $unitsAll[$jid] ?? [];
            if (!$units) continue;
            $done = $doneAll[$jid] ?? [];
            $orders = [];
            foreach ($units as $un) $orders[$un['order_number']] ??= ['number' => $un['order_number'], 'client' => $un['client']];
            $mine = $my && $my['job_id'] === $jid && $my['station'] === $st['code'] ? ['state' => 'work', 'since_ms' => $my['started_ms']]
                : (isset($paused[$jid . '|' . $st['code']]) ? ['state' => 'pause'] + $paused[$jid . '|' . $st['code']] : null);
            $out[] = [
                'id' => $jid, 'number' => $j['number'], 'title' => $j['title'], 'due_date' => $j['due_date'], 'status' => $j['status'],
                'notes' => $j['notes'] ? mb_substr($j['notes'], 0, 200) : null, 'created_at' => $j['created_at'],
                'overdue' => $j['due_date'] && $j['due_date'] < date('Y-m-d'),
                'orders' => array_values($orders), 'total' => count($units), 'done' => count(array_intersect_key($done, array_flip(array_column($units, 'mark')))),
                'working' => array_values(array_filter($working[$jid] ?? [], fn($w) => $w['id'] !== $uid)), 'my' => $mine,
            ];
        }
        // Сначала моя работа и мои паузы, потом просроченные, потом по сроку; сделанные — в конце
        usort($out, function ($a, $b) {
            $k = fn($x) => [$x['done'] >= $x['total'] ? 1 : 0, $x['my'] ? ($x['my']['state'] === 'work' ? 0 : 1) : 2, $x['overdue'] ? 0 : 1, $x['due_date'] ?: '9999', -$x['id']];
            return $k($a) <=> $k($b);
        });
        // Начислено — только если сотруднику показывают заработок (или он сам видит выработку цеха)
        $today = self::summary($uid, date('Y-m-d 00:00:00'), date('Y-m-d 00:00:00', strtotime('+1 day')), $set);
        if (!$set['show_pay'] && !self::seesPay()) { $today['amount'] = null; foreach ($today['stations'] as &$x) $x['amount'] = null; unset($x); }
        return ['station' => $st, 'jobs' => $out, 'current' => $my ? $my + ['number' => self::jobNumber($my['job_id'])] : null,
            'today' => $today, 'now' => self::nowMs()];
    }

    /** Задание для участка: изделия с эскизами, что делать на участке (раскрой, фурнитура, стёкла…), кто что отметил. */
    public static function job(Request $r, array $p): array
    {
        [$u, $s] = self::worker();
        $st = self::station((string)($r->query['station'] ?? ''));
        self::allowed($s, $st);
        $job = ProductionController::find((int)$p['id']);
        $cut = in_array($st['view'], ['profile', 'reinf', 'bead', 'mosquito'], true);
        $sheets = ProductionController::sheetsData($job, $cut);
        // Штапик режется потом и отдельно: есть включённый участок «Раскрой штапика» — у пилы профиля его карт нет,
        // нет такого участка — штапик остаётся у пилы профиля последним разделом («режется отдельно»)
        $beadApart = $st['view'] === 'profile' && in_array('bead', array_column(self::stations(), 'view'), true);
        // Москитный профиль и полотно режет участок «Москитные сетки»; нет включённого такого участка —
        // профиль сеток остаётся у пилы профиля последним разделом
        $mosqApart = in_array('mosquito', array_column(self::stations(), 'view'), true);
        $meshCloth = null;
        if ($cut && $sheets['cutting']) {
            $isReinf = fn($a) => str_starts_with((string)$a['role'], 'reinf_');
            $isBead = fn($a) => $a['role'] === 'bead';
            $isMosq = fn($a) => $a['role'] === 'mosq_profile';
            $keep = match ($st['view']) {
                'reinf' => $isReinf,
                'bead' => $isBead,
                'mosquito' => $isMosq,
                default => fn($a) => !$isReinf($a) && !($beadApart && $isBead($a)) && !($mosqApart && $isMosq($a)),
            };
            $sheets['cutting']['articles'] = array_values(array_filter($sheets['cutting']['articles'], $keep));
            if ($st['view'] === 'mosquito') $meshCloth = $sheets['cutting']['mesh_cloth'] ?? [];
            unset($sheets['cutting']['remnants'], $sheets['cutting']['from_remnants'], $sheets['cutting']['mesh_cloth']);
        }
        $glassCut = null;
        if ($st['view'] === 'glass') {
            $catalog = new Catalog();
            $opt = GlassCutController::options($catalog->settings());
            $ids = Database::pdo()->query('SELECT order_id FROM ' . self::t('job_orders') . ' WHERE job_id = ' . $job['id'])->fetchAll(\PDO::FETCH_COLUMN);
            $glassCut = GlassCutController::build(array_map('intval', $ids), $catalog, $opt['deduct'], $opt['temper_one'] === 'наружное') + ['options' => $opt,
                'formats' => Database::pdo()->query('SELECT id, name, w, h, glass FROM ' . self::t('glass_sheets') . ' WHERE active = 1 ORDER BY sort, w, h, id')->fetchAll()];
        }
        // Сборка стеклопакетов: раскрой спейсера пачками, рамки для сборки, расход бутила, тиокола, сита — без цен
        // (как GET /cutting/spacers; pref, mode, bundle, bar[группа] из запроса — тот же выбор, что на странице раскроя)
        $iguCut = null;
        if ($st['view'] === 'igu') {
            $ids = Database::pdo()->query('SELECT order_id FROM ' . self::t('job_orders') . ' WHERE job_id = ' . $job['id'])->fetchAll(\PDO::FETCH_COLUMN);
            $q = array_map(fn($v) => is_scalar($v) ? (string)$v : '', array_intersect_key($r->query, ['pref' => 1, 'mode' => 1, 'bundle' => 1]));
            $iguCut = SpacerCutController::build(array_map('intval', $ids), $q, is_array($r->query['bar'] ?? null) ? $r->query['bar'] : [], false);
        }
        $orders = Database::pdo()->query('SELECT o.id, o.number, o.install_date, c.name client_name FROM ' . self::t('job_orders') . ' jo JOIN ' . self::t('orders')
            . ' o ON o.id = jo.order_id LEFT JOIN ' . self::t('clients') . ' c ON c.id = o.client_id WHERE jo.job_id = ' . $job['id'] . ' ORDER BY o.id')->fetchAll();
        $kitGroups = ['hardware' => ['Фурнитура', 'Фурнитура: крепёж и аксессуары'], 'seal' => ['Уплотнитель'], 'mosquito' => ['Москитные сетки'], 'qc' => ['Соединения и крепёж', 'Комплектующие и расходники']][$st['view']] ?? [];
        $units = ProductionController::units($job['id']); // и для списка изделий, и для отметок (state) — один раз
        return ['data' => [
            'job' => ['id' => $job['id'], 'number' => $job['number'], 'title' => $job['title'], 'due_date' => $job['due_date'], 'status' => $job['status'], 'notes' => $job['notes']],
            'orders' => $orders, 'station' => $st, 'units' => $units,
            'products' => $sheets['products'], 'glass' => $sheets['glass'], 'meshes' => $sheets['meshes'],
            'kit' => array_values(array_filter($sheets['kit'], fn($k) => in_array($k['group'], $kitGroups, true))),
            'cutting' => $sheets['cutting'], 'bead_apart' => $beadApart, 'mosq_apart' => $mosqApart, 'mesh_cloth' => $meshCloth,
            'glass_cut' => $glassCut, 'errors' => $sheets['errors'],
            'hint' => self::stageHint($st), 'state' => self::state($job, $st, (int)$u['id'], $units),
        ] + ($iguCut !== null ? ['igu_cut' => $iguCut] : [])];
    }

    /** Лёгкое обновление открытого задания: отметки и кто работает (планшет спрашивает раз в 20 секунд). */
    public static function jobState(Request $r, array $p): array
    {
        [$u, $s] = self::worker();
        $st = self::station((string)($r->query['station'] ?? ''));
        self::allowed($s, $st);
        return ['state' => self::state(ProductionController::find((int)$p['id']), $st, (int)$u['id'])];
    }

    /**
     * Действие с планшета: {uid, type, job_id, station, at, marks?, reason?}.
     * type: start — начать (другая открытая работа закрывается), pause — пауза с причиной, stop — закончить,
     * done — изделия сделаны, undo — отменить свою отметку, leave — ушёл со смены ({uid, type, at}, без задания и участка).
     * «Конец смены» (pause с причиной shift_end) и leave отмечают и уход сборщика — в той же транзакции.
     * Повтор с тем же uid ничего не меняет. В ответе attendance — смена сборщика (у других ролей — null).
     */
    public static function act(Request $r): array
    {
        [$u, $s] = self::worker();
        $uid = (int)$u['id'];
        $in = $r->json();
        $key = (string)($in['uid'] ?? '');
        if (!preg_match('/^[A-Za-z0-9-]{8,36}$/', $key)) throw new HttpException('Действие без ключа — обновите страницу', 422);
        $type = (string)($in['type'] ?? '');
        if (!in_array($type, ['start', 'pause', 'stop', 'done', 'undo', 'leave'], true)) throw new HttpException('Неизвестное действие', 422);
        $leave = $type === 'leave';
        $job = $leave ? null : ProductionController::find((int)($in['job_id'] ?? 0));
        $st = $leave ? null : self::station((string)($in['station'] ?? ''));
        if ($st) self::allowed($s, $st);
        $at = self::when($in['at'] ?? null);
        $marks = array_values(array_unique(array_filter(array_map('strval', (array)($in['marks'] ?? [])))));
        $reason = is_string($in['reason'] ?? null) && isset(self::PAUSES[$in['reason']]) ? $in['reason'] : 'break';
        $worker = ($u['role'] ?? '') === 'worker';
        $shiftEnd = $leave || ($type === 'pause' && $reason === 'shift_end');
        // Время нажатия как есть: действие из очереди (нет Wi-Fi) может дойти и через сутки — работа закрывается и
        // начинается этим временем, а не «сейчас»; при раннем «сейчас» — то же, что when()
        $raw = self::rawWhen($in['at'] ?? null);
        $past = $raw !== null && $raw < time() - self::MAX_SESSION_H * 3600 ? $raw : null; // старше 12 часов
        $rt = $shiftEnd ? $raw : null;
        $endAt = $raw !== null ? date('Y-m-d H:i:s', $raw) : $at;
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            // Конец смены меняет и табель: строка сотрудника — первой, как у «Ушёл» в кабинете (одновременные запросы ждут, а не сцепляются)
            if ($shiftEnd) HrController::lockStaff($uid);
            $ins = $pdo->prepare('INSERT IGNORE INTO ' . self::t('shop_acts') . ' (uid, user_id) VALUES (?, ?)');
            $ins->execute([$key, $uid]);
            $dup = $ins->rowCount() === 0;
            if (!$dup) {
                match ($type) {
                    'start' => $past !== null ? self::startPast($uid, $job, $st, $past) : self::start($uid, $job, $st, $at),
                    'pause' => self::close($uid, 'pause:' . $reason, $endAt, $raw),
                    'stop' => self::close($uid, 'stop', $endAt, $raw),
                    'done' => self::done($uid, $job, $st, $marks, $at, $past),
                    'undo' => self::undo($uid, $job, $st, $marks),
                    'leave' => self::close($uid, 'pause:shift_end', $endAt, $raw),
                };
                if ($worker && $shiftEnd) self::shiftOut($uid, $at, $rt);
            }
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
        // Старые ключи действий больше не нужны (повтор приходит в течение минут, не недель)
        if (random_int(1, 50) === 1) $pdo->exec('DELETE FROM ' . self::t('shop_acts') . " WHERE created_at < NOW() - INTERVAL 30 DAY");
        return ['ok' => true, 'dup' => $dup, 'state' => $leave ? null : self::state($job, $st, $uid), 'attendance' => $worker ? self::attendance($uid) : null];
    }

    /** PIN для входа на планшете: {pin, password} — 4–6 цифр; подтверждается своим паролем. */
    public static function setPin(Request $r): array
    {
        [$u] = self::worker();
        $uid = (int)$u['id'];
        $in = $r->json();
        $pin = (string)($in['pin'] ?? '');
        if (!preg_match('/^\d{4,6}$/', $pin)) throw new HttpException('PIN — от 4 до 6 цифр', 422, ['pin' => 'От 4 до 6 цифр']);
        if (preg_match('/^(\d)\1+$/', $pin) || str_contains('01234567890', $pin) || str_contains('09876543210', $pin)) {
            throw new HttpException('Слишком простой PIN: не берите одинаковые цифры или цифры подряд', 422, ['pin' => 'Слишком простой']);
        }
        $q = Database::pdo()->prepare('SELECT * FROM ' . self::t('users') . ' WHERE id = ?');
        $q->execute([$uid]);
        $row = $q->fetch();
        if ($row['locked_until'] && strtotime((string)$row['locked_until']) > time()) throw new HttpException('Много неверных попыток — подождите 5 минут', 429);
        if (!password_verify((string)($in['password'] ?? ''), (string)$row['password_hash'])) {
            Auth::failed($row);
            throw new HttpException('Неверный пароль', 422, ['password' => 'Неверный пароль']);
        }
        Database::pdo()->prepare('UPDATE ' . self::t('staff') . ' SET pin_hash = ? WHERE user_id = ?')->execute([password_hash($pin, PASSWORD_DEFAULT), $uid]);
        Audit::log('staff', $uid, 'update', 'Сотрудник задал PIN для входа на планшете цеха');
        return ['user' => self::userInfo($u)];
    }

    /** Моя выработка: сегодня и за месяц (изделия, часы, начислено — если показ разрешён), последние отметки. ?month=ГГГГ-ММ */
    public static function mine(Request $r): array
    {
        [$u] = self::worker();
        $uid = (int)$u['id'];
        $set = self::settings();
        [$m, $from, $to] = self::month($r->query['month'] ?? null);
        $pay = $set['show_pay'] || Auth::can('shop', 'hr', 'reports');
        $names = array_column(self::stations(true), 'name', 'code');
        $q = Database::pdo()->prepare('SELECT d.*, j.number FROM ' . self::t('shop_done') . ' d LEFT JOIN ' . self::t('jobs') . ' j ON j.id = d.job_id
            WHERE d.user_id = ? AND d.done_at >= ? AND d.done_at < ? ORDER BY d.done_at DESC LIMIT 60');
        $q->execute([$uid, $from, $to]);
        $undoFrom = date('Y-m-d H:i:s', (int)(time() - $set['undo_hours'] * 3600));
        $recent = array_map(fn($d) => ['job_id' => (int)$d['job_id'], 'number' => $d['number'], 'mark' => $d['mark'], 'station' => $d['station'],
            'station_name' => $names[$d['station']] ?? $d['station'], 'at' => $d['done_at'], 'amount' => $pay ? (float)$d['amount'] : null,
            'undo' => $d['done_at'] >= $undoFrom], $q->fetchAll());
        $today = self::summary($uid, date('Y-m-d 00:00:00'), date('Y-m-d 00:00:00', strtotime('+1 day')), $set);
        $month = self::summary($uid, $from, $to, $set);
        if (!$pay) { $today['amount'] = null; $month['amount'] = null; foreach ($month['stations'] as &$x) $x['amount'] = null; unset($x); }
        return ['month' => $m, 'today' => $today, 'total' => $month, 'recent' => $recent, 'pay' => $pay];
    }

    // ---------- Работа и отметки (внутри act) ----------

    /** Время действия: с планшета (уже по часам сервера) — если не старше 12 часов и не из будущего; иначе — сейчас. */
    private static function when(mixed $ms): string
    {
        $t = is_numeric($ms) ? (int)floor((float)$ms / 1000) : 0;
        if ($t <= 0 || $t > time() + 120 || $t < time() - 12 * 3600) $t = time();
        return date('Y-m-d H:i:s', min($t, time()));
    }

    private static function mySession(int $uid): ?array
    {
        $q = Database::pdo()->prepare('SELECT * FROM ' . self::t('shop_sessions') . ' WHERE user_id = ? AND ended_at IS NULL ORDER BY id DESC LIMIT 1');
        $q->execute([$uid]);
        $x = $q->fetch();
        return $x ? ['id' => (int)$x['id'], 'job_id' => (int)$x['job_id'], 'station' => $x['station'], 'started_at' => $x['started_at'], 'started_ms' => self::ms($x['started_at'])] : null;
    }

    /** Мои паузы за сегодня: задание|участок → причина и время (если после паузы к нему не возвращался). */
    private static function myPaused(int $uid): array
    {
        $q = Database::pdo()->prepare('SELECT job_id, station, ended_at, end_reason FROM ' . self::t('shop_sessions') . ' WHERE user_id = ? AND started_at >= ? ORDER BY id');
        $q->execute([$uid, date('Y-m-d 00:00:00')]);
        $out = [];
        foreach ($q->fetchAll() as $x) {
            $k = $x['job_id'] . '|' . $x['station'];
            $reason = (string)$x['end_reason'];
            if ($x['ended_at'] && (str_starts_with($reason, 'pause') || $reason === 'switch' || $reason === 'logout')) {
                $code = str_starts_with($reason, 'pause:') ? substr($reason, 6) : ($reason === 'switch' ? 'other_job' : 'break');
                $out[$k] = ['at' => $x['ended_at'], 'at_ms' => self::ms($x['ended_at']), 'reason' => self::PAUSES[$code] ?? 'Пауза'];
            } else {
                unset($out[$k]);
            }
        }
        return $out;
    }

    private static function jobNumber(int $id): ?string
    {
        $q = Database::pdo()->prepare('SELECT number FROM ' . self::t('jobs') . ' WHERE id = ?');
        $q->execute([$id]);
        return $q->fetchColumn() ?: null;
    }

    private static function start(int $uid, array $job, array $st, string $at): void
    {
        $my = self::mySession($uid);
        if ($my && $my['job_id'] === $job['id'] && $my['station'] === $st['code']) return; // уже в работе
        if ($my) self::close($uid, 'switch', $at);
        Database::pdo()->prepare('INSERT INTO ' . self::t('shop_sessions') . ' (user_id, job_id, station, started_at, terminal_id) VALUES (?, ?, ?, ?, ?)')
            ->execute([$uid, $job['id'], $st['code'], $at, self::terminal()['id'] ?? null]);
    }

    /**
     * «Начать» из очереди, дошедшее позже 12 часов: работа — с времени нажатия и не дольше 12 часов (как закрыло бы
     * автозакрытие) и не дальше следующей работы; начатую позже не трогаем. Пауза или уход из той же очереди
     * закончит её своим временем (close с before).
     */
    private static function startPast(int $uid, array $job, array $st, int $t): void
    {
        $pdo = Database::pdo();
        $b = date('Y-m-d H:i:s', $t);
        $cover = function () use ($pdo, $uid, $b): ?array { // работа, шедшая в момент t
            $q = $pdo->prepare('SELECT job_id, station FROM ' . self::t('shop_sessions') . ' WHERE user_id = ? AND started_at <= ? AND (ended_at IS NULL OR ended_at > ?) ORDER BY started_at DESC LIMIT 1');
            $q->execute([$uid, $b, $b]);
            return $q->fetch() ?: null;
        };
        $c = $cover();
        if ($c && (int)$c['job_id'] === $job['id'] && $c['station'] === $st['code']) return; // уже в работе
        self::close($uid, 'switch', $b, $t); // шедшая тогда работа (открытая или автозакрытая) — до этого времени
        if ($cover()) return; // время занято законченной работой — не наслаиваем
        $q = $pdo->prepare('SELECT MIN(started_at) FROM ' . self::t('shop_sessions') . ' WHERE user_id = ? AND started_at > ?');
        $q->execute([$uid, $b]);
        $next = $q->fetchColumn();
        $end = min($t + self::MAX_SESSION_H * 3600, $next ? strtotime($next) : PHP_INT_MAX, time());
        if ($end <= $t) return;
        $pdo->prepare('INSERT INTO ' . self::t('shop_sessions') . " (user_id, job_id, station, started_at, ended_at, end_reason, terminal_id) VALUES (?, ?, ?, ?, ?, 'auto', ?)")
            ->execute([$uid, $job['id'], $st['code'], $b, date('Y-m-d H:i:s', $end), self::terminal()['id'] ?? null]);
    }

    /**
     * Закрыть открытую работу сотрудника (пауза, другой заказ, закончил; уход со смены — и из личного кабинета).
     * before — время действия с планшета как есть: работу, начатую уже после него (действие дошло с опозданием), не трогаем;
     * а работу, шедшую в тот момент и уже закрытую автозакрытием (12 ч), заканчиваем этим временем.
     */
    public static function close(int $uid, string $reason, string $at, ?int $before = null): void
    {
        $my = self::mySession($uid);
        if (!$my || ($before !== null && strtotime($my['started_at']) > $before + 120)) {
            if ($before !== null) {
                $b = date('Y-m-d H:i:s', $before);
                Database::pdo()->prepare('UPDATE ' . self::t('shop_sessions') . " SET ended_at = ?, end_reason = ? WHERE user_id = ? AND end_reason = 'auto' AND started_at <= ? AND ended_at > ? ORDER BY started_at DESC LIMIT 1")
                    ->execute([$b, mb_substr($reason, 0, 40), $uid, $b, $b]);
            }
            return;
        }
        $end = max($at, $my['started_at']);
        Database::pdo()->prepare('UPDATE ' . self::t('shop_sessions') . ' SET ended_at = ?, end_reason = ? WHERE id = ?')->execute([$end, mb_substr($reason, 0, 40), $my['id']]);
    }

    /** Отметить сделанные изделия: в выработку сотрудника и (если участок связан с этапом) — галочкой на доске задания. */
    /** past — время нажатия, если отметка дошла из очереди позже 12 часов (работа — с того времени, см. startPast). */
    private static function done(int $uid, array $job, array $st, array $marks, string $at, ?int $past = null): void
    {
        $units = ProductionController::units($job['id']);
        $valid = array_column($units, null, 'mark');
        $marks = array_values(array_filter($marks, fn($m) => isset($valid[$m])));
        if (!$marks) throw new HttpException('Изделие не найдено в задании — обновите задание', 422);
        $had = self::doneMap($job['id'], $st, $uid);
        $new = array_values(array_filter($marks, fn($m) => !isset($had[$m])));
        if ($new) {
            $basis = self::basis($st['rate_per'], array_map(fn($m) => $valid[$m], $new));
            $ins = Database::pdo()->prepare('INSERT IGNORE INTO ' . self::t('shop_done') . ' (job_id, mark, station, user_id, done_at, basis, rate, amount, terminal_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
            foreach ($new as $m) {
                $b = $basis[$m] ?? 1.0;
                $ins->execute([$job['id'], $m, $st['code'], $uid, $at, $b, $st['rate'], round($b * $st['rate'], 2), self::terminal()['id'] ?? null]);
            }
            if ($stage = self::stageOf($st)) ProductionController::mark($job, $new, [$stage], true);
        }
        // Работа идёт, даже если «Начать» не нажимали; всё сделано на участке — работа над заданием закончена
        $all = count(array_intersect_key(self::doneMap($job['id'], $st, $uid), $valid)) >= count($units);
        if ($past !== null) {
            self::startPast($uid, $job, $st, $past);
            if ($all) self::close($uid, 'done', date('Y-m-d H:i:s', $past), $past);
            return;
        }
        $my = self::mySession($uid);
        if (!$my || $my['job_id'] !== $job['id'] || $my['station'] !== $st['code']) self::start($uid, $job, $st, $at);
        if ($all) self::close($uid, 'done', $at);
    }

    /** Отменить свои отметки (не старше часов из настройки «отменить отметку»). */
    private static function undo(int $uid, array $job, array $st, array $marks): void
    {
        $set = self::settings();
        $from = date('Y-m-d H:i:s', (int)(time() - $set['undo_hours'] * 3600));
        $q = Database::pdo()->prepare('SELECT mark FROM ' . self::t('shop_done') . ' WHERE job_id = ? AND station = ? AND user_id = ? AND done_at >= ?');
        $q->execute([$job['id'], $st['code'], $uid, $from]);
        $mine = array_values(array_intersect($marks, $q->fetchAll(\PDO::FETCH_COLUMN)));
        if (!$mine) throw new HttpException('Отменить можно только свою отметку за последние ' . rtrim(rtrim(number_format($set['undo_hours'], 1, '.', ''), '0'), '.') . ' ч — обратитесь к мастеру', 422);
        $del = Database::pdo()->prepare('DELETE FROM ' . self::t('shop_done') . ' WHERE job_id = ? AND station = ? AND mark = ? AND user_id = ?');
        foreach ($mine as $m) $del->execute([$job['id'], $st['code'], $m, $uid]);
        if ($stage = self::stageOf($st)) ProductionController::mark($job, $mine, [$stage], false);
    }

    /**
     * Единицы расценки по изделиям: изделие — 1; створок, стёкол или м² — по расчёту позиции (один расчёт на позицию).
     * @param array $units маркировка → изделие задания (item_id)
     */
    private static function basis(string $per, array $units): array
    {
        $out = [];
        if ($per === 'item') {
            foreach ($units as $un) $out[$un['mark']] = 1.0;
            return $out;
        }
        $catalog = new Catalog();
        $byItem = [];
        foreach ($units as $un) {
            $id = (int)$un['item_id'];
            if (!array_key_exists($id, $byItem)) {
                $q = Database::pdo()->prepare('SELECT * FROM ' . self::t('calculations') . ' WHERE id = ?');
                $q->execute([$id]);
                $row = $q->fetch();
                try {
                    $g = $row ? (\App\Orders::result($row, $catalog)['geometry'] ?? []) : [];
                } catch (\Throwable $e) {
                    $g = [];
                }
                $cells = $g['cells'] ?? [];
                $byItem[$id] = match ($per) {
                    'sash' => (float)count(array_filter($cells, fn($c) => !empty($c['sash']))),
                    'pane' => (float)array_sum(array_map(fn($c) => count(array_filter($c['parts'] ?? [], fn($p) => ($p['glass']['kind'] ?? 'glass') !== 'panel')), $cells)),
                    'm2' => round(((float)($g['width'] ?? 0)) * ((float)($g['height'] ?? 0)) / 1e6, 3),
                    default => 1.0,
                };
            }
            $out[$un['mark']] = $byItem[$id];
        }
        return $out;
    }

    /** Отметки участка в задании: изделие → кто и когда (с планшета) или «на доске» (галочка этапа без сотрудника). */
    private static function doneMap(int $jobId, array $st, int $uid): array
    {
        return self::doneMaps([$jobId], $st, $uid)[$jobId] ?? [];
    }

    /** Отметки участка сразу в нескольких заданиях (два запроса на все): id задания → как doneMap. */
    private static function doneMaps(array $jobIds, array $st, int $uid): array
    {
        $ids = array_values(array_unique(array_map('intval', $jobIds)));
        if (!$ids) return [];
        $in = implode(',', $ids);
        $pdo = Database::pdo();
        $out = [];
        if ($stage = self::stageOf($st)) {
            $q = $pdo->prepare('SELECT job_id, mark, done_at FROM ' . self::t('job_progress') . " WHERE job_id IN ($in) AND stage = ?");
            $q->execute([$stage]);
            foreach ($q->fetchAll() as $x) $out[(int)$x['job_id']][$x['mark']] = ['by' => null, 'at' => $x['done_at'], 'mine' => false, 'board' => true];
        }
        // Отметка с планшета важнее галочки на доске — идёт второй и перекрывает её
        $q = $pdo->prepare('SELECT d.job_id, d.mark, d.user_id, d.done_at, u.name FROM ' . self::t('shop_done') . ' d LEFT JOIN ' . self::t('users')
            . " u ON u.id = d.user_id WHERE d.job_id IN ($in) AND d.station = ?");
        $q->execute([$st['code']]);
        foreach ($q->fetchAll() as $x) $out[(int)$x['job_id']][$x['mark']] = ['by' => $x['name'], 'at' => $x['done_at'], 'mine' => (int)$x['user_id'] === $uid, 'board' => false];
        return $out;
    }

    /** $units — изделия задания, если уже прочитаны в этом запросе (не читать второй раз). */
    private static function state(array $job, array $st, int $uid, ?array $units = null): array
    {
        $units ??= ProductionController::units($job['id']);
        $done = array_intersect_key(self::doneMap($job['id'], $st, $uid), array_flip(array_column($units, 'mark')));
        $q = Database::pdo()->prepare('SELECT ss.user_id, ss.started_at, u.name FROM ' . self::t('shop_sessions') . ' ss JOIN ' . self::t('users')
            . ' u ON u.id = ss.user_id WHERE ss.job_id = ? AND ss.station = ? AND ss.ended_at IS NULL');
        $q->execute([$job['id'], $st['code']]);
        $working = array_map(fn($x) => ['id' => (int)$x['user_id'], 'name' => $x['name'], 'since_ms' => self::ms($x['started_at'])], $q->fetchAll());
        $my = self::mySession($uid);
        $paused = self::myPaused($uid)[$job['id'] . '|' . $st['code']] ?? null;
        $set = self::settings();
        return [
            'done' => (object)$done, 'total' => count($units), 'count' => count($done), // пустой — {} (не [])
            'working' => array_values(array_filter($working, fn($w) => $w['id'] !== $uid)),
            'my' => $my ? $my + ['number' => $my['job_id'] === $job['id'] ? $job['number'] : self::jobNumber($my['job_id'])] : null,
            'paused' => $paused, 'undo_hours' => $set['undo_hours'], 'now' => self::nowMs(),
        ];
    }

    /** Подсказка участка — из описания связанного этапа цеха. */
    private static function stageHint(array $st): ?string
    {
        foreach (ProductionController::stages() as $s) if ($s['code'] === $st['stage']) return $s['hint'];
        return null;
    }

    // ---------- Выработка: часы и отметки ----------

    /** Часы работы по сессиям в промежутке (сессия без паузы — не дольше 12 часов). */
    private static function hours(int $uid, string $from, string $to): float
    {
        $q = Database::pdo()->prepare('SELECT started_at, ended_at FROM ' . self::t('shop_sessions') . ' WHERE user_id = ? AND started_at < ? AND (ended_at IS NULL OR ended_at > ?)');
        $q->execute([$uid, $to, date('Y-m-d H:i:s', strtotime($from) - self::MAX_SESSION_H * 3600)]);
        $sec = 0;
        foreach ($q->fetchAll() as $x) $sec += self::overlap($x['started_at'], $x['ended_at'], $from, $to);
        return round($sec / 3600, 2);
    }

    private static function overlap(string $start, ?string $end, string $from, string $to): int
    {
        $s = strtotime($start);
        $e = min($end ? strtotime($end) : time(), $s + self::MAX_SESSION_H * 3600);
        return max(0, min($e, strtotime($to)) - max($s, strtotime($from)));
    }

    /** Сводка сотрудника за промежуток [from, to): изделий, начислено, часы, по участкам. */
    public static function summary(int $uid, string $from, string $to, ?array $set = null): array
    {
        $st = self::byStation($uid, $from, $to);
        return ['count' => array_sum(array_column($st, 'count')), 'amount' => round(array_sum(array_column($st, 'amount')), 2), 'hours' => self::hours($uid, $from, $to), 'stations' => $st];
    }

    /** Отметки сотрудника за промежуток [from, to) по участкам: {code, name, count, basis, amount}. */
    public static function byStation(int $uid, string $from, string $to): array
    {
        $q = Database::pdo()->prepare('SELECT station, COUNT(*) n, SUM(basis) b, SUM(amount) a FROM ' . self::t('shop_done') . ' WHERE user_id = ? AND done_at >= ? AND done_at < ? GROUP BY station');
        $q->execute([$uid, $from, $to]);
        $names = array_column(self::stations(true), 'name', 'code');
        return array_map(fn($x) => ['code' => $x['station'], 'name' => $names[$x['station']] ?? $x['station'], 'count' => (int)$x['n'], 'basis' => round((float)$x['b'], 2), 'amount' => round((float)$x['a'], 2)], $q->fetchAll());
    }

    /** Отметки по участкам за дни fromDay..toDay, дни как в табеле (как daily(byShift)): {code, name, count, basis, amount}. */
    public static function byStationShift(int $uid, string $fromDay, string $toDay): array
    {
        $wins = self::shiftWindows([$uid], $fromDay, $toDay)[$uid] ?? [];
        $q = Database::pdo()->prepare('SELECT station, done_at, basis, amount FROM ' . self::t('shop_done') . ' WHERE user_id = ? AND done_at >= ? AND done_at < ?');
        $q->execute([$uid, $fromDay . ' 00:00:00', date('Y-m-d 00:00:00', strtotime($toDay . ' +2 day'))]);
        $names = array_column(self::stations(true), 'name', 'code');
        $st = [];
        foreach ($q->fetchAll() as $x) {
            $d = self::dayAt($wins, strtotime($x['done_at']))[0];
            if ($d < $fromDay || $d > $toDay) continue;
            $c = $x['station'];
            $st[$c] ??= ['code' => $c, 'name' => $names[$c] ?? $c, 'count' => 0, 'basis' => 0.0, 'amount' => 0.0];
            $st[$c]['count']++;
            $st[$c]['basis'] += (float)$x['basis'];
            $st[$c]['amount'] += (float)$x['amount'];
        }
        return array_values(array_map(fn($x) => ['basis' => round($x['basis'], 2), 'amount' => round($x['amount'], 2)] + $x, $st));
    }

    /**
     * Выработка по дням за дни from..to (ГГГГ-ММ-ДД, включительно): [user_id → [день → {count, hours, amount}]], дни по порядку.
     * Отметки — один запрос; часы — по работе, пересекающей промежуток, разбитой по дням (работа без паузы — не дольше
     * 12 часов, открытая — до сейчас).
     * byShift (отдел кадров) — день как в табеле: всё, что сделано между «Пришёл» и «Ушёл», — в день прихода (ночная смена
     * 20:00–06:00 — вся в день прихода), остальное — по календарю. Без него — по календарю (кабинет, «Сейчас в цеху»).
     * @param int[]|null $uids только эти сотрудники (null — все)
     */
    public static function daily(?array $uids, string $fromDay, string $toDay, bool $byShift = false): array
    {
        if ($uids !== null) {
            $uids = array_values(array_unique(array_map('intval', $uids)));
            if (!$uids) return [];
        }
        $only = $uids === null ? '' : ' AND user_id IN (' . implode(',', $uids) . ')';
        $from = strtotime($fromDay . ' 00:00:00');
        $to = strtotime($toDay . ' 00:00:00 +1 day');
        // По смене: после последнего дня может идти конец ночной смены этого дня — смотрим на сутки дальше
        $upTo = $byShift ? $to + 86400 : $to;
        $wins = $byShift ? self::shiftWindows($uids, $fromDay, $toDay) : [];
        $dayAt = $byShift
            ? fn(int $uid, int $t) => self::dayAt($wins[$uid] ?? [], $t)
            : fn(int $uid, int $t) => [date('Y-m-d', $t), strtotime(date('Y-m-d', $t) . ' 00:00:00 +1 day')];
        $pdo = Database::pdo();
        $out = [];
        $range = [date('Y-m-d H:i:s', $from), date('Y-m-d H:i:s', $upTo)];
        if ($byShift) {
            $q = $pdo->prepare('SELECT user_id, done_at, amount FROM ' . self::t('shop_done') . ' WHERE done_at >= ? AND done_at < ?' . $only);
            $q->execute($range);
            foreach ($q->fetchAll() as $x) {
                $uid = (int)$x['user_id'];
                $d = $dayAt($uid, strtotime($x['done_at']))[0];
                if ($d < $fromDay || $d > $toDay) continue;
                $out[$uid][$d] ??= ['count' => 0, 'hours' => 0.0, 'amount' => 0.0];
                $out[$uid][$d]['count']++;
                $out[$uid][$d]['amount'] += (float)$x['amount'];
            }
            foreach ($out as &$days) foreach ($days as &$x) $x['amount'] = round($x['amount'], 2);
            unset($days, $x);
        } else {
            $q = $pdo->prepare('SELECT user_id, DATE(done_at) d, COUNT(*) n, SUM(amount) a FROM ' . self::t('shop_done') . ' WHERE done_at >= ? AND done_at < ?' . $only . ' GROUP BY user_id, DATE(done_at)');
            $q->execute($range);
            foreach ($q->fetchAll() as $x) $out[(int)$x['user_id']][$x['d']] = ['count' => (int)$x['n'], 'hours' => 0.0, 'amount' => round((float)$x['a'], 2)];
        }
        $sec = [];
        $q = $pdo->prepare('SELECT user_id, started_at, ended_at FROM ' . self::t('shop_sessions') . ' WHERE started_at < ? AND started_at >= ? AND (ended_at IS NULL OR ended_at > ?)' . $only);
        $q->execute([date('Y-m-d H:i:s', $upTo), date('Y-m-d H:i:s', $from - self::MAX_SESSION_H * 3600), date('Y-m-d H:i:s', $from)]);
        foreach ($q->fetchAll() as $x) {
            $uid = (int)$x['user_id'];
            $s = strtotime($x['started_at']);
            $e = min(min($x['ended_at'] ? strtotime($x['ended_at']) : time(), $s + self::MAX_SESSION_H * 3600), $upTo);
            for ($c = max($s, $from); $c < $e; $c = $n) {
                [$d, $n] = $dayAt($uid, $c);
                $n = min($n, $e);
                if ($d >= $fromDay && $d <= $toDay) $sec[$uid][$d] = ($sec[$uid][$d] ?? 0) + $n - $c;
            }
        }
        foreach ($sec as $uid => $days) {
            foreach ($days as $d => $n) {
                $out[$uid][$d] ??= ['count' => 0, 'hours' => 0.0, 'amount' => 0.0];
                $out[$uid][$d]['hours'] = round($n / 3600, 2);
            }
        }
        foreach ($out as &$days) ksort($days);
        unset($days);
        return $out;
    }

    /**
     * Смены по табелю для daily(byShift): [user_id → [[начало, конец, день прихода], …]] по порядку, без наложений
     * (смена без ухода — до прихода следующей, не дольше 20 часов и не дальше сейчас, как у openShift).
     */
    private static function shiftWindows(?array $uids, string $fromDay, string $toDay): array
    {
        $q = Database::pdo()->prepare('SELECT user_id, day, in_at, out_at FROM ' . self::t('attendance') . ' WHERE day BETWEEN ? AND ?'
            . ($uids === null ? '' : ' AND user_id IN (' . implode(',', $uids) . ')') . ' ORDER BY user_id, in_at');
        $q->execute([date('Y-m-d', strtotime($fromDay . ' -2 day')), date('Y-m-d', strtotime($toDay . ' +1 day'))]);
        $out = [];
        foreach ($q->fetchAll() as $x) {
            $a = strtotime($x['in_at']);
            $out[(int)$x['user_id']][] = [$a, $x['out_at'] ? strtotime($x['out_at']) : min(time(), $a + 20 * 3600), $x['day']];
        }
        foreach ($out as &$w) {
            for ($i = 0, $n = count($w); $i < $n - 1; $i++) $w[$i][1] = min($w[$i][1], $w[$i + 1][0]);
            $w = array_values(array_filter($w, fn($x) => $x[1] > $x[0]));
        }
        unset($w);
        return $out;
    }

    /** Время t → [день, до какого момента этот день]: день смены, в которую попадает t, иначе — календарный. */
    private static function dayAt(array $wins, int $t): array
    {
        $next = strtotime(date('Y-m-d', $t) . ' 00:00:00 +1 day');
        foreach ($wins as [$a, $b, $d]) {
            if ($a <= $t && $t < $b) return [$d, $b];
            if ($a > $t) { $next = min($next, $a); break; }
        }
        return [date('Y-m-d', $t), $next];
    }

    /** Итог по дням из daily(): {count, hours, amount}. */
    public static function sumDays(array $days): array
    {
        return ['count' => (int)array_sum(array_column($days, 'count')), 'hours' => round((float)array_sum(array_column($days, 'hours')), 2),
            'amount' => round((float)array_sum(array_column($days, 'amount')), 2)];
    }

    /**
     * Для личного кабинета: работа в цеху сегодня и за этот месяц, где сейчас (null — модуль выключен или сотрудник не из цеха).
     * Начислено — если сотруднику показывают заработок (настройка «Показывать заработок») или он видит выработку цеха.
     */
    public static function cabinet(array $u, ?string $area): ?array
    {
        if (!self::enabled() || !self::eligible($u, $area ?? 'shop')) return null;
        $uid = (int)$u['id'];
        $set = self::settings();
        $pay = $set['show_pay'] || self::seesPay();
        $now = self::presence([$uid])[$uid] ?? null;
        $m = date('Y-m');
        $days = self::daily([$uid], "$m-01", date('Y-m-t'))[$uid] ?? [];
        $today = $days[date('Y-m-d')] ?? ['count' => 0, 'hours' => 0.0, 'amount' => 0.0];
        $mon = self::sumDays($days);
        return [
            'today' => ['count' => $today['count'], 'hours' => $today['hours'], 'amount' => $pay ? $today['amount'] : null],
            'month' => ['month' => $m, 'count' => $mon['count'], 'hours' => $mon['hours'], 'amount' => $pay ? $mon['amount'] : null],
            'now' => $now ? ['state' => $now['state'], 'station_name' => $now['station_name'], 'number' => $now['number'], 'job_id' => $now['job_id'], 'since_ms' => $now['since_ms']] : null,
            'show_pay' => $set['show_pay'],
        ];
    }

    /** Месяц «ГГГГ-ММ» → [месяц, с, по (не включая)]. */
    private static function month(mixed $m): array
    {
        $m = is_string($m) && preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $m) ? $m : date('Y-m');
        return [$m, "$m-01 00:00:00", date('Y-m-d 00:00:00', strtotime("$m-01 +1 month"))];
    }

    // ---------- Управление модулем (в программе: Производство → Цех на планшетах) ----------

    /**
     * Сейчас в цеху — для главной страницы, отдела кадров и мастера: кто у станка, на паузе, на смене, ушёл,
     * сколько сделано и часов сегодня. Люди — сотрудники цеха, у которых сегодня была работа на планшете или отметка прихода.
     * Сумма за сегодня — только тем, кто видит выработку (цех, отдел кадров, отчёты).
     */
    public static function now(): array
    {
        if (!self::enabled()) return ['on' => false, 'now' => self::nowMs(), 'totals' => null, 'people' => []];
        self::closeStale();
        $pdo = Database::pdo();
        $today = date('Y-m-d');
        $pres = self::presence();
        $daily = self::daily(null, $today, $today);
        $people = [];
        if ($pres) {
            $rows = $pdo->query('SELECT u.id, u.name, u.role, u.caps, s.area, s.photo_id FROM ' . self::t('users') . ' u LEFT JOIN ' . self::t('staff')
                . ' s ON s.user_id = u.id WHERE u.active = 1 AND u.id IN (' . implode(',', array_map('intval', array_keys($pres))) . ')')->fetchAll();
            foreach ($rows as $x) {
                $id = (int)$x['id'];
                if (!self::eligible($x, $x['area'] ?? 'shop')) continue;
                $p = $pres[$id];
                $d = $daily[$id][$today] ?? ['count' => 0, 'hours' => 0.0];
                $people[] = ['id' => $id, 'name' => $x['name'], 'photo' => !empty($x['photo_id']), 'state' => $p['state'], 'station' => $p['station'], 'station_name' => $p['station_name'],
                    'job_id' => $p['job_id'], 'number' => $p['number'], 'since_ms' => $p['since_ms'], 'reason' => $p['reason'],
                    'today' => ['count' => $d['count'], 'hours' => $d['hours']], 'att_in' => $p['att_in'], 'att_out' => $p['att_out']];
            }
            usort($people, fn($a, $b) => [self::STATE_ORDER[$a['state']], $a['name']] <=> [self::STATE_ORDER[$b['state']], $b['name']]);
        }
        $states = array_count_values(array_column($people, 'state'));
        $q = $pdo->prepare('SELECT COUNT(*) n, SUM(amount) a FROM ' . self::t('shop_done') . ' WHERE done_at >= ? AND done_at < ?');
        $q->execute(["$today 00:00:00", date('Y-m-d 00:00:00', strtotime("$today 00:00:00 +1 day"))]);
        $done = $q->fetch();
        $hours = 0.0;
        foreach ($daily as $days) $hours += $days[$today]['hours'] ?? 0;
        return ['on' => true, 'now' => self::nowMs(), 'people' => $people, 'totals' => [
            'work' => $states['work'] ?? 0, 'pause' => $states['pause'] ?? 0, 'here' => ($states['work'] ?? 0) + ($states['pause'] ?? 0) + ($states['here'] ?? 0),
            'count' => (int)$done['n'], 'hours' => round($hours, 2), 'amount' => self::seesPay() ? round((float)$done['a'], 2) : null]];
    }

    /** Настройки планшета со страницы «Цех на планшетах»: {auto_in: 0|1} — отмечать приход сборщика при первом входе по PIN за день. */
    public static function saveSettings(Request $r): array
    {
        $in = $r->json();
        if (array_key_exists('auto_in', $in)) {
            $v = !empty($in['auto_in']) ? '1' : '0';
            Database::pdo()->prepare('INSERT INTO ' . self::t('settings') . " (skey, value, label, grp, type, sort) VALUES ('shop_auto_in', ?, 'Планшет: отмечать приход сборщика при первом входе по PIN за день: 1 — да, 0 — нет', 'shop', 'number', 50)
                ON DUPLICATE KEY UPDATE value = VALUES(value)")->execute([$v]);
            Audit::log('settings', 0, 'update', 'Цех на планшете: приход сборщика при первом входе за день — ' . ($v === '1' ? 'отмечается' : 'не отмечается'));
        }
        return ['settings' => self::settings()];
    }

    /** Модуль, участки, кто сейчас работает, сотрудники цеха, планшеты, настройки планшета. */
    public static function overview(): array
    {
        $on = self::enabled();
        $out = ['module' => ['on' => $on, 'locked' => self::locked(), 'can_toggle' => Auth::can('system') && !self::locked()],
            'views' => self::VIEWS, 'rate_per' => self::RATE_PER, 'pauses' => self::PAUSES, 'stages' => ProductionController::stages(),
            'manage' => Auth::can('shop'), 'stations' => [], 'live' => [], 'workers' => [], 'terminals' => [], 'now' => self::nowMs(), 'settings' => self::settings()];
        if (!$on) return $out;
        self::closeStale();
        $pdo = Database::pdo();
        $out['stations'] = self::stations(true);
        // Сейчас в цеху: открытая работа и сегодняшние паузы
        $rows = $pdo->query('SELECT ss.*, u.name, j.number FROM ' . self::t('shop_sessions') . ' ss JOIN ' . self::t('users') . ' u ON u.id = ss.user_id LEFT JOIN '
            . self::t('jobs') . " j ON j.id = ss.job_id WHERE ss.started_at >= '" . date('Y-m-d 00:00:00') . "' OR ss.ended_at IS NULL ORDER BY ss.id")->fetchAll();
        $last = [];
        foreach ($rows as $x) $last[(int)$x['user_id']] = $x; // последняя работа каждого
        foreach ($last as $x) {
            $reason = (string)$x['end_reason'];
            $state = !$x['ended_at'] ? 'work' : (str_starts_with($reason, 'pause') || $reason === 'switch' ? 'pause' : 'done');
            $code = str_starts_with($reason, 'pause:') ? substr($reason, 6) : '';
            $out['live'][] = ['user_id' => (int)$x['user_id'], 'name' => $x['name'], 'station' => $x['station'], 'job_id' => (int)$x['job_id'], 'number' => $x['number'],
                'state' => $state, 'since' => $x['ended_at'] ?: $x['started_at'], 'since_ms' => self::ms($x['ended_at'] ?: $x['started_at']), 'reason' => self::PAUSES[$code] ?? null];
        }
        // Сотрудники цеха: кто может работать на планшете
        $users = $pdo->query('SELECT u.id, u.name, u.login, u.role, u.caps, s.area, s.pin_hash, s.stations, s.photo_id FROM ' . self::t('users') . ' u LEFT JOIN '
            . self::t('staff') . ' s ON s.user_id = u.id WHERE u.active = 1 ORDER BY u.name')->fetchAll();
        $lastDone = $pdo->query('SELECT user_id, MAX(done_at) FROM ' . self::t('shop_done') . ' GROUP BY user_id')->fetchAll(\PDO::FETCH_KEY_PAIR);
        $roles = array_map(fn($r) => $r[0], Auth::ROLES);
        foreach ($users as $x) {
            if (!self::eligible($x, $x['area'] ?? 'shop') || ($x['role'] === 'admin' && !$x['pin_hash'])) continue;
            $mine = array_values(array_filter(array_map('trim', explode(',', (string)$x['stations']))));
            $out['workers'][] = ['id' => (int)$x['id'], 'name' => $x['name'], 'login' => $x['login'], 'role' => $roles[$x['role']] ?? $x['role'],
                'stations' => $mine, 'pin' => !empty($x['pin_hash']), 'photo' => !empty($x['photo_id']), 'last_done_at' => $lastDone[$x['id']] ?? null];
        }
        $out['terminals'] = array_map(fn($t) => ['id' => (int)$t['id'], 'name' => $t['name'], 'station' => $t['station'], 'created_at' => $t['created_at'], 'last_seen_at' => $t['last_seen_at']],
            $pdo->query('SELECT * FROM ' . self::t('shop_terminals') . ' WHERE active = 1 ORDER BY id')->fetchAll());
        return $out;
    }

    /** Включить / выключить модуль: {on}. Только администратор; если модули заданы поставщиком в .env — нельзя. */
    public static function module(Request $r): array
    {
        if (self::locked()) throw new HttpException('Модули этой программы подключает поставщик — обратитесь к нему', 403);
        $on = !empty($r->json()['on']);
        Database::pdo()->prepare('INSERT INTO ' . self::t('settings') . " (skey, value, label, grp, type, sort) VALUES ('module_shop', ?, 'Модуль «Цех на планшете»: 1 — включён, 0 — выключен', 'modules', 'number', 10)
            ON DUPLICATE KEY UPDATE value = VALUES(value)")->execute([$on ? '1' : '0']);
        self::$on = null;
        Audit::log('settings', 0, 'update', 'Модуль «Цех на планшете» ' . ($on ? 'включён' : 'выключен'));
        return self::overview();
    }

    /** Подключить планшет участка: {name, station} → ключ планшета (показывается один раз, хранится на планшете). */
    public static function addTerminal(Request $r): array
    {
        self::need();
        $in = $r->json();
        $name = mb_substr(trim((string)($in['name'] ?? '')), 0, 80);
        if ($name === '') throw new HttpException('Назовите планшет, например «Планшет у пилы»', 422, ['name' => 'Название']);
        $station = self::stationOrNull($in['station'] ?? null);
        $token = bin2hex(random_bytes(24));
        Database::pdo()->prepare('INSERT INTO ' . self::t('shop_terminals') . ' (name, station, token_hash, created_by) VALUES (?, ?, ?, ?)')
            ->execute([$name, $station, hash('sha256', $token), Auth::id()]);
        $id = (int)Database::pdo()->lastInsertId();
        Audit::log('shop_terminals', $id, 'create', "Подключён планшет цеха «{$name}»");
        return ['id' => $id, 'name' => $name, 'station' => $station, 'token' => $token];
    }

    /** Переименовать планшет или сменить его участок: {name?, station?}. */
    public static function updateTerminal(Request $r, array $p): array
    {
        $in = $r->json();
        $d = [];
        if (array_key_exists('name', $in)) {
            $d['name'] = mb_substr(trim((string)$in['name']), 0, 80);
            if ($d['name'] === '') throw new HttpException('Название планшета не может быть пустым', 422);
        }
        if (array_key_exists('station', $in)) $d['station'] = self::stationOrNull($in['station']);
        if ($d) Database::pdo()->prepare('UPDATE ' . self::t('shop_terminals') . ' SET ' . implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($d))) . ' WHERE id = ?')
            ->execute([...array_values($d), (int)$p['id']]);
        return self::overview();
    }

    /** Отключить планшет: его ключ больше не действует (вход по PIN с него закрыт). */
    public static function dropTerminal(Request $r, array $p): array
    {
        $q = Database::pdo()->prepare('UPDATE ' . self::t('shop_terminals') . ' SET active = 0 WHERE id = ?');
        $q->execute([(int)$p['id']]);
        if ($q->rowCount()) Audit::log('shop_terminals', (int)$p['id'], 'delete', 'Планшет цеха отключён');
        return self::overview();
    }

    private static function stationOrNull(mixed $code): ?string
    {
        $code = trim((string)$code);
        if ($code === '') return null;
        if (!in_array($code, array_column(self::stations(true), 'code'), true)) throw new HttpException('Нет такого участка', 422, ['station' => 'Участок']);
        return $code;
    }

    /** Сотрудник цеха: участки {stations: [коды] | []} и сброс PIN {reset_pin: true}. */
    public static function setWorker(Request $r, array $p): array
    {
        $id = (int)$p['id'];
        $q = Database::pdo()->prepare('SELECT u.*, s.area FROM ' . self::t('users') . ' u LEFT JOIN ' . self::t('staff') . ' s ON s.user_id = u.id WHERE u.id = ? AND u.active = 1');
        $q->execute([$id]);
        $u = $q->fetch();
        if (!$u || !self::eligible($u, $u['area'] ?? 'shop')) throw new HttpException('Сотрудник не найден или не работает в цеху', 404);
        HrController::ensureStaff($id);
        $in = $r->json();
        $what = [];
        if (array_key_exists('stations', $in)) {
            $codes = array_column(self::stations(true), 'code');
            $list = array_values(array_intersect(array_map('strval', (array)$in['stations']), $codes));
            Database::pdo()->prepare('UPDATE ' . self::t('staff') . ' SET stations = ? WHERE user_id = ?')->execute([$list ? implode(',', $list) : null, $id]);
            $what[] = 'участки: ' . ($list ? implode(', ', $list) : 'любые');
        }
        if (!empty($in['reset_pin'])) {
            Database::pdo()->prepare('UPDATE ' . self::t('staff') . ' SET pin_hash = NULL WHERE user_id = ?')->execute([$id]);
            $what[] = 'PIN сброшен';
        }
        if ($what) Audit::log('staff', $id, 'update', "Цех на планшете, {$u['name']}: " . implode('; ', $what));
        return self::overview();
    }

    /**
     * Выработка за месяц: по сотрудникам и участкам — изделий, единиц расценки, начислено, часы работы, дни.
     * ?month=ГГГГ-ММ[&user=ID — отметки и работа сотрудника по дням][&format=csv]
     */
    public static function report(Request $r): array
    {
        [$m, $from, $to] = self::month($r->query['month'] ?? null);
        $pdo = Database::pdo();
        $names = array_column(self::stations(true), 'name', 'code');
        $userId = (int)($r->query['user'] ?? 0);
        if ($userId) return self::reportUser($userId, $m, $from, $to, $names, ($r->query['format'] ?? '') === 'csv');
        $q = $pdo->prepare('SELECT d.user_id, d.station, COUNT(*) n, SUM(d.basis) b, SUM(d.amount) a, COUNT(DISTINCT DATE(d.done_at)) days FROM ' . self::t('shop_done')
            . ' d WHERE d.done_at >= ? AND d.done_at < ? GROUP BY d.user_id, d.station');
        $q->execute([$from, $to]);
        $by = [];
        foreach ($q->fetchAll() as $x) $by[(int)$x['user_id']][] = $x;
        // И те, кто работал (по времени), но ничего не отметил
        $s = $pdo->prepare('SELECT DISTINCT user_id FROM ' . self::t('shop_sessions') . ' WHERE started_at < ? AND (ended_at IS NULL OR ended_at > ?)');
        $s->execute([$to, $from]);
        $ids = array_values(array_unique([...array_keys($by), ...array_map('intval', $s->fetchAll(\PDO::FETCH_COLUMN))]));
        $users = $ids ? $pdo->query('SELECT id, name FROM ' . self::t('users') . ' WHERE id IN (' . implode(',', $ids) . ')')->fetchAll(\PDO::FETCH_KEY_PAIR) : [];
        $days = $ids ? $pdo->prepare('SELECT COUNT(DISTINCT d) FROM (SELECT DATE(done_at) d FROM ' . self::t('shop_done') . ' WHERE user_id = ? AND done_at >= ? AND done_at < ?
            UNION SELECT DATE(started_at) FROM ' . self::t('shop_sessions') . ' WHERE user_id = ? AND started_at >= ? AND started_at < ?) x') : null;
        $rows = [];
        foreach ($ids as $uid) {
            $st = array_map(fn($x) => ['code' => $x['station'], 'name' => $names[$x['station']] ?? $x['station'], 'count' => (int)$x['n'], 'basis' => round((float)$x['b'], 2), 'amount' => round((float)$x['a'], 2)], $by[$uid] ?? []);
            $days->execute([$uid, $from, $to, $uid, $from, $to]);
            $rows[] = ['user_id' => $uid, 'name' => $users[$uid] ?? "№$uid", 'stations' => $st, 'count' => array_sum(array_column($st, 'count')),
                'amount' => round(array_sum(array_column($st, 'amount')), 2), 'hours' => self::hours($uid, $from, $to), 'days' => (int)$days->fetchColumn()];
        }
        usort($rows, fn($a, $b) => [-$a['amount'], -$a['count'], $a['name']] <=> [-$b['amount'], -$b['count'], $b['name']]);
        if (($r->query['format'] ?? '') === 'csv') {
            $lines = [['Сотрудник', 'Участок', 'Изделий', 'Единиц расценки', 'Начислено, ₸', 'Часов', 'Дней']];
            foreach ($rows as $x) {
                foreach ($x['stations'] as $s2) $lines[] = [$x['name'], $s2['name'], $s2['count'], $s2['basis'], $s2['amount'], '', ''];
                $lines[] = [$x['name'], 'Итого', $x['count'], '', $x['amount'], $x['hours'], $x['days']];
            }
            self::csv("vyrabotka-$m.csv", $lines);
        }
        return ['month' => $m, 'rows' => $rows, 'total' => ['count' => array_sum(array_column($rows, 'count')), 'amount' => round(array_sum(array_column($rows, 'amount')), 2),
            'hours' => round(array_sum(array_column($rows, 'hours')), 2)]];
    }

    /** Отметки и работа одного сотрудника за месяц — по дням. */
    private static function reportUser(int $uid, string $m, string $from, string $to, array $names, bool $csv): array
    {
        $pdo = Database::pdo();
        $q = $pdo->prepare('SELECT d.*, j.number FROM ' . self::t('shop_done') . ' d LEFT JOIN ' . self::t('jobs') . ' j ON j.id = d.job_id WHERE d.user_id = ? AND d.done_at >= ? AND d.done_at < ? ORDER BY d.done_at');
        $q->execute([$uid, $from, $to]);
        $marks = array_map(fn($d) => ['at' => $d['done_at'], 'number' => $d['number'], 'job_id' => (int)$d['job_id'], 'mark' => $d['mark'], 'station' => $names[$d['station']] ?? $d['station'],
            'basis' => (float)$d['basis'], 'rate' => (float)$d['rate'], 'amount' => (float)$d['amount']], $q->fetchAll());
        $s = $pdo->prepare('SELECT ss.*, j.number FROM ' . self::t('shop_sessions') . ' ss LEFT JOIN ' . self::t('jobs') . ' j ON j.id = ss.job_id WHERE ss.user_id = ? AND ss.started_at < ? AND (ss.ended_at IS NULL OR ss.ended_at > ?) ORDER BY ss.started_at');
        $s->execute([$uid, $to, $from]);
        $sessions = array_map(function ($x) use ($names, $from, $to) {
            $reason = (string)$x['end_reason'];
            $code = str_starts_with($reason, 'pause:') ? substr($reason, 6) : '';
            return ['start' => $x['started_at'], 'end' => $x['ended_at'], 'number' => $x['number'], 'station' => $names[$x['station']] ?? $x['station'],
                'reason' => self::PAUSES[$code] ?? ['switch' => 'другой заказ', 'stop' => 'закончил', 'done' => 'всё сделано', '' => $x['ended_at'] ? '' : 'в работе'][$reason] ?? $reason,
                'hours' => round(self::overlap($x['started_at'], $x['ended_at'], $from, $to) / 3600, 2)];
        }, $s->fetchAll());
        $name = $pdo->query('SELECT name FROM ' . self::t('users') . ' WHERE id = ' . $uid)->fetchColumn() ?: "№$uid";
        if ($csv) {
            $lines = [['Дата', 'Время', 'Задание', 'Изделие', 'Участок', 'Единиц', 'Расценка', 'Начислено, ₸']];
            foreach ($marks as $x) $lines[] = [substr($x['at'], 0, 10), substr($x['at'], 11, 5), $x['number'], $x['mark'], $x['station'], $x['basis'], $x['rate'], $x['amount']];
            self::csv('vyrabotka-' . $m . '-' . $uid . '.csv', $lines);
        }
        return ['month' => $m, 'user' => ['id' => $uid, 'name' => $name], 'marks' => $marks, 'sessions' => $sessions,
            'total' => ['count' => count($marks), 'amount' => round(array_sum(array_column($marks, 'amount')), 2), 'hours' => round(array_sum(array_column($sessions, 'hours')), 2)]];
    }

    private static function csv(string $file, array $lines): never
    {
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="' . $file . '"');
        header('Cache-Control: no-store');
        $out = fopen('php://output', 'w');
        fwrite($out, "\xEF\xBB\xBF");
        foreach ($lines as $l) fputcsv($out, Csv::safe($l), ';', '"', '');
        fclose($out);
        exit;
    }
}
