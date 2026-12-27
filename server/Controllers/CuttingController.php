<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Calc\Catalog;
use App\Calc\CutOptimizer;
use App\Calc\Engine;
use App\Calc\MeshCloth;
use App\Database;
use App\HttpException;
use App\Request;

/**
 * Раскрой и оптимизация по заказам: все отрезки профиля, армирования, штапика, порога и доборов
 * из выбранных заказов собираются по артикулам и раскладываются по хлыстам (групповой раскрой).
 * Каждый отрезок помечен: заказ/позиция[#экземпляр], элемент изделия, угол реза.
 * Москитный профиль — по артикулу и цвету; полотно сеток — раскрой рулона по видам полотна (mesh_cloth).
 * Порядок артикулов — CutOptimizer::ROLE_ORDER (рама → створка → импост → …).
 */
final class CuttingController
{
    private const ROLE_GROUP = ['frame' => 'Профиль', 'sash' => 'Профиль', 'mullion' => 'Профиль', 'threshold' => 'Профиль', 'threshold_pvc' => 'Профиль',
        'bead' => 'Штапик', 'addon' => 'Доборы', 'reinf_frame' => 'Армирование', 'reinf_sash' => 'Армирование', 'reinf_mullion' => 'Армирование',
        'mosq_profile' => 'Москитная система'];

    public static function show(Request $r): array
    {
        $ids = array_values(array_filter(array_map('intval', explode(',', (string)($r->query['orders'] ?? '')))));
        if (!$ids) throw new HttpException('Выберите заказы', 422);
        $catalog = new Catalog();
        $set = $catalog->settings();
        $def = self::defaults($set);
        $opt = [];
        foreach (['kerf', 'trim', 'trim_end', 'kerf_reinf', 'remnant_min', 'whip'] as $k) $opt[$k] = self::param($r, $k, $def[$k]);
        // Алюминий — свои припуски пилы, из настроек (на экране не меняются)
        foreach (['kerf_alu', 'trim_alu', 'trim_end_alu'] as $k) $opt[$k] = $def[$k];
        // Резать парами (рама, створка, армирование — по настройке cut_pairs); pairs=0 — по одному хлысту
        $opt['pairs'] = isset($r->query['pairs']) ? $r->query['pairs'] === '1' : $def['pairs'];
        // Сначала резать из деловых остатков склада (use_remnants=0 — не использовать)
        $opt['use_remnants'] = ($r->query['use_remnants'] ?? '1') !== '0';
        // defaults — параметры по настройкам цеха: с ними сравнивают свои параметры задания
        $data = self::build($ids, $catalog, $set, $opt) + ['defaults' => $def];
        if (($r->query['format'] ?? '') === 'csv') {
            self::csv($data);
        }
        return ['data' => $data];
    }

    // Отметки на планшетах привязаны к номерам хлыстов. Для старых заданий
    // сохраняем алгоритм и порядок карт даже после сохранения настроек пилы.
    public static function patternsForOrders(array $ids): bool
    {
        if (!$ids) return false;
        $in = implode(',', array_map('intval', $ids));
        $rows = Database::pdo()->query('SELECT j.cut_opt FROM ' . Database::table('jobs') . ' j WHERE j.id IN (SELECT job_id FROM '
            . Database::table('job_orders') . " WHERE order_id IN ($in))");
        foreach ($rows as $row) {
            $opt = json_decode((string)$row['cut_opt'], true);
            if (($opt['patterns'] ?? false) !== true) return false;
        }
        return true;
    }

