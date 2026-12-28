<?php
namespace App\Calc;
require __DIR__.'/../server/Calc/ReleaseCheck.php';
$base=['geometry'=>['material'=>'pvc']];
foreach ([
 ['engineering'=>['leaves'=>[['n'=>1,'w'=>900,'h'=>1200,'kg'=>91,'hardware_kg'=>90]]]],
 ['engineering'=>['leaves'=>[['n'=>2,'w'=>900,'h'=>1200,'max_w'=>895]]]],
 ['engineering'=>['reinforcement'=>[['sku'=>'S','fit'=>false]]]],
 ['cuts'=>[['sku'=>'X','whip'=>6000,'trim'=>10,'list'=>[['len'=>5981]]]]],
 ['warnings'=>['Заполнение не входит в диапазон системы']],
 ['cuts'=>[['sku'=>'','name'=>'Frame']]]
] as $case) if (!ReleaseCheck::inspect($base+$case)['stop']) throw new \Exception('Missing stop');
$r=ReleaseCheck::inspect($base+['no_price'=>['ABC'],'warnings'=>['test','test']]);
if ($r['stop']||count($r['review'])!==2) throw new \Exception('Review failed');
echo "Release limits, catalog and review OK\n";
