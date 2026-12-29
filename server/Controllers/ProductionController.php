<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Calc\Catalog;
use App\Calc\Engine;
use App\Calc\ManualPlan;
require_once __DIR__.'/../Calc/ManualPlan.php';
use App\Database;
use App\HttpException;
use App\Request;

/**
 * Задания в цех: партия заказов → изделия с маркировкой → этапы производства.
 * Доска выполнения (изделие × этап) и документы для участков: раскрой, сварка и сборка,
 * фурнитура, остекление, комплектация, этикетки.
 */
final class ProductionController
{
    public const STATUSES = ['new' => 'Новое', 'in_work' => 'В работе', 'done' => 'Выполнено'];
    /** Шаги подготовки задания, которые отмечают вручную (pw_jobs.steps): состав, раскрой профиля, раскрой стекла, раскрой спейсера (рамки стеклопакетов), документы в цех */
    public const STEPS = ['compose', 'cut', 'glass', 'igu', 'docs'];

    private static function t(string $name): string
    {
        return Database::table($name);
    }

    public static function stages(): array
    {
        return Database::pdo()->query('SELECT code, name, hint FROM ' . self::t('stages') . ' WHERE active = 1 ORDER BY sort, id')->fetchAll();
    }

    // ---------- Список и создание ----------