    /** Параметры пилы по настройкам цеха (whip 0 — длина хлыста по справочнику). */
    public static function defaults(array $set): array
    {
        [$kerfA, $trimA, $endA] = CutOptimizer::saw($set, true);
        return [
            // Алюминий — свои припуски пилы (настройки saw_kerf_alu, bar_trim_alu, bar_trim_end_alu; пусто — как ПВХ)
            'kerf_alu' => $kerfA, 'trim_alu' => $trimA, 'trim_end_alu' => $endA,
            'kerf' => (float)$set['saw_kerf'], 'trim' => (float)$set['bar_trim'], 'trim_end' => (float)($set['bar_trim_end'] ?? $set['bar_trim']),
            'kerf_reinf' => (float)($set['saw_kerf_reinf'] ?? $set['saw_kerf']), 'remnant_min' => (float)($set['remnant_min'] ?? 0), 'whip' => 0.0,
            // Главный выключатель резки парами; какие роли — решает cut_pairs (пусто — ни одной), своё — у изделия (окно «Раскрой» расчёта)
            'pairs' => true,
        ];
    }

    /**
     * Свои параметры раскроя задания (pw_jobs.cut_opt, JSON) поверх настроек: так же режут на планшетах цеха.
     * Неизвестные ключи и неверные значения пропускаются.
     */
    public static function jobOptions(array $set, ?string $raw): array
    {
        $opt = self::defaults($set);
        $own = json_decode((string)$raw, true);
        if (!is_array($own)) return $opt;
        foreach (['kerf', 'trim', 'trim_end', 'kerf_reinf', 'remnant_min', 'whip'] as $k) {
            if (isset($own[$k]) && is_numeric($own[$k]) && $own[$k] >= 0) $opt[$k] = (float)$own[$k];
        }
        if (isset($own['pairs']) && is_bool($own['pairs'])) $opt['pairs'] = $own['pairs'];
        return $opt;
    }

    private static function param(Request $r, string $k, float $default): float
    {
        return isset($r->query[$k]) && is_numeric($r->query[$k]) && $r->query[$k] >= 0 ? (float)$r->query[$k] : $default;
    }

