<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Calc\Catalog;
use App\Calc\Engine;
use App\Database;
use App\HttpException;
use App\Request;

/** Расчёт конструкции и позиции (изделия) заказа. */
final class CalcController
{
    public static function catalog(): array
    {
        $cat = \App\Calc\Workload::catalog(static fn() => (new Catalog())->forClient());
        // Объекты: своя наценка (пусто — обычная) и скидка нового объекта — конструктор показывает их, когда сохраняет в объект
        $cat['settings']['obj_markup_pct'] = ObjectController::num('obj_markup_pct');
        $cat['settings']['obj_discount_pct'] = ObjectController::num('obj_discount_pct');
        return \App\Auth::hidePrices($cat);
    }

    /**
     * Объект: новое в заказе изделие без своей наценки считается по наценке объектов (настройка «Наценка для объектов»;
     * пусто — как обычно). Наценка записывается в конструкцию — пересчёты позиции (фиксация, цех, закупка) дают ту же цену.
     * Позиция, которая уже лежит в этом заказе ($old), остаётся по своей прежней наценке: пересохранение (переименовать,
     * поправить размер) не меняет молча её цену; наценку объектов ей ставят явно («Применить» в конструкторе).
     */
    private static function objectMarkup(array $construction, ?int $orderId, ?array $old = null): array
    {
        $own = $construction['markup_pct'] ?? null;
        if (!$orderId || ($own !== null && $own !== '')) return $construction;
        if ($old && (int)($old['order_id'] ?? 0) === $orderId) return $construction;
        $s = Database::pdo()->prepare('SELECT is_object FROM ' . Database::table('orders') . ' WHERE id = ?');
        $s->execute([$orderId]);
        $mk = ObjectController::num('obj_markup_pct');
        if ((int)$s->fetchColumn() === 1 && $mk !== null && $mk >= 0 && $mk <= 1000) $construction['markup_pct'] = $mk == floor($mk) ? (int)$mk : $mk;
        return $construction;
    }

    /** «Проверить систему»: всё ли настроено (профили, армирование и его жёсткость, штапики, уплотнители, ограничения, доборы, цены). */
    public static function systemCheck(Request $r, array $p): array
    {
        return ['data' => \App\Calc\SystemCheck::run((int)$p['id'])];
    }

    public static function calculate(Request $r): array
    {
        $engine=new Engine(new Catalog());
        $result=$engine->calculate($r->json());
        if (isset($result['engineering'])) $result['engineering']['options']=$engine->windOptions(\App\Auth::can('cost'));
        return \App\Auth::hideCost($result);
    }

    /** Saved order's production blank, read-only. Orders::result preserves frozen results. */
    public static function orderBlank(Request $r,array $p): array
    {
        if ((\App\Auth::user()['role']??'')==='dealer') throw new HttpException('Нет доступа',403);
        CrmController::head((int)$p['id']);
        $q=Database::pdo()->prepare('SELECT * FROM '.Database::table('calculations').' WHERE order_id=? ORDER BY position,id');
        $q->execute([(int)$p['id']]);$rows=$q->fetchAll();$catalog=new Catalog();$items=[];$errors=[];
        foreach($rows as $row){
            try{
                $res=\App\Orders::result($row,$catalog);
                if(empty($res['geometry']))throw new \RuntimeException('Нет геометрии');
                // Do not return cost, prices, or complete stored snapshot.
                $data=array_intersect_key($res,array_flip(['geometry','cuts','job_extra','description','warnings']));
                $data['totals']=['area_m2'=>$res['totals']['area_m2']??0];
                $data['system']=['name'=>$res['system']['name']??''];
                $strip = static function(array $value) use (&$strip): array {
                    foreach($value as $key=>$entry){
                        if(is_string($key)&&preg_match('/(?:^|_)(?:price|cost|costs|markup|margin|profit)(?:_|$)|^sale_factor$/i',$key)){unset($value[$key]);continue;}
                        if(is_array($entry))$value[$key]=$strip($entry);
                    }
                    return $value;
                };
                $data=$strip($data);
                $items[]=['id'=>(int)$row['id'],'position'=>$row['position'],'quantity'=>(int)$row['quantity'],'name'=>$row['name'],'result'=>$data];
            }catch(\Throwable $e){$errors[]=$row['name']?:'Изделие '.$row['id'];}
        }
        return \App\Auth::hideCost(['data'=>['items'=>$items,'errors'=>$errors]]);
    }

