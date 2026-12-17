<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Audit;
use App\Auth;
use App\Database;
use App\HttpException;
use App\Request;

/**
 * Обучение: уроки-карточки по участкам (цех, монтаж, общее), тесты после уроков и итоговые, баллы, пометки для руководителя.
 *
 * Урок — список карточек (JSON): text — шаг с пояснением; rule — «делай так / не делай так → что будет»;
 * danger — опасно; fact — запомни цифру; check — чек-лист; image — картинка; video — YouTube или своё видео.
 * У карточки может быть картинка по ссылке (img) или загруженный файл (file — id в pw_files).
 * Стартовое содержание — database/training/seed.json: загружается само при первом открытии, а кнопкой — добавляются недостающие уроки.
 */
final class TrainingController
{
    public const AREAS = ['shop' => 'Цех (сборка)', 'install' => 'Монтаж', 'common' => 'Общее для всех'];
    public const CARDS = ['text', 'rule', 'danger', 'fact', 'check', 'image', 'video', 'case', 'doc'];

    // ---------- Чтение ----------

    /** Уроки для участка сотрудника: его участок и общие, по порядку. */
    public static function lessonsFor(string $area, bool $activeOnly = true): array
    {
        $q = Database::pdo()->prepare('SELECT * FROM ' . Database::table('lessons') . " WHERE area IN (?, 'common')" . ($activeOnly ? ' AND active = 1' : '') . ' ORDER BY sort, id');
        $q->execute([$area]);
        return $q->fetchAll();
    }

    /** Тесты (без вопросов) с числом вопросов: по урокам и итоговые. */
    public static function tests(?array $lessonIds = null, bool $activeOnly = true): array
    {
        $t = Database::table('tests');
        $qq = Database::table('test_questions');
        $rows = Database::pdo()->query("SELECT t.*, (SELECT COUNT(*) FROM $qq q WHERE q.test_id = t.id AND q.active = 1) AS questions FROM $t t"
            . ($activeOnly ? ' WHERE t.active = 1' : '') . ' ORDER BY t.sort, t.id')->fetchAll();
        if ($lessonIds !== null) $rows = array_values(array_filter($rows, fn($r) => $r['lesson_id'] === null || in_array((int)$r['lesson_id'], $lessonIds, true)));
        return $rows;
    }

    /** Итоговый тест участка (свой участок, иначе общий). */
    public static function finalFor(string $area): ?array
    {
        $q = Database::pdo()->prepare('SELECT * FROM ' . Database::table('tests') . " WHERE kind = 'final' AND active = 1 AND area IN (?, 'common') ORDER BY area = 'common', sort, id LIMIT 1");
        $q->execute([$area]);
        return $q->fetch() ?: null;
    }

    /** Лучшие результаты сотрудника по тестам: test_id → {best, passed, attempts, last_at, last_pct}. */
    public static function results(int $userId): array
    {
        $q = Database::pdo()->prepare('SELECT test_id, MAX(pct) AS best, MAX(passed) AS passed, COUNT(*) AS attempts, MAX(created_at) AS last_at FROM '
            . Database::table('test_attempts') . ' WHERE user_id = ? GROUP BY test_id');
        $q->execute([$userId]);
        $out = [];
        foreach ($q->fetchAll() as $r) $out[(int)$r['test_id']] = ['best' => (int)$r['best'], 'passed' => (bool)$r['passed'], 'attempts' => (int)$r['attempts'], 'last_at' => $r['last_at']];
        return $out;
    }

    public static function doneLessons(int $userId): array
    {
        $q = Database::pdo()->prepare('SELECT lesson_id, done_at FROM ' . Database::table('lesson_done') . ' WHERE user_id = ?');
        $q->execute([$userId]);
        return array_column($q->fetchAll(), 'done_at', 'lesson_id');
    }

    /** Обучение сотрудника: темы → уроки (изучен, тест, лучший балл), итоговый тест, прогресс. */
    public static function overview(int $userId, string $area): array
    {
        self::ensureSeed();
        $lessons = self::lessonsFor($area);
        $ids = array_map(fn($l) => (int)$l['id'], $lessons);
        $byLesson = [];
        foreach (self::tests($ids) as $t) if ($t['lesson_id'] !== null && $t['kind'] === 'lesson') $byLesson[(int)$t['lesson_id']] ??= $t;
        $res = self::results($userId);
        $done = self::doneLessons($userId);
        $blocks = [];
        $sum = ['lessons_done' => 0, 'lessons_total' => count($lessons), 'tests_passed' => 0, 'tests_total' => 0, 'tests_avg' => null];
        $pcts = [];
        foreach ($lessons as $l) {
            $t = $byLesson[(int)$l['id']] ?? null;
            $test = null;
            if ($t && (int)$t['questions'] > 0) {
                $r = $res[(int)$t['id']] ?? null;
                $test = ['id' => (int)$t['id'], 'title' => $t['title'], 'questions' => (int)$t['questions'], 'pass_pct' => (int)$t['pass_pct'],
                    'best' => $r['best'] ?? null, 'passed' => $r['passed'] ?? false, 'attempts' => $r['attempts'] ?? 0];
                $sum['tests_total']++;
                if ($test['passed']) $sum['tests_passed']++;
                if ($r) $pcts[] = $r['best'];
            }
            $isDone = isset($done[(int)$l['id']]);
            if ($isDone) $sum['lessons_done']++;
            $key = $l['area'] . '|' . $l['block'];
            $blocks[$key] ??= ['name' => $l['block'] ?: self::AREAS[$l['area']] ?? '', 'area' => $l['area'], 'lessons' => []];
            $blocks[$key]['lessons'][] = ['id' => (int)$l['id'], 'title' => $l['title'], 'emoji' => $l['emoji'], 'minutes' => $l['minutes'] !== null ? (int)$l['minutes'] : null,
                'area' => $l['area'], 'done' => $isDone, 'test' => $test];
        }
        if ($pcts) $sum['tests_avg'] = (int)round(array_sum($pcts) / count($pcts));
        $f = self::finalFor($area);
        $final = null;
        if ($f) {
            $r = $res[(int)$f['id']] ?? null;
            $cnt = Database::pdo()->prepare('SELECT COUNT(*) FROM ' . Database::table('test_questions') . ' WHERE test_id = ? AND active = 1');
            $cnt->execute([(int)$f['id']]);
            $final = ['id' => (int)$f['id'], 'title' => $f['title'], 'questions' => (int)$cnt->fetchColumn(), 'pass_pct' => (int)$f['pass_pct'],
                'best' => $r['best'] ?? null, 'passed' => $r['passed'] ?? false, 'attempts' => $r['attempts'] ?? 0, 'last_at' => $r['last_at'] ?? null];
        }
        return ['blocks' => array_values($blocks), 'final' => $final, 'progress' => $sum];
    }

