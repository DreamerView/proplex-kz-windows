<?php
namespace App\Calc;
if (PHP_SAPI!=='cli') exit;
ob_start();
require ($argv[1]??dirname(__DIR__)).'/tests/pvc.php';
ob_end_clean();
class ControlCatalog extends Catalog {
    function __call($k,$a){
        $v=parent::__call($k,$a);
        return $k==='hardware' ? $v+['price_turn'=>6000,'price_mid_lock'=>500] : $v;
    }
}
$rows=[];
foreach ($j['systems'] as $id=>$sys) {
    for ($i=0;$i<10;$i++) {
        $cat=new ControlCatalog($id,false);
        $cat->g['thickness']=$cat->g['thickness_mm']=24;
        $cat->g['formula']='4-16-4'; $cat->g['price_m2']=11500;
        $fixed=['sash'=>'fixed'];
        $leaf=['sash'=>$i%2?'turn_r':'tilt_turn_l'];
        $w=700+$i*16;
        $height=1140+45*$i;
        $parts=match(intdiv($i,2)){
            0=>[$fixed],1=>[$leaf],2=>[$leaf,$fixed],3=>[$fixed,$leaf],4=>[$fixed,$leaf,$fixed]
        };
        $root=count($parts)===1?$parts[0]:['split'=>'v','sizes'=>array_fill(0,count($parts),$w),'children'=>$parts];
        $c=['system_id'=>$id,'width'=>$w*count($parts),'height'=>$height,'quantity'=>1+$i%3,'root'=>$root,
            'glass_id'=>1,'hardware_id'=>1,'color_id'=>1,'extras'=>[]];
        $v=(new Engine($cat))->calculate($c);
        if (count($v['geometry']['cells'])!==count($parts)) throw new \Exception('fields');
        $rows[]=['name'=>$sys['system']['code'].'-'.$i]+array_intersect_key($v,array_flip(['cuts','joints','totals','bom']));
    }
}
if ($issues) throw new \Exception(json_encode($issues));
echo json_encode($rows,JSON_THROW_ON_ERROR);
