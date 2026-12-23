<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Audit;
use App\Auth;
use App\Database;
use App\HttpException;
use App\Request;

/**
 * Отдел кадров (право «hr»): сборщики и монтажники — профиль, фото и удостоверение, посещаемость (отметки «Пришёл / Ушёл»
 * и их правка), обучение и итоговый тест с пометкой для руководителя (к премии / под увольнение — только пометка).
 */
final class HrController
{
    public const AREAS = ['shop' => 'Цех (сборщик)', 'install' => 'Монтаж (монтажник)'];
    /** Причины отсутствия: код → [название, буква в табеле]. */
    public const ABSENCE = ['vacation' => ['Отпуск', 'О'], 'sick' => ['Больничный', 'Б'], 'dayoff' => ['Отгул', 'Г'],
        'unpaid' => ['Без содержания', 'А'], 'trip' => ['Командировка', 'К'], 'absent' => ['Прогул', 'П']];
    /** Личные данные и договор (pw_staff_profile): поле → наибольшая длина текста. */
    private const PROFILE = ['iin' => 12, 'address' => 255, 'emergency_name' => 120, 'emergency_phone' => 40, 'contract_no' => 40, 'left_reason' => 255];

    // ---------- Отсутствия и личные данные (версия 246) ----------

    /** Отсутствия, задевающие период: [user_id → список]. Таблицы ещё нет (миграция не применена) — пусто. */
    public static function absences(string $from, string $to, ?int $userId = null): array
    {
        try {
            $sql = 'SELECT a.*, e.name AS by_name FROM ' . Database::table('staff_absences') . ' a LEFT JOIN ' . Database::table('users')
                . ' e ON e.id = a.created_by WHERE a.date_from <= ? AND a.date_to >= ?';
            $args = [$to, $from];
            if ($userId) { $sql .= ' AND a.user_id = ?'; $args[] = $userId; }
            $q = Database::pdo()->prepare($sql . ' ORDER BY a.date_from, a.id');
            $q->execute($args);
            $out = [];
            foreach ($q->fetchAll() as $r) $out[(int)$r['user_id']][] = self::absence($r);
            return $out;
        } catch (\Throwable $e) {
            return [];
        }
    }

    public static function absence(array $r): array
    {
        $k = self::ABSENCE[$r['kind']] ?? [(string)$r['kind'], '?'];
        return ['id' => (int)$r['id'], 'user_id' => (int)$r['user_id'], 'kind' => $r['kind'], 'label' => $k[0], 'code' => $k[1],
            'from' => $r['date_from'], 'to' => $r['date_to'], 'note' => $r['note'], 'by' => $r['by_name'] ?? null];
    }

    /** Отсутствия по дням периода: [день → отсутствие]; позднее внесённое перекрывает раннее. */
    public static function absenceDays(array $list, string $from, string $to): array
    {
        $out = [];
        foreach ($list as $a) {
            for ($t = strtotime(max($a['from'], $from)); $t <= strtotime(min($a['to'], $to)); $t = strtotime('+1 day', $t)) $out[date('Y-m-d', $t)] = $a;
        }
        return $out;
    }

    /** Личные данные и договор сотрудника (все поля есть всегда; таблицы ещё нет — пустые). */
    public static function profile(int $userId): array
    {
        $blank = ['iin' => null, 'address' => null, 'emergency_name' => null, 'emergency_phone' => null, 'contract_no' => null, 'contract_date' => null,
            'rate' => null, 'rate_kind' => null, 'left_on' => null, 'left_reason' => null];
        try {
            $q = Database::pdo()->prepare('SELECT * FROM ' . Database::table('staff_profile') . ' WHERE user_id = ?');
            $q->execute([$userId]);
            $p = $q->fetch();
        } catch (\Throwable $e) {
            return $blank + ['ready' => false];
        }
        if (!$p) return $blank + ['ready' => true];
        $out = array_intersect_key($p, $blank) + $blank;
        $out['rate'] = $out['rate'] !== null ? (float)$out['rate'] : null;
        return $out + ['ready' => true];
    }

    /** Поля личных данных из запроса → к записи (только переданные). */
    private static function profileInput(array $in): array
    {
        $d = [];
        foreach (self::PROFILE as $k => $max) {
            if (!array_key_exists($k, $in)) continue;
            $d[$k] = mb_substr(trim((string)$in[$k]), 0, $max) ?: null;
        }
        if (isset($d['iin']) && !preg_match('/^\d{12}$/', $d['iin'])) throw new HttpException('ИИН — 12 цифр', 422, ['iin' => 'ИИН — 12 цифр']);
        foreach (['contract_date' => 'Дата договора', 'left_on' => 'Дата увольнения'] as $k => $what) {
            if (!array_key_exists($k, $in)) continue;
            $v = trim((string)$in[$k]);
            if ($v === '') { $d[$k] = null; continue; }
            $x = \DateTime::createFromFormat('!Y-m-d', $v);
            if (!$x || $x->format('Y-m-d') !== $v || $v < '1990-01-01' || $v > date('Y-m-d', strtotime('+1 year'))) throw new HttpException("$what: укажите правильную дату", 422, [$k => 'Неверная дата']);
            $d[$k] = $v;
        }
        if (array_key_exists('rate', $in)) {
            $v = str_replace([' ', ','], ['', '.'], trim((string)$in['rate']));
            if ($v !== '' && (!is_numeric($v) || (float)$v < 0 || (float)$v > 99999999)) throw new HttpException('Ставка: укажите число', 422, ['rate' => 'Ставка: укажите число']);
            $d['rate'] = $v === '' ? null : round((float)$v, 2);
        }
        if (array_key_exists('rate_kind', $in)) $d['rate_kind'] = in_array($in['rate_kind'], ['month', 'day', 'hour'], true) ? (string)$in['rate_kind'] : null;
        return $d;
    }

