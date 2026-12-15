<?php
declare(strict_types=1);

namespace App\Calc;

/**
 * Раскрой полотна москитных сеток из рулона (полосовая укладка вдоль рулона).
 *
 * Рулон шириной rollW разматывают и режут поперёк — «рядами». В ряду куски стоят рядом по ширине рулона (столбцами),
 * короткие куски могут стоять друг за другом в одном столбце. Длина ряда — самый длинный кусок в нём.
 * Пробуются две раскладки — длинной стороной вдоль рулона и короткой; берётся та, где расход рулона меньше
 * (при равенстве — меньше рядов). Ряд не переходит с рулона на рулон. Кусок, который не ложится на рулон
 * ни так, ни повёрнутым, — в список oversize.
 * Координаты куска в ряду: x, w — поперёк рулона (по ширине рулона); y, h — вдоль рулона от начала ряда.
 */
final class MeshCloth
{
    private const EPS = 1e-6;

    /**
     * @param list<array{w: float, h: float, mark?: string, label?: string}> $pieces куски полотна: w × h — ширина × высота куска
     * @param float $gap зазор на рез между кусками, мм (ножницы/нож — обычно 0)
     * @param bool $rotate можно поворачивать кусок на 90°
     * @return array{rows: list<array>, oversize: list<string>, pieces: int, rolls: int, roll_use: list<array>, len_m: float,
     *               area_m2: float, used_m2: float, waste_pct: float, algo: string, roll_w: float, roll_len: float}
     */
    public static function plan(array $pieces, float $rollW, float $rollLen = 30000, float $gap = 0, bool $rotate = true): array
    {
        $rollW = $rollW > 0 ? $rollW : 1400;
        $rollLen = $rollLen > 0 ? $rollLen : 30000;
        $gap = max(0.0, $gap);
        $fit = [];
        $oversize = [];
        foreach (array_values($pieces) as $i => $p) {
            $w = (float)($p['w'] ?? 0);
            $h = (float)($p['h'] ?? 0);
            $name = trim(($p['mark'] ?? '') . ' ' . ($p['label'] ?? ''));
            $size = self::mm($w) . '×' . self::mm($h);
            if ($w <= 0 || $h <= 0) continue;
            // n — ширина куска поперёк рулона, r — повёрнут (высота поперёк)
            $okN = $w <= $rollW + self::EPS && $h <= $rollLen + self::EPS;
            $okR = $rotate && $h <= $rollW + self::EPS && $w <= $rollLen + self::EPS;
            if (!$okN && !$okR) {
                // Не ложится поперёк ни одной стороной (без поворота — шириной) — шире рулона, иначе — длиннее
                $why = ($rotate ? min($w, $h) : $w) > $rollW + self::EPS ? 'шире рулона ' . self::mm($rollW) : 'длиннее рулона ' . self::mm($rollLen);
                $oversize[] = ($name !== '' ? "$name: " : '') . "$size — $why";
                continue;
            }
            $fit[] = ['i' => $i, 'w' => $w, 'h' => $h, 'okN' => $okN, 'okR' => $okR,
                'mark' => (string)($p['mark'] ?? ''), 'label' => (string)($p['label'] ?? ''), 'size' => $size];
        }

        // Четыре раскладки: длинной / короткой стороной вдоль рулона; «+rot» — в уже начатый ряд кусок можно положить и повёрнутым
        $best = null;
        foreach ([['long', false], ['short', false], ['long', true], ['short', true]] as [$algo, $flex]) {
            if ($flex && !$rotate) continue;
            $rows = self::shelves(array_map(fn($p) => self::orient($p, $algo), $fit), $rollW, $gap, $flex);
            $score = [round(array_sum(array_column($rows, 'len')), 3), count($rows)];
            if ($best === null || $score < $best['score']) $best = ['rows' => $rows, 'score' => $score, 'algo' => $algo . ($flex ? '+rot' : '')];
        }
        $rows = $best['rows'] ?? [];

        // Ряды — по рулонам: каждый ряд в первый рулон, где хватает длины (ряды уже по убыванию длины)
        $rollFree = [];
        foreach ($rows as &$row) {
            $k = null;
            foreach ($rollFree as $j => $free) if ($free + self::EPS >= $row['len']) { $k = $j; break; }
            if ($k === null) { $rollFree[] = $rollLen; $k = count($rollFree) - 1; }
            $row['roll'] = $k + 1;
            $row['y'] = round($rollLen - $rollFree[$k], 1);
            $rollFree[$k] -= $row['len'];
        }
        unset($row);
        usort($rows, fn($a, $b) => [$a['roll'], $a['y']] <=> [$b['roll'], $b['y']]);

        $out = [];
        $usedAll = 0.0;
        foreach ($rows as $n => $row) {
            $items = [];
            foreach ($row['cols'] as $col) foreach ($col['items'] as $it) $items[] = $it;
            $used = array_sum(array_map(fn($it) => $it['w'] * $it['h'], $items));
            $usedAll += $used;
            usort($items, fn($a, $b) => [$a['x'], $a['y']] <=> [$b['x'], $b['y']]);
            $out[] = [
                'n' => $n + 1, 'roll' => $row['roll'], 'y' => $row['y'], 'len' => round($row['len'], 1),
                'free_w' => round(max(0, $rollW - $row['used_w']), 1),
                'pct' => $row['len'] > 0 ? round($used / ($rollW * $row['len']) * 100, 1) : 0,
                // Одинаковые ряды (длина и куски по местам) — для группировки «×N» на экране
                'sig' => self::mm($row['len']) . '|' . implode(',', array_map(fn($it) => self::mm($it['w']) . 'x' . self::mm($it['h']) . '@' . self::mm($it['x']) . ':' . self::mm($it['y']), $items)),
                'pieces' => array_map(fn($it) => [
                    'x' => round($it['x'], 1), 'y' => round($it['y'], 1), 'w' => round($it['w'], 1), 'h' => round($it['h'], 1),
                    'rot' => $it['rot'], 'mark' => $it['mark'], 'label' => $it['label'], 'size' => $it['size'],
                ], $items),
            ];
        }
        $lenAll = array_sum(array_column($out, 'len'));
        $area = $rollW * $lenAll / 1e6;
        $roll = [];
        foreach ($rollFree as $j => $free) $roll[] = ['roll' => $j + 1, 'len' => round($rollLen - $free, 1), 'free' => round($free, 1)];
        return [
            'rows' => $out, 'oversize' => $oversize, 'pieces' => count($fit), 'rolls' => count($rollFree), 'roll_use' => $roll,
            'len_m' => round($lenAll / 1000, 3), 'area_m2' => round($area, 3), 'used_m2' => round($usedAll / 1e6, 3),
            'waste_pct' => $area > 0 ? round(($area - $usedAll / 1e6) / $area * 100, 1) : 0,
            'algo' => $best['algo'] ?? '', 'roll_w' => $rollW, 'roll_len' => $rollLen,
        ];
    }