    public static function index(): array
    {
        $pdo = Database::pdo();
        $jobs = $pdo->query('SELECT * FROM ' . self::t('jobs') . ' ORDER BY created_at DESC, id DESC LIMIT 300')->fetchAll();
        $stageCount = count(self::stages());
        $ids = array_map('intval', array_column($jobs, 'id'));
        $orderLists = self::orderLists($ids);
        // Изделия (штук) по заказам и отметки выполнения — двумя запросами на весь список, а не по запросу на каждое задание
        $perOrder = []; // id задания → [id заказа → штук изделий]
        $numbers = [];  // id задания → номера заказов, в которых есть изделия (по порядку заказов)
        $done = [];     // id задания → отметок выполнения
        $m2 = [];       // id задания → м² изделий (ширина × высота × штук — как у заказа в «Заказах»)
        if ($ids) {
            $in = implode(',', $ids);
            $rows = $pdo->query('SELECT jo.job_id, o.id, o.number, SUM(GREATEST(1, c.quantity)) units,
                    SUM(GREATEST(1, c.quantity) * COALESCE(JSON_EXTRACT(c.construction, \'$.width\'), 0) * COALESCE(JSON_EXTRACT(c.construction, \'$.height\'), 0)) / 1000000 m2 FROM '
                . self::t('job_orders') . ' jo JOIN ' . self::t('calculations') . ' c ON c.order_id = jo.order_id JOIN ' . self::t('orders') . " o ON o.id = jo.order_id
                WHERE jo.job_id IN ($in) GROUP BY jo.job_id, o.id, o.number ORDER BY jo.job_id, o.id")->fetchAll();
            foreach ($rows as $r) {
                $perOrder[(int)$r['job_id']][(int)$r['id']] = (int)$r['units'];
                $numbers[(int)$r['job_id']][] = $r['number'];
                $m2[(int)$r['job_id']] = ($m2[(int)$r['job_id']] ?? 0) + (float)$r['m2'];
            }
            $done = $pdo->query('SELECT job_id, COUNT(*) FROM ' . self::t('job_progress') . " WHERE job_id IN ($in) GROUP BY job_id")->fetchAll(\PDO::FETCH_KEY_PAIR);
        }
        foreach ($jobs as &$j) {
            $id = (int)$j['id'];
            $units = array_sum($perOrder[$id] ?? []);
            $j['steps'] = self::stepsOf($j['steps'] ?? null);
            $j['orders'] = array_values(array_unique($numbers[$id] ?? []));
            $j['units'] = $units;
            $j['m2'] = round($m2[$id] ?? 0, 2);
            $j['progress'] = $units && $stageCount ? round(min(100, (int)($done[$id] ?? 0) / ($units * $stageCount) * 100)) : 0;
            $j['status_label'] = self::STATUSES[$j['status']] ?? $j['status'];
            // Заказы задания с клиентами (и заказы без изделий) — чтобы в списке было видно, чьи заказы в работе
            $j['order_list'] = array_map(fn($o) => $o + ['units' => $perOrder[$id][$o['id']] ?? 0], $orderLists[$id] ?? []);
            $j['clients'] = array_values(array_unique(array_filter(array_column($j['order_list'], 'client'), fn($c) => trim((string)$c) !== '')));
        }
        unset($j);
        return ['data' => $jobs, 'statuses' => self::STATUSES];
    }

    /** Заказы заданий одним запросом: id задания → [{id, number, client, status}] по порядку заказов. */
    private static function orderLists(array $jobIds): array
    {
        $ids = array_values(array_unique(array_filter(array_map('intval', $jobIds))));
        if (!$ids) return [];
        $rows = Database::pdo()->query('SELECT jo.job_id, o.id, o.number, o.status, c.name client FROM ' . self::t('job_orders') . ' jo JOIN '
            . self::t('orders') . ' o ON o.id = jo.order_id LEFT JOIN ' . self::t('clients') . ' c ON c.id = o.client_id
            WHERE jo.job_id IN (' . implode(',', $ids) . ') ORDER BY jo.job_id, o.id')->fetchAll();
        $out = [];
        foreach ($rows as $r) {
            $out[(int)$r['job_id']][] = ['id' => (int)$r['id'], 'number' => $r['number'], 'client' => $r['client'] !== null ? trim((string)$r['client']) : null, 'status' => $r['status']];
        }
        return $out;
    }

    /** Отметки шагов подготовки (pw_jobs.steps) → {шаг: 'ГГГГ-ММ-ДД ЧЧ:ММ:СС'}; нет отметок — пустой объект {} (не массив []). */
    private static function stepsOf(?string $raw): object
    {
        $a = $raw !== null && $raw !== '' ? json_decode($raw, true) : null;
        $a = is_array($a) ? array_filter($a, 'is_string') : [];
        // По порядку шагов (MySQL хранит ключи JSON в своём порядке); чужие ключи — прочь
        return (object)array_intersect_key(array_merge(array_flip(self::STEPS), $a), $a, array_flip(self::STEPS));
    }

    /** Дата «ГГГГ-ММ-ДД» из запроса: пусто → null, настоящая дата → она, иначе 422 (а не ошибка базы 500 на «2026-02-30»). */
    private static function dateIn(mixed $v, string $field): ?string
    {
        $s = is_scalar($v) ? trim((string)$v) : ($v === null ? '' : '-');
        if ($s === '') return null;
        if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $s, $m) || !checkdate((int)$m[2], (int)$m[3], (int)$m[1])) {
            throw new HttpException('Ошибка валидации', 422, [$field => 'Дата ГГГГ-ММ-ДД']);
        }
        return $s;
    }

    public static function store(Request $r): array
    {
        $in = $r->json();
        $ids = array_values(array_unique(array_filter(array_map('intval', (array)($in['order_ids'] ?? [])))));
        if (!$ids) throw new HttpException('Ошибка валидации', 422, ['order_ids' => 'Выберите хотя бы один заказ']);
        $pdo = Database::pdo();
        $in_ = implode(',', $ids);
        $found = $pdo->query('SELECT id FROM ' . self::t('orders') . " WHERE id IN ($in_)")->fetchAll(\PDO::FETCH_COLUMN);
        if (count($found) !== count($ids)) throw new HttpException('Некоторые заказы не найдены', 422);
        // Заказ уже в задании в цех — второй раз не берём: изделия получили бы вторую маркировку и попали бы в цех дважды
        $taken = $pdo->query('SELECT o.number, j.number job FROM ' . self::t('job_orders') . ' jo JOIN ' . self::t('jobs') . ' j ON j.id = jo.job_id JOIN '
            . self::t('orders') . " o ON o.id = jo.order_id WHERE jo.order_id IN ($in_) ORDER BY o.id, j.id")->fetchAll();
        if ($taken) {
            throw new HttpException('Ошибка валидации', 422, ['order_ids' => 'Уже в цеху: ' . implode(', ', array_map(fn($t) => "заказ №{$t['number']} — задание {$t['job']}", $taken))]);
        }
        $items = (int)$pdo->query('SELECT COUNT(*) FROM ' . self::t('calculations') . " WHERE order_id IN ($in_)")->fetchColumn();
        if (!$items) throw new HttpException('В выбранных заказах нет изделий', 422);

        $review=[];
        foreach ($ids as $oid) foreach (\App\Orders::checkAluRelease($oid) as $line) $review[]=$line;
        $reviewKey=hash('sha256',json_encode([$ids,$review],JSON_THROW_ON_ERROR));
        if ($review && ($in['review_key']??null)!==$reviewKey) {
            throw new HttpException('Перед запуском требуется проверка технологом',422,
                ['review_key'=>$reviewKey,'review'=>$review]);
        }

        $year = date('Y');
        $s = $pdo->prepare('SELECT MAX(CAST(SUBSTRING(number, 8) AS UNSIGNED)) FROM ' . self::t('jobs') . ' WHERE number LIKE ?');
        $s->execute(["Ц-$year-%"]);
        $number = sprintf('Ц-%s-%04d', $year, (int)$s->fetchColumn() + 1);
        $due = self::dateIn($in['due_date'] ?? null, 'due_date');

        $pdo->beginTransaction();
        $pdo->prepare('INSERT INTO ' . self::t('jobs') . ' (number, title, due_date, notes, cut_opt) VALUES (?, ?, ?, ?, ?)')
            ->execute([$number, mb_substr(trim((string)($in['title'] ?? '')), 0, 160) ?: null, $due ?: null, trim((string)($in['notes'] ?? '')) ?: null,
                json_encode(['patterns' => true, 'batch_cut' => true, 'lam_split' => true])]);
        $jobId = (int)$pdo->lastInsertId();
        $ins = $pdo->prepare('INSERT INTO ' . self::t('job_orders') . ' (job_id, order_id) VALUES (?, ?)');
        foreach ($ids as $id) $ins->execute([$jobId, $id]);
        $pdo->commit();
        \App\Audit::log('jobs', $jobId, 'create', "Задание в цех $number".($review?" · проверка технологом подтверждена (".count($review).")":""), null);
        if (!empty($in['set_status'])) {
            foreach ($ids as $oid) {
                $st = $pdo->query('SELECT status FROM ' . self::t('orders') . ' WHERE id = ' . (int)$oid)->fetchColumn();
                if (!in_array($st, ['done', 'lost', 'production'], true)) \App\Orders::setStatus((int)$oid, 'production', "задание в цех $number");
            }
        }
        http_response_code(201);
        return ['data' => ['id' => $jobId, 'number' => $number]];
    }

    public static function show(Request $r, array $p): array
    {
        $job = self::find((int)$p['id']);
        $job['steps'] = self::stepsOf($job['steps'] ?? null);
        $own = json_decode((string)($job['cut_opt'] ?? ''), true);
        // Cart capacity lives in the existing JSON column, separately from cutting parameters.
        $job['cart_cells'] = is_array($own['cart_cells'] ?? null) ? $own['cart_cells'] : null;
        $job['manual_rev']=isset($own['manual'])?hash('sha256',json_encode($own['manual'])):null;
        if (is_array($own)) unset($own['manual'],$own['cut_posted'],$own['cart_cells'], $own['patterns'], $own['batch_cut'], $own['lam_split']);
        $job['cut_opt'] = is_array($own) && $own ? $own : null;
        $units = self::units($job['id']);
        $progress = [];
        $rows = Database::pdo()->prepare('SELECT mark, stage, done_at FROM ' . self::t('job_progress') . ' WHERE job_id = ?');
        $rows->execute([$job['id']]);
        foreach ($rows->fetchAll() as $row) $progress[$row['mark']][$row['stage']] = $row['done_at'];
        $orders = Database::pdo()->query('SELECT o.id, o.number, o.status, c.name client_name, o.glaze_sash, o.glaze_fixed FROM ' . self::t('job_orders') . ' jo JOIN '
            . self::t('orders') . ' o ON o.id = jo.order_id LEFT JOIN ' . self::t('clients') . ' c ON c.id = o.client_id WHERE jo.job_id = ' . $job['id'] . ' ORDER BY o.id')->fetchAll();
        // Упаковка перед отгрузкой (заказ целиком): растахозить / запакетить — 1, 0 или null (не указано) и словами
        $orders = array_map(fn($o) => array_merge($o, ['glaze_sash' => $o['glaze_sash'] !== null ? (int)$o['glaze_sash'] : null,
            'glaze_fixed' => $o['glaze_fixed'] !== null ? (int)$o['glaze_fixed'] : null, 'packing' => CrmController::packing($o)]), $orders);
        return ['data' => $job + ['units' => $units, 'progress' => $progress, 'orders' => $orders, 'stages' => self::stages()],
            'statuses' => self::STATUSES, 'order_statuses' => CrmController::STATUSES];
    }

    public static function update(Request $r, array $p): array
    {
        $job = self::find((int)$p['id']);
        $in = $r->json();
        $d = [];
        if (isset($in['status']) && isset(self::STATUSES[$in['status']])) $d['status'] = $in['status'];
        if (array_key_exists('due_date', $in)) $d['due_date'] = self::dateIn($in['due_date'], 'due_date');
        foreach (['title' => 160, 'notes' => 4000] as $k => $max) {
            if (array_key_exists($k, $in)) $d[$k] = mb_substr(trim((string)$in[$k]), 0, $max) ?: null;
        }
        // Отметки шагов подготовки {шаг: true — сделан сейчас, null (или false) — снять}: добавляются к уже стоящим; чужие ключи пропускаются
        if (isset($in['steps']) && is_array($in['steps'])) {
            $steps = (array)self::stepsOf($job['steps'] ?? null);
            $now = null;
            foreach ($in['steps'] as $k => $v) {
                if (!in_array($k, self::STEPS, true)) continue;
                if ($v === true) $steps[$k] = $now ??= (string)Database::pdo()->query('SELECT NOW()')->fetchColumn();
                elseif ($v === null || $v === false) unset($steps[$k]);
            }
            $d['steps'] = $steps ? json_encode($steps, JSON_UNESCAPED_UNICODE) : null;
        }
        // Свои параметры раскроя задания: {kerf, kerf_reinf, trim, trim_end, remnant_min, whip, pairs}; null — как в настройках цеха
        $changeCut = array_key_exists('cut_opt', $in);
        $changeCart = array_key_exists('cart_cells', $in);
        $own = [];
        $cart = null;
        if ($changeCut) {
            $lim = ['kerf' => 20, 'kerf_reinf' => 20, 'trim' => 200, 'trim_end' => 200, 'remnant_min' => 6000, 'whip' => 12000, 'tail_from' => 6000, 'tail_to' => 6000, 'sizes_max' => 20];
            foreach (is_array($in['cut_opt']) ? $in['cut_opt'] : [] as $k => $v) {
                if ($k === 'pairs' && is_bool($v)) { $own['pairs'] = $v; continue; }
                if (!isset($lim[$k]) || $v === null || $v === '') continue;
                if (!is_numeric($v) || $v < 0 || $v > $lim[$k]) throw new HttpException("Раскрой: неверное значение «{$k}»", 422);
                $own[$k] = round((float)$v, 1);
            }
            \App\Calc\CutOptimizer::rule($own);
        }
        if ($changeCart) $cart = self::validateCartCells($in['cart_cells']);
        // A row lock prevents cart saves from overwriting saw settings, and vice versa.
        // Only a user saving settings changes the existing record. No table/migration required.
        $pdo = Database::pdo();
        $manual=array_key_exists('manual_plan',$in);
        if ($manual && count($in)!==1) throw new HttpException('Сохраните карту отдельно',422);
        $lock = $changeCut || $changeCart || $manual;
        if ($lock) $pdo->beginTransaction();
        try {
            if ($lock) {
                $q = $pdo->prepare('SELECT * FROM ' . self::t('jobs') . ' WHERE id = ? FOR UPDATE');
                $q->execute([$job['id']]);
                $row = $q->fetch();
                if (!$row) throw new HttpException('Задание не найдено', 404);
                $prev = json_decode((string)($row['cut_opt'] ?? ''), true);
                $prev = is_array($prev) ? $prev : [];
                $stored = self::mergeJobOptions($prev, $changeCut ? $own : null, $cart);
                if ($changeCut && (!empty($prev['manual'])||!empty($prev['cut_posted']))) throw new HttpException('Карта сохранена. Параметры резки заблокированы.',409);
                if ($manual) {
                    $id=(int)$job['id'];
                    $request=$in['manual_plan'];
                    // Устаревшую карту можно сбросить и у задания в работе: по ней всё равно уже не режут
                    $stale=isset($request['reset'])&&!isset($prev['cut_posted'])&&!empty(self::sheetsData($row)['cutting']['manual_stale']);
                    if (!$stale&&($row['status']!=='new'||isset($prev['cut_posted'])||isset(json_decode((string)$row['steps'],true)['cut'])))
                        throw new HttpException('Раскрой уже принят или задание в работе',409);
                    if (!$stale) foreach (['job_progress','shop_done','shop_sessions','stock_moves'] as $table) {
                        if ($pdo->query('SELECT 1 FROM '.self::t($table).' WHERE job_id='.$id.' LIMIT 1 FOR UPDATE')->fetchColumn())
                            throw new HttpException('По заданию уже есть операции',409);
                    }
                    if (isset($request['reset'])) {
                        if (!isset($prev['manual'])||$request['reset']!==hash('sha256',json_encode($prev['manual']))) throw new HttpException('Карта изменилась',409);
                        unset($stored['manual']);
                    } else {
                        $current=self::sheetsData($row);
                        $plan=$current['cutting'];
                        if ($current['errors']||!$plan||$plan['revision']!==($request['revision']??null)||empty($request['moves'])||!is_array($request['moves']))
                            throw new HttpException('Проверьте задание и актуальность карты',409);
                        $stored['manual']=['base'=>$plan['base'],'moves'=>array_merge($prev['manual']['moves']??[],$request['moves'])];
                        $row['cut_opt']=json_encode($stored,JSON_THROW_ON_ERROR);
                        self::sheetsData($row,true,true);
                    }
                }
                $d['cut_opt'] = $stored ? json_encode($stored) : null;
            }
            if ($d) {
                $set = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($d)));
                // Only planning settings/steps need not change the job's production timestamp.
                if (array_keys($d) === ['steps'] || ($changeCart && !$changeCut && array_keys($d) === ['cut_opt'])) $set .= ', `updated_at` = `updated_at`';
                $pdo->prepare('UPDATE ' . self::t('jobs') . " SET $set WHERE id = ?")->execute([...array_values($d), $job['id']]);
            }
            if ($lock) $pdo->commit();
        } catch (\Throwable $e) {
            if ($lock && $pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
        return self::show($r, $p);
    }

    private static function validateCartCells(mixed $raw): array
    {
        if (!is_array($raw) || count($raw) !== 3) throw new HttpException('Тележки: укажите число ячеек каждого материала', 422);
        $cart = [];
        foreach (['profile', 'reinf', 'bead'] as $k) {
            $v = $raw[$k] ?? null;
            if (!is_int($v) || $v < 1 || $v > 80) throw new HttpException('Тележки: от 1 до 80 ячеек целым числом', 422);
            $cart[$k] = $v;
        }
        return $cart;
    }

    private static function mergeJobOptions(array $prev, ?array $cut, ?array $cart): array
    {
        $stored = $cut ?? $prev;
        if (isset($prev['batch_cut'])) $stored['batch_cut'] = $prev['batch_cut'];
        if (isset($prev['patterns'])) $stored['patterns'] = $prev['patterns'];
        if (isset($prev['lam_split'])) $stored['lam_split'] = $prev['lam_split'];
        if ($cart !== null) $stored['cart_cells'] = $cart;
        elseif (isset($prev['cart_cells'])) $stored['cart_cells'] = $prev['cart_cells'];
        return $stored;
    }

    public static function destroy(Request $r, array $p): array
    {
        $job = self::find((int)$p['id']);
        $pdo = Database::pdo();
        $id = (int)$job['id'];
        $back = 0;
        $pdo->beginTransaction();
        try {
            $pdo->prepare('SELECT id FROM ' . self::t('jobs') . ' WHERE id = ? FOR UPDATE')->execute([$id]);
            // Материалы, списанные по заданию, возвращаются на склад: иначе новое задание на те же заказы спишет их второй раз
            $q = $pdo->prepare('SELECT m.item_key, SUM(m.qty) AS qty, s.category, s.sku, s.name, s.unit FROM ' . self::t('stock_moves') . ' m JOIN ' . self::t('stock')
                . ' s ON s.item_key = m.item_key WHERE m.job_id = ? GROUP BY m.item_key, s.category, s.sku, s.name, s.unit');
            $q->execute([$id]);
            foreach ($q->fetchAll() as $m) {
                if ((float)$m['qty'] > -0.0005) continue;
                StockController::move($m, -(float)$m['qty'], 'adjust', ['job_id' => $id, 'note' => "Возврат: задание {$job['number']} удалено"]);
                $back++;
            }
            foreach (['job_progress', 'job_orders'] as $t) $pdo->prepare('DELETE FROM ' . self::t($t) . ' WHERE job_id = ?')->execute([$id]);
            $pdo->prepare('DELETE FROM ' . self::t('jobs') . ' WHERE id = ?')->execute([$id]);
            \App\Audit::log('jobs', $id, 'delete', "Удалено задание {$job['number']}" . ($back ? ": списанные материалы возвращены на склад, позиций — $back" : ''));
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
        return ['deleted' => $id, 'returned' => $back];
    }

    /** Отметка выполнения: несколько изделий × один этап (или все этапы, если stage = '*'). */
    public static function progress(Request $r, array $p): array
    {
        $job = self::find((int)$p['id']);
        $in = $r->json();
        $marks = array_values(array_filter(array_map('strval', (array)($in['marks'] ?? []))));
        $stage = (string)($in['stage'] ?? '');
        $codes = array_column(self::stages(), 'code');
        $stages = $stage === '*' ? $codes : (in_array($stage, $codes, true) ? [$stage] : throw new HttpException('Неизвестный этап', 422));
        self::mark($job, $marks, $stages, !empty($in['done']));
        return self::show($r, $p);
    }

    /**
     * Отметить этапы у изделий задания (или снять отметку) и пересчитать статус задания.
     * Общая для доски выполнения и планшета цеха; неизвестные изделия и этапы пропускаются.
     */
    public static function mark(array $job, array $marks, array $stages, bool $on): void
    {
        $codes = array_column(self::stages(), 'code');
        $stages = array_values(array_intersect($stages, $codes));
        $valid = array_column(self::units($job['id']), 'mark');
        $pdo = Database::pdo();
        // Два планшета отмечают последние изделия одновременно: счёт — по очереди, иначе задание осталось бы «В работе»
        $own = !$pdo->inTransaction();
        if ($own) $pdo->beginTransaction();
        try {
            $q = $pdo->prepare('SELECT status FROM ' . self::t('jobs') . ' WHERE id = ? FOR UPDATE');
            $q->execute([$job['id']]);
            $was = (string)$q->fetchColumn();
            $status = self::writeMarks($job, $marks, $stages, $on, $valid, $codes);
            if ($own) $pdo->commit();
        } catch (\Throwable $e) {
            if ($own && $pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
        if ($status === 'done' && $was !== 'done') {
            $oids = $pdo->query('SELECT order_id FROM ' . self::t('job_orders') . ' WHERE job_id = ' . (int)$job['id'])->fetchAll(\PDO::FETCH_COLUMN);
            \App\Orders::onProduction($oids, true);
        }
    }

    /** Записать отметки и статус задания по факту выполнения. → статус. */
    private static function writeMarks(array $job, array $marks, array $stages, bool $on, array $valid, array $codes): string
    {
        $pdo = Database::pdo();
        $add = $pdo->prepare('INSERT IGNORE INTO ' . self::t('job_progress') . ' (job_id, mark, stage) VALUES (?, ?, ?)');
        $del = $pdo->prepare('DELETE FROM ' . self::t('job_progress') . ' WHERE job_id = ? AND mark = ? AND stage = ?');
        foreach ($marks as $m) {
            if (!in_array($m, $valid, true)) continue;
            foreach ($stages as $st) {
                $on ? $add->execute([$job['id'], $m, $st]) : $del->execute([$job['id'], $m, $st]);
            }
        }
        // Статус задания по факту выполнения
        // Считаем отметки только нынешних изделий и этапов: старые (изделие убрали, этап удалили) готовности не прибавляют
        $have = $pdo->query('SELECT mark, stage FROM ' . self::t('job_progress') . ' WHERE job_id = ' . (int)$job['id'])->fetchAll();
        $done = count(array_filter($have, fn($x) => in_array($x['mark'], $valid, true) && in_array($x['stage'], $codes, true)));
        $total = count($valid) * count($codes);
        $status = $done === 0 ? 'new' : ($done >= $total ? 'done' : 'in_work');
        $pdo->prepare('UPDATE ' . self::t('jobs') . ' SET status = ? WHERE id = ?')->execute([$status, $job['id']]);
        return $status;
    }

    public static function find(int $id): array
    {
        $s = Database::pdo()->prepare('SELECT * FROM ' . self::t('jobs') . ' WHERE id = ?');
        $s->execute([$id]);
        $job = $s->fetch() ?: throw new HttpException('Задание не найдено', 404);
        $job['id'] = (int)$job['id'];
        return $job;
    }

    /** Изделия задания поштучно: маркировка «заказ/позиция[#экземпляр]» — как в раскрое. */
    public static function units(int $jobId): array
    {
        return self::unitsMany([$jobId])[$jobId] ?? [];
    }

    /** Изделия нескольких заданий одним запросом: id задания → изделия (как units). Заданий без изделий в ответе нет. */
    public static function unitsMany(array $jobIds): array
    {
        $ids = array_values(array_unique(array_map('intval', $jobIds)));
        if (!$ids) return [];
        // Из снимка расчёта нужен только размер: база отдаёт один кусок JSON, а не весь снимок (он большой — разбор тормозил список и планшеты)
        $rows = Database::pdo()->query('SELECT jo.job_id, c.id, c.order_id, c.position, c.name, c.quantity, JSON_EXTRACT(c.snapshot, \'$.description.size\') size_json,
            o.number order_number, cl.name client_name
            FROM ' . self::t('job_orders') . ' jo JOIN ' . self::t('calculations') . ' c ON c.order_id = jo.order_id
            JOIN ' . self::t('orders') . ' o ON o.id = jo.order_id LEFT JOIN ' . self::t('clients') . ' cl ON cl.id = o.client_id
            WHERE jo.job_id IN (' . implode(',', $ids) . ') ORDER BY jo.job_id, o.id, c.position, c.id')->fetchAll();
        $out = [];
        foreach ($rows as $it) {
            $qty = max(1, (int)$it['quantity']);
            // Кусок JSON разбирается как раньше весь снимок: строка, число и null (→ '') — те же, что были
            $size = $it['size_json'] !== null ? json_decode((string)$it['size_json'], true) : null;
            $base = $it['order_number'] . '/' . ($it['position'] ?: $it['id']);
            for ($k = 1; $k <= $qty; $k++) {
                $out[(int)$it['job_id']][] = [
                    'mark' => $base . ($qty > 1 ? "#$k" : ''), 'base' => $base, 'item_id' => (int)$it['id'],
                    'order_id' => (int)$it['order_id'], 'order_number' => $it['order_number'], 'client' => $it['client_name'],
                    'name' => $it['name'], 'size' => $size ?? '', 'instance' => $k, 'qty' => $qty,
                ];
            }
        }
        return $out;
    }

    // ---------- Документы для участков ----------

    public static function sheets(Request $r, array $p): array
    {
        return ['data' => self::sheetsData(self::find((int)$p['id']))];
    }

    /** Этикетки (вкладка «Этикетки»): вид и размер — словами для истории заказа. */
    private const LABEL_KINDS = ['piece' => 'Этикетки отрезков профиля', 'glass' => 'Этикетки стеклопакетов', 'product' => 'Этикетки изделий', 'bundle' => 'Этикетки пачек профиля'];
    private const LABEL_SIZES = ['100x50' => '100×50', '75x50' => '75×50', '58x40' => '58×40', 'a4' => 'лист A4'];

    /**
     * Этикетки напечатаны: время печати по часам сервера в часовом поясе программы (APP_TIMEZONE) — его ставят на этикетки;
     * в историю каждого заказа — запись «Этикетки изделий: 12 шт., 100×50 — напечатаны 17.12.2026 23:15».
     * marks — по элементу на этикетку: маркировка изделия «заказ/позиция[#экземпляр]» или их список (пачка профиля); чужие маркировки не считаются.
     */
    public static function labelsPrinted(Request $r, array $p): array
    {
        $job = self::find((int)$p['id']);
        $in = $r->json();
        $kind = is_string($in['kind'] ?? null) && isset(self::LABEL_KINDS[$in['kind']]) ? $in['kind'] : throw new HttpException('Неизвестный вид этикеток', 422);
        $size = is_string($in['size'] ?? null) ? (self::LABEL_SIZES[$in['size']] ?? '') : '';
        $t = time();
        $text = date('d.m.Y H:i', $t);
        // Маркировка → заказ (только изделия этого задания); этикетка идёт в счёт каждого заказа, чьи изделия на ней есть
        $orderOf = array_column(self::units($job['id']), 'order_id', 'mark');
        $per = []; // id заказа → ['n' => этикеток, 'marks' => {маркировка: true}]
        foreach (array_slice(is_array($in['marks'] ?? null) ? $in['marks'] : [], 0, 5000) as $l) {
            $hit = [];
            foreach (is_array($l) ? $l : [$l] as $m) {
                if (!is_string($m) || !isset($orderOf[$m])) continue;
                $hit[$orderOf[$m]] = true;
                $per[$orderOf[$m]]['marks'][$m] = true;
            }
            foreach (array_keys($hit) as $oid) $per[$oid]['n'] = ($per[$oid]['n'] ?? 0) + 1;
        }
        // Время с устройства — только для справки в журнале (часы устройства могут врать)
        $c = is_numeric($in['at'] ?? null) ? (float)$in['at'] / 1000 : 0;
        $client = $c > 1e9 && $c < 1e10 ? date('d.m.Y H:i:s', (int)$c) : null;
        foreach ($per as $oid => $x) {
            $marks = array_keys($x['marks']);
            $summary = self::LABEL_KINDS[$kind] . ": {$x['n']} шт." . ($size !== '' ? ", $size" : '') . " — напечатаны $text (задание {$job['number']}"
                . (count($marks) <= 3 ? ', изд. ' . implode(', ', $marks) : '') . ')';
            \App\Audit::log('jobs', $job['id'], 'print', $summary, ['kind' => $kind, 'size' => $size, 'count' => $x['n'], 'job' => $job['number'],
                'marks' => mb_substr(implode(', ', $marks), 0, 2000), 'client_at' => $client], (int)$oid);
        }
        return ['data' => ['at' => $t * 1000, 'at_text' => $text, 'at_short' => date('d.m.y H:i', $t)]];
    }

    /** Документы для участков: изделия, стёкла, комплектация, сетки и (если нужен) групповой раскрой профиля. */
    public static function sheetsData(array $job, bool $cutting = true, bool $strict = false): array
    {
        $pdo = Database::pdo();
        $orderIds = $pdo->query('SELECT order_id FROM ' . self::t('job_orders') . ' WHERE job_id = ' . $job['id'])->fetchAll(\PDO::FETCH_COLUMN);
        if (!$orderIds) throw new HttpException('В задании не осталось заказов. Добавьте заказ или удалите задание.', 422);
        $catalog = new Catalog();
        // Роль артикула: армирование отдельно от профиля (участки «Раскрой профиля» и «Армирование» на планшете)
        $roles = $pdo->query('SELECT id, role FROM ' . self::t('articles'))->fetchAll(\PDO::FETCH_KEY_PAIR);
        $set = $catalog->settings();
        $items = $pdo->query('SELECT c.*, o.number order_number, o.object_address order_address, o.install_date order_install, o.glaze_sash order_glaze_sash, o.glaze_fixed order_glaze_fixed, o.notes order_notes,
            cl.name client_name, cl.phone client_phone FROM ' . self::t('calculations') . ' c
            JOIN ' . self::t('orders') . ' o ON o.id = c.order_id LEFT JOIN ' . self::t('clients') . ' cl ON cl.id = o.client_id
            WHERE c.order_id IN (' . implode(',', array_map('intval', $orderIds)) . ') ORDER BY o.id, c.position, c.id')->fetchAll();

        $products = [];
        $glass = [];
        $ownIds = null; // стеклопакеты своей сборки по справочнику — один раз за задание
        $kit = [];
        $meshes = [];
        $errors = [];
        $results = []; // id расчёта → результат (или ошибка) — раскрою ниже не считать позиции второй раз
        foreach ($items as $it) {
            $base = $it['order_number'] . '/' . ($it['position'] ?: $it['id']);
            $qty = max(1, (int)$it['quantity']);
            try {
                $res = $results[(int)$it['id']] = \App\Orders::result($it, $catalog);
            } catch (\Throwable $e) {
                $results[(int)$it['id']] = $e;
                $errors[] = "Позиция $base «{$it['name']}»: " . $e->getMessage();
                continue;
            }
            $g = $res['geometry'];
            // Брусья по элементам (из карты раскроя изделия): роль — из справочника по артикулу (и у зафиксированных расчётов)
            $bars = [];
            foreach ($res['cuts'] as $cut) {
                $role = !empty($cut['stock_key']) ? $cut['role'] : (string)($roles[(int)($cut['article_id'] ?? 0)] ?? $cut['role'] ?? '');
                foreach (\App\Calc\CutOptimizer::pieces($cut) as $pc) {
                    // Москитный профиль — всегда прямой рез 90° (и у расчётов, зафиксированных раньше «на ус»)
                    $bars[] = ['sku' => $cut['sku'], 'name' => $cut['name'], 'label' => $pc['label'], 'len' => $pc['len'], 'angle' => $role === 'mosq_profile' ? 90 : $pc['angle'],
                        'role' => $role, 'reinf' => str_starts_with($role, 'reinf_'), 'bead' => $role === 'bead', 'mosq' => $role === 'mosq_profile',
                        // Бланк задания: армирование этого отрезка (размер, артикул) и направление импоста в створке
                        'rf' => is_array($pc['reinf'] ?? null) ? $pc['reinf'] : null, 'dir' => $pc['dir'] ?? null];
                }
            }
            // Рама → створка → импост → … (CutOptimizer::ROLE_ORDER), внутри — по артикулу и подписи («Створка 2» раньше «Створка 10»)
            usort($bars, fn($a, $b) => (\App\Calc\CutOptimizer::roleRank($a['role']) <=> \App\Calc\CutOptimizer::roleRank($b['role']))
                ?: strcmp((string)$a['sku'], (string)$b['sku']) ?: strnatcmp((string)$a['label'], (string)$b['label']));
            $sashes = [];
            $fills = [];
            foreach ($g['cells'] as $cell) {
                foreach ($cell['parts'] as $i => $part) {
                    $fills[] = $part['glass'] + ['cell' => $cell['path'], 'part' => count($cell['parts']) > 1 ? $i + 1 : null,
                        'light_w' => round($part['rect']['w']), 'light_h' => round($part['rect']['h'])];
                    $gk = "{$part['glass']['formula']}|{$part['glass']['w']}x{$part['glass']['h']}|" . ($part['glass']['shape_note'] ?? '') . '|' . ($part['glass']['bars']['text'] ?? '');
                    // Своя сборка (рамки стеклопакетов в задании): отметка изделия, иначе справочник; true/false всегда
                    $own = !empty($glass[$gk]['igu_own']) || \App\Calc\SpacerCut::isOwn($part['glass'], $ownIds ??= $catalog->iguOwnIds());
                    $glass[$gk] ??= $part['glass'] + ['qty' => 0, 'marks' => []];
                    $glass[$gk]['igu_own'] = $own;
                    $glass[$gk]['qty'] += $qty;
                    $glass[$gk]['marks'][] = $base . ($cell['path'] !== '' ? " яч.{$cell['path']}" : '') . ($qty > 1 ? " ×$qty" : '');
                }
                if (!$cell['sash']) continue;
                $sashes[] = self::sashInfo($cell, $res);
            }
            $perItem=[];
            foreach ($res['bom'] as $b) {
                if (!in_array($b['group'], ['Соединения и крепёж', 'Фурнитура: крепёж и аксессуары', 'Комплектующие и расходники', 'Фурнитура', 'Уплотнитель', 'Москитные сетки'], true)) continue;
                if (($b['count'] ?? 'item') === 'none') continue;
                // swap — только в расчётах, зафиксированных версией 310 (см. PurchaseController)
                if (!empty($b['swap']) && ($b['qty'] = max(0.0, round((float)$b['qty'] - (float)$b['swap'], 3))) <= 0) continue;
                $k = $b['group'] . '|' . $b['sku'] . '|' . $b['name'];
                if (($b['count']??'item')==='item') {
                    $key=json_encode([$b['group'],$b['sku'],$b['name'],$b['unit']]);
                    $perItem[$key]??=array_intersect_key($b,array_flip(['sku','name','unit','group']))+['qty'=>0];
                    $perItem[$key]['qty']+=round($b['qty']*$qty,3);
                }
                $kit[$k] ??= ['group' => $b['group'], 'sku' => $b['sku'], 'name' => $b['name'], 'unit' => $b['unit'], 'qty' => 0.0, 'po' => []];
                if (($b['count'] ?? 'item') === 'order') $kit[$k]['po'][$it['order_number']] = max($kit[$k]['po'][$it['order_number']] ?? 0, (float)$b['qty']);
                else $kit[$k]['qty'] += $b['qty'] * $qty;
            }
            // Москитные сетки: рамки по размерам, нарезка профиля (cut_w × cut_h, угол), кусок полотна; у старых расчётов — из отрезков
            foreach (CuttingController::meshList($res, $catalog, $set) as $m) {
                $meshes[] = $m + ['mark' => $base, 'qty' => $qty, 'product' => $it['name']];
            }
            // Уплотнитель на одно изделие — для участка «Уплотнитель» на планшете цеха
            $seal = [];
            foreach ($res['bom'] as $b) {
                if ($b['group'] !== 'Уплотнитель' || ($b['count'] ?? 'item') !== 'item') continue;
                $seal[] = ['sku' => $b['sku'], 'name' => $b['name'], 'qty' => round((float)$b['qty'], 2), 'unit' => $b['unit']];
            }
            $products[] = [
                'mark' => $base, 'qty' => $qty, 'name' => $it['name'], 'order_number' => $it['order_number'], 'client' => $it['client_name'],
                'item_id' => (int)$it['id'], 'seal' => $seal,'shop_kit'=>array_values($perItem),
                // Бланк задания: комментарий заказа, площадь одного изделия, профильная система
                'order_notes' => trim((string)($it['order_notes'] ?? '')), 'area' => round((float)($res['totals']['area_m2'] ?? 0), 3),
                'system' => (string)($res['system']['name'] ?? ''),
                // Отрезки, которых нет в карте раскроя профиля (порожный уплотнитель двери): артикул, наименование, размер, сторона
                'extra' => array_values((array)($res['job_extra'] ?? [])),
                // Для этикеток: адрес объекта, телефон клиента, дата монтажа, масса изделия
                'address' => (string)($it['order_address'] ?? ''), 'phone' => (string)($it['client_phone'] ?? ''),
                'install_date' => $it['order_install'] ?? null, 'weight' => isset($res['totals']['weight_kg']) ? (float)$res['totals']['weight_kg'] : null,
                // Упаковка перед отгрузкой (заказ целиком): растахозить — стеклопакеты в створках, запакетить — в глухих частях; null — не указано
                'glaze_sash' => $it['order_glaze_sash'] !== null ? (int)$it['order_glaze_sash'] : null,
                'glaze_fixed' => $it['order_glaze_fixed'] !== null ? (int)$it['order_glaze_fixed'] : null,
                'packing' => CrmController::packing(['glaze_sash' => $it['order_glaze_sash'], 'glaze_fixed' => $it['order_glaze_fixed']]),
                'description' => $res['description'], 'geometry' => $g, 'joints' => $res['joints'], 'bars' => $bars,
                'sashes' => $sashes, 'fills' => $fills, 'warnings' => $res['warnings'],
                'instances' => array_map(fn($k) => $base . ($qty > 1 ? "#$k" : ''), range(1, $qty)),
            ];
        }
        $kit = array_values($kit);
        foreach ($kit as &$k) {
            $k['qty'] += array_sum($k['po']);
            unset($k['po']);
            $k['qty'] = in_array($k['unit'], ['шт', 'компл'], true) ? ceil(round($k['qty'], 3)) : round($k['qty'], 2);
        }
        unset($k);
        usort($kit, fn($a, $b) => [$a['group'], $a['name']] <=> [$b['group'], $b['name']]);
        $glass = array_values($glass);
        usort($glass, fn($a, $b) => [$a['formula'], -$a['w'], -$a['h']] <=> [$b['formula'], -$b['w'], -$b['h']]);

        // Параметры пилы — по настройкам цеха, а если у задания свои (шаг «Раскрой профиля», ⚙) — свои: карта та же, что в офисе
        $cutting = $cutting ? CuttingController::build(array_map('intval', $orderIds), $catalog, $set,
            CuttingController::jobOptions($set, $job['cut_opt'] ?? null), $results) : null;
        if ($cutting) {
            $own=json_decode((string)($job['cut_opt']??''),true);
            // $strict — при сохранении карты: неверный перенос — отказ
            $cutting=$strict?ManualPlan::apply($cutting,$own['manual']??null):ManualPlan::read($cutting,$own['manual']??null);
            if (!empty($cutting['manual_stale'])) $errors[]=end($cutting['errors']);
            $cutting['posted']=isset($own['cut_posted']);
            $cutting['defaults']=CuttingController::defaults($set);
        }
        $company = $pdo->query('SELECT skey, value FROM ' . self::t('settings') . " WHERE skey IN ('company_name', 'company_phone')")->fetchAll(\PDO::FETCH_KEY_PAIR);
        return [
            // Отметки шагов подготовки — в GET /jobs/{id}; документы (и планшеты) получают задание как раньше
            'job' => array_diff_key($job, ['steps' => 0, 'cut_opt' => 0]), 'products' => $products, 'glass' => $glass, 'kit' => $kit, 'meshes' => $meshes, 'cutting' => $cutting,
            'errors' => $errors, 'company' => $company, 'date' => date('Y-m-d'),
        ];
    }

    /** Створка для участка фурнитуры: тип, петли, ручка, размеры, комплект. */
    private static function sashInfo(array $cell, array $res): array
    {
        $t = $cell['type'];
        $s = $cell['sash'];
        $door = str_starts_with($t, 'door');
        $hinge = str_ends_with($t, '_l') ? 'слева' : (str_ends_with($t, '_r') ? 'справа' : 'снизу');
        $handle = match ($hinge) { 'слева' => 'справа', 'справа' => 'слева', default => 'сверху по центру' };
        // Ручка: окно — по центру створки, дверь — на высоте ≈1000 мм от низа створки
        $handleH = $t === 'tilt' ? null : ($door ? min(1000, round($s['h'] / 2)) : round($s['h'] / 2));
        $kind = Engine::kind($t);
        $long = max($s['w'], $s['h']);
        return [
            'n' => $s['n'], 'type' => $t, 'label' => Engine::SASH_LABELS[$t] ?? $t, 'door' => $door,
            'w' => round($s['w']), 'h' => round($s['h']), 'hinge' => $hinge, 'handle' => $handle, 'handle_h' => $handleH,
            'hinges' => $door ? ($s['h'] >= 2100 ? 4 : 3) : null, 'kind' => $kind,
            'hardware' => !empty($cell['no_hw']) ? 'без фурнитуры' : ($cell['hardware'] ?? ($res['description']['hardware'] ?? '')), 'long' => round($long),
            // Детали по составу: на створку и на раму — раздельно для участка
            'parts_sash' => array_values(array_map(fn($i) => ['sku' => $i['sku'], 'name' => $i['name'], 'qty' => $i['qty']], array_filter($cell['hw_kit']['items'] ?? [], fn($i) => ($i['mount'] ?? 'sash') !== 'frame'))),
            'parts_frame' => array_values(array_map(fn($i) => ['sku' => $i['sku'], 'name' => $i['name'], 'qty' => $i['qty']], array_filter($cell['hw_kit']['items'] ?? [], fn($i) => ($i['mount'] ?? 'sash') === 'frame'))),
        ];
    }
}

