<?php
declare(strict_types=1);

namespace App\Calc;

/**
 * Оптимизация раскроя хлыстов (одномерный раскрой).
 *
 * Запускаются два эвристических алгоритма, берётся лучший результат:
 *  FFD — «первый подходящий по убыванию»: отрезок кладётся в первый хлыст, где хватает места;
 *  BFD — «наилучший подходящий по убыванию»: в хлыст, где после укладки останется меньше всего.
 * Лучший = меньше хлыстов; при равенстве — больше деловых остатков (длиннее самый большой остаток).
 * Учитываются ширина пропила и обрезка торцов хлыста. Остаток ≥ remnantMin считается деловым.
 */
final class CutOptimizer
{
    /** Порядок профилей в картах раскроя: рама → створка → импост → порог → штапик → доборы → армирование → москитный профиль; прочее — в конце. */
    public const ROLE_ORDER = ['frame' => 1, 'sash' => 2, 'mullion' => 3, 'threshold' => 4, 'threshold_pvc' => 4, 'bead' => 5, 'addon' => 6,
        'reinf_frame' => 7, 'reinf_sash' => 8, 'reinf_mullion' => 9, 'mosq_profile' => 20];

    /** Порог ПВХ в мм. Для остальных профилей сохраняется общий параметр карты. */
    public static function pvcKey(string $role, bool $door, bool $alu): ?string
    {
        if ($alu) return null;
        return match ($role) {
            'frame' => $door ? 'pvc_min_door_frame' : 'pvc_min_frame',
            'sash', 'sash_out' => $door ? 'pvc_min_door_sash' : 'pvc_min_sash',
            'mullion' => 'pvc_min_mullion',
            default => null,
        };
    }

    public static function tailMin(array $set, ?string $key, float $fallback): float
    {
        return $key && (float)($set[$key] ?? 0) > 0 ? (float)$set[$key] : $fallback;
    }

    /** Место роли в картах раскроя (неизвестная — 99). */
    public static function roleRank(?string $role): int
    {
        return self::ROLE_ORDER[(string)$role] ?? 99;
    }

    /** Сравнение групп раскроя: по роли, потом по артикулу (для usort; PHP 8 сортирует устойчиво). */
    public static function byRole(array $a, array $b): int
    {
        return [self::roleRank($a['role'] ?? null), (string)($a['sku'] ?? '')] <=> [self::roleRank($b['role'] ?? null), (string)($b['sku'] ?? '')];
    }

    /** Длина хлыста артикула: своя → по роли из настроек (армирование, москитный профиль) → общая ПВХ. */
    public static function whipFor(array $a, array $set): float
    {
        $own = (float)($a['whip_len'] ?? 0);
        if ($own > 0) return $own;
        $role = (string)($a['role'] ?? '');
        if (str_starts_with($role, 'reinf_')) return (float)($set['whip_len_reinf'] ?? 6000);
        if ($role === 'mosq_profile') return (float)($set['whip_len_mosq'] ?? 6000) ?: 6000.0;
        return (float)($set['whip_len'] ?? 6500);
    }

