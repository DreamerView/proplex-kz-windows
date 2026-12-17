<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Audit;
use App\Auth;
use App\Database;
use App\HttpException;
use App\Request;

/**
 * Комплектация заказа: пена, ленты, анкеры, ручки, откосы… — товары из номенклатуры с ценой продажи.
 *
 * Строки лежат в доп. расходах заказа (pw_order_costs, kind = kit, billable = 1 — «в цене клиенту»): поэтому они
 * сами входят в сумму заказа, долг, суммы клиента, КП, архив — везде, где считаются расходы «в цене». Скидка заказа
 * (и скидка дилера) на них не действует: она — только от изделий.
 * Цена товара — pw_articles.dealer_price (галочка dealer_sale «Продаётся дилерам»); пусто — товар не предлагается.
 * Дилер добавляет только такие товары (цену берёт сервер), менеджер — любые товары со своей ценой и строки текстом.
 * Склад отмечает собранное (picked) — чек-лист к приезду клиента; список «к выдаче» — GET /kit-picking.
 */
final class KitController
{
    /** Не больше N строк комплектации в заказе. */
    public const MAX_LINES = 200;
    /** Количество строки: больше нуля и не больше N. */
    public const QTY_MAX = 100000;

    private static function t(string $name): string
    {
        return Database::table($name);
    }

    // ---------- Товары ----------

    /** Цена товара для комплектации (тенге): своя цена продажи; нет — null (товар дилерам не предлагается). */
    public static function salePrice(array $a): ?float
    {
        $v = $a['dealer_price'] ?? null;
        return $v === null || $v === '' ? null : round((float)$v, 2);
    }

    /** Товары, которые продаются дилерам: включены, с галочкой и ценой. Без закупочной цены и поставщика. */
    public static function catalog(): array
    {
        $rows = Database::pdo()->query('SELECT id, sku, name, unit, category, dealer_price FROM ' . self::t('articles')
            . ' WHERE active = 1 AND dealer_sale = 1 AND dealer_price IS NOT NULL ORDER BY category IS NULL, category, name, id')->fetchAll();
        return array_map(fn($a) => ['id' => (int)$a['id'], 'sku' => $a['sku'], 'name' => $a['name'], 'unit' => $a['unit'], 'category' => $a['category'],
            'price' => self::salePrice($a)], $rows);
    }

    /** Товар номенклатуры по id; $sale — только продающийся дилерам (включён, галочка, цена). Иначе 422. */
    private static function article(int $id, bool $sale): array
    {
        $q = Database::pdo()->prepare('SELECT id, sku, name, unit, active, dealer_sale, dealer_price FROM ' . self::t('articles') . ' WHERE id = ?');
        $q->execute([$id]);
        $a = $q->fetch();
        if (!$a) throw new HttpException('Товар не найден', 422, ['article_id' => 'Товар не найден']);
        if ($sale && (!(int)$a['active'] || !(int)$a['dealer_sale'] || self::salePrice($a) === null)) {
            throw new HttpException('Этот товар сейчас не продаётся', 422, ['article_id' => 'Товар сейчас не продаётся']);
        }
        return $a;
    }

    // ---------- Строки заказа ----------