    /**
     * Положение куска: long — длинной стороной вдоль рулона, short — короткой; не ложится так — повёрнутым.
     * alt — другое положение (если кусок ложится и так), для укладки в уже начатый ряд.
     */
    private static function orient(array $p, string $algo): array
    {
        // n: поперёк — w, вдоль — h; r: поперёк — h, вдоль — w
        $n = ['across' => $p['w'], 'along' => $p['h'], 'rot' => false];
        $r = ['across' => $p['h'], 'along' => $p['w'], 'rot' => true];
        $wantN = $algo === 'long' ? $p['h'] >= $p['w'] : $p['h'] <= $p['w'];
        $useN = $wantN ? $p['okN'] : !$p['okR'];
        $alt = $useN ? ($p['okR'] ? $r : null) : ($p['okN'] ? $n : null);
        return ($useN ? $n : $r) + $p + ['alt' => $alt];
    }

    /**
     * Укладка по рядам: длинные куски первыми; кусок — в столбец ряда (самый узкий подходящий), иначе новым столбцом,
     * иначе ($flex) так же повёрнутым, иначе — новый ряд.
     */
    private static function shelves(array $list, float $rollW, float $gap, bool $flex = false): array
    {
        usort($list, fn($a, $b) => [$b['along'], $b['across'], $a['i']] <=> [$a['along'], $a['across'], $b['i']]);
        $rows = [];
        foreach ($list as $p) {
            $ways = [$p];
            if ($flex && $p['alt']) $ways[] = $p['alt'] + $p;
            $placed = false;
            foreach ($rows as &$row) {
                foreach ($ways as $o) {
                    if (self::put($row, $o, $rollW, $gap)) { $placed = true; break 2; }
                }
            }
            unset($row);
            if (!$placed) {
                $rows[] = ['len' => $p['along'], 'used_w' => $p['across'], 'cols' => [['x' => 0, 'w' => $p['across'], 'used' => $p['along'], 'items' => [self::item($p, 0, 0)]]]];
            }
        }
        return $rows;
    }

    /** Положить кусок в ряд: в столбец (самый узкий подходящий) или новым столбцом. Не помещается — false. */
    private static function put(array &$row, array $p, float $rollW, float $gap): bool
    {
        $best = null;
        foreach ($row['cols'] as $c => $col) {
            if ($p['across'] > $col['w'] + self::EPS || $col['used'] + $gap + $p['along'] > $row['len'] + self::EPS) continue;
            if ($best === null || $col['w'] < $row['cols'][$best]['w']) $best = $c;
        }
        if ($best !== null) {
            $col = &$row['cols'][$best];
            $col['items'][] = self::item($p, $col['x'], $col['used'] + $gap);
            $col['used'] += $gap + $p['along'];
            return true;
        }
        $x = $row['used_w'] + $gap;
        if ($x + $p['across'] > $rollW + self::EPS || $p['along'] > $row['len'] + self::EPS) return false;
        $row['cols'][] = ['x' => $x, 'w' => $p['across'], 'used' => $p['along'], 'items' => [self::item($p, $x, 0)]];
        $row['used_w'] = $x + $p['across'];
        return true;
    }

    private static function item(array $p, float $x, float $y): array
    {
        return ['x' => $x, 'y' => $y, 'w' => $p['across'], 'h' => $p['along'], 'rot' => $p['rot'], 'mark' => $p['mark'], 'label' => $p['label'], 'size' => $p['size']];
    }

    private static function mm(float $v): string
    {
        return (string)(0 + round($v, 1));
    }
}