    /** Отметить отсутствие: сотрудник, причина, с — по (включительно), комментарий. */
    public static function storeAbsence(Request $r): array
    {
        $in = $r->json();
        $u = self::worker((int)($in['user_id'] ?? 0));
        $kind = (string)($in['kind'] ?? '');
        if (!isset(self::ABSENCE[$kind])) throw new HttpException('Выберите причину отсутствия', 422, ['kind' => 'Выберите причину']);
        $day = function ($v, string $what) {
            $v = trim((string)$v);
            $x = \DateTime::createFromFormat('!Y-m-d', $v);
            if (!$x || $x->format('Y-m-d') !== $v) throw new HttpException("$what: укажите дату", 422);
            return $v;
        };
        $from = $day($in['date_from'] ?? '', 'Начало');
        $to = $day(($in['date_to'] ?? '') ?: $from, 'Конец');
        if ($to < $from) throw new HttpException('Конец отсутствия раньше начала', 422);
        if ((strtotime($to) - strtotime($from)) / 86400 > 366) throw new HttpException('Отсутствие дольше года — проверьте даты', 422);
        if ($from < date('Y-m-d', strtotime('-2 years')) || $to > date('Y-m-d', strtotime('+2 years'))) throw new HttpException('Проверьте год в датах', 422);
        $pdo = Database::pdo();
        $pdo->prepare('INSERT INTO ' . Database::table('staff_absences') . ' (user_id, kind, date_from, date_to, note, created_by) VALUES (?, ?, ?, ?, ?, ?)')
            ->execute([$u['id'], $kind, $from, $to, self::note($in), Auth::id()]);
        $id = (int)$pdo->lastInsertId();
        Audit::log('staff', $u['id'], 'create', 'Отсутствие: ' . $u['name'] . ' — ' . self::ABSENCE[$kind][0] . ', ' . $from . ($to !== $from ? ' — ' . $to : ''));
        http_response_code(201);
        return ['data' => ['id' => $id]];
    }

    public static function destroyAbsence(Request $r, array $p): array
    {
        $q = Database::pdo()->prepare('SELECT * FROM ' . Database::table('staff_absences') . ' WHERE id = ?');
        $q->execute([(int)$p['id']]);
        $was = $q->fetch() ?: throw new HttpException('Запись не найдена', 404);
        Database::pdo()->prepare('DELETE FROM ' . Database::table('staff_absences') . ' WHERE id = ?')->execute([(int)$was['id']]);
        Audit::log('staff', (int)$was['user_id'], 'delete', 'Отсутствие снято: ' . (self::ABSENCE[$was['kind']][0] ?? $was['kind']) . ', ' . $was['date_from'] . ' — ' . $was['date_to'], $was);
        return ['ok' => true];
    }

    /** До дня рождения, дней (0 — сегодня); null — даты нет. */
    public static function birthdayIn(?string $birth): ?int
    {
        if (!$birth || !preg_match('/^\d{4}-(\d{2})-(\d{2})$/', $birth, $m)) return null;
        $today = strtotime(date('Y-m-d'));
        $y = (int)date('Y');
        foreach ([$y, $y + 1] as $yy) {
            $md = checkdate((int)$m[1], (int)$m[2], $yy) ? "$m[1]-$m[2]" : '02-28'; // 29 февраля в невисокосный год
            $t = strtotime("$yy-$md");
            if ($t >= $today) return (int)round(($t - $today) / 86400);
        }
        return null;
    }

    /** Отметка не должна пересекаться с другой отметкой этого сотрудника (границы «ушёл = пришёл» — не пересечение). */
    private static function noOverlap(int $userId, string $inAt, ?string $outAt, int $skipId = 0): void
    {
        if ($outAt === null) return; // открытая отметка — смена ещё идёт
        $q = Database::pdo()->prepare('SELECT in_at, out_at FROM ' . Database::table('attendance')
            . ' WHERE user_id = ? AND id <> ? AND out_at IS NOT NULL AND in_at < ? AND out_at > ? LIMIT 1');
        $q->execute([$userId, $skipId, $outAt, $inAt]);
        if ($x = $q->fetch()) throw new HttpException('Отметка пересекается с другой: ' . substr($x['in_at'], 0, 16) . '–' . substr($x['out_at'], 11, 5) . '. Поправьте время или удалите лишнюю', 422);
    }

    /** Профиль сотрудника есть всегда; участок — если передан. */
    public static function ensureStaff(int $userId, ?string $area = null): void
    {
        $area = isset(self::AREAS[(string)$area]) ? (string)$area : null;
        // Обычно профиль уже есть, а участок не меняется — тогда без записи в базу (вызывается на каждый запрос планшета цеха)
        $q = Database::pdo()->prepare('SELECT area FROM ' . Database::table('staff') . ' WHERE user_id = ?');
        $q->execute([$userId]);
        $cur = $q->fetchColumn();
        if ($cur !== false && ($area === null || $cur === $area)) return;
        Database::pdo()->prepare('INSERT INTO ' . Database::table('staff') . ' (user_id, area) VALUES (?, ?) ON DUPLICATE KEY UPDATE area = COALESCE(?, area)')
            ->execute([$userId, $area ?? 'shop', $area]);
    }