    public static function index(Request $r): array
    {
        $rows = Database::pdo()->query('SELECT id, order_id, name, client, quantity, total_cost, total_price, created_at, updated_at FROM '
            . Database::table('calculations') . ' WHERE order_id IS NULL ORDER BY updated_at DESC, id DESC LIMIT 200 OFFSET ' . max(0, (int)($r->query['offset'] ?? 0)))->fetchAll();
        return ['data' => array_map(\App\Auth::hideCost(...), $rows)];
    }

    /** Изделие чужого заказа (роль видит только свои) не открывается и не меняется; без заказа — общее. */
    private static function own(mixed $orderId): void
    {
        if ((int)$orderId) CrmController::head((int)$orderId);
    }

    public static function show(Request $r, array $p): array
    {
        $row = self::find((int)$p['id']);
        self::own($row['order_id']);
        $row['revision'] = self::revision($row);
        $row['construction'] = json_decode($row['construction'], true);
        $row['snapshot'] = null;
        $row['frozen'] = null; // зафиксированный расчёт большой — в конструктор не нужен
        $row = \App\Auth::hideCost($row);
        // Заказ под замком — конструктор только для просмотра
        $locked = $row['order_id'] ? \App\Orders::isLocked((int)$row['order_id']) : false;
        $row['order_locked'] = $locked;
        return ['data' => $row, 'order_locked' => $locked];
    }

    public static function store(Request $r): array
    {
        $in = $r->json();
        self::own($in['order_id'] ?? 0);
        $saved = self::saveItem($in);
        http_response_code(201);
        return ['data' => $saved];
    }

    public static function update(Request $r, array $p): array
    {
        $in = $r->json();
        self::own(self::find((int)$p['id'])['order_id']);
        self::own($in['order_id'] ?? 0);
        return ['data' => self::saveItem($in, (int)$p['id'])];
    }

    /**
     * Сохранить позицию (новую или $id) — общий путь «Сохранить» конструктора и раздела дилера (DealerController):
     * пересчёт на сервере, снимок, суммы, номер позиции в заказе, журнал заказа. created_by — кто сохранил (новая позиция).
     * $check(Catalog, результат) — дополнительная проверка расчёта до записи (дилер: снятое с продажи нельзя). → [id, order_id].
     */
    public static function saveItem(array $in, ?int $id = null, ?\Closure $check = null): array
    {
        $db = Database::pdo();
        $own = !$db->inTransaction();
        for ($try = 1; ; $try++) {
            if ($own) $db->beginTransaction();
            try {
                $saved = self::writeItem($in, $id, $check);
                if ($own) $db->commit();
                return $saved;
            } catch (\Throwable $e) {
                if ($own && $db->inTransaction()) $db->rollBack();
                // Два сотрудника сохранили изделия одновременно — база отменила одну запись целиком (1213): повторяем её
                if ($own && $try < 4 && $e instanceof \PDOException && (int)($e->errorInfo[1] ?? 0) === 1213) {
                    usleep(random_int(20, 80) * 1000 * $try);
                    continue;
                }
                throw $e;
            }
        }
    }

    /** Один формат версии для карточки сотрудника и дилера, до преобразования конструкции. */
    public static function revision(array $row): string
    {
        return hash('sha256', json_encode([(int)$row['id'], (int)$row['order_id'], $row['name'], $row['construction']], JSON_THROW_ON_ERROR));
    }