    /** Строки комплектации заказа: товар, количество, цена, сумма, собрано ли на складе (кто и когда). */
    public static function lines(int $orderId): array
    {
        $q = Database::pdo()->prepare('SELECT k.id, k.article_id, k.name, k.unit, k.qty, k.price, k.note, k.picked, k.picked_at, k.by_dealer, u.name picked_name, a.sku FROM ' . self::t('order_costs') . ' k
            LEFT JOIN ' . self::t('users') . ' u ON u.id = k.picked_by LEFT JOIN ' . self::t('articles') . " a ON a.id = k.article_id
            WHERE k.order_id = ? AND k.kind = 'kit' ORDER BY k.id");
        $q->execute([$orderId]);
        return array_map(fn($k) => self::lineOut($k), $q->fetchAll());
    }

    private static function lineOut(array $k): array
    {
        return ['id' => (int)$k['id'], 'article_id' => $k['article_id'] !== null ? (int)$k['article_id'] : null, 'sku' => $k['sku'] ?? null,
            'name' => (string)$k['name'], 'unit' => $k['unit'] ?: 'шт', 'qty' => (float)$k['qty'], 'price' => (float)$k['price'],
            'sum' => round((float)$k['qty'] * (float)$k['price'], 2), 'note' => $k['note'] ?? null,
            'picked' => (int)$k['picked'] === 1, 'picked_at' => $k['picked_at'], 'picked_by_name' => $k['picked_name'] ?? null,
            'by_dealer' => (int)($k['by_dealer'] ?? 0) === 1];
    }

    /** Итог строк: сколько строк, сколько собрано, сумма. */
    public static function summary(array $lines): array
    {
        return ['count' => count($lines), 'picked' => count(array_filter($lines, fn($l) => $l['picked'])),
            'sum' => round(array_sum(array_column($lines, 'sum')), 2)];
    }

    /** Итоги комплектации нескольких заказов одним запросом: id заказа → {count, picked, sum}. */
    public static function summaries(array $orderIds): array
    {
        $ids = array_values(array_unique(array_filter(array_map('intval', $orderIds))));
        if (!$ids) return [];
        $rows = Database::pdo()->query('SELECT order_id, COUNT(*) n, SUM(picked) p, SUM(qty * price) s FROM ' . self::t('order_costs')
            . " WHERE kind = 'kit' AND order_id IN (" . implode(',', $ids) . ') GROUP BY order_id')->fetchAll();
        $out = [];
        foreach ($rows as $r) $out[(int)$r['order_id']] = ['count' => (int)$r['n'], 'picked' => (int)$r['p'], 'sum' => round((float)$r['s'], 2)];
        return $out;
    }

    /** Строка комплектации по id (с заказом) — иначе 404. */
    public static function find(int $id): array
    {
        $q = Database::pdo()->prepare('SELECT * FROM ' . self::t('order_costs') . " WHERE id = ? AND kind = 'kit'");
        $q->execute([$id]);
        return $q->fetch() ?: throw new HttpException('Строка комплектации не найдена', 404);
    }

    /** Количество: число больше 0 и не больше QTY_MAX (3 знака). */
    private static function qtyIn(mixed $v): float
    {
        $q = is_numeric($v) ? round((float)$v, 3) : 0.0;
        if ($q <= 0 || $q > self::QTY_MAX) throw new HttpException('Проверьте количество', 422, ['qty' => 'Количество больше 0 и не больше ' . self::QTY_MAX]);
        return $q;
    }

    /** Цена менеджера: число от 0, помещается в базу. */
    private static function priceIn(mixed $v): float
    {
        $p = is_numeric($v) ? round((float)$v, 2) : -1.0;
        if ($p < 0 || !CrmController::isMoney($p)) throw new HttpException('Проверьте цену', 422, ['price' => 'Цена — число от 0']);
        return $p;
    }

    private static function strIn(mixed $v, int $max): ?string
    {
        $s = is_scalar($v) ? trim(str_replace(["\r", "\n"], ' ', (string)$v)) : '';
        return $s === '' ? null : mb_substr($s, 0, $max);
    }

    /**
     * Добавить строку в заказ → id строки. Дилер: только товар, который продаётся дилерам, цена — из номенклатуры;
     * такой товар уже есть в заказе — количество прибавляется. Менеджер: товар (цена — своя или из номенклатуры)
     * или строка текстом {name, unit, qty, price}.
     */
    public static function add(int $orderId, array $in, bool $dealer): int
    {
        $pdo = Database::pdo();
        $qty = self::qtyIn($in['qty'] ?? 1);
        $aid = (int)($in['article_id'] ?? 0);
        if ($dealer && !$aid) throw new HttpException('Выберите товар', 422, ['article_id' => 'Выберите товар']);
        $a = $aid ? self::article($aid, $dealer) : null;
        if ($dealer) {
            // Тот же товар уже в заказе строкой дилера — прибавить количество (цена — сегодняшняя). Строки менеджера не трогаем
            $q = $pdo->prepare('SELECT id, qty FROM ' . self::t('order_costs') . " WHERE order_id = ? AND kind = 'kit' AND article_id = ? AND by_dealer = 1 ORDER BY id LIMIT 1");
            $q->execute([$orderId, $aid]);
            if ($was = $q->fetch()) {
                $sum = self::qtyIn((float)$was['qty'] + $qty);
                $pdo->prepare('UPDATE ' . self::t('order_costs') . ' SET qty = ?, price = ?, picked = 0, picked_at = NULL, picked_by = NULL WHERE id = ?')
                    ->execute([$sum, self::salePrice($a), (int)$was['id']]);
                return (int)$was['id'];
            }
        }
        $n = $pdo->prepare('SELECT COUNT(*) FROM ' . self::t('order_costs') . " WHERE order_id = ? AND kind = 'kit'");
        $n->execute([$orderId]);
        if ((int)$n->fetchColumn() >= self::MAX_LINES) throw new HttpException('В комплектации уже ' . self::MAX_LINES . ' строк', 422);
        if ($a) {
            $price = !$dealer && array_key_exists('price', $in) && $in['price'] !== null && $in['price'] !== '' ? self::priceIn($in['price']) : self::salePrice($a);
            if ($price === null) throw new HttpException('У товара нет цены продажи — укажите цену', 422, ['price' => 'Укажите цену']);
            $name = !$dealer ? (self::strIn($in['name'] ?? null, 160) ?? (string)$a['name']) : (string)$a['name'];
            $unit = !$dealer ? (self::strIn($in['unit'] ?? null, 20) ?? ($a['unit'] ?: 'шт')) : ($a['unit'] ?: 'шт');
        } else {
            $name = self::strIn($in['name'] ?? null, 160) ?? throw new HttpException('Укажите наименование', 422, ['name' => 'Укажите наименование']);
            $unit = self::strIn($in['unit'] ?? null, 20) ?? 'шт';
            $price = self::priceIn($in['price'] ?? null);
        }
        $note = !$dealer ? self::strIn($in['note'] ?? null, 255) : null;
        $pdo->prepare('INSERT INTO ' . self::t('order_costs') . " (order_id, kind, name, qty, price, pct, billable, note, article_id, unit, by_dealer) VALUES (?, 'kit', ?, ?, ?, NULL, 1, ?, ?, ?, ?)")
            ->execute([$orderId, mb_substr($name, 0, 160), $qty, $price, $note, $a ? (int)$a['id'] : null, mb_substr($unit, 0, 20), $dealer ? 1 : 0]);
        return (int)$pdo->lastInsertId();
    }

    /**
     * Изменить строку. Дилер — только количество; менеджер — количество, цену, наименование, единицу, примечание.
     * Изменилось количество или товар — отметка «собрано» снимается (собирать заново). → изменённые поля {поле: [было, стало]}.
     */
    public static function change(array $line, array $in, bool $dealer): array
    {
        $d = [];
        if (array_key_exists('qty', $in)) $d['qty'] = self::qtyIn($in['qty']);
        if (!$dealer) {
            if (array_key_exists('price', $in)) $d['price'] = self::priceIn($in['price']);
            if (array_key_exists('name', $in)) $d['name'] = self::strIn($in['name'], 160) ?? throw new HttpException('Укажите наименование', 422, ['name' => 'Укажите наименование']);
            if (array_key_exists('unit', $in)) $d['unit'] = self::strIn($in['unit'], 20) ?? 'шт';
            if (array_key_exists('note', $in)) $d['note'] = self::strIn($in['note'], 255);
        }
        $diff = Audit::diff($line, $d);
        if (!$diff) return [];
        $set = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($diff)));
        if (isset($diff['qty'])) $set .= ', picked = 0, picked_at = NULL, picked_by = NULL';
        // Менеджер поставил свою цену строке дилера — строка теперь его: цена не пересчитается при отправке, дилер её не меняет
        if (isset($diff['price'])) $set .= ', by_dealer = 0';
        Database::pdo()->prepare('UPDATE ' . self::t('order_costs') . " SET $set WHERE id = ? AND kind = 'kit'")
            ->execute([...array_map(fn($k) => $d[$k], array_keys($diff)), (int)$line['id']]);
        return $diff;
    }

    /** Удалить строку комплектации. */
    public static function remove(array $line): void
    {
        Database::pdo()->prepare('DELETE FROM ' . self::t('order_costs') . " WHERE id = ? AND kind = 'kit'")->execute([(int)$line['id']]);
    }

    /**
     * Обновить цены строк дилера (товар из номенклатуры, добавил дилер) по сегодняшней цене продажи — при отправке заказа.
     * Строки менеджера (своя цена) не трогаются. Товар сняли с продажи — строка остаётся по прежней цене (её видно менеджеру).
     */
    public static function reprice(int $orderId): void
    {
        $k = self::t('order_costs');
        $a = self::t('articles');
        Database::pdo()->prepare("UPDATE $k k JOIN $a a ON a.id = k.article_id SET k.price = a.dealer_price
            WHERE k.order_id = ? AND k.kind = 'kit' AND k.by_dealer = 1 AND a.active = 1 AND a.dealer_sale = 1 AND a.dealer_price IS NOT NULL AND k.price <> a.dealer_price")->execute([$orderId]);
    }

    /** Заказ, где строка: номер — для журнала. */
    private static function orderNumber(int $orderId): string
    {
        $q = Database::pdo()->prepare('SELECT number FROM ' . self::t('orders') . ' WHERE id = ?');
        $q->execute([$orderId]);
        return (string)$q->fetchColumn();
    }

    // ---------- Менеджер (право «заказы») ----------

    /** GET /kit-articles — товары, которые продаются дилерам (для выбора в комплектацию). */
    public static function articles(): array
    {
        return ['data' => self::catalog()];
    }

    /** POST /orders/{id}/kit — {article_id?, name?, unit?, qty, price?, note?} → как GET /orders/{id}. */
    public static function store(Request $r, array $p): array
    {
        $id = (int)$p['id'];
        $o = CrmController::head($id); // доступ и наличие
        \App\Orders::assertUnlocked($id); // в цене клиенту — меняет сумму заказа
        $lid = self::add($id, $r->json(), false);
        $l = self::find($lid);
        Audit::log('order_costs', $lid, 'create', 'Комплектация: ' . $l['name'] . ' — ' . (float)$l['qty'] . ' ' . ($l['unit'] ?: 'шт') . ' × ' . (float)$l['price'], null, (int)$o['id']);
        http_response_code(201);
        return CrmController::order($r, ['id' => $id]);
    }

    /** PUT /order-kit/{id} — {qty?, price?, name?, unit?, note?} → как GET /orders/{id}. */
    public static function update(Request $r, array $p): array
    {
        $l = self::find((int)$p['id']);
        $oid = (int)$l['order_id'];
        CrmController::head($oid);
        \App\Orders::assertUnlocked($oid);
        $diff = self::change($l, $r->json(), false);
        if ($diff) Audit::log('order_costs', (int)$l['id'], 'update', 'Комплектация: ' . $l['name'] . ' — изменено: ' . Audit::fieldNames(array_keys($diff)), $diff, $oid);
        return CrmController::order($r, ['id' => $oid]);
    }

    /** DELETE /order-kit/{id} → как GET /orders/{id}. */
    public static function destroy(Request $r, array $p): array
    {
        $l = self::find((int)$p['id']);
        $oid = (int)$l['order_id'];
        CrmController::head($oid);
        \App\Orders::assertUnlocked($oid);
        self::remove($l);
        Audit::log('order_costs', (int)$l['id'], 'delete', 'Комплектация: убрано ' . $l['name'], null, $oid);
        return CrmController::order($r, ['id' => $oid]);
    }

    // ---------- Склад: сборка к выдаче ----------

    /** Склад или цех видит все заказы; менеджер только с правом «заказы» — как в списке заказов (свои или все). */
    private static function scopeAll(): bool
    {
        return Auth::allOrders() || Auth::can('purchase', 'purchase.view', 'jobs', 'jobs.view');
    }

    /**
     * POST /order-kit/{id}/pick — {picked: true|false}: строка собрана на складе (кто и когда) или снять отметку.
     * → {data: строка, summary: {count, picked, sum}}.
     */
    public static function pick(Request $r, array $p): array
    {
        $l = self::find((int)$p['id']);
        $oid = (int)$l['order_id'];
        if (!self::scopeAll()) CrmController::head($oid); // менеджер «только свои» — только свои заказы
        $on = !empty($r->json()['picked']);
        $s = Database::pdo()->prepare('UPDATE ' . self::t('order_costs') . ' SET picked = ?, picked_at = ' . ($on ? 'NOW()' : 'NULL') . ', picked_by = ?'
            . " WHERE id = ? AND kind = 'kit' AND picked = ?");
        $s->execute([$on ? 1 : 0, $on ? Auth::id() : null, (int)$l['id'], $on ? 0 : 1]);
        if ($s->rowCount() === 1) {
            Audit::log('order_costs', (int)$l['id'], 'pick', ($on ? 'Собрано на складе: ' : 'Снята отметка «собрано»: ') . $l['name'] . ' — ' . (float)$l['qty'] . ' ' . ($l['unit'] ?: 'шт'),
                ['picked' => [$on ? 0 : 1, $on ? 1 : 0]], $oid);
        }
        $lines = self::lines($oid);
        $one = array_values(array_filter($lines, fn($x) => $x['id'] === (int)$l['id']))[0] ?? null;
        return ['data' => $one, 'summary' => self::summary($lines)];
    }

    /**
     * GET /kit-picking — «к выдаче»: заказы с комплектацией, ещё не выданные (не «Завершён» и не отказ; черновики дилеров — нет).
     * ?all=1 — и выданные за последние 30 дней. Сначала ближайший самовывоз. Каждая строка — с чек-листом.
     */
    public static function picking(Request $r): array
    {
        $o = self::t('orders');
        $where = ["o.status <> 'lost'", 'NOT ' . CrmController::DEALER_DRAFT,
            "EXISTS (SELECT 1 FROM " . self::t('order_costs') . " k WHERE k.order_id = o.id AND k.kind = 'kit')"];
        $args = [];
        $where[] = ($r->query['all'] ?? '') === '1' ? "(o.status <> 'done' OR o.updated_at >= NOW() - INTERVAL 30 DAY)" : "o.status <> 'done'";
        if (!self::scopeAll()) { $where[] = 'o.manager_id = ?'; $args[] = Auth::id() ?? 0; }
        $q = Database::pdo()->prepare('SELECT o.id, o.number, o.status, o.dealer_id, o.pickup_date, o.pickup_time, o.end_client, o.end_phone, o.manager, o.ready_estimate,
                o.glaze_sash, o.glaze_fixed, cl.name client_name, cl.phone client_phone, dcl.name dealer_name
            FROM ' . $o . ' o LEFT JOIN ' . self::t('clients') . ' cl ON cl.id = o.client_id
            LEFT JOIN ' . self::t('dealers') . ' dl ON dl.id = o.dealer_id LEFT JOIN ' . self::t('clients') . ' dcl ON dcl.id = dl.client_id
            WHERE ' . implode(' AND ', $where) . ' ORDER BY o.pickup_date IS NULL, o.pickup_date, o.pickup_time, o.id LIMIT 300');
        $q->execute($args);
        $out = [];
        foreach ($q->fetchAll() as $x) {
            $lines = self::lines((int)$x['id']);
            $sum = self::summary($lines);
            $out[] = ['id' => (int)$x['id'], 'number' => $x['number'], 'status' => $x['status'], 'status_label' => CrmController::STATUSES[$x['status']] ?? $x['status'],
                'dealer_id' => $x['dealer_id'] !== null ? (int)$x['dealer_id'] : null, 'dealer' => $x['dealer_name'],
                'client' => $x['client_name'], 'client_phone' => $x['client_phone'], 'end_client' => $x['end_client'], 'end_phone' => $x['end_phone'],
                'manager' => $x['manager'], 'pickup_date' => $x['pickup_date'], 'pickup_time' => $x['pickup_time'], 'ready_estimate' => $x['ready_estimate'],
                'packing' => CrmController::packing($x),
                'lines' => $lines, 'count' => $sum['count'], 'picked' => $sum['picked'], 'sum' => $sum['sum'], 'all_picked' => $sum['count'] > 0 && $sum['picked'] === $sum['count']];
        }
        return ['data' => $out, 'statuses' => CrmController::STATUSES];
    }

    // ---------- Накладная на комплектацию ----------

    /**
     * Данные накладной: завод, заказ, получатель (клиент — для дилера его фирма), строки с ценами и итог.
     * $o — строка заказа (o.* и client_name). Для дилера — без отметок склада о том, кто собирал.
     */
    public static function invoice(array $o, bool $dealer = false): array
    {
        $set = Database::pdo()->query('SELECT skey, value FROM ' . self::t('settings') . " WHERE skey IN ('company_name', 'company_phone', 'company_address', 'company_bin', 'currency')")
            ->fetchAll(\PDO::FETCH_KEY_PAIR);
        $lines = self::lines((int)$o['id']);
        if ($dealer) $lines = array_map(fn($l) => array_diff_key($l, ['picked_by_name' => 0, 'note' => 0]), $lines);
        $sum = self::summary($lines);
        $c = null;
        if (!empty($o['client_id'])) {
            $q = Database::pdo()->prepare('SELECT name, phone, address, bin_iin FROM ' . self::t('clients') . ' WHERE id = ?');
            $q->execute([(int)$o['client_id']]);
            $c = $q->fetch() ?: null;
        }
        return [
            'company' => ['name' => $set['company_name'] ?? '', 'phone' => $set['company_phone'] ?? '', 'address' => $set['company_address'] ?? '', 'bin' => $set['company_bin'] ?? ''],
            'currency' => $set['currency'] ?? '₸', 'date' => date('Y-m-d'),
            'order' => ['id' => (int)$o['id'], 'number' => $o['number'], 'pickup_date' => $o['pickup_date'] ?? null, 'pickup_time' => $o['pickup_time'] ?? null,
                'end_client' => $o['end_client'] ?? null, 'end_phone' => $o['end_phone'] ?? null, 'dealer_ref' => $o['dealer_ref'] ?? null],
            'client' => $c ? ['name' => $c['name'], 'phone' => $c['phone'], 'address' => $c['address'], 'bin_iin' => $c['bin_iin']] : null,
            'lines' => array_map(fn($l, $i) => ['n' => $i + 1] + $l, $lines, array_keys($lines)),
            'count' => $sum['count'], 'picked' => $sum['picked'], 'total' => $sum['sum'],
        ];
    }

    /** GET /orders/{id}/kit-invoice — накладная на комплектацию заказа. */
    public static function orderInvoice(Request $r, array $p): array
    {
        $id = (int)$p['id'];
        if (!self::scopeAll()) return ['data' => self::invoice(CrmController::head($id))]; // менеджер «только свои» — только свои заказы
        // склад и цех — любой заказ (как в списке «к выдаче»)
        $q = Database::pdo()->prepare('SELECT * FROM ' . self::t('orders') . ' WHERE id = ?');
        $q->execute([$id]);
        return ['data' => self::invoice($q->fetch() ?: throw new HttpException('Заказ не найден', 404))];
    }
}
