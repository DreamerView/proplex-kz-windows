<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Database;
use App\HttpException;
use App\Request;

/**
 * Документы заказа: договор (по шаблону) и счёт на оплату (полная сумма, предоплата, остаток, произвольная).
 * При выдаче сохраняется снимок данных — документ не меняется при правке шаблона, цен или реквизитов.
 */
final class DocumentController
{
    public const TYPES = ['contract' => 'Договор', 'invoice' => 'Счёт на оплату', 'act' => 'Акт выполненных работ', 'waybill' => 'Накладная'];
    public const MODES = ['full' => 'Полная сумма', 'prepay' => 'Предоплата', 'rest' => 'Остаток', 'custom' => 'Произвольная сумма'];

    private static function t(string $n): string
    {
        return Database::table($n);
    }

    public static function index(Request $r, array $p): array
    {
        CrmController::head((int)$p['id']); // чужой заказ (роль видит только свои) — 404
        $s = Database::pdo()->prepare('SELECT id, type, number, doc_date, amount, title, created_at, sent_at FROM ' . self::t('documents') . ' WHERE order_id = ? ORDER BY doc_date, id');
        $s->execute([(int)$p['id']]);
        $templates = Database::pdo()->query('SELECT id, name, client_type, is_default FROM ' . self::t('doc_templates') . " WHERE type = 'contract' AND active = 1 ORDER BY id")->fetchAll();
        $pct = Database::pdo()->query('SELECT value FROM ' . self::t('settings') . " WHERE skey = 'prepay_pct'")->fetchColumn();
        // Объект: предоплата — аванс по графику оплаты объекта (первый платёж)
        $o = Database::pdo()->prepare('SELECT is_object, pay_schedule FROM ' . self::t('orders') . ' WHERE id = ?');
        $o->execute([(int)$p['id']]);
        $adv = ($row = $o->fetch()) ? ObjectController::advancePct($row) : null;
        return ['data' => $s->fetchAll(), 'templates' => $templates, 'prepay_pct' => $adv ?? (float)($pct ?: 70), 'types' => self::TYPES, 'modes' => self::MODES];
    }

    public static function show(Request $r, array $p): array
    {
        $s = Database::pdo()->prepare('SELECT * FROM ' . self::t('documents') . ' WHERE id = ?');
        $s->execute([(int)$p['id']]);
        $doc = $s->fetch() ?: throw new HttpException('Документ не найден', 404);
        CrmController::head((int)$doc['order_id']); // документы чужого заказа не открываются
        $doc['payload'] = json_decode($doc['payload'], true);
        return ['data' => $doc];
    }

    public static function destroy(Request $r, array $p): array
    {
        $doc = self::show($r, $p)['data'];
        Database::pdo()->prepare('DELETE FROM ' . self::t('documents') . ' WHERE id = ?')->execute([$doc['id']]);
        return ['deleted' => $doc['id']];
    }

