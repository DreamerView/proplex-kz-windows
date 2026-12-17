<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Calc\Catalog;
use App\Calc\GlassSpec;
use App\Database;
use App\HttpException;
use App\Request;

/**
 * Раскрой стекла: стёкла стеклопакетов выбранных заказов, разложенные по видам стекла (код из формулы:
 * «4», «4i», «4бронза», «3.3.1»). Раскладку по листам считает страница (client/js/glassCut.js) — так можно
 * добавлять стёкла вручную и менять форматы листов без запросов к серверу.
 * Каждое стекло помечено: заказ/позиция[#экземпляр], ячейка (С1 — створка, «глух.» — глухая часть), место в пакете.
 */
final class GlassCutController
{
    public static function show(Request $r): array
    {
        $ids = array_values(array_filter(array_map('intval', explode(',', (string)($r->query['orders'] ?? '')))));
        $catalog = new Catalog();
        $opt = self::options($catalog->settings());
        // Вычет на этот раскрой (пусто — из настроек)
        if (isset($r->query['deduct']) && is_numeric($r->query['deduct']) && (float)$r->query['deduct'] >= 0) $opt['deduct'] = min(50.0, (float)$r->query['deduct']);
        $data = $ids ? self::build($ids, $catalog, $opt['deduct'], $opt['temper_one'] === 'наружное')
            : ['orders' => [], 'order_ids' => [], 'items' => 0, 'groups' => [], 'legend' => [], 'errors' => [], 'skipped' => ['panels' => 0, 'shaped' => 0, 'tempered' => 0]];
        return ['data' => $data + ['options' => $opt, 'date' => date('Y-m-d')]];
    }

    /** Только параметры — карте раскроя в «Заполнениях» быстрого расчёта (тем, кто считает, а раскрой не видит). */
    public static function settings(): array
    {
        return ['data' => ['options' => self::options((new Catalog())->settings())]];
    }

    /** Параметры раскроя стекла из настроек (страница раскроя и планшет участка «Резка стекла»). */
    public static function options(array $set): array
    {
        return [
            'trim' => self::num($set['glass_cut_trim'] ?? 10),
            'gap' => self::num($set['glass_cut_gap'] ?? 0),
            'remnant_min' => self::num($set['glass_remnant_min'] ?? 300),
            'deduct' => self::num($set['glass_pane_deduct'] ?? 0),
            // «Закалка одного стекла»: какое стекло пакета закаляют — наружное или внутреннее
            'temper_one' => self::outer($set['glass_temper_one'] ?? '') ? 'наружное' : 'внутреннее',
        ];
    }

    /** Заказы для выбора — тем, кто видит раскрой (список закупки им недоступен). */
    public static function candidates(): array
    {
        return PurchaseController::candidates();
    }

    private static function num(mixed $v): float
    {
        return is_numeric($v) && (float)$v >= 0 ? (float)$v : 0.0;
    }

    /** Настройка «какое стекло закаляют»: «наружное» / outer — наружное, иначе — внутреннее. */
    private static function outer(mixed $v): bool
    {
        $v = mb_strtolower(trim((string)$v));
        return str_starts_with($v, 'нар') || str_starts_with($v, 'out');
    }

    /**
     * Закалка по опциям стеклопакета: 'all' — все стёкла, 'one' — одно; опция без кода приходит названием.
     * Как на чертеже (optIcons.js): tempered2 или «закалка всех / обоих / двух» — все, иначе tempered* или «закал…» — одно.
     */
    private static function temper(array $opts): ?string
    {
        $one = false;
        foreach ($opts as $o) {
            $o = mb_strtolower(trim((string)$o));
            if ($o === 'tempered2' || (preg_match('/закал|калён|кален/u', $o) && preg_match('/всех|оба|обоих|двух/u', $o))) return 'all';
            if (str_starts_with($o, 'tempered') || preg_match('/закал|калён|кален/u', $o)) $one = true;
        }
        return $one ? 'one' : null;
    }

