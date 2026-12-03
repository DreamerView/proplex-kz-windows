<?php
declare(strict_types=1);

namespace App;

use App\Calc\Catalog;
use App\Calc\Engine;

/**
 * Фиксация заказа и автоматические статусы.
 * С договора (статус «Договор подписан» и дальше) расчёт каждой позиции сохраняется целиком (frozen):
 * цех, раскрой и закупка берут его, а не пересчитывают по изменившимся ценам, правилам и составу фурнитуры.
 * Правка позиции в зафиксированном заказе — фиксируется заново (это осознанное изменение).
 * «Обновить спецификацию» в заказе — пересчитать по текущим справочникам вручную.
 */
final class Orders
{
    /** Статусы, с которых заказ зафиксирован. */
    public const FROZEN_FROM = ['contract', 'prepaid', 'production', 'ready', 'installing', 'done'];
    /** Статусы до договора: оплата переводит их в «Предоплата получена». */
    private const BEFORE_PAY = ['draft', 'new', 'measure', 'measured', 'offer', 'contract'];

    private static function t(string $n): string
    {
        return Database::table($n);
    }

    /** Результат расчёта позиции: зафиксированный или свежий. */
    public static function result(array $calcRow, ?Catalog $catalog = null): array
    {
        if (!empty($calcRow['frozen'])) {
            $r = json_decode((string)$calcRow['frozen'], true);
            if (is_array($r)) return $r;
        }
        $construction = is_array($calcRow['construction']) ? $calcRow['construction'] : json_decode((string)$calcRow['construction'], true);
        return (new Engine($catalog ?? new Catalog()))->calculate($construction);
    }

    /** Зафиксировать расчёт одной позиции. */
    public static function freezeItem(int $calcId, ?Catalog $catalog = null): void
    {
        $q = Database::pdo()->prepare('SELECT construction FROM ' . self::t('calculations') . ' WHERE id = ?');
        $q->execute([$calcId]);
        $c = $q->fetchColumn();
        if ($c === false) return;
        $res = (new Engine($catalog ?? new Catalog()))->calculate(json_decode((string)$c, true));
        Database::pdo()->prepare('UPDATE ' . self::t('calculations') . ' SET frozen = ?, frozen_at = NOW() WHERE id = ?')
            ->execute([json_encode($res, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION), $calcId]);
    }

    /** Зафиксировать весь заказ (все позиции). */
    public static function freeze(int $orderId, string $why = 'договор'): void
    {
        $catalog = new Catalog();
        $ids = Database::pdo()->prepare('SELECT id FROM ' . self::t('calculations') . ' WHERE order_id = ?');
        $ids->execute([$orderId]);
        foreach ($ids->fetchAll(\PDO::FETCH_COLUMN) as $id) self::freezeItem((int)$id, $catalog);
        Database::pdo()->prepare('UPDATE ' . self::t('orders') . ' SET frozen_at = NOW() WHERE id = ?')->execute([$orderId]);
        Audit::log('orders', $orderId, 'freeze', "Спецификация зафиксирована ($why): цех, раскрой и закупка — по ней", null, $orderId);
    }

    public static function unfreeze(int $orderId): void
    {
        Database::pdo()->prepare('UPDATE ' . self::t('calculations') . ' SET frozen = NULL, frozen_at = NULL WHERE order_id = ?')->execute([$orderId]);
        Database::pdo()->prepare('UPDATE ' . self::t('orders') . ' SET frozen_at = NULL WHERE id = ?')->execute([$orderId]);
        Audit::log('orders', $orderId, 'unfreeze', 'Фиксация снята: заказ снова считается по текущим справочникам', null, $orderId);
    }

    public static function isFrozen(int $orderId): bool
    {
        $q = Database::pdo()->prepare('SELECT frozen_at FROM ' . self::t('orders') . ' WHERE id = ?');
        $q->execute([$orderId]);
        return (bool)$q->fetchColumn();
    }