    private static function writeItem(array $in, ?int $id, ?\Closure $check): array
    {
        $old = $id ? self::find($id, true) : null;
        if ($old && isset($in['revision']) && $in['revision'] !== self::revision($old)) {
            throw new HttpException('Изделие изменено другим сотрудником. Сохраните свои правки отдельной копией или откройте актуальную версию.', 409, ['revision' => 'Позиция уже изменена']);
        }
        if ($old && $old['order_id']) \App\Orders::assertUnlocked((int)$old['order_id']); // откуда (куда — в payload)
        [$d, $result] = self::payload($in, $old, $check);
        if ($old) {
            // Перенос в другой заказ: место — в конце его списка (иначе два изделия «B/1» на одной отметке цеха),
            // спецификация прежнего заказа не переносится — зафиксируется по новому (afterSave)
            if ((int)$old['order_id'] !== (int)$d['order_id']) {
                $d['position'] = $d['order_id'] ? self::nextPosition((int)$d['order_id']) : (int)$old['position'];
                $d['frozen'] = $d['frozen_at'] = null;
            }
            $set = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($d)));
            Database::pdo()->prepare('UPDATE ' . Database::table('calculations') . " SET $set WHERE id = ?")->execute([...array_values($d), $id]);
            self::afterSave($id, $d, 'update', $old, $result);
            return ['id' => $id, 'order_id' => $d['order_id'], 'revision' => self::revision(self::find($id))];
        }
        if ($d['order_id']) $d['position'] = self::nextPosition((int)$d['order_id']);
        $d['created_by'] = \App\Auth::id();
        $cols = array_keys($d);
        Database::pdo()->prepare('INSERT INTO ' . Database::table('calculations') . ' (`' . implode('`,`', $cols) . '`) VALUES ('
            . implode(',', array_fill(0, count($cols), '?')) . ')')->execute(array_values($d));
        $newId = (int)Database::pdo()->lastInsertId();
        self::afterSave($newId, $d, 'create', null, $result);
        return ['id' => $newId, 'order_id' => $d['order_id'], 'revision' => self::revision(self::find($newId))];
    }

    /** Следующий номер позиции заказа — под замком строки заказа. */
    private static function nextPosition(int $orderId): int
    {
        $lock = Database::pdo()->prepare('SELECT id FROM ' . Database::table('orders') . ' WHERE id = ? FOR UPDATE');
        $lock->execute([$orderId]);
        if (!$lock->fetchColumn()) throw new HttpException('Заказ не найден', 404);
        $s = Database::pdo()->prepare('SELECT COALESCE(MAX(position), 0) + 1 FROM ' . Database::table('calculations') . ' WHERE order_id = ? FOR UPDATE');
        $s->execute([$orderId]);
        return (int)$s->fetchColumn();
    }

    /** Один и тот же JSON? MySQL отдаёт столбец JSON в своём виде (порядок ключей, пробелы) — сравниваем содержимое, а не текст. */
    private static function sameJson(mixed $a, mixed $b): bool
    {
        if ($a === $b) return true;
        if (!is_string($a) || !is_string($b)) return false;
        $x = json_decode($a, true);
        $y = json_decode($b, true);
        return is_array($x) && is_array($y) && $x == $y;
    }

    public static function destroy(Request $r, array $p): array
    {
        $id = (int)$p['id'];
        $gone = self::find($id);
        if ((\App\Auth::user()['role'] ?? '') !== 'dealer') self::own($gone['order_id']); // дилера проверил его раздел
        if ($gone['order_id']) \App\Orders::assertUnlocked((int)$gone['order_id']);
        Database::pdo()->prepare('DELETE FROM ' . Database::table('calculations') . ' WHERE id = ?')->execute([$id]);
        if ($gone['order_id']) \App\Audit::log('calculations', $id, 'delete', 'Удалена позиция «' . $gone['name'] . '»', null, (int)$gone['order_id']);
        return ['deleted' => $id];
    }

    /**
     * POST /orders/{id}/recalc — «Обновить» в конструкторе: все позиции заказа заново по текущим ценам и справочникам,
     * как «Сохранить» у каждой (с теми же наценками и названиями). Записываются и попадают в журнал заказа только позиции,
     * у которых что-то изменилось. Зафиксированный заказ (договор) не трогаем: цены клиента в нём не меняются.
     * → {items, changed: [{id, name, was, now}], errors: [{id, name, error}]}.
     */
    public static function recalcOrder(Request $r, array $p): array
    {
        $oid = (int)$p['id'];
        CrmController::head($oid);
        \App\Orders::assertUnlocked($oid);
        if (\App\Orders::isFrozen($oid)) {
            throw new HttpException('Спецификация заказа зафиксирована (договор) — цены позиций не пересчитываются. Состав и себестоимость для цеха — «Обновить по текущим справочникам» в заказе', 409);
        }
        $s = Database::pdo()->prepare('SELECT * FROM ' . Database::table('calculations') . ' WHERE order_id = ? ORDER BY position, id');
        $s->execute([$oid]);
        $changed = [];
        $errors = [];
        $rows = $s->fetchAll();
        $tune=$r->query['door67']??null;
        if ($tune!==null) {
            $q=Database::pdo()->prepare("SELECT object_address FROM ".Database::table('orders')." WHERE id=? AND status='draft'");
            $q->execute([$oid]);
            if (!in_array($tune,['apply','reset'],true) || (\App\Auth::user()['role']??'')!=='admin' ||
                $q->fetchColumn()!=='№67 · AL HAUSE · RasKon 21.12 · RAL 7024') throw new HttpException('Только для черновика сверки №67',403);
        }
        foreach ($rows as $old) {
            $con = json_decode((string)$old['construction'], true);
            if (!is_array($con)) continue;
            if ($tune!==null) {
                if (!preg_match('/^№(67|169) · AL HAUSE · /u',$old['name'],$m)) continue;
                if ($tune==='apply') $con['extras']['raskonDoor']=(int)$m[1];
                else unset($con['extras']['raskonDoor']);
            }
            try {
                [$d] = self::payload(['name' => $old['name'], 'client' => $old['client'], 'construction' => $con, 'order_id' => $oid], $old);
            } catch (\Throwable $e) {
                $errors[] = ['id' => (int)$old['id'], 'name' => $old['name'], 'error' => $e->getMessage()];
                continue;
            }
            if (abs((float)$d['total_price'] - (float)$old['total_price']) < 0.005 && abs((float)$d['total_cost'] - (float)$old['total_cost']) < 0.005
                && self::sameJson($d['snapshot'], $old['snapshot']) && ($tune===null || self::sameJson($d['construction'], $old['construction']))) continue;
            $set = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($d)));
            $q = Database::pdo()->prepare('UPDATE ' . Database::table('calculations') .
                " SET $set WHERE id = ? AND order_id = ? AND BINARY name = BINARY ? AND BINARY construction = BINARY ?");
            $q->execute([...array_values($d), (int)$old['id'], $oid, $old['name'], $old['construction']]);
            if (!$q->rowCount()) {
                $errors[] = ['id' => (int)$old['id'], 'name' => $old['name'], 'error' => 'Позиция уже изменена. Обновите заказ.'];
                continue;
            }
            self::afterSave((int)$old['id'], $d, 'update', $old);
            $changed[] = ['id' => (int)$old['id'], 'name' => $old['name'], 'was' => (float)$old['total_price'], 'now' => (float)$d['total_price']];
        }
        return ['data' => ['items' => count($rows), 'changed' => $changed, 'errors' => $errors]];
    }

    /** Копия позиции (в тот же заказ). */
    public static function duplicate(Request $r, array $p): array
    {
        $row = self::find((int)$p['id']);
        self::own($row['order_id']);
        if ($row['order_id']) \App\Orders::assertUnlocked((int)$row['order_id']);
        unset($row['id'], $row['created_at'], $row['updated_at']);
        $row['name'] .= ' (копия)';
        if ($row['order_id']) {
            $s = Database::pdo()->prepare('SELECT COALESCE(MAX(position), 0) + 1 FROM ' . Database::table('calculations') . ' WHERE order_id = ?');
            $s->execute([$row['order_id']]);
            $row['position'] = (int)$s->fetchColumn();
        }
        $cols = array_keys($row);
        Database::pdo()->prepare('INSERT INTO ' . Database::table('calculations') . ' (`' . implode('`,`', $cols) . '`) VALUES ('
            . implode(',', array_fill(0, count($cols), '?')) . ')')->execute(array_values($row));
        return ['data' => ['id' => (int)Database::pdo()->lastInsertId()]];
    }

    /** Поля позиции для базы и полный результат расчёта (он же — фиксация в зафиксированном заказе). → [поля, результат]. */
    private static function payload(array $in, ?array $old = null, ?\Closure $check = null): array
    {
        $name = trim((string)($in['name'] ?? ''));
        if ($name === '' || mb_strlen($name) > 160) {
            throw new HttpException('Ошибка валидации', 422, ['name' => 'Укажите название позиции (до 160 символов)']);
        }
        $construction = $in['construction'] ?? null;
        if (!is_array($construction)) {
            throw new HttpException('Нет данных конструкции', 422);
        }
        // Наценки (общая и по разделам): пусто — по настройкам, иначе число 0…1000 %
        foreach (['markup_pct', 'markup_glass_pct', 'markup_assembly_pct', 'markup_install_pct'] as $k) {
            $v = $construction[$k] ?? null;
            if ($v !== null && $v !== '' && (!is_numeric($v) || (float)$v < 0 || (float)$v > 1000)) {
                throw new HttpException('Наценка от 0 до 1000 %', 422, [$k => 'Наценка от 0 до 1000 %']);
            }
        }
        $orderId = array_key_exists('order_id', $in) ? ((int)$in['order_id'] ?: null) : ($old['order_id'] ?? null);
        if ($orderId) {
            $s = Database::pdo()->prepare('SELECT id FROM ' . Database::table('orders') . ' WHERE id = ?');
            $s->execute([$orderId]);
            $s->fetchColumn() ?: throw new HttpException('Заказ не найден', 422);
            \App\Orders::assertUnlocked((int)$orderId); // в заказ под замком — нельзя
        }
        // Черновик дилера (ещё не отправлен) меняет только сам дилер: правку завода отправка всё равно перепишет
        foreach (array_unique(array_filter([(int)$orderId, (int)($old['order_id'] ?? 0)])) as $oid) {
            try {
                $s = Database::pdo()->prepare('SELECT dealer_id FROM ' . Database::table('orders') . ' WHERE id = ? AND dealer_id IS NOT NULL AND sent_at IS NULL');
                $s->execute([$oid]);
                $did = $s->fetchColumn();
            } catch (\PDOException) {
                $did = false; // дилеров ещё нет в базе (миграция 086 не прошла)
            }
            if ($did !== false && (int)(\App\Auth::dealer()['id'] ?? 0) !== (int)$did) {
                throw new HttpException('Это черновик дилера — он ещё не отправлен заводу. Изделия в нём меняет сам дилер', 409);
            }
        }
        $construction = self::objectMarkup($construction, $orderId ? (int)$orderId : null, $old);
        // Пересчитываем на сервере — в базу попадают только корректные конструкции.
        $catalog = new Catalog();
        $result = (new Engine($catalog))->calculate($construction);
        if ($check) $check($catalog, $result);
        $snapshot = array_intersect_key($result, array_flip(['geometry', 'totals', 'description', 'system', 'warnings']));
        return [[
            'order_id' => $orderId,
            'name' => $name,
            'client' => trim((string)($in['client'] ?? '')) ?: null,
            'quantity' => $result['totals']['quantity'],
            'construction' => json_encode($construction, JSON_UNESCAPED_UNICODE),
            'snapshot' => json_encode($snapshot, JSON_UNESCAPED_UNICODE),
            'total_cost' => $result['totals']['cost_total'],
            'total_price' => $result['totals']['price_total'],
        ], $result];
    }

    /** После сохранения позиции: журнал заказа; в зафиксированном заказе — зафиксировать позицию заново (тем же расчётом, без второго). */
    private static function afterSave(int $id, array $d, string $action, ?array $old = null, ?array $result = null): void
    {
        $oid = $d['order_id'] ? (int)$d['order_id'] : null;
        if (!$oid) return;
        $price = number_format((float)$d['total_price'], 0, ',', ' ');
        $was = $old ? ' (было ' . number_format((float)$old['total_price'], 0, ',', ' ') . ')' : '';
        \App\Audit::log('calculations', $id, $action, ($action === 'create' ? 'Добавлена позиция «' : 'Изменена позиция «') . $d['name'] . "» — $price$was", null, $oid);
        if (\App\Orders::isFrozen($oid)) \App\Orders::freezeItem($id, null, $result);
    }

    private static function find(int $id, bool $lock = false): array
    {
        $stmt = Database::pdo()->prepare('SELECT * FROM ' . Database::table('calculations') . ' WHERE id = ?' . ($lock ? ' FOR UPDATE' : ''));
        $stmt->execute([$id]);
        return $stmt->fetch() ?: throw new HttpException('Позиция не найдена', 404);
    }
}
