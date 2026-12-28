<?php
namespace App\Calc;
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/../server/Calc/CutOptimizer.php';
function trial($lengths,$bins,$kerf=4,$trim=10){
    $parts=[]; $stock=[];
    foreach($lengths as $i=>$len)$parts[]=['len'=>$len,'mark'=>$i,'label'=>'A','angle'=>90];
    foreach($bins as $i=>$len)$stock[]=['id'=>$i+1,'len'=>$len,'place'=>'A'];
    $r=CutOptimizer::fromStock($parts,$stock,6000,$kerf,$trim,300,false,$trim,true,true);
    $all=$r['left'];
    foreach($r['used'] as $x){
        $need=array_sum(array_column($x['pieces'],'len'))+$trim+(count($x['pieces'])-1)*$kerf;
        if($need>$x['len']+1e-6 || $x['free']>max(0,$x['len']-$need-$kerf)+1e-6)throw new \Exception('overflow');
        array_push($all,...$x['pieces']);
    }
    $idx=array_column($all,'mark');sort($idx);
    if($idx!==array_keys($lengths))throw new \Exception('missing or duplicate piece');
    return $r;
}
if(trial([1000.6],[1515])['used'][0]['free']!==500)throw new \Exception('tail');
if(trial([1000,1000],[2013])['plan']['whips']!==1)throw new \Exception('kerf');
if(trial([1000,1000],[2014])['plan']['whips']!==0)throw new \Exception('fit');
$saved=trial([3500,2400,2300,2100],[4414]);
if($saved['plan']['whips']!==1 || count($saved['used'][0]['pieces'])!==2)throw new \Exception('new stock count');
mt_srand(334);
for($i=0;$i<160;$i++)trial(array_map(fn()=>mt_rand(10,5500),range(1,12)),[1200,2400,3500,4000]);
echo "Stock coverage and trims OK\n";
