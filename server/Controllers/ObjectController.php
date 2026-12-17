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
        // Комплектация заказа (товары номенклатуры с ценой продажи, KitController) и доплата дилера за изменение заказа в цеху
        'kit' => ['Комплектация', '🧰', true],
        'change_fee' => ['Доплата за изменение заказа', '✎', true],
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

    /**
     * Расходы заказа с суммой (sum). Процент «в цене клиенту» — от суммы без процентных расходов ($billBase, как в сумме заказа),
     * наш процент — от суммы заказа. Так строки «в цене» в КП складываются в «Итого».
     */
    public static function costs(int $orderId, float $total, ?float $billBase = null): array
    {
        $s = Database::pdo()->prepare('SELECT * FROM ' . Database::table('order_costs') . ' WHERE order_id = ? ORDER BY billable DESC, cost_date IS NULL, cost_date, id');
        $s->execute([$orderId]);
        return array_map(function ($c) use ($total, $billBase) {
            $base = (int)$c['billable'] && $billBase !== null ? $billBase : $total;
            $c['sum'] = $c['pct'] !== null ? round($base * (float)$c['pct'] / 100, 2) : round((float)$c['qty'] * (float)$c['price'], 2);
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

    // ---------- Объектовый режим: условия объекта (настройки «Объекты», КП, договор) ----------

    /** Тексты объекта из настроек — то, что можно показать клиенту (без наценки и скидки). */
    public const TEXT_KEYS = ['obj_kp_title', 'obj_kp_intro', 'obj_stages', 'obj_pay_schedule', 'obj_warranty', 'obj_risks', 'obj_exclusions'];

    /** Тексты объекта из настроек: ключ → текст (нет настройки — пусто). */
    public static function texts(): array
    {
        $out = [];
        foreach (self::TEXT_KEYS as $k) $out[$k] = (string)(CrmController::setting($k) ?? '');
        return $out;
    }

    /** Число из настройки объекта (наценка, скидка, риски); пусто или не число — null. */
    public static function num(string $key): ?float
    {
        $v = str_replace(',', '.', trim((string)(CrmController::setting($key) ?? '')));
        return $v !== '' && is_numeric($v) ? (float)$v : null;
    }

    /**
     * График оплаты из текста: строка — платёж «Аванс — 50%» (процент в конце строки). → [['t' => название, 'pct' => процент], …].
     * Пустой текст — пустой график. Строка без процента или сумма не 100% — отказ 422 с текстом для поля $field.
     */
    public static function schedule(string $text, string $field = 'pay_schedule'): array
    {
        $rows = [];
        $bad = fn(string $msg) => new HttpException('Ошибка валидации', 422, [$field => $msg]);
        foreach (preg_split('/\r\n|\r|\n/', $text) ?: [] as $ln) {
            $ln = trim($ln);
            if ($ln === '') continue;
            if (!preg_match('/^(.*?)[\s:—–-]*(\d+(?:[.,]\d+)?)\s*%?$/u', $ln, $m)) throw $bad("«{$ln}»: в конце строки нужен процент, например «Аванс — 50%»");
            $pct = (float)str_replace(',', '.', $m[2]);
            if ($pct <= 0 || $pct > 100) throw $bad("«{$ln}»: процент платежа — от 0 до 100");
            $rows[] = ['t' => mb_substr(trim($m[1]), 0, 120) ?: 'Платёж ' . (count($rows) + 1), 'pct' => $pct];
        }
        if (count($rows) > 12) throw $bad('Не больше 12 платежей');
        $sum = array_sum(array_column($rows, 'pct'));
        if ($rows && abs($sum - 100) > 0.001) throw $bad('Сумма платежей — ' . round($sum, 2) . '%, а нужно 100%');
        return $rows;
    }

    /** Платежи графика с суммами от $total: все, кроме последнего, — до тенге; последний — остаток (строки в сумме = $total). */
    public static function amounts(array $rows, float $total): array
    {
        $out = [];
        $acc = 0.0;
        $last = count($rows) - 1;
        foreach ($rows as $i => $r) {
            $sum = $i === $last ? round($total - $acc, 2) : round($total * $r['pct'] / 100);
            $acc += $sum;
            $out[] = $r + ['sum' => $sum];
        }
        return $out;
    }

    /** График объекта для заказа: свой у заказа или из настроек; битый (правили в базе) — пустой. */
    public static function orderSchedule(array $order): array
    {
        $text = trim((string)($order['pay_schedule'] ?? '')) ?: (string)(CrmController::setting('obj_pay_schedule') ?? '');
        try {
            return self::schedule($text);
        } catch (HttpException) {
            return [];
        }
    }

    /** Условия объекта для договора: график с суммами, гарантия, риски, этапы, исключения (свои у заказа или из настроек). */
    public static function terms(array $order): array
    {
        $t = self::texts();
        return [
            'schedule' => self::amounts(self::orderSchedule($order), (float)$order['total']),
            'warranty' => trim((string)($order['obj_warranty'] ?? '')) ?: ($t['obj_warranty'] ?: (string)(CrmController::setting('kp_warranty') ?? '')),
            'risks' => trim((string)($order['obj_risks'] ?? '')) ?: $t['obj_risks'],
            'stages' => $t['obj_stages'],
            'exclusions' => $t['obj_exclusions'],
        ];
    }

    /** Аванс объекта (процент первого платежа графика) — для счёта на предоплату; не объект или графика нет — null. */
    public static function advancePct(array $order): ?float
    {
        if (empty($order['is_object'])) return null;
        $rows = self::orderSchedule($order);
        return $rows ? (float)$rows[0]['pct'] : null;
    }
}
