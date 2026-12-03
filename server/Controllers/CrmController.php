<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Database;
use App\HttpException;
use App\Request;

/** Клиенты, заказы, оплаты и данные для коммерческого предложения. */
final class CrmController
{
    /** Воронка заказа: от расчёта и заявки до монтажа (как в оконных CRM). */
    public const STATUSES = [
        'draft' => 'Черновик',
        'new' => 'Новая заявка',
        'measure' => 'Замер назначен',
        'measured' => 'Замер выполнен',
        'offer' => 'КП отправлено',
        'contract' => 'Договор подписан',
        'prepaid' => 'Предоплата получена',
        'production' => 'В производстве',
        'ready' => 'Готов к монтажу',
        'installing' => 'Монтаж',
        'done' => 'Завершён',
        'lost' => 'Отказ',
    ];
    /** Этапы — крупные шаги воронки: фильтр списка заказов и шкала в заказе. */
    public const STAGES = [
        'sale' => ['Продажа', ['draft', 'new', 'measure', 'measured', 'offer']],
        'deal' => ['Договор и оплата', ['contract', 'prepaid']],
        'work' => ['Производство', ['production', 'ready']],
        'install' => ['Монтаж', ['installing']],
        'done' => ['Завершены', ['done']],
        'lost' => ['Отказы', ['lost']],
    ];
    public const PAY_METHODS = ['cash' => 'Наличные', 'card' => 'Карта', 'transfer' => 'Перевод', 'kaspi' => 'Kaspi', 'invoice' => 'Безнал по счёту'];

    // ---------- Клиенты ----------

    public static function clients(Request $r): array
    {
        $q = trim((string)($r->query['q'] ?? ''));
        $where = '';
        $args = [];
        if ($q !== '') {
            $where = 'WHERE c.name LIKE ? OR c.phone LIKE ? OR c.phone2 LIKE ? OR c.email LIKE ? OR c.bin_iin LIKE ?';
            $args = array_fill(0, 5, "%$q%");
        }
        $stmt = Database::pdo()->prepare('SELECT c.*, COUNT(o.id) AS orders_count, MAX(o.created_at) AS last_order_at FROM '
            . Database::table('clients') . ' c LEFT JOIN ' . Database::table('orders') . " o ON o.client_id = c.id $where GROUP BY c.id ORDER BY c.updated_at DESC LIMIT 500");
        $stmt->execute($args);
        $clients = $stmt->fetchAll();
        // Суммы и долги по всем заказам клиента
        $sums = [];
        foreach (self::orderRows('o.client_id IS NOT NULL') as $o) {
            $sums[$o['client_id']]['total'] = ($sums[$o['client_id']]['total'] ?? 0) + ($o['status'] === 'lost' ? 0 : $o['total']);
            $sums[$o['client_id']]['debt'] = ($sums[$o['client_id']]['debt'] ?? 0) + ($o['status'] === 'lost' ? 0 : $o['debt']);
        }
        foreach ($clients as &$c) {
            $c['total'] = round($sums[$c['id']]['total'] ?? 0, 2);
            $c['debt'] = round($sums[$c['id']]['debt'] ?? 0, 2);
        }
        return ['data' => $clients];
    }

    public static function client(Request $r, array $p): array
    {
        $client = self::findClient((int)$p['id']);
        $orders = self::orderRows('o.client_id = ' . (int)$p['id']);
        $active = array_filter($orders, fn($o) => $o['status'] !== 'lost');
        return ['data' => $client + [
            'orders' => $orders,
            'summary' => [
                'orders' => count($orders),
                'total' => round(array_sum(array_column($active, 'total')), 2),
                'paid' => round(array_sum(array_column($orders, 'paid')), 2),
                'debt' => round(array_sum(array_column($active, 'debt')), 2),
            ],
        ]];
    }

    public static function storeClient(Request $r): array
    {
        $d = self::cleanClient($r->json());
        $cols = array_keys($d);
        Database::pdo()->prepare('INSERT INTO ' . Database::table('clients') . ' (`' . implode('`,`', $cols) . '`) VALUES ('
            . implode(',', array_fill(0, count($cols), '?')) . ')')->execute(array_values($d));
        http_response_code(201);
        return ['data' => self::findClient((int)Database::pdo()->lastInsertId())];
    }

