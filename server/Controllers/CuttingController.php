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
        foreach (['kerf', 'trim', 'trim_end', 'kerf_reinf', 'remnant_min', 'whip', 'tail_from', 'tail_to', 'sizes_max'] as $k) $opt[$k] = self::param($r, $k, $def[$k]);
        $lengths = self::lengths($r);
        // Алюминий — свои припуски пилы, из настроек (на экране не меняются)
        foreach (['kerf_alu', 'trim_alu', 'trim_end_alu'] as $k) $opt[$k] = $def[$k];
        // Резать парами (рама, створка, армирование — по настройке cut_pairs); pairs=0 — по одному хлысту
        $opt['pairs'] = isset($r->query['pairs']) ? $r->query['pairs'] === '1' : $def['pairs'];
        // Сначала резать из деловых остатков склада (use_remnants=0 — не использовать)
        $opt['use_remnants'] = ($r->query['use_remnants'] ?? '1') !== '0';
        // defaults — параметры по настройкам цеха: с ними сравнивают свои параметры задания
        $data = self::build($ids, $catalog, $set, $opt, [], $lengths) + ['defaults' => $def];
        if (($r->query['format'] ?? '') === 'csv') {
            self::csv($data);
        }
        return ['data' => $data];
    }

    // Отметки на планшетах привязаны к номерам хлыстов. Для старых заданий
    // сохраняем алгоритм и порядок карт даже после сохранения настроек пилы.
    public static function patternsForOrders(array $ids, ?bool &$batch = null): bool
    {
        $batch = count(array_unique($ids)) > 1;
        if (!$ids) return false;
        $in = implode(',', array_map('intval', $ids));
        $rows = Database::pdo()->query('SELECT j.cut_opt FROM ' . Database::table('jobs') . ' j WHERE j.id IN (SELECT job_id FROM '
            . Database::table('job_orders') . " WHERE order_id IN ($in))");
        foreach ($rows as $row) {
            $opt = json_decode((string)$row['cut_opt'], true);
            if (($opt['batch_cut'] ?? false) !== true) $batch = false;
            if (($opt['patterns'] ?? false) !== true) { $batch = false; return false; }
        }
        return true;
    }

    /**
     * Резать ли профиль разного цвета ламинации из отдельных хлыстов: да — у заказов без задания и у заданий, созданных
     * с признаком lam_split (версия 373 и новее). У прежних заданий карта та же: к номерам хлыстов привязаны отметки цеха.
     */
    public static function lamSplitForOrders(array $ids): bool
    {
        if (!$ids) return false;
        $rows = Database::pdo()->query('SELECT j.cut_opt FROM ' . Database::table('jobs') . ' j WHERE j.id IN (SELECT job_id FROM '
            . Database::table('job_orders') . ' WHERE order_id IN (' . implode(',', array_map('intval', $ids)) . '))');
        foreach ($rows as $row) {
            if ((json_decode((string)$row['cut_opt'], true)['lam_split'] ?? false) !== true) return false;
        }
        return true;
    }

    /**
     * Цвет ламинации отрезка — для карты, остатков и закупки: «Золотой дуб», «Золотой дуб снаружи», «Орех снаружи / Дуб изнутри».
     * '' — отрезок не ламинируется. Стороны разные, а профиль стоит не как у окна (дверь наружу, штульп) — с пометкой:
     * такой остаток к обычному не подходит. Не длиннее 60 знаков (поле остатка на складе).
     */
    public static function lamColor(array $lam, array $p): string
    {
        $l = $p['lam'] ?? null;
        $out = $l === 'both' || $l === 'out' ? ($lam['out'] ?? null) : null;
        $in = $l === 'both' || $l === 'in' ? ($lam['in'] ?? null) : null;
        if (!$out && !$in) return '';
        if ($out && $in && (int)$out['id'] === (int)$in['id']) $c = (string)$out['name'];
        else {
            $c = implode(' / ', array_filter([$out ? $out['name'] . ' снаружи' : '', $in ? $in['name'] . ' изнутри' : '']));
            if (($p['why'] ?? '') === 'door_out') $c .= ' · дверь наружу';
            elseif (isset(\App\Calc\Engine::LAM_NAMES[$p['face'] ?? ''])) $c .= ' · ' . \App\Calc\Engine::LAM_NAMES[$p['face']];
        }
        return mb_strlen($c) <= 60 ? $c : mb_substr($c, 0, 53) . '~' . substr(md5($c), 0, 6);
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
            // Пожелания к карте (CutOptimizer::rule): 0 — не заданы, карта обычная
            'tail_from' => 0.0, 'tail_to' => 0.0, 'sizes_max' => 0.0,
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
        foreach (['kerf', 'trim', 'trim_end', 'kerf_reinf', 'remnant_min', 'whip', 'tail_from', 'tail_to', 'sizes_max'] as $k) {
            if (isset($own[$k]) && is_numeric($own[$k]) && $own[$k] >= 0) $opt[$k] = (float)$own[$k];
        }
        if (isset($own['pairs']) && is_bool($own['pairs'])) $opt['pairs'] = $own['pairs'];
        return $opt;
    }

    /** Длины хлыста для подбора: len_from…len_to с шагом len_step, мм. Не заданы — пусто. */
    private static function lengths(Request $r): array
    {
        if (!isset($r->query['len_from']) && !isset($r->query['len_to'])) return [];
        [$from, $to, $step] = [self::param($r, 'len_from', 0), self::param($r, 'len_to', 0), self::param($r, 'len_step', 100)];
        if ($from < 1000 || $to > 12000 || $to < $from || $step < 10) throw new HttpException('Подбор длины: от 1000 до 12000 мм, шаг от 10 мм', 422);
        if (($to - $from) / $step > 60) throw new HttpException('Слишком много вариантов длины: увеличьте шаг', 422);
        return range($from, $to, $step);
    }

    private static function param(Request $r, string $k, float $default): float
    {
        return isset($r->query[$k]) && is_numeric($r->query[$k]) && $r->query[$k] >= 0 ? (float)$r->query[$k] : $default;
    }

    /**
     * $results — уже посчитанные расчёты позиций (id расчёта → результат или ошибка расчёта), например из документов задания:
     * тогда позиции не считаются второй раз и их снимки из базы не читаются. Ответ тот же.
     */
    public static function build(array $ids, Catalog $catalog, array $set, array $opt, array $results = [], array $lengths = []): array
    {
        $rule = CutOptimizer::rule($opt);
        $until = microtime(true) + 15;
        $partial = false;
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
        $orderByMark = [];
        $legend = [];   // маркировка → описание позиции
        $lamSplit = self::lamSplitForOrders($ids);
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
                        if ($lamSplit && $colored && ($lc = self::lamColor($res['lamination'], $p)) !== '') $color = $color !== '' ? mb_substr($color, 0, 28) . ' · ' . mb_substr($lc, 0, 29) : $lc;
                        $var = $colored ? \App\Calc\Engine::lamVariant($p) : '';
                        $key = $a['sku'] . ($color !== '' ? '|' . $color : '') . ($var !== '' ? '|lam:' . $var : '');
                        if ($stock) $key .= '|' . $cut['stock_key'];
                        $minKey = CutOptimizer::pvcKey($role, ($res['system']['kind'] ?? '') === 'door', ($res['geometry']['material'] ?? '') === 'alu');
                        if (in_array($cut['pvc_min_key'] ?? '', ['pvc_min_frame','pvc_min_door_frame','pvc_min_sash','pvc_min_door_sash','pvc_min_mullion'], true)) $minKey = $cut['pvc_min_key'];
                        $minimum = CutOptimizer::tailMin($set, $minKey, (float)$opt['remnant_min']);
                        $groups[$key] ??= [
                            'sku' => $a['sku'], 'name' => $a['name'] . ($var !== '' ? ' · ' . $var : ''), 'role' => $role, 'color' => $color, 'var' => $lamSplit ? $var : '', 'sid' => $cut['saw_system'] ?? $a['system_id'] ?? null, 'pair_role'=>$cut['paired_like']??$role,
                            'group' => self::ROLE_GROUP[$role] ?? 'Профиль',
                            'whip' => $opt['whip'] > 0 ? $opt['whip'] : CutOptimizer::whipFor($a, $set),
                            'pieces' => [],
                        ];
                        // Общий артикул рамы двери и окна режем вместе, хвост сохраняем по более строгой норме.
                        $groups[$key]['minimum'] = max($minimum, $groups[$key]['minimum'] ?? 0);
                        $pieceMark = $mark . ($qty > 1 ? "#$k" : '');
                        $oid = (int)$it['order_id'];
                        $orderByMark[$pieceMark] = array_key_exists($pieceMark, $orderByMark) && $orderByMark[$pieceMark] !== $oid ? null : $oid;
                        $groups[$key]['pieces'][] = [
                            // Москитный профиль — всегда прямой рез (и у расчётов, зафиксированных раньше «на ус»)
                            'len' => (float)$p['len'], 'angle' => $role === 'mosq_profile' ? 90 : ($p['angle'] ?? 45), 'label' => $p['label'] ?? '',
                            'mark' => $pieceMark,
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
        $patterns = self::patternsForOrders($ids, $batch);
        $delta = $deltaMm = $compared = 0;
        $complete = !$errors;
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
            $stockPlan=null;
            $pairsOn = (bool)($opt['pairs'] ?? true);
            $paired=$pairsOn && CutOptimizer::pairedRole($set, $g['pair_role'] ?? $g['role'], $g['sid'] ?? null);
            // Москитный профиль — остатки только своего цвета (ключ sku|цвет); остальные артикулы — по sku, как раньше
            $gk = $g['sku'] . ($g['color'] !== '' ? '|' . $g['color'] : '');
            $remTag = $g['color'] !== '' ? ['name' => $g['name'] . ' · ' . $g['color'], 'color' => $g['color']] : ['name' => $g['name']];
            if (!empty($stockRem[$gk])) {
                $stockPlan=CutOptimizer::fromStock($g['pieces'],$stockRem[$gk],$g['whip'],$kerf,$trim,$minTail,$paired,$trimEnd,$patterns,$pairsOn,$rule);
                $remUsed=$stockPlan['used'];
                $g['pieces']=$stockPlan['left'];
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
            $sum['pieces'] += array_sum(array_map(fn($x) => count($x['pieces']), $remUsed));
            if (!$g['pieces']) continue;
            // «Резать парами» у задания / страницы выключено — всё по одному хлысту (выбор изделий тоже);
            // включено — роли из настройки cut_pairs парами, а свой выбор изделия (pp у отрезка) сильнее
            $toCut = $pairsOn ? $g['pieces'] : array_map(fn($p) => array_diff_key($p, ['pp' => 0]), $g['pieces']);
            $r = $stockPlan['plan'] ?? CutOptimizer::plan($toCut, $g['whip'], $kerf, $trim, $minTail, $paired, $trimEnd, $patterns, $rule);
            if ($batch) {
                $r = CutOptimizer::batch($r, $toCut, $orderByMark, $g['whip'], $kerf, $trim, $minTail, $paired, $trimEnd, $rule);
                if ($r['oversize']) $complete = false;
                if (isset($r['batch'])) {
                    $compared++;
                    $delta += $r['batch']['delta'];
                    $deltaMm += $r['batch']['delta'] * $g['whip'];
                }
            }
            // Подбор длины хлыста: те же отрезки на хлыстах другой длины
            $variants = [];
            foreach ($lengths as $len) {
                if (microtime(true) > $until) { $partial = true; break; }
                $v = CutOptimizer::plan($toCut, $len, $kerf, $trim, $minTail, $paired, $trimEnd, $patterns, $rule);
                if ($v['oversize']) continue;
                $m = $v['whips'] * $len / 1000;
                $net = array_sum(array_map(fn($b) => ($b['used'] + ($b['remnant'] ? $b['free'] : 0)) * $b['count'], $v['bars'])) / 1000;
                $variants[] = ['len' => $len, 'whips' => $v['whips'], 'm' => round($m, 2), 'waste_pct' => $m > 0 ? round(max(0, $m - $net) / $m * 100, 1) : 0];
            }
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
                // gkey — ключ группы для отметок «нарезано»: артикул, у цветного профиля — артикул|цвет (и как ламинируется, если не как у окна)
                'sku' => $g['sku'], 'gkey' => $g['sku'] . ($g['color'] !== '' ? '|' . $g['color'] : '') . ($g['var'] !== '' ? '|' . $g['var'] : ''), 'name' => $g['name'], 'group' => $g['group'], 'role' => $g['role'], 'color' => $g['color'], 'whip' => $g['whip'],
                'remnant_min' => $minTail, 'algo' => $r['algo'], 'pieces' => count($g['pieces']), 'bars' => $bars, 'kerf' => $kerf, 'whips' => $r['whips'], 'paired' => $r['paired'],
                // Канты этого артикула (у алюминия — свои) и алюминий ли
                'trim' => $trim, 'trim_end' => $trimEnd ?? $trim, 'alu' => $alu,
                'lengths' => $variants, 'batch' => $r['batch'] ?? null,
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
            'batch' => $compared && $complete ? ['separate'=>$sum['bars'] + $delta, 'delta'=>$delta, 'metres'=>round($deltaMm / 1000, 3)] : null,
            'orders' => array_values($orders), 'order_ids' => array_keys($orders), 'items' => count($items),
            'options' => $opt, 'articles' => $out, 'summary' => $sum, 'legend' => $legend, 'errors' => $errors, 'date' => date('Y-m-d'),
            'remnants' => array_values($remnants),
            // Что режется из деловых остатков склада (id остатков — списать при сохранении раскроя)
            'from_remnants' => $fromRem,
            'stock_pieces'=>array_sum(array_map(fn($g)=>array_sum(array_map(fn($b)=>count($b['pieces']),$g['bars'])),$fromRem)),
            'stock_net_m'=>round(array_sum(array_map(fn($g)=>array_sum(array_column($g['bars'],'used')),$fromRem))/1000,3),
            'remnants_used' => array_merge(...array_map(fn($g) => array_column($g['bars'], 'id'), $fromRem ?: [['bars' => []]])),
            'mesh_cloth' => $meshCloth,
            // Подбор длины не успел проверить все варианты
            'lengths_partial' => $partial,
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
