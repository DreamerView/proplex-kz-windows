<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Audit;
use App\Auth;
use App\Database;
use App\HttpException;
use App\Request;

/**
 * Учёт материалов: заказы поставщикам (документы), склад (остатки, движения, инвентаризация),
 * списание по заданию в цех, деловые остатки профиля.
 * Ключ позиции (item_key) — как в закупке: A:артикул|ед.[|цвет], H:товар фурнитуры[|цвет], G:стеклопакет по размеру.
 */
final class StockController
{
    public const PO_STATUSES = ['draft' => 'Черновик', 'sent' => 'Отправлен', 'partial' => 'Принят частично', 'received' => 'Принят', 'cancelled' => 'Отменён'];

    private static function t(string $n): string
    {
        return Database::table($n);
    }

    // ===================== Склад =====================

    /** Остатки + «в пути» (заказано у поставщиков, ещё не принято) + свободные деловые остатки. */
    public static function stock(Request $r): array
    {
        $pdo = Database::pdo();
        $rows = $pdo->query('SELECT * FROM ' . self::t('stock') . ' ORDER BY category, sku, name')->fetchAll();
        $transit = self::transit();
        $byKey = [];
        foreach ($rows as $s) $byKey[$s['item_key']] = $s + ['transit' => 0.0];
        foreach ($transit as $k => $t) {
            $byKey[$k] ??= ['item_key' => $k, 'category' => $t['category'], 'sku' => $t['sku'], 'name' => $t['name'], 'unit' => $t['unit'], 'qty' => 0, 'min_qty' => null];
            $byKey[$k]['transit'] = $t['qty'];
        }
        $list = array_values($byKey);
        usort($list, fn($a, $b) => [(string)$a['category'], (string)$a['sku']] <=> [(string)$b['category'], (string)$b['sku']]);
        // Москитный профиль — отдельно по цвету (у прочих артикулов цвет пуст)
        $rem = $pdo->query('SELECT sku, MAX(name) name, color, len, COUNT(*) n FROM ' . self::t('remnants') . " WHERE status = 'free' GROUP BY sku, color, len ORDER BY sku, color, len DESC")->fetchAll();
        $pieces = $pdo->query('SELECT r.id,r.sku,r.name,r.color,r.len,r.source,p.place,COALESCE(p.revision,0) revision FROM '
            .self::t('remnants').' r LEFT JOIN '.self::t('remnant_places')." p ON p.remnant_id=r.id WHERE r.status='free' ORDER BY r.sku,r.len DESC,r.id")->fetchAll();
        return ['data' => Auth::hidePrices($list), 'remnants' => $rem,'pieces'=>$pieces];
    }