    private static function issue(Request $r, array $p): array
    {
        $in = $r->json();
        $type = (string)($in['type'] ?? '');
        if (!isset(self::TYPES[$type])) throw new HttpException('Неизвестный тип документа', 422);
        $date = (string)($in['doc_date'] ?? date('Y-m-d'));
        if (!CrmController::isDate($date)) throw new HttpException('Ошибка валидации', 422, ['doc_date' => 'Неверная дата (ГГГГ-ММ-ДД)']);

        $order = CrmController::order($r, ['id' => (int)$p['id']])['data'];
        if (!$order['items']) throw new HttpException('В заказе нет изделий', 422);
        // Договор, счёт, акт и накладная ссылаются на номер заказа. Черновой ключ «Ч-…» в документ не идёт: заказ получает номер сейчас
        if (str_starts_with((string)$order['number'], 'Ч-')) {
            \App\Orders::writeFields((int)$order['id'], ['status' => $order['status']], true);
            $order = CrmController::order($r, ['id' => (int)$p['id']])['data'];
        }
        $pdo = Database::pdo();
        $set = $pdo->query('SELECT skey, value FROM ' . self::t('settings') . " WHERE grp IN ('company', 'docs', 'kp')")->fetchAll(\PDO::FETCH_KEY_PAIR);
        $vat = max(0.0, (float)($set['vat_rate'] ?? 0));
        $total = (float)$order['total'];
        // Комплектация и доплата за изменение заказа (строки «в цене клиенту» с количеством и ценой) — своими строками,
        // остальное (скидка, прочие расходы «в цене») распределяется по изделиям, как раньше
        $own = array_values(array_filter($order['costs'] ?? [], fn($c) => (int)$c['billable'] === 1 && $c['pct'] === null && in_array($c['kind'], ['kit', 'change_fee'], true)));
        $ownSum = round(array_sum(array_map(fn($c) => (float)$c['sum'], $own)), 2);
        // Не распределяем округление по изделиям при нулевой цене или если вышла бы отрицательная цена.
        $rounding = (float)($order['rounding'] ?? 0);
        $itemBudget = $total - (float)$order['extra_price'] - $ownSum;
        $separate = $rounding != 0.0 && ((float)$order['items_sum'] <= 0 || $itemBudget <= 0);
        if ($separate) $itemBudget = round($itemBudget - $rounding, 2);
        $k = (float)$order['items_sum'] > 0 ? $itemBudget / (float)$order['items_sum'] : 1;

        // Позиции с учётом скидки (скидка распределяется пропорционально)
        $items = [];
        foreach ($order['items'] as $i => $it) {
            $qty = max(1, (int)$it['quantity']);
            $sum = round((float)$it['total_price'] * $k, 2);
            $items[] = ['n' => $i + 1, 'name' => $it['name'], 'qty' => $qty, 'unit' => 'шт', 'price' => round($sum / $qty, 2), 'sum' => $sum,
                'description' => $it['snapshot']['description'] ?? [], 'geometry' => isset($it['snapshot']['geometry']) ? ['width' => $it['snapshot']['geometry']['width'], 'height' => $it['snapshot']['geometry']['height']] : null];
        }
        // Копейки округления — в последнюю строку: сумма строк равна сумме документа
        if ($items && (float)$order['items_sum'] > 0) {
            $diff = round($itemBudget - array_sum(array_column($items, 'sum')), 2);
            if ($diff != 0.0 && abs($diff) <= 0.01 * count($items)) {
                $last = count($items) - 1;
                $items[$last]['sum'] = round($items[$last]['sum'] + $diff, 2);
                $items[$last]['price'] = round($items[$last]['sum'] / $items[$last]['qty'], 2);
            }
        }
        if ((float)$order['extra_price'] > 0) {
            $items[] = ['n' => count($items) + 1, 'name' => $order['extra_note'] ?: 'Дополнительные услуги', 'qty' => 1, 'unit' => 'усл.',
                'price' => (float)$order['extra_price'], 'sum' => (float)$order['extra_price'], 'description' => [], 'geometry' => null];
        }
        foreach ($own as $c) {
            $q = (float)$c['qty'];
            $items[] = ['n' => count($items) + 1, 'name' => (string)$c['name'], 'qty' => $q, 'unit' => ($c['unit'] ?? null) ?: ($c['kind'] === 'kit' ? 'шт' : 'усл.'),
                'price' => (float)$c['price'], 'sum' => (float)$c['sum'], 'description' => [], 'geometry' => null];
        }
        if ($separate) {
            if ((float)$order['items_sum'] <= 0 && $itemBudget != 0.0) {
                $items[] = ['n' => count($items) + 1, 'name' => 'Дополнительные расходы', 'qty' => 1, 'unit' => 'усл.',
                    'price' => $itemBudget, 'sum' => $itemBudget, 'description' => [], 'geometry' => null];
            }
            $items[] = ['n' => count($items) + 1, 'name' => 'Округление', 'qty' => 1, 'unit' => 'шт',
                'price' => $rounding, 'sum' => $rounding, 'description' => [], 'geometry' => null];
        }
        // Объект: предоплата по умолчанию — аванс по графику оплаты объекта
        $prepayPct = max(0.0, min(100.0, (float)($in['prepay_pct'] ?? ObjectController::advancePct($order) ?? $set['prepay_pct'] ?? 70)));
        $prepay = round($total * $prepayPct / 100, 2);
        // График платежей для договора ({график.платежей}): у объекта — свой (с суммами), иначе предоплата и остаток
        $objTerms = !empty($order['is_object']) ? ObjectController::terms($order) : null;
        // Аванс объекта — та же сумма, что в графике КП и договора (платежи графика — до тенге)
        if ($objTerms && $objTerms['schedule'] && !isset($in['prepay_pct']) && abs((float)$objTerms['schedule'][0]['pct'] - $prepayPct) < 0.001) $prepay = (float)$objTerms['schedule'][0]['sum'];
        $schedule = $objTerms && $objTerms['schedule'] ? $objTerms['schedule']
            : array_values(array_filter([['t' => 'Предоплата', 'pct' => $prepayPct, 'sum' => $prepay], ['t' => 'Остаток', 'pct' => 100 - $prepayPct, 'sum' => round($total - $prepay, 2)]], fn($x) => $x['pct'] > 0));

        $contract = self::lastContract((int)$order['id']);
        $payload = [
            'company' => $set,
            'client' => $order['client'],
            'order' => array_intersect_key($order, array_flip(['id', 'number', 'object_address', 'install_date', 'measure_date', 'manager',
                'items_sum', 'discount', 'discount_pct', 'extra_price', 'extra_note', 'total', 'paid', 'debt'])),
            'vat_rate' => $vat,
            'prepay_pct' => $prepayPct,
            'prepay' => $prepay,
            'rest' => round($total - $prepay, 2),
            'schedule' => $schedule,
            'object' => $objTerms,
            'install' => (bool)array_filter($order['items'], fn($it) => (float)($it['snapshot']['totals']['breakdown']['install']['price_total'] ?? 0) > 0 || str_contains($it['snapshot']['description']['extras'] ?? '', 'монтаж')),
        ];

        if ($type === 'contract') {
            $tplId = (int)($in['template_id'] ?? 0);
            $tpl = $pdo->prepare('SELECT * FROM ' . self::t('doc_templates') . " WHERE id = ? AND type = 'contract'");
            $tpl->execute([$tplId]);
            $tpl = $tpl->fetch() ?: throw new HttpException('Выберите шаблон договора', 422);
            $base = ($set['contract_prefix'] ?? 'Д-') . $order['number'];
            $number = self::uniqueNumber('contract', $base);
            $amount = $total;
            $payload += ['template' => ['id' => (int)$tpl['id'], 'name' => $tpl['name'], 'body' => $tpl['body']], 'items' => $items];
            $title = $tpl['name'];
        } elseif ($type === 'act' || $type === 'waybill') {
            // Акт (работы по заказу) и накладная (передача изделий): все позиции, сумма заказа
            $number = self::nextNumber($type, substr($date, 0, 4));
            $amount = $total;
            $basis = $contract ? "Договор № {$contract['number']} от " . date('d.m.Y', strtotime($contract['doc_date'])) : "Заказ № {$order['number']}";
            $payload += ['lines' => $items, 'basis' => $basis, 'contract' => $contract,
                'vat' => $vat > 0 ? round($amount * $vat / (100 + $vat), 2) : 0];
            $title = self::TYPES[$type];
        } else {
            $mode = (string)($in['mode'] ?? 'full');
            // auto — по оплатам: ничего не оплачено → предоплата; часть → остаток; всё → полная сумма
            if ($mode === 'auto') {
                $paid = round((float)$order['paid'], 2);
                $mode = $paid <= 0 ? 'prepay' : ($paid < round($total, 2) ? 'rest' : 'full');
            }
            if (!isset(self::MODES[$mode])) throw new HttpException('Неизвестный вид счёта', 422);
            $amount = match ($mode) {
                'full' => $total,
                'prepay' => $prepay,
                'rest' => round(max(0, $total - (float)$order['paid']), 2),
                'custom' => round((float)($in['amount'] ?? 0), 2),
            };
            if ($amount <= 0) throw new HttpException('Ошибка валидации', 422, ['amount' => $mode === 'rest' ? 'Заказ уже оплачен полностью' : 'Сумма счёта должна быть больше 0']);
            if (!CrmController::isMoney($amount)) throw new HttpException('Ошибка валидации', 422, ['amount' => 'Слишком большая сумма']);
            $basis = $contract ? "по договору № {$contract['number']} от " . date('d.m.Y', strtotime($contract['doc_date'])) : "по заказу № {$order['number']}";
            $lines = $mode === 'full' ? $items : [[
                'n' => 1, 'qty' => 1, 'unit' => 'усл.', 'price' => $amount, 'sum' => $amount, 'description' => [], 'geometry' => null,
                'name' => match ($mode) {
                    'prepay' => "Предоплата {$prepayPct}% $basis за изделия из ПВХ-профиля",
                    'rest' => "Окончательный расчёт $basis за изделия из ПВХ-профиля",
                    default => trim((string)($in['purpose'] ?? '')) ?: "Оплата $basis за изделия из ПВХ-профиля",
                },
            ]];
            // reuse — такой счёт (вид и сумма) уже выдан: вернуть его, а не выдавать новый номер
            if (!empty($in['reuse'])) {
                $s = $pdo->prepare('SELECT id, number, payload FROM ' . self::t('documents') . " WHERE order_id = ? AND type = 'invoice' AND amount = ? ORDER BY id DESC");
                $s->execute([$order['id'], number_format($amount, 2, '.', '')]);
                foreach ($s->fetchAll() as $old) {
                    $pl = json_decode((string)$old['payload'], true) ?: [];
                    if (($pl['mode'] ?? 'full') !== $mode) continue;
                    if ($mode === 'custom' && ($pl['lines'][0]['name'] ?? '') !== $lines[0]['name']) continue;
                    return ['data' => ['id' => (int)$old['id'], 'number' => $old['number'], 'mode' => $mode, 'reused' => true]];
                }
            }
            $number = self::nextNumber('invoice', substr($date, 0, 4));
            $payload += ['mode' => $mode, 'lines' => $lines, 'basis' => $basis, 'contract' => $contract,
                'vat' => $vat > 0 ? round($amount * $vat / (100 + $vat), 2) : 0];
            $title = self::MODES[$mode] . ($mode === 'prepay' ? " {$prepayPct}%" : '');
        }

        $pdo->prepare('INSERT INTO ' . self::t('documents') . ' (order_id, type, number, doc_date, amount, title, payload) VALUES (?, ?, ?, ?, ?, ?, ?)')
            ->execute([$order['id'], $type, $number, $date, $amount, $title, json_encode($payload, JSON_UNESCAPED_UNICODE)]);
        $id = (int)$pdo->lastInsertId();

        // Договор подписан — продвигаем заказ по воронке (если он ещё на ранних этапах)
        \App\Audit::log('documents', $id, 'create', self::TYPES[$type] . " № $number" . ($amount ? ' на ' . number_format((float)$amount, 0, ',', ' ') : ''), null, (int)$order['id']);
        if ($type === 'contract' && !empty($in['set_status']) && in_array($order['status'], ['draft', 'new', 'measure', 'measured', 'offer'], true)) {
            $pdo->prepare('UPDATE ' . self::t('orders') . " SET status = 'contract' WHERE id = ?")->execute([$order['id']]);
            \App\Orders::onStatus((int)$order['id'], (string)$order['status'], 'contract');
        } elseif ($type === 'contract' && !\App\Orders::isFrozen((int)$order['id'])) {
            \App\Orders::freeze((int)$order['id'], 'выдан договор');
        }
        http_response_code(201);
        return ['data' => ['id' => $id, 'number' => $number] + ($type === 'invoice' ? ['mode' => $mode, 'reused' => false] : [])];
    }

