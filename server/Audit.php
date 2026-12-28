<?php
declare(strict_types=1);

namespace App;

/** Журнал изменений: кто, когда, что; отмена правки справочника. */
final class Audit
{
    /** Поля — по-русски (для журнала). */
    public const FIELDS = ['price' => 'цена','name' => 'наименование','sku' => 'артикул','unit' => 'ед.','lam_price' => 'ламинация ₸/м','price_per_m' => 'цена плёнки','lam_pct' => 'надбавка плёнки','mass' => 'в массе','mass_pct' => 'доплата за массу','active' => 'вкл','conn_kind' => 'вид','addon_size' => 'добавка к габариту','role' => 'роль','value' => 'значение','qty' => 'кол-во','screws' => 'саморезы','screw_id' => 'саморез','locks' => 'цапфы','grp' => 'группа','slot' => 'узел','dims' => 'размеры','whip_len' => 'хлыст','waste_pct' => 'отход','supplier_id' => 'поставщик','system_id' => 'система','price_m2' => 'цена м²','thickness' => 'толщина','formula' => 'формула','fit_ok' => 'подтверждение металла','fit_profiles' => 'профили','is_default' => 'по умолчанию','sort' => 'порядок','note' => 'примечание','code' => 'код','hex' => 'цвет','category' => 'категория','pack_qty' => 'упаковка','article_id' => 'товар','w_from' => 'шир. от','w_to' => 'шир. до','h_from' => 'выс. от','h_to' => 'выс. до','place' => 'где ставится','per' => 'считать','currency' => 'валюта','brand' => 'бренд','kind' => 'вид','status' => 'статус','discount_pct' => 'скидка',
        'spacer_w' => 'ширина рамки', 'spacer_kind' => 'вид рамки', 'spacer_butyl' => 'с бутилом', 'spacer_build' => 'сборка рамки', 'igu_own' => 'своя сборка',
        'dealer_sale' => 'продаётся дилерам', 'dealer_price' => 'цена дилеру', 'ready_estimate' => 'готовность (ориентир)', 'glaze_sash' => 'растахозить',
        'glaze_fixed' => 'запакетить', 'picked' => 'собрано на складе', 'change_req' => 'просьба дилера', 'change_state' => 'изменение заказа',
        'change_fee' => 'доплата за изменение', 'change_note' => 'ответ дилеру'];