    /**
     * $results — уже посчитанные расчёты позиций (id расчёта → результат или ошибка расчёта), например из документов задания:
     * тогда позиции не считаются второй раз и их снимки из базы не читаются. Ответ тот же.
     */
    public static function build(array $ids, Catalog $catalog, array $set, array $opt, array $results = []): array
    {
        $pdo = Database::pdo();
        $in = implode(',', $ids);
        $orders = $pdo->query('SELECT id, number FROM ' . Database::table('orders') . " WHERE id IN ($in) ORDER BY id")->fetchAll(\PDO::FETCH_KEY_PAIR);
        if (!$orders) throw new HttpException('Заказы не найдены', 404);
        $items = $pdo->query('SELECT id, order_id, position, name, quantity' . ($results ? '' : ', construction, frozen') . ' FROM ' . Database::table('calculations')
            . " WHERE order_id IN ($in) ORDER BY order_id, position, id")->fetchAll();
        $articles = array_column($pdo->query('SELECT id, system_id, sku, name, role, whip_len FROM ' . Database::table('articles'))->fetchAll(), null, 'id');

        $groups = [];   // sku (москитный профиль — sku|цвет) → артикул + отрезки
        $cloth = [];    // полотно сеток: вид полотна → куски
        $errors = [];
        $legend = [];   // маркировка → описание позиции
        foreach ($items as $it) {
            $mark = $orders[$it['order_id']] . '/' . ($it['position'] ?: $it['id']);
            $qty = max(1, (int)$it['quantity']);
            try {
                $res = $results[(int)$it['id']] ?? null;
                if ($res instanceof \Throwable) throw $res;
                if ($res === null) {
                    // Позиции нет среди готовых (добавили между запросами) — считаем как обычно
                    if ($results) {
                        $q = $pdo->prepare('SELECT construction, frozen FROM ' . Database::table('calculations') . ' WHERE id = ?');
                        $q->execute([(int)$it['id']]);
                        $it += $q->fetch() ?: ['construction' => null, 'frozen' => null];
                    }
                    $res = \App\Orders::result($it, $catalog);
                }
            } catch (\Throwable $e) {
                $errors[] = "Позиция $mark «{$it['name']}»: " . $e->getMessage();
                continue;
            }
            $legend[$mark] = $it['name'] . ' — ' . ($res['description']['size'] ?? '') . ($qty > 1 ? ", $qty шт" : '');
            // Цветное изделие: отрезки, которые ламинируются иначе (рама двери наружу, штапик снаружи, штульп) — свои хлысты
            $colored = !empty($res['lamination']['out']) || !empty($res['lamination']['in']);
            // Профиль, окрашенный в массе: белые и коричневые отрезки из одного хлыста не режутся (цвет — из строки спецификации)
            $massOf = [];
            foreach ($res['bom'] ?? [] as $b) {
                if (($b['src']['type'] ?? '') === 'article' && ($b['unit'] ?? '') === 'м' && preg_match('/\((?:цвет: )([^,()]+(?:\([^()]*\))?[^,()]*)(?:, протянутый уплотнитель)?\)$/u', (string)$b['name'], $m)) {
                    $massOf[(int)$b['src']['id']] = trim($m[1]);
                }
            }
            foreach ($res['cuts'] as $cut) {
                $a = $articles[$cut['article_id'] ?? 0] ?? ['sku' => $cut['sku'], 'name' => $cut['name'], 'role' => $cut['role'] ?? '', 'whip_len' => null];
                $stock = !empty($cut['stock_key']);
                if ($stock) {
                    $a['role'] = $cut['role'];
                    $a['name'] = $cut['name'] . ' · ' . $cut['finish'];
                    $a['whip_len'] = $cut['whip'];
                }
                $role = (string)$a['role'];
                // Своя резка изделия (окно «Раскрой» расчёта; Engine отдаёт pair_own 1 | 2) — у каждого его отрезка
                $pp = in_array($cut['pair_own'] ?? null, [1, 2], true) ? ['pp' => (int)$cut['pair_own']] : [];
                for ($k = 1; $k <= $qty; $k++) {
                    foreach (CutOptimizer::pieces($cut) as $p) {
                        // Москитный профиль — по цвету: белые и коричневые рамки не режутся из одного хлыста
                        $color = $role === 'mosq_profile' ? self::pieceColor($p) : (($cut['finish'] ?? '') ?: ($massOf[(int)($cut['article_id'] ?? 0)] ?? ''));
                        $var = $colored ? \App\Calc\Engine::lamVariant($p) : '';
                        $key = $a['sku'] . ($color !== '' ? '|' . $color : '') . ($var !== '' ? '|lam:' . $var : '');
                        if ($stock) $key .= '|' . $cut['stock_key'];
                        $minKey = CutOptimizer::pvcKey($role, ($res['system']['kind'] ?? '') === 'door', ($res['geometry']['material'] ?? '') === 'alu');
                        if (in_array($cut['pvc_min_key'] ?? '', ['pvc_min_frame','pvc_min_door_frame','pvc_min_sash','pvc_min_door_sash','pvc_min_mullion'], true)) $minKey = $cut['pvc_min_key'];
                        $minimum = CutOptimizer::tailMin($set, $minKey, (float)$opt['remnant_min']);
                        $groups[$key] ??= [
                            'sku' => $a['sku'], 'name' => $a['name'] . ($var !== '' ? ' · ' . $var : ''), 'role' => $role, 'color' => $color, 'sid' => $cut['saw_system'] ?? $a['system_id'] ?? null, 'pair_role'=>$cut['paired_like']??$role,
                            'group' => self::ROLE_GROUP[$role] ?? 'Профиль',
                            'whip' => $opt['whip'] > 0 ? $opt['whip'] : CutOptimizer::whipFor($a, $set),
                            'pieces' => [],
                        ];
                        // Общий артикул рамы двери и окна режем вместе, хвост сохраняем по более строгой норме.
                        $groups[$key]['minimum'] = max($minimum, $groups[$key]['minimum'] ?? 0);
                        $groups[$key]['pieces'][] = [
                            // Москитный профиль — всегда прямой рез (и у расчётов, зафиксированных раньше «на ус»)
                            'len' => (float)$p['len'], 'angle' => $role === 'mosq_profile' ? 90 : ($p['angle'] ?? 45), 'label' => $p['label'] ?? '',
                            'mark' => $mark . ($qty > 1 ? "#$k" : ''),
                        ] + $pp;
                    }
                }
            }
            // Полотно сеток: кусок на каждую сетку каждого экземпляра изделия, по видам полотна
            foreach (self::meshList($res, $catalog, $set) as $m) {
                if (empty($m['mesh_id']) && (string)($m['mesh'] ?? '') === '') continue; // сетка без полотна
                $ck = $m['mesh_id'] ? 'id' . $m['mesh_id'] : 'name:' . $m['mesh'];
                $cloth[$ck] ??= ['mesh_id' => $m['mesh_id'] ? (int)$m['mesh_id'] : null, 'name' => (string)$m['mesh'], 'adds' => [], 'pieces' => []];
                $cloth[$ck]['adds'][(string)(0 + $m['cloth_add'])] = true;
                for ($k = 1; $k <= $qty; $k++) {
                    $cloth[$ck]['pieces'][] = ['w' => (float)$m['cloth_w'], 'h' => (float)$m['cloth_h'], 'mark' => $mark . ($qty > 1 ? "#$k" : ''), 'label' => 'С' . ($m['n'] ?? '')];
                }
            }
        }

        $out = [];
        $patterns = self::patternsForOrders($ids);
        $remnants = [];
        $sum = ['bars' => 0, 'whip_m' => 0.0, 'used_m' => 0.0, 'remnant_m' => 0.0, 'waste_m' => 0.0, 'pieces' => 0];
        $stockRem = !empty($opt['use_remnants']) ? StockController::freeRemnants() : [];
        $fromRem = [];      // отрезки, вырезанные из деловых остатков склада
        foreach ($groups as $g) {
            // Армирование режется болгаркой — свой пропил; алюминий — свои припуски пилы (пропил и канты)
            $alu = CutOptimizer::isAlu($g['sid'] ?? null);
            $minTail = $alu ? (float)$opt['remnant_min'] : $g['minimum'];
            $kerf = $alu ? (float)($opt['kerf_alu'] ?? $opt['kerf']) : (str_starts_with((string)$g['role'], 'reinf_') ? (float)($opt['kerf_reinf'] ?? $opt['kerf']) : $opt['kerf']);
            $trim = $alu ? (float)($opt['trim_alu'] ?? $opt['trim']) : (float)$opt['trim'];
            $trimEnd = $alu ? (float)($opt['trim_end_alu'] ?? $opt['trim_end'] ?? $trim) : ($opt['trim_end'] ?? null);
            // Деловые остатки склада этого артикула: самые длинные отрезки — в подходящий остаток (по наименьшему излишку)
            $remUsed = [];
            // Москитный профиль — остатки только своего цвета (ключ sku|цвет); остальные артикулы — по sku, как раньше
            $gk = $g['sku'] . ($g['color'] !== '' ? '|' . $g['color'] : '');
            $remTag = $g['color'] !== '' ? ['name' => $g['name'] . ' · ' . $g['color'], 'color' => $g['color']] : ['name' => $g['name']];
            if (!empty($stockRem[$gk])) {
                $rems = array_map(fn($x) => $x + ['free' => $x['len'] - $trim, 'cuts' => []], $stockRem[$gk]);
                usort($g['pieces'], fn($a, $b) => $b['len'] <=> $a['len']);
                $left = [];
                foreach ($g['pieces'] as $p) {
                    $best = null;
                    foreach ($rems as $i => $x) if ($x['free'] + 1e-6 >= $p['len'] && ($best === null || $x['free'] < $rems[$best]['free'])) $best = $i;
                    if ($best === null) { $left[] = $p; continue; }
                    $rems[$best]['cuts'][] = array_diff_key($p, ['pp' => 0]);
                    $rems[$best]['free'] -= $p['len'] + $kerf;
                }
                foreach ($rems as $x) {
                    if (!$x['cuts']) continue;
                    $remUsed[] = ['id' => $x['id'], 'place'=>$x['place']??null, 'len' => $x['len'], 'pieces' => $x['cuts'], 'free' => (int)max(0, round($x['free'])),
                        'used' => round(array_sum(array_column($x['cuts'], 'len')), 1)];
                }
                $g['pieces'] = $left;
                // Взятый остаток — не предлагать другой группе того же артикула (москитный профиль другого цвета)
                $taken = array_column($remUsed, 'id');
                $stockRem[$gk] = array_values(array_filter($stockRem[$gk], fn($x) => !in_array($x['id'], $taken, true)));
            }
            if ($remUsed) $fromRem[] = ['sku' => $g['sku'], 'name' => $g['name'], 'role' => $g['role'], 'color' => $g['color'], 'bars' => $remUsed];
            // Что осталось от остатка — снова деловой остаток (если не короче минимума)
            foreach ($remUsed as $x) {
                if ($minTail <= 0 || $x['free'] < $minTail) continue;
                $rk = $gk . '|' . $x['free'];
                $remnants[$rk] ??= ['sku' => $g['sku']] + $remTag + ['len' => $x['free'], 'qty' => 0];
                $remnants[$rk]['qty']++;
            }
            if (!$g['pieces']) {
                $sum['pieces'] += array_sum(array_map(fn($x) => count($x['pieces']), $remUsed));
                continue;
            }
            // «Резать парами» у задания / страницы выключено — всё по одному хлысту (выбор изделий тоже);
            // включено — роли из настройки cut_pairs парами, а свой выбор изделия (pp у отрезка) сильнее
            $pairsOn = (bool)($opt['pairs'] ?? true);
            $toCut = $pairsOn ? $g['pieces'] : array_map(fn($p) => array_diff_key($p, ['pp' => 0]), $g['pieces']);
            $r = CutOptimizer::plan($toCut, $g['whip'], $kerf, $trim, $minTail, $pairsOn && CutOptimizer::pairedRole($set, $g['pair_role'] ?? $g['role'], $g['sid'] ?? null), $trimEnd, $patterns);
            // Деловые остатки — список на склад
            foreach ($r['bars'] as $b) {
                if (!$b['remnant']) continue;
                $rk = $gk . '|' . (int)$b['free'];
                $remnants[$rk] ??= ['sku' => $g['sku']] + $remTag + ['len' => (int)$b['free'], 'qty' => 0];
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
                // gkey — ключ группы для отметок «нарезано»: артикул, у москитного профиля — артикул|цвет
                'sku' => $g['sku'], 'gkey' => $g['sku'] . ($g['color'] !== '' ? '|' . $g['color'] : ''), 'name' => $g['name'], 'group' => $g['group'], 'role' => $g['role'], 'color' => $g['color'], 'whip' => $g['whip'],
                'remnant_min' => $minTail, 'algo' => $r['algo'], 'pieces' => count($g['pieces']), 'bars' => $bars, 'kerf' => $kerf, 'whips' => $r['whips'], 'paired' => $r['paired'],
                // Канты этого артикула (у алюминия — свои) и алюминий ли
                'trim' => $trim, 'trim_end' => $trimEnd ?? $trim, 'alu' => $alu,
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
        // Рама → створка → импост → … (внутри роли — по артикулу; цвета москитного профиля — в порядке появления)
        usort($out, [CutOptimizer::class, 'byRole']);
        usort($fromRem, [CutOptimizer::class, 'byRole']);
        $sum = array_map(fn($v) => is_float($v) ? round($v, 3) : $v, $sum);
        $sum['waste_pct'] = $sum['whip_m'] > 0 ? round($sum['waste_m'] / $sum['whip_m'] * 100, 1) : 0;
        $sum['use_pct'] = $sum['whip_m'] > 0 ? round($sum['used_m'] / $sum['whip_m'] * 100, 1) : 0;
        ksort($legend, SORT_NATURAL);

        // Полотно сеток: рулон — у полотна (roll_w, roll_len) → настройки mosq_roll_w / mosq_roll_len → 1400 × 30000 мм
        $meshCloth = [];
        foreach ($cloth as $c) {
            $row = $catalog->mosqMeshFind($c['mesh_id'], $c['name']);
            $rollW = (float)($row['roll_w'] ?? 0) ?: (float)($set['mosq_roll_w'] ?? 0) ?: 1400.0;
            $rollLen = (float)($row['roll_len'] ?? 0) ?: (float)($set['mosq_roll_len'] ?? 0) ?: 30000.0;
            $adds = array_keys($c['adds']);
            $meshCloth[] = ['mesh_id' => $row ? (int)$row['id'] : $c['mesh_id'], 'name' => $c['name'],
                'add' => count($adds) === 1 ? (float)$adds[0] : null] + MeshCloth::plan($c['pieces'], $rollW, $rollLen);
        }
        $sum['cloth_m'] = round(array_sum(array_column($meshCloth, 'len_m')), 3);

        return [
            'orders' => array_values($orders), 'order_ids' => array_keys($orders), 'items' => count($items),
            'options' => $opt, 'articles' => $out, 'summary' => $sum, 'legend' => $legend, 'errors' => $errors, 'date' => date('Y-m-d'),
            'remnants' => array_values($remnants),
            // Что режется из деловых остатков склада (id остатков — списать при сохранении раскроя)
            'from_remnants' => $fromRem,
            'remnants_used' => array_merge(...array_map(fn($g) => array_column($g['bars'], 'id'), $fromRem ?: [['bars' => []]])),
            'mesh_cloth' => $meshCloth,
        ];
    }

    /** Цвет отрезка москитного профиля: поле color, у старых расчётов — хвост подписи «Москитная рамка С1 гор. · Коричневая». */
    private static function pieceColor(array $p): string
    {
        $c = trim((string)($p['color'] ?? ''));
        if ($c === '' && preg_match('/^Москитная рамка .* · (.+)$/u', (string)($p['label'] ?? ''), $m)) $c = trim($m[1]);
        return $c;
    }

    /**
     * Сетки изделия для цеха: нарезка рамки (cut_w, cut_h, angle, deduct, sku) и кусок полотна (cloth_w, cloth_h, cloth_add).
     * У расчётов, зафиксированных до этих полей, длины и угол — из отрезков «Москитная рамка С{n} гор.|верт.» карты раскроя,
     * система и полотно — по названию в справочнике (и отключённые), припуск — системы → настройки mosq_cloth_add → 30 мм.
     */
    public static function meshList(array $res, Catalog $catalog, array $set): array
    {
        $list = $res['meshes'] ?? [];
        // Москитный профиль режут всегда прямо, под 90° — и у расчётов, зафиксированных раньше с резом «на ус»
        if (!array_filter($list, fn($m) => !isset($m['cut_w'], $m['cloth_w']))) return array_map(fn($m) => ['angle' => 90] + $m, $list);
        $cuts = [];
        foreach ($res['cuts'] ?? [] as $cut) {
            foreach (CutOptimizer::pieces($cut) as $p) {
                if (!preg_match('/^Москитная рамка С(\d+) (гор|верт)\./u', (string)($p['label'] ?? ''), $mm)) continue;
                $cuts[(int)$mm[1]][$mm[2]] ??= ['len' => (float)$p['len'], 'angle' => (int)($p['angle'] ?? 45), 'sku' => (string)($cut['sku'] ?? '')];
            }
        }
        $addSet = is_numeric($set['mosq_cloth_add'] ?? null) ? (float)$set['mosq_cloth_add'] : 30.0;
        foreach ($list as &$m) {
            if (isset($m['cut_w'], $m['cloth_w'])) continue;
            $sys = $catalog->mosqSystemFind(isset($m['sys_id']) ? (int)$m['sys_id'] : null, (string)($m['system'] ?? ''));
            $c = $cuts[(int)($m['n'] ?? 0)] ?? [];
            $w = (float)($m['w'] ?? 0);
            $h = (float)($m['h'] ?? 0);
            $ded = max(0, (float)($sys['corner_deduct'] ?? 0));
            $m['sys_id'] ??= $sys ? (int)$sys['id'] : null;
            if (!array_key_exists('mesh_id', $m)) {
                $mesh = $catalog->mosqMeshFind(null, (string)($m['mesh'] ?? ''));
                $m['mesh_id'] = $mesh ? (int)$mesh['id'] : null;
            }
            $m['sku'] ??= $c['гор']['sku'] ?? $c['верт']['sku'] ?? '';
            $m['angle'] = 90;
            $m['cut_w'] ??= $c['гор']['len'] ?? round(max(50, $w - 2 * $ded), 1);
            $m['cut_h'] ??= $c['верт']['len'] ?? round(max(50, $h - 2 * $ded), 1);
            $m['deduct'] ??= max(0.0, round(($w - $m['cut_w']) / 2, 1));
            $m['cloth_add'] ??= max(0.0, is_numeric($sys['cloth_add'] ?? null) ? (float)$sys['cloth_add'] : $addSet);
            $m['cloth_w'] ??= round($w + 2 * $m['cloth_add']);
            $m['cloth_h'] ??= round($h + 2 * $m['cloth_add']);
        }
        unset($m);
        return $list;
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
            . ", кант {$d['options']['trim']}/{$d['options']['trim_end']} мм, пила {$d['options']['kerf']} мм, болгарка {$d['options']['kerf_reinf']} мм"
            . (array_filter(array_column($d['articles'], 'alu')) ? ", алюминий: кант {$d['options']['trim_alu']}/{$d['options']['trim_end_alu']} мм, пила {$d['options']['kerf_alu']} мм" : '')]), ';');
        fputcsv($out, \App\Csv::safe(['Артикул', 'Наименование', 'Хлыст №', 'Длина хлыста', 'Отрезок №', 'Длина, мм', 'Угол', 'Элемент', 'Заказ/позиция', 'Остаток хлыста, мм', 'Деловой остаток']), ';');
        foreach ($d['articles'] as $a) {
            foreach ($a['bars'] as $b) {
                foreach ($b['pieces'] as $i => $p) {
                    fputcsv($out, \App\Csv::safe([$a['sku'], $a['name'] . (($a['color'] ?? '') !== '' ? ' · ' . $a['color'] : ''), $b['n'], $a['whip'], $i + 1, $num($p['len']), $p['angle'] === 'V' ? 'V' : implode('/', array_map(fn($v) => $v . '°', explode('/', (string)$p['angle']))),
                        $p['label'], $p['mark'], $i === count($b['pieces']) - 1 ? $b['free'] : '', $i === count($b['pieces']) - 1 && $b['remnant'] ? 'да' : '']), ';');
                }
            }
        }
        // Полотно сеток: строка на кусок (ряд — поперечный рез рулона; x — от края рулона, y — от начала ряда)
        if (!empty($d['mesh_cloth'])) {
            fputcsv($out, [], ';');
            fputcsv($out, \App\Csv::safe(['Полотно', 'Рулон, мм', 'Рулон №', 'Ряд №', 'Длина ряда, мм', 'Кусок (поперёк × вдоль), мм', 'Повёрнут', 'Сетка', 'Заказ/позиция', 'От края, мм', 'От начала ряда, мм']), ';');
            foreach ($d['mesh_cloth'] as $c) {
                foreach ($c['rows'] as $row) {
                    foreach ($row['pieces'] as $p) {
                        fputcsv($out, \App\Csv::safe([$c['name'], $num($c['roll_w']), $row['roll'], $row['n'], $num($row['len']), $num($p['w']) . '×' . $num($p['h']),
                            $p['rot'] ? 'да' : '', $p['label'], $p['mark'], $num($p['x']), $num($p['y'])]), ';');
                    }
                }
                foreach ($c['oversize'] as $o) fputcsv($out, \App\Csv::safe([$c['name'], $num($c['roll_w']), '', '', '', $o, '', '', '', '', '']), ';');
            }
        }
        fclose($out);
        exit;
    }
}
