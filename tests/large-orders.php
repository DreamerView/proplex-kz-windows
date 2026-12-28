<?php
namespace App\Calc;
if (PHP_SAPI!=='cli') exit;
ob_start();
require __DIR__.'/pvc.php';
ob_end_clean();
$out=[];
foreach ($j['systems'] as $id=>$s) {
    for ($i=0;$i<100;$i++) {
        $cat=new Catalog($id,false);
        $cat->g['thickness']=$cat->g['thickness_mm']=24;
        $cat->g['formula']='4-16-4';
        $cat->g['price_m2']=11500;
        $config=['system_id'=>$id,'width'=>1400+$i,'height'=>1400+($i%20)*10,'quantity'=>1,
            'root'=>['split'=>'v','sizes'=>[700,700+$i],'children'=>[['sash'=>'tilt_turn_l'],['sash'=>'fixed']]],
            'glass_id'=>1,'hardware_id'=>1,'color_id'=>1,'extras'=>[]];
        $r=(new Engine($cat))->calculate($config);
        $out[]=['case'=>[$id,$config['width'],$config['height']]]+array_intersect_key($r,array_flip(['geometry','cuts','totals','bom','release_check','engineering','hardware_review']));
    }
}
if ($issues || count($out)!==500) throw new \RuntimeException('PVC fixture failed');
echo json_encode($out,JSON_THROW_ON_ERROR);
