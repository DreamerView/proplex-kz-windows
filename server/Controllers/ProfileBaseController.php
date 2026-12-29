<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Audit;
use App\Database;
use App\HttpException;
use App\Request;

/**
 * Профильная база: Бренд → Система → всё, что от системы зависит (профили, армирование, штапики, заполнения,
 * открывания, фурнитура, доборы, цвета). Фурнитурная база — отдельно (бренд → наборы, каталоги) и подключается к системам.
 * По умолчанию разрешено всё подходящее; «галочки» системы хранят только снятое (pw_system_off) и подключённую фурнитуру.
 */
final class ProfileBaseController
{
    /** Открывания: код → подпись, вид створки (для ограничений), какие системы (окно / дверь). */
    public const OPENINGS = [
        'turn' => ['Поворотная', 'window'], 'tilt_turn' => ['Поворотно-откидная', 'window'], 'tilt' => ['Откидная (фрамуга)', 'window'],
        'shtulp' => ['Штульп (две створки без импоста)', 'any'], 'slide' => ['Раздвижная', 'window'],
        'door_in' => ['Дверь внутрь', 'door'], 'door_out' => ['Дверь наружу', 'door'],
    ];
    /** Профили системы по ролям — в порядке вкладки. */
    private const PROFILE_ROLES = ['frame' => 'Рама', 'sash' => 'Створка', 'sash_out' => 'Створка наружного открывания', 'mullion' => 'Импост', 'fac_press' => 'Фасад: прижимная планка', 'fac_cap' => 'Фасад: крышка', 'threshold' => 'Порог', 'seal_contour' => 'Уплотнитель притвора', 'seal_glass' => 'Уплотнитель остекления'];

    private static function t(string $n): string { return Database::table($n); }

