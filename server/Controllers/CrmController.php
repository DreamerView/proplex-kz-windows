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
    /** Предел суммы (по модулю): больше не помещается в поля сумм базы (DECIMAL(12,2)) — отказ 422, а не ошибка 500. */
    public const MAX_MONEY = 1e10;
    /**
     * Черновик дилера (ещё не отправлен заводу): в списках, суммах и долгах завода его нет (условие на заказ «o»).
     * Заказ, который завод вернул дилеру на правку (change_state = returned), — уже не черновик: менеджер его видит.
     */
    public const DEALER_DRAFT = "(o.dealer_id IS NOT NULL AND o.sent_at IS NULL AND (o.change_state IS NULL OR o.change_state <> 'returned'))";

    /** Дата ГГГГ-ММ-ДД, которая есть в календаре (2026-02-31 — нет). */
    public static function isDate(string $v): bool
    {
        return (bool)preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $v, $m) && (int)$m[1] >= 1900 && checkdate((int)$m[2], (int)$m[3], (int)$m[1]);
    }

    /** Сумма помещается в базу: конечное число и по модулю меньше MAX_MONEY. */
    public static function isMoney(float $v): bool
    {
        return is_finite($v) && abs($v) < self::MAX_MONEY;
    }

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
            . Database::table('clients') . ' c LEFT JOIN ' . Database::table('orders') . ' o ON o.client_id = c.id AND NOT ' . self::DEALER_DRAFT . " $where GROUP BY c.id ORDER BY c.updated_at DESC LIMIT 500");
        $stmt->execute($args);
        $clients = $stmt->fetchAll();
        // Суммы и долги по всем заказам клиента (кроме отказов) — одним запросом с группировкой, без предела в 1000 заказов
        $sums = [];
        $ids = array_map(fn($c) => (int)$c['id'], $clients);
        if ($ids) $sums = self::clientSums($ids);
        foreach ($clients as &$c) {
            $c['total'] = round($sums[$c['id']]['total'] ?? 0, 2);
            $c['debt'] = round($sums[$c['id']]['debt'] ?? 0, 2);
        }
        return ['data' => $clients];
    }

    public static function client(Request $r, array $p): array
    {
        $client = self::findClient((int)$p['id']);
        // Как в списке заказов: «только свои» и без себестоимости и прибыли для тех, у кого нет этого права
        [$own, $ownArgs] = self::scope();
        $orders = array_map(\App\Auth::hideCost(...), self::orderRows('o.client_id = ' . (int)$p['id'] . ' AND NOT ' . self::DEALER_DRAFT . ($own ? ' AND ' . $own : ''), $ownArgs));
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
        $n = Database::pdo()->prepare('SELECT COUNT(*) FROM ' . Database::table('dealers') . ' WHERE client_id = ?');
        $n->execute([$id]);
        if ($n->fetchColumn() > 0) throw new HttpException('Этот клиент — дилер: его не удалить, дилера можно выключить (Администрирование → Дилеры)', 409);
        Database::pdo()->prepare('DELETE FROM ' . Database::table('clients') . ' WHERE id = ?')->execute([$id]);
        return ['deleted' => $id];
    }

    public static function cleanClient(array $in): array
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

    /**
     * Заказы с суммами: позиции − скидка + доп. услуги, оплачено, долг, маржа.
     * $only — один заказ: суммы по позициям, оплатам и расходам считаются только по нему, а не по всем таблицам.
     */
    private static function orderRows(string $where = '1 = 1', array $args = [], ?int $only = null, int $offset = 0): array
    {
        $o = Database::table('orders');
        $c = Database::table('calculations');
        $p = Database::table('payments');
        $cl = Database::table('clients');
        $oc = Database::table('order_costs');
        $dl = Database::table('dealers');
        $ar = Database::table('articles');
        $one = $only !== null ? ' AND order_id = ' . (int)$only : '';
        $oneK = $only !== null ? ' AND k.order_id = ' . (int)$only : '';
        // Площадь и материал изделий. В списке — из запомненных значений (колонки list_*): чертежи всех изделий не разбираются
        // при каждом открытии. Чертёж изменился (list_crc не совпал) — строка считается по чертежу, как раньше.
        $mm2 = "COALESCE(JSON_EXTRACT(construction, '$.width'), 0) * COALESCE(JSON_EXTRACT(construction, '$.height'), 0)";
        $sysOn = "sy.id = JSON_VALUE(construction, '$.system_id')
                        AND COALESCE(JSON_VALUE(construction, '$.item'), '') = ''";
        if ($only === null && self::listCache()) {
            $mm2 = "CASE WHEN list_crc = CRC32(construction) THEN list_mm2 ELSE $mm2 END";
            $sysOn = "sy.id = CASE WHEN list_crc = CRC32(construction) THEN list_sys
                        WHEN COALESCE(JSON_VALUE(construction, '$.item'), '') = '' THEN JSON_VALUE(construction, '$.system_id') END";
        }
        $stmt = Database::pdo()->prepare("SELECT o.*, cl.name AS client_name, cl.phone AS client_phone, dcl.name AS dealer_name,
                COALESCE(i.items_sum, 0) AS items_sum, COALESCE(i.items_cost, 0) AS items_cost, COALESCE(i.items_qty, 0) AS items_qty, ROUND(COALESCE(i.items_m2, 0), 2) AS items_m2,
                COALESCE(i.n_alu, 0) AS n_alu, COALESCE(i.n_pvc, 0) AS n_pvc,
                COALESCE(pay.paid, 0) AS paid,
                COALESCE(oc.bill_fix, 0) AS bill_fix, COALESCE(oc.bill_pct, 0) AS bill_pct, COALESCE(oc.own_fix, 0) AS own_fix, COALESCE(oc.own_pct, 0) AS own_pct,
                COALESCE(oc.sale_fix, 0) AS sale_fix, COALESCE(kc.kit_cost, 0) AS kit_cost
            FROM $o o
            LEFT JOIN $cl cl ON cl.id = o.client_id
            LEFT JOIN $dl dl ON dl.id = o.dealer_id LEFT JOIN $cl dcl ON dcl.id = dl.client_id
            LEFT JOIN (SELECT order_id,
                    SUM(CASE WHEN billable = 1 AND pct IS NULL THEN qty * price ELSE 0 END) bill_fix, SUM(CASE WHEN billable = 1 THEN COALESCE(pct, 0) ELSE 0 END) bill_pct,
                    SUM(CASE WHEN billable = 0 AND pct IS NULL THEN qty * price ELSE 0 END) own_fix, SUM(CASE WHEN billable = 0 THEN COALESCE(pct, 0) ELSE 0 END) own_pct,
                    SUM(CASE WHEN billable = 1 AND pct IS NULL AND kind IN ('kit', 'change_fee') THEN qty * price ELSE 0 END) sale_fix
                FROM $oc WHERE 1 = 1$one GROUP BY order_id) oc ON oc.order_id = o.id
            LEFT JOIN (SELECT k.order_id, SUM(k.qty * a.price) kit_cost FROM $oc k JOIN $ar a ON a.id = k.article_id
                WHERE k.kind = 'kit'$oneK GROUP BY k.order_id) kc ON kc.order_id = o.id
            LEFT JOIN (SELECT order_id, SUM(total_price) items_sum, SUM(total_cost) items_cost, SUM(quantity) items_qty,
                    SUM(quantity * $mm2) / 1000000 items_m2,
                    SUM(CASE WHEN sy.material = 'alu' THEN 1 ELSE 0 END) n_alu, SUM(CASE WHEN sy.id IS NOT NULL AND sy.material <> 'alu' THEN 1 ELSE 0 END) n_pvc
                FROM $c LEFT JOIN " . Database::table('systems') . " sy ON $sysOn
                    WHERE order_id IS NOT NULL$one GROUP BY order_id) i ON i.order_id = o.id
            LEFT JOIN (SELECT order_id, SUM(amount) paid FROM $p WHERE 1 = 1$one GROUP BY order_id) pay ON pay.order_id = o.id
            WHERE $where ORDER BY o.created_at DESC, o.id DESC LIMIT 1000 OFFSET $offset");
        $stmt->execute($args);
        return array_map(self::withTotals(...), $stmt->fetchAll());
    }

    /**
     * Запомнить площадь и систему изделий для списка заказов (миграция 209: list_mm2, list_sys, list_crc). Пересчитываются только
     * изделия, у которых чертёж новый или изменился (list_crc ≠ CRC32 чертежа) — кто бы его ни сохранил. Дата правки изделия не
     * меняется. Колонок ещё нет (обновление не закончено) или запрос не прошёл — false: список считается по чертежам, как раньше.
     */
    private static function listCache(): bool
    {
        $num = fn(string $k) => "CASE WHEN JSON_VALUE(construction, '$.$k') REGEXP '^[0-9]+([.][0-9]+)?$' THEN JSON_VALUE(construction, '$.$k') ELSE 0 END";
        $stale = 'order_id IS NOT NULL AND (list_crc IS NULL OR list_crc <> CRC32(construction))';
        try {
            // Сначала чтение без блокировок: обычно пересчитывать нечего, и запись в таблицу изделий не нужна
            if (!Database::pdo()->query('SELECT 1 FROM ' . Database::table('calculations') . " WHERE $stale LIMIT 1")->fetchColumn()) return true;
            Database::pdo()->exec('UPDATE ' . Database::table('calculations') . " SET list_mm2 = ({$num('width')}) * ({$num('height')}),
                    list_sys = CASE WHEN COALESCE(JSON_VALUE(construction, '$.item'), '') = '' AND JSON_VALUE(construction, '$.system_id') REGEXP '^[0-9]+$'
                        THEN JSON_VALUE(construction, '$.system_id') END,
                    list_crc = CRC32(construction), updated_at = updated_at
                WHERE $stale");
            return true;
        } catch (\Throwable $e) {
            return false;
        }
    }

    /**
     * Сумма и долг клиентов по всем их заказам, кроме отказов и неотправленных черновиков дилера: client_id → ['total', 'debt'].
     * Формула — как в withTotals (скидка и процент «в цене клиенту» округляются до копеек по заказу), считает база.
     */
    public static function clientSums(array $clientIds): array
    {
        $o = Database::table('orders');
        $c = Database::table('calculations');
        $p = Database::table('payments');
        $oc = Database::table('order_costs');
        $in = implode(',', array_fill(0, count($clientIds), '?'));
        $stmt = Database::pdo()->prepare("SELECT y.client_id, SUM(y.total) total, SUM(y.total - y.paid) debt FROM (
                SELECT z.client_id, z.paid,
                    CASE WHEN z.round_100 = 1 AND z.amount >= 50 THEN ROUND(z.amount / 100.0, 0) * 100 ELSE z.amount END total
                FROM (SELECT x.client_id, x.paid, x.round_100, ROUND(x.base + ROUND(x.base * x.bill_pct / 100, 2), 2) amount FROM (
                    SELECT o.client_id, o.round_100, COALESCE(pay.paid, 0) paid, COALESCE(oc.bill_pct, 0) bill_pct,
                        COALESCE(i.items_sum, 0) - ROUND(COALESCE(i.items_sum, 0) * o.discount_pct / 100, 2) + o.extra_price + COALESCE(oc.bill_fix, 0) base
                    FROM $o o
                    LEFT JOIN (SELECT order_id, SUM(CASE WHEN billable = 1 AND pct IS NULL THEN qty * price ELSE 0 END) bill_fix,
                            SUM(CASE WHEN billable = 1 THEN COALESCE(pct, 0) ELSE 0 END) bill_pct
                        FROM $oc GROUP BY order_id) oc ON oc.order_id = o.id
                    LEFT JOIN (SELECT order_id, SUM(total_price) items_sum FROM $c WHERE order_id IS NOT NULL GROUP BY order_id) i ON i.order_id = o.id
                    LEFT JOIN (SELECT order_id, SUM(amount) paid FROM $p GROUP BY order_id) pay ON pay.order_id = o.id
                    WHERE o.client_id IN ($in) AND o.status <> 'lost' AND NOT " . self::DEALER_DRAFT . "
                ) x) z
            ) y GROUP BY y.client_id");
        $stmt->execute($clientIds);
        $out = [];
        foreach ($stmt->fetchAll() as $s) $out[(int)$s['client_id']] = ['total' => (float)$s['total'], 'debt' => (float)$s['debt']];
        return $out;
    }

    /**
     * Заказы одного дилера с суммами (как в списке заказов) — для раздела дилера (DealerController отбирает поля сам).
     * $orderId — только этот заказ (и только если он этого дилера).
     */
    public static function dealerOrderRows(int $dealerId, ?int $orderId = null): array
    {
        return $orderId ? self::orderRows('o.dealer_id = ? AND o.id = ?', [$dealerId, $orderId], $orderId) : self::orderRows('o.dealer_id = ?', [$dealerId]);
    }

    /** Заказы дилеров, отправленные и ещё не принятые (статус «новый»), с суммами — для уведомления менеджеру. */
    public static function dealerNewRows(string $where, array $args): array
    {
        return self::orderRows("o.dealer_id IS NOT NULL AND o.sent_at IS NOT NULL AND o.status = 'new' AND $where", $args);
    }

    /**
     * Заказы дилеров с просьбой изменить (дилер написал, завод ещё не ответил), с суммами — для уведомления менеджеру.
     * Только отправленные и не закрытые.
     */
    public static function dealerChangeRows(string $where, array $args): array
    {
        return self::orderRows("o.dealer_id IS NOT NULL AND o.sent_at IS NOT NULL AND o.change_state = 'requested' AND o.status NOT IN ('done', 'lost') AND $where", $args);
    }

    /** Упаковка перед отгрузкой — словами для цеха и склада: «Растахозить, запакетить»; ничего не указано — null. */
    public static function packing(array $o): ?string
    {
        $out = [];
        $s = $o['glaze_sash'] ?? null;
        $f = $o['glaze_fixed'] ?? null;
        if ($s !== null && $s !== '') $out[] = (int)$s ? 'Растахозить' : 'Не растахозивать';
        if ($f !== null && $f !== '') $out[] = (int)$f ? 'Запакетить' : 'Не запакетить';
        if (!$out) return null;
        $t = implode(', ', $out);
        return mb_strtoupper(mb_substr($t, 0, 1)) . mb_strtolower(mb_substr($t, 1));
    }

    /**
     * Заказ в цеху? — он в задании в цех (pw_job_orders) или по его изделиям уже есть отметки цеха (этапы на доске
     * выполнения или участки планшетов). Начато — отмечены этапы / участки, подготовлен раскрой (шаги задания «Раскрой
     * профиля / стекла / спейсера») или списаны материалы задания.
     * → {in_shop, started, jobs: [{id, number, status}], text} — text коротко: «в задании Ц-2026-0002, раскрой начат»; не в цеху — null.
     */
    public static function inShop(int $id, string $number): array
    {
        $pdo = Database::pdo();
        $jq = $pdo->prepare('SELECT j.id, j.number, j.status, j.steps, j.issued_at FROM ' . Database::table('job_orders') . ' jo JOIN ' . Database::table('jobs')
            . ' j ON j.id = jo.job_id WHERE jo.order_id = ? ORDER BY j.id');
        $jq->execute([$id]);
        $jobs = $jq->fetchAll();
        $like = addcslashes($number, '%_\\') . '/%';
        // Отметки — только в заданиях, где заказ сейчас (снятый с задания заказ оставляет выработку планшетов — по ней платят)
        $marks = 0;
        if ($jobs) {
            $in = ' AND job_id IN (SELECT job_id FROM ' . Database::table('job_orders') . ' WHERE order_id = ?)';
            $mq = $pdo->prepare('SELECT COUNT(*) FROM ' . Database::table('job_progress') . ' WHERE mark LIKE ?' . $in);
            $mq->execute([$like, $id]);
            $marks = (int)$mq->fetchColumn();
            try {
                $sq = $pdo->prepare('SELECT COUNT(*) FROM ' . Database::table('shop_done') . ' WHERE mark LIKE ?' . $in);
                $sq->execute([$like, $id]);
                $marks += (int)$sq->fetchColumn();
            } catch (\Throwable) {
                // цех на планшетах не настроен
            }
        }
        $cut = false;
        $issued = false;
        foreach ($jobs as $j) {
            $st = $j['steps'] ? json_decode((string)$j['steps'], true) : null;
            if (is_array($st) && array_intersect_key($st, ['cut' => 1, 'glass' => 1, 'igu' => 1])) $cut = true;
            if (!empty($j['issued_at'])) $issued = true;
        }
        $started = $marks > 0 || $cut || $issued;
        $in = (bool)$jobs || $marks > 0;
        $text = null;
        if ($in) {
            $parts = [$jobs ? 'в задании ' . implode(', ', array_column($jobs, 'number')) : 'есть отметки цеха'];
            if ($cut) $parts[] = 'раскрой начат';
            if ($marks > 0) $parts[] = 'изготовление начато';
            if ($issued) $parts[] = 'материалы списаны';
            $text = implode(', ', $parts);
        }
        return ['in_shop' => $in, 'started' => $started, 'jobs' => array_map(fn($j) => ['id' => (int)$j['id'], 'number' => $j['number'], 'status' => $j['status']], $jobs),
            'text' => $text];
    }

    /** Шапка заказа (поля заказа и имя клиента) — проверка доступа и наличия без сборки всего заказа; нет или не свой — 404. */
    public static function head(int $id): array
    {
        [$own, $ownArgs] = self::scope();
        $s = Database::pdo()->prepare('SELECT o.*, cl.name AS client_name FROM ' . Database::table('orders') . ' o LEFT JOIN ' . Database::table('clients')
            . ' cl ON cl.id = o.client_id WHERE o.id = ?' . ($own ? " AND $own" : ''));
        $s->execute([$id, ...$ownArgs]);
        return $s->fetch() ?: throw new HttpException('Заказ не найден', 404);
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
        $amount = round($base + $billPct, 2);
        // Один раз после скидки и всех доплат. Не обнуляем положительную сумму меньше 50 ₸.
        // Та же формула в clientSums и client/js/orderTotal.js.
        $total = !empty($o['round_100']) && $amount >= 50 ? round($amount, -2, PHP_ROUND_HALF_UP) : $amount;
        $o['rounding'] = round($total - $amount, 2);
        // Наши расходы (не в цене): суммой и процентом; налог — с выручки
        $own = round((float)($o['own_fix'] ?? 0) + $total * (float)($o['own_pct'] ?? 0) / 100, 2);
        $taxPct = $o['tax_pct'] !== null && $o['tax_pct'] !== '' ? (float)$o['tax_pct'] : (float)(self::setting('tax_pct') ?? 0);
        $tax = round($total * $taxPct / 100, 2);
        $o['discount'] = $discount;
        $o['total'] = $total;
        $o['costs_bill'] = round((float)($o['bill_fix'] ?? 0) + $billPct, 2);
        $o['bill_base'] = round($base, 2); // от неё — проценты расходов «в цене клиенту»
        $o['costs_own'] = $own;
        $o['tax_pct_eff'] = $taxPct;
        $o['tax'] = $tax;
        // Маржа — по изделиям; прибыль — после доп. расходов и налога. Комплектация и доплата за изменение заказа — продажа,
        // а не расход «в цене»: из суммы вычитается только себестоимость товаров комплектации (по нынешней цене номенклатуры)
        $passFix = (float)($o['bill_fix'] ?? 0) - (float)($o['sale_fix'] ?? 0);
        $o['kit_cost'] = round((float)($o['kit_cost'] ?? 0), 2);
        $o['margin'] = round($total - (float)$o['items_cost'] - $passFix - $billPct - $o['kit_cost'], 2);
        $o['profit'] = round($total - (float)$o['items_cost'] - $own - $tax - $passFix - $billPct - $o['kit_cost'], 2);
        $o['costs_pass'] = round($passFix + $billPct, 2);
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
        // Дилеры: ?dealer=1 — только заказы дилеров, ?dealer=0 — без них, ?dealer_id=N — одного дилера (и в счётчиках этапов).
        // Черновики дилеров (ещё не отправлены) не показываются; ?dealer_drafts=1 — показать и их
        $dw = [];
        $dArgs = [];
        if (!empty($r->query['dealer_id'])) { $dw[] = 'o.dealer_id = ?'; $dArgs[] = (int)$r->query['dealer_id']; }
        elseif (($r->query['dealer'] ?? '') === '1') $dw[] = 'o.dealer_id IS NOT NULL';
        elseif (($r->query['dealer'] ?? '') === '0') $dw[] = 'o.dealer_id IS NULL';
        if (($r->query['dealer_drafts'] ?? '') !== '1') $dw[] = 'NOT ' . self::DEALER_DRAFT;
        array_push($where, ...$dw);
        array_push($args, ...$dArgs);
        [$own, $ownArgs] = self::scope();
        if ($own) { $where[] = $own; array_push($args, ...$ownArgs); }
        $rows = array_map(\App\Auth::hideCost(...), self::orderRows(implode(' AND ', $where), $args, null, max(0, (int)($r->query['offset'] ?? 0))));
        $cw = $own ? [...$dw, $own] : $dw;
        $cq = Database::pdo()->prepare('SELECT status, COUNT(*) n FROM ' . Database::table('orders') . ' o' . ($cw ? ' WHERE ' . implode(' AND ', $cw) : '') . ' GROUP BY status');
        $cq->execute([...$dArgs, ...$ownArgs]);
        $counts = $cq->fetchAll(\PDO::FETCH_KEY_PAIR);
        // Дилеры для фильтра списка (пусто — дилеров нет, фильтр не нужен)
        $dealers = Database::pdo()->query('SELECT d.id, c.name, d.active FROM ' . Database::table('dealers') . ' d JOIN ' . Database::table('clients') . ' c ON c.id = d.client_id ORDER BY d.active DESC, c.name')->fetchAll();
        return ['data' => $rows, 'statuses' => self::STATUSES, 'counts' => $counts, 'stages' => self::stages(),
            'dealers' => array_map(fn($d) => ['id' => (int)$d['id'], 'name' => $d['name'], 'active' => (int)$d['active']], $dealers), 'pay_intents' => DealerController::PAY_INTENTS];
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
        $rows = self::orderRows('o.id = ?' . ($own ? " AND $own" : ''), [$id, ...$ownArgs], $id);
        $order = $rows[0] ?? throw new HttpException('Заказ не найден', 404);
        // Под замком не фиксируем: замок фиксирует сам, когда его ставят. Два одновременных открытия — фиксирует одно (freezeOnce).
        if (!self::$publicView && !$order['frozen_at'] && empty($order['locked_at']) && in_array($order['status'], \App\Orders::FROZEN_FROM, true) && $r->method === 'GET') {
            try {
                \App\Orders::freezeOnce($id, 'заказ уже в работе');
                $order['frozen_at'] = date('Y-m-d H:i:s');
            } catch (\Throwable $e) {
                // Позицию не посчитать (например, удалена её система) — заказ всё равно открывается, фиксация — при следующем открытии
                error_log("Фиксация заказа $id при открытии: " . $e->getMessage());
            }
        }
        $order['client'] = $order['client_id'] ? self::findClient((int)$order['client_id']) : null;
        $order['items'] = self::items($id);
        if (!self::$publicView && (\App\Auth::user()['role']??'')==='admin' && \App\Auth::can('purchase')
            && ($order['object_address']??'')==='№67 · AL HAUSE · RasKon 21.12 · RAL 7024') {
            $order['raskonCuts']=json_decode(file_get_contents(dirname(__DIR__).'/raskon67-cuts.json'),true,512,JSON_THROW_ON_ERROR);
            $order['raskon']=json_decode(file_get_contents(dirname(__DIR__).'/raskon67.json'),true,512,JSON_THROW_ON_ERROR)['rows'];
        }
        $pay = Database::pdo()->prepare('SELECT * FROM ' . Database::table('payments') . ' WHERE order_id = ? ORDER BY paid_at, id');
        $pay->execute([$id]);
        $order['payments'] = $pay->fetchAll();
        $order['costs'] = ObjectController::costs($id, (float)$order['total'], (float)$order['bill_base']);
        $order['events'] = ObjectController::events($id);
        $order['progress'] = ObjectController::progress($order['items'], $order['events']);
        $order['items'] = array_map(fn($it) => ['snapshot' => $it['snapshot'] ? \App\Auth::hideCost($it['snapshot']) : null] + \App\Auth::hideCost($it), $order['items']);
        $order = \App\Auth::hideCost($order);
        $order['frozen'] = !empty($order['frozen_at']);
        $order['locked'] = !empty($order['locked_at']);
        // Задания в цех с этим заказом (старые сначала) — со страницы заказа сразу к заданию; клиенту по ссылке не нужно
        if (!self::$publicView) {
            $jq = Database::pdo()->prepare('SELECT j.id, j.number, j.status FROM ' . Database::table('job_orders') . ' jo JOIN '
                . Database::table('jobs') . ' j ON j.id = jo.job_id WHERE jo.order_id = ? ORDER BY j.id');
            $jq->execute([$id]);
            $order['jobs'] = array_map(fn($j) => ['id' => (int)$j['id'], 'number' => $j['number'], 'status' => $j['status']], $jq->fetchAll());
        }
        // Комплектация (строки «в цене клиенту» kind = kit — они же в costs): чек-лист склада и итог
        if (!self::$publicView) {
            $order['kit'] = KitController::lines($id);
            $order['kit_summary'] = KitController::summary($order['kit']);
            $order['packing'] = self::packing($order);
        }
        // Заказ дилера: кто, когда отправил, самовывоз, как дилер будет платить, его клиент и заметки
        $order['dealer'] = !empty($order['dealer_id']) && !self::$publicView ? self::dealerBlock($order) : null;
        // Объект: риски — свой процент объектов; тексты условий из настроек — подсказкой в блоке «Условия объекта»
        $obj = !empty($order['is_object']);
        $risk = $obj ? (ObjectController::num('obj_risk_pct') ?? (float)(self::setting('risk_pct') ?? 0)) : (float)(self::setting('risk_pct') ?? 0);
        return ['data' => $order, 'statuses' => self::STATUSES, 'order_stages' => self::stages(), 'pay_methods' => self::PAY_METHODS, 'pay_intents' => DealerController::PAY_INTENTS,
            'cost_kinds' => ObjectController::KINDS, 'stages' => ObjectController::STAGES, 'tax_default' => (float)(self::setting('tax_pct') ?? 0), 'show_weight' => self::setting('show_weight') === '1', 'show_thermal' => self::setting('show_thermal') === '1', 'risk_default' => $risk,
            'object_texts' => $obj && !self::$publicView ? ObjectController::texts() : null,
            // Скидка объектов, если отметить заказ объектом сейчас (null — не будет): заказ спросит, применять ли её
            'obj_discount_auto' => !$obj && !self::$publicView ? self::objAutoDiscount($id, $order) : null];
    }

    /** Блок «Дилер» заказа для менеджера: дилер, когда отправил, самовывоз, намерение оплаты, клиент дилера, его номер и заметка. */
    private static function dealerBlock(array $o): array
    {
        $q = Database::pdo()->prepare('SELECT d.id, d.active, c.name, c.phone FROM ' . Database::table('dealers') . ' d JOIN ' . Database::table('clients') . ' c ON c.id = d.client_id WHERE d.id = ?');
        $q->execute([(int)$o['dealer_id']]);
        $d = $q->fetch() ?: ['id' => $o['dealer_id'], 'active' => 0, 'name' => null, 'phone' => null];
        $intent = (string)($o['pay_intent'] ?? '');
        return ['id' => (int)$d['id'], 'name' => $d['name'], 'phone' => $d['phone'], 'active' => (int)$d['active'], 'draft' => empty($o['sent_at']), 'sent_at' => $o['sent_at'] ?? null,
            'pickup_date' => $o['pickup_date'] ?? null, 'pickup_time' => $o['pickup_time'] ?? null,
            'pay_intent' => $intent ?: null, 'pay_intent_label' => DealerController::PAY_INTENTS[$intent] ?? null, 'pay_note' => $o['pay_note'] ?? null,
            'end_client' => $o['end_client'] ?? null, 'end_phone' => $o['end_phone'] ?? null, 'end_address' => $o['end_address'] ?? null,
            'dealer_ref' => $o['dealer_ref'] ?? null, 'dealer_note' => $o['dealer_note'] ?? null,
            // Срок, упаковка, просьба изменить и ответ завода, в цеху ли (вернуть дилеру на правку сам менеджер может, пока не в цеху)
            'ready_estimate' => $o['ready_estimate'] ?? null,
            'glaze_sash' => isset($o['glaze_sash']) ? (int)$o['glaze_sash'] : null, 'glaze_fixed' => isset($o['glaze_fixed']) ? (int)$o['glaze_fixed'] : null,
            'packing' => self::packing($o)] + DealerController::changeBlock($o) + self::returnBlock($o);
    }

    /** Вернуть заказ дилеру на правку: можно ли, нужен ли администратор (заказ в цеху), в цеху ли и где. */
    private static function returnBlock(array $o): array
    {
        $shop = self::inShop((int)$o['id'], (string)$o['number']);
        $open = !empty($o['sent_at']) && !in_array($o['status'], ['done', 'lost'], true);
        $admin = \App\Auth::can('system');
        return ['in_shop' => $shop['in_shop'], 'shop_started' => $shop['started'], 'shop_text' => $shop['text'], 'shop_jobs' => $shop['jobs'],
            'can_return' => $open && (!$shop['in_shop'] || $admin), 'return_needs_admin' => $open && $shop['in_shop'] && !$admin, 'is_admin' => $admin];
    }

    /**
     * Заказ для архива PDF (OrderArchive): как его видит страница заказа, но без входа (из планировщика) и без
     * ограничения «только свои»; заказ не фиксируется, себестоимость скрыта (как клиенту).
     */
    public static function archiveOrder(int $id): array
    {
        $was = self::$publicView;
        self::$publicView = true;
        try {
            return self::order(new Request('GET', "/orders/$id", []), ['id' => $id])['data'];
        } finally {
            self::$publicView = $was;
        }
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
        if (isset($in['project67'])) {
            if ((\App\Auth::user()['role']??'')!=='admin'||!\App\Auth::id()||!\App\Auth::can('calc')) throw new HttpException('Нет доступа',403);
            require_once dirname(__DIR__).'/Project67.php';
            return ['data'=>\App\Project67::create((string)$in['project67'])];
        }
        $d = self::cleanOrder($in);
        $d['round_100'] = 1;
        // Новый объект без своей скидки — скидка объектов из настроек (если задана)
        if (!empty($d['is_object']) && empty($d['discount_pct']) && ($objDisc = ObjectController::num('obj_discount_pct')) !== null && $objDisc > 0 && $objDisc <= 100) {
            $d['discount_pct'] = round($objDisc, 2);
        }
        $d['status'] ??= 'new';
        // Без клиента — пока только расчёт: черновик; станет заявкой, когда появится клиент
        if ($d['status'] === 'new' && empty($d['client_id'])) $d['status'] = 'draft';
        // Ответственный — кто создал заказ (если не указан)
        if (!array_key_exists('manager_id', $d) && \App\Auth::id()) {
            $d['manager_id'] = \App\Auth::id();
            $d['manager'] ??= \App\Auth::user()['name'] ?? null;
        }
        $insert = static function (string $number) use ($d): int {
            $d['number'] = $number;
            $cols = array_keys($d);
            Database::pdo()->prepare('INSERT INTO ' . Database::table('orders') . ' (`' . implode('`,`', $cols) . '`) VALUES ('
                . implode(',', array_fill(0, count($cols), '?')) . ')')->execute(array_values($d));
            return (int)Database::pdo()->lastInsertId();
        };
        $id = \App\Orders::numbered($d['status']) ? \App\Orders::withNumber($insert) : $insert(\App\Orders::draftKey());
        http_response_code(201);
        return self::order($r, ['id' => $id]);
    }

    /**
     * Скидка объектов, которую заказ получит, став объектом (null — не ставится). Только пока сделка не началась:
     * этап «Продажа» (черновик … КП отправлено), без замка, без оплат и без выписанных документов (договор, счёт, акт,
     * накладная), и своей скидки у заказа нет. Иначе сумма заказа с договором, счетом или оплатой молча стала бы меньше.
     */
    private static function objAutoDiscount(int $id, array $o): ?float
    {
        if (!empty($o['is_object']) || !empty($o['locked_at']) || (float)($o['discount_pct'] ?? 0) != 0.0
            || !in_array((string)$o['status'], self::STAGES['sale'][1], true)) return null;
        $pct = ObjectController::num('obj_discount_pct');
        if ($pct === null || $pct <= 0 || $pct > 100) return null;
        $s = Database::pdo()->prepare('SELECT (SELECT COUNT(*) FROM ' . Database::table('payments') . ' WHERE order_id = ?)'
            . ' + (SELECT COUNT(*) FROM ' . Database::table('documents') . ' WHERE order_id = ?)');
        $s->execute([$id, $id]);
        return (int)$s->fetchColumn() > 0 ? null : round($pct, 2);
    }

    public static function updateOrder(Request $r, array $p): array
    {
        $id = (int)$p['id'];
        $before = self::head($id); // поля заказа «до» — для журнала изменений; заказ целиком соберётся в ответ
        $in = $r->json();
        // Обновить зафиксированную спецификацию / снять или поставить фиксацию — отдельные действия
        if (!empty($in['refresh_spec'])) {
            \App\Orders::assertUnlocked($id);
            $res = \App\Orders::refresh($id);
            if (!\App\Auth::can('cost')) $res['changed'] = array_map(fn($c) => ['name' => $c['name']], $res['changed']);
            return self::order($r, $p) + ['refresh' => $res];
        }
        $d = self::cleanOrder($in);
        // Перевод в рабочие вручную: кнопкой (to_work) или сменой этапа с «Черновика». Заказ получает номер и показывается
        // в «Рабочих»; этап дальше идёт как обычно. to_work = false или этап снова «Черновик» — назад в черновики (номер остаётся).
        $toWork = false;
        if (array_key_exists('to_work', $in)) {
            if (!empty($in['to_work'])) {
                if ($before['status'] === 'lost' && !isset($d['status'])) throw new HttpException('Заказ в отказе — сначала верните его на рабочий этап', 422);
                $toWork = true;
            } elseif (\App\Orders::numbered((string)$before['status'])) {
                throw new HttpException('Заказ уже в производстве — в черновики его не вернуть', 422);
            } else {
                $d['accepted_at'] = null;
            }
        } elseif (isset($d['status']) && $before['status'] === 'draft' && !in_array($d['status'], ['draft', 'lost'], true)) {
            $toWork = true;
        } elseif (isset($d['status']) && $d['status'] === 'draft' && !empty($before['accepted_at'])) {
            $d['accepted_at'] = null;
        }
        if ($toWork) {
            if (empty($before['accepted_at'])) $d['accepted_at'] = date('Y-m-d H:i:s');
            if ($before['status'] === 'draft' && !isset($d['status'])) $d['status'] = 'new';
        }
        // Стал объектом, а скидки нет — скидка объектов из настроек, но только пока сделка не началась (см. objAutoDiscount).
        // Свою скидку не трогаем; прислали discount_pct (заказ спросил «применить скидку?») — как прислали.
        if (!empty($d['is_object']) && empty($before['is_object']) && !array_key_exists('discount_pct', $d)
            && ($auto = self::objAutoDiscount($id, $before)) !== null) {
            $d['discount_pct'] = $auto;
        }
        // Под замком условия сделки не меняются: статус, даты, заметки, менеджер — можно
        if (!empty($before['locked_at'])) {
            $keys = ['discount_pct', 'extra_price', 'extra_note', 'client_id', 'object_address', 'tax_pct', 'pay_schedule', 'obj_warranty', 'obj_risks'];
            $cur = Database::pdo()->prepare('SELECT `' . implode('`, `', $keys) . '` FROM ' . Database::table('orders') . ' WHERE id = ?');
            $cur->execute([$id]);
            if (\App\Audit::diff($cur->fetch() ?: [], array_intersect_key($d, array_flip($keys)))) {
                throw new HttpException(\App\Orders::LOCKED_MSG, 423);
            }
        }
        // У черновика появился клиент — это уже заявка (у черновика дилера клиент — сам дилер: заявкой его делает отправка)
        if ($before['status'] === 'draft' && !empty($d['client_id']) && !isset($d['status']) && empty($before['dealer_id'])) $d['status'] = 'new';
        // Черновик дилера менеджер сам перевёл дальше — считается отправленным (иначе заказ в работе остался бы скрытым черновиком)
        if (!empty($before['dealer_id']) && empty($before['sent_at']) && isset($d['status']) && $d['status'] !== 'draft') {
            $d['sent_at'] = date('Y-m-d H:i:s');
            if (($before['change_state'] ?? null) === 'returned') $d['change_state'] = null; // возвращённый на правку — снова у завода
        }
        // Заказ закрыт (завершён или отказ) — просьба дилера и предложение вернуть с доплатой больше не действуют
        if (isset($d['status']) && in_array($d['status'], ['done', 'lost'], true) && in_array($before['change_state'] ?? null, ['requested', 'offered'], true)) {
            $d['change_state'] = 'declined';
            $d['change_fee'] = null;
        }
        if ($d) {
            if (isset($d['status'])) \App\Orders::assertFreezable($id, (string)$before['status'], (string)$d['status']);
            \App\Orders::writeFields($id, $d, $toWork);
            if (isset($d['status'])) \App\Orders::onStatus($id, (string)$before['status'], (string)$d['status']);
            $other = array_diff(array_keys($d), ['status']);
            if ($other) {
                $names = ['discount_pct' => 'скидка', 'extra_price' => 'доп. услуги', 'tax_pct' => 'налог', 'client_id' => 'клиент', 'measure_date' => 'дата замера',
                    'install_date' => 'дата монтажа', 'object_address' => 'адрес', 'manager' => 'менеджер', 'manager_id' => 'менеджер', 'notes' => 'заметки', 'is_object' => 'объектовый',
                    'pay_schedule' => 'график оплаты', 'obj_warranty' => 'гарантия объекта', 'obj_risks' => 'риски объекта',
                    'pickup_date' => 'дата самовывоза', 'pickup_time' => 'время самовывоза', 'pay_note' => 'оплата: примечание', 'sent_at' => 'заказ дилера принят без отправки', 'accepted_at' => 'перевод в рабочие',
                    'ready_estimate' => 'готовность (ориентир)', 'glaze_sash' => 'растахозить', 'glaze_fixed' => 'запакетить', 'change_state' => 'изменение заказа дилера', 'change_fee' => 'доплата за изменение заказа'];
                $diff = \App\Audit::diff($before, array_intersect_key($d, array_flip($other)));
                if ($diff) \App\Audit::log('orders', $id, 'update', 'Изменено: ' . implode(', ', array_unique(array_map(fn($k) => $names[$k] ?? $k, array_keys($diff)))), $diff, $id);
            }
        }
        return self::order($r, $p);
    }

    public static function destroyOrder(Request $r, array $p): array
    {
        $id = (int)$p['id'];
        $gone = self::head($id);
        \App\Orders::assertUnlocked($id);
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

    /** Закрыть заказ замком. → как GET /orders/{id}. */
    public static function lockOrder(Request $r, array $p): array
    {
        self::head((int)$p['id']); // доступ и наличие
        \App\Orders::lock((int)$p['id']);
        return self::order($r, $p);
    }

    /** Снять замок. → как GET /orders/{id}. */
    public static function unlockOrder(Request $r, array $p): array
    {
        self::head((int)$p['id']);
        \App\Orders::unlock((int)$p['id']);
        return self::order($r, $p);
    }

    /**
     * Копия заказа: шапка и изделия как есть (без пересчёта — цены те же), расходы «в цене клиенту».
     * Не копируются: оплаты, документы, ход объекта, задания, закупки, ссылка на КП, даты, фиксация, замок.
     */
    public static function copyOrder(Request $r, array $p): array
    {
        $src = (int)$p['id'];
        self::head($src); // доступ и наличие
        $pdo = Database::pdo();
        $s = $pdo->prepare('SELECT number, client_id, is_object, object_address, discount_pct, extra_price, extra_note, tax_pct, pay_schedule, obj_warranty, obj_risks, notes FROM ' . Database::table('orders') . ' WHERE id = ?');
        $s->execute([$src]);
        $d = $s->fetch() ?: throw new HttpException('Заказ не найден', 404);
        $srcNumber = $d['number'];
        $d['round_100'] = 1; // копия — новый заказ
        $pdo->beginTransaction();
        try {
            $d['number'] = \App\Orders::draftKey();
            $d['status'] = $d['client_id'] ? 'new' : 'draft';
            // Ответственный — кто копирует
            if (\App\Auth::id()) {
                $d['manager_id'] = \App\Auth::id();
                $d['manager'] = mb_substr((string)(\App\Auth::user()['name'] ?? ''), 0, 80) ?: null;
            }
            $cols = array_keys($d);
            $pdo->prepare('INSERT INTO ' . Database::table('orders') . ' (`' . implode('`,`', $cols) . '`) VALUES ('
                . implode(',', array_fill(0, count($cols), '?')) . ')')->execute(array_values($d));
            $new = (int)$pdo->lastInsertId();
            $c = Database::table('calculations');
            $pdo->prepare("INSERT INTO $c (order_id, position, name, client, quantity, construction, snapshot, total_cost, total_price)
                SELECT ?, position, name, client, quantity, construction, snapshot, total_cost, total_price FROM $c WHERE order_id = ? ORDER BY position, id")
                ->execute([$new, $src]);
            $oc = Database::table('order_costs');
            // Комплектация — с товаром и единицей (не собрана); доплата за изменение прежнего заказа — не копируется
            $pdo->prepare("INSERT INTO $oc (order_id, kind, name, qty, price, pct, billable, note, article_id, unit)
                SELECT ?, kind, name, qty, price, pct, billable, note, article_id, unit FROM $oc WHERE order_id = ? AND billable = 1 AND kind <> 'change_fee' ORDER BY id")
                ->execute([$new, $src]);
            \App\Audit::log('orders', $new, 'create', 'Создан заказ № ' . $d['number'] . ' — копия заказа № ' . $srcNumber, null, $new);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
        http_response_code(201);
        return self::order($r, ['id' => $new]);
    }

    /** Частичное обновление: меняются только переданные поля. */
    private static function cleanOrder(array $in): array
    {
        $d = [];
        $errors = [];
        // pickup_time, pay_note — самовывоз и оплата заказа дилера (менеджер уточняет)
        foreach (['object_address' => 255, 'extra_note' => 160, 'manager' => 80, 'notes' => 4000, 'pickup_time' => 20, 'pay_note' => 160] as $k => $max) {
            if (array_key_exists($k, $in)) $d[$k] = ($v = trim((string)$in[$k])) === '' ? null : mb_substr($v, 0, $max);
        }
        foreach (['measure_date', 'install_date', 'pickup_date', 'ready_estimate'] as $k) {
            if (!array_key_exists($k, $in)) continue;
            $v = (string)$in[$k];
            if ($v !== '' && !self::isDate($v)) $errors[$k] = 'Неверная дата (ГГГГ-ММ-ДД)';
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
        // Упаковка перед отгрузкой (заказ целиком): растахозить, запакетить — 1 / 0, пусто — не указано
        foreach (['glaze_sash', 'glaze_fixed'] as $k) {
            if (array_key_exists($k, $in)) $d[$k] = $in[$k] === null || $in[$k] === '' ? null : ($in[$k] ? 1 : 0);
        }
        // Условия объекта: пусто — из настроек «Объекты»; график — строка «Аванс — 50%», всего 100%
        foreach (['pay_schedule' => 2000, 'obj_warranty' => 4000, 'obj_risks' => 4000] as $k => $max) {
            if (!array_key_exists($k, $in)) continue;
            $v = trim(str_replace("\r", '', (string)$in[$k]));
            if ($v !== '' && mb_strlen($v) > $max) { $errors[$k] = "Не длиннее $max знаков"; continue; }
            if ($k === 'pay_schedule' && $v !== '') {
                try { ObjectController::schedule($v); } catch (HttpException $e) { $errors[$k] = $e->errors[$k] ?? $e->getMessage(); continue; }
            }
            $d[$k] = $v === '' ? null : $v;
        }
        if (array_key_exists('tax_pct', $in)) {
            if ($in['tax_pct'] === null || $in['tax_pct'] === '') $d['tax_pct'] = null;
            else {
                $v = (float)$in['tax_pct'];
                $v < 0 || $v > 50 ? $errors['tax_pct'] = 'Налог 0–50%' : $d['tax_pct'] = round($v, 2);
            }
        }
        if (array_key_exists('extra_price', $in)) {
            $v = (float)$in['extra_price'];
            if ($v < 0) $errors['extra_price'] = 'Не может быть отрицательной';
            elseif (!self::isMoney($v)) $errors['extra_price'] = 'Слишком большая сумма';
            else $d['extra_price'] = round($v, 2);
        }
        if ($errors) throw new HttpException('Ошибка валидации', 422, $errors);
        return $d;
    }

    /** Номер заказа: ГГГГ-NNNN, сквозной в пределах года. */
    public static function nextNumber(): string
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
        self::head($id); // доступ и наличие
        $in = $r->json();
        $amount = round((float)($in['amount'] ?? 0), 2);
        $date = (string)($in['paid_at'] ?? date('Y-m-d'));
        $method = isset(self::PAY_METHODS[$in['method'] ?? '']) ? $in['method'] : 'cash';
        $errors = [];
        if ($amount == 0.0) $errors['amount'] = 'Укажите сумму (возврат — с минусом)';
        elseif (!self::isMoney($amount)) $errors['amount'] = 'Слишком большая сумма';
        if (!self::isDate($date)) $errors['paid_at'] = 'Неверная дата (ГГГГ-ММ-ДД)';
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
        self::head((int)$orderId); // доступ до удаления: менеджер «только свои» не трогает чужой заказ
        Database::pdo()->prepare('DELETE FROM ' . Database::table('payments') . ' WHERE id = ?')->execute([(int)$p['id']]);
        \App\Audit::log('payments', (int)$p['id'], 'delete', 'Удалена оплата', null, (int)$orderId);
        \App\Orders::onPayment((int)$orderId);
        return self::order($r, ['id' => (int)$orderId]);
    }

    // ---------- Коммерческое предложение ----------

    public static function kp(Request $r, array $p): array
    {
        $order = self::order($r, $p)['data'];
        return ['data' => ['order' => $order] + self::kpHead(!empty($order['is_object']))];
    }

    /**
     * Шапка КП: реквизиты компании и тексты КП, дата, срок действия, что показывать в описании.
     * object — тексты объекта (заголовок, вступление, этапы, график оплаты, гарантия, риски, исключения); у объекта — свой срок действия КП.
     */
    private static function kpHead(bool $obj = false): array
    {
        $set = Database::pdo()->query('SELECT skey, value FROM ' . Database::table('settings') . " WHERE grp IN ('company', 'kp') OR skey = 'lam_lead_days'")
            ->fetchAll(\PDO::FETCH_KEY_PAIR);
        // Включаем только изображение текущей компании. У клиента по ссылке нет сеанса.
        $logo = SystemController::brand()['logo'];
        $set['company_logo'] = is_string($logo) && str_starts_with($logo, 'data:image/png;base64,') ? $logo : '';
        $date = date('Y-m-d');
        $days = (int)($set['kp_validity_days'] ?? 14);
        if ($obj && ($objDays = ObjectController::num('obj_kp_validity_days')) !== null && $objDays >= 1) $days = (int)$objDays;
        return [
            'company' => $set,
            'object' => ObjectController::texts(),
            'date' => $date,
            'valid_until' => date('Y-m-d', strtotime("$date +" . max(1, min(3650, $days)) . ' days')),
            'validity_days' => max(1, min(3650, $days)),
            'show_weight' => self::setting('show_weight') === '1', 'show_thermal' => self::setting('show_thermal') === '1',
        ];
    }

    /** КП по несохранённому быстрому расчёту: только шапка — изделие, цену и заказчика («Частное лицо») страница берёт из расчёта. ?object=1 — КП объекта. */
    public static function kpDraft(Request $r): array
    {
        return ['data' => self::kpHead(!empty($r->query['object']))];
    }

    /** Ссылка на КП для клиента: создаёт ключ (один на заказ) и возвращает его; sent — записать «отправлено» в историю. */
    public static function kpShare(Request $r, array $p): array
    {
        $order = self::head((int)$p['id']);
        $token = $order['kp_token'] ?? null;
        if (!$token) {
            $token = bin2hex(random_bytes(16));
            Database::pdo()->prepare('UPDATE ' . Database::table('orders') . ' SET kp_token = ? WHERE id = ?')->execute([$token, $order['id']]);
        }
        $in = $r->json();
        if (!empty($in['sent'])) \App\Audit::log('orders', (int)$order['id'], 'send', 'КП отправлено клиенту' . (!empty($in['via']) ? ' (' . $in['via'] . ')' : ''), null, (int)$order['id']);
        return ['token' => $token, 'label' => 'Коммерческое предложение по заказу № ' . $order['number']]
            + self::sendInfo($order['client_id'] ? self::findClient((int)$order['client_id']) : null);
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
        $kp['order'] = array_intersect_key($o, array_flip(['id', 'number', 'object_address', 'manager', 'items_qty', 'items_sum', 'discount', 'discount_pct', 'extra_price', 'extra_note', 'total', 'rounding',
                'is_object', 'pay_schedule', 'obj_warranty', 'obj_risks']))
            // Расходы «в цене клиенту» — строками в итогах КП (только название и сумма; наши расходы клиенту не видны)
            + ['costs' => array_values(array_map(fn($c) => ['name' => (string)$c['name'], 'sum' => (float)$c['sum'], 'billable' => 1, 'calc' => $c['pct'] !== null ? 1 : 0],
                array_filter($o['costs'] ?? [], fn($c) => (int)$c['billable'] === 1)))]
            + ['client' => $o['client'] ? array_intersect_key($o['client'], array_flip(['name', 'contact_person', 'phone', 'type'])) : null,
               'items' => array_map(fn($it) => array_intersect_key($it, array_flip(['id', 'name', 'quantity', 'total_price'])) + ['snapshot' => $it['snapshot'] ? [
                   'description' => $it['snapshot']['description'] ?? [], 'geometry' => is_array($it['snapshot']['geometry'] ?? null) ? \App\Auth::stripPrices($it['snapshot']['geometry']) : null,
                   // материал системы и признак ламинации — для текста КП («из алюминиевого профиля», срок на ламинацию)
                   'system' => ['material' => $it['snapshot']['system']['material'] ?? null],
                   'totals' => ['laminated' => !empty($it['snapshot']['totals']['laminated']),
                       'breakdown' => array_map($part, $it['snapshot']['totals']['breakdown'] ?? [])]] : null], $o['items'])];
        // Клиент открывает ссылку позже: дата КП — день отправки, срок действия считается от него, а не от дня просмотра
        $q = Database::pdo()->prepare('SELECT MAX(created_at) FROM ' . Database::table('audit')
            . " WHERE order_id = ? AND entity = 'orders' AND action = 'send' AND summary LIKE 'КП отправлено%'");
        $q->execute([$id]);
        if ($sent = $q->fetchColumn()) {
            $kp['date'] = substr((string)$sent, 0, 10);
            $kp['valid_until'] = date('Y-m-d', strtotime($kp['date'] . ' +' . (int)$kp['validity_days'] . ' days'));
            $kp['expired'] = $kp['valid_until'] < date('Y-m-d');
        }
        unset($kp['validity_days']);
        $kp['public'] = true;
        return ['data' => $kp];
    }
}
