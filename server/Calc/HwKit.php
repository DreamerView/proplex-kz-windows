<?php
declare(strict_types=1);

namespace App\Calc;

/**
 * Подбор деталей фурнитуры для одной створки по составу (pw_hw_items) — общий для расчёта, «примерки» и конфигуратора.
 *
 * Деталь входит в комплект, если подходит по типу открывания (any или список через запятую), размеру створки по фальцу
 * (ширина/высота от–до), массе створки (кг от–до) и условию (opt):
 *   «code» — выбрана опция клиента; «!code» — не выбрана;
 *   «param=v» / «param=a,b» / «param!=v» — параметр комплектации набора (pw_hw_params: цапфы, петли, низ, ось паза…);
 *   «hand=L» / «hand=R» — сторона петель створки (L — петли слева, вид изнутри);
 *   термы через пробел — все сразу (И), варианты внутри терма через «|» — любой (ИЛИ): «cam=v|burglar hinges!=hidden».
 * Правка конкретной створки (node.hw_edit): remove — убрать детали, swap — заменить деталь другой из состава,
 * add — добавить детали (id, qty).
 */
final class HwKit
{
    /** Узлы фурнитуры — по ним группируется состав и подбирается замена в створке. */
    public const SLOTS = [
        'drive' => 'Привод (запор с ручкой)', 'corner' => 'Угловые передачи', 'bolt' => 'Шпингалет / низ створки', 'scissors' => 'Ножницы',
        'scissors_drive' => 'Привод ножниц (задний прижим)', 'ext' => 'Удлинители', 'aux_drive' => 'Вспомогательный привод',
        'mid_lock' => 'Промежуточное запирание', 'mid_press' => 'Средний прижим (петли)', 'v_lock' => 'Вертикальный замок / штульп',
        'microlift' => 'Микролифт', 'hinge_top' => 'Верхние петли', 'hinge_bottom' => 'Нижние петли', 'hinge_mid' => 'Средняя петля',
        'cover' => 'Накладки петель', 'striker' => 'Зацепы (ответные планки)', 'handle' => 'Ручка', 'extra' => 'Дополнительно',
    ];

    /** Стороны створки, где стоит деталь / её цапфы (для рисунка и схемы). */
    public const SIDES = [
        'handle' => 'сторона ручки', 'hinge' => 'сторона петель', 'top' => 'верх', 'bottom' => 'низ',
        'corner_th' => 'угол верх — ручка', 'corner_bh' => 'угол низ — ручка', 'corner_tp' => 'угол верх — петли', 'corner_bp' => 'угол низ — петли',
    ];

    public const OPENINGS = ['tilt_turn' => 'поворотно-откидная', 'turn' => 'поворотная', 'tilt' => 'откидная (фрамуга)'];

    /** Подходит ли деталь к типу открывания: any или список «tilt_turn,turn». */
    public static function openingOk(string $opening, string $kind): bool
    {
        $o = trim($opening);
        if ($o === '' || $o === 'any') return true;
        return in_array($kind, array_map('trim', explode(',', $o)), true);
    }

    /**
     * Условие правила. $codes — коды опций клиента; $params — значения параметров (+ hand).
     * Пустое условие — всегда. Неизвестный параметр — значение «» (условие «p=…» не выполнится, «p!=…» — выполнится).
     */
    public static function cond(string $expr, array $codes, array $params): bool
    {
        $expr = trim($expr);
        if ($expr === '') return true;
        foreach (preg_split('/\s+/', $expr) as $term) {
            $any = false;
            foreach (explode('|', $term) as $alt) {
                if ($alt !== '' && self::atom($alt, $codes, $params)) { $any = true; break; }
            }
            if (!$any) return false;
        }
        return true;
    }

    private static function atom(string $a, array $codes, array $params): bool
    {
        if (preg_match('/^([A-Za-z_][\w]*)(!?=)(.*)$/', $a, $m)) {
            $val = (string)($params[$m[1]] ?? '');
            $in = in_array($val, array_map('trim', explode(',', $m[3])), true);
            return $m[2] === '=' ? $in : !$in;
        }
        return str_starts_with($a, '!') ? !in_array(substr($a, 1), $codes, true) : in_array($a, $codes, true);
    }

