<?php
declare(strict_types=1);

namespace App\Calc;

/**
 * Оптимизация раскроя хлыстов (одномерный раскрой).
 *
 * Для профиля сравниваем подбор комбинаций с двумя базовыми алгоритмами.
 *  FFD — «первый подходящий по убыванию»: отрезок кладётся в первый хлыст, где хватает места;
 *  BFD — «наилучший подходящий по убыванию»: в хлыст, где после укладки останется меньше всего.
 * Сначала меньше хлыстов, затем больше суммарная длина деловых остатков и длина самого большого остатка.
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
     * @param array{tail_from?: float, tail_to?: float, sizes_max?: int} $rule пожелания цеха, см. rule()
     * @return array{bars: list<array>, oversize: list<array>, algo: string, whips: int, paired: bool}
     */
    // Stock is already separated by SKU and finish. Account for one clean-up
    // cut on a remnant, and leave a saw kerf before any reusable tail.
    public static function fromStock(array $pieces,array $stock,float $whip,float $kerf,float $trim,
        float $minimum,bool $paired,?float $end,bool $patterns,bool $pairsOn,array $rule=[]): array
    {
        $stock=array_values(array_column($stock,null,'id'));
        usort($stock,fn($a,$b)=>[$a['len'],$a['id']]<=>[$b['len'],$b['id']]);
        usort($pieces,fn($a,$b)=>$b['len']<=>$a['len']);
        $best=null;
        $modes=count($pieces)<=160 && count($stock)<=150 ? [0,1,2,3] : [0];
        foreach ($modes as $mode) {
            $bins=$stock; $left=[];
            foreach ($bins as &$bin) {$bin['room']=$bin['len']-$trim;$bin['cuts']=[];}
            unset($bin);
            // Try the shortest pieces first as well as closing the gaps in larger stock.
            $order=$mode===1?array_reverse($pieces):$pieces;
            foreach ($order as $piece) {
                $target=null;
                foreach ($bins as $i=>$bin) {
                    if ($bin['room']+1e-6<$piece['len']) continue;
                    if ($target===null || ($mode===2 ? $bin['room']>$bins[$target]['room'] : $bin['room']<$bins[$target]['room'])) $target=$i;
                    if ($mode===3) break;
                }
                if ($target===null) {$left[]=$piece;continue;}
                $bins[$target]['cuts'][]=array_diff_key($piece,['pp'=>0]);
                $bins[$target]['room']-=$piece['len']+$kerf;
            }
            $used=[]; $net=0; $loss=0;
            foreach ($bins as $bin) {
                if (!$bin['cuts']) continue;
                $length=array_sum(array_column($bin['cuts'],'len'));
                $free=(int)max(0,floor($bin['room']+1e-6));
                $net+=$length;
                $loss+=$bin['len']-$length-($minimum>0&&$free>=$minimum?$free:0);
                $used[]=['id'=>$bin['id'],'place'=>$bin['place']??null,'len'=>$bin['len'],'pieces'=>$bin['cuts'],'free'=>$free,'used'=>round($length,1)];
            }
            $plan=self::plan($pairsOn?$left:array_map(fn($p)=>array_diff_key($p,['pp'=>0]),$left),
                $whip,$kerf,$trim,$minimum,$paired,$end,$patterns,$rule);
            foreach ($plan['bars'] as $bar) $loss+=($whip-$bar['used']-($bar['remnant']?$bar['free']:0))*$bar['count'];
            $score=[count($plan['oversize']),$plan['whips'],round($loss,4),-$net,count($used)];
            if (!$best || $score<$best['score']) $best=compact('left','used','score','plan','mode');
        }
        return $best;
    }

    public static function plan(array $pieces, float $whip, float $kerf, float $trim, float $remnantMin = 0, bool $paired = false, ?float $trimEnd = null, bool $patterns = true, array $rule = []): array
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
            $r = self::run($one, $whip, $kerf, $trim, $remnantMin, $trimEnd, $patterns, $rule);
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
                // Одна длина может относиться к разным деталям, например к левой и правой стороне.
                if (isset($b['label']) && $b['label'] !== ($a['label'] ?? '')) $a['mateLabel'] = $b['label'];
                $mark = ($a['mark'] ?? '') === ($b['mark'] ?? '') ? ($a['mark'] ?? '') : trim(($a['mark'] ?? '') . ' + ' . ($b['mark'] ?? ''), ' +');
                // У старых заданий оставляем прежние ключи групп на планшете.
                if ($patterns || !array_key_exists('mark', $a)) $a['mark'] = $mark;
                $pairs[] = $a + ['pair' => 2];
            }
            if (count($list) % 2) $singles[] = $list[count($list) - 1];
        }
        $r1 = self::run($pairs, $whip, $kerf, $trim, $remnantMin, $trimEnd, $patterns, $rule);
        $r2 = self::run($singles, $whip, $kerf, $trim, $remnantMin, $trimEnd, $patterns, $rule);
        $bars = [];
        foreach ($r1['bars'] as $b) $bars[] = $b + ['count' => 2];
        foreach ($r2['bars'] as $b) $bars[] = $b + ['count' => 1];
        // Сравниваем реальные карты, включая оба торца и пропилы. При равенстве сохраняем скорость парной резки.
        $whips = 2 * count($r1['bars']) + count($r2['bars']);
        $baseline = $whips + 2 * $r1['pattern_saved'] + $r2['pattern_saved'];
        if (!$forcedPair && $pairs && !$r1['oversize'] && !$r2['oversize']) {
            $single = self::run(array_merge($two, $one), $whip, $kerf, $trim, $remnantMin, $trimEnd, $patterns, $rule);
            $baseline = min($baseline, count($single['bars']) + $single['pattern_saved']);
            if (!$single['oversize'] && count($single['bars']) < $whips) {
                foreach ($single['bars'] as &$bar) $bar['count'] = 1;
                unset($bar);
                $single['pattern_saved'] = $baseline - count($single['bars']);
                return $single + ['whips' => count($single['bars']), 'paired' => false,
                    'saved_whips' => $whips - count($single['bars'])];
            }
        }
        return ['bars' => $bars, 'oversize' => array_merge($r1['oversize'], $r2['oversize']), 'algo' => $r1['algo'] ?: $r2['algo'],
            'whips' => $whips, 'pattern_saved' => $baseline - $whips, 'paired' => (bool)$pairs];
    }

    /** Сравнение после единого отбора со склада. Индекс заказов не попадает в карты станка. */
    public static function batch(array $joint, array $pieces, array $orderByMark, float $whip,
        float $kerf, float $trim, float $minimum, bool $paired, ?float $end, array $rule): array
    {
        if ($joint['oversize']) return $joint;
        $groups = [];
        foreach ($pieces as $piece) {
            $id = $orderByMark[$piece['mark']] ?? null;
            if ($id === null) return $joint;
            $groups[$id][] = $piece;
        }
        if (count($groups) < 2) return $joint;
        $separate = ['bars'=>[], 'whips'=>0, 'paired'=>false, 'oversize'=>[], 'algo'=>'ORDERS', 'pattern_saved'=>0];
        foreach ($groups as $list) {
            $part = self::plan($list, $whip, $kerf, $trim, $minimum, $paired, $end, true, $rule);
            if ($part['oversize']) return $joint;
            $separate['whips'] += $part['whips'];
            $separate['pattern_saved'] += $part['pattern_saved'];
            $separate['paired'] = $separate['paired'] || $part['paired'];
            foreach ($part['bars'] as $bar) $separate['bars'][] = $bar;
        }
        // При равном расходе сохраняем общую карту и парность. Явно заданные пары не разделяем.
        $split = $separate['whips'] < $joint['whips'] && !in_array(2, array_column($pieces, 'pp'));
        $best = $split ? $separate : $joint;
        $best['batch'] = ['orders'=>count($groups), 'separate'=>$separate['whips'], 'joint'=>$joint['whips'],
            'split'=>$split, 'delta'=>$separate['whips'] - $best['whips']];
        return $best;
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
    public static function run(array $pieces, float $whip, float $kerf, float $trim, float $remnantMin = 0, ?float $trimEnd = null, bool $patterns = false, array $rule = []): array
    {
        if (!$pieces) return ['bars' => [], 'oversize' => [], 'algo' => '', 'pattern_saved' => 0];
        $usable = $whip - $trim - ($trimEnd ?? $trim);
        $oversize = array_values(array_filter($pieces, fn($p) => $p['len'] > $usable));
        $fit = array_values(array_filter($pieces, fn($p) => $p['len'] <= $usable));
        usort($fit, fn($p, $q) => $q['len'] <=> $p['len']);

        $best = null;
        foreach (['FFD' => false, 'BFD' => true] as $name => $bestFit) {
            $bars = self::pack($fit, $usable, $kerf, $bestFit);
            $score = self::score($bars, $patterns ? $remnantMin : 0);
            if ($best === null || $score < $best['score']) {
                $best = ['bars' => $bars, 'score' => $score, 'algo' => $name];
            }
        }
        $baseline = count($best['bars']);
        if ($patterns && $baseline > 1 && $fit[0]['len'] != end($fit)['len']) {
            foreach ([4, 8] as $breadth) {
                $bars = self::patterns($fit, $usable, $kerf, $breadth, count($best['bars']));
                if ($bars === null) continue;
                $score = self::score($bars, $remnantMin);
                if ($score < $best['score']) $best = ['bars' => $bars, 'score' => $score, 'algo' => 'PATTERN'];
            }
        }
        if ($rule) {
            $best = self::byRule($best, $fit, $usable, $kerf, $patterns ? $remnantMin : 0, $rule);
            $baseline = max($baseline, count($best['bars']));
        }
        $bars = $best['bars'];
        // Хлысты с большим остатком — в конец: удобнее резать сначала плотные.
        usort($bars, fn($a, $b) => $a['free'] <=> $b['free']);
        foreach ($bars as &$bar) {
            $bar['free'] = round(max(0, $bar['free']) + ($patterns ? 1e-6 : 0));
            $bar['used'] = round(array_sum(array_column($bar['pieces'], 'len')), 1);
            $bar['remnant'] = $remnantMin > 0 && $bar['free'] >= $remnantMin;
        }
        unset($bar);
        return ['bars' => $bars, 'oversize' => $oversize, 'algo' => $best['algo'], 'pattern_saved' => $baseline - count($bars)];
    }

    /** Та же ограниченная подборка, что в client/js/cutPlan.js. В каждом шаблоне
     * закрепляем самую длинную деталь. Ищем до 8 дополнений (не более 128 шагов)
     * и повторяем набор, пока хватает деталей. Для множества разных размеров
     * остаются FFD и BFD. Одинаковые длины берём по порядку вместе с их метками.
     */
    private static function patterns(array $fit, float $usable, float $kerf, int $breadth, int $limit): ?array
    {
        $sizes = $qty = $next = $bars = [];
        foreach ($fit as $i => $piece) {
            $size = $piece['len'] + $kerf;
            if (!$sizes || end($sizes) !== $size) {
                if (count($sizes) === 128) return null;
                $sizes[] = $size;
                $qty[] = 0;
                $next[] = $i;
            }
            $qty[count($qty) - 1]++;
        }
        if (count($sizes) < 2) return null;
        foreach ($sizes as $first => $size) while ($qty[$first]) {
            $steps = 128;
            $gap = INF;
            $best = [];
            $qty[$first]--;
            // Считаем длины с пропилом. После последней детали он может уйти в торцовку.
            self::search($sizes, $qty, $first, $usable + $kerf - $size, $breadth, $steps, [$first], $best, $gap);
            $qty[$first]++;
            foreach ($best as $i) $qty[$i]--;
            // При исчерпании лимита добираем мелкие детали без перебора.
            for ($i = $first; $i < count($sizes); $i++) while ($qty[$i] && $sizes[$i] <= $gap + 1e-6) {
                $gap -= $sizes[$i];
                $qty[$i]--;
                $best[] = $i;
            }
            $counts = array_count_values($best);
            $copies = PHP_INT_MAX;
            foreach ($counts as $i => $n) $copies = min($copies, 1 + intdiv($qty[$i], $n));
            if (count($bars) + $copies > $limit) return null;
            foreach ($counts as $i => $n) $qty[$i] -= ($copies - 1) * $n;
            for ($k = 0; $k < $copies; $k++) {
                $pieces = [];
                foreach ($best as $i) $pieces[] = $fit[$next[$i]++];
                $bars[] = ['pieces' => $pieces, 'free' => $gap - $kerf];
            }
        }
        return $bars;
    }

    private static function search(array $sizes, array &$qty, int $start, float $room, int $breadth,
        int &$steps, array $path, array &$best, float &$gap): void
    {
        if ($room < $gap - 1e-6) { $gap = $room; $best = $path; }
        if (!$steps || count($path) >= 9 || $gap <= 1e-6) return;
        $tried = 0;
        for ($i = $start; $i < count($sizes); $i++) {
            if (!$qty[$i] || $sizes[$i] > $room + 1e-6) continue;
            if (++$tried > $breadth) break;
            $steps--;
            $qty[$i]--;
            self::search($sizes, $qty, $i, $room - $sizes[$i], $breadth, $steps, [...$path, $i], $best, $gap);
            $qty[$i]++;
            if (!$steps || $gap <= 1e-6) return;
        }
    }

    /**
     * Пожелания цеха к карте; пустой массив — обычный раскрой, карты те же, что и раньше.
     * tail_from…tail_to — неудобный остаток: такой длины стараемся не оставлять (число хлыстов от этого не растёт);
     * sizes_max — разных длин на одном хлысте не больше (реже переставлять упор; хлыстов может стать больше).
     */
    public static function rule(array $opt): array
    {
        $rule = [];
        $from = (float)($opt['tail_from'] ?? 0);
        $to = (float)($opt['tail_to'] ?? 0);
        if ($from > 0 || $to > 0) {
            if ($to <= $from) throw new \App\HttpException('Неудобный остаток: «до» должно быть больше «от»', 422);
            $rule = ['tail_from' => max(1.0, $from), 'tail_to' => $to];
        }
        if ((int)($opt['sizes_max'] ?? 0) > 0) $rule['sizes_max'] = (int)$opt['sizes_max'];
        return $rule;
    }

    /** Остаток хлыста попадает в неудобные. */
    private static function badTail(float $free, array $rule): bool
    {
        $f = round(max(0, $free));
        return isset($rule['tail_to']) && $f >= $rule['tail_from'] && $f <= $rule['tail_to'];
    }

    /** Сколько разных длин на хлысте. */
    private static function sizes(array $pieces): int
    {
        return count(array_flip(array_map(fn($p) => (string)round($p['len'], 1), $pieces)));
    }

    /** Лучшая карта с пожеланиями: меньше хлыстов → меньше неудобных остатков → больше деловых. */
    private static function byRule(array $plain, array $fit, float $usable, float $kerf, float $remnantMin, array $rule): array
    {
        $max = $rule['sizes_max'] ?? 0;
        $all = [$plain];
        if ($max) {
            foreach (['FFD' => false, 'BFD' => true] as $name => $bestFit) {
                $all[] = ['bars' => self::packSizes($fit, $usable, $kerf, $bestFit, $max), 'algo' => $name];
            }
        } elseif (isset($rule['tail_to'])) {
            foreach (['FFD' => false, 'BFD' => true] as $name => $bestFit) $all[] = ['bars' => self::pack($fit, $usable, $kerf, $bestFit), 'algo' => $name];
        }
        $best = null;
        foreach ($all as $one) {
            if ($max) foreach ($one['bars'] as $b) if (self::sizes($b['pieces']) > $max) continue 2;
            if (isset($rule['tail_to'])) $one['bars'] = self::moveTails($one['bars'], $kerf, $rule);
            $bad = count(array_filter($one['bars'], fn($b) => self::badTail($b['free'], $rule)));
            [$n, $reusable, $largest] = self::score($one['bars'], $remnantMin);
            $score = [$n, $bad, $reusable, $largest];
            if ($best === null || $score < $best['score']) $best = ['bars' => $one['bars'], 'score' => $score, 'algo' => $one['algo']];
        }
        return $best;
    }

    /** Укладка, где на хлысте не больше $max разных длин. Отрезки — от длинных к коротким. */
    private static function packSizes(array $pieces, float $usable, float $kerf, bool $bestFit, int $max): array
    {
        $bars = $open = [];
        $min = $pieces ? (float)end($pieces)['len'] : 0;
        foreach ($pieces as $p) {
            $len = $p['len'];
            $key = (string)round($len, 1);
            $target = null;
            foreach ($open as $i => $_) {
                if ($bars[$i]['free'] + 1e-6 < $len || (!isset($bars[$i]['keys'][$key]) && count($bars[$i]['keys']) >= $max)) continue;
                if ($target === null || $bars[$i]['free'] < $bars[$target]['free']) $target = $i;
                if (!$bestFit) break;
            }
            if ($target === null) {
                $target = count($bars);
                $bars[] = ['pieces' => [], 'free' => $usable, 'keys' => []];
                $open[$target] = true;
            }
            $bars[$target]['pieces'][] = $p;
            $bars[$target]['keys'][$key] = true;
            $bars[$target]['free'] -= $len + $kerf;
            if ($bars[$target]['free'] + 1e-6 < $min) unset($open[$target]);
        }
        return array_map(fn($b) => ['pieces' => $b['pieces'], 'free' => $b['free']], $bars);
    }

    /**
     * Убрать неудобные остатки: переложить отрезок на другой хлыст, взять с другого или поменять местами.
     * Ход берём, только если у обоих хлыстов остаток станет удобным. Число ходов ограничено.
     */
    private static function moveTails(array $bars, float $kerf, array $rule): array
    {
        $max = $rule['sizes_max'] ?? 0;
        $steps = 60000;
        // По одному отрезку каждой длины: одинаковые дают тот же ход
        $kinds = static function (array $bar): array {
            $out = [null => null];
            foreach ($bar['pieces'] as $i => $p) $out[(string)round($p['len'], 1)] ??= $i;
            return $out;
        };
        $n = count($bars);
        for ($b = 0; $b < $n; $b++) {
            if (!$bars[$b]['pieces'] || !self::badTail($bars[$b]['free'], $rule)) continue;
            for ($t = 0; $t < $n; $t++) {
                if ($t === $b || !$bars[$t]['pieces']) continue;
                $theirs = $kinds($bars[$t]);
                foreach ($kinds($bars[$b]) as $i) foreach ($theirs as $j) {
                    if ($i === null && $j === null) continue;
                    if (--$steps < 0) break 4;
                    $p = $i === null ? null : $bars[$b]['pieces'][$i];
                    $q = $j === null ? null : $bars[$t]['pieces'][$j];
                    $size = fn($x) => $x ? $x['len'] + $kerf : 0.0;
                    $fb = $bars[$b]['free'] + $size($p) - $size($q);
                    $ft = $bars[$t]['free'] + $size($q) - $size($p);
                    if ($fb < -$kerf - 1e-6 || $ft < -$kerf - 1e-6 || self::badTail($fb, $rule) || self::badTail($ft, $rule)) continue;
                    $nb = $bars[$b]['pieces'];
                    $nt = $bars[$t]['pieces'];
                    if ($p) unset($nb[$i]);
                    if ($q) unset($nt[$j]);
                    if ($q) $nb[] = $q;
                    if ($p) $nt[] = $p;
                    if ($max && (self::sizes($nb) > $max || self::sizes($nt) > $max)) continue;
                    foreach ([$b => [$nb, $fb], $t => [$nt, $ft]] as $k => [$list, $free]) {
                        usort($list, fn($x, $y) => $y['len'] <=> $x['len']);
                        $bars[$k] = ['pieces' => $list, 'free' => $free];
                    }
                    continue 4;
                }
            }
        }
        return array_values(array_filter($bars, fn($x) => $x['pieces']));
    }

    private static function score(array $bars, float $remnantMin): array
    {
        $reusable = $largest = 0;
        foreach ($bars as $bar) {
            $free = round(max(0, $bar['free']) + 1e-6);
            if ($remnantMin > 0 && $free >= $remnantMin) $reusable += $free;
            $largest = max($largest, $bar['free']);
        }
        return [count($bars), -$reusable, -$largest];
    }

    /**
     * Укладка отрезков (от длинных к коротким) в хлысты: «первый подходящий» или «самый плотный».
     * Результат тот же, что у простого перебора хлыстов, но без перебора: на объектном заказе (тысячи одинаковых
     * отрезков одного артикула) перебор рос квадратично и держал «Снабжение» и «Раскрой» десятки секунд.
     * «Первый подходящий» — дерево отрезков по хлыстам (в узле наибольшее «свободно» поддерева),
     * «самый плотный» — отсортированный список разных значений «свободно», у каждого — очередь номеров хлыстов.
     */
    private static function pack(array $pieces, float $usable, float $kerf, bool $bestFit): array
    {
        $bars = [];
        $free = [];  // свободно в хлысте (те же вычитания, что и раньше — результат тот же до бита)
        $n = count($pieces);
        if (!$n) return [];
        // Отрезки идут от длинных к коротким: самый короткий — последний; хлыст, куда не влезает и он, больше не проверяется
        $min = (float)end($pieces)['len'];
        $size = 1;
        $tree = $vals = $heaps = [];
        if (!$bestFit) {
            while ($size < $n) $size <<= 1;
            $tree = array_fill(0, 2 * $size, -INF); // лист — «свободно + допуск» хлыста; закрытый или ещё не начатый — −∞
        }
        foreach ($pieces as $p) {
            // Отрезок влезает, если свободно не меньше его длины; пропил вычитается после реза
            // (у последнего отрезка в торце хлыста пропил не нужен — остаток просто станет ≤ 0).
            $len = $p['len'];
            $need = $len + $kerf;
            $target = null;
            if (!$bestFit) {
                if (!($tree[1] < $len)) { // первый по порядку хлыст, куда отрезок влезает
                    $i = 1;
                    while ($i < $size) { $i <<= 1; if ($tree[$i] < $len) $i++; }
                    $target = $i - $size;
                }
            } else {
                $lo = 0; $hi = count($vals); // наименьшее «свободно», куда отрезок влезает; при равенстве — хлыст с меньшим номером
                while ($lo < $hi) { $mid = ($lo + $hi) >> 1; if ($vals[$mid] + 1e-6 < $len) $lo = $mid + 1; else $hi = $mid; }
                if ($lo < count($vals)) {
                    $target = $heaps[$lo]->extract();
                    if ($heaps[$lo]->isEmpty()) { array_splice($vals, $lo, 1); array_splice($heaps, $lo, 1); }
                }
            }
            if ($target === null) {
                $target = count($bars);
                $bars[] = ['pieces' => [$p], 'free' => 0];
                $free[$target] = $usable - $need;
            } else {
                $bars[$target]['pieces'][] = $p;
                $free[$target] -= $need;
            }
            $f = $free[$target];
            $open = !($f + 1e-6 < $min); // не влезает и самый короткий — хлыст закрыт
            if (!$bestFit) {
                $i = $target + $size;
                $tree[$i] = $open ? $f + 1e-6 : -INF;
                for ($i >>= 1; $i >= 1; $i >>= 1) {
                    $m = max($tree[2 * $i], $tree[2 * $i + 1]);
                    if ($tree[$i] === $m) break;
                    $tree[$i] = $m;
                }
            } elseif ($open) {
                $lo = 0; $hi = count($vals);
                while ($lo < $hi) { $mid = ($lo + $hi) >> 1; if ($vals[$mid] < $f) $lo = $mid + 1; else $hi = $mid; }
                if ($lo < count($vals) && $vals[$lo] == $f) $heaps[$lo]->insert($target);
                else {
                    $h = new \SplMinHeap();
                    $h->insert($target);
                    array_splice($vals, $lo, 0, [$f]);
                    array_splice($heaps, $lo, 0, [$h]);
                }
            }
        }
        foreach ($bars as $i => &$bar) $bar['free'] = $free[$i];
        unset($bar);
        return $bars;
    }
}