    /** Профиль: участок, должность, дата выхода, файлы (с адресами). */
    public static function staff(int $userId): array
    {
        self::ensureStaff($userId);
        $q = Database::pdo()->prepare('SELECT * FROM ' . Database::table('staff') . ' WHERE user_id = ?');
        $q->execute([$userId]);
        $s = $q->fetch();
        return ['area' => $s['area'], 'area_label' => self::AREAS[$s['area']] ?? $s['area'], 'position' => $s['position'], 'hired_on' => $s['hired_on'], 'hr_note' => $s['hr_note'],
            'birth_date' => $s['birth_date'], 'pw_temp' => (bool)$s['pw_temp'], 'onboarded_at' => $s['onboarded_at'],
            'photo' => FileController::meta($s['photo_id'] ? FileController::find((int)$s['photo_id']) : null),
            'doc' => FileController::meta($s['doc_id'] ? FileController::find((int)$s['doc_id']) : null),
            'doc2' => FileController::meta($s['doc2_id'] ? FileController::find((int)$s['doc2_id']) : null)];
    }

    /**
     * Регистрация при первом входе: свой пароль вместо выданного, фото, ФИО, телефон, дата рождения, дата выхода, удостоверение.
     * Пока не прошёл (или администратор сбросил пароль) — кабинет закрыт. need — чего не хватает: password, photo, data, doc.
     */
    public static function onboarding(array $u, array $s): array
    {
        $docRequired = TrainingController::setting('hr_onboard_doc', '1') !== '0';
        $need = [];
        if ($s['pw_temp']) $need[] = 'password';
        if (!$s['photo']) $need[] = 'photo';
        if (trim((string)$u['name']) === '' || self::digits($u['phone'] ?? '') < 10 || !$s['birth_date'] || !$s['hired_on']) $need[] = 'data';
        if ($docRequired && !$s['doc']) $need[] = 'doc';
        return ['done' => !empty($s['onboarded_at']) && !$s['pw_temp'], 'registered' => !empty($s['onboarded_at']), 'need' => $need, 'doc_required' => $docRequired];
    }

    /** Сколько цифр в телефоне (+7 701 123-45-67 → 11). */
    public static function digits(?string $phone): int
    {
        return strlen(preg_replace('/\D+/', '', (string)$phone));
    }

    private static function worker(int $id): array
    {
        $q = Database::pdo()->prepare('SELECT id, login, name, phone, role, active, last_login_at, created_at FROM ' . Database::table('users') . ' WHERE id = ?');
        $q->execute([$id]);
        $u = $q->fetch();
        if (!$u || $u['role'] !== 'worker') throw new HttpException('Сотрудник не найден (нужна роль «Сборщик / монтажник»)', 404);
        $u['id'] = (int)$u['id'];
        return $u;
    }

    // ---------- Посещаемость: общее ----------

    /** Смена: начало (чч:мм) и сколько минут опоздания не считать. */
    public static function shift(): array
    {
        $start = TrainingController::setting('hr_shift_start', '09:00');
        if (!preg_match('/^([01]?\d|2[0-3])[:.]([0-5]\d)$/', $start, $m)) $start = '09:00';
        else $start = sprintf('%02d:%02d', $m[1], $m[2]);
        return ['start' => $start, 'late_min' => max(0, (int)TrainingController::setting('hr_late_min', '10'))];
    }

    public static function isLate(string $inAt, array $shift): bool
    {
        $limit = strtotime(substr($inAt, 0, 10) . ' ' . $shift['start'] . ':00') + $shift['late_min'] * 60;
        return strtotime($inAt) > $limit;
    }

    /** Отметки за период: [user_id → [день → строки]]. */
    public static function entries(string $from, string $to, ?int $userId = null): array
    {
        $sql = 'SELECT a.*, e.name AS edited_name FROM ' . Database::table('attendance') . ' a LEFT JOIN ' . Database::table('users') . ' e ON e.id = a.edited_by WHERE a.day BETWEEN ? AND ?';
        $args = [$from, $to];
        if ($userId) { $sql .= ' AND a.user_id = ?'; $args[] = $userId; }
        $q = Database::pdo()->prepare($sql . ' ORDER BY a.in_at');
        $q->execute($args);
        $out = [];
        foreach ($q->fetchAll() as $r) $out[(int)$r['user_id']][$r['day']][] = self::entry($r);
        return $out;
    }

    public static function entry(array $r): array
    {
        $hours = $r['out_at'] ? round((strtotime($r['out_at']) - strtotime($r['in_at'])) / 3600, 2) : null;
        return ['id' => (int)$r['id'], 'day' => $r['day'], 'in_at' => $r['in_at'], 'out_at' => $r['out_at'], 'hours' => $hours, 'note' => $r['note'],
            'in_geo' => $r['in_geo'], 'out_geo' => $r['out_geo'], 'edited' => $r['edited_name'] ?? ($r['edited_by'] ? 'отдел кадров' : null)];
    }

