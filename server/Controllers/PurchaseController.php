<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Calc\Catalog;
use App\Calc\CutOptimizer;
use App\Calc\Engine;
use App\Calc\SpacerCut;
use App\Database;
use App\HttpException;
use App\Request;

/**
 * Заказы поставщикам: сводная потребность по одному или нескольким заказам,
 * разбитая по поставщикам и группам (профиль, армирование, фурнитура, комплектующие…),
 * профиль — в хлыстах по групповому раскрою, стеклопакеты — списком по размерам.
 */
final class PurchaseController
{
    private const ROLE_CATEGORY = [
        'frame' => 'Профиль', 'sash' => 'Профиль', 'mullion' => 'Профиль', 'bead' => 'Профиль', 'threshold' => 'Профиль', 'threshold_pvc' => 'Профиль',
        'sash_out' => 'Профиль', 'fac_press' => 'Профиль', 'fac_cap' => 'Профиль',
        'addon' => 'Доборные элементы',
        'reinf_frame' => 'Армирование (металл)', 'reinf_sash' => 'Армирование (металл)', 'reinf_mullion' => 'Армирование (металл)',
        'seal_contour' => 'Уплотнители', 'seal_glass' => 'Уплотнители',
        'kit' => 'Комплектующие и крепёж',
        'sill' => 'Подоконники, отливы, сетки', 'drip' => 'Подоконники, отливы, сетки', 'flashing' => 'Подоконники, отливы, сетки', 'mosquito' => 'Подоконники, отливы, сетки',
        'mosq_profile' => 'Москитные сетки', 'mosq_kit' => 'Москитные сетки',
        'spacer' => self::IGU_CATEGORY, 'igu_key' => self::IGU_CATEGORY, 'igu_joint' => self::IGU_CATEGORY, 'igu_butyl' => self::IGU_CATEGORY,
        'igu_seal' => self::IGU_CATEGORY, 'igu_sieve' => self::IGU_CATEGORY,
    ];
    /** Материалы стеклопакетов своего производства (настройка igu_purchase): спейсер, соединители, бутил, тиокол, сито. */
    private const IGU_CATEGORY = 'Стеклопакеты: рамки и герметики';
    private const CATEGORY_ORDER = ['Профиль', 'Доборные элементы', 'Армирование (металл)', 'Уплотнители', 'Фурнитура', 'Москитные сетки',
        'Комплектующие и крепёж', 'Стеклопакеты', self::IGU_CATEGORY, 'Панели', 'Подоконники, отливы, сетки', 'Ламинация'];