    /** Настройка отдела кадров (pw_settings, группа hr). */
    public static function setting(string $key, string $default = ''): string
    {
        $q = Database::pdo()->prepare('SELECT value FROM ' . Database::table('settings') . ' WHERE skey = ?');
        $q->execute([$key]);
        $v = $q->fetchColumn();
        return $v === false || $v === null || trim((string)$v) === '' ? $default : trim((string)$v);
    }

    /**
     * Пометка для руководителя по итоговому тесту (сама ничего не делает):
     * bonus — к премии; ok — сдал; retry — не сдал, на пересдачу; risk — под увольнение / на пересдачу; learning — ещё учится.
     */
    public static function mark(?string $hiredOn, ?array $final): array
    {
        $bonus = (int)self::setting('hr_bonus_pct', '90');
        $low = (int)self::setting('hr_low_pct', '50');
        $days = (int)self::setting('hr_final_days', '30');
        if (!$final) return ['code' => 'none', 'label' => 'Итогового теста нет', 'tone' => 'gray'];
        $best = $final['best'];
        if ($best === null) {
            $deadline = $hiredOn && $days > 0 ? date('Y-m-d', strtotime($hiredOn . " +$days days")) : null;
            if ($deadline && date('Y-m-d') > $deadline) return ['code' => 'risk', 'label' => 'Не сдал итоговый тест в срок — под увольнение / на пересдачу', 'tone' => 'red', 'deadline' => $deadline];
            return ['code' => 'learning', 'label' => 'Учится' . ($deadline ? ' — итоговый тест до ' . date('d.m.Y', strtotime($deadline)) : ''), 'tone' => 'blue', 'deadline' => $deadline];
        }
        if ($best >= $bonus) return ['code' => 'bonus', 'label' => 'К премии', 'tone' => 'green'];
        if ($best < $low) return ['code' => 'risk', 'label' => 'Под увольнение / на пересдачу', 'tone' => 'red'];
        if ($best < (int)$final['pass_pct']) return ['code' => 'retry', 'label' => 'Не сдал — на пересдачу', 'tone' => 'orange'];
        return ['code' => 'ok', 'label' => 'Сдал', 'tone' => 'teal'];
    }

    public static function lesson(int $id): array
    {
        $q = Database::pdo()->prepare('SELECT * FROM ' . Database::table('lessons') . ' WHERE id = ?');
        $q->execute([$id]);
        $l = $q->fetch();
        if (!$l) throw new HttpException('Урок не найден', 404);
        $l['cards'] = json_decode((string)$l['cards'], true) ?: [];
        $l['id'] = (int)$l['id'];
        $l['active'] = (int)$l['active'];
        $l['for_dealers'] = (int)($l['for_dealers'] ?? 0);
        return $l;
    }

    public static function test(int $id, bool $withAnswers): array
    {
        $q = Database::pdo()->prepare('SELECT * FROM ' . Database::table('tests') . ' WHERE id = ?');
        $q->execute([$id]);
        $t = $q->fetch();
        if (!$t) throw new HttpException('Тест не найден', 404);
        $qs = Database::pdo()->prepare('SELECT * FROM ' . Database::table('test_questions') . ' WHERE test_id = ?' . ($withAnswers ? '' : ' AND active = 1') . ' ORDER BY sort, id');
        $qs->execute([$id]);
        $t['questions'] = array_map(function ($r) use ($withAnswers) {
            $correct = array_map('intval', array_filter(explode(',', (string)$r['correct']), 'strlen'));
            $o = ['id' => (int)$r['id'], 'q' => $r['q'], 'options' => json_decode((string)$r['options'], true) ?: [], 'multi' => count($correct) > 1];
            if ($withAnswers) $o += ['correct' => $correct, 'why' => $r['why'], 'active' => (int)$r['active']];
            return $o;
        }, $qs->fetchAll());
        foreach (['id', 'pass_pct', 'active', 'sort'] as $k) $t[$k] = (int)$t[$k];
        $t['for_dealers'] = (int)($t['for_dealers'] ?? 0);
        $t['lesson_id'] = $t['lesson_id'] !== null ? (int)$t['lesson_id'] : null;
        return $t;
    }

    /** Проверить ответы: {id вопроса: [варианты]} → баллы и разбор. */
    public static function grade(array $test, array $answers): array
    {
        $full = self::test((int)$test['id'], true);
        $rows = [];
        $score = 0;
        $qs = array_values(array_filter($full['questions'], fn($q) => $q['active']));
        foreach ($qs as $q) {
            $sel = array_values(array_unique(array_map('intval', (array)($answers[$q['id']] ?? $answers[(string)$q['id']] ?? []))));
            sort($sel);
            $want = $q['correct'];
            sort($want);
            $ok = $sel === $want;
            if ($ok) $score++;
            $rows[] = ['id' => $q['id'], 'ok' => $ok, 'chosen' => $sel, 'correct' => $want, 'why' => $q['why']];
        }
        $total = count($qs);
        $pct = $total ? (int)round($score * 100 / $total) : 0;
        return ['score' => $score, 'total' => $total, 'pct' => $pct, 'passed' => $total > 0 && $pct >= (int)$full['pass_pct'], 'rows' => $rows,
            'answers' => array_combine(array_column($rows, 'id'), array_column($rows, 'chosen')) ?: []];
    }

    // ---------- Редактор (право «обучение»; читать — и отделу кадров) ----------

    public static function index(): array
    {
        self::ensureSeed();
        $lessons = Database::pdo()->query('SELECT id, code, area, block, title, emoji, minutes, sort, active, for_dealers, updated_at, cards FROM ' . Database::table('lessons') . ' ORDER BY sort, id')->fetchAll();
        $tests = self::tests(null, false);
        $byLesson = [];
        foreach ($tests as $t) if ($t['lesson_id'] !== null) $byLesson[(int)$t['lesson_id']][] = ['id' => (int)$t['id'], 'title' => $t['title'], 'questions' => (int)$t['questions'], 'active' => (int)$t['active']];
        $lessons = array_map(function ($l) use ($byLesson) {
            $cards = json_decode((string)$l['cards'], true) ?: [];
            unset($l['cards']);
            return $l + ['cards_count' => count($cards), 'videos' => count(array_filter($cards, fn($c) => ($c['t'] ?? '') === 'video')), 'tests' => $byLesson[(int)$l['id']] ?? []];
        }, $lessons);
        $finals = array_values(array_map(fn($t) => ['id' => (int)$t['id'], 'title' => $t['title'], 'area' => $t['area'], 'questions' => (int)$t['questions'], 'pass_pct' => (int)$t['pass_pct'], 'active' => (int)$t['active'], 'for_dealers' => (int)($t['for_dealers'] ?? 0)],
            array_filter($tests, fn($t) => $t['kind'] === 'final')));
        return ['lessons' => $lessons, 'finals' => $finals, 'areas' => self::AREAS, 'dealers' => self::dealerResults()];
    }

