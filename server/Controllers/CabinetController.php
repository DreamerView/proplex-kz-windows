<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Audit;
use App\Auth;
use App\Database;
use App\HttpException;
use App\Request;
use App\Users;

/**
 * Личный кабинет сборщика / монтажника (роль worker): отметки «Пришёл / Ушёл», профиль (фото, удостоверение, дата выхода),
 * уроки своего участка и общие, тесты с баллами. Время отметок — время сервера, не телефона.
 * При первом входе (и после сброса пароля администратором) — регистрация: свой пароль, фото, данные, удостоверение;
 * пока не прошёл — отметки, уроки и тесты закрыты.
 */
final class CabinetController
{
    /** Только сотрудник с ролью «Сборщик / монтажник». → [пользователь, профиль]. */
    private static function me(): array
    {
        $u = Auth::user();
        if (!$u || ($u['role'] ?? '') !== 'worker' || empty($u['id'])) {
            throw new HttpException('Личный кабинет — для сборщиков и монтажников (роль «Сборщик / монтажник»)', 403);
        }
        return [$u, HrController::staff((int)$u['id'])];
    }

    /** Кабинет открыт только после регистрации. */
    private static function ready(array $u, array $s): void
    {
        if (!HrController::onboarding($u, $s)['done']) throw new HttpException('Сначала пройдите регистрацию в кабинете (свой пароль, фото, данные, удостоверение) — без неё отметки и уроки закрыты', 403);
    }

    /** Отметки за сегодня и последние две недели. */
    private static function attendance(int $uid): array
    {
        $shift = HrController::shift();
        $today = date('Y-m-d');
        $ent = HrController::entries(date('Y-m-d', strtotime('-13 days')), $today, $uid)[$uid] ?? [];
        $days = [];
        foreach ($ent as $d => $list) $days[] = ['day' => $d] + HrController::daySum($list, $shift);
        $days = array_reverse($days);
        $todayRows = $ent[$today] ?? [];
        // Открытая смена: последняя отметка без ухода (может быть и вчерашняя — забыл отметить уход)
        $openId = (int)(HrController::openShift($uid)['id'] ?? 0);
        $open = null;
        foreach ($ent as $list) foreach ($list as $e) if ($e['id'] === $openId) $open = $e;
        return ['today' => $todayRows, 'open' => $open, 'days' => $days, 'shift' => $shift, 'now' => date('Y-m-d H:i:s')];
    }

    public static function show(): array
    {
        [$u, $s] = self::me();
        $uid = (int)$u['id'];
        unset($s['hr_note']); // заметка отдела кадров — не для сотрудника
        return ['user' => ['id' => $uid, 'name' => $u['name'], 'login' => $u['login'], 'phone' => $u['phone']], 'staff' => $s,
            'onboarding' => HrController::onboarding($u, $s), 'attendance' => self::attendance($uid), 'learn' => TrainingController::overview($uid, $s['area']),
            // Работа в цеху (планшет участка): сегодня, за месяц и где сейчас — сразу после каждой отметки на планшете
            'shop' => ShopController::cabinet($u, $s['area'])];
    }

