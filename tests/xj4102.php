<?php
namespace App\Calc;
define('TEST_67',true);
require __DIR__.'/alhause92.php';
function runDoor($id,$bottom=750,$width=900,$height=2000,$out=true){
    $catalog=new Catalog($id,false);
    $catalog->g['thickness']=$id===7?24:32;
    $catalog->g['formula']=$id===7?'4-16-4':'4-10-4-10-4';
    $catalog->g['weight_m2']=$id===7?20:30;
    if ($id===7) {
        // XJ-65K05, migration 119
        foreach ($catalog->roles['addon'] as $a) if ($a['sku']==='XJ-65K05-1.4') {
            $a['sku']='XJ-65K05'; $a['weight_kg_m']=1.106; $a['id']=7890;
            $catalog->roles['addon'][]=$catalog->a[7890]=$a;
        }
    }
    $fixed=['sash'=>'fixed'];
    $side=['split'=>'h','sizes'=>[0,$bottom],'children'=>[$fixed,$fixed]];
    $door=['sash'=>$out?'door_out_r':'door_in_r','inner'=>['split'=>'h','sizes'=>[0,$bottom-110],'children'=>[$fixed,$fixed]]];
    $root=['split'=>'h','sizes'=>[300,0],'children'=>[
        ['split'=>'v','sizes'=>[0,($width+950)/2],'children'=>[$fixed,$fixed]],
        ['split'=>'v','sizes'=>[475,$width,475],'children'=>[$side,$door,$side]]
    ]];
    $c=['width'=>$width+950,'height'=>$height+300,'quantity'=>1,'system_id'=>$id,'glass_id'=>1,'root'=>$root,'extras'=>['threshold'=>'alu']];
    return (new Engine($catalog))->calculate($c);
}
function cuts4102($r) {
    $out=[];
    foreach ($r['cuts'] as $bar) foreach ($bar['list'] as $p) $out[$bar['sku']][]=[$p['len'],$p['angle']];
    return $out;
}
function must4102($ok,$label){if(!$ok)throw new \Exception($label);}
// Размеры и углы, нормализованные по каждой строке раскроя RasKon 4102.
$expected=json_decode('{"10":[[754,90]],"22":[[1983,90],[1983,90],[1772,90],[673,90],[419,90],[419,90],[244,90]],"24":[[1942,45],[1942,45],[814,45],[814,45]],"27":[[1167,90],[1167,90],[1167,90],[1167,90],[1070,90],[195,90],[663,90],[663,90],[645,90],[645,90],[645,90],[645,90],[598,90],[598,90],[409,90],[195,90],[195,90],[1070,90],[859,90],[859,90],[859,90],[859,90],[663,90],[663,90],[409,90],[409,90],[409,90],[409,90],[409,90],[409,90],[409,90],[195,90]],"09":[[799,90]],"05":[[1978,"90/45"],[1978,"45/90"],[856,45]],"01":[[2300,"90/45"],[2300,"45/90"],[419,90],[419,90],[1850,45]]}',true);
$r=runDoor(7);
$actual=cuts4102($r);
foreach($expected as $tag=>$cuts){
    $sku='XJ-65K'.$tag;
    $made=$actual[$sku]??[];
    sort($made);sort($cuts);
    must4102($made==$cuts,$sku.' '.json_encode($made));
}
must4102(count($actual)===7,'Unexpected profile');
$net=array_column($r['bom'],'net','sku');
must4102(!isset($net['XJ-65K02-LJ1']) && !isset($net['XJ-65K02-LJ2']),'K22 screw fixing');
must4102($net['MCJM045']==0.132 && $net['KDJM141']==0.057,'corners');
foreach([7,12] as $id){
    $sku=$id===7?'XJ-65K':'XJ-75K';
    foreach ([[900,2000,750],[1000,2100,700],[860,2050,680]] as [$w,$h,$b]){
        $r=runDoor($id,$b,$w,$h);
        $report=$r['alu_review']['reverse'];
        must4102(count($report)===3 && !in_array(false,array_column($report,'ok'),true),'reverse geometry');
        $cell=$r['geometry']['cells'][4];
        must4102($cell['inner_mullions'][0]['y1']==300+$h-$b,'level');
        $cuts=cuts4102($r);
        foreach(['05'=>[$w-44,$h-22,$h-22],'24'=>[$w-86,$w-86,$h-58,$h-58],'09'=>[$w-101],'10'=>[$w-146]] as $tag=>$wanted){
            $list=array_column($cuts[$tag==10?'XJ-65K10':$sku.$tag],0);
            sort($list);must4102($list==$wanted,$sku.$tag);
        }
    }
    must4102(!isset(cuts4102(runDoor($id,750,900,2000,false))[$sku.'05']),'inward opening');
}
if ($issues) throw new \Exception(implode("\n",array_keys($issues)));
echo "4102 OK: 53 cuts, 7 profiles\n";