    /** Итог дня: первый приход, последний уход, часы, опоздание, «не отметил уход». */
    public static function daySum(array $rows, array $shift): array
    {
        $hours = 0.0;
        $open = false;
        foreach ($rows as $e) { if ($e['out_at']) $hours += $e['hours']; else $open = true; }
        $last = end($rows);
        return ['in' => substr($rows[0]['in_at'], 11, 5), 'out' => $last['out_at'] ? substr($last['out_at'], 11, 5) : null, 'hours' => round($hours, 1),
            'late' => self::isLate($rows[0]['in_at'], $shift), 'open' => $open, 'entries' => $rows];
    }

    /** День ещё идёт: последняя отметка без ухода и не старше 20 часов, как у openShift (ночная смена после полуночи — тоже). */
    private static function onShift(array $s): bool
    {
        $last = $s['entries'][count($s['entries']) - 1];
        return $last['out_at'] === null && $last['in_at'] >= date('Y-m-d H:i:s', time() - 20 * 3600);
    }

    private static function month(?string $m): array
    {
        $m = preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', (string)$m) ? (string)$m : date('Y-m');
        return [$m, $m . '-01', date('Y-m-t', strtotime($m . '-01'))];
    }

    // ---------- Отметки «Пришёл / Ушёл»: общие для кабинета и планшета цеха ----------

    /**
     * Внутри транзакции: отметки сотрудника меняет только один запрос за раз (двойное нажатие, повтор с планшета
     * не даст двух открытых смен).
     */
    public static function lockStaff(int $uid): void
    {
        $q = Database::pdo()->prepare('SELECT id FROM ' . Database::table('users') . ' WHERE id = ? FOR UPDATE');
        $q->execute([$uid]);
    }

    /**
     * Открытая смена: последняя отметка без ухода за 20 часов (может быть и вчерашняя — забыл отметить уход).
     * at — смена, открытая в этот момент (действие с планшета, пришедшее позже); lock — в транзакции, FOR UPDATE.
     */
    public static function openShift(int $uid, bool $lock = false, ?int $at = null): ?array
    {
        $t = $at ?? time();
        $sql = 'SELECT * FROM ' . Database::table('attendance') . ' WHERE user_id = ? AND out_at IS NULL AND in_at >= ?';
        $args = [$uid, date('Y-m-d H:i:s', $t - 20 * 3600)];
        if ($at !== null) { $sql .= ' AND in_at <= ?'; $args[] = date('Y-m-d H:i:s', $at + 120); }
        $q = Database::pdo()->prepare($sql . ' ORDER BY in_at DESC LIMIT 1' . ($lock ? ' FOR UPDATE' : ''));
        $q->execute($args);
        return $q->fetch() ?: null;
    }

    /** «Пришёл»: новая отметка, день — по времени прихода. → id отметки. */
    public static function clockIn(int $uid, string $at, ?string $geo = null, ?string $note = null): int
    {
        Database::pdo()->prepare('INSERT INTO ' . Database::table('attendance') . ' (user_id, day, in_at, in_geo, note) VALUES (?, ?, ?, ?, ?)')
            ->execute([$uid, substr($at, 0, 10), $at, $geo, $note]);
        return (int)Database::pdo()->lastInsertId();
    }

    /** «Ушёл»: закрыть открытую отметку (уход не раньше прихода). → время ухода. */
    public static function clockOut(array $row, string $at, ?string $geo = null, ?string $note = null): string
    {
        $out = max($at, (string)$row['in_at']);
        Database::pdo()->prepare('UPDATE ' . Database::table('attendance') . ' SET out_at = ?, out_geo = ?, note = COALESCE(?, note) WHERE id = ?')
            ->execute([$out, $geo, $note, $row['id']]);
        return $out;
    }

    /** Работа в цеху по дням — для отдела кадров: {день: {count, hours}} (пустой — {}). */
    private static function shopCells(array $days): object
    {
        return (object)array_map(fn($x) => ['count' => $x['count'], 'hours' => $x['hours']], $days);
    }

    // ---------- Сотрудники ----------

