<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Calc\Catalog;
use App\Calc\CutOptimizer;
use App\Calc\Engine;
use App\Database;
use App\HttpException;
use App\Request;

/**
 * Раскрой и оптимизация по заказам: все отрезки профиля, армирования, штапика, порога и доборов
 * из выбранных заказов собираются по артикулам и раскладываются по хлыстам (групповой раскрой).
 * Каждый отрезок помечен: заказ/позиция[#экземпляр], элемент изделия, угол реза.
 */
final class CuttingController
{
    private const ROLE_ORDER = ['frame' => 1, 'sash' => 2, 'mullion' => 3, 'threshold' => 4, 'threshold_pvc' => 4, 'bead' => 5, 'addon' => 6,
        'reinf_frame' => 7, 'reinf_sash' => 8, 'reinf_mullion' => 9, 'mosq_profile' => 20];
    private const ROLE_GROUP = ['frame' => 'Профиль', 'sash' => 'Профиль', 'mullion' => 'Профиль', 'threshold' => 'Профиль', 'threshold_pvc' => 'Профиль',
        'bead' => 'Штапик', 'addon' => 'Доборы', 'reinf_frame' => 'Армирование', 'reinf_sash' => 'Армирование', 'reinf_mullion' => 'Армирование',
        'mosq_profile' => 'Москитная система'];

    public static function show(Request $r): array
    {
        $ids = array_values(array_filter(array_map('intval', explode(',', (string)($r->query['orders'] ?? '')))));
        if (!$ids) throw new HttpException('Выберите заказы', 422);
        $catalog = new Catalog();
        $set = $catalog->settings();
        $opt = [
            'kerf' => self::param($r, 'kerf', (float)$set['saw_kerf']),
            'trim' => self::param($r, 'trim', (float)$set['bar_trim']),
            'trim_end' => self::param($r, 'trim_end', (float)($set['bar_trim_end'] ?? $set['bar_trim'])),
            'kerf_reinf' => self::param($r, 'kerf_reinf', (float)($set['saw_kerf_reinf'] ?? $set['saw_kerf'])),
            'remnant_min' => self::param($r, 'remnant_min', (float)($set['remnant_min'] ?? 0)),
            'whip' => self::param($r, 'whip', 0), // 0 — по справочнику (у артикула или общая)
            // Резать парами (рама, створка, армирование — по настройке cut_pairs); pairs=0 — по одному хлысту
            'pairs' => isset($r->query['pairs']) ? $r->query['pairs'] === '1' : trim((string)($set['cut_pairs'] ?? '')) !== '',
            // Сначала резать из деловых остатков склада (use_remnants=0 — не использовать)
            'use_remnants' => ($r->query['use_remnants'] ?? '1') !== '0',
        ];
        $data = self::build($ids, $catalog, $set, $opt);
        if (($r->query['format'] ?? '') === 'csv') {
            self::csv($data);
        }
        return ['data' => $data];
    }

    private static function param(Request $r, string $k, float $default): float
    {
        return isset($r->query[$k]) && is_numeric($r->query[$k]) && $r->query[$k] >= 0 ? (float)$r->query[$k] : $default;
    }