    /** GET /profile-base — дерево: профильные бренды → системы; фурнитурные бренды → наборы и каталоги. */
    public static function tree(Request $r): array
    {
        $pdo = Database::pdo();
        $brands = $pdo->query('SELECT * FROM ' . self::t('brands') . ' ORDER BY kind, sort, name')->fetchAll();
        $systems = $pdo->query('SELECT s.id, s.code, s.name, s.kind, s.material, s.brand, s.brand_id, s.depth_mm, s.active, s.openings, s.data_status,
                (SELECT COUNT(*) FROM ' . self::t('articles') . ' a WHERE a.system_id = s.id AND a.role IN ("frame","sash","mullion","threshold")) profiles,
                (SELECT COUNT(*) FROM ' . self::t('articles') . ' a WHERE a.system_id = s.id AND a.role = "bead") beads,
                (SELECT COUNT(*) FROM ' . self::t('articles') . ' a WHERE a.system_id = s.id AND a.role LIKE "reinf\\_%") reinf,
                (SELECT COUNT(*) FROM ' . self::t('system_hardware') . ' x WHERE x.system_id = s.id) hardware
            FROM ' . self::t('systems') . ' s ORDER BY s.sort, s.id')->fetchAll();
        $systems = \App\Licence::filterSystems($systems);
        $hw = $pdo->query('SELECT h.id, h.name, h.kind, h.brand_id, h.active, (SELECT COUNT(*) FROM ' . self::t('system_hardware') . ' x WHERE x.hardware_id = h.id) systems,
                (SELECT COUNT(*) FROM ' . self::t('hw_items') . ' i WHERE i.hardware_id = h.id) items FROM ' . self::t('hardware') . ' h ORDER BY h.kind, h.id')->fetchAll();
        $cats = $pdo->query('SELECT c.id, c.name, c.kind, c.brand_id, c.active, (SELECT COUNT(*) FROM ' . self::t('hw_articles') . ' a WHERE a.catalog_id = c.id) articles FROM '
            . self::t('hw_catalogs') . ' c ORDER BY c.sort, c.id')->fetchAll();
        $out = ['profile' => [], 'hardware' => []];
        foreach ($brands as $b) {
            $b['systems'] = array_values(array_filter($systems, fn($s) => (int)$s['brand_id'] === (int)$b['id']));
            $b['sets'] = array_values(array_filter($hw, fn($h) => (int)$h['brand_id'] === (int)$b['id']));
            $b['catalogs'] = array_values(array_filter($cats, fn($c) => (int)$c['brand_id'] === (int)$b['id']));
            if (\App\Licence::restricted() && $b['kind'] !== 'hardware' && !$b['systems']) continue;
            if ($b['kind'] === 'hardware' && !\App\Licence::allowsHwBrand((string)$b['name'])) continue;
            $out[$b['kind'] === 'hardware' ? 'hardware' : 'profile'][] = $b;
        }
        return ['data' => $out + [
            'no_brand' => ['systems' => array_values(array_filter($systems, fn($s) => !$s['brand_id'])),
                'sets' => array_values(array_filter($hw, fn($h) => !$h['brand_id'])), 'catalogs' => array_values(array_filter($cats, fn($c) => !$c['brand_id']))],
        ], 'openings' => array_map(fn($o) => $o[0], self::OPENINGS)];
    }

    private static function system(int $id): array
    {
        $s = Database::pdo()->prepare('SELECT * FROM ' . self::t('systems') . ' WHERE id = ?');
        $s->execute([$id]);
        return $s->fetch() ?: throw new HttpException('Система не найдена', 404);
    }

    /** Снятые галочки системы: kind → [id => true]. */
    private static function off(int $id): array
    {
        $q = Database::pdo()->prepare('SELECT kind, item_id FROM ' . self::t('system_off') . ' WHERE system_id = ?');
        $q->execute([$id]);
        $out = ['glass' => [], 'color' => []];
        foreach ($q->fetchAll() as $r) $out[$r['kind']][(int)$r['item_id']] = true;
        return $out;
    }

    /** Толщины заполнений, которые держат штапики системы (и диапазон системы). */
    public static function glassFits(array $sys, array $beads, array $g): bool
    {
        $t = (int)$g['thickness'];
        if ($t < (int)$sys['glass_min'] || $t > (int)$sys['glass_max']) return false;
        if (!$beads) return true;
        foreach ($beads as $b) {
            if ($b['glass_from'] === null || $b['glass_to'] === null || ($t >= (int)$b['glass_from'] && $t <= (int)$b['glass_to'])) return true;
        }
        return false;
    }

    /** GET /systems/{id}/base — всё о системе: параметры, профили, армирование, штапики, заполнения, открывания, фурнитура, доборы, цвета. */
    public static function show(Request $r, array $p): array
    {
        $pdo = Database::pdo();
        $sys = self::system((int)$p['id']);
        $sys['needs_source'] = \App\Calc\Catalog::needsProfileSource($sys);
        $off = self::off((int)$sys['id']);
        $arts = $pdo->prepare('SELECT * FROM ' . self::t('articles') . ' WHERE system_id = ? ORDER BY role, thickness_mm, id');
        $arts->execute([$sys['id']]);
        $arts = $arts->fetchAll();
        $by = fn($pred) => array_values(array_filter($arts, $pred));
        $profiles = [];
        foreach (self::PROFILE_ROLES as $role => $label) $profiles[] = ['role' => $role, 'label' => $label, 'items' => $by(fn($a) => $a['role'] === $role)];
        $beads = $by(fn($a) => $a['role'] === 'bead');
        $reinf = $by(fn($a) => str_starts_with((string)$a['role'], 'reinf_'));
        $glass = array_map(fn($g) => $g + ['fits' => self::glassFits($sys, array_filter($beads, fn($b) => (int)$b['active']), $g), 'on' => !isset($off['glass'][(int)$g['id']])],
            $pdo->query('SELECT id, name, kind, category, formula, thickness, price_m2, active FROM ' . self::t('glass') . ' ORDER BY kind, sort, id')->fetchAll());
        $colors = array_map(fn($c) => $c + ['on' => !isset($off['color'][(int)$c['id']])],
            $pdo->query('SELECT id, name, code, hex, texture, active FROM ' . self::t('colors') . ' ORDER BY id')->fetchAll());
        $link = $pdo->prepare('SELECT hardware_id, is_default FROM ' . self::t('system_hardware') . ' WHERE system_id = ?');
        $link->execute([$sys['id']]);
        $link = array_column($link->fetchAll(), 'is_default', 'hardware_id');
        $hardware = array_map(fn($h) => $h + ['on' => isset($link[$h['id']]), 'is_default' => (int)($link[$h['id']] ?? 0)],
            $pdo->query('SELECT h.id, h.name, h.kind, h.brand_id, h.active, b.name brand FROM ' . self::t('hardware') . ' h LEFT JOIN ' . self::t('brands') . ' b ON b.id = h.brand_id ORDER BY h.kind, h.id')->fetchAll());
        // Доборы и соединители: свои системы + общие этого бренда (или без бренда)
        $q = $pdo->prepare('SELECT id, sku, name, conn_kind, unit, price, fit_brand, system_id, active FROM ' . self::t('articles')
            . " WHERE role = 'addon' AND (system_id = ? OR (system_id IS NULL AND (fit_brand IS NULL OR fit_brand = '' OR fit_brand = ?))) ORDER BY conn_kind, id");
        $q->execute([$sys['id'], (string)$sys['brand']]);
        $addons = $q->fetchAll();
        $lim = $pdo->prepare('SELECT * FROM ' . self::t('sash_limits') . ' WHERE system_id = ? OR system_id IS NULL ORDER BY system_id IS NULL, sash_type');
        $lim->execute([$sys['id']]);
        $allowed = array_filter(array_map('trim', explode(',', (string)$sys['openings'])));
        $openings = [];
        foreach (self::OPENINGS as $code => [$label, $for]) {
            if ($for !== 'any' && $for !== ($sys['kind'] === 'door' ? 'door' : 'window')) continue;
            $openings[] = ['code' => $code, 'label' => $label, 'on' => in_array($code, $allowed, true)];
        }
        return ['data' => [
            'system' => $sys, 'profiles' => $profiles,
            'alu_items'=>($sys['material']??'')==='alu'?array_map(static fn($a)=>array_intersect_key($a,array_flip(['id','sku','name','active','weight_kg_m','j_cm4','thickness_mm','whip_len','price','currency','data_status','data_source','dims'])),$arts):[], 'beads' => $beads, 'reinf' => $reinf, 'glass' => $glass, 'colors' => $colors,
            'hardware' => $hardware, 'addons' => $addons, 'openings' => $openings, 'limits' => $lim->fetchAll(),
        ]];
    }

    /**
     * PUT /systems/{id}/access — галочки системы.
     * {openings?: [code], hardware?: [{id, on, default}], glass_off?: [id], color_off?: [id]}
     */
    public static function access(Request $r, array $p): array
    {
        $sys = self::system((int)$p['id']);
        $id = (int)$sys['id'];
        $in = $r->json();
        $pdo = Database::pdo();
        $notes = [];
        $pdo->beginTransaction();
        try {
            if (isset($in['openings'])) {
                $codes = array_values(array_intersect(array_keys(self::OPENINGS), array_map('strval', (array)$in['openings'])));
                if (!array_filter($codes, fn($c) => $c !== 'shtulp')) throw new HttpException('Оставьте хотя бы одно открывание', 422);
                $pdo->prepare('UPDATE ' . self::t('systems') . ' SET openings = ? WHERE id = ?')->execute([implode(',', $codes), $id]);
                $notes[] = 'открывания: ' . implode(', ', array_map(fn($c) => mb_strtolower(self::OPENINGS[$c][0]), $codes));
            }
            if (isset($in['hardware'])) {
                $pdo->prepare('DELETE FROM ' . self::t('system_hardware') . ' WHERE system_id = ?')->execute([$id]);
                $ins = $pdo->prepare('INSERT INTO ' . self::t('system_hardware') . ' (system_id, hardware_id, is_default) VALUES (?, ?, ?)');
                $n = 0;
                foreach ((array)$in['hardware'] as $h) {
                    if (empty($h['on'])) continue;
                    $ins->execute([$id, (int)$h['id'], !empty($h['default']) ? 1 : 0]);
                    $n++;
                }
                $notes[] = "фурнитура: $n наб.";
            }
            foreach (['glass_off' => 'glass', 'color_off' => 'color'] as $key => $kind) {
                if (!isset($in[$key])) continue;
                $pdo->prepare('DELETE FROM ' . self::t('system_off') . ' WHERE system_id = ? AND kind = ?')->execute([$id, $kind]);
                $ins = $pdo->prepare('INSERT IGNORE INTO ' . self::t('system_off') . ' (system_id, kind, item_id) VALUES (?, ?, ?)');
                foreach (array_unique(array_map('intval', (array)$in[$key])) as $item) $ins->execute([$id, $kind, $item]);
                $notes[] = ($kind === 'glass' ? 'заполнения' : 'цвета') . ': снято ' . count((array)$in[$key]);
            }
            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        if ($notes) Audit::log('systems', $id, 'access', 'Система ' . $sys['name'] . ' — ' . implode('; ', $notes));
        return self::show($r, $p);
    }

    /** PUT /hardware/{id}/systems {systems: [id]} — набор фурнитуры: к каким системам подключён. */
    public static function hardwareSystems(Request $r, array $p): array
    {
        $hid = (int)$p['id'];
        $pdo = Database::pdo();
        $ids = array_unique(array_map('intval', (array)($r->json()['systems'] ?? [])));
        $pdo->beginTransaction();
        try {
            $keep = $pdo->prepare('SELECT system_id, is_default FROM ' . self::t('system_hardware') . ' WHERE hardware_id = ?');
            $keep->execute([$hid]);
            $def = array_column($keep->fetchAll(), 'is_default', 'system_id');
            $writeIds = $ids;
            if (\App\Licence::restricted()) {
                $allowed = array_column(\App\Licence::filterSystems($pdo->query('SELECT id,code FROM '.self::t('systems'))->fetchAll()), 'id');
                if (array_diff($ids, $allowed)) throw new HttpException('Система вне лицензии', 403);
                $writeIds = array_merge($ids, array_diff(array_keys($def), $allowed));
            }
            $pdo->prepare('DELETE FROM ' . self::t('system_hardware') . ' WHERE hardware_id = ?')->execute([$hid]);
            $ins = $pdo->prepare('INSERT INTO ' . self::t('system_hardware') . ' (system_id, hardware_id, is_default) VALUES (?, ?, ?)');
            foreach ($writeIds as $sid) $ins->execute([$sid, $hid, (int)($def[$sid] ?? 0)]);
            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        Audit::log('hardware', $hid, 'access', 'Набор фурнитуры подключён к системам: ' . count($ids));
        return ['data' => ['hardware_id' => $hid, 'systems' => $ids]];
    }

    /**
     * POST /systems/{id}/copy {name, brand_id?} — новая система копией существующей: параметры, профили, штапики,
     * армирование, уплотнители, ограничения створок, правила комплектации и прилегания, доступы (фурнитура, галочки).
     * Ссылки артикулов друг на друга (fit_ids) переводятся на новые копии.
     */
    public static function copy(Request $r, array $p): array
    {
        $src = self::system((int)$p['id']);
        $in = $r->json();
        $name = trim((string)($in['name'] ?? ''));
        if ($name === '') throw new HttpException('Ошибка валидации', 422, ['name' => 'Название новой системы']);
        $pdo = Database::pdo();
        $cols = fn(string $t) => array_values(array_diff($pdo->query('SELECT column_name FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = '
            . $pdo->quote(trim(self::t($t), '`')) . ' ORDER BY ordinal_position')->fetchAll(\PDO::FETCH_COLUMN), ['id']));
        $pdo->beginTransaction();
        try {
            $sc = $cols('systems');
            $row = array_intersect_key($src, array_flip($sc));
            $row['name'] = $name;
            $base = preg_replace('/[^a-z0-9_-]+/i', '', (string)$src['code']) ?: 'sys';
            $code = $base . '-2';
            for ($i = 2; $pdo->query('SELECT COUNT(*) FROM ' . self::t('systems') . ' WHERE code = ' . $pdo->quote($code))->fetchColumn(); $i++) $code = "$base-$i";
            $row['code'] = $code;
            if (isset($in['brand_id']) && $in['brand_id'] !== '') {
                $b = $pdo->prepare('SELECT name FROM ' . self::t('brands') . " WHERE id = ? AND kind = 'profile'");
                $b->execute([(int)$in['brand_id']]);
                $bn = $b->fetchColumn();
                if ($bn === false) throw new HttpException('Бренд не найден', 422);
                [$row['brand_id'], $row['brand']] = [(int)$in['brand_id'], $bn];
            }
            $pdo->prepare('INSERT INTO ' . self::t('systems') . ' (`' . implode('`,`', array_keys($row)) . '`) VALUES (' . implode(',', array_fill(0, count($row), '?')) . ')')->execute(array_values($row));
            $new = (int)$pdo->lastInsertId();
            // Артикулы системы — по одному, чтобы знать соответствие старых и новых id
            $ac = array_values(array_diff($cols('articles'), ['system_id']));
            $map = [];
            $q = $pdo->prepare('SELECT * FROM ' . self::t('articles') . ' WHERE system_id = ? ORDER BY id');
            $q->execute([$src['id']]);
            $ins = $pdo->prepare('INSERT INTO ' . self::t('articles') . ' (system_id, `' . implode('`,`', $ac) . '`) VALUES (?, ' . implode(',', array_fill(0, count($ac), '?')) . ')');
            foreach ($q->fetchAll() as $a) {
                $ins->execute([$new, ...array_map(fn($c) => $a[$c], $ac)]);
                $map[(int)$a['id']] = (int)$pdo->lastInsertId();
            }
            foreach ($map as $newId) {
                $f = $pdo->query('SELECT fit_ids FROM ' . self::t('articles') . ' WHERE id = ' . $newId)->fetchColumn();
                if ($f === null || $f === '' || $f === false) continue;
                $ids = array_map(fn($x) => (string)($map[(int)$x] ?? $x), explode(',', (string)$f));
                $pdo->prepare('UPDATE ' . self::t('articles') . ' SET fit_ids = ? WHERE id = ?')->execute([implode(',', $ids), $newId]);
            }
            // Остальное, привязанное к системе (правила прилегания ссылаются на артикул — тоже переводим)
            foreach (['sash_limits', 'kit_rules', 'glazing_rules', 'bead_fit', 'system_hardware', 'system_off'] as $t) {
                $c = array_values(array_diff($cols($t), ['system_id']));
                $rows = $pdo->prepare('SELECT * FROM ' . self::t($t) . ' WHERE system_id = ?');
                $rows->execute([$src['id']]);
                $ins = $pdo->prepare('INSERT INTO ' . self::t($t) . ' (system_id, `' . implode('`,`', $c) . '`) VALUES (?, ' . implode(',', array_fill(0, count($c), '?')) . ')');
                foreach ($rows->fetchAll() as $x) {
                    foreach (['article_id', 'bead_id', 'seal_id'] as $k) if (isset($x[$k]) && isset($map[(int)$x[$k]])) $x[$k] = $map[(int)$x[$k]];
                    $ins->execute([$new, ...array_map(fn($k) => $x[$k], $c)]);
                }
            }
            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        Audit::log('systems', $new, 'create', "Система «{$name}» — копия «{$src['name']}» (" . count($map) . ' артикулов)');
        http_response_code(201);
        return ['data' => ['id' => $new, 'articles' => count($map)]];
    }

    /** Доступы всех систем — для конструктора: system_id → {hardware: [id], default_hw, openings: [], glass_off: [], color_off: []}. */
    public static function accessMap(): array
    {
        $pdo = Database::pdo();
        $out = [];
        foreach (\App\Licence::filterSystems($pdo->query('SELECT id, code, openings FROM ' . self::t('systems'))->fetchAll()) as $s) {
            $out[(int)$s['id']] = ['hardware' => [], 'default_hw' => null, 'openings' => array_values(array_filter(array_map('trim', explode(',', (string)$s['openings'])))), 'glass_off' => [], 'color_off' => []];
        }
        foreach ($pdo->query('SELECT system_id, hardware_id, is_default FROM ' . self::t('system_hardware'))->fetchAll() as $l) {
            if (!isset($out[(int)$l['system_id']])) continue;
            $out[(int)$l['system_id']]['hardware'][] = (int)$l['hardware_id'];
            if ((int)$l['is_default']) $out[(int)$l['system_id']]['default_hw'] = (int)$l['hardware_id'];
        }
        foreach ($pdo->query('SELECT system_id, kind, item_id FROM ' . self::t('system_off'))->fetchAll() as $o) {
            if (isset($out[(int)$o['system_id']])) $out[(int)$o['system_id']][$o['kind'] . '_off'][] = (int)$o['item_id'];
        }
        return $out;
    }
}
