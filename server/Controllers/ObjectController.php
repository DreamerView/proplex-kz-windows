<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Database;
use App\HttpException;
use App\Request;

/**
 * Доп. расходы заказа (доставка, разгрузка, брак, переделка, риски, налоги…)
 * и ход объектового заказа: изготовлено → отгружено → смонтировано → принято, брак и переделка.
 */
final class ObjectController
{
    /** Виды доп. расходов: название, значок, по умолчанию в цене клиенту или наш расход. */
    public const KINDS = [
        'delivery' => ['Доставка', '🚚', true],
        'unload' => ['Разгрузка / подъём', '🏗', true],
        'install' => ['Доп. монтажные работы', '🔧', true],
        'dismantle' => ['Демонтаж, вывоз мусора', '🧹', true],
        'materials' => ['Доп. материалы (пена, откосы…)', '📦', true],
        'travel' => ['Выезд, командировка, проживание', '🧳', false],
        'defect' => ['Брак', '⚠', false],
        'redo' => ['Переделка / замена', '♻', false],
        'risk' => ['Риски, резерв', '🛡', false],
        'tax' => ['Налоги и сборы', '🏛', false],
        'agent' => ['Агентские, комиссия', '🤝', false],
        'other' => ['Прочее', '•', false],
    ];

    /** Этапы объекта: что учитываем по каждому изделию. */
    public const STAGES = [
        'ready' => 'Изготовлено',
        'shipped' => 'Отгружено',
        'installed' => 'Смонтировано',
        'accepted' => 'Принято заказчиком',
        'defect' => 'Брак',
        'redo' => 'Переделано / заменено',
    ];

    public static function costs(int $orderId, float $total): array
    {
        $s = Database::pdo()->prepare('SELECT * FROM ' . Database::table('order_costs') . ' WHERE order_id = ? ORDER BY billable DESC, cost_date IS NULL, cost_date, id');
        $s->execute([$orderId]);
        return array_map(function ($c) use ($total) {
            $c['sum'] = $c['pct'] !== null ? round($total * (float)$c['pct'] / 100, 2) : round((float)$c['qty'] * (float)$c['price'], 2);
            return $c;
        }, $s->fetchAll());
    }

    public static function events(int $orderId): array
    {
        $s = Database::pdo()->prepare('SELECT * FROM ' . Database::table('order_events') . ' WHERE order_id = ? ORDER BY event_date DESC, id DESC');
        $s->execute([$orderId]);
        return $s->fetchAll();
    }

    /** По изделиям: количество и сколько прошло каждый этап; итог по заказу. */
    public static function progress(array $items, array $events): array
    {
        $by = [];
        foreach ($events as $e) {
            $k = (int)($e['calc_id'] ?? 0);
            $by[$k][$e['stage']] = ($by[$k][$e['stage']] ?? 0) + (float)$e['qty'];
        }
        $rows = [];
        $sum = array_fill_keys(array_keys(self::STAGES), 0.0) + ['qty' => 0.0];
        foreach ($items as $it) {
            $q = (float)$it['quantity'];
            $st = [];
            foreach (array_keys(self::STAGES) as $k) $st[$k] = (float)($by[(int)$it['id']][$k] ?? 0);
            $rows[] = ['calc_id' => (int)$it['id'], 'name' => $it['name'], 'qty' => $q] + $st;
            $sum['qty'] += $q;
            foreach ($st as $k => $v) $sum[$k] += $v;
        }
        return ['items' => $rows, 'total' => $sum];
    }

    // ---------- Доп. расходы ----------

    public static function storeCost(Request $r, array $p): array
    {
        $id = (int)$p['id'];
        CrmController::head($id); // доступ и наличие
        $d = self::cleanCost($r->json(), true);
        if ($d['billable']) \App\Orders::assertUnlocked($id); // «в цене клиенту» меняет сумму заказа
        $d['order_id'] = $id;
        $cols = array_keys($d);
        Database::pdo()->prepare('INSERT INTO ' . Database::table('order_costs') . ' (`' . implode('`, `', $cols) . '`) VALUES (' . implode(', ', array_fill(0, count($cols), '?')) . ')')
            ->execute(array_values($d));
        http_response_code(201);
        return CrmController::order($r, $p);
    }