    /**
     * Раскрой «парами»: одинаковые отрезки (длина + угол) режутся сразу из двух хлыстов, сложенных вместе —
     * так обычно режут раму, створку и армирование. Пара считается одним отрезком, карта хлыста — общая на два
     * (count = 2). Непарные остатки режутся обычным порядком.
     * Свой выбор у отрезка — ключ pp (1 — по одному хлысту, 2 — парой; из окна «Раскрой» расчёта) — сильнее $paired.
     * @param list<array{len: float}> $pieces отрезки (можно с label, angle, mark, pp)
     * @return array{bars: list<array>, oversize: list<array>, algo: string, whips: int, paired: bool}
     */
    public static function plan(array $pieces, float $whip, float $kerf, float $trim, float $remnantMin = 0, bool $paired = false, ?float $trimEnd = null): array
    {
        $two = $one = [];
        $forcedPair = false;
        foreach ($pieces as $p) {
            $pp = $p['pp'] ?? null;
            if ((int)$pp === 2) $forcedPair = true;
            unset($p['pp']); // в карту хлыстов ключ не уходит
            if ($pp === null ? $paired : (int)$pp === 2) $two[] = $p; else $one[] = $p;
        }
        if (!$two) {
            $r = self::run($one, $whip, $kerf, $trim, $remnantMin, $trimEnd);
            foreach ($r['bars'] as &$b) $b['count'] = 1;
            unset($b);
            return $r + ['whips' => count($r['bars']), 'paired' => false];
        }
        $groups = [];
        foreach ($two as $p) $groups[sprintf('%.1f|%s', $p['len'], $p['angle'] ?? '')][] = $p;
        $pairs = [];
        $singles = $one;
        foreach ($groups as $list) {
            for ($i = 0; $i + 1 < count($list); $i += 2) {
                $a = $list[$i];
                $b = $list[$i + 1];
                $pairs[] = $a + ['pair' => 2, 'mark' => ($a['mark'] ?? '') === ($b['mark'] ?? '') ? ($a['mark'] ?? '') : trim(($a['mark'] ?? '') . ' + ' . ($b['mark'] ?? ''), ' +')];
            }
            if (count($list) % 2) $singles[] = $list[count($list) - 1];
        }
        $r1 = self::run($pairs, $whip, $kerf, $trim, $remnantMin, $trimEnd);
        $r2 = self::run($singles, $whip, $kerf, $trim, $remnantMin, $trimEnd);
        $bars = [];
        foreach ($r1['bars'] as $b) $bars[] = $b + ['count' => 2];
        foreach ($r2['bars'] as $b) $bars[] = $b + ['count' => 1];
        // Сравниваем реальные карты, включая оба торца и пропилы. При равенстве сохраняем скорость парной резки.
        $whips = 2 * count($r1['bars']) + count($r2['bars']);
        if (!$forcedPair && $pairs && !$r1['oversize'] && !$r2['oversize']) {
            $single = self::run(array_merge($two, $one), $whip, $kerf, $trim, $remnantMin, $trimEnd);
            if (!$single['oversize'] && count($single['bars']) < $whips) {
                foreach ($single['bars'] as &$bar) $bar['count'] = 1;
                unset($bar);
                return $single + ['whips' => count($single['bars']), 'paired' => false,
                    'saved_whips' => $whips - count($single['bars'])];
            }
        }
        return ['bars' => $bars, 'oversize' => array_merge($r1['oversize'], $r2['oversize']), 'algo' => $r1['algo'] ?: $r2['algo'],
            'whips' => $whips, 'paired' => (bool)$pairs];
    }

    /** Все отрезки изделия: исходный список (list) или из карты хлыстов (старые расчёты). */
    public static function pieces(array $cut): array
    {
        if (isset($cut['list'])) return $cut['list'];
        $out = [];
        foreach ($cut['bars'] ?? [] as $bar) foreach ($bar['pieces'] as $p) for ($k = 0; $k < ($p['pair'] ?? 1); $k++) $out[] = $p;
        return $out;
    }

    /** id алюминиевых систем (кэш на запрос). */
    private static ?array $aluIds = null;

    /**
     * Роли, которые режутся парами (настройка cut_pairs: frame,sash,reinf_frame,reinf_sash).
     * Профиль алюминиевой системы — своя настройка cut_pairs_alu (фирмы режут по-разному; по умолчанию — по одному хлысту).
     */
    public static function pairedRole(array $set, ?string $role, mixed $systemId = null): bool
    {
        $alu = self::isAlu($systemId);
        $list = array_filter(array_map('trim', explode(',', (string)($set[$alu ? 'cut_pairs_alu' : 'cut_pairs'] ?? ''))));
        return $role !== null && in_array($role, $list, true);
    }

    /** Система алюминиевая (id системы; пусто — нет). */
    public static function isAlu(mixed $systemId): bool
    {
        if (!$systemId) return false;
        self::$aluIds ??= array_flip(array_map('intval', \App\Database::pdo()->query("SELECT id FROM " . \App\Database::table('systems') . " WHERE material = 'alu'")->fetchAll(\PDO::FETCH_COLUMN)));
        return isset(self::$aluIds[(int)$systemId]);
    }