    /**
     * Выдать документ: номер и запись — под одним замком (два документа одновременно не получат один номер) и одной
     * операцией с фиксацией заказа: не удалось зафиксировать — документа тоже нет, повтор не создаст второй.
     */
    public static function store(Request $r, array $p): array
    {
        $pdo = Database::pdo();
        $lock = 'doc_seq_' . md5((string)$pdo->query('SELECT DATABASE()')->fetchColumn() . self::t('documents'));
        $get = $pdo->prepare('SELECT GET_LOCK(?, 8)');
        $get->execute([$lock]);
        if ((int)$get->fetchColumn() !== 1) throw new HttpException('Сейчас выдаётся другой документ. Повторите через несколько секунд.', 409);
        try {
            $pdo->beginTransaction();
            $out = self::issue($r, $p);
            $pdo->commit();
            return $out;
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        } finally {
            $pdo->prepare('SELECT RELEASE_LOCK(?)')->execute([$lock]);
        }
    }

    /** Сквозной номер документа вида за год: 1, 2, 3… */
    private static function nextNumber(string $type, string $year): string
    {
        $s = Database::pdo()->prepare('SELECT MAX(CAST(number AS UNSIGNED)) FROM ' . self::t('documents') . ' WHERE type = ? AND YEAR(doc_date) = ?');
        $s->execute([$type, $year]);
        return (string)((int)$s->fetchColumn() + 1);
    }