    /** Список сборщиков и монтажников: сегодня, месяц, документы, обучение, пометка. */
    public static function index(Request $r): array
    {
        TrainingController::ensureSeed();
        $pdo = Database::pdo();
        $rows = $pdo->query('SELECT u.id, u.name, u.login, u.phone, u.active, u.last_login_at, s.area, s.position, s.hired_on, s.birth_date, s.photo_id, s.doc_id, s.doc2_id, s.pw_temp, s.onboarded_at FROM '
            . Database::table('users') . ' u LEFT JOIN ' . Database::table('staff') . " s ON s.user_id = u.id WHERE u.role = 'worker' ORDER BY u.active DESC, u.name")->fetchAll();
        $shift = self::shift();
        $today = date('Y-m-d');
        [$m, $from, $to] = self::month($r->query['month'] ?? null);
        $ent = self::entries($from, $to);
        $todayEnt = $m === date('Y-m') ? $ent : self::entries($today, $today);
        // Работа в цеху (планшеты): по дням за месяц и сегодня — один запрос на весь список; дни как в табеле (ночная смена — в день прихода)
        $shopOn = ShopController::enabled();
        $ids = array_map(fn($u) => (int)$u['id'], $rows);
        $shopMon = $shopOn ? ShopController::daily($ids, $from, $to, true) : [];
        $shopDay = !$shopOn ? [] : ($m === date('Y-m') ? $shopMon : ShopController::daily($ids, $today, $today, true));
        $pay = Auth::can('shop', 'hr', 'reports');
        // Кто сегодня отсутствует и до какого числа; кто уволен (личные данные)
        $absNow = self::absences($today, $today);
        $left = [];
        try {
            $left = Database::pdo()->query('SELECT user_id, left_on FROM ' . Database::table('staff_profile') . ' WHERE left_on IS NOT NULL')->fetchAll(\PDO::FETCH_KEY_PAIR);
        } catch (\Throwable $e) {}
        $out = [];
        foreach ($rows as $u) {
            $id = (int)$u['id'];
            if (!$u['area']) { self::ensureStaff($id); $u['area'] = 'shop'; }
            $shop = null;
            if ($shopOn && ($u['area'] === 'shop' || !empty($shopMon[$id]))) {
                $sm = ShopController::sumDays($shopMon[$id] ?? []);
                $sd = $shopDay[$id][$today] ?? ['count' => 0, 'hours' => 0.0];
                $shop = ['today' => ['count' => $sd['count'], 'hours' => $sd['hours']],
                    'month' => ['count' => $sm['count'], 'hours' => $sm['hours'], 'amount' => $pay ? $sm['amount'] : null]];
            }
            $days = $ent[$id] ?? [];
            $mon = ['days' => 0, 'hours' => 0.0, 'late' => 0, 'open' => 0];
            foreach ($days as $d => $list) {
                $s = self::daySum($list, $shift);
                $mon['days']++;
                $mon['hours'] += $s['hours'];
                if ($s['late']) $mon['late']++;
                if ($s['open'] && $d < $today && !self::onShift($s)) $mon['open']++;
            }
            $mon['hours'] = round($mon['hours'], 1);
            $t = isset($todayEnt[$id][$today]) ? self::daySum($todayEnt[$id][$today], $shift) : null;
            $learn = TrainingController::overview($id, $u['area']);
            $out[] = ['id' => $id, 'name' => $u['name'], 'login' => $u['login'], 'phone' => $u['phone'], 'active' => (int)$u['active'], 'last_login_at' => $u['last_login_at'],
                'area' => $u['area'], 'area_label' => self::AREAS[$u['area']] ?? $u['area'], 'position' => $u['position'], 'hired_on' => $u['hired_on'],
                'photo_url' => $u['photo_id'] ? '/api/files/' . $u['photo_id'] : null, 'docs' => (int)!!$u['doc_id'] + (int)!!$u['doc2_id'],
                'registered' => !empty($u['onboarded_at']), 'pw_temp' => (bool)($u['pw_temp'] ?? 1),
                'today' => $t ? ['in' => $t['in'], 'out' => $t['out'], 'open' => $t['open'], 'late' => $t['late'], 'hours' => $t['hours']] : null,
                'month' => $mon, 'learn' => $learn['progress'], 'final' => $learn['final'] ? ['best' => $learn['final']['best'], 'attempts' => $learn['final']['attempts'], 'pass_pct' => $learn['final']['pass_pct']] : null,
                'mark' => TrainingController::mark($u['hired_on'], $learn['final']), 'shop' => $shop,
                'absence' => isset($absNow[$id]) ? array_intersect_key(end($absNow[$id]), array_flip(['kind', 'label', 'code', 'to'])) : null,
                'birthday_in' => (int)$u['active'] && empty($left[$id]) ? self::birthdayIn($u['birth_date']) : null, 'left_on' => $left[$id] ?? null];
        }
        return ['data' => $out, 'month' => $m, 'shift' => $shift, 'areas' => self::AREAS,
            'thresholds' => ['bonus' => (int)TrainingController::setting('hr_bonus_pct', '90'), 'low' => (int)TrainingController::setting('hr_low_pct', '50'), 'days' => (int)TrainingController::setting('hr_final_days', '30')]];
    }

    /** Карточка: профиль, документы, отметки за месяц, обучение и все попытки тестов. */
    public static function show(Request $r, array $p): array
    {
        $u = self::worker((int)$p['id']);
        $s = self::staff($u['id']);
        [$m, $from, $to] = self::month($r->query['month'] ?? null);
        $shift = self::shift();
        $days = [];
        foreach (self::entries($from, $to, $u['id'])[$u['id']] ?? [] as $d => $list) { $ds = self::daySum($list, $shift); $days[] = ['day' => $d] + $ds + ['now' => self::onShift($ds)]; }
        $learn = TrainingController::overview($u['id'], $s['area']);
        $q = Database::pdo()->prepare('SELECT a.id, a.test_id, a.score, a.total, a.pct, a.passed, a.created_at, t.title, t.kind, l.title AS lesson FROM ' . Database::table('test_attempts') . ' a JOIN '
            . Database::table('tests') . ' t ON t.id = a.test_id LEFT JOIN ' . Database::table('lessons') . ' l ON l.id = t.lesson_id WHERE a.user_id = ? ORDER BY a.created_at DESC, a.id DESC LIMIT 200');
        $q->execute([$u['id']]);
        $attempts = array_map(fn($a) => ['id' => (int)$a['id'], 'test_id' => (int)$a['test_id'], 'title' => $a['title'], 'kind' => $a['kind'], 'lesson' => $a['lesson'],
            'score' => (int)$a['score'], 'total' => (int)$a['total'], 'pct' => (int)$a['pct'], 'passed' => (bool)$a['passed'], 'at' => $a['created_at']], $q->fetchAll());
        // Отсутствия: за последний год и запланированные вперёд — новые сверху
        $abs = array_reverse(self::absences(date('Y-m-d', strtotime('-1 year')), date('Y-m-d', strtotime('+2 years')), $u['id'])[$u['id']] ?? []);
        return ['data' => ['user' => $u, 'staff' => $s, 'onboarding' => self::onboarding($u, $s), 'month' => $m, 'days' => $days, 'shift' => $shift, 'learn' => $learn, 'attempts' => $attempts,
            'mark' => TrainingController::mark($s['hired_on'], $learn['final']), 'shop' => self::shopMonth($u['id'], $s['area'], $from, $to),
            'profile' => self::profile($u['id']), 'absences' => $abs, 'birthday_in' => self::birthdayIn($s['birth_date'])],
            'areas' => self::AREAS, 'absence_kinds' => array_map(fn($k, $v) => ['k' => $k, 't' => $v[0], 'code' => $v[1]], array_keys(self::ABSENCE), self::ABSENCE)];
    }