    public static function build(array $ids, Catalog $catalog, array $set, array $opt): array
    {
        $pdo = Database::pdo();
        $in = implode(',', $ids);
        $orders = $pdo->query('SELECT id, number FROM ' . Database::table('orders') . " WHERE id IN ($in) ORDER BY id")->fetchAll(\PDO::FETCH_KEY_PAIR);
        if (!$orders) throw new HttpException('Заказы не найдены', 404);
        $items = $pdo->query('SELECT id, order_id, position, name, quantity, construction, frozen FROM ' . Database::table('calculations')
            . " WHERE order_id IN ($in) ORDER BY order_id, position, id")->fetchAll();
        $articles = array_column($pdo->query('SELECT id, sku, name, role, whip_len FROM ' . Database::table('articles'))->fetchAll(), null, 'id');

        $groups = [];   // sku → артикул + отрезки
        $errors = [];
        $legend = [];   // маркировка → описание позиции
        foreach ($items as $it) {
            $mark = $orders[$it['order_id']] . '/' . ($it['position'] ?: $it['id']);
            $qty = max(1, (int)$it['quantity']);
            try {
                $res = \App\Orders::result($it, $catalog);
            } catch (\Throwable $e) {
                $errors[] = "Позиция $mark «{$it['name']}»: " . $e->getMessage();
                continue;
            }
            $legend[$mark] = $it['name'] . ' — ' . ($res['description']['size'] ?? '') . ($qty > 1 ? ", $qty шт" : '');
            foreach ($res['cuts'] as $cut) {
                $a = $articles[$cut['article_id']] ?? ['sku' => $cut['sku'], 'name' => $cut['name'], 'role' => '', 'whip_len' => null];
                $key = $a['sku'];
                $groups[$key] ??= [
                    'sku' => $a['sku'], 'name' => $a['name'], 'role' => $a['role'],
                    'group' => self::ROLE_GROUP[$a['role']] ?? 'Профиль',
                    'whip' => $opt['whip'] > 0 ? $opt['whip'] : (float)($a['whip_len'] ?: (str_starts_with((string)$a['role'], 'reinf_') ? ($set['whip_len_reinf'] ?? 6000) : $set['whip_len'])),
                    'pieces' => [],
                ];
                for ($k = 1; $k <= $qty; $k++) {
                    foreach (CutOptimizer::pieces($cut) as $p) {
                        $groups[$key]['pieces'][] = [
                            'len' => (float)$p['len'], 'angle' => $p['angle'] ?? 45, 'label' => $p['label'] ?? '',
                            'mark' => $mark . ($qty > 1 ? "#$k" : ''),
                        ];
                    }
                }
            }
        }

        $out = [];
        $remnants = [];
        $sum = ['bars' => 0, 'whip_m' => 0.0, 'used_m' => 0.0, 'remnant_m' => 0.0, 'waste_m' => 0.0, 'pieces' => 0];
        $stockRem = !empty($opt['use_remnants']) ? StockController::freeRemnants() : [];
        $fromRem = [];      // отрезки, вырезанные из деловых остатков склада
        foreach ($groups as $g) {
            // Армирование режется болгаркой — свой пропил
            $kerf = str_starts_with((string)$g['role'], 'reinf_') ? (float)($opt['kerf_reinf'] ?? $opt['kerf']) : $opt['kerf'];
            // Деловые остатки склада этого артикула: самые длинные отрезки — в подходящий остаток (по наименьшему излишку)
            $remUsed = [];
            if (!empty($stockRem[$g['sku']])) {
                $rems = array_map(fn($x) => $x + ['free' => $x['len'] - $opt['trim'], 'cuts' => []], $stockRem[$g['sku']]);
                usort($g['pieces'], fn($a, $b) => $b['len'] <=> $a['len']);
                $left = [];
                foreach ($g['pieces'] as $p) {
                    $best = null;
                    foreach ($rems as $i => $x) if ($x['free'] + 1e-6 >= $p['len'] && ($best === null || $x['free'] < $rems[$best]['free'])) $best = $i;
                    if ($best === null) { $left[] = $p; continue; }
                    $rems[$best]['cuts'][] = $p;
                    $rems[$best]['free'] -= $p['len'] + $kerf;
                }
                foreach ($rems as $x) {
                    if (!$x['cuts']) continue;
                    $remUsed[] = ['id' => $x['id'], 'len' => $x['len'], 'pieces' => $x['cuts'], 'free' => (int)max(0, round($x['free'])),
                        'used' => round(array_sum(array_column($x['cuts'], 'len')), 1)];
                }
                $g['pieces'] = $left;
            }
            if ($remUsed) $fromRem[] = ['sku' => $g['sku'], 'name' => $g['name'], 'bars' => $remUsed];
            // Что осталось от остатка — снова деловой остаток (если не короче минимума)
            foreach ($remUsed as $x) {
                if ($opt['remnant_min'] <= 0 || $x['free'] < $opt['remnant_min']) continue;
                $rk = $g['sku'] . '|' . $x['free'];
                $remnants[$rk] ??= ['sku' => $g['sku'], 'name' => $g['name'], 'len' => $x['free'], 'qty' => 0];
                $remnants[$rk]['qty']++;
            }
            if (!$g['pieces']) {
                $sum['pieces'] += array_sum(array_map(fn($x) => count($x['pieces']), $remUsed));
                continue;
            }
            $r = CutOptimizer::plan($g['pieces'], $g['whip'], $kerf, $opt['trim'], $opt['remnant_min'], ($opt['pairs'] ?? trim((string)($set['cut_pairs'] ?? '')) !== '') && CutOptimizer::pairedRole($set, $g['role']), $opt['trim_end'] ?? null);
            // Деловые остатки — список на склад
            foreach ($r['bars'] as $b) {
                if (!$b['remnant']) continue;
                $rk = $g['sku'] . '|' . (int)$b['free'];
                $remnants[$rk] ??= ['sku' => $g['sku'], 'name' => $g['name'], 'len' => (int)$b['free'], 'qty' => 0];
                $remnants[$rk]['qty'] += $b['count'];
            }
            $whipM = $r['whips'] * $g['whip'] / 1000;
            $usedM = array_sum(array_column($g['pieces'], 'len')) / 1000;
            $remnM = array_sum(array_map(fn($b) => $b['remnant'] ? $b['free'] * $b['count'] : 0, $r['bars'])) / 1000;
            $wasteM = max(0, $whipM - $usedM - $remnM);
            $bars = [];
            $no = 0;
            foreach ($r['bars'] as $b) {
                // Пара хлыстов — одна строка карты с номерами «1–2»
                $label = $b['count'] > 1 ? ($no + 1) . '–' . ($no + 2) : (string)($no + 1);
                $no += $b['count'];
                $bars[] = $b + ['n' => $label, 'pct' => round($b['used'] / $g['whip'] * 100, 1)];
            }
            $out[] = [
                'sku' => $g['sku'], 'name' => $g['name'], 'group' => $g['group'], 'role' => $g['role'], 'whip' => $g['whip'],
                'algo' => $r['algo'], 'pieces' => count($g['pieces']), 'bars' => $bars, 'kerf' => $kerf, 'whips' => $r['whips'], 'paired' => $r['paired'],
                'oversize' => array_map(fn($p) => "{$p['mark']} {$p['label']}: {$p['len']} мм", $r['oversize']),
                'whip_m' => round($whipM, 3), 'used_m' => round($usedM, 3), 'remnant_m' => round($remnM, 3), 'waste_m' => round($wasteM, 3),
                'waste_pct' => $whipM > 0 ? round($wasteM / $whipM * 100, 1) : 0,
                'use_pct' => $whipM > 0 ? round($usedM / $whipM * 100, 1) : 0,
            ];
            $sum['bars'] += $r['whips'];
            $sum['whip_m'] += $whipM;
            $sum['used_m'] += $usedM;
            $sum['remnant_m'] += $remnM;
            $sum['waste_m'] += $wasteM;
            $sum['pieces'] += count($g['pieces']);
        }
        usort($out, fn($a, $b) => [self::ROLE_ORDER[$a['role']] ?? 99, $a['sku']] <=> [self::ROLE_ORDER[$b['role']] ?? 99, $b['sku']]);
        $sum = array_map(fn($v) => is_float($v) ? round($v, 3) : $v, $sum);
        $sum['waste_pct'] = $sum['whip_m'] > 0 ? round($sum['waste_m'] / $sum['whip_m'] * 100, 1) : 0;
        $sum['use_pct'] = $sum['whip_m'] > 0 ? round($sum['used_m'] / $sum['whip_m'] * 100, 1) : 0;
        ksort($legend, SORT_NATURAL);

        return [
            'orders' => array_values($orders), 'order_ids' => array_keys($orders), 'items' => count($items),
            'options' => $opt, 'articles' => $out, 'summary' => $sum, 'legend' => $legend, 'errors' => $errors, 'date' => date('Y-m-d'),
            'remnants' => array_values($remnants),
            // Что режется из деловых остатков склада (id остатков — списать при сохранении раскроя)
            'from_remnants' => $fromRem,
            'remnants_used' => array_merge(...array_map(fn($g) => array_column($g['bars'], 'id'), $fromRem ?: [['bars' => []]])),
        ];
    }