    /** Статус заказа изменился → зафиксировать / снять фиксацию. */
    public static function onStatus(int $orderId, string $from, string $to): void
    {
        if ($from === $to) return;
        $names = \App\Controllers\CrmController::STATUSES;
        Audit::log('orders', $orderId, 'status', 'Статус: ' . ($names[$from] ?? $from) . ' → ' . ($names[$to] ?? $to), ['status' => [$from, $to]], $orderId);
        $frozen = self::isFrozen($orderId);
        if (in_array($to, self::FROZEN_FROM, true) && !$frozen) self::freeze($orderId, 'статус «' . ($names[$to] ?? $to) . '»');
        elseif (!in_array($to, self::FROZEN_FROM, true) && $to !== 'lost' && $frozen) self::unfreeze($orderId);
    }

    /** Сменить статус (автоматически) — с журналом и фиксацией. */
    public static function setStatus(int $orderId, string $to, string $why): void
    {
        $q = Database::pdo()->prepare('SELECT status FROM ' . self::t('orders') . ' WHERE id = ?');
        $q->execute([$orderId]);
        $from = (string)$q->fetchColumn();
        if ($from === '' || $from === $to) return;
        Database::pdo()->prepare('UPDATE ' . self::t('orders') . ' SET status = ? WHERE id = ?')->execute([$to, $orderId]);
        self::onStatus($orderId, $from, $to);
        Audit::log('orders', $orderId, 'auto', 'Автоматически: ' . $why, null, $orderId);
    }

    /** Оплата внесена: заказ до договора / с договором → «Предоплата получена». Оплат не осталось — обратно к «Договор подписан». */
    public static function onPayment(int $orderId): void
    {
        $q = Database::pdo()->prepare('SELECT o.status, COALESCE((SELECT SUM(amount) FROM ' . self::t('payments') . ' WHERE order_id = o.id), 0) paid FROM ' . self::t('orders') . ' o WHERE o.id = ?');
        $q->execute([$orderId]);
        $o = $q->fetch();
        if (!$o) return;
        if ((float)$o['paid'] > 0 && in_array($o['status'], self::BEFORE_PAY, true)) self::setStatus($orderId, 'prepaid', 'получена оплата');
        elseif ((float)$o['paid'] <= 0 && $o['status'] === 'prepaid') self::setStatus($orderId, 'contract', 'оплат не осталось');
    }

    /** Цех отметил этапы: все изделия заказа прошли все этапы → «Готов к монтажу». */
    public static function onProduction(array $orderIds, bool $allDone): void
    {
        if (!$allDone) return;
        foreach ($orderIds as $oid) {
            $q = Database::pdo()->prepare('SELECT status FROM ' . self::t('orders') . ' WHERE id = ?');
            $q->execute([(int)$oid]);
            if ($q->fetchColumn() === 'production') self::setStatus((int)$oid, 'ready', 'цех выполнил все этапы');
        }
    }

    /** Пересчитать зафиксированную спецификацию по текущим справочникам (цены позиций не меняются). → сводка. */
    public static function refresh(int $orderId): array
    {
        $catalog = new Catalog();
        $q = Database::pdo()->prepare('SELECT id, name, construction, frozen FROM ' . self::t('calculations') . ' WHERE order_id = ?');
        $q->execute([$orderId]);
        $changed = [];
        foreach ($q->fetchAll() as $row) {
            $old = $row['frozen'] ? json_decode((string)$row['frozen'], true) : null;
            self::freezeItem((int)$row['id'], $catalog);
            $q2 = Database::pdo()->prepare('SELECT frozen FROM ' . self::t('calculations') . ' WHERE id = ?');
            $q2->execute([$row['id']]);
            $new = json_decode((string)$q2->fetchColumn(), true);
            $was = round((float)($old['totals']['cost'] ?? 0), 2);
            $now = round((float)($new['totals']['cost'] ?? 0), 2);
            if (!$old || $was !== $now || count($old['bom'] ?? []) !== count($new['bom'] ?? [])) {
                $changed[] = ['name' => $row['name'], 'cost_was' => $was, 'cost_now' => $now];
            }
        }
        Database::pdo()->prepare('UPDATE ' . self::t('orders') . ' SET frozen_at = NOW() WHERE id = ?')->execute([$orderId]);
        Audit::log('orders', $orderId, 'refreeze', 'Спецификация обновлена по текущим справочникам: изменилось позиций — ' . count($changed), ['changed' => $changed], $orderId);
        return ['changed' => $changed];
    }
}
