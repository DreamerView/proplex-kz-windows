<?php
declare(strict_types=1);

namespace App\Calc;

/**
 * Сечение армирования: форма + длины сторон → габарит; правило «армирование подходит к профилю».
 * Тот же расчёт — в client/js/section.js (рисунок и сопоставление в справочнике).
 */
final class Section
{
    /** Направления сторон по формам: обход от начальной точки (x вправо, y вниз). */
    private const DIRS = [
        'strip' => [[1, 0]],
        'L' => [[0, 1], [1, 0]],
        'U' => [[0, 1], [1, 0], [0, -1]],
        'box' => [[1, 0], [0, 1], [-1, 0], [0, -1]],
        'C' => [[-1, 0], [0, 1], [1, 0], [0, -1], [-1, 0]],
        'hat' => [[1, 0], [0, -1], [1, 0], [0, 1], [1, 0]],
    ];

    /** Длины сторон из «38×20×38×20» (x, ×, *, запятая — десятичная). Для box из двух чисел — a×b×a×b. */
    public static function sides(?string $shape, ?string $dims): array
    {
        $n = array_values(array_filter(array_map(fn($v) => (float)str_replace(',', '.', trim($v)), preg_split('/[x×х*]/u', (string)$dims) ?: []), fn($v) => $v > 0));
        if ($shape === 'box' && count($n) === 2) $n = [$n[0], $n[1], $n[0], $n[1]];
        return $n;
    }

    /** Габарит сечения [ширина, высота], мм; null — размеры не заданы. */
    public static function bbox(?string $shape, ?string $dims, float $t = 1.5): ?array
    {
        $dirs = self::DIRS[$shape ?? ''] ?? null;
        $sides = self::sides($shape, $dims);
        if (!$dirs || !$sides) return null;
        if ($shape === 'strip') return [$sides[0], $t];
        $x = $y = $minX = $minY = $maxX = $maxY = 0.0;
        foreach ($dirs as $i => [$dx, $dy]) {
            $len = $sides[$i] ?? 0;
            $x += $dx * $len;
            $y += $dy * $len;
            $minX = min($minX, $x); $maxX = max($maxX, $x); $minY = min($minY, $y); $maxY = max($maxY, $y);
        }
        return [max($maxX - $minX, $t), max($maxY - $minY, $t)];
    }

    /**
     * Момент инерции тонкостенного сечения по осевой линии стенок, см⁴.
     * «По глубине» (∫x²) — изгиб поперёк окна от ветра: x — вдоль ширины камеры (глубины профиля).
     * → [по глубине, по высоте] или null, если размеры не заданы.
     */
    public static function inertia(?string $shape, ?string $dims, float $t = 1.5): ?array
    {
        $dirs = self::DIRS[$shape ?? ''] ?? null;
        // Наружные размеры → осевая линия стенок (на толщину стенки меньше)
        $sides = array_map(fn($v) => max($v - $t, $t), self::sides($shape, $dims));
        if ($shape === 'strip' && $sides) $sides[0] += $t;
        if (!$dirs || !$sides || $t <= 0) return null;
        $segs = [];
        $x = $y = 0.0;
        foreach ($dirs as $i => [$dx, $dy]) {
            $len = $sides[$i] ?? 0;
            if ($len <= 0) continue;
            $segs[] = ['a' => $len * $t, 'mx' => $x + $dx * $len / 2, 'my' => $y + $dy * $len / 2, 'len' => $len, 'h' => $dy == 0];
            $x += $dx * $len;
            $y += $dy * $len;
        }
        $area = array_sum(array_column($segs, 'a'));
        if ($area <= 0) return null;
        $cx = array_sum(array_map(fn($s) => $s['a'] * $s['mx'], $segs)) / $area;
        $cy = array_sum(array_map(fn($s) => $s['a'] * $s['my'], $segs)) / $area;
        $iy = $ix = 0.0; // iy = ∫x², ix = ∫y², мм⁴
        foreach ($segs as $s) {
            $long = $t * $s['len'] ** 3 / 12;
            $thin = $s['len'] * $t ** 3 / 12;
            $iy += ($s['h'] ? $long : $thin) + $s['a'] * ($s['mx'] - $cx) ** 2;
            $ix += ($s['h'] ? $thin : $long) + $s['a'] * ($s['my'] - $cy) ** 2;
        }
        return [round($iy / 1e4, 2), round($ix / 1e4, 2)];
    }

    /** Жёсткость армирования, см⁴: из каталога (задана вручную) или расчётная по сечению. */
    public static function stiffness(array $reinf): ?float
    {
        if (($reinf['j_cm4'] ?? null) !== null && $reinf['j_cm4'] !== '' && (float)$reinf['j_cm4'] > 0) return (float)$reinf['j_cm4'];
        $j = self::inertia($reinf['shape'] ?? null, $reinf['dims'] ?? null, (float)($reinf['thickness_mm'] ?? 1.5));
        return $j ? $j[0] : null;
    }

    /**
     * Подходит ли армирование к профилю. → [bool, причина].
     * Явный список fit_ids — главный; иначе габарит должен войти в камеру (любым поворотом) с зазором ≤ 10 мм.
     */
    public static function fits(array $reinf, array $profile): array
    {
        $ids = array_filter(array_map('intval', explode(',', (string)($reinf['fit_ids'] ?? ''))));
        if ($ids) return in_array((int)$profile['id'], $ids, true) ? [true, 'привязано вручную'] : [false, 'не в списке профилей армирования'];
        $b = self::bbox($reinf['shape'] ?? null, $reinf['dims'] ?? null, (float)($reinf['thickness_mm'] ?? 1.5));
        $cw = (float)($profile['chamber_w'] ?? 0);
        $ch = (float)($profile['chamber_h'] ?? 0);
        if (!$b || $cw <= 0 || $ch <= 0) return [true, 'размеры не заданы'];
        [$bw, $bh] = $b;
        foreach ([[$bw, $bh], [$bh, $bw]] as [$w, $h]) {
            if ($w <= $cw + 0.5 && $h <= $ch + 0.5 && $cw - $w <= 10 && $ch - $h <= 10) return [true, 'по размеру камеры'];
        }
        $fmt = fn($v) => rtrim(rtrim(number_format($v, 1, '.', ''), '0'), '.');
        return [false, 'сечение ' . $fmt($bw) . '×' . $fmt($bh) . ' не входит в камеру ' . $fmt($cw) . '×' . $fmt($ch) . ' мм'];
    }
}