    public static function updateClient(Request $r, array $p): array
    {
        $id = (int)$p['id'];
        self::findClient($id);
        $d = self::cleanClient($r->json());
        $set = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($d)));
        Database::pdo()->prepare('UPDATE ' . Database::table('clients') . " SET $set WHERE id = ?")->execute([...array_values($d), $id]);
        return ['data' => self::findClient($id)];
    }

    public static function destroyClient(Request $r, array $p): array
    {
        $id = (int)$p['id'];
        self::findClient($id);
        $n = Database::pdo()->prepare('SELECT COUNT(*) FROM ' . Database::table('orders') . ' WHERE client_id = ?');
        $n->execute([$id]);
        if ($n->fetchColumn() > 0) {
            throw new HttpException('У клиента есть заказы — удалите или перенесите их сначала', 409);
        }
        Database::pdo()->prepare('DELETE FROM ' . Database::table('clients') . ' WHERE id = ?')->execute([$id]);
        return ['deleted' => $id];
    }

    private static function cleanClient(array $in): array
    {
        $str = fn($k, $max = 160) => ($v = trim((string)($in[$k] ?? ''))) === '' ? null : mb_substr($v, 0, $max);
        $d = [
            'type' => ($in['type'] ?? 'person') === 'company' ? 'company' : 'person',
            'name' => $str('name'),
            'contact_person' => $str('contact_person', 120),
            'phone' => $str('phone', 30),
            'phone2' => $str('phone2', 30),
            'email' => $str('email', 120),
            'address' => $str('address', 255),
            'bin_iin' => $str('bin_iin', 20),
            'source' => $str('source', 60),
            'notes' => $str('notes', 4000),
        ];
        $errors = [];
        if (!$d['name']) $errors['name'] = $d['type'] === 'company' ? 'Укажите название организации' : 'Укажите ФИО клиента';
        if ($d['email'] && !filter_var($d['email'], FILTER_VALIDATE_EMAIL)) $errors['email'] = 'Некорректный e-mail';
        if ($d['bin_iin'] && !preg_match('/^\d{12}$/', $d['bin_iin'])) $errors['bin_iin'] = 'БИН/ИИН — 12 цифр';
        if ($errors) throw new HttpException('Ошибка валидации', 422, $errors);
        return $d;
    }

    private static function findClient(int $id): array
    {
        $s = Database::pdo()->prepare('SELECT * FROM ' . Database::table('clients') . ' WHERE id = ?');
        $s->execute([$id]);
        return $s->fetch() ?: throw new HttpException('Клиент не найден', 404);
    }

    // ---------- Заказы ----------

    /** Заказы с суммами: позиции − скидка + доп. услуги, оплачено, долг, маржа. */
    private static function orderRows(string $where = '1 = 1', array $args = []): array
    {
        $o = Database::table('orders');
        $c = Database::table('calculations');
        $p = Database::table('payments');
        $cl = Database::table('clients');
        $oc = Database::table('order_costs');
        $stmt = Database::pdo()->prepare("SELECT o.*, cl.name AS client_name, cl.phone AS client_phone,
                COALESCE(i.items_sum, 0) AS items_sum, COALESCE(i.items_cost, 0) AS items_cost, COALESCE(i.items_qty, 0) AS items_qty,
                COALESCE(pay.paid, 0) AS paid,
                COALESCE(oc.bill_fix, 0) AS bill_fix, COALESCE(oc.bill_pct, 0) AS bill_pct, COALESCE(oc.own_fix, 0) AS own_fix, COALESCE(oc.own_pct, 0) AS own_pct
            FROM $o o
            LEFT JOIN $cl cl ON cl.id = o.client_id
            LEFT JOIN (SELECT order_id,
                    SUM(CASE WHEN billable = 1 AND pct IS NULL THEN qty * price ELSE 0 END) bill_fix, SUM(CASE WHEN billable = 1 THEN COALESCE(pct, 0) ELSE 0 END) bill_pct,
                    SUM(CASE WHEN billable = 0 AND pct IS NULL THEN qty * price ELSE 0 END) own_fix, SUM(CASE WHEN billable = 0 THEN COALESCE(pct, 0) ELSE 0 END) own_pct
                FROM $oc GROUP BY order_id) oc ON oc.order_id = o.id
            LEFT JOIN (SELECT order_id, SUM(total_price) items_sum, SUM(total_cost) items_cost, SUM(quantity) items_qty FROM $c WHERE order_id IS NOT NULL GROUP BY order_id) i ON i.order_id = o.id
            LEFT JOIN (SELECT order_id, SUM(amount) paid FROM $p GROUP BY order_id) pay ON pay.order_id = o.id
            WHERE $where ORDER BY o.created_at DESC, o.id DESC LIMIT 1000");
        $stmt->execute($args);
        return array_map(self::withTotals(...), $stmt->fetchAll());
    }

    /** Значение настройки (кэш на запрос). */
    public static function setting(string $key): ?string
    {
        static $all = null;
        $all ??= Database::pdo()->query('SELECT skey, value FROM ' . Database::table('settings'))->fetchAll(\PDO::FETCH_KEY_PAIR);
        return $all[$key] ?? null;
    }

    private static function withTotals(array $o): array
    {
        $items = (float)$o['items_sum'];
        $discount = round($items * (float)$o['discount_pct'] / 100, 2);
        // Доп. расходы «в цене клиенту»: суммой и процентом от суммы заказа
        $base = $items - $discount + (float)$o['extra_price'] + (float)($o['bill_fix'] ?? 0);
        $billPct = round($base * (float)($o['bill_pct'] ?? 0) / 100, 2);
        $total = round($base + $billPct, 2);
        // Наши расходы (не в цене): суммой и процентом; налог — с выручки
        $own = round((float)($o['own_fix'] ?? 0) + $total * (float)($o['own_pct'] ?? 0) / 100, 2);
        $taxPct = $o['tax_pct'] !== null && $o['tax_pct'] !== '' ? (float)$o['tax_pct'] : (float)(self::setting('tax_pct') ?? 0);
        $tax = round($total * $taxPct / 100, 2);
        $o['discount'] = $discount;
        $o['total'] = $total;
        $o['costs_bill'] = round((float)($o['bill_fix'] ?? 0) + $billPct, 2);
        $o['costs_own'] = $own;
        $o['tax_pct_eff'] = $taxPct;
        $o['tax'] = $tax;
        // Маржа — по изделиям; прибыль — после доп. расходов и налога
        $o['margin'] = round($total - (float)$o['items_cost'] - (float)($o['bill_fix'] ?? 0) - $billPct, 2);
        $o['profit'] = round($total - (float)$o['items_cost'] - $own - $tax - (float)($o['bill_fix'] ?? 0) - $billPct, 2);
        $o['debt'] = round($total - (float)$o['paid'], 2);
        $o['status_label'] = self::STATUSES[$o['status']] ?? $o['status'];
        return $o;
    }

    public static function orders(Request $r): array
    {
        $where = ['1 = 1'];
        $args = [];
        if (!empty($r->query['status']) && isset(self::STATUSES[$r->query['status']])) {
            $where[] = 'o.status = ?';
            $args[] = $r->query['status'];
        } elseif (!empty($r->query['stage']) && isset(self::STAGES[$r->query['stage']])) {
            $list = self::STAGES[$r->query['stage']][1];
            $where[] = 'o.status IN (' . implode(',', array_fill(0, count($list), '?')) . ')';
            array_push($args, ...$list);
        }
        if (($q = trim((string)($r->query['q'] ?? ''))) !== '') {
            $where[] = '(o.number LIKE ? OR cl.name LIKE ? OR cl.phone LIKE ? OR o.object_address LIKE ?)';
            array_push($args, "%$q%", "%$q%", "%$q%", "%$q%");
        }
        [$own, $ownArgs] = self::scope();
        if ($own) { $where[] = $own; array_push($args, ...$ownArgs); }
        $rows = array_map(\App\Auth::hideCost(...), self::orderRows(implode(' AND ', $where), $args));
        $cq = Database::pdo()->prepare('SELECT status, COUNT(*) n FROM ' . Database::table('orders') . ' o' . ($own ? " WHERE $own" : '') . ' GROUP BY status');
        $cq->execute($ownArgs);
        $counts = $cq->fetchAll(\PDO::FETCH_KEY_PAIR);
        return ['data' => $rows, 'statuses' => self::STATUSES, 'counts' => $counts, 'stages' => self::stages()];
    }

    /** Этапы для клиента: ключ, название, статусы. */
    public static function stages(): array
    {
        return array_map(fn($k, $v) => ['k' => $k, 't' => $v[0], 'statuses' => $v[1]], array_keys(self::STAGES), self::STAGES);
    }

    /** Менеджер без права «все заказы» видит только свои (где он ответственный). */
    /** Просмотр по ссылке клиента: заказ уже найден по ключу — ограничение «только свои» не действует. */
    private static bool $publicView = false;

    private static function scope(): array
    {
        if (self::$publicView) return ['', []];
        if (\App\Auth::allOrders()) return ['', []];
        return ['o.manager_id = ?', [\App\Auth::id() ?? 0]];
    }

    public static function order(Request $r, array $p): array
    {
        $id = (int)$p['id'];
        [$own, $ownArgs] = self::scope();
        $rows = self::orderRows('o.id = ?' . ($own ? " AND $own" : ''), [$id, ...$ownArgs]);
        $order = $rows[0] ?? throw new HttpException('Заказ не найден', 404);
        if (!self::$publicView && !$order['frozen_at'] && in_array($order['status'], \App\Orders::FROZEN_FROM, true) && $r->method === 'GET') {
            \App\Orders::freeze($id, 'заказ уже в работе');
            $order['frozen_at'] = date('Y-m-d H:i:s');
        }
        $order['client'] = $order['client_id'] ? self::findClient((int)$order['client_id']) : null;
        $order['items'] = self::items($id);
        $pay = Database::pdo()->prepare('SELECT * FROM ' . Database::table('payments') . ' WHERE order_id = ? ORDER BY paid_at, id');
        $pay->execute([$id]);
        $order['payments'] = $pay->fetchAll();
        $order['costs'] = ObjectController::costs($id, (float)$order['total']);
        $order['events'] = ObjectController::events($id);
        $order['progress'] = ObjectController::progress($order['items'], $order['events']);
        $order['items'] = array_map(fn($it) => ['snapshot' => $it['snapshot'] ? \App\Auth::hideCost($it['snapshot']) : null] + \App\Auth::hideCost($it), $order['items']);
        $order = \App\Auth::hideCost($order);
        $order['frozen'] = !empty($order['frozen_at']);
        return ['data' => $order, 'statuses' => self::STATUSES, 'order_stages' => self::stages(), 'pay_methods' => self::PAY_METHODS,
            'cost_kinds' => ObjectController::KINDS, 'stages' => ObjectController::STAGES, 'tax_default' => (float)(self::setting('tax_pct') ?? 0), 'show_weight' => self::setting('show_weight') === '1', 'show_thermal' => self::setting('show_thermal') === '1', 'risk_default' => (float)(self::setting('risk_pct') ?? 0)];
    }

    private static function items(int $orderId): array
    {
        $s = Database::pdo()->prepare('SELECT id, name, position, quantity, total_cost, total_price, snapshot, updated_at FROM '
            . Database::table('calculations') . ' WHERE order_id = ? ORDER BY position, id');
        $s->execute([$orderId]);
        return array_map(function ($row) {
            $row['snapshot'] = $row['snapshot'] ? json_decode($row['snapshot'], true) : null;
            return $row;
        }, $s->fetchAll());
    }

    public static function storeOrder(Request $r): array
    {
        $in = $r->json();
        $d = self::cleanOrder($in);
        $d['number'] = self::nextNumber();
        $d['status'] ??= 'new';
        // Без клиента — пока только расчёт: черновик; станет заявкой, когда появится клиент
        if ($d['status'] === 'new' && empty($d['client_id'])) $d['status'] = 'draft';
        // Ответственный — кто создал заказ (если не указан)
        if (!array_key_exists('manager_id', $d) && \App\Auth::id()) {
            $d['manager_id'] = \App\Auth::id();
            $d['manager'] ??= \App\Auth::user()['name'] ?? null;
        }
        $cols = array_keys($d);
        Database::pdo()->prepare('INSERT INTO ' . Database::table('orders') . ' (`' . implode('`,`', $cols) . '`) VALUES ('
            . implode(',', array_fill(0, count($cols), '?')) . ')')->execute(array_values($d));
        http_response_code(201);
        return self::order($r, ['id' => (int)Database::pdo()->lastInsertId()]);
    }

    public static function updateOrder(Request $r, array $p): array
    {
        $id = (int)$p['id'];
        $before = self::order($r, $p)['data'];
        $in = $r->json();
        // Обновить зафиксированную спецификацию / снять или поставить фиксацию — отдельные действия
        if (!empty($in['refresh_spec'])) {
            $res = \App\Orders::refresh($id);
            return self::order($r, $p) + ['refresh' => $res];
        }
        $d = self::cleanOrder($in);
        // У черновика появился клиент — это уже заявка
        if ($before['status'] === 'draft' && !empty($d['client_id']) && !isset($d['status'])) $d['status'] = 'new';
        if ($d) {
            $set = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($d)));
            Database::pdo()->prepare('UPDATE ' . Database::table('orders') . " SET $set WHERE id = ?")->execute([...array_values($d), $id]);
            if (isset($d['status'])) \App\Orders::onStatus($id, (string)$before['status'], (string)$d['status']);
            $other = array_diff(array_keys($d), ['status']);
            if ($other) {
                $names = ['discount_pct' => 'скидка', 'extra_price' => 'доп. услуги', 'tax_pct' => 'налог', 'client_id' => 'клиент', 'measure_date' => 'дата замера',
                    'install_date' => 'дата монтажа', 'object_address' => 'адрес', 'manager' => 'менеджер', 'manager_id' => 'менеджер', 'notes' => 'заметки', 'is_object' => 'объектовый'];
                $diff = \App\Audit::diff($before, array_intersect_key($d, array_flip($other)));
                if ($diff) \App\Audit::log('orders', $id, 'update', 'Изменено: ' . implode(', ', array_unique(array_map(fn($k) => $names[$k] ?? $k, array_keys($diff)))), $diff, $id);
            }
        }
        return self::order($r, $p);
    }

    public static function destroyOrder(Request $r, array $p): array
    {
        $id = (int)$p['id'];
        $gone = self::order($r, $p)['data'];
        \App\Audit::log('orders', $id, 'delete', 'Удалён заказ № ' . $gone['number'] . ($gone['client_name'] ? ' (' . $gone['client_name'] . ')' : ''), null, $id);
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        $pdo->prepare('DELETE FROM ' . Database::table('payments') . ' WHERE order_id = ?')->execute([$id]);
        $pdo->prepare('DELETE FROM ' . Database::table('order_costs') . ' WHERE order_id = ?')->execute([$id]);
        $pdo->prepare('DELETE FROM ' . Database::table('order_events') . ' WHERE order_id = ?')->execute([$id]);
        $pdo->prepare('DELETE FROM ' . Database::table('calculations') . ' WHERE order_id = ?')->execute([$id]);
        $num = $pdo->prepare('SELECT number FROM ' . Database::table('orders') . ' WHERE id = ?');
        $num->execute([$id]);
        $pdo->prepare('DELETE FROM ' . Database::table('job_progress') . ' WHERE mark LIKE ?')->execute([$num->fetchColumn() . '/%']);
        $pdo->prepare('DELETE FROM ' . Database::table('job_orders') . ' WHERE order_id = ?')->execute([$id]);
        $pdo->prepare('DELETE FROM ' . Database::table('documents') . ' WHERE order_id = ?')->execute([$id]);
        $pdo->prepare('DELETE FROM ' . Database::table('orders') . ' WHERE id = ?')->execute([$id]);
        $pdo->commit();
        return ['deleted' => $id];
    }

    /** Частичное обновление: меняются только переданные поля. */
    private static function cleanOrder(array $in): array
    {
        $d = [];
        $errors = [];
        foreach (['object_address' => 255, 'extra_note' => 160, 'manager' => 80, 'notes' => 4000] as $k => $max) {
            if (array_key_exists($k, $in)) $d[$k] = ($v = trim((string)$in[$k])) === '' ? null : mb_substr($v, 0, $max);
        }
        foreach (['measure_date', 'install_date'] as $k) {
            if (!array_key_exists($k, $in)) continue;
            $v = (string)$in[$k];
            if ($v !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $v)) $errors[$k] = 'Дата в формате ГГГГ-ММ-ДД';
            $d[$k] = $v === '' ? null : $v;
        }
        if (array_key_exists('manager_id', $in)) {
            $d['manager_id'] = $in['manager_id'] ? (int)$in['manager_id'] : null;
            if ($d['manager_id']) {
                $q = Database::pdo()->prepare('SELECT name FROM ' . Database::table('users') . ' WHERE id = ?');
                $q->execute([$d['manager_id']]);
                $d['manager'] = $q->fetchColumn() ?: throw new HttpException('Ответственный не найден', 422);
            }
        }
        if (array_key_exists('client_id', $in)) {
            $d['client_id'] = $in['client_id'] ? (int)$in['client_id'] : null;
            if ($d['client_id']) self::findClient($d['client_id']);
        }
        if (array_key_exists('status', $in)) {
            isset(self::STATUSES[$in['status']]) ? $d['status'] = $in['status'] : $errors['status'] = 'Неизвестный статус';
        }
        if (array_key_exists('discount_pct', $in)) {
            $v = (float)$in['discount_pct'];
            $v < 0 || $v > 100 ? $errors['discount_pct'] = 'Скидка 0–100%' : $d['discount_pct'] = round($v, 2);
        }
        if (array_key_exists('is_object', $in)) $d['is_object'] = $in['is_object'] ? 1 : 0;
        if (array_key_exists('tax_pct', $in)) {
            if ($in['tax_pct'] === null || $in['tax_pct'] === '') $d['tax_pct'] = null;
            else {
                $v = (float)$in['tax_pct'];
                $v < 0 || $v > 50 ? $errors['tax_pct'] = 'Налог 0–50%' : $d['tax_pct'] = round($v, 2);
            }
        }
        if (array_key_exists('extra_price', $in)) {
            $v = (float)$in['extra_price'];
            $v < 0 ? $errors['extra_price'] = 'Не может быть отрицательной' : $d['extra_price'] = round($v, 2);
        }
        if ($errors) throw new HttpException('Ошибка валидации', 422, $errors);
        return $d;
    }

    /** Номер заказа: ГГГГ-NNNN, сквозной в пределах года. */
    private static function nextNumber(): string
    {
        $year = date('Y');
        $s = Database::pdo()->prepare('SELECT MAX(CAST(SUBSTRING(number, 6) AS UNSIGNED)) FROM ' . Database::table('orders') . ' WHERE number LIKE ?');
        $s->execute(["$year-%"]);
        return sprintf('%s-%04d', $year, (int)$s->fetchColumn() + 1);
    }

    // ---------- Оплаты ----------

    public static function storePayment(Request $r, array $p): array
    {
        $id = (int)$p['id'];
        self::order($r, $p);
        $in = $r->json();
        $amount = round((float)($in['amount'] ?? 0), 2);
        $date = (string)($in['paid_at'] ?? date('Y-m-d'));
        $method = isset(self::PAY_METHODS[$in['method'] ?? '']) ? $in['method'] : 'cash';
        $errors = [];
        if ($amount == 0.0) $errors['amount'] = 'Укажите сумму (возврат — с минусом)';
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) $errors['paid_at'] = 'Дата в формате ГГГГ-ММ-ДД';
        if ($errors) throw new HttpException('Ошибка валидации', 422, $errors);
        $note = mb_substr(trim((string)($in['note'] ?? '')), 0, 160) ?: null;
        Database::pdo()->prepare('INSERT INTO ' . Database::table('payments') . ' (order_id, amount, paid_at, method, note) VALUES (?, ?, ?, ?, ?)')
            ->execute([$id, $amount, $date, $method, $note]);
        \App\Audit::log('payments', (int)Database::pdo()->lastInsertId(), 'create', ($amount < 0 ? 'Возврат ' : 'Оплата ') . number_format(abs($amount), 0, ',', ' ') . ' (' . self::PAY_METHODS[$method] . ')', null, $id);
        \App\Orders::onPayment($id);
        http_response_code(201);
        return self::order($r, $p);
    }

    public static function destroyPayment(Request $r, array $p): array
    {
        $s = Database::pdo()->prepare('SELECT order_id FROM ' . Database::table('payments') . ' WHERE id = ?');
        $s->execute([(int)$p['id']]);
        $orderId = $s->fetchColumn() ?: throw new HttpException('Оплата не найдена', 404);
        Database::pdo()->prepare('DELETE FROM ' . Database::table('payments') . ' WHERE id = ?')->execute([(int)$p['id']]);
        \App\Audit::log('payments', (int)$p['id'], 'delete', 'Удалена оплата', null, (int)$orderId);
        \App\Orders::onPayment((int)$orderId);
        return self::order($r, ['id' => (int)$orderId]);
    }

    // ---------- Коммерческое предложение ----------

    public static function kp(Request $r, array $p): array
    {
        $order = self::order($r, $p)['data'];
        $set = Database::pdo()->query('SELECT skey, value FROM ' . Database::table('settings') . " WHERE grp IN ('company', 'kp') OR skey = 'lam_lead_days'")
            ->fetchAll(\PDO::FETCH_KEY_PAIR);
        $date = date('Y-m-d');
        return ['data' => [
            'order' => $order,
            'company' => $set,
            'date' => $date,
            'valid_until' => date('Y-m-d', strtotime("$date +" . max(1, (int)($set['kp_validity_days'] ?? 14)) . ' days')),
            'show_weight' => self::setting('show_weight') === '1', 'show_thermal' => self::setting('show_thermal') === '1',
        ]];
    }

    /** Ссылка на КП для клиента: создаёт ключ (один на заказ) и возвращает его; sent — записать «отправлено» в историю. */
    public static function kpShare(Request $r, array $p): array
    {
        $order = self::order($r, $p)['data'];
        $token = $order['kp_token'] ?? null;
        if (!$token) {
            $token = bin2hex(random_bytes(16));
            Database::pdo()->prepare('UPDATE ' . Database::table('orders') . ' SET kp_token = ? WHERE id = ?')->execute([$token, $order['id']]);
        }
        $in = $r->json();
        if (!empty($in['sent'])) \App\Audit::log('orders', (int)$order['id'], 'send', 'КП отправлено клиенту' . (!empty($in['via']) ? ' (' . $in['via'] . ')' : ''), null, (int)$order['id']);
        return ['token' => $token, 'label' => 'Коммерческое предложение по заказу № ' . $order['number']] + self::sendInfo($order['client'] ?? null);
    }

    /** Текст сообщения и контакты клиента для отправки. */
    public static function sendInfo(?array $client): array
    {
        $set = Database::pdo()->query('SELECT skey, value FROM ' . Database::table('settings') . " WHERE skey IN ('send_text', 'company_name')")->fetchAll(\PDO::FETCH_KEY_PAIR);
        return ['text' => $set['send_text'] ?? 'Здравствуйте{, имя}! {документ} от {компания}: {ссылка}', 'company' => $set['company_name'] ?? '',
            'client' => $client ? ['name' => ($client['contact_person'] ?? '') ?: ($client['name'] ?? ''), 'phone' => $client['phone'] ?? '', 'email' => $client['email'] ?? ''] : null];
    }

    /** КП по ссылке клиента (без входа): только то, что видно в КП, — без себестоимости, оплат, заметок, истории. */
    public static function publicKp(Request $r, array $p): array
    {
        $s = Database::pdo()->prepare('SELECT id FROM ' . Database::table('orders') . ' WHERE kp_token = ?');
        $s->execute([$p['token']]);
        $id = (int)($s->fetchColumn() ?: throw new HttpException('Ссылка недействительна', 404));
        self::$publicView = true;
        try { $kp = self::kp($r, ['id' => $id])['data']; } finally { self::$publicView = false; }
        $o = $kp['order'];
        $part = fn($b) => ['price_total' => $b['price_total'] ?? null];
        $kp['order'] = array_intersect_key($o, array_flip(['id', 'number', 'object_address', 'manager', 'items_qty', 'items_sum', 'discount', 'discount_pct', 'extra_price', 'extra_note', 'total']))
            + ['client' => $o['client'] ? array_intersect_key($o['client'], array_flip(['name', 'contact_person', 'phone', 'type'])) : null,
               'items' => array_map(fn($it) => array_intersect_key($it, array_flip(['id', 'name', 'quantity', 'total_price'])) + ['snapshot' => $it['snapshot'] ? [
                   'description' => $it['snapshot']['description'] ?? [], 'geometry' => $it['snapshot']['geometry'] ?? null,
                   'totals' => ['breakdown' => array_map($part, $it['snapshot']['totals']['breakdown'] ?? [])]] : null], $o['items'])];
        $kp['public'] = true;
        return ['data' => $kp];
    }
}