    public static function showLesson(Request $r, array $p): array
    {
        $l = self::lesson((int)$p['id']);
        $q = Database::pdo()->prepare('SELECT id FROM ' . Database::table('tests') . ' WHERE lesson_id = ? ORDER BY sort, id LIMIT 1');
        $q->execute([$l['id']]);
        $tid = $q->fetchColumn();
        return ['data' => $l, 'test' => $tid ? self::test((int)$tid, true) : null, 'files' => self::fileMetas($l['cards'])];
    }

    /** Загруженные файлы карточек — имя и тип (для редактора и кабинета). */
    public static function fileMetas(array $cards): array
    {
        $ids = array_values(array_unique(array_filter(array_map(fn($c) => (int)($c['file'] ?? 0), $cards))));
        if (!$ids) return [];
        $q = Database::pdo()->prepare('SELECT * FROM ' . Database::table('files') . ' WHERE id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')');
        $q->execute($ids);
        $out = [];
        foreach ($q->fetchAll() as $f) $out[(string)$f['id']] = FileController::meta($f);
        return $out;
    }

    public static function storeLesson(Request $r): array
    {
        $d = self::cleanLesson($r->json(), true);
        $cols = array_keys($d);
        Database::pdo()->prepare('INSERT INTO ' . Database::table('lessons') . ' (`' . implode('`,`', $cols) . '`) VALUES (' . implode(',', array_fill(0, count($cols), '?')) . ')')->execute(array_values($d));
        $id = (int)Database::pdo()->lastInsertId();
        Audit::log('lessons', $id, 'create', 'Урок: ' . $d['title']);
        http_response_code(201);
        return self::showLesson($r, ['id' => $id]);
    }