    /**
     * Работа в цеху за месяц карточки: изделий, часов, начислено, по участкам и по дням (null — модуль выключен
     * или сотрудник не из цеха и в цеху не работал).
     */
    private static function shopMonth(int $uid, string $area, string $from, string $to): ?array
    {
        if (!ShopController::enabled()) return null;
        $byDay = ShopController::daily([$uid], $from, $to, true)[$uid] ?? [];
        if ($area !== 'shop' && !$byDay) return null;
        $pay = Auth::can('shop', 'hr', 'reports');
        $sum = ShopController::sumDays($byDay);
        $st = ShopController::byStationShift($uid, $from, $to); // по дням табеля, как итог месяца
        $days = [];
        foreach ($byDay as $d => $x) $days[] = ['date' => $d, 'count' => $x['count'], 'hours' => $x['hours'], 'amount' => $pay ? $x['amount'] : null];
        return ['month' => ['count' => $sum['count'], 'hours' => $sum['hours'], 'amount' => $pay ? $sum['amount'] : null,
            'stations' => array_map(fn($x) => ['code' => $x['code'], 'name' => $x['name'], 'count' => $x['count'], 'amount' => $pay ? $x['amount'] : null], $st)], 'days' => $days];
    }

    public static function update(Request $r, array $p): array
    {
        $u = self::worker((int)$p['id']);
        $in = $r->json();
        $d = [];
        if (array_key_exists('area', $in)) {
            if (!isset(self::AREAS[(string)$in['area']])) throw new HttpException('Участок: цех или монтаж', 422, ['area' => 'Участок: цех или монтаж']);
            $d['area'] = (string)$in['area'];
            // Места по лицензии: цех и монтаж — разные группы мест
            $q = Database::pdo()->prepare('SELECT area FROM ' . Database::table('staff') . ' WHERE user_id = ?');
            $q->execute([$u['id']]);
            $old = (string)($q->fetchColumn() ?: 'shop');
            if ((int)$u['active'] && \App\Licence::groupOf('worker', $old) !== \App\Licence::groupOf('worker', $d['area'])) \App\Licence::checkSeat('worker', $d['area'], $u['id']);
        }
        if (array_key_exists('position', $in)) $d['position'] = mb_substr(trim((string)$in['position']), 0, 80) ?: null;
        if (array_key_exists('hr_note', $in)) $d['hr_note'] = mb_substr(trim((string)$in['hr_note']), 0, 500) ?: null;
        if (array_key_exists('hired_on', $in)) $d['hired_on'] = self::date($in['hired_on']);
        if (array_key_exists('birth_date', $in)) $d['birth_date'] = self::birth($in['birth_date']);
        $pd = self::profileInput($in);
        if ($pd) {
            $cols = array_keys($pd);
            Database::pdo()->prepare('INSERT INTO ' . Database::table('staff_profile') . ' (user_id, ' . implode(', ', $cols) . ') VALUES (?' . str_repeat(', ?', count($cols))
                . ') ON DUPLICATE KEY UPDATE ' . implode(', ', array_map(fn($c) => "$c = VALUES($c)", $cols)))->execute([$u['id'], ...array_values($pd)]);
            // В журнал — какие поля меняли, без самих значений (личные данные)
            Audit::log('staff', $u['id'], 'update', 'Сотрудник ' . $u['name'] . ': личные данные и договор (' . count($pd) . ' пол.)');
        }
        if ($d) {
            self::ensureStaff($u['id']);
            Database::pdo()->prepare('UPDATE ' . Database::table('staff') . ' SET ' . implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($d))) . ' WHERE user_id = ?')
                ->execute([...array_values($d), $u['id']]);
            Audit::log('staff', $u['id'], 'update', 'Сотрудник ' . $u['name'] . ': ' . implode(', ', array_map(fn($k) => ['area' => 'участок', 'position' => 'должность', 'hr_note' => 'заметка', 'hired_on' => 'дата выхода', 'birth_date' => 'дата рождения'][$k], array_keys($d))));
        }
        return self::show($r, $p);
    }

    /** Дата ГГГГ-ММ-ДД или пусто. */
    public static function date($v): ?string
    {
        $v = trim((string)$v);
        if ($v === '') return null;
        $t = \DateTime::createFromFormat('!Y-m-d', $v);
        if (!$t || $t->format('Y-m-d') !== $v || $v < '1990-01-01' || $v > date('Y-m-d', strtotime('+1 year'))) throw new HttpException('Дата выхода: укажите правильную дату', 422, ['hired_on' => 'Неверная дата']);
        return $v;
    }

    /** Дата рождения ГГГГ-ММ-ДД или пусто: от 14 до 80 лет. */
    public static function birth($v): ?string
    {
        $v = trim((string)$v);
        if ($v === '') return null;
        $t = \DateTime::createFromFormat('!Y-m-d', $v);
        if (!$t || $t->format('Y-m-d') !== $v || $v < date('Y-m-d', strtotime('-80 years')) || $v > date('Y-m-d', strtotime('-14 years'))) {
            throw new HttpException('Дата рождения: проверьте год', 422, ['birth_date' => 'Неверная дата рождения']);
        }
        return $v;
    }

    // ---------- Журнал посещаемости ----------

    /** Месяц: дни × сотрудники (приход, уход, часы, опоздание, «не отметил уход»). ?month=ГГГГ-ММ&area= */
    public static function attendance(Request $r): array
    {
        [$m, $from, $to] = self::month($r->query['month'] ?? null);
        $area = (string)($r->query['area'] ?? '');
        $shift = self::shift();
        $people = Database::pdo()->query('SELECT u.id, u.name, u.active, s.area FROM ' . Database::table('users') . ' u LEFT JOIN ' . Database::table('staff')
            . " s ON s.user_id = u.id WHERE u.role = 'worker' ORDER BY u.active DESC, u.name")->fetchAll();
        $ent = self::entries($from, $to);
        $today = date('Y-m-d');
        // Работа в цеху (планшеты) по дням — один запрос на весь журнал; дни как в табеле (ночная смена — в день прихода)
        $shopOn = ShopController::enabled();
        $shop = $shopOn ? ShopController::daily(array_map(fn($u) => (int)$u['id'], $people), $from, $to, true) : [];
        $abs = self::absences($from, $to);
        $rows = [];
        foreach ($people as $u) {
            $id = (int)$u['id'];
            if ($area !== '' && ($u['area'] ?? 'shop') !== $area) continue;
            if (!$u['active'] && empty($ent[$id]) && empty($shop[$id]) && empty($abs[$id])) continue;
            $cells = [];
            $tot = ['days' => 0, 'hours' => 0.0, 'late' => 0, 'open' => 0];
            foreach ($ent[$id] ?? [] as $d => $list) {
                $s = self::daySum($list, $shift);
                $s['now'] = self::onShift($s); // сейчас на работе (и ночная смена после полуночи)
                $s['open'] = $s['open'] && $d < $today && !$s['now']; // ещё на работе — не нарушение
                $cells[$d] = $s;
                $tot['days']++;
                $tot['hours'] += $s['hours'];
                if ($s['late']) $tot['late']++;
                if ($s['open']) $tot['open']++;
            }
            $tot['hours'] = round($tot['hours'], 1);
            // Отсутствия по дням; в итог — дни без отметки прихода
            $absDays = array_map(fn($a) => array_intersect_key($a, array_flip(['id', 'kind', 'label', 'code', 'from', 'to', 'note'])), self::absenceDays($abs[$id] ?? [], $from, $to));
            $tot['absent'] = count(array_diff_key($absDays, $cells));
            $sum = ShopController::sumDays($shop[$id] ?? []);
            $rows[] = ['id' => $id, 'name' => $u['name'], 'area' => $u['area'] ?? 'shop', 'active' => (int)$u['active'], 'cells' => (object)$cells, 'totals' => $tot, 'abs' => (object)$absDays,
                'shop' => self::shopCells($shop[$id] ?? []), 'shop_tot' => ['count' => $sum['count'], 'hours' => $sum['hours']]];
        }
        $days = [];
        for ($t = strtotime($from); $t <= strtotime($to); $t += 86400) $days[] = ['d' => date('Y-m-d', $t), 'n' => (int)date('j', $t), 'wd' => (int)date('N', $t)];
        if (($r->query['format'] ?? '') === 'csv') self::timesheetCsv($m, $days, $rows);
        return ['month' => $m, 'days' => $days, 'today' => $today, 'shift' => $shift, 'rows' => $rows, 'areas' => self::AREAS, 'shop_on' => $shopOn,
            'absence_kinds' => array_map(fn($k, $v) => ['k' => $k, 't' => $v[0], 'code' => $v[1]], array_keys(self::ABSENCE), self::ABSENCE)];
    }

    /** Табель за месяц для Excel: в клетке — часы, буква причины отсутствия или пусто. */
    private static function timesheetCsv(string $month, array $days, array $rows): never
    {
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="tabel-' . $month . '.csv"');
        header('Cache-Control: no-store');
        $num = fn($v) => str_replace('.', ',', (string)(0 + $v));
        $out = fopen('php://output', 'w');
        fwrite($out, "\xEF\xBB\xBF");
        fputcsv($out, \App\Csv::safe(['Табель учёта рабочего времени за ' . $month]), ';');
        fputcsv($out, \App\Csv::safe(['Сотрудник', 'Участок', ...array_map(fn($d) => (string)$d['n'], $days), 'Дней', 'Часов', 'Опозданий', 'Без ухода', 'Отсутствий']), ';');
        foreach ($rows as $r) {
            $cells = (array)$r['cells'];
            $abs = (array)$r['abs'];
            $line = [$r['name'], self::AREAS[$r['area']] ?? $r['area']];
            foreach ($days as $d) {
                $c = $cells[$d['d']] ?? null;
                $line[] = $c ? ($c['out'] ? $num($c['hours']) : 'Я') : (isset($abs[$d['d']]) ? $abs[$d['d']]['code'] : '');
            }
            array_push($line, $r['totals']['days'], $num($r['totals']['hours']), $r['totals']['late'], $r['totals']['open'], $r['totals']['absent']);
            fputcsv($out, \App\Csv::safe($line), ';');
        }
        fputcsv($out, [], ';');
        fputcsv($out, \App\Csv::safe(['Обозначения: число — часы за день; Я — был, уход не отмечен; '
            . implode('; ', array_map(fn($v) => $v[1] . ' — ' . mb_strtolower($v[0]), self::ABSENCE))]), ';');
        fclose($out);
        exit;
    }

    /** Добавить отметку вручную (забыл отметиться). */
    public static function storeEntry(Request $r): array
    {
        $in = $r->json();
        $u = self::worker((int)($in['user_id'] ?? 0));
        [$inAt, $outAt] = self::times($in);
        self::noOverlap($u['id'], $inAt, $outAt);
        $pdo = Database::pdo();
        $pdo->prepare('INSERT INTO ' . Database::table('attendance') . ' (user_id, day, in_at, out_at, note, edited_by) VALUES (?, ?, ?, ?, ?, ?)')
            ->execute([$u['id'], substr($inAt, 0, 10), $inAt, $outAt, self::note($in), Auth::id()]);
        $id = (int)$pdo->lastInsertId();
        Audit::log('attendance', $id, 'create', 'Отметка добавлена вручную: ' . $u['name'] . ', ' . $inAt . ($outAt ? ' — ' . substr($outAt, 11, 5) : ''));
        http_response_code(201);
        return ['data' => self::entry(self::row($id))];
    }

    public static function updateEntry(Request $r, array $p): array
    {
        $was = self::row((int)$p['id']);
        $in = $r->json() + ['in_at' => $was['in_at'], 'out_at' => $was['out_at'], 'note' => $was['note']];
        [$inAt, $outAt] = self::times($in);
        self::noOverlap((int)$was['user_id'], $inAt, $outAt, (int)$was['id']);
        Database::pdo()->prepare('UPDATE ' . Database::table('attendance') . ' SET day = ?, in_at = ?, out_at = ?, note = ?, edited_by = ? WHERE id = ?')
            ->execute([substr($inAt, 0, 10), $inAt, $outAt, self::note($in), Auth::id(), $was['id']]);
        Audit::log('attendance', (int)$was['id'], 'update', 'Отметка поправлена: было ' . substr($was['in_at'], 0, 16) . '–' . ($was['out_at'] ? substr($was['out_at'], 11, 5) : '…')
            . ', стало ' . substr($inAt, 0, 16) . '–' . ($outAt ? substr($outAt, 11, 5) : '…'), ['in_at' => [$was['in_at'], $inAt], 'out_at' => [$was['out_at'], $outAt]]);
        return ['data' => self::entry(self::row((int)$was['id']))];
    }

    public static function destroyEntry(Request $r, array $p): array
    {
        $was = self::row((int)$p['id']);
        Database::pdo()->prepare('DELETE FROM ' . Database::table('attendance') . ' WHERE id = ?')->execute([$was['id']]);
        Audit::log('attendance', (int)$was['id'], 'delete', 'Отметка удалена: ' . substr($was['in_at'], 0, 16) . '–' . ($was['out_at'] ? substr($was['out_at'], 11, 5) : '…'), $was);
        return ['ok' => true];
    }

    private static function row(int $id): array
    {
        $q = Database::pdo()->prepare('SELECT a.*, e.name AS edited_name FROM ' . Database::table('attendance') . ' a LEFT JOIN ' . Database::table('users') . ' e ON e.id = a.edited_by WHERE a.id = ?');
        $q->execute([$id]);
        return $q->fetch() ?: throw new HttpException('Отметка не найдена', 404);
    }

    /** Приход и уход: «ГГГГ-ММ-ДД чч:мм[:сс]»; уход позже прихода и не дальше суток. */
    private static function times(array $in): array
    {
        $norm = function ($v, string $what) {
            $v = str_replace('T', ' ', trim((string)$v));
            if ($v === '') return null;
            if (!preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/', $v) || strtotime($v) === false) throw new HttpException("$what: дата и время в виде ГГГГ-ММ-ДД чч:мм", 422);
            return date('Y-m-d H:i:s', strtotime($v));
        };
        $inAt = $norm($in['in_at'] ?? '', 'Приход') ?? throw new HttpException('Укажите время прихода', 422);
        $outAt = $norm($in['out_at'] ?? '', 'Уход');
        if ($outAt !== null && $outAt <= $inAt) throw new HttpException('Уход должен быть позже прихода', 422);
        if ($outAt !== null && strtotime($outAt) - strtotime($inAt) > 86400) throw new HttpException('Смена длиннее суток — проверьте даты', 422);
        if ($inAt > date('Y-m-d H:i:s', time() + 3600)) throw new HttpException('Приход не может быть в будущем', 422);
        return [$inAt, $outAt];
    }

    private static function note(array $in): ?string
    {
        return mb_substr(trim((string)($in['note'] ?? '')), 0, 255) ?: null;
    }
}