    public static function updateCost(Request $r, array $p): array
    {
        $orderId = self::ownerOf('order_costs', (int)$p['id'], 'Расход не найден');
        CrmController::head($orderId); // доступ до записи: менеджер «только свои» не меняет чужой заказ
        $d = self::cleanCost($r->json(), false);
        if (self::billable((int)$p['id']) || !empty($d['billable'])) \App\Orders::assertUnlocked($orderId);
        if ($d) {
            $set = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($d)));
            Database::pdo()->prepare('UPDATE ' . Database::table('order_costs') . " SET $set WHERE id = ?")->execute([...array_values($d), (int)$p['id']]);
        }
        return CrmController::order($r, ['id' => $orderId]);
    }

    public static function destroyCost(Request $r, array $p): array
    {
        $orderId = self::ownerOf('order_costs', (int)$p['id'], 'Расход не найден');
        CrmController::head($orderId); // доступ до удаления
        if (self::billable((int)$p['id'])) \App\Orders::assertUnlocked($orderId);
        Database::pdo()->prepare('DELETE FROM ' . Database::table('order_costs') . ' WHERE id = ?')->execute([(int)$p['id']]);
        return CrmController::order($r, ['id' => $orderId]);
    }

    private static function cleanCost(array $in, bool $create): array
    {
        $d = [];
        $errors = [];
        if ($create || array_key_exists('kind', $in)) $d['kind'] = isset(self::KINDS[$in['kind'] ?? '']) ? $in['kind'] : 'other';
        if ($create || array_key_exists('name', $in)) {
            $name = mb_substr(trim((string)($in['name'] ?? '')), 0, 160);
            $d['name'] = $name !== '' ? $name : self::KINDS[$d['kind'] ?? 'other'][0];
        }
        foreach (['qty' => 1, 'price' => 0] as $k => $def) {
            if ($create || array_key_exists($k, $in)) $d[$k] = round((float)($in[$k] ?? $def), $k === 'qty' ? 3 : 2);
        }
        // Больше не помещается в базу (qty DECIMAL(10,3), price DECIMAL(12,2)) — отказ, а не ошибка 500
        if (isset($d['qty']) && (!is_finite($d['qty']) || abs($d['qty']) >= 1e7)) $errors['qty'] = 'Слишком большое количество';
        if (isset($d['price']) && !CrmController::isMoney($d['price'])) $errors['price'] = 'Слишком большая сумма';
        if ($create || array_key_exists('pct', $in)) {
            $v = $in['pct'] ?? null;
            $d['pct'] = $v === null || $v === '' ? null : round((float)$v, 3);
            if ($d['pct'] !== null && ($d['pct'] < 0 || $d['pct'] > 100)) $errors['pct'] = 'Процент 0–100';
        }
        if ($create || array_key_exists('billable', $in)) {
            $d['billable'] = array_key_exists('billable', $in) ? ($in['billable'] ? 1 : 0) : (self::KINDS[$d['kind']][2] ? 1 : 0);
        }
        if (array_key_exists('cost_date', $in)) {
            $v = (string)$in['cost_date'];
            if ($v !== '' && !CrmController::isDate($v)) $errors['cost_date'] = 'Неверная дата (ГГГГ-ММ-ДД)';
            $d['cost_date'] = $v === '' ? null : $v;
        }
        if (array_key_exists('note', $in)) $d['note'] = ($v = mb_substr(trim((string)$in['note']), 0, 255)) === '' ? null : $v;
        if ($errors) throw new HttpException('Ошибка валидации', 422, $errors);
        return $d;
    }

    // ---------- Ход объекта ----------

    public static function storeEvent(Request $r, array $p): array
    {
        $id = (int)$p['id'];
        CrmController::head($id); // доступ и наличие
        $in = $r->json();
        $stage = (string)($in['stage'] ?? '');
        $qty = round((float)($in['qty'] ?? 0), 2);
        $date = (string)($in['event_date'] ?? date('Y-m-d'));
        $calc = isset($in['calc_id']) && $in['calc_id'] !== '' && $in['calc_id'] !== null ? (int)$in['calc_id'] : null;
        $errors = [];
        if (!isset(self::STAGES[$stage])) $errors['stage'] = 'Выберите этап';
        if ($qty == 0.0) $errors['qty'] = 'Укажите количество (исправление — с минусом)';
        elseif (!is_finite($qty) || abs($qty) >= 1e8) $errors['qty'] = 'Слишком большое количество'; // qty DECIMAL(10,2)
        if (!CrmController::isDate($date)) $errors['event_date'] = 'Неверная дата (ГГГГ-ММ-ДД)';
        if ($calc) {
            $s = Database::pdo()->prepare('SELECT COUNT(*) FROM ' . Database::table('calculations') . ' WHERE id = ? AND order_id = ?');
            $s->execute([$calc, $id]);
            if (!$s->fetchColumn()) $errors['calc_id'] = 'Изделие не из этого заказа';
        }
        if ($errors) throw new HttpException('Ошибка валидации', 422, $errors);
        $note = mb_substr(trim((string)($in['note'] ?? '')), 0, 255) ?: null;
        Database::pdo()->prepare('INSERT INTO ' . Database::table('order_events') . ' (order_id, calc_id, stage, qty, event_date, note) VALUES (?, ?, ?, ?, ?, ?)')
            ->execute([$id, $calc, $stage, $qty, $date, $note]);
        http_response_code(201);
        return CrmController::order($r, $p);
    }

    public static function destroyEvent(Request $r, array $p): array
    {
        $orderId = self::ownerOf('order_events', (int)$p['id'], 'Запись не найдена');
        CrmController::head($orderId); // доступ до удаления
        Database::pdo()->prepare('DELETE FROM ' . Database::table('order_events') . ' WHERE id = ?')->execute([(int)$p['id']]);
        return CrmController::order($r, ['id' => $orderId]);
    }

    /** Расход «в цене клиенту» (входит в сумму заказа). */
    private static function billable(int $costId): bool
    {
        $s = Database::pdo()->prepare('SELECT billable FROM ' . Database::table('order_costs') . ' WHERE id = ?');
        $s->execute([$costId]);
        return (bool)$s->fetchColumn();
    }

    private static function ownerOf(string $table, int $id, string $err): int
    {
        $s = Database::pdo()->prepare('SELECT order_id FROM ' . Database::table($table) . ' WHERE id = ?');
        $s->execute([$id]);
        return (int)($s->fetchColumn() ?: throw new HttpException($err, 404));
    }
}