    /**
     * Заказы, которые обычно отправляют в закупку (и в раскрой, и в задание в цех).
     * Клиент с телефоном — чтобы выбирать по клиенту; jobs — задания в цех «Ц-…»,
     * po — заказы поставщикам «ЗП-…» (кроме отменённых), install_date — дата монтажа.
     */
    public static function candidates(?Request $r = null): array
    {
        $o = Database::table('orders');
        $rows = Database::pdo()->query("SELECT o.id, o.number, o.status, o.created_at, o.frozen_at, o.install_date, o.client_id, o.locked_at, o.locked_by, c.name client_name, c.phone client_phone,
                (SELECT COALESCE(SUM(quantity), 0) FROM " . Database::table('calculations') . " WHERE order_id = o.id) items_qty,
                (SELECT GROUP_CONCAT(j.number ORDER BY j.id SEPARATOR ', ') FROM " . Database::table('job_orders') . " jo JOIN " . Database::table('jobs') . " j ON j.id = jo.job_id WHERE jo.order_id = o.id) jobs,
                (SELECT GROUP_CONCAT(p.number ORDER BY p.id SEPARATOR ', ') FROM " . Database::table('po_orders') . " x JOIN " . Database::table('purchase_orders') . " p ON p.id = x.po_id
                    WHERE x.order_id = o.id AND p.status <> 'cancelled') po
            FROM $o o LEFT JOIN " . Database::table('clients') . " c ON c.id = o.client_id
            WHERE o.status <> 'lost' AND NOT " . CrmController::DEALER_DRAFT . " ORDER BY o.created_at DESC LIMIT 300")->fetchAll();
        // Телефон клиента — только тем, кому открыты клиенты или заказы (цех видит раскрой, но не контакты)
        if (!\App\Auth::can('clients', 'orders', 'orders.view', 'orders.all')) {
            foreach ($rows as &$row) unset($row['client_phone']);
            unset($row);
        }
        // ?buy=1 — состояние закупки заказа (для экрана «Снабжение»): none — ничего не заказано; part — заказано не всё; full — всё заказано
        if ($r && ($r->query['buy'] ?? '') === '1') {
            foreach ($rows as &$row) $row['buy'] = $row['po'] ? (in_array($row['status'], ['done', 'lost'], true) ? 'full' : self::coverage((int)$row['id'])) : 'none';
            unset($row);
        }
        return ['data' => $rows, 'statuses' => CrmController::STATUSES];
    }

    /** Всё ли по заказу уже заказано у поставщиков (материалы и стеклопакеты; ламинация — отдельно, не учитывается). */
    private static function coverage(int $orderId): string
    {
        try {
            $d = self::withStock(self::build([$orderId]), [$orderId], false);
        } catch (\Throwable $e) {
            return 'part';
        }
        foreach ($d['suppliers'] as $s) {
            foreach ($s['categories'] as $c) foreach ($c['lines'] as $l) if ((float)$l['to_buy'] > 0) return 'part';
            foreach ($s['glass'] as $g) if ((int)$g['to_buy'] > 0) return 'part';
        }
        return 'full';
    }

    public static function show(Request $r): mixed
    {
        $ids = array_values(array_filter(array_map('intval', explode(',', (string)($r->query['orders'] ?? '')))));
        if (!$ids) throw new HttpException('Выберите заказы', 422);
        $data = self::withStock(self::build($ids), $ids, ($r->query['use_stock'] ?? '0') === '1');
        $data = self::hideSums($data);
        if (($r->query['format'] ?? '') === 'xlsx' && \App\Xlsx::available()) {
            self::xlsx($data, isset($r->query['supplier']) ? (int)$r->query['supplier'] : null);
        }
        if (in_array($r->query['format'] ?? '', ['csv', 'xlsx'], true)) {
            self::csv($data, (string)($r->query['part'] ?? 'materials'), isset($r->query['supplier']) ? (int)$r->query['supplier'] : null);
        }
        return ['data' => $data];
    }

    /** Цены и суммы закупки — только с правом «себестоимость» (и на странице, и в файлах). */
    private static function hideSums(array $d): array
    {
        if (\App\Auth::can('cost')) return $d;
        $walk = function (array $a) use (&$walk): array {
            foreach ($a as $k => $v) {
                if (is_array($v)) $a[$k] = $walk($v);
                elseif (in_array($k, ['sum', 'buy_sum', 'total', 'price_out', 'price_in'], true)) $a[$k] = null;
            }
            return $a;
        };
        return $walk(\App\Auth::stripPrices($d));
    }

    /** Цены строк закупки по ключу строки (у стеклопакетов — за м²). */
    public static function prices(array $orderIds): array
    {
        $out = [];
        if (!$orderIds = array_values(array_filter($orderIds))) return $out;
        foreach (self::build($orderIds)['suppliers'] as $s) {
            foreach ($s['categories'] as $c) foreach ($c['lines'] as $l) $out[$l['key']] = (float)$l['price'];
            foreach ($s['glass'] as $g) $out[$g['key']] = (float)$g['price_m2'];
        }
        return $out;
    }

    /** Потребность заказов (для списания по заданию в цех). */
    public static function needs(array $orderIds): array
    {
        return self::build($orderIds);
    }

    /**
     * Склад и уже заказанное: у строки — на складе, заказано у поставщиков для этих заказов (не отменённые заказы поставщикам),
     * «докупить» = к заказу − уже заказано [− свободный остаток склада]. Профиль — целыми хлыстами, штуки — целыми.
     */
    private static function withStock(array $d, array $orderIds, bool $useStock): array
    {
        $ordered = StockController::orderedFor($orderIds);
        $hand = StockController::onHand();
        foreach ($d['suppliers'] as &$s) {
            $buy = 0.0;
            foreach ($s['categories'] as &$c) {
                foreach ($c['lines'] as &$l) {
                    $l['on_hand'] = round($hand[$l['key']] ?? 0, 3);
                    $l['ordered'] = round($ordered[$l['key']] ?? 0, 3);
                    $need = max(0, (float)$l['to_order'] - $l['ordered'] - ($useStock ? max(0, $l['on_hand']) : 0));
                    if (!empty($l['whips']) && $need > 0) { $w = (float)$l['whip_len'] / 1000; $l['to_buy_whips'] = (int)ceil(round($need / $w, 6)); $need = $l['to_buy_whips'] * $w; }
                    elseif ($l['pack_qty'] > 0 && $need > 0) $need = ceil(round($need / $l['pack_qty'], 6)) * $l['pack_qty'];
                    elseif (in_array($l['unit'], ['шт', 'компл'], true)) $need = ceil(round($need, 3));
                    $l['to_buy'] = round($need, 3);
                    $buy += $l['to_buy'] * (float)$l['price'];
                }
                unset($l);
            }
            unset($c);
            foreach ($s['glass'] as &$g) {
                $g['ordered'] = (int)round($ordered[$g['key']] ?? 0);
                $g['to_buy'] = max(0, (int)$g['qty'] - $g['ordered']);
                $buy += $g['to_buy'] * $g['w'] * $g['h'] / 1e6 * (float)$g['price_m2'];
            }
            unset($g);
            $s['buy_sum'] = round($buy, 2);
        }
        unset($s);
        $d['use_stock'] = $useStock;
        $d['po'] = Database::pdo()->query('SELECT p.id, p.number, p.status, p.supplier_id FROM ' . Database::table('purchase_orders') . ' p WHERE p.status <> "cancelled" AND p.id IN (SELECT po_id FROM '
            . Database::table('po_orders') . ' WHERE order_id IN (' . (implode(',', array_map('intval', $orderIds)) ?: '0') . ')) ORDER BY p.id')->fetchAll();
        return $d;
    }

    private static function build(array $orderIds): array
    {
        if (!$orderIds) throw new HttpException('Нет заказов для закупки', 422);
        $pdo = Database::pdo();
        $in = implode(',', $orderIds);
        $orders = $pdo->query('SELECT id, number FROM ' . Database::table('orders') . " WHERE id IN ($in) ORDER BY id")->fetchAll(\PDO::FETCH_KEY_PAIR);
        if (!$orders) throw new HttpException('Заказы не найдены', 404);
        $audit = count($orderIds)===1 && (\App\Auth::user()['role']??'')==='admin' && \App\Auth::can('purchase')
            && $pdo->query('SELECT object_address FROM '.Database::table('orders')." WHERE id IN ($in)")->fetchColumn()==='№67 · AL HAUSE · RasKon 21.12 · RAL 7024';
        $actual=[];
        $sample=[]; $sampleOk=true;
        if ($audit) $sampleSource=array_column(json_decode(file_get_contents(dirname(__DIR__,2).'/tests/alhause67.json'),true,512,JSON_THROW_ON_ERROR),null,'num');
        $items = $pdo->query('SELECT id, order_id, position, name, quantity, construction, frozen FROM ' . Database::table('calculations')
            . " WHERE order_id IN ($in) ORDER BY order_id, position, id")->fetchAll();

        $catalog = new Catalog();
        $set = $catalog->settings();
        $hwStd = []; // опции «по умолчанию» без цены
        foreach ($catalog->hwOptions() as $o) if ((int)$o['is_default'] && (float)$o['price'] <= 0) $hwStd[(int)$o['id']] = true;
        $articles = array_column($pdo->query('SELECT * FROM ' . Database::table('articles'))->fetchAll(), null, 'id');
        $glassAll = array_column($pdo->query('SELECT * FROM ' . Database::table('glass'))->fetchAll(), null, 'id');
        // Опции стекла (закалка, плёнка, аргон…): код → название — для стекольщика
        $gOptNames = [];
        try {
            foreach ($pdo->query('SELECT code, name FROM ' . Database::table('glass_options'))->fetchAll() as $o) if ($o['code']) $gOptNames[$o['code']] = $o['name'];
        } catch (\Throwable) {}
        $hwAll = array_column($pdo->query('SELECT * FROM ' . Database::table('hardware'))->fetchAll(), null, 'id');
        // Номенклатура фурнитуры: товар → свой поставщик товара, иначе поставщик каталога; упаковка
        $hwArts = array_column($pdo->query('SELECT a.*, COALESCE(a.supplier_id, c.supplier_id) AS supplier_id, c.name catalog_name FROM ' . Database::table('hw_articles') . ' a JOIN ' . Database::table('hw_catalogs') . ' c ON c.id = a.catalog_id')->fetchAll(), null, 'id');
        $suppliers = array_column($pdo->query('SELECT * FROM ' . Database::table('suppliers'))->fetchAll(), null, 'id');

        $lamGroups = [];  // задание на ламинацию: артикул + цвета + стороны профиля → отрезки
        $lamPanels = [];  // сэндвич-панели в цвет профиля: размер + цвета сторон → штук
        $lines = [];      // ключ → строка закупки
        $pieces = [];     // article_id → отрезки профиля по всем изделиям
        $lamSplit = CuttingController::lamSplitForOrders($orderIds);
        $glass = [];      // формула+размер → стеклопакеты
        $errors = [];
        // Стеклопакеты своего производства (настройка igu_purchase): их стеклопакеты — для раскроя рамок и расхода материалов
        $igus = SpacerCut::options($set)['purchase'] ? [] : null;
        $iguOwn = $igus !== null ? $catalog->iguOwnIds() : []; // только своей сборки: заказные приходят собранными

        foreach ($items as $it) {
            $mark = $orders[$it['order_id']] . '/' . ($it['position'] ?: $it['id']);
            $qty = max(1, (int)$it['quantity']);
            try {
                $res = \App\Orders::result($it, $catalog);
                if ($audit && preg_match('/^№(\d+) /u',$it['name'],$match)) {
                    $n=(int)$match[1]; $source=$sampleSource[$n]??null;
                    if ($source && $source['system_id']!==20) {
                        $geometry=json_decode($it['construction'],true);
                        $expected=[2=>'AH-ZJYF45-D',11=>'AH-XJ75K',12=>'AH-XJ75K-D'][$source['system_id']]??null;
                        if (isset($sample[$n]) || $catalog->system((int)$geometry['system_id'])['code']!==$expected
                            || $geometry['width']!=$source['width'] || $geometry['height']!=$source['height']
                            || $geometry['root']!=$source['root'] || ($geometry['extras']['threshold']??null)!==($source['extras']['threshold']??null)) $sampleOk=false;
                        $sample[$n]=['num'=>$n,'root'=>$geometry['root'],'width'=>(int)$geometry['width'],'height'=>(int)$geometry['height'],'quantity'=>$qty];
                    }
                }
            } catch (\Throwable $e) {
                $errors[] = "Позиция $mark «{$it['name']}»: " . $e->getMessage();
                continue;
            }
            if ($igus !== null) {
                GlassCutController::fillsOf($res, (string)$orders[$it['order_id']], $mark, $qty, function (array $g, array $at) use (&$igus, $iguOwn) {
                    if (!SpacerCut::isOwn($g, $iguOwn)) return;
                    foreach (SpacerCut::fromFill($g, $at) as $u) $igus[] = $u;
                });
            }
            $stock = [];
            foreach ($res['cuts'] ?? [] as $cu) if (!empty($cu['stock_key'])) $stock[(int)$cu['article_id']] = $cu;
            // Профиль → пометка в наименовании его строки (цвет сетки, цвет в массе, протянутый уплотнитель):
            // отрезки — к этой же строке, иначе она останется без раскроя и закупится по метрам вместо целых хлыстов
            $tailOf = [];
            foreach ($res['bom'] as $b) {
                // swap — только в расчётах, зафиксированных версией 310: обычные детали, вместо которых выбрана опция
                if (!empty($b['swap']) && ($b['qty'] = max(0.0, round((float)$b['qty'] - (float)$b['swap'], 3))) <= 0) continue;
                $src = $b['src'] ?? ['type' => 'labor'];
                // Товары без карточки в «Номенклатуре»: деталь набора фурнитуры, полотно сетки, опция фурнитуры — тоже покупаем (это не работа)
                $goods = $src['type'] === 'labor' ? (['hw_items' => 'Фурнитура', 'mosq_meshes' => 'Москитные сетки', 'hw_options' => 'Фурнитура'][$src['to']['t'] ?? ''] ?? null) : null;
                // Опция: её товары каталога уже своими строками (цена самой опции — доплата, не покупка);
                // «по умолчанию» без своей цены — обычная комплектация двери, она уже есть в наборе фурнитуры
                if ($goods && $src['to']['t'] === 'hw_options') {
                    $oid = (int)$src['to']['id'];
                    if (isset($hwStd[$oid]) || $catalog->hwOptionItems($oid)) $goods = null;
                }
                if ($goods) $src = ['type' => $src['to']['t'], 'id' => (int)$src['to']['id']];
                // стеклопакеты — отдельным списком по размерам; материалы своей сборки (igu) — по раскрою рамок (iguLines), если включено
                if (in_array($src['type'], ['labor', 'glass', 'igu'], true)) continue;
                // Ламинация на стороне — отдельным заданием (по хлыстам на весь заказ), не строкой закупки
                if ($src['type'] === 'color' && (string)($set['lam_outsource'] ?? '0') === '1') continue;
                // Цвет комплектующего (например, москитный профиль, уголки, крепления, ручки) — отдельной строкой и в наименовании
                $colorTail = preg_match('/\s(\((?:цвет|протянутый)[^)]+\))$/u', (string)$b['name'], $cm) ? $cm[1] : '';
                if ($src['type'] === 'article' && $b['unit'] === 'м') $tailOf[(int)$src['id']] ??= $colorTail;
                // Монтажная лента (v112): ширина — в наименовании строки расчёта; своя ширина изделия (не по умолчанию) — своей строкой
                $tapeW = !empty($b['tape_w']) ? (int)$b['tape_w'] : 0;
                $tapeTail = $tapeW && !empty($b['tape_own']) ? '|' . $tapeW . ' мм' : '';
                $key = match ($src['type']) {
                    'article' => 'A:' . ($articles[$src['id']]['sku'] ?? $src['id']) . '|' . $b['unit'] . ($colorTail !== '' ? '|' . $colorTail : '') . $tapeTail,
                    'hw_article' => 'H:' . $src['id'] . ($colorTail !== '' ? '|' . $colorTail : ''),
                    default => $src['type'] . ':' . $src['id'] . ':' . $b['name'],
                };
                $stockRow = $src['type'] === 'article' && $b['unit'] === 'м' ? ($stock[(int)$src['id']] ?? null) : null;
                if ($stockRow) $key .= '|' . $stockRow['stock_key'];
                [$supplierId, $category, $pack] = match ($src['type']) {
                    'article' => [
                        $articles[$src['id']]['supplier_id'] ?? null,
                        $articles[$src['id']]['category'] ?: (self::ROLE_CATEGORY[$articles[$src['id']]['role'] ?? ''] ?? 'Прочее'),
                        (float)($articles[$src['id']]['pack_qty'] ?? 0),
                    ],
                    'hw_kit' => [null, 'Фурнитура', 0.0],
                    'hardware' => [$hwAll[$src['id']]['supplier_id'] ?? null, 'Фурнитура', 0.0],
                    'hw_article' => [$hwArts[$src['id']]['supplier_id'] ?? null, 'Фурнитура', (float)($hwArts[$src['id']]['pack_qty'] ?? 0)],
                    'color' => [null, 'Ламинация', 0.0],
                    'hw_items', 'mosq_meshes', 'hw_options' => [null, $goods, 0.0],
                    default => [null, 'Прочее', 0.0],
                };
                $lines[$key] ??= [
                    'key' => $key, 'article_id' => $src['type'] === 'article' ? $src['id'] : null,
                    'supplier_id' => $supplierId ? (int)$supplierId : null, 'category' => $category,
                    'sku' => $b['sku'], 'name' => $src['type'] === 'article' && !$tapeW ? ($articles[$src['id']]['name'] ?? $b['name']) . ($colorTail !== '' ? ' ' . $colorTail : '') : $b['name'],
                    'unit' => $b['unit'], 'price' => (float)$b['price'], 'pack_qty' => $pack, 'qty' => 0.0, 'orders' => [],
                ];
                if ($stockRow) {
                    $lines[$key]['stock_mm'] = $stockRow['whip'];
                    if(isset($stockRow['paired_like'])) $lines[$key]['cut_defaults']=array_intersect_key($stockRow,['saw_system'=>1,'paired_like'=>1]);
                    $lines[$key]['name'] = $stockRow['name'] . ' · ' . $stockRow['finish'];
                }
                if ($src['type'] === 'article') $lines[$key]['article_ids'][(int)$src['id']] = true; // все позиции справочника в строке — для «Назначить поставщика»
                // Фурнитура: поставщик назначается товару каталога (или набору без состава) — тем же меню строки
                if ($src['type'] === 'hw_article' && isset($hwArts[$src['id']])) $lines[$key]['sup_ref'] = ['hw_articles' => [(int)$src['id']]];
                if ($src['type'] === 'hardware' && isset($hwAll[$src['id']])) $lines[$key]['sup_ref'] = ['hardware' => [(int)$src['id']]];
                if (($b['count'] ?? 'item') === 'none') { if (!$lines[$key]['qty'] && empty($lines[$key]['per_order'])) unset($lines[$key]); continue; }
                if (($b['count'] ?? 'item') === 'order') {
                    $oid = $it['order_id'];
                    $lines[$key]['per_order'][$oid] = max($lines[$key]['per_order'][$oid] ?? 0, (float)$b['qty']);
                } else {
                    $lines[$key]['qty'] += $b['qty'] * $qty;
                }
                $lines[$key]['orders'][$orders[$it['order_id']]] = true;
            }
            // Цветные отрезки — в задание на ламинацию: снаружи и изнутри (штапик — только изнутри, пилястра и штапик глухой
            // части рамы двери наружу — только снаружи). Группы — по сторонам профиля: face — какой стороной профиль смотрит
            // на улицу (у рамы двери наружу — узкой), lam_faces — граней под цвет снаружи (угловой квадрат — 2)
            $lam = $res['lamination'] ?? [];
            if (!empty($lam['out']) || !empty($lam['in'])) {
                foreach ($res['cuts'] as $cut) {
                    foreach (CutOptimizer::pieces($cut) as $p) {
                        $l = $p['lam'] ?? null;
                        if (!$l) continue;
                        $out = $l === 'both' || $l === 'out' ? ($lam['out'] ?? null) : null;
                        $inn = $l === 'both' || $l === 'in' ? ($lam['in'] ?? null) : null;
                        if (!$out && !$inn) continue;
                        $face = isset(Engine::LAM_NAMES[$p['face'] ?? '']) ? $p['face'] : '';
                        $faces = $out ? max(1, (int)($p['lam_faces'] ?? 1)) : 1;
                        $why = (string)($p['why'] ?? '');
                        $k = $cut['sku'] . '|' . ($out['id'] ?? 0) . '|' . ($inn['id'] ?? 0) . "|$face|$faces|$why";
                        $lamGroups[$k] ??= ['sku' => $cut['sku'], 'name' => (string)($articles[$cut['article_id'] ?? 0]['name'] ?? $cut['name']), 'whip' => (float)$cut['whip'], 'out' => $out, 'in' => $inn, 'pieces' => [], 'orders' => [],
                            'lam_price' => (float)($articles[$cut['article_id'] ?? 0]['lam_price'] ?? 0), 'face' => $face, 'faces' => $faces, 'why' => $why,
                            'role' => (string)($articles[$cut['article_id'] ?? 0]['role'] ?? $cut['role'] ?? ''),
                            'kind' => (string)($articles[$cut['article_id'] ?? 0]['conn_kind'] ?? '')];
                        for ($q = 0; $q < $qty; $q++) $lamGroups[$k]['pieces'][] = ['len' => $p['len'], 'angle' => $p['angle'] ?? 45, 'label' => "$mark {$p['label']}"];
                        $lamGroups[$k]['orders'][$orders[$it['order_id']]] = true;
                    }
                }
            }
            // Отрезки профиля — для группового раскроя всего заказа; ключ — как у строки закупки (с цветом, если он в наименовании)
            foreach ($res['cuts'] as $cut) {
                $aid = (int)($cut['article_id'] ?? 0);
                // Своя резка изделия (1 хлыст / 2 хлыста из окна «Раскрой» расчёта) — у его отрезков
                $pp = in_array($cut['pair_own'] ?? null, [1, 2], true) ? ['pp' => (int)$cut['pair_own']] : [];
                $tail = $tailOf[$aid] ?? '';
                $pk = 'A:' . ($articles[$aid]['sku'] ?? $cut['sku']) . '|м' . ($tail !== '' ? '|' . $tail : '');
                if (isset($stock[$aid])) $pk .= '|' . $stock[$aid]['stock_key'];
                foreach (CutOptimizer::pieces($cut) as $p) {
                    if ($audit && preg_match('/^№(\d+) /u',$it['name'],$num) && preg_match('/^(XJ-|ZJYF-)/',$cut['sku'])) {
                        $actual[]=[(int)$num[1],$cut['sku'],(float)$p['len'],$qty];
                    }
                    // Цвет ламинации: из одного хлыста два цвета не нарезать — хлысты считаются по цветам (как в карте раскроя)
                    $lc = $lamSplit ? CuttingController::lamColor($lam, $p) : '';
                    for ($k = 0; $k < $qty; $k++) {
                        $pieces[$pk][] = ['len' => $p['len'], 'angle' => $p['angle'] ?? 45, 'label' => "$mark {$p['label']}", 'lc' => $lc] + $pp;
                    }
                }
            }
            // Стеклопакеты и панели по размерам; сэндвич-панели в цвет профиля — в задание на ламинацию (размер, стороны)
            $pl = $res['geometry']['panel_lam'] ?? null;
            $pOut = !empty($pl['out']) ? ($lam['out'] ?? null) : null;
            $pIn = !empty($pl['in']) ? ($lam['in'] ?? null) : null;
            foreach ($res['geometry']['cells'] as $cell) {
                foreach ($cell['parts'] as $i => $p) {
                    $g = $p['glass'];
                    if (($g['kind'] ?? '') === 'panel' && ($pOut || $pIn)) {
                        $pk = "{$g['id']}:{$g['w']}x{$g['h']}:" . ($pOut['id'] ?? 0) . ':' . ($pIn['id'] ?? 0);
                        $lamPanels[$pk] ??= ['name' => $g['name'], 'w' => $g['w'], 'h' => $g['h'], 'qty' => 0, 'out' => $pOut['name'] ?? null, 'in' => $pIn['name'] ?? null,
                            'sides' => ($pOut ? 1 : 0) + ($pIn ? 1 : 0), 'orders' => []];
                        $lamPanels[$pk]['qty'] += $qty;
                        $lamPanels[$pk]['orders'][$orders[$it['order_id']]] = true;
                    }
                    // Калёные и с плёнкой — отдельной строкой: это другой стеклопакет для стекольщика
                    $opts = array_map(fn($o) => $gOptNames[$o] ?? $o, (array)($g['opts'] ?? []));
                    sort($opts);
                    if (!empty($g['shape_note'])) $opts[] = 'фигурный — ' . $g['shape_note'];
                    // Раскладка внутри стеклопакета — у поставщика (фальш-переплёт клеим сами, не в заказ стеклопакета)
                    if (($g['bars']['kind'] ?? '') === 'inside' && !SpacerCut::isOwn($g, $catalog->iguOwnIds())) $opts[] = 'раскладка — ' . $g['bars']['text'];
                    // Своя сборка — у поставщика не готовый стеклопакет, а только стёкла (рамку и герметики собираем сами)
                    $own = SpacerCut::isOwn($g, $catalog->iguOwnIds());
                    if ($own) $opts[] = 'своя сборка — заказать только стёкла';
                    $gkey = "{$g['id']}:{$g['w']}x{$g['h']}:" . implode('|', $opts);
                    $glass[$gkey] ??= [
                        'key' => 'G:' . $gkey,
                        'glass_id' => $g['id'], 'kind' => $g['kind'], 'formula' => $g['formula'], 'name' => $g['name'],
                        'spec' => \App\Calc\GlassSpec::decode((string)$g['formula'], (string)$g['kind'], (string)$g['name']),
                        'opts' => $opts, 'thickness' => (int)($g['thickness'] ?? ($glassAll[$g['id']]['thickness'] ?? 0)),
                        'w' => $g['w'], 'h' => $g['h'], 'qty' => 0, 'marks' => [], 'igu_own' => $own,
                        'supplier_id' => isset($glassAll[$g['id']]['supplier_id']) ? (int)$glassAll[$g['id']]['supplier_id'] : null,
                        'price_m2' => (float)($glassAll[$g['id']]['price_m2'] ?? 0), 'weight_m2' => (float)($glassAll[$g['id']]['weight_m2'] ?? 0),
                    ];
                    $glass[$gkey]['qty'] += $qty;
                    $glass[$gkey]['marks'][] = $mark . ($cell['path'] !== '' ? " яч.{$cell['path']}" : '') . (count($cell['parts']) > 1 ? '/' . ($i + 1) : '') . ($qty > 1 ? " ×$qty" : '');
                }
            }
        }

        $patterns = CuttingController::patternsForOrders($orderIds);
        // Профиль: хлысты по групповому раскрою
        foreach ($lines as &$l) {
            if (!empty($l['per_order'])) { $l['qty'] += array_sum($l['per_order']); unset($l['per_order']); }
            $l['qty'] = round($l['qty'], 3);
            $l['orders'] = array_keys($l['orders']);
            $l['to_order'] = $l['qty'];
            $l['note'] = '';
            if ($l['article_id'] && isset($pieces[$l['key']])) {
                $a = $articles[$l['article_id']];
                if(isset($l['cut_defaults'])) {
                    $a['system_id']=$l['cut_defaults']['saw_system'];
                    $a['role']=$l['cut_defaults']['paired_like'];
                    unset($l['cut_defaults']);
                }
                $whip = $l['stock_mm'] ?? CutOptimizer::whipFor($a, $set);
                // Припуски пилы: у алюминия — свои
                [$kerf, $trim, $trimEnd] = CutOptimizer::saw($set, CutOptimizer::isAlu($a['system_id'] ?? null));
                if (str_starts_with((string)($a['role'] ?? ''), 'reinf_')) $kerf = (float)($set['saw_kerf_reinf'] ?? $kerf);
                $byColor = [];
                foreach ($pieces[$l['key']] as $p) $byColor[$p['lc']][] = $p;
                $n = 0;
                foreach ($byColor as $list) {
                    $n += CutOptimizer::plan($list, $whip, $kerf, $trim, 0, CutOptimizer::pairedRole($set, $a['role'] ?? null, $a['system_id'] ?? null), $trimEnd, $patterns)['whips'];
                }
                $l['whips'] = $n;
                $l['whip_len'] = $whip;
                $l['to_order'] = round($n * $whip / 1000, 3);
                $used = array_sum(array_column($pieces[$l['key']], 'len')) / 1000;
                $l['qty'] = round($used, 3); // потребность профиля — фактические метры по раскрою
                $l['note'] = "хлыстов: $n × " . ($whip / 1000) . ' м, использование ' . round($used / max(0.001, $l['to_order']) * 100) . '%';
            } elseif ($l['pack_qty'] > 0) {
                $packs = (int)ceil(round($l['qty'] / $l['pack_qty'], 6));
                $l['to_order'] = $packs * $l['pack_qty'];
                $l['note'] = "упаковок: $packs × " . (0 + $l['pack_qty']) . " {$l['unit']}";
            } elseif (in_array($l['unit'], ['шт', 'компл'], true)) {
                $l['to_order'] = ceil(round($l['qty'], 3));
            }
            $l['sum'] = round($l['to_order'] * $l['price'], 2);
        }
        unset($l);
        if ($igus) self::iguLines($lines, $igus, $catalog, $set);

        // Группировка: поставщик → категория → строки
        $bySupplier = [];
        foreach ($lines as $l) {
            $l['article_ids'] = array_keys($l['article_ids'] ?? []);
            $sid = $l['supplier_id'] ?? 0;
            $bySupplier[$sid]['categories'][$l['category']][] = $l;
        }
        $glassList = array_values($glass);
        usort($glassList, fn($a, $b) => [$a['kind'], $a['formula'], implode('|', $a['opts']), -$a['w'], -$a['h']] <=> [$b['kind'], $b['formula'], implode('|', $b['opts']), -$b['w'], -$b['h']]);
        foreach ($glassList as &$g) {
            $g['area_m2'] = round($g['w'] * $g['h'] / 1e6 * $g['qty'], 3);
            $g['weight_kg'] = round($g['area_m2'] * $g['weight_m2'], 1);
            $g['sum'] = round($g['area_m2'] * $g['price_m2'], 2);
            $sid = $g['supplier_id'] ?? 0;
            $bySupplier[$sid]['glass'][] = $g;
        }
        unset($g);

        $out = [];
        foreach ($bySupplier as $sid => $grp) {
            $cats = [];
            foreach ($grp['categories'] ?? [] as $name => $rows) {
                usort($rows, fn($a, $b) => [$a['sku'], $a['name']] <=> [$b['sku'], $b['name']]);
                $cats[] = ['name' => $name, 'lines' => $rows, 'sum' => round(array_sum(array_column($rows, 'sum')), 2)];
            }
            $rank = fn($name) => ($i = array_search($name, self::CATEGORY_ORDER, true)) === false ? 99 : $i;
            usort($cats, fn($a, $b) => $rank($a['name']) <=> $rank($b['name']));
            $glassRows = $grp['glass'] ?? [];
            $sup = $suppliers[$sid] ?? null;
            $out[] = [
                'id' => $sid ?: null,
                'name' => $sup['name'] ?? 'Поставщик не указан',
                'contact' => $sup['contact'] ?? null, 'phone' => $sup['phone'] ?? null, 'email' => $sup['email'] ?? null,
                'categories' => $cats,
                'glass' => $glassRows,
                'sum' => round(array_sum(array_column($cats, 'sum')) + array_sum(array_column($glassRows, 'sum')), 2),
            ];
        }
        usort($out, fn($a, $b) => [$a['id'] === null, $a['id']] <=> [$b['id'] === null, $b['id']]);

        // Задание на ламинацию: цветные отрезки раскраиваются на целые хлысты — их и везут ламинировать
        $outPrice = (float)($set['lam_out_price_m'] ?? 0);
        $lamination = [];
        foreach ($lamGroups as $g) {
            $r = CutOptimizer::plan($g['pieces'], $g['whip'], (float)$set['saw_kerf'], (float)$set['bar_trim'], patterns: $patterns);
            $whipM = $r['whips'] * $g['whip'] / 1000;
            // Цена за м одной стороны — у профиля своя (× надбавка плёнки), иначе — цена подрядчика / плёнки
            $side = fn($col) => !$col ? 0 : ($g['lam_price'] > 0 ? round($g['lam_price'] * (1 + (float)($col['lam_pct'] ?? 0) / 100), 2) : ($outPrice ?: (float)$col['price_per_m']));
            $pOut = $side($g['out']) * $g['faces'];
            $pIn = $side($g['in']);
            // Как ламинировать: сторона профиля → цвет, словами цеха (Engine::lamWords): у рамы и импоста узкая сторона — «изнутри»,
            // широкая — «снаружи» (у рамы двери наружу цвет улицы — «изнутри (узкая сторона)»); штульп и H-профиль — «широкая /
            // узкая сторона»; угловой квадрат — «2 грани у наружного угла»
            $say = function (?string $face, int $faces, string $plain) use ($g): string {
                [$where, $tail] = Engine::lamWords('out', $face, $g['kind'] ?? '', $faces, '');
                if ($where === null) return $faces > 1 ? "$faces грани $plain" : $plain;
                return $where !== '' ? $where : ltrim($tail, ', ');
            };
            $how = [];
            if ($g['out']) $how[] = $say($g['face'] ?: null, $g['faces'], 'снаружи') . ' — ' . $g['out']['name'];
            if ($g['in']) $how[] = $say($g['face'] ? (Engine::LAM_OPPOSITE[$g['face']]) : null, 1, 'изнутри') . ' — ' . $g['in']['name'];
            $note = $g['why'] === 'door_out' ? ($g['role'] === 'bead' ? 'штапик глухой части двери наружу — стоит снаружи' : 'дверь наружу: ' . ($g['role'] === 'mullion' ? 'импост стоит' : 'рама стоит') . ' узкой (внутренней) стороной к улице') : '';
            $lamination[] = [
                'sku' => $g['sku'], 'name' => $g['name'], 'whip' => $g['whip'], 'whips' => $r['whips'], 'whip_m' => round($whipM, 2),
                'net_m' => round(array_sum(array_column($g['pieces'], 'len')) / 1000, 2),
                'color_out' => $g['out']['name'] ?? null, 'color_in' => $g['in']['name'] ?? null,
                'sides' => ($g['out'] ? $g['faces'] : 0) + ($g['in'] ? 1 : 0),
                'face' => $g['face'] ?: null, 'how' => implode('; ', $how), 'note' => $note,
                'price_out' => $pOut, 'price_in' => $pIn, 'sum' => round($whipM * ($pOut + $pIn), 2),
                'orders' => array_keys($g['orders']),
            ];
        }
        usort($lamination, fn($a, $b) => [$a['color_out'], $a['color_in'], $a['sku'], $a['how']] <=> [$b['color_out'], $b['color_in'], $b['sku'], $b['how']]);
        // Сэндвич-панели в цвет профиля: по размерам, цена — за м² стороны (настройка lam_panel_m2)
        $panelM2 = (float)($set['lam_panel_m2'] ?? 0);
        $panels = [];
        foreach ($lamPanels as $p) {
            $area = round($p['w'] * $p['h'] / 1e6 * $p['qty'], 3);
            $panels[] = ['name' => $p['name'], 'w' => (int)$p['w'], 'h' => (int)$p['h'], 'qty' => $p['qty'], 'area_m2' => $area,
                'color_out' => $p['out'], 'color_in' => $p['in'], 'sides' => $p['sides'], 'sum' => round($area * $p['sides'] * $panelM2, 2), 'orders' => array_keys($p['orders'])];
        }

        return [
            'lamination' => [
                'supplier' => $set['lam_supplier'] ?? 'Ламинация',
                'outsource' => (string)($set['lam_outsource'] ?? '0') === '1',
                'rows' => $lamination,
                'panels' => $panels,
                'whips' => array_sum(array_column($lamination, 'whips')),
                'sum' => round(array_sum(array_column($lamination, 'sum')) + array_sum(array_column($panels, 'sum')), 2),
            ],
            'orders' => array_values($orders),
            'order_ids' => array_keys($orders),
            'items' => count($items),
            'suppliers' => $out,
            // Все поставщики справочника — для меню «Назначить поставщика»
            'supplier_list' => array_values(array_map(fn($x) => ['id' => (int)$x['id'], 'name' => (string)$x['name']], $suppliers)),
            'glass_total' => ['qty' => array_sum(array_column($glassList, 'qty')), 'area_m2' => round(array_sum(array_column($glassList, 'area_m2')), 3)],
            'total' => round(array_sum(array_column($out, 'sum')), 2),
            'raskonCuts' => $actual,
            'raskonGeometry' => $sampleOk && count($sample)===50 ? array_values($sample) : [],
            'errors' => $errors,
            'date' => date('Y-m-d'),
            'company' => $pdo->query('SELECT skey, value FROM ' . Database::table('settings') . " WHERE skey IN ('company_name', 'company_phone', 'company_address', 'company_email')")->fetchAll(\PDO::FETCH_KEY_PAIR),
        ];
    }

    /**
     * Стеклопакеты своего производства (настройка igu_purchase = 1): спейсер — хлыстами по раскрою рамок (фигурные — целыми хлыстами
     * на гибку), уголки и прямые соединители, бутил, тиокол, молекулярное сито — строками группы «Стеклопакеты: рамки и герметики»
     * у поставщика материала. Только материалы, заведённые в справочнике (роли spacer, igu_*); готовые стеклопакеты остаются
     * в списке стеклопакетов, как и были.
     */
    private static function iguLines(array &$lines, array $igus, Catalog $catalog, array $set): void
    {
        $arts = SpacerCutController::articles($catalog);
        $plan = SpacerCut::plan($igus, $arts, SpacerCut::options($set), [], true);
        $arts = array_column($arts, null, 'id');
        $seen = [];
        foreach ($plan['groups'] as $g) foreach ($g['orders'] as $o) $seen[$o] = true;
        $orders = array_keys($seen); // как у остальных строк: номера заказов ключами
        foreach ($plan['consumables'] as $c) {
            $a = $arts[$c['article_id'] ?? 0] ?? null;
            if (!$a) continue; // нет в справочнике (или основа и отвердитель тиокола — справочно)
            $unit = (string)$a['unit'];
            $pack = (float)($a['pack_qty'] ?? 0);
            $whips = [];
            if ($c['code'] === 'spacer') {
                // Хлыст за метр — метрами (кратно хлыстам), иначе — штуками хлыстов
                $perM = ($c['price_per'] ?? '') === 'м';
                $qty = $perM ? (float)$c['net'] : (float)$c['qty'];
                $toOrder = $perM ? round($c['qty'] * $c['bar'] / 1000, 3) : (float)$c['qty'];
                $note = "хлыстов: {$c['qty']} × " . ($c['bar'] / 1000) . ' м по раскрою рамок';
                if ($perM) $whips = ['whips' => (int)$c['qty'], 'whip_len' => (float)$c['bar']];
            } else {
                $qty = (float)$c['qty'];
                $toOrder = $qty;
                $note = '';
                if ($pack > 0) {
                    $packs = (int)ceil(round($qty / $pack, 6));
                    $toOrder = $packs * $pack;
                    $note = "упаковок: $packs × " . (0 + $pack) . " $unit";
                } elseif (in_array($unit, ['шт', 'компл'], true)) {
                    $toOrder = ceil(round($qty, 3));
                }
            }
            $key = 'A:' . $a['sku'] . '|' . $unit;
            if (isset($lines[$key])) {
                // Тот же материал уже есть в комплектации изделий — добавить к строке
                $l = &$lines[$key];
                $l['qty'] = round($l['qty'] + $qty, 3);
                $l['to_order'] = round($l['to_order'] + $toOrder, 3);
                $l['sum'] = round($l['to_order'] * $l['price'], 2);
                if ($note !== '') $l['note'] = trim($l['note'] . '; стеклопакеты: ' . $note, '; ');
                $l['article_ids'][(int)$a['id']] = true;
                $l['orders'] = array_values(array_unique(array_merge($l['orders'], $orders)));
                unset($l);
                continue;
            }
            $lines[$key] = [
                'key' => $key, 'article_id' => (int)$a['id'], 'supplier_id' => $a['supplier_id'] !== null ? (int)$a['supplier_id'] : null, 'category' => self::IGU_CATEGORY,
                'sku' => $a['sku'], 'name' => $a['name'], 'unit' => $unit, 'price' => (float)$a['price'], 'pack_qty' => $pack, 'qty' => round($qty, 3), 'orders' => $orders,
                'article_ids' => [(int)$a['id'] => true], 'to_order' => round($toOrder, 3), 'note' => $note, 'sum' => round($toOrder * (float)$a['price'], 2),
            ] + $whips;
        }
    }

    /**
     * Excel для отправки поставщику: лист «Материалы» (по поставщикам и группам, с итогами)
     * и лист «Стеклопакеты» (размеры, маркировка). supplier — только один поставщик.
     */
    private static function xlsx(array $d, ?int $supplier): never
    {
        $company = Database::pdo()->query('SELECT skey, value FROM ' . Database::table('settings') . " WHERE skey IN ('company_name', 'company_phone')")->fetchAll(\PDO::FETCH_KEY_PAIR);
        $orders = implode(', ', $d['orders']);
        $date = date('d.m.Y', strtotime($d['date']));
        $mat = [["Заказ материалов от {$date}" . (!empty($company['company_name']) ? " — {$company['company_name']}" : '')],
            ["По заказам: $orders" . (!empty($company['company_phone']) ? " · тел. {$company['company_phone']}" : '')], []];
        $styles = [0 => 'title'];
        $glass = [["Заказ стеклопакетов от {$date}" . (!empty($company['company_name']) ? " — {$company['company_name']}" : '')],
            ["По заказам: $orders" . (!empty($company['company_phone']) ? " · тел. {$company['company_phone']}" : '')],
            ['Размеры — габарит стеклопакета (ширина × высота), мм. Состав — снаружи внутрь. Каждую позицию промаркируйте по колонке «Маркировка».'], []];
        $gStyles = [0 => 'title'];
        $suppliers = array_values(array_filter($d['suppliers'], fn($s) => $supplier === null || (int)$s['id'] === $supplier));
        $grand = 0.0;
        $money = fn($v) => $v === null ? '' : ['v' => (float)$v, 's' => 'money']; // null — цена скрыта (нет права «себестоимость»)
        foreach ($suppliers as $s) {
            $contact = implode(' · ', array_filter([$s['contact'] ?? '', $s['phone'] ?? '', $s['email'] ?? '']));
            if ($s['categories']) {
                $styles[count($mat)] = 'group';
                $mat[] = [$s['name'] . ($contact ? " ($contact)" : ''), '', '', '', '', '', ''];
                $styles[count($mat)] = 'head';
                $mat[] = ['№', 'Артикул', 'Наименование', 'Кол-во', 'Ед.', 'Цена', 'Сумма'];
                $n = 0;
                $sum = 0.0;
                foreach ($s['categories'] as $c) {
                    foreach ($c['lines'] as $l) {
                        $mat[] = [++$n, (string)$l['sku'], $l['name'], (float)$l['to_order'], $l['unit'],
                            $money($l['price']), $money($l['sum'])];
                        $sum += (float)$l['sum'];
                    }
                }
                $styles[count($mat)] = 'total';
                $mat[] = ['', '', 'Итого по поставщику', '', '', '', $s['sum'] === null ? '' : $money(round($sum, 2))];
                $mat[] = [];
                $grand += $sum;
            }
            if ($s['glass']) {
                // По видам: заголовок «формула + расшифровка + опции», под ним размеры; маркировка — для наклеек на пакеты
                $gStyles[count($glass)] = 'group';
                $glass[] = [$s['name'] . ($contact ? " ($contact)" : ''), '', '', '', '', '', '', ''];
                $gStyles[count($glass)] = 'head';
                $glass[] = ['№', 'Ширина, мм', 'Высота, мм', 'Кол-во, шт', 'Площадь 1 шт, м²', 'Площадь, м²', 'Масса, кг', 'Маркировка (заказ, изделие, ячейка)'];
                $n = 0;
                $qty = 0;
                $area = 0.0;
                $kinds = [];
                foreach ($s['glass'] as $g) $kinds[$g['formula'] . '#' . implode('|', $g['opts'])][] = $g;
                foreach ($kinds as $list) {
                    $g0 = $list[0];
                    $kq = array_sum(array_column($list, 'qty'));
                    $ka = array_sum(array_column($list, 'area_m2'));
                    $gStyles[count($glass)] = 'bold';
                    $glass[] = [['v' => ($g0['kind'] === 'panel' ? 'Панель ' : 'Стеклопакет ') . $g0['formula'] . ($g0['thickness'] ? " ({$g0['thickness']} мм)" : '')
                        . ($g0['opts'] ? ' — ' . mb_strtoupper(implode(', ', $g0['opts'])) : '') . " · {$kq} шт, " . round($ka, 2) . ' м²', 's' => 'bold'], '', '', '', '', '', '', ''];
                    $glass[] = [['v' => 'Состав (снаружи → внутрь): ' . $g0['spec'], 's' => 'wrap'], '', '', '', '', '', '', ''];
                    foreach ($list as $g) {
                        $glass[] = [++$n, (int)$g['w'], (int)$g['h'], (int)$g['qty'], round($g['w'] * $g['h'] / 1e6, 3), (float)$g['area_m2'], (float)$g['weight_kg'],
                            ['v' => implode(', ', $g['marks']), 's' => 'wrap']];
                    }
                    $qty += $kq;
                    $area += $ka;
                }
                $gStyles[count($glass)] = 'total';
                $glass[] = ['Итого', '', '', $qty, '', round($area, 3), '', ''];
                $glass[] = [];
            }
        }
        if (count($suppliers) > 1 && $grand > 0) {
            $styles[count($mat)] = 'total';
            $mat[] = ['', '', '', 'ВСЕГО по всем поставщикам', '', '', '', '', ['v' => round($grand, 2), 's' => 'money']];
        }
        $sheets = [['name' => 'Материалы', 'cols' => [5, 18, 54, 12, 7, 13, 15], 'rows' => $mat, 'styles' => $styles]];
        if (count($glass) > 3) $sheets[] = ['name' => 'Стеклопакеты', 'cols' => [6, 12, 12, 10, 13, 12, 10, 60], 'rows' => $glass, 'styles' => $gStyles];
        // Задание на ламинацию — отдельным листом (и отдельным файлом supplier=lam)
        if (($d['lamination']['rows'] || $d['lamination']['panels']) && ($supplier === null || $supplier === -1)) {
            $lr = [["Задание на ламинацию от {$date} — {$d['lamination']['supplier']}"], ["По заказам: $orders · профиль кратно хлыстам"], [],
                ['№', 'Артикул', 'Профиль', 'Хлыст, мм', 'Хлыстов, шт', 'Метров', 'Цвет улицы', 'Цвет комнаты', 'Как ламинировать (сторона профиля — цвет; у рамы узкая сторона — изнутри)', 'Сторон', 'Цена/м (обе стороны)', 'Сумма', 'Заказы']];
            $ls = [0 => 'title', 3 => 'head'];
            foreach ($d['lamination']['rows'] as $i => $l) {
                $lr[] = [$i + 1, $l['sku'], $l['name'], (int)$l['whip'], $l['whips'], $l['whip_m'], $l['color_out'] ?? '—', $l['color_in'] ?? '—',
                    ['v' => $l['how'] . ($l['note'] !== '' ? ' (' . $l['note'] . ')' : ''), 's' => 'wrap'], $l['sides'],
                    $l['sum'] === null ? '' : $money($l['price_out'] + $l['price_in']), $money($l['sum']), implode(', ', $l['orders'])];
            }
            if ($d['lamination']['panels']) {
                $lr[] = [];
                $ls[count($lr)] = 'head';
                $lr[] = ['№', 'Сэндвич-панель', '', 'Ширина, мм', 'Высота, мм', 'Штук', 'Цвет снаружи', 'Цвет изнутри', 'Площадь, м²', 'Сторон', '', 'Сумма', 'Заказы'];
                foreach ($d['lamination']['panels'] as $i => $p) {
                    $lr[] = [$i + 1, $p['name'], '', $p['w'], $p['h'], $p['qty'], $p['color_out'] ?? 'белая', $p['color_in'] ?? 'белая', $p['area_m2'], $p['sides'], '',
                        $money($p['sum']), implode(', ', $p['orders'])];
                }
            }
            $ls[count($lr)] = 'total';
            $lr[] = ['', '', 'Итого', '', $d['lamination']['whips'], '', '', '', '', '', '', $money($d['lamination']['sum']), ''];
            $lamSheet = ['name' => 'Ламинация', 'cols' => [5, 14, 34, 10, 10, 9, 18, 18, 40, 8, 14, 14, 26], 'rows' => $lr, 'styles' => $ls];
            if ($supplier === -1) $sheets = [$lamSheet]; else $sheets[] = $lamSheet;
        }
        $name = $supplier !== null && $suppliers ? '-' . preg_replace('/[^\w-]+/u', '-', mb_strtolower($suppliers[0]['name'])) : '';
        \App\Xlsx::download('zakaz-' . implode('_', $d['orders']) . $name . '.xlsx', $sheets);
    }

    /** CSV для Excel: UTF-8 с BOM, разделитель «;». part = materials | glass. */
    private static function csv(array $d, string $part, ?int $supplier): never
    {
        $num = fn($v) => $v === null ? '' : str_replace('.', ',', (string)(0 + $v));
        $rows = [];
        $title = 'zakaz-' . implode('_', $d['orders']);
        foreach ($d['suppliers'] as $s) {
            if ($supplier !== null && (int)$s['id'] !== $supplier) continue;
            if ($part === 'glass') {
                foreach ($s['glass'] as $g) {
                    $rows[] = [$s['name'], $g['kind'] === 'panel' ? 'Панель' : 'Стеклопакет', $g['formula'], $g['spec'], implode(', ', $g['opts']), $g['w'], $g['h'], $g['qty'], $num($g['area_m2']), $num($g['weight_kg']), implode(', ', $g['marks'])];
                }
            } else {
                foreach ($s['categories'] as $c) {
                    foreach ($c['lines'] as $l) {
                        $rows[] = [$s['name'], $l['sku'], $l['name'], $num($l['to_order']), $l['unit'], $num($l['price']), $num($l['sum'])];
                    }
                }
            }
        }
        $head = $part === 'glass'
            ? ['Поставщик', 'Тип', 'Формула', 'Состав (снаружи → внутрь)', 'Опции (закалка и др.)', 'Ширина, мм', 'Высота, мм', 'Кол-во, шт', 'Площадь, м²', 'Масса, кг', 'Маркировка (заказ/позиция)']
            : ['Поставщик', 'Артикул', 'Наименование', 'Кол-во', 'Ед.', 'Цена', 'Сумма'];
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="' . $title . ($part === 'glass' ? '-steklopakety' : '-materialy') . '.csv"');
        header('Cache-Control: no-store');
        $out = fopen('php://output', 'w');
        fwrite($out, "\xEF\xBB\xBF");
        fputcsv($out, \App\Csv::safe(["Заказ поставщикам по заказам: " . implode(', ', $d['orders']) . ', дата ' . $d['date']]), ';');
        fputcsv($out, $head, ';');
        foreach ($rows as $row) fputcsv($out, \App\Csv::safe($row), ';');
        fclose($out);
        exit;
    }
}