    /** Коды опций, которые упоминаются в условиях набора или в связях параметров (их детали считает сам набор). */
    public static function coveredCodes(array $items, array $params): array
    {
        $out = [];
        foreach ($items as $it) {
            foreach (preg_split('/[\s|]+/', trim((string)($it['opt'] ?? ''))) as $a) {
                $a = ltrim($a, '!');
                if ($a !== '' && !str_contains($a, '=')) $out[$a] = true;
            }
        }
        foreach ($params as $p) {
            foreach (preg_split('/\s+/', trim((string)($p['from_opt'] ?? ''))) as $t) {
                if (preg_match('/^([\w]+)=/', $t, $m)) $out[$m[1]] = true;
            }
        }
        return array_keys($out);
    }

    /** «v=Грибовидная|11=Ролик 11 мм» → ['v' => 'Грибовидная', '11' => 'Ролик 11 мм']. */
    public static function vals(string $s): array
    {
        $out = [];
        foreach (explode('|', $s) as $pair) {
            $pair = trim($pair);
            if ($pair === '') continue;
            [$k, $v] = array_pad(explode('=', $pair, 2), 2, null);
            $out[trim($k)] = trim((string)($v ?? $k));
        }
        return $out;
    }

    /**
     * Значения параметров створки: выбор на створке → выбор на изделии → связь с опцией клиента / цветом накладок → по умолчанию.
     * $chosen — [code => value] (створка поверх изделия), $codes — опции клиента, $coverColor — название цвета накладок петель.
     */
    public static function resolve(array $params, array $chosen, array $codes, ?string $coverColor = null): array
    {
        $out = [];
        foreach ($params as $p) {
            $code = (string)$p['code'];
            $vals = self::vals((string)$p['vals']);
            $v = isset($chosen[$code]) && $chosen[$code] !== '' && isset($vals[(string)$chosen[$code]]) ? (string)$chosen[$code] : null;
            if ($v === null) {
                foreach (preg_split('/\s+/', trim((string)($p['from_opt'] ?? ''))) as $t) {
                    if (preg_match('/^([\w]+)=(.+)$/', $t, $m) && in_array($m[1], $codes, true) && isset($vals[$m[2]])) { $v = $m[2]; break; }
                    if ($t === '@hinge_cover' && $coverColor) {
                        $norm = fn(string $s) => str_replace('ё', 'е', mb_strtolower(trim($s)));
                        $c = mb_substr($norm($coverColor), 0, 4);
                        foreach ($vals as $k => $label) if (mb_strlen($c) >= 3 && str_contains($norm($label), $c)) { $v = (string)$k; break 2; }
                    }
                }
            }
            $out[$code] = $v ?? (string)($p['def'] ?? array_key_first($vals) ?? '');
        }
        return $out;
    }