    public static function updateLesson(Request $r, array $p): array
    {
        $l = self::lesson((int)$p['id']);
        $d = self::cleanLesson($r->json(), false);
        if ($d) {
            $set = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($d)));
            Database::pdo()->prepare('UPDATE ' . Database::table('lessons') . " SET $set WHERE id = ?")->execute([...array_values($d), $l['id']]);
            Audit::log('lessons', $l['id'], 'update', 'Урок: ' . ($d['title'] ?? $l['title']) . ' — ' . implode(', ', array_map(fn($k) => ['cards' => 'карточки', 'title' => 'название', 'active' => 'вкл', 'sort' => 'порядок',
                'block' => 'тема', 'area' => 'участок', 'intro' => 'вступление', 'emoji' => 'значок', 'minutes' => 'минуты', 'for_dealers' => 'дилерам'][$k] ?? $k, array_keys($d))));
        }
        return self::showLesson($r, $p);
    }

    public static function destroyLesson(Request $r, array $p): array
    {
        $l = self::lesson((int)$p['id']);
        $pdo = Database::pdo();
        $ids = $pdo->prepare('SELECT id FROM ' . Database::table('tests') . ' WHERE lesson_id = ?');
        $ids->execute([$l['id']]);
        foreach ($ids->fetchAll(\PDO::FETCH_COLUMN) as $tid) self::deleteTest((int)$tid);
        $pdo->prepare('DELETE FROM ' . Database::table('lesson_done') . ' WHERE lesson_id = ?')->execute([$l['id']]);
        $pdo->prepare('DELETE FROM ' . Database::table('lessons') . ' WHERE id = ?')->execute([$l['id']]);
        Audit::log('lessons', $l['id'], 'delete', 'Удалён урок: ' . $l['title']);
        return ['ok' => true];
    }

    private static function cleanLesson(array $in, bool $create): array
    {
        $d = [];
        $err = [];
        if ($create || array_key_exists('title', $in)) {
            $d['title'] = mb_substr(trim((string)($in['title'] ?? '')), 0, 160);
            if ($d['title'] === '') $err['title'] = 'Укажите название урока';
        }
        if ($create || array_key_exists('area', $in)) {
            $d['area'] = (string)($in['area'] ?? 'common');
            if (!isset(self::AREAS[$d['area']])) $err['area'] = 'Участок: цех, монтаж или общее';
        }
        foreach (['block' => 80, 'emoji' => 16] as $k => $len) if ($create || array_key_exists($k, $in)) $d[$k] = mb_substr(trim((string)($in[$k] ?? '')), 0, $len);
        if ($create || array_key_exists('intro', $in)) $d['intro'] = mb_substr(trim((string)($in['intro'] ?? '')), 0, 4000) ?: null;
        if (array_key_exists('minutes', $in)) $d['minutes'] = $in['minutes'] === null || $in['minutes'] === '' ? null : max(0, min(255, (int)$in['minutes']));
        if ($create || array_key_exists('sort', $in)) $d['sort'] = (int)($in['sort'] ?? self::nextSort());
        if (array_key_exists('active', $in)) $d['active'] = $in['active'] ? 1 : 0;
        if (array_key_exists('for_dealers', $in)) $d['for_dealers'] = $in['for_dealers'] ? 1 : 0; // урок открыт дилерам
        if ($create || array_key_exists('cards', $in)) $d['cards'] = json_encode(self::cleanCards(is_array($in['cards'] ?? null) ? $in['cards'] : []), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($err) throw new HttpException('Проверьте поля', 422, $err);
        return $d;
    }

    private static function nextSort(): int
    {
        return (int)Database::pdo()->query('SELECT COALESCE(MAX(sort), 0) + 10 FROM ' . Database::table('lessons'))->fetchColumn();
    }

    /** Карточки урока: только известные поля, ссылки — http(s) или картинки программы (/client/…). */
    public static function cleanCards(array $cards): array
    {
        $out = [];
        foreach (array_slice($cards, 0, 80) as $c) {
            if (!is_array($c)) continue;
            $t = (string)($c['t'] ?? 'text');
            if (!in_array($t, self::CARDS, true)) $t = 'text';
            $o = ['t' => $t];
            // case — случай с объекта: text — что случилось, cause — почему, fix — как исправить, prevent — как не допустить;
            // doc — документ (ГОСТ, норма РК, каталог): title — номер и название, status — действует ли, text — главное, url и/или file — сам текст
            foreach (['title' => 160, 'status' => 160, 'text' => 4000, 'do' => 1500, 'dont' => 1500, 'then' => 1500, 'cause' => 1500, 'fix' => 1500, 'prevent' => 1500] as $k => $len) {
                $v = trim((string)($c[$k] ?? ''));
                if ($v !== '') $o[$k] = mb_substr($v, 0, $len);
            }
            foreach (['url', 'img'] as $k) {
                $v = trim((string)($c[$k] ?? ''));
                if ($v !== '' && (preg_match('#^https?://[^\s"<>]+$#i', $v) || preg_match('~^/client/[\w./-]+(?:\#page=\d+)?$~', $v))) $o[$k] = mb_substr($v, 0, 500);
            }
            if (!empty($c['file']) && (int)$c['file'] > 0) $o['file'] = (int)$c['file'];
            if ($t === 'check') {
                $items = array_values(array_filter(array_map(fn($x) => mb_substr(trim((string)$x), 0, 300), is_array($c['items'] ?? null) ? $c['items'] : []), 'strlen'));
                if ($items) $o['items'] = array_slice($items, 0, 30);
            }
            if (count($o) > 1) $out[] = $o;
        }
        return $out;
    }

    // ---------- Тесты ----------

    public static function showTest(Request $r, array $p): array
    {
        return ['data' => self::test((int)$p['id'], true)];
    }

    public static function storeTest(Request $r): array
    {
        $in = $r->json();
        $pdo = Database::pdo();
        $kind = ($in['kind'] ?? 'lesson') === 'final' ? 'final' : 'lesson';
        $lessonId = $kind === 'lesson' ? (int)($in['lesson_id'] ?? 0) : null;
        $area = (string)($in['area'] ?? 'common');
        if ($lessonId) $area = self::lesson($lessonId)['area'];
        elseif ($kind === 'lesson') throw new HttpException('Тест урока — укажите урок', 422);
        if (!isset(self::AREAS[$area])) throw new HttpException('Неизвестный участок', 422);
        $title = mb_substr(trim((string)($in['title'] ?? '')), 0, 160) ?: ($kind === 'final' ? 'Итоговый тест' : 'Проверь себя');
        // Вопросы проверяем до записи теста: с ошибкой в вопросе не остаётся пустой тест
        $clean = isset($in['questions']) ? self::cleanQuestions((array)$in['questions']) : null;
        // Итоговый тест можно сразу открыть дилерам; тест урока идёт за уроком (своя отметка не нужна)
        $pdo->prepare('INSERT INTO ' . Database::table('tests') . ' (lesson_id, area, kind, title, pass_pct, active, sort, for_dealers) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([$lessonId, $area, $kind, $title, max(1, min(100, (int)($in['pass_pct'] ?? 70))), array_key_exists('active', $in) && !$in['active'] ? 0 : 1, (int)($in['sort'] ?? 0),
                $kind === 'final' && !empty($in['for_dealers']) ? 1 : 0]);
        $id = (int)$pdo->lastInsertId();
        if ($clean !== null) self::writeQuestions($id, $clean);
        Audit::log('tests', $id, 'create', ($kind === 'final' ? 'Итоговый тест: ' : 'Тест урока: ') . $title);
        http_response_code(201);
        return ['data' => self::test($id, true)];
    }

    public static function updateTest(Request $r, array $p): array
    {
        $t = self::test((int)$p['id'], true);
        $in = $r->json();
        $clean = isset($in['questions']) ? self::cleanQuestions((array)$in['questions']) : null; // сначала проверка — потом запись
        $set = [];
        if (array_key_exists('title', $in)) $set['title'] = mb_substr(trim((string)$in['title']), 0, 160) ?: $t['title'];
        if (array_key_exists('pass_pct', $in)) $set['pass_pct'] = max(1, min(100, (int)$in['pass_pct']));
        if (array_key_exists('active', $in)) $set['active'] = $in['active'] ? 1 : 0;
        if (array_key_exists('area', $in) && $t['kind'] === 'final' && isset(self::AREAS[(string)$in['area']])) $set['area'] = (string)$in['area'];
        if (array_key_exists('for_dealers', $in) && $t['kind'] === 'final') $set['for_dealers'] = $in['for_dealers'] ? 1 : 0;
        if ($set) {
            Database::pdo()->prepare('UPDATE ' . Database::table('tests') . ' SET ' . implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($set))) . ' WHERE id = ?')
                ->execute([...array_values($set), $t['id']]);
        }
        if ($clean !== null) self::writeQuestions($t['id'], $clean);
        Audit::log('tests', $t['id'], 'update', 'Тест: ' . ($set['title'] ?? $t['title']) . (isset($in['questions']) ? ' — вопросы' : ''));
        return ['data' => self::test($t['id'], true)];
    }

    public static function destroyTest(Request $r, array $p): array
    {
        $t = self::test((int)$p['id'], false);
        self::deleteTest($t['id']);
        Audit::log('tests', $t['id'], 'delete', 'Удалён тест: ' . $t['title']);
        return ['ok' => true];
    }

    /** Удалить тест с вопросами. Попытки остаются в базе (история), но в результатах больше не видны. */
    private static function deleteTest(int $id): void
    {
        Database::pdo()->prepare('DELETE FROM ' . Database::table('test_questions') . ' WHERE test_id = ?')->execute([$id]);
        Database::pdo()->prepare('DELETE FROM ' . Database::table('tests') . ' WHERE id = ?')->execute([$id]);
    }

    /** Вопросы теста целиком: с id — обновить, без id — добавить, не пришедшие — удалить. */
    private static function saveQuestions(int $testId, array $list): void
    {
        self::writeQuestions($testId, self::cleanQuestions($list));
    }

    /** Проверить вопросы (422 с ошибкой по каждому: q1, q2…) и привести к виду для записи. */
    private static function cleanQuestions(array $list): array
    {
        $err = [];
        $clean = [];
        foreach (array_values($list) as $i => $q) {
            if (!is_array($q)) continue;
            $text = mb_substr(trim((string)($q['q'] ?? '')), 0, 2000);
            $opts = array_map(fn($o) => mb_substr(trim((string)$o), 0, 500), is_array($q['options'] ?? null) ? $q['options'] : []);
            // Пустые варианты убираем, номера верных пересчитываем
            $map = [];
            $kept = [];
            foreach ($opts as $k => $o) if ($o !== '') { $map[$k] = count($kept); $kept[] = $o; }
            $correct = [];
            foreach ((array)($q['correct'] ?? []) as $c) if (isset($map[(int)$c])) $correct[] = $map[(int)$c];
            $correct = array_values(array_unique($correct));
            sort($correct);
            $n = $i + 1;
            if ($text === '') $err["q$n"] = "Вопрос $n: пустой текст";
            elseif (count($kept) < 2) $err["q$n"] = "Вопрос $n: нужно хотя бы два варианта ответа";
            elseif (!$correct) $err["q$n"] = "Вопрос $n: отметьте верный ответ";
            $clean[] = ['id' => (int)($q['id'] ?? 0), 'q' => $text, 'options' => json_encode(array_slice($kept, 0, 8), JSON_UNESCAPED_UNICODE),
                'correct' => implode(',', array_filter($correct, fn($c) => $c < 8)), 'why' => mb_substr(trim((string)($q['why'] ?? '')), 0, 2000) ?: null,
                'active' => array_key_exists('active', $q) ? ($q['active'] ? 1 : 0) : 1, 'sort' => ($i + 1) * 10];
        }
        if ($err) throw new HttpException('Проверьте вопросы', 422, $err);
        return $clean;
    }

    private static function writeQuestions(int $testId, array $clean): void
    {
        $pdo = Database::pdo();
        $qt = Database::table('test_questions');
        $own = !$pdo->inTransaction(); // внутри стартовой загрузки транзакция уже открыта
        if ($own) $pdo->beginTransaction();
        try {
            $keep = [];
            foreach ($clean as $c) {
                if ($c['id']) {
                    $u = $pdo->prepare("UPDATE $qt SET q = ?, options = ?, correct = ?, why = ?, active = ?, sort = ? WHERE id = ? AND test_id = ?");
                    $u->execute([$c['q'], $c['options'], $c['correct'], $c['why'], $c['active'], $c['sort'], $c['id'], $testId]);
                    if ($u->rowCount() || self::questionExists($c['id'], $testId)) { $keep[] = $c['id']; continue; }
                }
                $pdo->prepare("INSERT INTO $qt (test_id, q, options, correct, why, active, sort) VALUES (?, ?, ?, ?, ?, ?, ?)")
                    ->execute([$testId, $c['q'], $c['options'], $c['correct'], $c['why'], $c['active'], $c['sort']]);
                $keep[] = (int)$pdo->lastInsertId();
            }
            $pdo->prepare("DELETE FROM $qt WHERE test_id = ?" . ($keep ? ' AND id NOT IN (' . implode(',', array_map('intval', $keep)) . ')' : ''))->execute([$testId]);
            if ($own) $pdo->commit();
        } catch (\Throwable $e) {
            if ($own) $pdo->rollBack();
            throw $e;
        }
    }

    private static function questionExists(int $id, int $testId): bool
    {
        $q = Database::pdo()->prepare('SELECT 1 FROM ' . Database::table('test_questions') . ' WHERE id = ? AND test_id = ?');
        $q->execute([$id, $testId]);
        return (bool)$q->fetchColumn();
    }

    // ---------- Обучение дилеров (раздел дилера «Обучение», /dealer/training…) ----------
    // Дилер видит только включённые уроки с отметкой «Открыт дилерам» (тест урока — вместе с уроком)
    // и итоговые тесты с такой же отметкой. Изученные уроки и попытки — в тех же таблицах, по id входа дилера.

    /** Участки в обучении дилера — в этом порядке. */
    private const DEALER_AREAS = ['shop' => 'Цех', 'install' => 'Монтаж', 'common' => 'Общее'];

    /** Вход дилера (роль «Дилер», дилер включён) — id пользователя; иначе 403. */
    private static function dealerUid(): int
    {
        if (!Auth::dealer()) {
            throw new HttpException((Auth::user()['role'] ?? '') === 'dealer' ? 'Доступ дилера отключён — обратитесь к менеджеру завода' : 'Раздел только для дилеров', 403);
        }
        return (int)Auth::id();
    }

    /** Уроки, открытые дилерам (только включённые): цех, монтаж, общее, внутри — по порядку. */
    private static function dealerLessons(): array
    {
        return Database::pdo()->query('SELECT * FROM ' . Database::table('lessons')
            . " WHERE active = 1 AND for_dealers = 1 ORDER BY FIELD(area, 'shop', 'install', 'common'), sort, id")->fetchAll();
    }

    /** Тесты уроков (включённые, с вопросами): id урока → тест. */
    private static function lessonTests(array $lessonIds): array
    {
        $by = [];
        if (!$lessonIds) return $by;
        foreach (self::tests($lessonIds) as $t) {
            if ($t['lesson_id'] !== null && $t['kind'] === 'lesson' && (int)$t['questions'] > 0) $by[(int)$t['lesson_id']] ??= $t;
        }
        return $by;
    }

    /** Итоговые тесты, открытые дилерам (включённые, с вопросами). */
    private static function dealerFinals(): array
    {
        return array_values(array_filter(self::tests(null), fn($t) => $t['kind'] === 'final' && (int)($t['for_dealers'] ?? 0) === 1 && (int)$t['questions'] > 0));
    }

    /** Тест для списка и урока: число вопросов, порог и лучший результат дилера. */
    private static function testBrief(array $t, array $res): array
    {
        $r = $res[(int)$t['id']] ?? null;
        return ['id' => (int)$t['id'], 'title' => $t['title'], 'questions' => (int)$t['questions'], 'pass_pct' => (int)$t['pass_pct'],
            'best' => $r['best'] ?? null, 'passed' => $r['passed'] ?? false, 'attempts' => $r['attempts'] ?? 0, 'last_at' => $r['last_at'] ?? null];
    }

    /** GET /dealer/training — уроки по участкам и темам (изучен, тест, лучший балл), итоговые тесты, прогресс. */
    public static function dealerIndex(): array
    {
        $uid = self::dealerUid();
        $lessons = self::dealerLessons();
        $byLesson = self::lessonTests(array_map(fn($l) => (int)$l['id'], $lessons));
        $res = self::results($uid);
        $done = self::doneLessons($uid);
        $areas = [];
        $sum = ['lessons_done' => 0, 'lessons_total' => count($lessons), 'tests_passed' => 0, 'tests_total' => 0];
        $n = 0;
        foreach ($lessons as $l) {
            $lid = (int)$l['id'];
            $test = isset($byLesson[$lid]) ? self::testBrief($byLesson[$lid], $res) : null;
            if ($test) {
                $sum['tests_total']++;
                if ($test['passed']) $sum['tests_passed']++;
            }
            $isDone = isset($done[$lid]);
            if ($isDone) $sum['lessons_done']++;
            $a = (string)$l['area'];
            $areas[$a] ??= ['area' => $a, 'name' => self::DEALER_AREAS[$a] ?? $a, 'blocks' => []];
            $b = (string)($l['block'] ?? '');
            $areas[$a]['blocks'][$b] ??= ['name' => $b, 'lessons' => []];
            $areas[$a]['blocks'][$b]['lessons'][] = ['id' => $lid, 'n' => ++$n, 'title' => $l['title'], 'minutes' => $l['minutes'] !== null ? (int)$l['minutes'] : null,
                'done' => $isDone, 'test' => $test];
        }
        foreach ($areas as &$x) $x['blocks'] = array_values($x['blocks']);
        unset($x);
        $finals = array_map(fn($t) => self::testBrief($t, $res) + ['area' => $t['area'], 'area_name' => self::DEALER_AREAS[$t['area']] ?? ''], self::dealerFinals());
        foreach ($finals as $f) {
            $sum['tests_total']++;
            if ($f['passed']) $sum['tests_passed']++;
        }
        return ['areas' => array_values($areas), 'finals' => $finals, 'progress' => $sum];
    }

    /** Урок, открытый дилерам; иначе 404 (закрытый урок для дилера как будто не существует). */
    private static function dealerLessonRow(int $id): array
    {
        $l = self::lesson($id);
        if (!$l['active'] || !$l['for_dealers']) throw new HttpException('Урок не найден', 404);
        return $l;
    }

    /** GET /dealer/training/lessons/{id} — карточки урока, тест урока, соседние уроки; файлы — по адресу раздела дилера. */
    public static function dealerLesson(Request $r, array $p): array
    {
        $uid = self::dealerUid();
        $l = self::dealerLessonRow((int)$p['id']);
        $flat = self::dealerLessons();
        $ids = array_map(fn($x) => (int)$x['id'], $flat);
        $i = array_search($l['id'], $ids, true);
        $t = self::lessonTests([$l['id']])[$l['id']] ?? null;
        $nb = fn(int $k) => isset($flat[$k]) ? ['id' => (int)$flat[$k]['id'], 'title' => $flat[$k]['title']] : null;
        return ['data' => ['id' => $l['id'], 'area' => $l['area'], 'area_name' => self::DEALER_AREAS[$l['area']] ?? '', 'block' => $l['block'], 'title' => $l['title'],
            'intro' => $l['intro'], 'minutes' => $l['minutes'] !== null ? (int)$l['minutes'] : null, 'cards' => $l['cards'],
            'done' => isset(self::doneLessons($uid)[$l['id']]), 'test' => $t ? self::testBrief($t, self::results($uid)) : null,
            'next' => $i !== false ? $nb($i + 1) : null, 'prev' => $i !== false && $i > 0 ? $nb($i - 1) : null],
            'files' => self::dealerFileMetas($l['cards'])];
    }

    /** Файлы карточек для дилера: адрес /api/dealer/training/files/{id} (общий /api/files дилеру закрыт). */
    private static function dealerFileMetas(array $cards): array
    {
        $out = [];
        foreach (self::fileMetas($cards) as $k => $f) $out[$k] = ['url' => '/api/dealer/training/files/' . $f['id']] + $f;
        return $out;
    }

    /** POST /dealer/training/lessons/{id}/done — урок изучен. */
    public static function dealerLessonDone(Request $r, array $p): array
    {
        $uid = self::dealerUid();
        $l = self::dealerLessonRow((int)$p['id']);
        Database::pdo()->prepare('INSERT IGNORE INTO ' . Database::table('lesson_done') . ' (user_id, lesson_id, done_at) VALUES (?, ?, ?)')
            ->execute([$uid, $l['id'], date('Y-m-d H:i:s')]);
        return ['ok' => true];
    }

    /** Тест, открытый дилерам (без верных ответов): итоговый — со своей отметкой, тест урока — если открыт урок. */
    private static function dealerTestRow(int $id): array
    {
        $t = self::test($id, false);
        $ok = $t['active'] === 1;
        if ($ok && $t['kind'] === 'final') $ok = $t['for_dealers'] === 1;
        elseif ($ok) {
            try { $ok = $t['lesson_id'] !== null && (bool)self::dealerLessonRow($t['lesson_id']); } catch (HttpException $e) { $ok = false; }
        }
        if (!$ok) throw new HttpException('Тест не найден', 404);
        return $t;
    }

    /** GET /dealer/training/tests/{id} — вопросы и варианты (без ответов), лучший результат. */
    public static function dealerTest(Request $r, array $p): array
    {
        $uid = self::dealerUid();
        $t = self::dealerTestRow((int)$p['id']);
        $res = self::results($uid)[$t['id']] ?? null;
        $lesson = $t['lesson_id'] ? self::lesson($t['lesson_id']) : null;
        return ['data' => ['id' => $t['id'], 'kind' => $t['kind'], 'title' => $t['title'], 'pass_pct' => $t['pass_pct'], 'questions' => $t['questions'],
            'lesson' => $lesson ? ['id' => $lesson['id'], 'title' => $lesson['title']] : null, 'best' => $res['best'] ?? null, 'attempts' => $res['attempts'] ?? 0]];
    }

    /**
     * POST /dealer/training/tests/{id} — сдать тест: {answers: {id вопроса: [варианты]}}. Как у сотрудника:
     * после урока — с верными ответами и пояснением, итоговый — только где ошибся.
     */
    public static function dealerSubmit(Request $r, array $p): array
    {
        $uid = self::dealerUid();
        $t = self::dealerTestRow((int)$p['id']);
        $g = self::grade($t, (array)($r->json()['answers'] ?? []));
        if (!$g['total']) throw new HttpException('В тесте пока нет вопросов', 422);
        Database::pdo()->prepare('INSERT INTO ' . Database::table('test_attempts') . ' (user_id, test_id, score, total, pct, passed, answers, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([$uid, $t['id'], $g['score'], $g['total'], $g['pct'], (int)$g['passed'], json_encode($g['answers']), date('Y-m-d H:i:s')]);
        $d = Auth::dealer();
        Audit::log('tests', $t['id'], 'attempt', 'Дилер «' . ($d['name'] ?? '') . '», ' . (Auth::user()['name'] ?? '') . ': «' . $t['title'] . '» — ' . $g['score'] . ' из ' . $g['total']
            . ' (' . $g['pct'] . '%)' . ($g['passed'] ? ', сдал' : ', не сдал'));
        $final = $t['kind'] === 'final';
        if ($final) $g['rows'] = array_map(fn($row) => ['id' => $row['id'], 'ok' => $row['ok']], $g['rows']);
        $res = self::results($uid)[$t['id']] ?? null;
        return ['data' => ['score' => $g['score'], 'total' => $g['total'], 'pct' => $g['pct'], 'passed' => $g['passed'], 'pass_pct' => $t['pass_pct'], 'final' => $final,
            'rows' => $g['rows'], 'best' => $res['best'] ?? $g['pct'], 'attempts' => $res['attempts'] ?? 1]];
    }

    /** GET /dealer/training/files/{id} — файл карточки урока, только если урок открыт дилерам. */
    public static function dealerFile(Request $r, array $p): never
    {
        self::dealerUid();
        $id = (int)$p['id'];
        $open = false;
        foreach (self::dealerLessons() as $l) {
            foreach (json_decode((string)$l['cards'], true) ?: [] as $c) {
                if (is_array($c) && (int)($c['file'] ?? 0) === $id) { $open = true; break 2; }
            }
        }
        $f = $open && $id > 0 ? FileController::find($id) : null;
        if (!$f || $f['purpose'] !== 'lesson') throw new HttpException('Файл не найден', 404);
        FileController::send($f, isset($r->query['download']));
    }

    /**
     * Для редактора обучения: входы дилеров и их результаты по открытому дилерам —
     * изучено уроков, сдано тестов, лучший балл по каждому тесту, когда занимался последний раз.
     */
    public static function dealerResults(): array
    {
        $pdo = Database::pdo();
        $users = $pdo->query('SELECT u.id, u.name, u.login, u.active, c.name AS firm FROM ' . Database::table('users') . ' u LEFT JOIN ' . Database::table('dealers')
            . ' d ON d.id = u.dealer_id LEFT JOIN ' . Database::table('clients') . " c ON c.id = d.client_id WHERE u.role = 'dealer' ORDER BY c.name, u.name")->fetchAll();
        $lessons = self::dealerLessons();
        $lids = array_map(fn($l) => (int)$l['id'], $lessons);
        $tests = [];
        $byLesson = self::lessonTests($lids);
        foreach ($lessons as $l) {
            $t = $byLesson[(int)$l['id']] ?? null;
            if ($t) $tests[] = ['id' => (int)$t['id'], 'title' => $l['title'], 'kind' => 'lesson', 'pass_pct' => (int)$t['pass_pct']];
        }
        foreach (self::dealerFinals() as $t) $tests[] = ['id' => (int)$t['id'], 'title' => $t['title'], 'kind' => 'final', 'pass_pct' => (int)$t['pass_pct']];
        $out = ['users' => [], 'lessons_total' => count($lids), 'tests' => $tests];
        if (!$users) return $out;
        $uids = array_map(fn($u) => (int)$u['id'], $users);
        $in = implode(',', $uids);
        $tids = array_column($tests, 'id');
        $att = [];
        foreach ($pdo->query('SELECT user_id, test_id, MAX(pct) AS best, MAX(passed) AS passed, COUNT(*) AS attempts, MAX(created_at) AS last_at FROM '
            . Database::table('test_attempts') . " WHERE user_id IN ($in) GROUP BY user_id, test_id")->fetchAll() as $a) {
            $att[(int)$a['user_id']][(int)$a['test_id']] = $a;
        }
        $done = [];
        foreach ($pdo->query('SELECT user_id, lesson_id, done_at FROM ' . Database::table('lesson_done') . " WHERE user_id IN ($in)")->fetchAll() as $x) {
            $done[(int)$x['user_id']][(int)$x['lesson_id']] = $x['done_at'];
        }
        foreach ($users as $u) {
            $uid = (int)$u['id'];
            $myDone = array_intersect_key($done[$uid] ?? [], array_flip($lids));
            $last = $myDone ? max($myDone) : null;
            $res = [];
            $passed = 0;
            foreach ($tids as $tid) {
                $a = $att[$uid][$tid] ?? null;
                if (!$a) continue;
                $res[(string)$tid] = ['best' => (int)$a['best'], 'passed' => (bool)$a['passed'], 'attempts' => (int)$a['attempts']];
                if ($a['passed']) $passed++;
                if ($last === null || $a['last_at'] > $last) $last = $a['last_at'];
            }
            $out['users'][] = ['id' => $uid, 'name' => $u['name'], 'login' => $u['login'], 'firm' => $u['firm'], 'active' => (int)$u['active'],
                'lessons_done' => count($myDone), 'tests_passed' => $passed, 'results' => $res, 'last_at' => $last];
        }
        return $out;
    }

    // ---------- Стартовое содержание ----------

    /**
     * Первое открытие обучения: загрузить стартовые уроки (один раз — удалённые сами не вернутся).
     * Вышла новая версия seed.json (version больше записанной в training_seeded) — обновить один раз:
     * новые уроки и тесты добавить, нетронутые уроки прошлой версии заменить, в нетронутые тесты дописать новые вопросы.
     * То, что администратор правил или удалил, не трогаем: «нетронутость» — по отпечаткам прошлой версии (prev в seed.json).
     */
    public static function ensureSeed(): void
    {
        $data = self::seedData();
        $ver = max(1, (int)($data['version'] ?? 1));
        $cur = (int)self::setting('training_seeded', '0');
        if ($cur >= $ver) return;
        $pdo = Database::pdo();
        $S = Database::table('settings');
        // Отметка до загрузки: параллельный запрос не начнёт загружать второй раз
        $u = $pdo->prepare("UPDATE $S SET value = ? WHERE skey = 'training_seeded' AND value = ?");
        $u->execute([(string)$ver, (string)$cur]);
        if ($u->rowCount() !== 1) return;
        try {
            if ($cur === 0) self::seed();
            else self::upgrade($data, $cur, $ver);
        } catch (\Throwable $e) {
            $pdo->prepare("UPDATE $S SET value = ? WHERE skey = 'training_seeded'")->execute([(string)$cur]);
            throw $e;
        }
    }

    /** Обновление стартового содержания до новой версии — одной транзакцией. */
    private static function upgrade(array $data, int $from, int $to): void
    {
        $pdo = Database::pdo();
        $L = Database::table('lessons');
        $T = Database::table('tests');
        $Q = Database::table('test_questions');
        $prev = $data['prev'] ?? [];
        $known = ($prev['lessons'] ?? []) + ($prev['tests'] ?? []);
        $pdo->beginTransaction();
        try {
            // 1. Новые уроки и тесты (их кодов не было в прошлой версии); удалённые администратором старые не возвращаем
            $added = self::seedRows(fn(string $code) => !isset($known[$code]));
            // 2. Уроки прошлой версии, которые никто не правил, — заменить новой версией (порядок и «включён» — как были)
            $lessons = 0;
            foreach ($data['lessons'] ?? [] as $l) {
                $was = $prev['lessons'][$l['code']] ?? null;
                if (!$was) continue;
                $q = $pdo->prepare("SELECT id, title, intro, cards FROM $L WHERE code = ?");
                $q->execute([$l['code']]);
                $row = $q->fetch();
                if (!$row || !in_array(self::printLesson((string)$row['title'], $row['intro'], (string)$row['cards']), (array)$was, true)) continue;
                $cards = json_encode(self::cleanCards($l['cards'] ?? []), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                if (self::printLesson($l['title'], $l['intro'] ?? null, $cards) === self::printLesson((string)$row['title'], $row['intro'], (string)$row['cards'])) continue;
                $pdo->prepare("UPDATE $L SET block = ?, title = ?, emoji = ?, intro = ?, cards = ?, minutes = ? WHERE id = ?")
                    ->execute([$l['block'] ?? '', $l['title'], $l['emoji'] ?? null, $l['intro'] ?? null, $cards, $l['minutes'] ?? null, (int)$row['id']]);
                $lessons++;
            }
            // 3. Тесты прошлой версии без правок: дописать новые вопросы (старые остаются — на них ссылаются попытки)
            $tests = [];
            foreach ($data['lessons'] ?? [] as $l) if (!empty($l['test'])) $tests[$l['code'] . '-t'] = $l['test']['questions'] ?? [];
            foreach ($data['finals'] ?? [] as $f) $tests[(string)$f['code']] = $f['questions'] ?? [];
            $questions = 0;
            foreach ($tests as $code => $list) {
                $was = $prev['tests'][$code] ?? null;
                if (!$was) continue;
                $q = $pdo->prepare("SELECT id FROM $T WHERE code = ?");
                $q->execute([$code]);
                $tid = (int)$q->fetchColumn();
                if (!$tid || !in_array(self::printTest($tid), (array)$was, true)) continue;
                $have = $pdo->prepare("SELECT q, sort FROM $Q WHERE test_id = ?");
                $have->execute([$tid]);
                $texts = [];
                $sort = 0;
                foreach ($have->fetchAll() as $h) { $texts[$h['q']] = true; $sort = max($sort, (int)$h['sort']); }
                $ins = $pdo->prepare("INSERT INTO $Q (test_id, q, options, correct, why, active, sort) VALUES (?, ?, ?, ?, ?, 1, ?)");
                foreach (self::cleanQuestions($list) as $c) {
                    if (isset($texts[$c['q']])) continue;
                    $ins->execute([$tid, $c['q'], $c['options'], $c['correct'], $c['why'], $sort += 10]);
                    $questions++;
                }
            }
            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        Audit::log('lessons', null, 'seed', "Стартовые уроки обновлены (версия $from → $to): новых уроков и тестов $added, обновлено уроков $lessons, новых вопросов в тестах $questions");
    }

    /** Отпечаток урока (название, вступление, карточки) — понять, правил ли его кто-то после загрузки. */
    public static function printLesson(string $title, ?string $intro, string $cards): string
    {
        return md5($title . "\x1f" . ($intro ?? '') . "\x1f" . $cards);
    }

    /** Отпечаток вопросов теста из базы. */
    private static function printTest(int $testId): string
    {
        $q = Database::pdo()->prepare('SELECT q, options, correct, why, active FROM ' . Database::table('test_questions') . ' WHERE test_id = ? ORDER BY sort, id');
        $q->execute([$testId]);
        return self::printQuestions($q->fetchAll());
    }

    /** Отпечаток списка вопросов в том виде, как они лежат в базе (q, options, correct, why, active). */
    public static function printQuestions(array $rows): string
    {
        return md5(json_encode(array_map(fn($r) => [(string)$r['q'], (string)$r['options'], (string)$r['correct'], (string)($r['why'] ?? ''), (int)$r['active']], array_values($rows)), JSON_UNESCAPED_UNICODE));
    }

    /**
     * Отпечатки стартового содержания — как его запишет загрузка (для prev следующей версии seed.json).
     * Перед выпуском новой версии seed.json отпечатки прошлой версии кладут в её поле prev (считает эта функция).
     */
    public static function seedPrints(array $data): array
    {
        $out = ['lessons' => [], 'tests' => []];
        foreach ($data['lessons'] ?? [] as $l) {
            $cards = json_encode(self::cleanCards($l['cards'] ?? []), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            $out['lessons'][$l['code']] = self::printLesson($l['title'], $l['intro'] ?? null, $cards);
            if (!empty($l['test'])) $out['tests'][$l['code'] . '-t'] = self::printQuestions(self::cleanQuestions($l['test']['questions'] ?? []));
        }
        foreach ($data['finals'] ?? [] as $f) $out['tests'][(string)$f['code']] = self::printQuestions(self::cleanQuestions($f['questions'] ?? []));
        return $out;
    }

    /** Кнопка «Добавить стартовые уроки»: чего нет (по коду) — добавить. */
    public static function seedMissing(): array
    {
        $n = self::seed();
        Audit::log('lessons', null, 'seed', $n ? "Добавлены стартовые уроки и тесты: $n" : 'Стартовые уроки — все на месте');
        return ['added' => $n] + self::index();
    }

    /** Загрузка одной транзакцией: ошибка — не остаётся урока без теста или теста без вопросов. */
    private static function seed(): int
    {
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $n = self::seedRows();
            $pdo->commit();
            return $n;
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
    }

    /** Содержимое database/training/seed.json. */
    private static function seedData(): array
    {
        $file = BASE_PATH . '/database/training/seed.json';
        $data = is_file($file) ? json_decode((string)file_get_contents($file), true) : null;
        if (!is_array($data)) throw new HttpException('Нет файла стартовых уроков database/training/seed.json', 500);
        return $data;
    }

    /** Добавить уроки и тесты, которых нет (по коду); $only — какие коды вообще можно добавлять (при обновлении — только новые). */
    private static function seedRows(?callable $only = null): int
    {
        $data = self::seedData();
        $pdo = Database::pdo();
        $L = Database::table('lessons');
        $T = Database::table('tests');
        $has = fn(string $table, string $code) => (function () use ($pdo, $table, $code) {
            $q = $pdo->prepare("SELECT id FROM $table WHERE code = ?");
            $q->execute([$code]);
            return (int)$q->fetchColumn();
        })();
        $added = 0;
        foreach ($data['lessons'] ?? [] as $i => $l) {
            $code = (string)$l['code'];
            $lid = $has($L, $code);
            if (!$lid && $only && !$only($code)) continue;
            if (!$lid) {
                $pdo->prepare("INSERT INTO $L (code, area, block, title, emoji, intro, cards, minutes, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
                    ->execute([$code, $l['area'], $l['block'] ?? '', $l['title'], $l['emoji'] ?? null, $l['intro'] ?? null,
                        json_encode(self::cleanCards($l['cards'] ?? []), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $l['minutes'] ?? null, (int)($l['sort'] ?? ($i + 1) * 10)]);
                $lid = (int)$pdo->lastInsertId();
                $added++;
            }
            if (!empty($l['test']) && !$has($T, $code . '-t') && (!$only || $only($code . '-t'))) {
                $pdo->prepare("INSERT INTO $T (code, lesson_id, area, kind, title, pass_pct, sort) VALUES (?, ?, ?, 'lesson', ?, ?, ?)")
                    ->execute([$code . '-t', $lid, $l['area'], $l['test']['title'] ?? 'Проверь себя', (int)($l['test']['pass_pct'] ?? 70), (int)($l['sort'] ?? 0)]);
                self::saveQuestions((int)$pdo->lastInsertId(), $l['test']['questions'] ?? []);
                $added++;
            }
        }
        foreach ($data['finals'] ?? [] as $f) {
            if ($has($T, (string)$f['code']) || ($only && !$only((string)$f['code']))) continue;
            $pdo->prepare("INSERT INTO $T (code, lesson_id, area, kind, title, pass_pct, sort) VALUES (?, NULL, ?, 'final', ?, ?, ?)")
                ->execute([$f['code'], $f['area'], $f['title'], (int)($f['pass_pct'] ?? 70), (int)($f['sort'] ?? 1000)]);
            self::saveQuestions((int)$pdo->lastInsertId(), $f['questions'] ?? []);
            $added++;
        }
        return $added;
    }
}
