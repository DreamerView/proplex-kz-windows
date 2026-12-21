<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Auth;
use App\Database;
use App\Request;
use App\Calc\Catalog;

/**
 * Спецификация материалов заказа — лист на оплату и получение материалов со склада (как «Спецификация материалов» RasKon).
 *
 * Материалы всех изделий заказа (с количеством изделий) по группам расчёта: профиль, армирование, уплотнитель,
 * стеклопакеты, крепёж, фурнитура, комплектующие; работы и монтаж не входят. Профиль, который режется
 * (есть отрезки в раскрое), — целыми хлыстами по раскрою всего заказа: склад отпускает хлыстами, отрезки не продаёт;
 * остатки уходят вместе с хлыстом. Цена — по справочнику (как в расчёте), масса — по массе погонного метра.
 * Без права «себестоимость» цен и сумм нет.
 */
final class MaterialsController
{
    /** GET /orders/{id}/materials */
    public static function order(Request $r, array $p): array
    {
        $o = CrmController::head((int)$p['id']);
        $pdo = Database::pdo();
        $catalog = new Catalog();
        $set = $catalog->settings();
        $s = $pdo->prepare('SELECT id, order_id, position, name, quantity, construction, frozen FROM ' . Database::table('calculations')
            . ' WHERE order_id = ? ORDER BY position, id');
        $s->execute([(int)$o['id']]);
        $items = $s->fetchAll();

        $rows = [];      // ключ строки расчёта → строка спецификации
        $perOrder = [];  // строки «на заказ» (count = order) — наибольшее, не сумма
        $results = [];
        $errors = [];
        $designs = $drawing = [];
        $area = 0.0;
        foreach ($items as $it) {
            $mark = $o['number'] . '/' . ($it['position'] ?: $it['id']);
            $qty = max(1, (int)$it['quantity']);
            try {
                $res = $results[(int)$it['id']] = \App\Orders::result($it, $catalog);
            } catch (\Throwable $e) {
                $results[(int)$it['id']] = $e;
                $errors[] = "Позиция $mark «{$it['name']}»: " . $e->getMessage();
                continue;
            }
            $profiles = $hardware = [];
            foreach ($res['cuts']??[] as $cu) {
                $sku = trim((string)($cu['sku']??''));
                $titles = ['frame'=>'Рама','mullion'=>'Импост','sash'=>'Створка','sash_out'=>'Створка наружу','bead'=>'Штапик','threshold'=>'Порог','fac_press'=>'Прижим','fac_cap'=>'Крышка'];
                if (str_starts_with($sku,'MQ-MK50')) $titles=['frame'=>'Стойка','mullion'=>'Ригель']+$titles;
                if (in_array($sku,['XJ-65K05','XJ-75K05','4512','CS45.10','CS45.11'],true)) $titles['addon']='Разворотный профиль';
                if ($sku==='CS45.13') $titles['kit']='Адаптер порога';
            if (str_starts_with($sku,'GF50.')) $titles=['frame'=>'Стойка','mullion'=>'Ригель','bead'=>'Опора','kit'=>'Закладная']+$titles;
                if ($sku!=='' && isset($titles[$cu['role']])) $profiles[$sku]=['role'=>$titles[$cu['role']],'sku'=>$sku,'name'=>$cu['name']??$sku,'dims'=>$cu['dims']??'','kg_m'=>$cu['kg_m']??0];
            }
            foreach ($res['bom'] as $b) if ($b['group']==='Фурнитура') $hardware[$b['name']]=$b['name'];
            $drawing[(int)$it['id']]=['profiles'=>array_values($profiles),'hardware'=>array_values($hardware)];
            $designs[] = ['mark' => $mark, 'name' => $it['name'], 'qty' => $qty, 'size' => $res['description']['size'] ?? ''];
            $area += (float)($res['totals']['area_m2'] ?? 0) * $qty;
            foreach ($res['bom'] as $b) {
                if (str_starts_with((string)$b['group'], 'Работа') || ($b['group'] ?? '') === 'Монтаж: услуги') continue;
                if (($b['count'] ?? 'item') === 'none') continue;
                $k = (string)($b['key'] ?? ($b['group'] . '|' . $b['sku'] . '|' . $b['name']));
                if (!empty($b['dora_name']) && trim($b['sku'])!=='') {
                    $b['name']=$b['dora_name'];
                    $k=json_encode([$b['group'],$b['sku'],$b['name'],$b['unit'],$b['price'],$b['count']??'item',$b['pack_qty']??0,!empty($b['provisional'])],JSON_THROW_ON_ERROR);
                }
                $rows[$k] ??= ['provisional'=>!empty($b['provisional']), 'group' => $b['group'], 'order' => (int)($b['order'] ?? 99), 'sku' => (string)$b['sku'], 'name' => $b['name'],
                    'unit' => $b['unit'], 'price' => (float)$b['price'], 'qty' => 0.0,
                    'article_id' => ($b['src']['type'] ?? '') === 'article' ? (int)$b['src']['id'] : null];
                if (($b['count'] ?? 'item') === 'order') $perOrder[$k] = max($perOrder[$k] ?? 0, (float)$b['qty']);
                else $rows[$k]['qty'] += (float)$b['qty'] * $qty;
            }
        }
        foreach ($perOrder as $k => $v) $rows[$k]['qty'] += $v;

        // Профиль целыми хлыстами: раскрой всего заказа (без деловых остатков склада)
        $whips = [];
        if ($items) {
            $cut = CuttingController::build([(int)$o['id']], $catalog, $set, CuttingController::defaults($set), $results);
            foreach ($cut['articles'] as $a) {
                $w = $whips[$a['sku']] ?? ['whips' => 0, 'whip' => (float)$a['whip'], 'lens' => []];
                $w['whips'] += (int)$a['whips'];
                $w['lens'][(string)(float)$a['whip']] = ($w['lens'][(string)(float)$a['whip']] ?? 0) + (int)$a['whips'];
                $whips[$a['sku']] = $w;
            }
        }
        $weights = $pdo->query('SELECT id, weight_kg_m FROM ' . Database::table('articles') . ' WHERE weight_kg_m IS NOT NULL')->fetchAll(\PDO::FETCH_KEY_PAIR);
        $out = [];
        $seen = [];
        foreach ($rows as $row) {
            if ($row['qty'] <= 0) continue;
            $line = $row + ['net' => null, 'whips' => null, 'whip_len' => null];
            // Строка профиля (метры) с хлыстами в раскрое: количество — хлысты × длина; один артикул в нескольких
            // строках расчёта (цвета, ламинация) — хлысты на первую строку, остальные не повторяют их
            if ($row['unit'] === 'м' && isset($whips[$row['sku']]) && !isset($seen[$row['sku']])) {
                $w = $whips[$row['sku']];
                $seen[$row['sku']] = true;
                $line['net'] = round($row['qty'], 3);
                $line['whips'] = $w['whips'];
                $line['whip_len'] = count($w['lens']) === 1 ? (float)array_key_first($w['lens']) : null;
                $line['qty'] = round(array_sum(array_map(fn($len, $n) => (float)$len * $n, array_keys($w['lens']), $w['lens'])) / 1000, 3);
            } elseif ($row['unit'] === 'м' && isset($whips[$row['sku']])) {
                continue;
            }
            $line['qty'] = in_array($row['unit'], ['шт', 'компл'], true) ? ceil(round($line['qty'], 3)) : round($line['qty'], 3);
            $kgM = $row['article_id'] && $row['unit'] === 'м' && isset($weights[$row['article_id']]) ? (float)$weights[$row['article_id']] : null;
            $line['kg'] = $kgM !== null ? round($kgM * $line['qty'], 3) : null;
            $line['sum'] = round($line['qty'] * $row['price'], 2);
            unset($line['article_id']);
            $out[] = $line;
        }
        usort($out, fn($a, $b) => [$a['order'], $a['group'], $a['sku'], $a['name']] <=> [$b['order'], $b['group'], $b['sku'], $b['name']]);
        if (!Auth::can('cost')) $out = array_map(fn($l) => ['price' => null, 'sum' => null] + $l, $out);

        $c = null;
        if (!empty($o['client_id'])) {
            $q = $pdo->prepare('SELECT name, phone, address FROM ' . Database::table('clients') . ' WHERE id = ?');
            $q->execute([(int)$o['client_id']]);
            $c = $q->fetch() ?: null;
        }
        $company = $pdo->query('SELECT skey, value FROM ' . Database::table('settings') . " WHERE skey IN ('company_name', 'company_phone', 'currency')")
            ->fetchAll(\PDO::FETCH_KEY_PAIR);
        return ['data' => [
            'order' => ['id' => (int)$o['id'], 'number' => $o['number'], 'created_at' => $o['created_at'] ?? null, 'object_address' => $o['object_address'] ?? null],
            'client' => $c, 'company' => ['name' => $company['company_name'] ?? '', 'phone' => $company['company_phone'] ?? ''],
            'currency' => $company['currency'] ?? '₸', 'prices' => Auth::can('cost'),
            'drawing'=>$drawing, 'designs' => $designs, 'area' => round($area, 3), 'lines' => $out, 'errors' => $errors, 'printed_at' => date('Y-m-d H:i'),
        ]];
    }
}