    /**
     * Стёкла заказов по видам. Стекло = размер стеклопакета − 2 × deduct. Панели не режутся (пропускаются),
     * фигурные — прямоугольником по габариту (дальше — по шаблону), закалённые — режутся до закалки.
     * «Закалка одного стекла» помечает одно стекло пакета — наружное или внутреннее ($temperOuter, настройка glass_temper_one).
     */
    public static function build(array $ids, Catalog $catalog, float $deduct = 0, bool $temperOuter = false): array
    {
        $groups = [];
        $errors = [];
        $skipped = ['panels' => 0, 'shaped' => 0, 'tempered' => 0];
        $src = self::eachFill($ids, $catalog, $errors, function (array $g, array $at) use (&$groups, &$errors, &$skipped, $deduct, $temperOuter) {
            ['mark' => $mark, 'qty' => $qty, 'marks' => $marks] = $at;
            if (($g['kind'] ?? 'glass') === 'panel') { $skipped['panels'] += $qty; return; }
            $panes = GlassSpec::panes((string)$g['formula'], (string)($g['kind'] ?? 'glass'));
            if (!$panes) {
                $errors["f:$mark:{$g['formula']}"] = "Позиция $mark: в формуле «{$g['formula']}» стёкла не распознаны — в раскрой не вошли (впишите их вручную)";
                return;
            }
            $temper = self::temper(array_map('strval', $g['opts'] ?? []));
            $shape = !empty($g['shape']) ? ((string)($g['shape_note'] ?? '') ?: 'фигурное') : null;
            if ($shape) $skipped['shaped'] += $qty;
            if ($temper) $skipped['tempered'] += $qty;
            $w = (int)round((float)$g['w'] - 2 * $deduct);
            $h = (int)round((float)$g['h'] - 2 * $deduct);
            if ($w <= 0 || $h <= 0) { $errors[] = "Позиция $mark: стекло {$g['w']}×{$g['h']} меньше вычета"; return; }
            $n = count($panes);
            // Закалка одного стекла: наружное или внутреннее (если в формуле уже есть закалённое — оно и есть)
            $hasZak = (bool)array_filter($panes, fn($p) => $p['tempered']);
            $oneAt = $temper === 'one' && !$hasZak ? ($temperOuter ? 0 : $n - 1) : -1;
            foreach ($panes as $k => $p) {
                $pos = $n === 1 ? 'одинарное' : ($k === 0 ? 'наружное' : ($k === $n - 1 ? 'внутреннее' : 'среднее'));
                $groups[$p['code']] ??= ['code' => $p['code'], 'label' => $p['label'], 'mm' => $p['mm'], 'triplex' => $p['triplex'],
                    'pattern' => $p['pattern'], 'tempered' => $p['tempered'], 'pieces' => []];
                $groups[$p['code']]['pieces'][] = [
                    'w' => $w, 'h' => $h, 'qty' => $qty, 'marks' => $marks,
                    'label' => $at['where'] . ($at['parts'] > 1 ? '.' . $at['part'] : '') . ' · ' . $g['formula'] . ' · ' . $pos,
                    'shape' => $shape, 'temper' => $p['tempered'] || $temper === 'all' ? 'all' : ($k === $oneAt ? 'one' : null),
                ];
            }
        });
        // Виды стекла: по толщине, затем по коду
        $groups = array_values($groups);
        usort($groups, fn($a, $b) => [$a['mm'], $a['code']] <=> [$b['mm'], $b['code']]);
        $legend = $src['legend'];
        ksort($legend, SORT_NATURAL);
        return [
            'orders' => array_values($src['orders']), 'order_ids' => array_keys($src['orders']), 'items' => $src['items'],
            'groups' => $groups, 'legend' => $legend, 'errors' => array_values($errors), 'skipped' => $skipped,
        ];
    }

    /**
     * Заполнения заказов — общий обход для раскроя стекла и спейсера: заказ → позиции → Orders::result() → ячейки → заполнения.
     * На каждое заполнение — $each($glass, $at) (см. fillsOf). Ошибки расчёта позиций — в $errors (туда же может писать и $each).
     * @return array{orders: array<int,string>, items: int, legend: array<string,string>} заказы (id → номер), число позиций, легенда «заказ/позиция → изделие»
     */
    public static function eachFill(array $ids, Catalog $catalog, array &$errors, callable $each): array
    {
        $pdo = Database::pdo();
        $in = implode(',', array_map('intval', $ids));
        $orders = $pdo->query('SELECT id, number FROM ' . Database::table('orders') . " WHERE id IN ($in) ORDER BY id")->fetchAll(\PDO::FETCH_KEY_PAIR);
        if (!$orders) throw new HttpException('Заказы не найдены', 404);
        $items = $pdo->query('SELECT id, order_id, position, name, quantity, construction, frozen FROM ' . Database::table('calculations')
            . " WHERE order_id IN ($in) ORDER BY order_id, position, id")->fetchAll();
        $legend = [];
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
            self::fillsOf($res, (string)$orders[$it['order_id']], $mark, $qty, $each);
        }
        return ['orders' => $orders, 'items' => count($items), 'legend' => $legend];
    }

    /**
     * Заполнения одного расчёта (результат Orders::result): $each($glass, $at), где $at — order (номер заказа), mark (заказ/позиция),
     * qty, marks (по экземплярам: «заказ/позиция#k»), where (С1 — створка, Д1 — дверь, «глух.»), part (номер заполнения в ячейке с 1), parts (их в ячейке).
     */
    public static function fillsOf(array $res, string $order, string $mark, int $qty, callable $each): void
    {
        $marks = array_map(fn($k) => $mark . ($qty > 1 ? "#$k" : ''), range(1, $qty));
        foreach ($res['geometry']['cells'] ?? [] as $cell) {
            $parts = $cell['parts'] ?? [];
            $where = !empty($cell['sash']) ? (str_starts_with((string)($cell['type'] ?? ''), 'door') ? 'Д' : 'С') . ($cell['sash']['n'] ?? '') : 'глух.';
            foreach ($parts as $pi => $part) {
                $g = $part['glass'] ?? null;
                if (!$g) continue;
                $each($g, ['order' => $order, 'mark' => $mark, 'qty' => $qty, 'marks' => $marks, 'where' => $where, 'part' => $pi + 1, 'parts' => count($parts)]);
            }
        }
    }
}
