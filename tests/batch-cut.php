<?php
declare(strict_types=1);
require __DIR__.'/../server/Calc/CutOptimizer.php';
require __DIR__.'/../server/Controllers/ProductionController.php';
use App\Calc\CutOptimizer as C;
use App\Controllers\ProductionController;
function verify(bool $ok): void { if (!$ok) throw new RuntimeException('batch check failed'); }
function compareCuts(array $a, array $b, array $opt=[], bool $forced=false): array {
    $p=[];
    foreach (['A'=>$a,'B'=>$b] as $m=>$list) foreach ($list as $len) {
        $p[]=['len'=>$len,'mark'=>$m,'angle'=>45]+($forced?['pp'=>2]:[]);
    }
    $rule=C::rule($opt);
    $joint=C::plan($p,6000,4,10,500,true,5,true,$rule);
    $r=C::batch($joint,$p,['A'=>7,'B'=>9],6000,4,10,500,true,5,$rule);
    if ($joint['oversize'] || !$a || !$b) {verify($joint===$r);return $r;}
    verify($r['whips']<= $joint['whips'] && ($forced || $r['whips'] <= $r['batch']['separate']));
    $marks=[];
    foreach ($r['bars'] as $bar) {
        verify(array_sum(array_column($bar['pieces'],'len'))+4*(count($bar['pieces'])-1)<=5985);
        if (!empty($opt['sizes_max'])) verify(count(array_unique(array_column($bar['pieces'],'len'))) <= $opt['sizes_max']);
        foreach ($bar['pieces'] as $x) {
            $ids=explode(' + ',$x['mark']);
            for ($i=0;$i<$bar['count'];$i++) $marks[]=($ids[$i]??$ids[0]).$x['len'];
        }
    }
    $all=array_map(fn($x)=>$x['mark'].$x['len'],$p);
    sort($marks);sort($all);verify($all===$marks);
    return $r;
}
verify(compareCuts([3900],[2000])['batch']['delta']===1);
compareCuts([6001],[1000]);
compareCuts([],[3000]);
compareCuts([2500],[2500],[],true);
$a=[1400,300,1900,900,900,3700,3200,900];$b=[3400,3500,600,2600,400,3400,2500,3200];
verify(compareCuts($a,$b,['sizes_max'=>2])['batch']['split']);
verify(!compareCuts($a,$b,['sizes_max'=>2],true)['batch']['split']);
mt_srand(348);
for ($i=0;$i<300;$i++) {
    $list=fn()=>array_map(fn()=>mt_rand(2,58)*100,range(1,mt_rand(1,15)));
    compareCuts($list(),$list(),['sizes_max'=>$i%4],$i%5===0);
}
$merge=new ReflectionMethod(ProductionController::class,'mergeJobOptions');
verify($merge->invoke(null,['batch_cut'=>true],[],null)===['batch_cut'=>true]);
verify($merge->invoke(null,[],[],null)===[]);
echo "Batch cutting checks OK, including 300 random maps\n";

// A shared SKU spread over 100 orders. Verify every original mark after joint/pair packing.
$pieces=$ids=[];
for ($i=0;$i<60000;$i++) {
    $mark='M'.$i;
    $ids[$mark]=intdiv($i,600);
    $pieces[]=['mark'=>$mark,'len'=>[1400,1300,655.5,420][$i%4],'angle'=>45];
}
$start=hrtime(true);
$joint=C::plan($pieces,6500,4,10,300,true);
$big=C::batch($joint,$pieces,$ids,6500,4,10,300,true,null,[]);
$elapsed=(hrtime(true)-$start)/1e6;
verify(!$big['oversize']&&$big['batch']['orders']===100&&$big['batch']['delta']>=0);
foreach ($big['bars'] as $bar) foreach ($bar['pieces'] as $x) {
    $marks=explode(' + ',$x['mark']);
    verify(count($marks)===$bar['count']);
    foreach ($marks as $id) {
        verify(isset($ids[$id]));
        unset($ids[$id]);
    }
}
verify(!$ids);
printf("100 orders, 60000 cuts, %d bars, %.1f ms, no missing marks\n",$big['whips'],$elapsed);
