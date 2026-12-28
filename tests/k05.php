<?php
namespace App\Calc;
define('TEST_67',true);
require __DIR__.'/alhause92.php';
function door75($root, $variant=false) {
    $c=['width'=>1850,'height'=>2300,'quantity'=>1,'system_id'=>12,'glass_id'=>1,'root'=>$root,'extras'=>['threshold'=>'alu']];
    if($variant)$c['extras']['ah_variant']='AH-XJ75K-D';
    return (new Engine(new Catalog(12,false)))->calculate($c);
}
function check75($v,$message){if(!$v)throw new \Exception($message);}
$fixed=['sash'=>'fixed'];
$side=['split'=>'h','sizes'=>[1300,700],'children'=>[$fixed,$fixed]];
$door=['sash'=>'door_out_r','inner'=>['split'=>'h','sizes'=>[0,590],'children'=>[$fixed,$fixed]]];
$r=door75(['split'=>'h','sizes'=>[300,2000],'children'=>[
 ['split'=>'v','sizes'=>[925,925],'children'=>[$fixed,$fixed]],
 ['split'=>'v','sizes'=>[475,900,475],'children'=>[$side,$door,$side]]
]]);
$cells=$r['geometry']['cells'];
$c=$cells[4];
function reverseCuts($r){
    $pieces=array_column($r['cuts'],'list','sku')['XJ-75K05'];
    $lengths=array_column($pieces,'len');
    sort($lengths);
    return $lengths;
}
check75(reverseCuts($r)==[856,1978,1978],'K05 lengths');
check75(round($c['sash']['w'],1)==814 && round($c['sash']['h'],1)==1942,'K24');
check75($c['inner_mullions'][0]['y1']==1600,'700 above floor');
check75(array_sum(array_map(fn($a)=>count($a['parts']),$cells))===8,'glass');
check75(count(array_filter(array_column($cells,'reverse')))===1,'reverse');
check75(!array_filter(array_column($cells,'bead_out')),'fixed beads');
$skus=array_column($r['bom'],'sku');
foreach(['XJ-75K05','KDJM141','XJ-75K24'] as $sku)check75(in_array($sku,$skus),$sku);
check75(!in_array('XJ-75K05-1.4',$skus),'suffix');
foreach([door75(['sash'=>'door_in_r']),door75(['sash'=>'door_out_r'],true)] as $other)
 check75(!in_array('XJ-75K05',array_column($other['bom'],'sku')),'unrelated');
$pair=door75(['split'=>'v','sizes'=>[925,925],'children'=>[['sash'=>'door_out_l'],['sash'=>'door_out_r']],'shtulp'=>true]);
check75(count(array_column($pair['geometry']['cells'],'reverse'))===2,'pair');
check75(reverseCuts($pair)==[1722,2216,2216],'shared header');
if ($issues) throw new \Exception(implode("\n",array_keys($issues)));
foreach([$pair,$r] as $test) {
    $rows=$test['alu_review']['reverse'];
    check75(count($rows)>=2 && !in_array(false,array_column($rows,'ok'),true),'reverse checks');
    foreach($test['cuts'] as &$bar)if($bar['sku']==='XJ-75K05')$bar['list'][0]['angle']='45/90';
    unset($bar);
    $report=AluReview::inspect($test,'AH-XJ75K-D');
    check75(in_array(false,array_column($report['reverse'],'ok'),true),'wrong end');
}
echo "K05 OK\n";
