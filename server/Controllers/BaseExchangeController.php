<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Audit;
use App\Backup;
use App\Database;
use App\HttpException;
use App\Request;

/**
 * Обмен базами между установками (переработчиками): файл .pwbase.json.
 * Профильная база бренда: системы с параметрами, профилями, штапиками, армированием, уплотнителями, ограничениями створок,
 * правилами комплектации и прилегания, открываниями, подключённой фурнитурой (по названию набора) и общими доборами бренда.
 * Фурнитурная база бренда: каталоги номенклатуры с товарами и наборы с составом.
 * Связи — по названиям и артикулам (id в разных базах разные). Цены — по выбору при выгрузке и при загрузке.
 */
final class BaseExchangeController
{
    private const FORMAT = 'proplex-windows-base';
    private const PRICE_FIELDS = ['price', 'lam_price', 'price_turn', 'price_tilt_turn', 'price_tilt', 'price_handle', 'price_mid_lock', 'price_lock', 'price_cylinder', 'price_hinge', 'price_closer', 'currency',
        'price_kg', 'price_kg_cur', 'dealer_price'];
    /** Поля, которые не переносятся: id и ссылки на чужие записи (переводятся отдельно). */
    private const SKIP = ['id', 'system_id', 'supplier_id', 'reinf_cat_id', 'reinf_id', 'fit_ids', 'brand_id', 'catalog_id', 'hardware_id', 'article_id', 'screw_id', 'created_at'];

    private static function t(string $n): string { return Database::table($n); }

    private static function strip(array $row, bool $prices): array
    {
        $row = array_diff_key($row, array_flip(self::SKIP));
        return $prices ? $row : array_diff_key($row, array_flip(self::PRICE_FIELDS));
    }

    public static function brand(int $id): array
    {
        $q = Database::pdo()->prepare('SELECT * FROM ' . self::t('brands') . ' WHERE id = ?');
        $q->execute([$id]);
        return $q->fetch() ?: throw new HttpException('Бренд не найден', 404);
    }

    /** Ссылка на артикул по артикулу (sku) и роли: свой системы или общий. */
    private static function artRef(?int $id): ?array
    {
        if (!$id) return null;
        $q = Database::pdo()->prepare('SELECT sku, role, system_id FROM ' . self::t('articles') . ' WHERE id = ?');
        $q->execute([$id]);
        $a = $q->fetch();
        return $a ? ['sku' => $a['sku'], 'role' => $a['role'], 'own' => $a['system_id'] !== null] : null;
    }

