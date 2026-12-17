<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Calc\Catalog;
use App\Calc\HwKit;
use App\Database;
use App\HttpException;
use App\Request;

/**
 * «Комплектации фурнитуры» — общий конфигуратор наборов любых брендов (VHS, ФУТУРУСС…), оконных и дверных:
 * параметры набора, правила состава по узлам и сторонам створки, примерка с ценой и цапфами, проверка покрытия размеров, копия набора.
 * Правила и параметры правятся через общий API справочников (/admin/hw_items, /admin/hw_params).
 */
final class HwKitController
{
    private static function hw(int $id): array
    {
        $s = Database::pdo()->prepare('SELECT h.*, b.name AS brand FROM ' . Database::table('hardware') . ' h LEFT JOIN ' . Database::table('brands') . ' b ON b.id = h.brand_id WHERE h.id = ?');
        $s->execute([$id]);
        return $s->fetch() ?: throw new HttpException('Набор фурнитуры не найден', 404);
    }

    private static function items(int $id): array
    {
        $s = Database::pdo()->prepare('SELECT i.*, a.cam AS a_cam, a.hand AS a_hand, a.axis AS a_axis, a.grp AS a_grp, a.price AS a_price, a.screws AS a_screws, a.catalog_id AS a_catalog,
            a.ffb_from AS a_ffb_from, a.ffb_to AS a_ffb_to, a.ffh_from AS a_ffh_from, a.ffh_to AS a_ffh_to, a.part_len AS a_part_len, a.max_kg AS a_max_kg
            FROM ' . Database::table('hw_items') . ' i LEFT JOIN ' . Database::table('hw_articles') . ' a ON a.id = i.article_id WHERE i.hardware_id = ? ORDER BY i.sort, i.id');
        $s->execute([$id]);
        return $s->fetchAll();
    }

    private static function params(int $id): array
    {
        $s = Database::pdo()->prepare('SELECT * FROM ' . Database::table('hw_params') . ' WHERE hardware_id = ? ORDER BY sort, id');
        $s->execute([$id]);
        return $s->fetchAll();
    }

    /** Наборы оконной и дверной фурнитуры с брендом и числом правил / параметров. */
    public static function index(): array
    {
        $t = fn($n) => Database::table($n);
        $rows = Database::pdo()->query("SELECT h.id, h.name, h.kind, h.active, h.brand_id, b.name AS brand, h.note,
            (SELECT COUNT(*) FROM {$t('hw_items')} i WHERE i.hardware_id = h.id) AS rules,
            (SELECT COUNT(*) FROM {$t('hw_params')} p WHERE p.hardware_id = h.id) AS params
            FROM {$t('hardware')} h LEFT JOIN {$t('brands')} b ON b.id = h.brand_id WHERE h.kind IN ('window', 'door') ORDER BY b.name IS NULL, b.name, h.kind = 'door', h.name")->fetchAll();
        return ['data' => $rows];
    }

    /** Всё для экрана набора: набор, параметры, правила (с данными товара), справочники узлов/сторон, опции клиента, каталоги бренда. */
    public static function show(Request $r, array $p): array
    {
        $hw = self::hw((int)$p['id']);
        $cats = Database::pdo()->prepare('SELECT id, name, brand_id, currency FROM ' . Database::table('hw_catalogs') . ' WHERE active = 1 ORDER BY (brand_id = ?) DESC, sort, id');
        $cats->execute([(int)$hw['brand_id']]);
        $opts = Database::pdo()->query('SELECT id, grp, code, name, applies FROM ' . Database::table('hw_options') . " WHERE active = 1 AND code IS NOT NULL AND code <> '' ORDER BY sort, id")->fetchAll();
        $items = self::items((int)$hw['id']);
        if (!\App\Auth::can('cost')) $items = array_map(fn($i) => ['price' => null, 'a_price' => null] + $i, $items);
        return ['data' => [
            'hardware' => $hw, 'params' => self::params((int)$hw['id']), 'items' => $items,
            'slots' => HwKit::SLOTS, 'sides' => HwKit::SIDES, 'openings' => HwKit::OPENINGS,
            'options' => $opts, 'catalogs' => $cats->fetchAll(),
        ]];
    }

    /**
     * Входные данные примерки: открывание, размер по фальцу, масса, опции, параметры, сторона петель.
     * Дверной набор — открывания двери (активная / пассивная створка) и направление: dir = in (внутрь) | out (наружу).
     */
    private static function input(array $in, array $defs, array $hw): array
    {
        $door = ($hw['kind'] ?? '') === 'door';
        $ok = fn($k) => isset(HwKit::OPENINGS[$k]) && str_starts_with($k, 'door') === $door;
        $kind = $ok($in['opening'] ?? '') ? $in['opening'] : ($door ? 'door' : 'tilt_turn');
        $codes = array_values(array_filter(array_map('strval', (array)($in['codes'] ?? []))));
        // Доводчик — один на изделие, на активной створке (как в расчёте): у пассивной кода «closer» нет
        if ($kind === 'door_passive') $codes = array_values(array_diff($codes, ['closer']));
        $chosen = array_map('strval', array_filter((array)($in['params'] ?? []), 'is_scalar'));
        $params = HwKit::resolve($defs, $chosen, $codes, isset($in['cover']) ? (string)$in['cover'] : null);
        $params['hand'] = $kind === 'tilt' ? '' : (in_array($in['hand'] ?? '', ['L', 'R'], true) ? $in['hand'] : 'L');
        if ($door) $params['dir'] = ($in['dir'] ?? '') === 'out' ? 'out' : 'in';
        return [$kind, $codes, $params];
    }

    /** Примерка: детали на створку с ценой, саморезами и цапфами; по каждому правилу — почему не вошло. */
    public static function tryOn(Request $r, array $p): array
    {
        $hw = self::hw((int)$p['id']);
        $in = $r->json();
        $items = self::items((int)$hw['id']);
        [$kind, $codes, $params] = self::input($in, self::params((int)$hw['id']), $hw);
        $w = (float)($in['w'] ?? 0); $h = (float)($in['h'] ?? 0); $kg = (float)($in['kg'] ?? 0);
        $why = [];
        $res = HwKit::match($items, $kind, $w, $h, $kg, $codes, [], $params, $why);
        $cat = new Catalog();
        $rate = $cat->rubRate();
        $rows = [];
        $total = 0.0; $screws = 0;
        foreach ($res['items'] as $x) {
            $it = $x['item'];
            $a = !empty($it['article_id']) ? $cat->hwArticle((int)$it['article_id']) : null;
            $price = (float)$it['price'] > 0 ? (float)$it['price'] : ($a ? (float)$a['price'] * (($a['catalog']['currency'] ?? 'KZT') === 'RUB' && $rate > 0 ? $rate : 1) : 0.0);
            $sc = (int)$it['screws'] ?: (int)($a['screws'] ?? 0);
            $sum = round($price * $x['qty'], 2);
            $total += $sum;
            $screws += (int)round($sc * $x['qty']);
            $rows[] = ['id' => (int)$it['id'], 'sku' => (string)$it['sku'], 'name' => $it['name'], 'slot' => (string)($it['slot'] ?? ''), 'side' => (string)$it['lock_side'],
                'mount' => (string)$it['mount_on'], 'qty' => $x['qty'], 'unit' => $it['unit'], 'price' => $price, 'sum' => $sum, 'screws' => $sc,
                'locks' => (int)$it['locks'], 'per' => (string)$it['per'], 'own' => (int)$it['strike_own'],
                'part_len' => $it['part_len'] !== null ? (int)$it['part_len'] : null, 'part_len2' => $it['part_len2'] !== null ? (int)$it['part_len2'] : null,
                'part_from' => $it['part_from'] !== null ? (int)$it['part_from'] : null, 'cam_pos' => (string)($it['cam_pos'] ?? '')];
        }
        $out = ['items' => $rows, 'cams' => $res['cams'], 'cams_strike' => $res['camsStrike'], 'screws' => $screws, 'total' => round($total, 2),
            'params' => $params, 'why' => $why, 'kind' => $kind];
        if (!\App\Auth::can('cost')) { $out['total'] = null; foreach ($out['items'] as &$row) { $row['price'] = null; $row['sum'] = null; } unset($row); }
        if ($kg > (float)$hw['max_sash_kg'] && (float)$hw['max_sash_kg'] > 0) $out['warn'] = 'Масса больше допустимой для набора: ' . (int)$hw['max_sash_kg'] . ' кг';
        return ['data' => $out];
    }

    /** Проверка покрытия: сетка размеров по фальцу — где нет привода/ножниц или их два. */
    public static function coverage(Request $r, array $p): array
    {
        $hw = self::hw((int)$p['id']);
        $in = $r->json();
        [$kind, $codes, $params] = self::input($in, self::params((int)$hw['id']), $hw);
        $rng = function ($a, $b, $step) {
            $a = max(100, (int)$a); $b = min(4000, max($a, (int)$b)); $step = max(25, (int)$step);
            if (($b - $a) / $step > 40) $step = (int)ceil(($b - $a) / 40 / 25) * 25;
            return range($a, $b, $step);
        };
        $ws = $rng($in['w_from'] ?? 300, $in['w_to'] ?? 1500, $in['step'] ?? 100);
        $hs = $rng($in['h_from'] ?? 400, $in['h_to'] ?? 2400, $in['step'] ?? 100);
        return ['data' => HwKit::coverage(self::items((int)$hw['id']), $kind, $codes, $params, $ws, $hs, (float)($in['kg'] ?? 30))];
    }

    /** Копия набора: правила, параметры и доступ систем — для своей комплектации на основе готовой. */
    public static function copy(Request $r, array $p): array
    {
        $hw = self::hw((int)$p['id']);
        $name = trim((string)($r->json()['name'] ?? '')) ?: $hw['name'] . ' (копия)';
        $pdo = Database::pdo();
        $t = fn($n) => Database::table($n);
        $pdo->beginTransaction();
        try {
            $cols = array_values(array_diff(array_keys($pdo->query("SELECT * FROM {$t('hardware')} WHERE id = " . (int)$hw['id'])->fetch()), ['id', 'name']));
            $c = implode(', ', array_map(fn($x) => "`$x`", $cols));
            $pdo->prepare("INSERT INTO {$t('hardware')} (name, $c) SELECT ?, $c FROM {$t('hardware')} WHERE id = ?")->execute([mb_substr($name, 0, 120), $hw['id']]);
            $new = (int)$pdo->lastInsertId();
            foreach (['hw_items', 'hw_params'] as $tab) {
                $row = $pdo->query("SELECT * FROM {$t($tab)} LIMIT 1")->fetch();
                $cc = $row ? array_values(array_diff(array_keys($row), ['id', 'hardware_id'])) : null;
                if (!$cc) continue;
                $c = implode(', ', array_map(fn($x) => "`$x`", $cc));
                $pdo->prepare("INSERT INTO {$t($tab)} (hardware_id, $c) SELECT ?, $c FROM {$t($tab)} WHERE hardware_id = ? ORDER BY id")->execute([$new, $hw['id']]);
            }
            $pdo->prepare("INSERT INTO {$t('system_hardware')} (system_id, hardware_id, is_default) SELECT system_id, ?, 0 FROM {$t('system_hardware')} WHERE hardware_id = ?")->execute([$new, $hw['id']]);
            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        \App\Audit::log('hardware', $new, 'create', 'Набор фурнитуры: копия «' . $hw['name'] . '» → «' . $name . '»');
        return ['data' => ['id' => $new, 'name' => $name]];
    }
}