    /** CSV карты раскроя: строка на отрезок. */
    private static function csv(array $d): never
    {
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="raskroy-' . implode('_', $d['orders']) . '.csv"');
        header('Cache-Control: no-store');
        $num = fn($v) => str_replace('.', ',', (string)(0 + $v));
        $out = fopen('php://output', 'w');
        fwrite($out, "\xEF\xBB\xBF");
        fputcsv($out, \App\Csv::safe(['Раскрой по заказам: ' . implode(', ', $d['orders']) . ', дата ' . $d['date']
            . ", кант {$d['options']['trim']}/{$d['options']['trim_end']} мм, пила {$d['options']['kerf']} мм, болгарка {$d['options']['kerf_reinf']} мм"]), ';');
        fputcsv($out, \App\Csv::safe(['Артикул', 'Наименование', 'Хлыст №', 'Длина хлыста', 'Отрезок №', 'Длина, мм', 'Угол', 'Элемент', 'Заказ/позиция', 'Остаток хлыста, мм', 'Деловой остаток']), ';');
        foreach ($d['articles'] as $a) {
            foreach ($a['bars'] as $b) {
                foreach ($b['pieces'] as $i => $p) {
                    fputcsv($out, \App\Csv::safe([$a['sku'], $a['name'], $b['n'], $a['whip'], $i + 1, $num($p['len']), $p['angle'] === 'V' ? 'V' : $p['angle'] . '°',
                        $p['label'], $p['mark'], $i === count($b['pieces']) - 1 ? $b['free'] : '', $i === count($b['pieces']) - 1 && $b['remnant'] ? 'да' : '']), ';');
                }
            }
        }
        fclose($out);
        exit;
    }
}