    /** Ссылка на документ для клиента: ключ создаётся один раз; sent — отметить «отправлен» и записать в историю. */
    public static function share(Request $r, array $p): array
    {
        $doc = self::show($r, $p)['data'];
        $token = $doc['share_token'] ?: bin2hex(random_bytes(16));
        $in = $r->json();
        Database::pdo()->prepare('UPDATE ' . self::t('documents') . ' SET share_token = ?' . (!empty($in['sent']) ? ', sent_at = NOW()' : '') . ' WHERE id = ?')->execute([$token, $doc['id']]);
        $label = (self::TYPES[$doc['type']] ?? 'Документ') . " № {$doc['number']}";
        if (!empty($in['sent'])) {
            \App\Audit::log('documents', (int)$doc['id'], 'send', "$label отправлен клиенту" . (!empty($in['via']) ? ' (' . $in['via'] . ')' : ''), null, (int)$doc['order_id']);
        }
        return ['token' => $token, 'label' => $label] + CrmController::sendInfo($doc['payload']['client'] ?? null);
    }

    /** Документ по ссылке клиента (без входа, только просмотр). */
    public static function publicDoc(Request $r, array $p): array
    {
        $s = Database::pdo()->prepare('SELECT id, type, number, doc_date, amount, title, payload FROM ' . self::t('documents') . ' WHERE share_token = ?');
        $s->execute([$p['token']]);
        $doc = $s->fetch() ?: throw new HttpException('Ссылка недействительна', 404);
        $doc['payload'] = json_decode($doc['payload'], true);
        // Клиенту — только то, что печатается в документе: без внутренних заметок, источника, второго телефона
        if (is_array($doc['payload']['client'] ?? null)) {
            $doc['payload']['client'] = array_intersect_key($doc['payload']['client'], array_flip(['name', 'type', 'bin_iin', 'contact_person', 'phone', 'email', 'address']));
        }
        $doc['public'] = true;
        return ['data' => $doc];
    }

    private static function lastContract(int $orderId): ?array
    {
        $s = Database::pdo()->prepare('SELECT number, doc_date FROM ' . self::t('documents') . " WHERE order_id = ? AND type = 'contract' ORDER BY id DESC LIMIT 1");
        $s->execute([$orderId]);
        return $s->fetch() ?: null;
    }

    /** Номер договора = префикс + номер заказа; повторная выдача — с суффиксом «/2», «/3»… */
    private static function uniqueNumber(string $type, string $base): string
    {
        $s = Database::pdo()->prepare('SELECT number FROM ' . self::t('documents') . ' WHERE type = ? AND (number = ? OR number LIKE ?)');
        $s->execute([$type, $base, "$base/%"]);
        $used = $s->fetchAll(\PDO::FETCH_COLUMN);
        if (!$used) return $base;
        for ($i = 2; ; $i++) {
            if (!in_array("$base/$i", $used, true)) return "$base/$i";
        }
    }
}
