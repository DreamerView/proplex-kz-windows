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
$door=['sash'=>'door_out_r','inner'=>['split'=>'h','sizes'=>[0,593],'children'=>[$fixed,$fixed]]];
$r=door75(['split'=>'h','sizes'=>[300,2000],'children'=>[
 ['split'=>'v','sizes'=>[925,925],'children'=>[$fixed,$fixed]],
 ['split'=>'v','sizes'=>[475,900,475],'children'=>[$side,$door,$side]]
]]);
$cells=$r['geometry']['cells'];
$c=$cells[4];
echo json_encode([$c['light'],$c['sash']['w'],$c['sash']['h'],$c['inner_mullions'],array_keys($r['cuts']),array_keys(reset($r['cuts']))],JSON_UNESCAPED_UNICODE)."\n";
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
echo json_encode($issues,JSON_UNESCAPED_UNICODE)."\n";