    /**
     * → ['items' => [[item, qty, edited], …], 'cams' => всего цапф, 'camsStrike' => цапф под ответные планки «на цапфу"]
     * $codes — опции клиента; $params — значения параметров (+ hand => L|R); $edit: ['remove' => [id…], 'swap' => [fromId => toId], 'add' => [['id' => , 'qty' => ], …]]
     * $explain — для конфигуратора: по каждому правилу причина, почему оно не вошло.
     */
    public static function match(array $items, string $kind, float $w, float $h, float $kg, array $codes, array $edit = [], array $params = [], ?array &$explain = null): array
    {
        $in = fn($v, $a, $b) => ($a === null || $a === '' || $v >= (float)$a) && ($b === null || $b === '' || (float)$b == 0 || $v <= (float)$b);
        $params += ['opening' => $kind];
        $byId = [];
        foreach ($items as $it) $byId[(int)$it['id']] = $it;
        $remove = array_map('intval', (array)($edit['remove'] ?? []));
        $swap = [];
        foreach ((array)($edit['swap'] ?? []) as $from => $to) $swap[(int)$from] = (int)$to;

        $chosen = [];
        $why = [];
        foreach ($items as $it) {
            $id = (int)$it['id'];
            $reason = match (true) {
                empty($it['active']) => 'off',
                !self::openingOk((string)$it['opening'], $kind) => 'opening',
                !$in($w, $it['w_from'], $it['w_to']) => 'w',
                !$in($h, $it['h_from'], $it['h_to']) => 'h',
                !$in($kg, $it['kg_from'] ?? null, $it['kg_to'] ?? null) => 'kg',
                !self::cond((string)($it['opt'] ?? ''), $codes, $params) => 'cond',
                in_array($id, $remove, true) => 'removed',
                default => '',
            };
            $why[$id] = $reason;
            if ($reason !== '') continue;
            if (isset($swap[$id]) && isset($byId[$swap[$id]])) {
                $chosen[] = [$byId[$swap[$id]], (float)$byId[$swap[$id]]['qty'], 'swap', $id];
                continue;
            }
            $chosen[] = [$it, (float)$it['qty'], '', null];
        }
        foreach ((array)($edit['add'] ?? []) as $a) {
            $it = $byId[(int)($a['id'] ?? 0)] ?? null;
            if (!$it) continue;
            // Добавлена на схеме сборки — на выбранную сторону (угол) створки
            $side = (string)($a['side'] ?? '');
            if ($side !== '' && isset(self::SIDES[$side])) $it['lock_side'] = $side;
            $chosen[] = [$it, (float)($a['qty'] ?? $it['qty']), 'add', null];
        }
        // Цапфы: всего и под ответные планки «на цапфу» (без деталей со своей планкой).
        // У поворотно-откидной с откидным зацепом цапфа нижнего угла стороны ручки входит в него — как на чертеже (Engine::keeperFor).
        $tiltKeeper = $kind === 'tilt_turn' && (bool)array_filter($chosen, fn($c) => ($c[0]['slot'] ?? '') === 'striker'
            && ($c[0]['per'] ?? 'item') !== 'lock' && preg_match('/зацеп\s+откидн/ui', (string)($c[0]['name'] ?? '')));
        $cams = 0; $camsStrike = 0;
        foreach ($chosen as [$it, $q]) {
            if (($it['per'] ?? 'item') === 'lock') continue;
            $n = (int)$it['locks'] * (int)ceil($q);
            $cams += $n;
            if (empty($it['strike_own']) && !($tiltKeeper && ($it['lock_side'] ?? '') === 'corner_bh')) $camsStrike += $n;
        }
        $out = [];
        foreach ($chosen as [$it, $q, $how, $from]) {
            $qty = ($it['per'] ?? 'item') === 'lock' ? $q * $camsStrike : $q;
            if ($qty <= 0) continue;
            $out[] = ['item' => $it, 'qty' => $qty, 'edited' => $how, 'from' => $from];
        }
        $explain = $why;
        return ['items' => $out, 'cams' => $cams, 'camsStrike' => $camsStrike];
    }

