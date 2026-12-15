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
 * Замок (ставит пользователь): состав, цены и спецификация не меняются, пока замок не снят;
 * фиксация, её снятие и пересчёт спецификации под замком не выполняются.
 */
final class Orders
{
    /** Статусы, с которых заказ зафиксирован. */
    public const FROZEN_FROM = ['contract', 'prepaid', 'production', 'ready', 'installing', 'done'];
    /** Статусы до договора: оплата переводит их в «Предоплата получена». */
    private const BEFORE_PAY = ['draft', 'new', 'measure', 'measured', 'offer', 'contract'];
    /** Отказ: заказ под замком. */
    public const LOCKED_MSG = 'Заказ закрыт замком — снимите замок, чтобы изменить';

    private static function t(string $n): string
    {
        return Database::table($n);
    }

    // ---------- Замок ----------

    /** Заказ закрыт замком. */
    public static function isLocked(int $orderId): bool
    {
        if ($orderId <= 0) return false;
        $q = Database::pdo()->prepare('SELECT locked_at FROM ' . self::t('orders') . ' WHERE id = ?');
        $q->execute([$orderId]);
        return (bool)$q->fetchColumn();
    }

    /** Под замком — отказ 423. */
    public static function assertUnlocked(int $orderId): void
    {
        if (self::isLocked($orderId)) throw new HttpException(self::LOCKED_MSG, 423);
    }

    /** Закрыть замком: зафиксировать спецификацию, налог — в заказ, кто и когда закрыл. Уже закрыт — ничего. */
    public static function lock(int $orderId): void
    {
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $q = $pdo->prepare('SELECT frozen_at, locked_at, tax_pct FROM ' . self::t('orders') . ' WHERE id = ? FOR UPDATE');
            $q->execute([$orderId]);
            $o = $q->fetch() ?: throw new HttpException('Заказ не найден', 404);
            if ($o['locked_at']) { $pdo->commit(); return; }
            // Спецификация — на момент замка (до отметки замка: под замком фиксация не выполняется)
            if (!$o['frozen_at']) self::freeze($orderId, 'замок');
            else {
                $ids = $pdo->prepare('SELECT id FROM ' . self::t('calculations') . ' WHERE order_id = ? AND frozen IS NULL');
                $ids->execute([$orderId]);
                $catalog = null;
                foreach ($ids->fetchAll(\PDO::FETCH_COLUMN) as $id) self::freezeItem((int)$id, $catalog ??= new Catalog());
            }
            // Налог по умолчанию может измениться — в заказ записываем текущий
            if ($o['tax_pct'] === null) {
                $tax = round((float)(\App\Controllers\CrmController::setting('tax_pct') ?? 0), 2);
                $pdo->prepare('UPDATE ' . self::t('orders') . ' SET tax_pct = ? WHERE id = ? AND tax_pct IS NULL')->execute([$tax, $orderId]);
            }
            $by = mb_substr((string)(Auth::user()['name'] ?? ''), 0, 120) ?: null;
            $pdo->prepare('UPDATE ' . self::t('orders') . ' SET locked_at = NOW(), locked_by = ? WHERE id = ?')->execute([$by, $orderId]);
            Audit::log('orders', $orderId, 'lock', 'Заказ закрыт замком: состав, цены и спецификация не меняются', null, $orderId);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    /** Снять замок. До договора спецификация снова считается по текущим справочникам (как при смене статуса). */
    public static function unlock(int $orderId): void
    {
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $q = $pdo->prepare('SELECT status, frozen_at, locked_at FROM ' . self::t('orders') . ' WHERE id = ? FOR UPDATE');
            $q->execute([$orderId]);
            $o = $q->fetch() ?: throw new HttpException('Заказ не найден', 404);
            if (!$o['locked_at']) { $pdo->commit(); return; }
            $pdo->prepare('UPDATE ' . self::t('orders') . ' SET locked_at = NULL, locked_by = NULL WHERE id = ?')->execute([$orderId]);
            Audit::log('orders', $orderId, 'unlock', 'Замок снят: заказ снова можно менять', null, $orderId);
            if ($o['frozen_at'] && !in_array($o['status'], self::FROZEN_FROM, true)) self::unfreeze($orderId);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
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

    /** Зафиксировать расчёт одной позиции. $result — уже посчитанный по её конструкции (при сохранении) — не считать второй раз. */
    public static function freezeItem(int $calcId, ?Catalog $catalog = null, ?array $result = null): void
    {
        if ($result === null) {
            $q = Database::pdo()->prepare('SELECT construction FROM ' . self::t('calculations') . ' WHERE id = ?');
            $q->execute([$calcId]);
            $c = $q->fetchColumn();
            if ($c === false) return;
            $result = (new Engine($catalog ?? new Catalog()))->calculate(json_decode((string)$c, true));
        }
        Database::pdo()->prepare('UPDATE ' . self::t('calculations') . ' SET frozen = ?, frozen_at = NOW() WHERE id = ?')
            ->execute([json_encode($result, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION), $calcId]);
    }

    /** Зафиксировать весь заказ (все позиции). Под замком — ничего. */
    public static function freeze(int $orderId, string $why = 'договор'): void
    {
        if (self::isLocked($orderId)) return;
        $catalog = new Catalog();
        $ids = Database::pdo()->prepare('SELECT id FROM ' . self::t('calculations') . ' WHERE order_id = ?');
        $ids->execute([$orderId]);
        foreach ($ids->fetchAll(\PDO::FETCH_COLUMN) as $id) self::freezeItem((int)$id, $catalog);
        Database::pdo()->prepare('UPDATE ' . self::t('orders') . ' SET frozen_at = NOW() WHERE id = ?')->execute([$orderId]);
        Audit::log('orders', $orderId, 'freeze', "Спецификация зафиксирована ($why): цех, раскрой и закупка — по ней", null, $orderId);
    }

    /**
     * Зафиксировать заказ при открытии (он уже в работе, а фиксации нет). Сначала заказ «занимается» одной командой
     * (frozen_at, только если фиксации и замка нет): два одновременных открытия — фиксирует одно, в журнале одна запись.
     * Ошибка расчёта — всё откатывается, как было. → зафиксировал ли этот запрос.
     */
    public static function freezeOnce(int $orderId, string $why): bool
    {
        $pdo = Database::pdo();
        $own = !$pdo->inTransaction();
        if ($own) $pdo->beginTransaction();
        try {
            $q = $pdo->prepare('UPDATE ' . self::t('orders') . ' SET frozen_at = NOW() WHERE id = ? AND frozen_at IS NULL AND locked_at IS NULL');
            $q->execute([$orderId]);
            $won = $q->rowCount() === 1;
            if ($won) self::freeze($orderId, $why);
            if ($own) $pdo->commit();
            return $won;
        } catch (\Throwable $e) {
            if ($own && $pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    /** Снять фиксацию. Под замком — ничего. */
    public static function unfreeze(int $orderId): void
    {
        if (self::isLocked($orderId)) return;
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
        // Под замком статус меняется, а фиксация — нет
        if (self::isLocked($orderId)) return;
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

    /** Пересчитать зафиксированную спецификацию по текущим справочникам (цены позиций не меняются). → сводка. Под замком — отказ. */
    public static function refresh(int $orderId): array
    {
        self::assertUnlocked($orderId);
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
