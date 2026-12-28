<?php
namespace App\Calc;
require __DIR__.'/wind-options.php';
$list=$r['engineering']['reinforcement'];
$bars=array_values(array_filter($list,fn($a)=>$a['bar']));
if(count($list)!==9 || count($bars)!==1 || $bars[0]['bar']!==1 || $bars[0]['j']!=0.1 || !$bars[0]['fit'])throw new \Exception(json_encode($list));
foreach($list as $x)if(!$x['profile']||$x['length']<100||$x['length']>$x['span']||isset($x['price'])) throw new \Exception('piece');
echo "PVC steel: 9 pieces OK\n";
