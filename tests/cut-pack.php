<?php
// Укладка отрезков в хлысты (CutOptimizer::pack): быстрый вариант обязан давать тот же результат, что простой перебор.
// Запуск: php tests/cut-pack.php — база не нужна.
namespace App;
if (PHP_SAPI !== 'cli') exit;
class Database { static function pdo() { throw new \RuntimeException('база в этой проверке не используется'); } static function table($s) { return $s; } }
require dirname(__DIR__) . '/server/Calc/CutOptimizer.php';
use App\Calc\CutOptimizer;

/** Прежний перебор: по открытым хлыстам по порядку — эталон. */
function reference(array $pieces, float $usable, float $kerf, bool $bestFit): array
{
    $bars = []; $free = []; $open = [];
    $min = $pieces ? (float)end($pieces)['len'] : 0.0;
    foreach ($pieces as $p) {
        $need = $p['len'] + $kerf;
        $target = null;
        foreach ($open as $i => $_) {
            if ($free[$i] + 1e-6 < $p['len']) continue;
            if (!$bestFit) { $target = $i; break; }
            if ($target === null || $free[$i] < $free[$target]) $target = $i;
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

$pack = new \ReflectionMethod(CutOptimizer::class, 'pack');
mt_srand(20261224);
$cases = 0; $total = 0;
$kinds = [
    'разные длины' => fn() => mt_rand(150, 6400) + mt_rand(0, 9) / 10,
    'мало разных длин' => fn() => [412.5, 655, 655.3, 890, 1210.7, 1400, 2333.3, 3100][mt_rand(0, 7)],
    'короткие' => fn() => mt_rand(60, 900),
    'почти хлыст' => fn() => mt_rand(0, 3) ? mt_rand(3000, 6490) : mt_rand(40, 300),
    'дроби' => fn() => round(mt_rand(1000, 64000) / 7, 1),
];
foreach ($kinds as $name => $gen) {
    for ($k = 0; $k < 400; $k++) {
        $n = [1, 2, 3, 7, 25, 120, 600][mt_rand(0, 6)];
        $usable = [6500.0, 6000.0, 6440.0, 5800.5][mt_rand(0, 3)];
        $kerf = [0.0, 3.0, 4.0, 4.5][mt_rand(0, 3)];
        $pieces = [];
        for ($i = 0; $i < $n; $i++) { $len = min($gen(), $usable); $pieces[] = ['len' => $len, 'label' => "p$i", 'angle' => 45]; }
        usort($pieces, fn($p, $q) => $q['len'] <=> $p['len']);
        foreach ([false, true] as $best) {
            $a = reference($pieces, $usable, $kerf, $best);
            $b = $pack->invoke(null, $pieces, $usable, $kerf, $best);
            if ($a !== $b) { echo "FAIL $name: n=$n usable=$usable kerf=$kerf best=" . (int)$best . "\n"; exit(1); }
            $cases++; $total += $n;
        }
    }
}
echo "pack equals reference: $cases cases, $total pieces OK\n";

// Объектный заказ: 60 000 отрезков одного артикула — секунды, а не минуты
$pieces = [];
foreach ([[1400, 16000], [1300, 16000], [655.5, 14000], [420, 14000]] as [$len, $cnt]) for ($i = 0; $i < $cnt; $i++) $pieces[] = ['len' => (float)$len, 'label' => 'x', 'angle' => 45];
$t = microtime(true);
$r = CutOptimizer::plan($pieces, 6500, 4, 10, 300, true);
$ms = (microtime(true) - $t) * 1000;
if (!$r['bars'] || $r['oversize']) { echo "FAIL big plan\n"; exit(1); }
if ($ms > 20000) { echo "FAIL big plan slow: " . round($ms) . " ms\n"; exit(1); }
printf("big plan: %d pieces, %d whips, %.0f ms OK\n", count($pieces), $r['whips'], $ms);
echo "ALL DONE\n";