    public static function fieldNames(array $keys): string
    {
        return implode(', ', array_map(fn($k) => self::FIELDS[$k] ?? $k, $keys));
    }
    /** Записать событие. changes — {поле: [было, стало]} или удалённая строка. → id записи. */
    public static function log(string $entity, ?int $id, string $action, string $summary = '', ?array $changes = null, ?int $orderId = null): int
    {
        try {
            $u = Auth::user();
            Database::pdo()->prepare('INSERT INTO ' . Database::table('audit') . ' (user_id, user_name, entity, entity_id, order_id, action, summary, changes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
                ->execute([$u['id'] ?? null, $u['name'] ?? null, $entity, $id, $orderId, $action, mb_substr($summary, 0, 255),
                    $changes === null ? null : json_encode($changes, JSON_UNESCAPED_UNICODE | JSON_PARTIAL_OUTPUT_ON_ERROR)]);
            return (int)Database::pdo()->lastInsertId();
        } catch (\Throwable $e) {
            error_log('Audit::log: ' . $e->getMessage()); // журнал не должен ломать работу
            return 0;
        }
    }

    /** Разница двух строк по полям (только изменённые). */
    public static function diff(array $before, array $after): array
    {
        $out = [];
        foreach ($after as $k => $v) {
            if (!array_key_exists($k, $before)) continue;
            $a = $before[$k];
            if ((string)$a === (string)$v || (is_numeric($a) && is_numeric($v) && (float)$a === (float)$v)) continue;
            $out[$k] = [$a, $v];
        }
        return $out;
    }

    /** Список событий: по сущности или по заказу. */
    public static function list(array $f): array
    {
        $where = [];
        $args = [];
        if (!empty($f['entity'])) { $where[] = 'entity = ?'; $args[] = (string)$f['entity']; }
        if (!empty($f['entity_id'])) { $where[] = 'entity_id = ?'; $args[] = (int)$f['entity_id']; }
        if (!empty($f['order_id'])) { $where[] = 'order_id = ?'; $args[] = (int)$f['order_id']; }
        if (!empty($f['catalog'])) $where[] = "entity NOT IN ('orders','payments','documents','calculations','jobs','users','clients','order_costs')";
        $lim = max(1, min(500, (int)($f['limit'] ?? 100)));
        $q = Database::pdo()->prepare('SELECT * FROM ' . Database::table('audit') . ($where ? ' WHERE ' . implode(' AND ', $where) : '') . " ORDER BY id DESC LIMIT $lim");
        $q->execute($args);
        return array_map(function ($r) {
            $r['changes'] = $r['changes'] ? json_decode($r['changes'], true) : null;
            return $r;
        }, $q->fetchAll());
    }

    /** Отменить правку справочника (update — вернуть прежние значения; delete — вернуть строку; create — удалить). */
    public static function undo(int $id): array
    {
        $pdo = Database::pdo();
        $q = $pdo->prepare('SELECT * FROM ' . Database::table('audit') . ' WHERE id = ?');
        $q->execute([$id]);
        $e = $q->fetch();
        if (!$e) throw new HttpException('Запись журнала не найдена', 404);
        if ((int)$e['undone']) throw new HttpException('Эта правка уже отменена', 409);
        $ch = $e['changes'] ? json_decode($e['changes'], true) : null;
        $t = Database::table($e['entity']);
        $eid = (int)$e['entity_id'];
        // Заказ под замком: его правки не отменяются; создание заказа отменой не удаляется (останутся изделия без заказа)
        Orders::assertUnlocked((int)($e['order_id'] ?: ($e['entity'] === 'orders' ? $eid : 0)));
        // Позиция могла переехать в другой заказ — проверяем и тот, где она сейчас
        if ($e['entity'] === 'calculations' && $eid) {
            $s = $pdo->prepare("SELECT order_id FROM $t WHERE id = ?");
            $s->execute([$eid]);
            Orders::assertUnlocked((int)$s->fetchColumn());
        }
        if ($e['entity'] === 'orders' && $e['action'] === 'create') throw new HttpException('Создание заказа не отменяется — удалите заказ', 422);
        // Дилер: у него входы и заказы — не удаляется отменой, только выключается
        if ($e['entity'] === 'dealers' && $e['action'] === 'create') throw new HttpException('Создание дилера не отменяется — выключите дилера в его карточке', 422);
        switch ($e['action']) {
            case 'update':
                if (!$ch) throw new HttpException('Нечего отменять', 422);
                $set = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($ch)));
                $args = [...array_map(fn($v) => $v[0], array_values($ch)), $eid];
                $guard = '';
                if ($e['entity'] === 'systems') {
                    foreach ($ch as $field => $change) {
                        $guard .= " AND `$field` <=> ?";
                        $args[] = $change[1];
                    }
                }
                $q = $pdo->prepare("UPDATE $t SET $set WHERE id = ?$guard");
                $q->execute($args);
                if ($guard && !$q->rowCount()) throw new HttpException('После этой правки параметр менялся. Откройте историю системы.', 409);
                break;
            case 'delete':
                if (!$ch) throw new HttpException('Нечего вернуть', 422);
                $cols = array_keys($ch);
                $pdo->prepare("INSERT INTO $t (`" . implode('`,`', $cols) . '`) VALUES (' . implode(',', array_fill(0, count($cols), '?')) . ')')->execute(array_values($ch));
                break;
            case 'create':
                // Те же проверки, что при обычном удалении: то, что уже стоит в расчётах и наборах, отмена не удаляет
                \App\Controllers\AdminController::assertUnused((string)$e['entity'], (int)$eid);
                $pdo->prepare("DELETE FROM $t WHERE id = ?")->execute([$eid]);
                break;
            case 'import':
                // Загрузка прайса: {таблица: {id: {поле: [было, стало]}}} — вернуть «было»
                if (!$ch) throw new HttpException('Нечего отменять', 422);
                foreach ($ch as $table => $rows) {
                    if (!in_array($table, ['articles', 'hw_articles'], true)) continue;
                    $tt = Database::table($table);
                    foreach ($rows as $rid => $fields) {
                        $fields = array_intersect_key($fields, ['price' => 1, 'currency' => 1]);
                        if (!$fields) continue;
                        $set = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($fields)));
                        $pdo->prepare("UPDATE $tt SET $set WHERE id = ?")->execute([...array_map(fn($v) => $v[0], array_values($fields)), (int)$rid]);
                    }
                }
                break;
            default:
                throw new HttpException('Такую запись отменить нельзя', 422);
        }
        $pdo->prepare('UPDATE ' . Database::table('audit') . ' SET undone = 1 WHERE id = ?')->execute([$id]);
        self::log($e['entity'], $eid, 'undo', 'Отменена правка: ' . ($e['summary'] ?: $e['action']), $ch);
        return ['undone' => $id, 'entity' => $e['entity'], 'entity_id' => $eid];
    }
}