    /**
     * Профиль: телефон, дата рождения, дата выхода на работу. ФИО — только при регистрации (потом меняет отдел кадров),
     * участок и должность — отдел кадров.
     */
    public static function profile(Request $r): array
    {
        [$u, $s] = self::me();
        $in = $r->json();
        $uid = (int)$u['id'];
        $d = [];
        $err = [];
        $what = [];
        if (array_key_exists('hired_on', $in)) {
            try { $d['hired_on'] = HrController::date($in['hired_on']); } catch (HttpException $e) { $err['hired_on'] = 'Дата выхода: укажите правильную дату'; }
        }
        if (array_key_exists('birth_date', $in)) {
            try { $d['birth_date'] = HrController::birth($in['birth_date']); } catch (HttpException $e) { $err['birth_date'] = 'Дата рождения: проверьте год'; }
        }
        $user = [];
        if (array_key_exists('phone', $in)) {
            $ph = mb_substr(trim((string)$in['phone']), 0, 30);
            if ($ph !== '' && (HrController::digits($ph) < 10 || HrController::digits($ph) > 15)) $err['phone'] = 'Телефон: 10–11 цифр, например +7 701 123 45 67';
            else $user['phone'] = $ph;
        }
        if (array_key_exists('name', $in) && empty($s['onboarded_at'])) {
            $n = preg_replace('/\s+/u', ' ', trim((string)$in['name']));
            if (mb_strlen($n) < 5 || !str_contains($n, ' ')) $err['name'] = 'Укажите фамилию и имя полностью';
            else $user['name'] = mb_substr($n, 0, 120);
        }
        if ($err) throw new HttpException(implode('; ', $err), 422, $err);
        if ($user) Users::update($uid, $user);
        if ($d) {
            HrController::ensureStaff($uid);
            Database::pdo()->prepare('UPDATE ' . Database::table('staff') . ' SET ' . implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($d))) . ' WHERE user_id = ?')
                ->execute([...array_values($d), $uid]);
            foreach ($d as $k => $v) $what[] = ['hired_on' => 'дата выхода', 'birth_date' => 'дата рождения'][$k] . ': ' . ($v ? date('d.m.Y', strtotime($v)) : '—');
            Audit::log('staff', $uid, 'update', 'Сотрудник заполнил профиль: ' . implode(', ', $what));
        }
        Auth::reload();
        return self::show();
    }

    /**
     * Свой пароль вместо выданного администратором (при первом входе и после сброса): {password, login?}.
     * Текущий не спрашиваем — сотрудник только что вошёл с выданным. Логин можно поменять тут же.
     */
    public static function password(Request $r): array
    {
        [$u, $s] = self::me();
        if (!$s['pw_temp']) throw new HttpException('Пароль уже задан — сменить его можно в профиле', 409);
        $in = $r->json();
        $uid = (int)$u['id'];
        $p = (string)($in['password'] ?? '');
        $hash = Database::pdo()->prepare('SELECT password_hash FROM ' . Database::table('users') . ' WHERE id = ?');
        $hash->execute([$uid]);
        if ($p !== '' && password_verify($p, (string)$hash->fetchColumn())) {
            throw new HttpException('Придумайте новый пароль — не тот, что выдал администратор', 422, ['password' => 'Это пароль от администратора — придумайте другой']);
        }
        $upd = ['password' => $p];
        $login = trim((string)($in['login'] ?? ''));
        if ($login !== '' && $login !== $u['login']) $upd['login'] = $login;
        Users::update($uid, $upd);
        Database::pdo()->prepare('UPDATE ' . Database::table('staff') . ' SET pw_temp = 0 WHERE user_id = ?')->execute([$uid]);
        Auth::reload();
        return self::show();
    }

    /** Завершить регистрацию: всё заполнено → кабинет открыт. */
    public static function onboard(): array
    {
        [$u, $s] = self::me();
        $ob = HrController::onboarding($u, $s);
        $names = ['password' => 'свой пароль', 'photo' => 'фото', 'data' => 'ФИО, телефон, дата рождения и дата выхода', 'doc' => 'удостоверение'];
        if ($ob['need']) throw new HttpException('Осталось заполнить: ' . implode(', ', array_map(fn($k) => $names[$k], $ob['need'])), 422, array_fill_keys($ob['need'], 'нужно заполнить'));
        if (empty($s['onboarded_at'])) {
            Database::pdo()->prepare('UPDATE ' . Database::table('staff') . ' SET onboarded_at = ? WHERE user_id = ?')->execute([date('Y-m-d H:i:s'), (int)$u['id']]);
            Audit::log('staff', (int)$u['id'], 'update', 'Сотрудник ' . $u['name'] . ' прошёл регистрацию в кабинете');
        }
        return self::show();
    }

    /**
     * «Пришёл» / «Ушёл»: {action: in|out, note, geo: {lat, lng, acc}}.
     * «Ушёл» заканчивает и работу на планшете цеха (пауза «Конец смены») — в ту же секунду, одной транзакцией.
     */
    public static function mark(Request $r): array
    {
        [$u, $s] = self::me();
        self::ready($u, $s);
        $uid = (int)$u['id'];
        $in = $r->json();
        $action = (string)($in['action'] ?? '');
        if ($action !== 'in' && $action !== 'out') throw new HttpException('Неизвестная отметка', 422);
        $geo = self::geo($in['geo'] ?? null);
        $note = mb_substr(trim((string)($in['note'] ?? '')), 0, 255) ?: null;
        $now = date('Y-m-d H:i:s');
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            HrController::lockStaff($uid);
            $o = HrController::openShift($uid, true);
            if ($action === 'in') {
                if ($o) throw new HttpException('Приход уже отмечен в ' . substr($o['in_at'], 11, 5) . ($o['day'] !== date('Y-m-d') ? ' (' . date('d.m', strtotime($o['day'])) . ')' : '') . ' — отметьте уход', 409);
                HrController::clockIn($uid, $now, $geo, $note);
            } else {
                if (!$o) throw new HttpException('Сначала отметьте приход', 409);
                HrController::clockOut($o, $now, $geo, $note);
                ShopController::close($uid, 'pause:shift_end', $now);
            }
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
        return ['attendance' => self::attendance($uid)];
    }

    /** Координаты, если телефон их дал: «широта,долгота,точность». */
    private static function geo($g): ?string
    {
        if (!is_array($g) || !isset($g['lat'], $g['lng']) || !is_numeric($g['lat']) || !is_numeric($g['lng'])) return null;
        $lat = (float)$g['lat'];
        $lng = (float)$g['lng'];
        if (abs($lat) > 90 || abs($lng) > 180) return null;
        return sprintf('%.5f,%.5f,%d', $lat, $lng, max(0, min(99999, (int)($g['acc'] ?? 0))));
    }

    /** Урок своего участка или общий (только включённый). */
    private static function lessonFor(int $id, string $area): array
    {
        $l = TrainingController::lesson($id);
        if (!$l['active'] || !in_array($l['area'], [$area, 'common'], true)) throw new HttpException('Урок не найден', 404);
        return $l;
    }

    public static function lesson(Request $r, array $p): array
    {
        [$u, $s] = self::me();
        self::ready($u, $s);
        $l = self::lessonFor((int)$p['id'], $s['area']);
        $ov = TrainingController::overview((int)$u['id'], $s['area']);
        // Тест урока и соседние уроки — для кнопок «Пройти тест» и «Следующий урок»
        $flat = [];
        foreach ($ov['blocks'] as $b) foreach ($b['lessons'] as $x) $flat[] = $x;
        $i = array_search($l['id'], array_column($flat, 'id'), true);
        $me = $i !== false ? $flat[$i] : null;
        return ['data' => ['id' => $l['id'], 'area' => $l['area'], 'block' => $l['block'], 'title' => $l['title'], 'emoji' => $l['emoji'], 'intro' => $l['intro'],
            'minutes' => $l['minutes'], 'cards' => $l['cards'], 'done' => $me['done'] ?? false, 'test' => $me['test'] ?? null,
            'next' => $i !== false && isset($flat[$i + 1]) ? ['id' => $flat[$i + 1]['id'], 'title' => $flat[$i + 1]['title']] : null,
            'prev' => $i !== false && $i > 0 ? ['id' => $flat[$i - 1]['id'], 'title' => $flat[$i - 1]['title']] : null],
            'files' => TrainingController::fileMetas($l['cards'])];
    }

    public static function lessonDone(Request $r, array $p): array
    {
        [$u, $s] = self::me();
        self::ready($u, $s);
        $l = self::lessonFor((int)$p['id'], $s['area']);
        Database::pdo()->prepare('INSERT IGNORE INTO ' . Database::table('lesson_done') . ' (user_id, lesson_id, done_at) VALUES (?, ?, ?)')
            ->execute([(int)$u['id'], $l['id'], date('Y-m-d H:i:s')]);
        return ['ok' => true];
    }

    /** Тест без верных ответов: вопросы и варианты. */
    private static function testFor(int $id, string $area): array
    {
        $t = TrainingController::test($id, false);
        if (!$t['active'] || !in_array($t['area'], [$area, 'common'], true)) throw new HttpException('Тест не найден', 404);
        if ($t['lesson_id']) self::lessonFor($t['lesson_id'], $area);
        return $t;
    }

    public static function test(Request $r, array $p): array
    {
        [$u, $s] = self::me();
        self::ready($u, $s);
        $t = self::testFor((int)$p['id'], $s['area']);
        $res = TrainingController::results((int)$u['id'])[$t['id']] ?? null;
        $lesson = $t['lesson_id'] ? TrainingController::lesson($t['lesson_id']) : null;
        return ['data' => ['id' => $t['id'], 'kind' => $t['kind'], 'title' => $t['title'], 'pass_pct' => $t['pass_pct'], 'questions' => $t['questions'],
            'lesson' => $lesson ? ['id' => $lesson['id'], 'title' => $lesson['title']] : null, 'best' => $res['best'] ?? null, 'attempts' => $res['attempts'] ?? 0]];
    }

    /**
     * Сдать тест: {answers: {id вопроса: [варианты]}} → баллы. После урока — с верными ответами и объяснением;
     * итоговый — только какие вопросы неверно и какой урок повторить (иначе его выучат наизусть).
     */
    public static function submit(Request $r, array $p): array
    {
        [$u, $s] = self::me();
        self::ready($u, $s);
        $uid = (int)$u['id'];
        $t = self::testFor((int)$p['id'], $s['area']);
        $answers = (array)($r->json()['answers'] ?? []);
        $g = TrainingController::grade($t, $answers);
        if (!$g['total']) throw new HttpException('В тесте пока нет вопросов', 422);
        Database::pdo()->prepare('INSERT INTO ' . Database::table('test_attempts') . ' (user_id, test_id, score, total, pct, passed, answers, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([$uid, $t['id'], $g['score'], $g['total'], $g['pct'], (int)$g['passed'], json_encode($g['answers']), date('Y-m-d H:i:s')]);
        Audit::log('tests', $t['id'], 'attempt', $u['name'] . ': «' . $t['title'] . '» — ' . $g['score'] . ' из ' . $g['total'] . ' (' . $g['pct'] . '%)' . ($g['passed'] ? ', сдал' : ', не сдал'));
        $final = $t['kind'] === 'final';
        if ($final) $g['rows'] = array_map(fn($row) => ['id' => $row['id'], 'ok' => $row['ok']], $g['rows']); // только верно / неверно
        $res = TrainingController::results($uid)[$t['id']] ?? null;
        return ['data' => ['score' => $g['score'], 'total' => $g['total'], 'pct' => $g['pct'], 'passed' => $g['passed'], 'pass_pct' => $t['pass_pct'], 'final' => $final,
            'rows' => $g['rows'], 'best' => $res['best'] ?? $g['pct'], 'attempts' => $res['attempts'] ?? 1]];
    }
}