    /** GET /bases/{id}/export?prices=1 — файл базы бренда. */
    public static function export(Request $r, array $p): never
    {
        $b = self::brand((int)$p['id']);
        // Закупочные цены — только тем, кому они открыты; остальным файл без цен
        $prices = ($r->query['prices'] ?? '1') === '1' && \App\Auth::can('cost');
        if ($b['kind'] === 'hardware' && !\App\Licence::allowsHwBrand($b['name'])) throw new HttpException('Бренд фурнитуры не входит в лицензию', 403);
        $out = self::data($b, $prices);
        if ($b['kind'] === 'profile' && \App\Licence::restricted() && empty($out['systems'])) throw new HttpException('Профильная система не входит в лицензию', 403);
        $name = preg_replace('/[^\p{L}\p{N}_-]+/u', '-', $b['name']) . '-' . date('Y-m-d') . ($prices ? '' : '-bez-cen') . '.pwbase.json';
        header('Content-Type: application/json; charset=utf-8');
        header("Content-Disposition: attachment; filename*=UTF-8''" . rawurlencode($name));
        echo json_encode($out, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
        exit;
    }

    /** Содержимое файла базы бренда. */
    public static function data(array $b, bool $prices): array
    {
        $pdo = Database::pdo();
        $out = ['format' => self::FORMAT, 'version' => 1, 'kind' => $b['kind'], 'exported_at' => date('c'), 'with_prices' => $prices,
            'brand' => array_intersect_key($b, array_flip(['name', 'country', 'site', 'note']))];
        if ($b['kind'] === 'profile') {
            $systems = $pdo->prepare('SELECT * FROM ' . self::t('systems') . ' WHERE brand_id = ? ORDER BY sort, id');
            $systems->execute([$b['id']]);
            foreach (\App\Licence::filterSystems($systems->fetchAll()) as $s) {
                $sid = (int)$s['id'];
                $arts = $pdo->query('SELECT * FROM ' . self::t('articles') . " WHERE system_id = $sid ORDER BY id")->fetchAll();
                $skuById = array_column($arts, 'sku', 'id');
                $hw = $pdo->query('SELECT h.name, x.is_default FROM ' . self::t('system_hardware') . ' x JOIN ' . self::t('hardware') . " h ON h.id = x.hardware_id WHERE x.system_id = $sid")->fetchAll();
                $off = $pdo->query('SELECT o.kind, COALESCE(g.name, c.name) name FROM ' . self::t('system_off') . ' o LEFT JOIN ' . self::t('glass') . " g ON o.kind = 'glass' AND g.id = o.item_id LEFT JOIN "
                    . self::t('colors') . " c ON o.kind = 'color' AND c.id = o.item_id WHERE o.system_id = $sid")->fetchAll();
                $rules = fn(string $t) => array_map(fn($x) => self::strip($x, $prices) + ['article' => self::artRef((int)($x['article_id'] ?? 0))],
                    $pdo->query('SELECT * FROM ' . self::t($t) . " WHERE system_id = $sid")->fetchAll());
                $out['systems'][] = [
                    'system' => self::strip(array_diff_key($s, array_flip(['brand', 'sort'])), $prices) + ['sort' => (int)$s['sort']],
                    'articles' => array_map(fn($a) => self::strip($a, $prices) + ['fit_skus' => array_values(array_filter(array_map(fn($x) => $skuById[(int)$x] ?? null, explode(',', (string)$a['fit_ids']))))], $arts),
                    'sash_limits' => $rules('sash_limits'), 'kit_rules' => $rules('kit_rules'), 'glazing_rules' => $rules('glazing_rules'),
                    // Штапик × уплотнитель → толщина: штапик и уплотнитель — по артикулу своей системы
                    'bead_fit' => array_map(fn($x) => array_diff_key(self::strip($x, $prices), ['bead_id' => 1, 'seal_id' => 1])
                        + ['bead_sku' => $skuById[(int)$x['bead_id']] ?? null, 'seal_sku' => $skuById[(int)$x['seal_id']] ?? null],
                        $pdo->query('SELECT * FROM ' . self::t('bead_fit') . " WHERE system_id = $sid ORDER BY sort, id")->fetchAll()),
                    'hardware' => $hw, 'off' => $off,
                ];
            }
            $gen = $pdo->prepare('SELECT * FROM ' . self::t('articles') . ' WHERE system_id IS NULL AND fit_brand = ?');
            $gen->execute([$b['name']]);
            $out['general'] = array_map(fn($a) => self::strip($a, $prices), $gen->fetchAll());
        } else {
            $cats = $pdo->prepare('SELECT * FROM ' . self::t('hw_catalogs') . ' WHERE brand_id = ? ORDER BY sort, id');
            $cats->execute([$b['id']]);
            $artSku = [];
            foreach ($cats->fetchAll() as $c) {
                $arts = $pdo->query('SELECT * FROM ' . self::t('hw_articles') . ' WHERE catalog_id = ' . (int)$c['id'] . ' ORDER BY sort, id')->fetchAll();
                foreach ($arts as $a) $artSku[(int)$a['id']] = ['catalog' => $c['name'], 'sku' => $a['sku']];
                $out['catalogs'][] = ['catalog' => self::strip(array_diff_key($c, array_flip(['brand'])), $prices), 'articles' => array_map(fn($a) => self::strip($a, $prices), $arts)];
            }
            $sets = $pdo->prepare('SELECT * FROM ' . self::t('hardware') . ' WHERE brand_id = ? ORDER BY id');
            $sets->execute([$b['id']]);
            foreach ($sets->fetchAll() as $h) {
                $items = $pdo->query('SELECT * FROM ' . self::t('hw_items') . ' WHERE hardware_id = ' . (int)$h['id'] . ' ORDER BY sort, id')->fetchAll();
                $params = $pdo->query('SELECT * FROM ' . self::t('hw_params') . ' WHERE hardware_id = ' . (int)$h['id'] . ' ORDER BY sort, id')->fetchAll();
                $out['sets'][] = ['set' => self::strip($h, $prices), 'items' => array_map(fn($i) => self::strip($i, $prices) + ['ref' => $artSku[(int)$i['article_id']] ?? null], $items),
                    'params' => array_map(fn($x) => array_diff_key($x, ['id' => 1, 'hardware_id' => 1]), $params)];
            }
        }
        return $out;
    }

    /** Колонки таблицы (без id) — чтобы вставлять только существующие поля (файл мог прийти из другой версии). */
    private static function cols(string $t): array
    {
        static $cache = [];
        return $cache[$t] ??= array_flip(Database::pdo()->query('SELECT column_name FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = '
            . Database::pdo()->quote(trim(self::t($t), '`')))->fetchAll(\PDO::FETCH_COLUMN));
    }

    private static function upsert(string $t, ?int $id, array $row, bool $apply): int
    {
        $row = array_intersect_key($row, self::cols($t));
        unset($row['id']);
        if (!$apply) return $id ?? 0;
        $pdo = Database::pdo();
        // Запись уже подтверждена в программе (статус «подтверждено» и указан источник) — повторная загрузка базы отметку не сбрасывает
        if ($id && isset($row['data_status'])) {
            $cur = $pdo->prepare('SELECT data_status, data_source FROM ' . self::t($t) . ' WHERE id = ?');
            $cur->execute([$id]);
            $cur = $cur->fetch();
            if ($cur && $cur['data_status'] === 'ok' && (string)$cur['data_source'] !== '') unset($row['data_status'], $row['data_source'], $row['data_note']);
        }
        if ($id) {
            if ($row) $pdo->prepare('UPDATE ' . self::t($t) . ' SET ' . implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($row))) . ' WHERE id = ?')->execute([...array_values($row), $id]);
            return $id;
        }
        $pdo->prepare('INSERT INTO ' . self::t($t) . ' (`' . implode('`,`', array_keys($row)) . '`) VALUES (' . implode(',', array_fill(0, count($row), '?')) . ')')->execute(array_values($row));
        return (int)$pdo->lastInsertId();
    }

    /**
     * POST /bases/import {file: json-текст, prices: bool, apply: bool}
     * apply=false — что будет: новые / обновлённые системы, артикулы, наборы; apply=true — записать (сначала резервная копия базы).
     */
    public static function import(Request $r): array
    {
        $in = $r->json();
        $d = json_decode((string)($in['file'] ?? ''), true);
        if (!is_array($d) || ($d['format'] ?? '') !== self::FORMAT) throw new HttpException('Это не файл базы Proplex Windows (.pwbase.json)', 422);
        $apply = !empty($in['apply']);
        $prices = !empty($in['prices']) && !empty($d['with_prices']);
        $kind = $d['kind'] === 'hardware' ? 'hardware' : 'profile';
        $bName = trim((string)($d['brand']['name'] ?? ''));
        if ($bName === '') throw new HttpException('В файле нет бренда', 422);
        $pdo = Database::pdo();
        $rep = ['brand' => $bName, 'kind' => $kind, 'with_prices' => !empty($d['with_prices']), 'systems' => [], 'sets' => [], 'catalogs' => [], 'notes' => []];
        $backup = null;
        if ($apply) {
            $backup = Backup::create('перед загрузкой базы ' . $bName);
            $pdo->beginTransaction();
        }
        try {
            $q = $pdo->prepare('SELECT id FROM ' . self::t('brands') . ' WHERE kind = ? AND name = ?');
            $q->execute([$kind, $bName]);
            $bid = (int)$q->fetchColumn();
            $rep['brand_new'] = !$bid;
            $bid = self::upsert('brands', $bid ?: null, ['kind' => $kind, 'name' => $bName] + array_intersect_key((array)$d['brand'], array_flip(['country', 'site', 'note'])) + ['version' => substr((string)($d['exported_at'] ?? ''), 0, 10)], $apply);
            $keep = fn(array $row) => $prices ? $row : array_diff_key($row, array_flip(self::PRICE_FIELDS));
            if ($kind === 'profile') self::importProfile($d, $bid, $bName, $apply, $keep, $rep);
            else self::importHardware($d, $bid, $bName, $apply, $keep, $rep);
            if ($apply) {
                $pdo->commit();
                \App\Calc\ReinfCatalog::syncSystems();
            }
        } catch (\Throwable $e) {
            if ($apply && $pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
        if ($apply) {
            $n = count($rep['systems']) + count($rep['sets']);
            Audit::log('brands', $bid ?: null, 'import', "Загружена база «{$bName}»: " . ($kind === 'profile' ? count($rep['systems']) . ' систем' : count($rep['sets']) . ' наборов, ' . count($rep['catalogs']) . ' каталогов')
                . ($prices ? ', с ценами' : ', без цен') . ($backup ? "; копия до загрузки: $backup" : ''));
            $rep['backup'] = $backup;
            $rep['applied'] = $n;
        }
        return ['data' => $rep];
    }

    private static function importProfile(array $d, int $bid, string $bName, bool $apply, callable $keep, array &$rep): void
    {
        $pdo = Database::pdo();
        // Общие артикулы бренда — раньше систем: на них ссылаются правила комплектации систем (own: false)
        $n = [0, 0];
        $genNew = [];
        foreach ((array)($d['general'] ?? []) as $a) {
            $old = self::generalId($a['sku'], $a['role'], $bName);
            $old ? $n[1]++ : $n[0]++;
            if (!$old) $genNew[$a['sku'] . '|' . $a['role']] = true;
            self::upsert('articles', $old, $keep($a) + ['system_id' => null, 'fit_brand' => $bName], $apply);
        }
        if ($n[0] + $n[1]) $rep['general'] = ['new' => $n[0], 'upd' => $n[1]];
        foreach ((array)($d['systems'] ?? []) as $S) {
            $sys = (array)$S['system'];
            $q = $pdo->prepare('SELECT id FROM ' . self::t('systems') . ' WHERE name = ? OR code = ? ORDER BY name = ? DESC LIMIT 1');
            $q->execute([$sys['name'], $sys['code'] ?? '', $sys['name']]);
            $sid = (int)$q->fetchColumn();
            $item = ['name' => $sys['name'], 'new' => !$sid, 'articles_new' => 0, 'articles_upd' => 0];
            if (!$sid) {
                // Новый код, если такой уже есть у другой системы
                $code = (string)($sys['code'] ?? 'sys');
                $c = $pdo->prepare('SELECT COUNT(*) FROM ' . self::t('systems') . ' WHERE code = ?');
                for ($i = 2, $base = $code; $c->execute([$code]) && $c->fetchColumn(); $i++) $code = "$base-$i";
                $sys['code'] = $code;
            }
            $sid = self::upsert('systems', $sid ?: null, $keep($sys) + ['brand_id' => $bid ?: null, 'brand' => $bName], $apply);
            // Артикулы системы: по роли + артикулу (+ диапазону штапика, стенке армирования)
            $have = [];
            if ($sid) foreach ($pdo->query('SELECT id, role, sku, glass_from, thickness_mm FROM ' . self::t('articles') . " WHERE system_id = $sid")->fetchAll() as $a) {
                $have[$a['role'] . '|' . $a['sku'] . '|' . $a['glass_from'] . '|' . (float)$a['thickness_mm']] = (int)$a['id'];
            }
            $skuId = [];
            $fits = [];
            foreach ((array)$S['articles'] as $a) {
                $k = $a['role'] . '|' . $a['sku'] . '|' . ($a['glass_from'] ?? '') . '|' . (float)($a['thickness_mm'] ?? 0);
                $old = $have[$k] ?? null;
                $old ? $item['articles_upd']++ : $item['articles_new']++;
                $fit = $a['fit_skus'] ?? [];
                unset($a['fit_skus']);
                $id = self::upsert('articles', $old, $keep($a) + ['system_id' => $sid], $apply);
                $skuId[$a['sku']] ??= $id;
                if ($fit) $fits[$id] = $fit;
            }
            if ($apply) foreach ($fits as $id => $skus) {
                $pdo->prepare('UPDATE ' . self::t('articles') . ' SET fit_ids = ? WHERE id = ?')->execute([implode(',', array_filter(array_map(fn($s) => $skuId[$s] ?? null, $skus))), $id]);
            }
            // Правила системы — заменяются целиком; артикул правила — по артикулу (своей системы или общий)
            foreach (['sash_limits', 'kit_rules', 'glazing_rules'] as $t) {
                if (!isset($S[$t])) continue;
                if ($apply) $pdo->prepare('DELETE FROM ' . self::t($t) . ' WHERE system_id = ?')->execute([$sid]);
                foreach ((array)$S[$t] as $row) {
                    $ref = $row['article'] ?? null;
                    unset($row['article']);
                    if ($ref) {
                        $aid = $ref['own'] ? ($skuId[$ref['sku']] ?? null) : self::generalId($ref['sku'], $ref['role']);
                        // Просмотр до загрузки: общий артикул придёт из этого же файла — правило не теряется
                        if (!$aid && !$apply && empty($ref['own']) && isset($genNew[$ref['sku'] . '|' . $ref['role']])) continue;
                        if (!$aid && !$apply && !empty($ref['own']) && array_key_exists($ref['sku'], $skuId)) continue; // новый артикул этой же системы
                        if (!$aid) { $rep['notes'][] = "{$sys['name']}: правило «" . ($row['name'] ?? $t) . "» — нет артикула {$ref['sku']}, пропущено"; continue; }
                        $row['article_id'] = $aid;
                    }
                    self::upsert($t, null, $keep($row) + ['system_id' => $sid], $apply);
                }
            }
            // Таблица штапиков — заменяется целиком; штапик и уплотнитель — по артикулу своей системы
            if (isset($S['bead_fit'])) {
                if ($apply) $pdo->prepare('DELETE FROM ' . self::t('bead_fit') . ' WHERE system_id = ?')->execute([$sid]);
                foreach ((array)$S['bead_fit'] as $row) {
                    $bead = $skuId[$row['bead_sku'] ?? ''] ?? null;
                    $seal = $skuId[$row['seal_sku'] ?? ''] ?? null;
                    unset($row['bead_sku'], $row['seal_sku']);
                    if (!$bead || !$seal) { $rep['notes'][] = "{$sys['name']}: строка таблицы штапиков — нет штапика или уплотнителя, пропущена"; continue; }
                    self::upsert('bead_fit', null, $keep($row) + ['system_id' => $sid, 'bead_id' => $bead, 'seal_id' => $seal], $apply);
                }
            }
            // Подключённая фурнитура — по названию набора (если такой набор есть)
            if (isset($S['hardware'])) {
                if ($apply) $pdo->prepare('DELETE FROM ' . self::t('system_hardware') . ' WHERE system_id = ?')->execute([$sid]);
                foreach ((array)$S['hardware'] as $h) {
                    $q = $pdo->prepare('SELECT id FROM ' . self::t('hardware') . ' WHERE name = ?');
                    $q->execute([$h['name']]);
                    $hid = (int)$q->fetchColumn();
                    if (!$hid) { $rep['notes'][] = "{$sys['name']}: набора фурнитуры «{$h['name']}» нет — загрузите фурнитурную базу и подключите"; continue; }
                    if ($apply) $pdo->prepare('INSERT IGNORE INTO ' . self::t('system_hardware') . ' (system_id, hardware_id, is_default) VALUES (?, ?, ?)')->execute([$sid, $hid, (int)$h['is_default']]);
                }
            }
            if (isset($S['off']) && $apply) {
                $pdo->prepare('DELETE FROM ' . self::t('system_off') . ' WHERE system_id = ?')->execute([$sid]);
                foreach ((array)$S['off'] as $o) {
                    $q = $pdo->prepare('SELECT id FROM ' . self::t($o['kind'] === 'glass' ? 'glass' : 'colors') . ' WHERE name = ?');
                    $q->execute([$o['name']]);
                    if ($iid = (int)$q->fetchColumn()) $pdo->prepare('INSERT IGNORE INTO ' . self::t('system_off') . ' (system_id, kind, item_id) VALUES (?, ?, ?)')->execute([$sid, $o['kind'], $iid]);
                }
            }
            $rep['systems'][] = $item;
        }
    }

    private static function generalId(string $sku, string $role, ?string $brand = null): ?int
    {
        $q = Database::pdo()->prepare('SELECT id FROM ' . self::t('articles') . ' WHERE system_id IS NULL AND sku = ? AND role = ?' . ($brand !== null ? ' AND fit_brand = ?' : '') . ' ORDER BY id LIMIT 1');
        $q->execute($brand !== null ? [$sku, $role, $brand] : [$sku, $role]);
        return ($id = $q->fetchColumn()) ? (int)$id : null;
    }

    private static function importHardware(array $d, int $bid, string $bName, bool $apply, callable $keep, array &$rep): void
    {
        $pdo = Database::pdo();
        $artId = [];   // каталог|артикул → id
        foreach ((array)($d['catalogs'] ?? []) as $C) {
            $cat = (array)$C['catalog'];
            $q = $pdo->prepare('SELECT id FROM ' . self::t('hw_catalogs') . ' WHERE name = ?');
            $q->execute([$cat['name']]);
            $cid = (int)$q->fetchColumn();
            $item = ['name' => $cat['name'], 'new' => !$cid, 'articles_new' => 0, 'articles_upd' => 0];
            $cid = self::upsert('hw_catalogs', $cid ?: null, $keep($cat) + ['brand_id' => $bid ?: null, 'brand' => $bName], $apply);
            $have = $cid ? array_column($pdo->query('SELECT id, sku FROM ' . self::t('hw_articles') . " WHERE catalog_id = $cid")->fetchAll(), 'id', 'sku') : [];
            foreach ((array)$C['articles'] as $a) {
                $old = isset($have[$a['sku']]) ? (int)$have[$a['sku']] : null;
                $old ? $item['articles_upd']++ : $item['articles_new']++;
                $artId[$cat['name'] . '|' . $a['sku']] = self::upsert('hw_articles', $old, $keep($a) + ['catalog_id' => $cid], $apply);
            }
            $rep['catalogs'][] = $item;
        }
        foreach ((array)($d['sets'] ?? []) as $H) {
            $set = (array)$H['set'];
            $q = $pdo->prepare('SELECT id FROM ' . self::t('hardware') . ' WHERE name = ?');
            $q->execute([$set['name']]);
            $hid = (int)$q->fetchColumn();
            $rep['sets'][] = ['name' => $set['name'], 'new' => !$hid, 'items' => count((array)$H['items'])];
            $hid = self::upsert('hardware', $hid ?: null, $keep($set) + ['brand_id' => $bid ?: null], $apply);
            // Состав набора заменяется целиком; деталь — ссылкой на товар каталога (по артикулу)
            // «Без цен»: у деталей не из каталога цена своя — запомнить её по артикулу и названию, иначе стала бы 0
            $own = [];
            if ($apply && $hid && $keep(['price' => 1]) === []) {
                $q = $pdo->prepare('SELECT * FROM ' . self::t('hw_items') . ' WHERE hardware_id = ? AND article_id IS NULL');
                $q->execute([$hid]);
                foreach ($q->fetchAll() as $x) $own[$x['sku'] . '|' . $x['name']] = array_intersect_key($x, array_flip(self::PRICE_FIELDS));
            }
            if ($apply) $pdo->prepare('DELETE FROM ' . self::t('hw_items') . ' WHERE hardware_id = ?')->execute([$hid]);
            foreach ((array)$H['items'] as $it) {
                $ref = $it['ref'] ?? null;
                unset($it['ref']);
                if ($ref) $it['article_id'] = $artId[$ref['catalog'] . '|' . $ref['sku']] ?? null;
                self::upsert('hw_items', null, $keep($it) + ($own[($it['sku'] ?? '') . '|' . ($it['name'] ?? '')] ?? []) + ['hardware_id' => $hid], $apply);
            }
            // Параметры комплектации (конфигуратор) — тоже целиком, если есть в файле
            if (isset($H['params'])) {
                if ($apply) $pdo->prepare('DELETE FROM ' . self::t('hw_params') . ' WHERE hardware_id = ?')->execute([$hid]);
                foreach ((array)$H['params'] as $pr) self::upsert('hw_params', null, (array)$pr + ['hardware_id' => $hid], $apply);
            }
        }
    }
}