    /** Заказано и не принято (открытые заказы поставщикам): ключ → количество. */
    private static function transit(): array
    {
        $rows = Database::pdo()->query('SELECT l.item_key, MAX(l.category) category, MAX(l.sku) sku, MAX(l.name) name, MAX(l.unit) unit, SUM(GREATEST(0, l.qty - l.received)) qty
            FROM ' . self::t('po_lines') . ' l JOIN ' . self::t('purchase_orders') . " p ON p.id = l.po_id
            WHERE p.status IN ('draft', 'sent', 'partial') AND l.kind = 'item' GROUP BY l.item_key")->fetchAll();
        $out = [];
        foreach ($rows as $r) if ((float)$r['qty'] > 0) $out[$r['item_key']] = $r + ['qty' => (float)$r['qty']];
        return $out;
    }

    public static function moves(Request $r): array
    {
        $key = (string)($r->query['key'] ?? '');
        $q = Database::pdo()->prepare('SELECT m.*, p.number po_number, j.number job_number FROM ' . self::t('stock_moves') . ' m
            LEFT JOIN ' . self::t('purchase_orders') . ' p ON p.id = m.po_id LEFT JOIN ' . self::t('jobs') . ' j ON j.id = m.job_id
            WHERE ' . ($key !== '' ? 'm.item_key = ?' : '1 = 1') . ' ORDER BY m.id DESC LIMIT 300');
        $q->execute($key !== '' ? [$key] : []);
        return ['data' => $q->fetchAll()];
    }

    /** Движение по складу (с созданием позиции, если её ещё нет). */
    public static function move(array $item, float $qty, string $kind, array $ref = []): void
    {
        if (abs($qty) < 0.0005) return;
        $pdo = Database::pdo();
        $pdo->prepare('INSERT INTO ' . self::t('stock') . ' (item_key, category, sku, name, unit, qty) VALUES (?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE qty = qty + VALUES(qty), name = VALUES(name), sku = COALESCE(VALUES(sku), sku), category = COALESCE(VALUES(category), category)')
            ->execute([$item['item_key'], $item['category'] ?? null, $item['sku'] ?? null, mb_substr((string)$item['name'], 0, 255), $item['unit'] ?? 'шт', round($qty, 3)]);
        $pdo->prepare('INSERT INTO ' . self::t('stock_moves') . ' (item_key, qty, kind, po_id, job_id, note, user_name) VALUES (?, ?, ?, ?, ?, ?, ?)')
            ->execute([$item['item_key'], round($qty, 3), $kind, $ref['po_id'] ?? null, $ref['job_id'] ?? null, $ref['note'] ?? null, Auth::user()['name'] ?? null]);
    }

    /** Инвентаризация: фактическое количество (разница — движением «инвентаризация»), неснижаемый остаток. */
    public static function adjust(Request $r): array
    {
        $in = $r->json();
        $key = (string)($in['item_key'] ?? '');
        $q = Database::pdo()->prepare('SELECT * FROM ' . self::t('stock') . ' WHERE item_key = ?');
        $q->execute([$key]);
        $s = $q->fetch();
        if (!$s) {
            if (empty($in['name'])) throw new HttpException('Позиция не найдена на складе', 404);
            $s = ['item_key' => $key, 'category' => $in['category'] ?? null, 'sku' => $in['sku'] ?? null, 'name' => $in['name'], 'unit' => $in['unit'] ?? 'шт', 'qty' => 0];
        }
        if (array_key_exists('fact', $in) && $in['fact'] !== '' && $in['fact'] !== null) {
            $fact = round((float)$in['fact'], 3);
            $d = $fact - (float)$s['qty'];
            self::move($s, $d, 'adjust', ['note' => trim((string)($in['note'] ?? '')) ?: 'Инвентаризация: было ' . (0 + $s['qty']) . ', стало ' . $fact]);
            Audit::log('stock', null, 'update', "Склад: {$s['name']} — " . (0 + $s['qty']) . " → $fact {$s['unit']}");
        }
        if (array_key_exists('min_qty', $in)) {
            Database::pdo()->prepare('UPDATE ' . self::t('stock') . ' SET min_qty = ? WHERE item_key = ?')
                ->execute([$in['min_qty'] === '' || $in['min_qty'] === null ? null : round((float)$in['min_qty'], 3), $key]);
        }
        return self::stock($r);
    }

    // ===================== Заказы поставщикам =====================

    public static function pos(Request $r): array
    {
        $rows = Database::pdo()->query('SELECT p.*, s.name supplier_name,
                (SELECT COUNT(*) FROM ' . self::t('po_lines') . ' l WHERE l.po_id = p.id) line_count,
                (SELECT GROUP_CONCAT(o.number ORDER BY o.id SEPARATOR \', \') FROM ' . self::t('po_orders') . ' x JOIN ' . self::t('orders') . ' o ON o.id = x.order_id WHERE x.po_id = p.id) order_numbers
            FROM ' . self::t('purchase_orders') . ' p LEFT JOIN ' . self::t('suppliers') . ' s ON s.id = p.supplier_id ORDER BY p.id DESC LIMIT 500')->fetchAll();
        return ['data' => Auth::hidePrices(array_map(fn($p) => (Auth::can('cost') ? [] : ['total' => null]) + $p + ['status_label' => self::PO_STATUSES[$p['status']] ?? $p['status']], $rows)), 'statuses' => self::PO_STATUSES];
    }

    private static function findPo(int $id): array
    {
        $q = Database::pdo()->prepare('SELECT p.*, s.name supplier_name, s.contact, s.phone, s.email FROM ' . self::t('purchase_orders') . ' p
            LEFT JOIN ' . self::t('suppliers') . ' s ON s.id = p.supplier_id WHERE p.id = ?');
        $q->execute([$id]);
        return $q->fetch() ?: throw new HttpException('Заказ поставщику не найден', 404);
    }

    public static function po(Request $r, array $p): array
    {
        $po = self::findPo((int)$p['id']);
        $l = Database::pdo()->prepare('SELECT * FROM ' . self::t('po_lines') . ' WHERE po_id = ? ORDER BY kind DESC, category, sku, id');
        $l->execute([$po['id']]);
        $po['lines'] = array_map(fn($x) => ['info' => $x['info'] ? json_decode($x['info'], true) : null] + $x, $l->fetchAll());
        $o = Database::pdo()->prepare('SELECT o.id, o.number, c.name client_name FROM ' . self::t('po_orders') . ' x JOIN ' . self::t('orders') . ' o ON o.id = x.order_id
            LEFT JOIN ' . self::t('clients') . ' c ON c.id = o.client_id WHERE x.po_id = ?');
        $o->execute([$po['id']]);
        $po['orders'] = $o->fetchAll();
        $po['status_label'] = self::PO_STATUSES[$po['status']] ?? $po['status'];
        $po['company'] = Database::pdo()->query('SELECT skey, value FROM ' . self::t('settings') . " WHERE skey IN ('company_name', 'company_phone', 'company_address', 'company_email')")->fetchAll(\PDO::FETCH_KEY_PAIR);
        if (!Auth::can('cost')) $po['total'] = null;
        return ['data' => Auth::hidePrices($po), 'statuses' => self::PO_STATUSES];
    }

    /** Создать заказ поставщику из закупки: поставщик, заказы клиентов, строки (что и сколько заказать). */
    public static function createPo(Request $r): array
    {
        $in = $r->json();
        $lines = array_values(array_filter((array)($in['lines'] ?? []), fn($l) => (float)($l['qty'] ?? 0) > 0 && trim((string)($l['name'] ?? '')) !== ''));
        if (!$lines) throw new HttpException('Нечего заказывать — все количества нулевые', 422);
        $pdo = Database::pdo();
        $year = date('Y');
        $s = $pdo->prepare('SELECT MAX(CAST(SUBSTRING(number, 9) AS UNSIGNED)) FROM ' . self::t('purchase_orders') . ' WHERE number LIKE ?');
        $s->execute(["ЗП-$year-%"]);
        $number = sprintf('ЗП-%s-%04d', $year, (int)$s->fetchColumn() + 1);
        $sid = !empty($in['supplier_id']) ? (int)$in['supplier_id'] : null;
        // Сотруднику без права «себестоимость» цены не показаны, и в запросе их нет — берём их из расчёта закупки
        $prices = Auth::can('cost') ? [] : PurchaseController::prices(array_map('intval', (array)($in['order_ids'] ?? [])));
        $pdo->beginTransaction();
        $pdo->prepare('INSERT INTO ' . self::t('purchase_orders') . ' (number, supplier_id, status, expected_date, notes, created_by) VALUES (?, ?, ?, ?, ?, ?)')
            ->execute([$number, $sid, 'draft', self::date($in['expected_date'] ?? null), trim((string)($in['notes'] ?? '')) ?: null, Auth::user()['name'] ?? null]);
        $id = (int)$pdo->lastInsertId();
        $ins = $pdo->prepare('INSERT INTO ' . self::t('po_lines') . ' (po_id, item_key, kind, category, sku, name, unit, qty, price, note, info) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        $total = 0.0;
        foreach ($lines as $l) {
            $kind = ($l['kind'] ?? 'item') === 'glass' ? 'glass' : 'item';
            $qty = round((float)$l['qty'], 3);
            $price = round((float)($l['price'] ?? $prices[(string)$l['item_key']] ?? 0), 2);
            $ins->execute([$id, mb_substr((string)$l['item_key'], 0, 190), $kind, $l['category'] ?? null, $l['sku'] ?? null, mb_substr((string)$l['name'], 0, 255),
                $l['unit'] ?? 'шт', $qty, $price, mb_substr((string)($l['note'] ?? ''), 0, 255) ?: null, isset($l['info']) ? json_encode($l['info'], JSON_UNESCAPED_UNICODE) : null]);
            $total += $kind === 'glass' && isset($l['info']['area_m2']) ? (float)$l['info']['area_m2'] * $price : $qty * $price;
        }
        $pdo->prepare('UPDATE ' . self::t('purchase_orders') . ' SET total = ? WHERE id = ?')->execute([round($total, 2), $id]);
        $link = $pdo->prepare('INSERT IGNORE INTO ' . self::t('po_orders') . ' (po_id, order_id) VALUES (?, ?)');
        foreach (array_unique(array_map('intval', (array)($in['order_ids'] ?? []))) as $oid) if ($oid) $link->execute([$id, $oid]);
        $pdo->commit();
        Audit::log('purchase_orders', $id, 'create', "Заказ поставщику $number: " . count($lines) . ' поз.');
        http_response_code(201);
        return self::po($r, ['id' => $id]);
    }

    /** Статус, дата, заметки; в черновике — количества строк (0 — убрать строку). */
    public static function updatePo(Request $r, array $p): array
    {
        $po = self::findPo((int)$p['id']);
        $in = $r->json();
        $pdo = Database::pdo();
        $set = [];
        if (isset($in['status'])) {
            if (!isset(self::PO_STATUSES[$in['status']])) throw new HttpException('Неизвестный статус', 422);
            $set['status'] = $in['status'];
            if ($in['status'] === 'sent' && !$po['sent_at']) $set['sent_at'] = date('Y-m-d H:i:s');
        }
        if (array_key_exists('expected_date', $in)) $set['expected_date'] = self::date($in['expected_date']);
        if (array_key_exists('notes', $in)) $set['notes'] = trim((string)$in['notes']) ?: null;
        if ($set) {
            $pdo->prepare('UPDATE ' . self::t('purchase_orders') . ' SET ' . implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($set))) . ' WHERE id = ?')
                ->execute([...array_values($set), $po['id']]);
            if (isset($set['status'])) Audit::log('purchase_orders', (int)$po['id'], 'status', "{$po['number']}: " . (self::PO_STATUSES[$po['status']] ?? '') . ' → ' . self::PO_STATUSES[$set['status']]);
        }
        if (!empty($in['lines']) && $po['status'] === 'draft') {
            foreach ((array)$in['lines'] as $l) {
                $q = round((float)($l['qty'] ?? 0), 3);
                if ($q <= 0) $pdo->prepare('DELETE FROM ' . self::t('po_lines') . ' WHERE id = ? AND po_id = ?')->execute([(int)$l['id'], $po['id']]);
                else {
                    $pdo->prepare('UPDATE ' . self::t('po_lines') . ' SET qty = ? WHERE id = ? AND po_id = ?')->execute([$q, (int)$l['id'], $po['id']]);
                    // Стеклопакеты считаются по площади, а она записана на исходное количество — меняется вместе с ним
                    $g = $pdo->prepare('SELECT info FROM ' . self::t('po_lines') . " WHERE id = ? AND po_id = ? AND kind = 'glass'");
                    $g->execute([(int)$l['id'], $po['id']]);
                    $info = json_decode((string)$g->fetchColumn(), true);
                    if (is_array($info) && isset($info['area_m2']) && (float)($info['w'] ?? 0) > 0 && (float)($info['h'] ?? 0) > 0) {
                        $info['area_m2'] = round((float)$info['w'] * (float)$info['h'] / 1e6 * $q, 3);
                        $pdo->prepare('UPDATE ' . self::t('po_lines') . ' SET info = ? WHERE id = ? AND po_id = ?')->execute([json_encode($info, JSON_UNESCAPED_UNICODE), (int)$l['id'], $po['id']]);
                    }
                }
            }
            self::retotal((int)$po['id']);
        }
        return self::po($r, $p);
    }

    private static function retotal(int $id): void
    {
        Database::pdo()->prepare('UPDATE ' . self::t('purchase_orders') . ' p SET total = (SELECT COALESCE(SUM(CASE WHEN kind = \'glass\' THEN price * COALESCE(JSON_EXTRACT(info, \'$.area_m2\'), 0) ELSE qty * price END), 0) FROM '
            . self::t('po_lines') . ' WHERE po_id = p.id) WHERE id = ?')->execute([$id]);
    }

    /** Приёмка: по строкам сколько пришло (материалы — на склад), статус — «принят» или «частично». */
    public static function receive(Request $r, array $p): array
    {
        self::locked('purchase_orders', (int)$p['id'], fn() => self::receiveRows($r, $p));
        return self::po($r, $p);
    }

    /**
     * Приёмка и списание — целиком или никак, и по одной: строка заказа (задания) занята до конца записи.
     * Второй такой же запрос (двойное нажатие, два сотрудника) ждёт и видит уже новый статус.
     */
    private static function locked(string $table, int $id, \Closure $do): mixed
    {
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $pdo->prepare('SELECT id FROM ' . self::t($table) . ' WHERE id = ? FOR UPDATE')->execute([$id]);
            $res = $do();
            $pdo->commit();
            return $res;
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    private static function receiveRows(Request $r, array $p): void
    {
        $po = self::findPo((int)$p['id']);
        if (in_array($po['status'], ['received', 'cancelled'], true)) throw new HttpException('Заказ уже закрыт', 409);
        $in = $r->json();
        $pdo = Database::pdo();
        $l = $pdo->prepare('SELECT * FROM ' . self::t('po_lines') . ' WHERE po_id = ?');
        $l->execute([$po['id']]);
        $lines = array_column($l->fetchAll(), null, 'id');
        $all = !empty($in['all']);
        $got = 0;
        foreach ($lines as $id => $line) {
            $left = (float)$line['qty'] - (float)$line['received'];
            $q = $all ? $left : (float)($in['lines'][$id] ?? $in['lines'][(string)$id] ?? 0);
            $q = round(max(0, min($q, max($left, $q))), 3);
            if ($q <= 0) continue;
            $pdo->prepare('UPDATE ' . self::t('po_lines') . ' SET received = received + ? WHERE id = ?')->execute([$q, $id]);
            if ($line['kind'] === 'item') self::move($line, $q, 'receipt', ['po_id' => $po['id'], 'note' => "Приход по {$po['number']}"]);
            $got++;
        }
        if (!$got) throw new HttpException('Укажите, сколько пришло', 422);
        $left = (float)$pdo->query('SELECT COALESCE(SUM(GREATEST(0, qty - received)), 0) FROM ' . self::t('po_lines') . ' WHERE po_id = ' . (int)$po['id'])->fetchColumn();
        $status = $left <= 0.0005 ? 'received' : 'partial';
        $pdo->prepare('UPDATE ' . self::t('purchase_orders') . ' SET status = ?, received_at = ? WHERE id = ?')
            ->execute([$status, $status === 'received' ? date('Y-m-d H:i:s') : null, $po['id']]);
        Audit::log('purchase_orders', (int)$po['id'], 'receive', "{$po['number']}: принято позиций — $got" . ($status === 'received' ? ', заказ закрыт' : ''));
    }

    public static function deletePo(Request $r, array $p): array
    {
        $po = self::findPo((int)$p['id']);
        if (!in_array($po['status'], ['draft', 'cancelled'], true)) throw new HttpException('Удалить можно черновик или отменённый заказ; отправленный — отмените', 409);
        $pdo = Database::pdo();
        foreach (['po_lines', 'po_orders'] as $t) $pdo->prepare('DELETE FROM ' . self::t($t) . ' WHERE po_id = ?')->execute([$po['id']]);
        $pdo->prepare('DELETE FROM ' . self::t('purchase_orders') . ' WHERE id = ?')->execute([$po['id']]);
        Audit::log('purchase_orders', (int)$po['id'], 'delete', "Удалён заказ поставщику {$po['number']}");
        return ['deleted' => (int)$po['id']];
    }

    /** Уже заказано у поставщиков для этих заказов клиентов (не отменённые заказы): ключ → количество. */
    public static function orderedFor(array $orderIds): array
    {
        if (!$orderIds) return [];
        $in = implode(',', array_map('intval', $orderIds));
        $rows = Database::pdo()->query('SELECT l.item_key, SUM(l.qty) qty FROM ' . self::t('po_lines') . ' l JOIN ' . self::t('purchase_orders') . " p ON p.id = l.po_id
            WHERE p.status <> 'cancelled' AND l.po_id IN (SELECT po_id FROM " . self::t('po_orders') . " WHERE order_id IN ($in)) GROUP BY l.item_key")->fetchAll(\PDO::FETCH_KEY_PAIR);
        return array_map('floatval', $rows);
    }

    /** Остатки склада: ключ → количество. */
    public static function onHand(): array
    {
        return array_map('floatval', Database::pdo()->query('SELECT item_key, qty FROM ' . self::t('stock'))->fetchAll(\PDO::FETCH_KEY_PAIR));
    }

    // ===================== Списание по заданию =====================

    /** Списать со склада материалы задания в цех (по потребности его заказов: профиль — хлыстами по раскрою). */
    public static function issueJob(Request $r, array $p): array
    {
        return self::locked('jobs', (int)$p['id'], fn() => self::issueRows($r, $p));
    }

    private static function issueRows(Request $r, array $p): array
    {
        $pdo = Database::pdo();
        $q = $pdo->prepare('SELECT * FROM ' . self::t('jobs') . ' WHERE id = ?');
        $q->execute([(int)$p['id']]);
        $job = $q->fetch() ?: throw new HttpException('Задание не найдено', 404);
        if ($job['issued_at'] && empty($r->json()['again'])) throw new HttpException('Материалы этого задания уже списаны ' . $job['issued_at'], 409);
        $oids = $pdo->query('SELECT order_id FROM ' . self::t('job_orders') . ' WHERE job_id = ' . (int)$job['id'])->fetchAll(\PDO::FETCH_COLUMN);
        $d = PurchaseController::needs(array_map('intval', $oids));
        $n = 0;
        foreach ($d['suppliers'] as $s) {
            foreach ($s['categories'] as $c) {
                foreach ($c['lines'] as $l) {
                    // Профиль уходит целыми хлыстами (обрезки — в деловые остатки и отход), остальное — по потребности
                    $qty = !empty($l['whips']) ? (float)$l['to_order'] : (float)$l['qty'];
                    if ($qty <= 0) continue;
                    self::move(['item_key' => $l['key'], 'category' => $l['category'], 'sku' => $l['sku'], 'name' => $l['name'], 'unit' => $l['unit']], -$qty, 'issue',
                        ['job_id' => (int)$job['id'], 'note' => "Списание по заданию {$job['number']}"]);
                    $n++;
                }
            }
        }
        $pdo->prepare('UPDATE ' . self::t('jobs') . ' SET issued_at = NOW() WHERE id = ?')->execute([$job['id']]);
        Audit::log('jobs', (int)$job['id'], 'issue', "Списаны материалы задания {$job['number']}: позиций — $n");
        return ['issued' => $n, 'issued_at' => date('Y-m-d H:i:s')];
    }

    // ===================== Деловые остатки =====================

    /** Сохранить деловые остатки раскроя на склад: [{sku, name, color?, len, qty}] (color — у москитного профиля). */
    public static function storeRemnants(Request $r): array
    {
        $in=$r->json();
        $source=mb_substr(trim((string)($in['source']??'')),0,120);
        $orders=array_values(array_unique(array_map('intval',(array)($in['order_ids']??[]))));
        sort($orders,SORT_NUMERIC);
        $used=array_values(array_map('intval',(array)($in['used']??[])));
        sort($used,SORT_NUMERIC);
        if ($used && ($used[0]<1 || count(array_unique($used))!==count($used))) throw new HttpException('Проверьте номера исходных остатков',422);
        $rows=[];$identity=[];$n=0;
        foreach ((array)($in['remnants']??[]) as $x) {
            $len=filter_var($x['len']??0,FILTER_VALIDATE_INT);
            $qty=filter_var($x['qty']??1,FILTER_VALIDATE_INT);
            $sku=trim((string)($x['sku']??''));
            $color=trim((string)($x['color']??''));
            if (!$len || $len<1 || $len>65535 || !$qty || $qty<1 || $n+$qty>50000 || $sku==='' || mb_strlen($sku)>60 || mb_strlen($color)>60)
                throw new HttpException('Проверьте артикулы, длину и количество остатков',422);
            $rows[]=[$qty,[$sku,mb_substr((string)($x['name']??''),0,255),$color!==''?$color:null,$len,$source]];
            $k=json_encode([$sku,$color,$len],JSON_THROW_ON_ERROR);
            $identity[$k]=($identity[$k]??0)+$qty;
            $n+=$qty;
        }
        if (!$n&&!$used) throw new HttpException('Нет остатков для проведения',422);
        ksort($identity);
        $key=hash('sha256',json_encode([$orders?:$source,$used,$identity],JSON_THROW_ON_ERROR));
        $pdo=Database::pdo();
        $pdo->beginTransaction();
        try {
            if ($orders) {
                $jobs=$pdo->query('SELECT * FROM '.self::t('jobs').' WHERE id IN (SELECT job_id FROM '.self::t('job_orders').' WHERE order_id IN ('.implode(',',$orders).')) FOR UPDATE')->fetchAll();
                $matched=false;
                foreach ($jobs as $job) {
                    $saved=json_decode((string)($job['cut_opt']??''),true)?:[];
                    if (!empty($saved['cut_posted']) && $saved['cut_posted']!==$key) throw new HttpException('Остатки задания уже проведены',409);
                    if (empty($saved['manual']) && empty($in['job_id'])) continue;
                    if ((int)($in['job_id']??0)!==(int)$job['id']) throw new HttpException('Проведите остатки из сохранённой карты задания',409);
                    $plan=ProductionController::sheetsData($job)['cutting'];
                    $expected=array_map('intval',$plan['order_ids']);sort($expected);
                    if ($plan['revision']!==($in['revision']??null)||$expected!==$orders||$used||$plan['errors']||$plan['remnants']!=($in['remnants']??null))
                        throw new HttpException('Карта изменилась. Обновите задание',409);
                    $matched=true;
                    $saved['cut_posted']=$key;
                    $pdo->prepare('UPDATE '.self::t('jobs').' SET cut_opt=? WHERE id=?')->execute([json_encode($saved),$job['id']]);
                }
                if (!empty($in['job_id'])&&!$matched) throw new HttpException('Задание не найдено',409);
            }
            $batch=$pdo->prepare('INSERT INTO '.self::t('remnant_batches').' (fingerprint,source,saved_count,used_count) VALUES (?,?,?,?)');
            try { $batch->execute([$key,$source,$n,count($used)]); }
            catch (\PDOException $e) {
                if ((int)($e->errorInfo[1]??0)!==1062) throw $e;
                $pdo->rollBack();
                return ['stored'=>0,'used'=>0,'duplicate'=>true];
            }
            if ($used) {
                $take=$pdo->prepare('UPDATE '.self::t('remnants')." SET status='used',used_at=NOW(),used_in=? WHERE status='free' AND id IN (".implode(',',$used).')');
                $take->execute([$source]);
                if ($take->rowCount()!==count($used)) throw new HttpException('Остаток уже использован или отсутствует. Пересчитайте раскрой.',409);
            }
            $ins=$pdo->prepare('INSERT INTO '.self::t('remnants').' (sku,name,color,len,source) VALUES (?,?,?,?,?)');
            foreach ($rows as [$qty,$row]) for ($i=0;$i<$qty;$i++) $ins->execute($row);
            Audit::log('remnants',null,'create',"Деловые остатки · принято $n шт, использовано ".count($used)." ($source)");
            $pdo->commit();
            return ['stored'=>$n,'used'=>count($used)];
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    public static function locateRemnant(Request $r,array $p): array
    {
        $in=$r->json();
        $id=(int)$p['id'];
        $place=trim((string)($in['place']??''));
        if (mb_strlen($place)>60 || preg_match('/[[:cntrl:]]/u',$place)) throw new HttpException('Адрес должен занимать одну строку до 60 символов',422);
        $pdo=Database::pdo();
        $pdo->beginTransaction();
        try {
            $lock=$pdo->prepare('SELECT id FROM '.self::t('remnants')." WHERE id=? AND status='free' FOR UPDATE");
            $lock->execute([$id]);
            if (!$lock->fetchColumn()) throw new HttpException('Остатка уже нет на складе. Обновите список.',409);
            $t=self::t('remnant_places');
            $get=$pdo->prepare("SELECT place,revision FROM $t WHERE remnant_id=? FOR UPDATE");
            $get->execute([$id]);
            $old=$get->fetch();
            $rev=(int)($old['revision']??0);
            if ((int)($in['revision']??-1)!==$rev) throw new HttpException('Адрес уже изменён. Обновите список.',409);
            if (($old['place']??'')!==$place) {
                $pdo->prepare("INSERT INTO $t (remnant_id,place,revision) VALUES (?,?,?) ON DUPLICATE KEY UPDATE place=VALUES(place),revision=VALUES(revision)")->execute([$id,$place,++$rev]);
                Audit::log('remnants',$id,'update',"Адрес R$id · ".($old['place']??'—').' → '.($place?:'—'));
            }
            $pdo->commit();
            return ['place'=>$place,'revision'=>$rev];
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    public static function deleteRemnant(Request $r, array $p): array
    {
        Database::pdo()->prepare('UPDATE ' . self::t('remnants') . " SET status = 'used', used_at = NOW(), used_in = 'списан вручную' WHERE status = 'free' AND id = ?")->execute([(int)$p['id']]);
        return ['ok' => true];
    }

    /** Свободные деловые остатки по артикулу: sku (у москитного профиля с цветом — sku|цвет) → [[id, len]] (длинные первыми). */
    public static function freeRemnants(): array
    {
        $out = [];
        foreach (Database::pdo()->query('SELECT r.id,r.sku,r.color,r.len,p.place FROM '.self::t('remnants').' r LEFT JOIN '.self::t('remnant_places')." p ON p.remnant_id=r.id WHERE r.status='free' ORDER BY r.len DESC,r.id")->fetchAll() as $x) {
            $out[$x['sku'] . ((string)$x['color'] !== '' ? '|' . $x['color'] : '')][] = ['id' => (int)$x['id'], 'len' => (int)$x['len'], 'place'=>$x['place']];
        }
        return $out;
    }

    private static function date(mixed $v): ?string
    {
        $v = (string)($v ?? '');
        if ($v === '') return null;
        if (!CrmController::isDate($v)) throw new HttpException('Неверная дата (ГГГГ-ММ-ДД)', 422);
        return $v;
    }
}
