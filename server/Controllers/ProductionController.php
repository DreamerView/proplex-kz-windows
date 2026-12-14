<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Calc\Catalog;
use App\Calc\Engine;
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
        $orderLists = self::orderLists(array_column($jobs, 'id'));
        foreach ($jobs as &$j) {
            $units = self::units((int)$j['id']);
            $done = (int)$pdo->query('SELECT COUNT(*) FROM ' . self::t('job_progress') . ' WHERE job_id = ' . (int)$j['id'])->fetchColumn();
            $j['orders'] = array_values(array_unique(array_column($units, 'order_number')));
            $j['units'] = count($units);
            $j['progress'] = $units && $stageCount ? round(min(100, $done / (count($units) * $stageCount) * 100)) : 0;
            $j['status_label'] = self::STATUSES[$j['status']] ?? $j['status'];
            // Заказы задания с клиентами (и заказы без изделий) — чтобы в списке было видно, чьи заказы в работе
            $perOrder = array_count_values(array_column($units, 'order_id'));
            $j['order_list'] = array_map(fn($o) => $o + ['units' => $perOrder[$o['id']] ?? 0], $orderLists[(int)$j['id']] ?? []);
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

    public static function store(Request $r): array
    {
        $in = $r->json();
        $ids = array_values(array_unique(array_filter(array_map('intval', (array)($in['order_ids'] ?? [])))));
        if (!$ids) throw new HttpException('Ошибка валидации', 422, ['order_ids' => 'Выберите хотя бы один заказ']);
        $pdo = Database::pdo();
        $in_ = implode(',', $ids);
        $found = $pdo->query('SELECT id FROM ' . self::t('orders') . " WHERE id IN ($in_)")->fetchAll(\PDO::FETCH_COLUMN);
        if (count($found) !== count($ids)) throw new HttpException('Некоторые заказы не найдены', 422);
        $items = (int)$pdo->query('SELECT COUNT(*) FROM ' . self::t('calculations') . " WHERE order_id IN ($in_)")->fetchColumn();
        if (!$items) throw new HttpException('В выбранных заказах нет изделий', 422);

        $year = date('Y');
        $s = $pdo->prepare('SELECT MAX(CAST(SUBSTRING(number, 8) AS UNSIGNED)) FROM ' . self::t('jobs') . ' WHERE number LIKE ?');
        $s->execute(["Ц-$year-%"]);
        $number = sprintf('Ц-%s-%04d', $year, (int)$s->fetchColumn() + 1);
        $due = (string)($in['due_date'] ?? '');
        if ($due !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $due)) throw new HttpException('Ошибка валидации', 422, ['due_date' => 'Дата ГГГГ-ММ-ДД']);

        $pdo->beginTransaction();
        $pdo->prepare('INSERT INTO ' . self::t('jobs') . ' (number, title, due_date, notes) VALUES (?, ?, ?, ?)')
            ->execute([$number, mb_substr(trim((string)($in['title'] ?? '')), 0, 160) ?: null, $due ?: null, trim((string)($in['notes'] ?? '')) ?: null]);
        $jobId = (int)$pdo->lastInsertId();
        $ins = $pdo->prepare('INSERT INTO ' . self::t('job_orders') . ' (job_id, order_id) VALUES (?, ?)');
        foreach ($ids as $id) $ins->execute([$jobId, $id]);
        $pdo->commit();
        \App\Audit::log('jobs', $jobId, 'create', "Задание в цех $number", null);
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
        $units = self::units($job['id']);
        $progress = [];
        $rows = Database::pdo()->prepare('SELECT mark, stage, done_at FROM ' . self::t('job_progress') . ' WHERE job_id = ?');
        $rows->execute([$job['id']]);
        foreach ($rows->fetchAll() as $row) $progress[$row['mark']][$row['stage']] = $row['done_at'];
        $orders = Database::pdo()->query('SELECT o.id, o.number, o.status, c.name client_name FROM ' . self::t('job_orders') . ' jo JOIN '
            . self::t('orders') . ' o ON o.id = jo.order_id LEFT JOIN ' . self::t('clients') . ' c ON c.id = o.client_id WHERE jo.job_id = ' . $job['id'] . ' ORDER BY o.id')->fetchAll();
        return ['data' => $job + ['units' => $units, 'progress' => $progress, 'orders' => $orders, 'stages' => self::stages()],
            'statuses' => self::STATUSES, 'order_statuses' => CrmController::STATUSES];
    }

    public static function update(Request $r, array $p): array
    {
        $job = self::find((int)$p['id']);
        $in = $r->json();
        $d = [];
        if (isset($in['status']) && isset(self::STATUSES[$in['status']])) $d['status'] = $in['status'];
        if (array_key_exists('due_date', $in)) $d['due_date'] = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)$in['due_date']) ? $in['due_date'] : null;
        foreach (['title' => 160, 'notes' => 4000] as $k => $max) {
            if (array_key_exists($k, $in)) $d[$k] = mb_substr(trim((string)$in[$k]), 0, $max) ?: null;
        }
        if ($d) {
            $set = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($d)));
            Database::pdo()->prepare('UPDATE ' . self::t('jobs') . " SET $set WHERE id = ?")->execute([...array_values($d), $job['id']]);
        }
        return self::show($r, $p);
    }

    public static function destroy(Request $r, array $p): array
    {
        $job = self::find((int)$p['id']);
        $pdo = Database::pdo();
        foreach (['job_progress', 'job_orders'] as $t) $pdo->prepare('DELETE FROM ' . self::t($t) . ' WHERE job_id = ?')->execute([$job['id']]);
        $pdo->prepare('DELETE FROM ' . self::t('jobs') . ' WHERE id = ?')->execute([$job['id']]);
        return ['deleted' => $job['id']];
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
        $add = $pdo->prepare('INSERT IGNORE INTO ' . self::t('job_progress') . ' (job_id, mark, stage) VALUES (?, ?, ?)');
        $del = $pdo->prepare('DELETE FROM ' . self::t('job_progress') . ' WHERE job_id = ? AND mark = ? AND stage = ?');
        foreach ($marks as $m) {
            if (!in_array($m, $valid, true)) continue;
            foreach ($stages as $st) {
                $on ? $add->execute([$job['id'], $m, $st]) : $del->execute([$job['id'], $m, $st]);
            }
        }
        // Статус задания по факту выполнения
        $done = (int)$pdo->query('SELECT COUNT(*) FROM ' . self::t('job_progress') . ' WHERE job_id = ' . $job['id'])->fetchColumn();
        $total = count($valid) * count($codes);
        $status = $done === 0 ? 'new' : ($done >= $total ? 'done' : 'in_work');
        $pdo->prepare('UPDATE ' . self::t('jobs') . ' SET status = ? WHERE id = ?')->execute([$status, $job['id']]);
        if ($status === 'done' && $job['status'] !== 'done') {
            $oids = $pdo->query('SELECT order_id FROM ' . self::t('job_orders') . ' WHERE job_id = ' . (int)$job['id'])->fetchAll(\PDO::FETCH_COLUMN);
            \App\Orders::onProduction($oids, true);
        }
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
        $rows = Database::pdo()->query('SELECT c.id, c.order_id, c.position, c.name, c.quantity, c.snapshot, o.number order_number, cl.name client_name
            FROM ' . self::t('job_orders') . ' jo JOIN ' . self::t('calculations') . ' c ON c.order_id = jo.order_id
            JOIN ' . self::t('orders') . ' o ON o.id = jo.order_id LEFT JOIN ' . self::t('clients') . ' cl ON cl.id = o.client_id
            WHERE jo.job_id = ' . $jobId . ' ORDER BY o.id, c.position, c.id')->fetchAll();
        $out = [];
        foreach ($rows as $it) {
            $qty = max(1, (int)$it['quantity']);
            $snap = $it['snapshot'] ? json_decode($it['snapshot'], true) : [];
            $base = $it['order_number'] . '/' . ($it['position'] ?: $it['id']);
            for ($k = 1; $k <= $qty; $k++) {
                $out[] = [
                    'mark' => $base . ($qty > 1 ? "#$k" : ''), 'base' => $base, 'item_id' => (int)$it['id'],
                    'order_id' => (int)$it['order_id'], 'order_number' => $it['order_number'], 'client' => $it['client_name'],
                    'name' => $it['name'], 'size' => $snap['description']['size'] ?? '', 'instance' => $k, 'qty' => $qty,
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

    /** Документы для участков: изделия, стёкла, комплектация, сетки и (если нужен) групповой раскрой профиля. */
    public static function sheetsData(array $job, bool $cutting = true): array
    {
        $pdo = Database::pdo();
        $orderIds = $pdo->query('SELECT order_id FROM ' . self::t('job_orders') . ' WHERE job_id = ' . $job['id'])->fetchAll(\PDO::FETCH_COLUMN);
        $catalog = new Catalog();
        // Роль артикула: армирование отдельно от профиля (участки «Раскрой профиля» и «Армирование» на планшете)
        $roles = $pdo->query('SELECT id, role FROM ' . self::t('articles'))->fetchAll(\PDO::FETCH_KEY_PAIR);
        $set = $catalog->settings();
        $items = $pdo->query('SELECT c.*, o.number order_number, cl.name client_name FROM ' . self::t('calculations') . ' c
            JOIN ' . self::t('orders') . ' o ON o.id = c.order_id LEFT JOIN ' . self::t('clients') . ' cl ON cl.id = o.client_id
            WHERE c.order_id IN (' . implode(',', array_map('intval', $orderIds)) . ') ORDER BY o.id, c.position, c.id')->fetchAll();

        $products = [];
        $glass = [];
        $kit = [];
        $meshes = [];
        $errors = [];
        foreach ($items as $it) {
            $base = $it['order_number'] . '/' . ($it['position'] ?: $it['id']);
            $qty = max(1, (int)$it['quantity']);
            try {
                $res = \App\Orders::result($it, $catalog);
            } catch (\Throwable $e) {
                $errors[] = "Позиция $base «{$it['name']}»: " . $e->getMessage();
                continue;
            }
            $g = $res['geometry'];
            // Брусья по элементам (из карты раскроя изделия)
            $bars = [];
            foreach ($res['cuts'] as $cut) {
                foreach (\App\Calc\CutOptimizer::pieces($cut) as $pc) {
                    $bars[] = ['sku' => $cut['sku'], 'name' => $cut['name'], 'label' => $pc['label'], 'len' => $pc['len'], 'angle' => $pc['angle'],
                        'reinf' => str_starts_with((string)($roles[(int)($cut['article_id'] ?? 0)] ?? ''), 'reinf_'),
                        'bead' => ($roles[(int)($cut['article_id'] ?? 0)] ?? '') === 'bead'];
                }
            }
            usort($bars, fn($a, $b) => [$a['sku'], $a['label']] <=> [$b['sku'], $b['label']]);
            $sashes = [];
            $fills = [];
            foreach ($g['cells'] as $cell) {
                foreach ($cell['parts'] as $i => $part) {
                    $fills[] = $part['glass'] + ['cell' => $cell['path'], 'part' => count($cell['parts']) > 1 ? $i + 1 : null,
                        'light_w' => round($part['rect']['w']), 'light_h' => round($part['rect']['h'])];
                    $gk = "{$part['glass']['formula']}|{$part['glass']['w']}x{$part['glass']['h']}|" . ($part['glass']['shape_note'] ?? '');
                    $glass[$gk] ??= $part['glass'] + ['qty' => 0, 'marks' => []];
                    $glass[$gk]['qty'] += $qty;
                    $glass[$gk]['marks'][] = $base . ($cell['path'] !== '' ? " яч.{$cell['path']}" : '') . ($qty > 1 ? " ×$qty" : '');
                }
                if (!$cell['sash']) continue;
                $sashes[] = self::sashInfo($cell, $res);
            }
            foreach ($res['bom'] as $b) {
                if (!in_array($b['group'], ['Соединения и крепёж', 'Фурнитура: крепёж и аксессуары', 'Комплектующие и расходники', 'Фурнитура', 'Уплотнитель', 'Москитные сетки'], true)) continue;
                if (($b['count'] ?? 'item') === 'none') continue;
                $k = $b['group'] . '|' . $b['sku'] . '|' . $b['name'];
                $kit[$k] ??= ['group' => $b['group'], 'sku' => $b['sku'], 'name' => $b['name'], 'unit' => $b['unit'], 'qty' => 0.0, 'po' => []];
                if (($b['count'] ?? 'item') === 'order') $kit[$k]['po'][$it['order_number']] = max($kit[$k]['po'][$it['order_number']] ?? 0, (float)$b['qty']);
                else $kit[$k]['qty'] += $b['qty'] * $qty;
            }
            // Москитные сетки: рамки по размерам, нарезка профиля (45°), крепления
            foreach ($res['meshes'] ?? [] as $m) {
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
                'item_id' => (int)$it['id'], 'seal' => $seal,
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

        $cutting = $cutting ? CuttingController::build(array_map('intval', $orderIds), $catalog, $set, [
            // Те же параметры пилы, что у карты раскроя в офисе (CuttingController::show): торцевой обрез и пропил армирования
            'kerf' => (float)$set['saw_kerf'], 'trim' => (float)$set['bar_trim'], 'trim_end' => (float)($set['bar_trim_end'] ?? $set['bar_trim']),
            'kerf_reinf' => (float)($set['saw_kerf_reinf'] ?? $set['saw_kerf']), 'remnant_min' => (float)($set['remnant_min'] ?? 0), 'whip' => 0,
        ]) : null;
        $company = $pdo->query('SELECT skey, value FROM ' . self::t('settings') . " WHERE skey IN ('company_name', 'company_phone')")->fetchAll(\PDO::FETCH_KEY_PAIR);
        return [
            'job' => $job, 'products' => $products, 'glass' => $glass, 'kit' => $kit, 'meshes' => $meshes, 'cutting' => $cutting,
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