    /**
     * Замены для детали: другие детали того же узла и типа открывания (для выбора в створке).
     * С параметрами створки — только подходящие ей: та же сторона (у зацепов — тот же вид: на цапфу / свой),
     * тот же тип цапф, ось паза, профиль и сторона петель; другой артикул — по одной строке.
     */
    public static function alternatives(array $items, array $it, string $kind, ?array $params = null): array
    {
        $slot = (string)($it['slot'] ?? '');
        if ($slot === '') return [];
        $tilt = fn($x) => (bool)preg_match('/зацеп\s+откидн/ui', (string)($x['name'] ?? ''));
        $out = [];
        foreach ($items as $x) {
            if ((int)$x['id'] === (int)$it['id'] || ($x['slot'] ?? '') !== $slot) continue;
            if (!self::openingOk((string)$x['opening'], $kind)) continue;
            if ($params !== null) {
                if ((string)$x['sku'] === (string)$it['sku']) continue;
                if ($slot === 'striker') {
                    if (($x['per'] ?? 'item') !== ($it['per'] ?? 'item') || $tilt($x) !== $tilt($it)) continue;
                } elseif ((string)($x['lock_side'] ?? '') !== (string)($it['lock_side'] ?? '') || ($x['mount_on'] ?? 'sash') !== ($it['mount_on'] ?? 'sash')) continue;
                if (!self::condOn((string)($x['opt'] ?? ''), $params, ['hand', 'axis', 'prof', 'cam'])) continue;
            }
            $out[] = ['id' => (int)$x['id'], 'sku' => (string)$x['sku'], 'name' => $x['name'], 'active' => (int)$x['active'],
                'locks' => (int)($x['locks'] ?? 0), 'part_len' => $x['part_len'] !== null ? (int)$x['part_len'] : null];
        }
        if ($params === null) return $out;
        // Один артикул — одна строка (рабочая раньше варианта)
        usort($out, fn($a, $b) => $b['active'] <=> $a['active']);
        $seen = [];
        $out = array_values(array_filter($out, function ($a) use (&$seen) {
            if (isset($seen[$a['sku']])) return false;
            return $seen[$a['sku']] = true;
        }));
        usort($out, fn($a, $b) => strnatcmp($a['sku'], $b['sku']));
        return $out;
    }

    /** Условие правила — только по параметрам $keys (остальные части условия не проверяются). */
    private static function condOn(string $expr, array $params, array $keys): bool
    {
        foreach (preg_split('/\s+/', trim($expr)) as $term) {
            if ($term === '') continue;
            $atoms = explode('|', $term);
            $on = true;
            foreach ($atoms as $a) {
                if (!preg_match('/^([A-Za-z_]\w*)!?=/', $a, $m) || !in_array($m[1], $keys, true) || !isset($params[$m[1]]) || $params[$m[1]] === '') { $on = false; break; }
            }
            if ($on && !self::cond($term, [], $params)) return false;
        }
        return true;
    }

    /**
     * Проверка покрытия: по сетке размеров (по фальцу) для открывания и набора параметров — сколько деталей узла подбирается.
     * Узлы, где деталь обязательна (привод; ножницы у поворотно-откидной), — 0 = «дыра», 2+ одинакового узла = «пересечение».
     * → ['ws' => [...], 'hs' => [...], 'cells' => [[w, h, ok|gap|overlap, текст], …], 'gaps' => n, 'overlaps' => n]
     */
    public static function coverage(array $items, string $kind, array $codes, array $params, array $ws, array $hs, float $kg = 30): array
    {
        $need = $kind === 'tilt_turn' ? ['drive', 'scissors'] : ['drive'];
        $cells = [];
        $gaps = 0; $over = 0;
        foreach ($hs as $h) {
            foreach ($ws as $w) {
                $res = self::match($items, $kind, (float)$w, (float)$h, $kg, $codes, [], $params);
                $by = [];
                foreach ($res['items'] as $r) $by[(string)($r['item']['slot'] ?? '')][] = (string)($r['item']['sku'] ?: $r['item']['name']);
                $state = 'ok';
                $msg = [];
                foreach ($need as $slot) {
                    $n = count($by[$slot] ?? []);
                    if ($n === 0) { $state = 'gap'; $msg[] = 'нет: ' . self::SLOTS[$slot]; }
                    elseif ($n > 1 && $state !== 'gap') { $state = 'overlap'; $msg[] = self::SLOTS[$slot] . ': ' . implode(' + ', $by[$slot]); }
                }
                if ($state === 'gap') $gaps++;
                if ($state === 'overlap') $over++;
                $cells[] = [$w, $h, $state, $msg ? implode('; ', $msg) : implode(', ', array_merge($by['drive'] ?? [], $by['scissors'] ?? [])) . ' · цапф ' . $res['cams']];
            }
        }
        return ['ws' => $ws, 'hs' => $hs, 'cells' => $cells, 'gaps' => $gaps, 'overlaps' => $over];
    }
}