    /**
     * Припуски пилы по настройкам: [пропил, кант в начале хлыста, кант в конце], мм.
     * Алюминий — свои настройки saw_kerf_alu, bar_trim_alu, bar_trim_end_alu (пусто — как у ПВХ; кант в конце пуст — как в начале).
     */
    public static function saw(array $set, bool $alu = false): array
    {
        $num = fn(string $k) => isset($set[$k]) && is_numeric($set[$k]) ? (float)$set[$k] : null;
        $kerf = $num('saw_kerf') ?? 4.0;
        $trim = $num('bar_trim') ?? 0.0;
        $end = $num('bar_trim_end') ?? $trim;
        if (!$alu) return [$kerf, $trim, $end];
        $trimA = $num('bar_trim_alu');
        return [$num('saw_kerf_alu') ?? $kerf, $trimA ?? $trim, $num('bar_trim_end_alu') ?? $trimA ?? $end];
    }

    /** $trim — кант в начале хлыста, $trimEnd — в конце (null — как в начале). */
    public static function run(array $pieces, float $whip, float $kerf, float $trim, float $remnantMin = 0, ?float $trimEnd = null): array
    {
        if (!$pieces) return ['bars' => [], 'oversize' => [], 'algo' => ''];
        $usable = $whip - $trim - ($trimEnd ?? $trim);
        $oversize = array_values(array_filter($pieces, fn($p) => $p['len'] > $usable));
        $fit = array_values(array_filter($pieces, fn($p) => $p['len'] <= $usable));
        usort($fit, fn($p, $q) => $q['len'] <=> $p['len']);

        $best = null;
        foreach (['FFD' => false, 'BFD' => true] as $name => $bestFit) {
            $bars = self::pack($fit, $usable, $kerf, $bestFit);
            $score = [count($bars), -max(array_merge([0], array_column($bars, 'free')))];
            if ($best === null || $score < $best['score']) {
                $best = ['bars' => $bars, 'score' => $score, 'algo' => $name];
            }
        }
        $bars = $best['bars'];
        // Хлысты с большим остатком — в конец: удобнее резать сначала плотные.
        usort($bars, fn($a, $b) => $a['free'] <=> $b['free']);
        foreach ($bars as &$bar) {
            $bar['free'] = round(max(0, $bar['free']));
            $bar['used'] = round(array_sum(array_column($bar['pieces'], 'len')), 1);
            $bar['remnant'] = $remnantMin > 0 && $bar['free'] >= $remnantMin;
        }
        unset($bar);
        return ['bars' => $bars, 'oversize' => $oversize, 'algo' => $best['algo']];
    }

    private static function pack(array $pieces, float $usable, float $kerf, bool $bestFit): array
    {
        $bars = [];
        $free = [];  // свободно в хлысте (те же вычитания, что и раньше — результат тот же до бита)
        $open = [];  // хлысты, куда ещё влезает самый короткий отрезок (по порядку хлыстов — «первый подходящий» тот же)
        // Отрезки идут от длинных к коротким: самый короткий — последний; хлыст, куда не влезает и он, больше не проверяется
        $min = $pieces ? (float)end($pieces)['len'] : 0.0;
        foreach ($pieces as $p) {
            // Отрезок влезает, если свободно не меньше его длины; пропил вычитается после реза
            // (у последнего отрезка в торце хлыста пропил не нужен — остаток просто станет ≤ 0).
            $need = $p['len'] + $kerf;
            $target = null;
            foreach ($open as $i => $_) {
                if ($free[$i] + 1e-6 < $p['len']) {
                    continue;
                }
                if (!$bestFit) {
                    $target = $i;
                    break;
                }
                if ($target === null || $free[$i] < $free[$target]) {
                    $target = $i;
                }
            }
            if ($target === null) {
                $target = count($bars);
                $bars[] = ['pieces' => [$p], 'free' => 0];
                $free[$target] = $usable - $need;
                $open[$target] = true;
            } else {
                $bars[$target]['pieces'][] = $p;
                $free[$target] -= $need;
            }
            if ($free[$target] + 1e-6 < $min) unset($open[$target]);
        }
        foreach ($bars as $i => &$bar) $bar['free'] = $free[$i];
        unset($bar);
        return $bars;
    }
}
