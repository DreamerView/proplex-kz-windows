<?php
declare(strict_types=1);

namespace App\Calc;

/**
 * Подбор деталей фурнитуры для одной створки по составу (pw_hw_items) — общий для расчёта и «примерки» в справочнике.
 *
 * Деталь входит в комплект, если подходит по типу открывания, размеру створки по фальцу (ширина/высота от–до),
 * массе створки (кг от–до) и условию опции: opt = «code» — только когда опция выбрана на створке,
 * «!code» — только когда НЕ выбрана (например, обычные петли уходят, когда выбраны усиленные).
 * Правка конкретной створки (node.hw_edit): remove — убрать детали, swap — заменить деталь другой из состава,
 * add — добавить детали (id, qty).
 */
final class HwKit
{
    /** Узлы фурнитуры — по ним группируется состав и подбирается замена в створке. */
    public const SLOTS = [
        'drive' => 'Привод (запор с ручкой)', 'corner' => 'Угловой переключатель', 'scissors' => 'Ножницы', 'mid_lock' => 'Промежуточное запирание',
        'v_lock' => 'Вертикальный замок', 'microlift' => 'Микролифт', 'hinge_top' => 'Верхние петли', 'hinge_bottom' => 'Нижние петли',
        'hinge_mid' => 'Средняя петля', 'cover' => 'Декоры петель', 'striker' => 'Ответные планки', 'handle' => 'Ручка', 'extra' => 'Дополнительно',
    ];

    /**
     * → ['items' => [[item, qty, edited], …], 'cams' => всего цапф, 'camsStrike' => цапф под ответные планки «на цапфу"]
     * $edit: ['remove' => [id…], 'swap' => [fromId => toId], 'add' => [['id' => , 'qty' => ], …]]
     */
    public static function match(array $items, string $kind, float $w, float $h, float $kg, array $codes, array $edit = []): array
    {
        $in = fn($v, $a, $b) => ($a === null || $a === '' || $v >= (float)$a) && ($b === null || $b === '' || (float)$b == 0 || $v <= (float)$b);
        $byId = [];
        foreach ($items as $it) $byId[(int)$it['id']] = $it;
        $optOk = function (array $it) use ($codes): bool {
            $o = trim((string)($it['opt'] ?? ''));
            if ($o === '') return true;
            return str_starts_with($o, '!') ? !in_array(substr($o, 1), $codes, true) : in_array($o, $codes, true);
        };
        $remove = array_map('intval', (array)($edit['remove'] ?? []));
        $swap = [];
        foreach ((array)($edit['swap'] ?? []) as $from => $to) $swap[(int)$from] = (int)$to;

        $chosen = [];
        foreach ($items as $it) {
            if (empty($it['active'])) continue;
            if ($it['opening'] !== 'any' && $it['opening'] !== $kind) continue;
            if (!$in($w, $it['w_from'], $it['w_to']) || !$in($h, $it['h_from'], $it['h_to'])) continue;
            if (!$in($kg, $it['kg_from'] ?? null, $it['kg_to'] ?? null)) continue;
            if (!$optOk($it)) continue;
            $id = (int)$it['id'];
            if (in_array($id, $remove, true)) continue;
            if (isset($swap[$id]) && isset($byId[$swap[$id]])) {
                $chosen[] = [$byId[$swap[$id]], (float)$byId[$swap[$id]]['qty'], 'swap', $id];
                continue;
            }
            $chosen[] = [$it, (float)$it['qty'], '', null];
        }
        foreach ((array)($edit['add'] ?? []) as $a) {
            $it = $byId[(int)($a['id'] ?? 0)] ?? null;
            if ($it) $chosen[] = [$it, (float)($a['qty'] ?? $it['qty']), 'add', null];
        }
        // Цапфы: всего и под ответные планки «на цапфу» (без деталей со своей планкой)
        $cams = 0; $camsStrike = 0;
        foreach ($chosen as [$it, $q]) {
            if (($it['per'] ?? 'item') === 'lock') continue;
            $n = (int)$it['locks'] * (int)ceil($q);
            $cams += $n;
            if (empty($it['strike_own'])) $camsStrike += $n;
        }
        $out = [];
        foreach ($chosen as [$it, $q, $how, $from]) {
            $qty = ($it['per'] ?? 'item') === 'lock' ? $q * $camsStrike : $q;
            if ($qty <= 0) continue;
            $out[] = ['item' => $it, 'qty' => $qty, 'edited' => $how, 'from' => $from];
        }
        return ['items' => $out, 'cams' => $cams, 'camsStrike' => $camsStrike];
    }

    /** Замены для детали: другие детали того же узла и типа открывания (для выбора в створке). */
    public static function alternatives(array $items, array $it, string $kind): array
    {
        $slot = (string)($it['slot'] ?? '');
        if ($slot === '') return [];
        $out = [];
        foreach ($items as $x) {
            if ((int)$x['id'] === (int)$it['id'] || ($x['slot'] ?? '') !== $slot) continue;
            if ($x['opening'] !== 'any' && $x['opening'] !== $kind) continue;
            $out[] = ['id' => (int)$x['id'], 'sku' => (string)$x['sku'], 'name' => $x['name'], 'active' => (int)$x['active']];
        }
        return $out;
    }
}
