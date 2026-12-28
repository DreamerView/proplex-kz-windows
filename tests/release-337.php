<?php
namespace App\Calc;
if(PHP_SAPI!=='cli')exit;
// Use the same CLI fixture for the current checkout and an optional reference checkout.
$root=$argv[1]??dirname(__DIR__);
ob_start();
require $root.'/tests/pvc.php';
ob_end_clean();
// Synthetic turn and mid-lock prices for the tall test sash, absent from the shared stub.
class Release337Catalog extends Catalog {
    function __call($k,$a){
        $v=parent::__call($k,$a);
        return $k==='hardware' ? $v+['price_turn'=>6000,'price_mid_lock'=>500] : $v;
    }
}
$out=[];
foreach($j['systems'] as $id=>$s){
    $n=count($out);
    foreach([
        [950+$n*10,1250,['sash'=>'fixed']],
        [1400,1400+$n*5,['split'=>'v','sizes'=>[700,700],'children'=>[['sash'=>'tilt_turn_l'],['sash'=>'fixed']]]],
        [2600,2100,['split'=>'v','sizes'=>[850,900,850],'children'=>[['sash'=>'fixed'],['sash'=>'turn_r'],['sash'=>'fixed']]]]
    ] as [$w,$h,$node]){
        $cat=new Release337Catalog($id,false);
        $cat->g['thickness']=$cat->g['thickness_mm']=24;
        $cat->g['formula']='4-16-4';
        $cat->g['price_m2']=11500;
        $config=['system_id'=>$id,'width'=>$w,'height'=>$h,'quantity'=>1,'root'=>$node,'glass_id'=>1,'hardware_id'=>1,'color_id'=>1,'extras'=>[]];
        $engine=new Engine($cat);
        $result=$engine->calculate($config);
        $out[]=['case'=>$s['system']['code'].' '.$w.'x'.$h]+array_intersect_key($result,array_flip(['bom','cuts','joints','totals']));
    }
}
if($issues)throw new \Exception(json_encode($issues,JSON_UNESCAPED_UNICODE));
echo json_encode($out,JSON_THROW_ON_ERROR);
