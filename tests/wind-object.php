<?php
namespace App\Calc;
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/wind-options.php';
class ZoneCatalog extends WindCatalog {
    function settings(){return ['static_wind_zone'=>'3','static_height_m'=>10]+parent::settings();}
}
$z=new ZoneCatalog($id,false);
$z->roles=$cat->roles;$z->g=$cat->g;
$values=[];
foreach ([10,30] as $v) {
    $e=new Engine($z);
    $r=$e->calculate($c+['wind_height_m'=>$v]);
    $values[]=$r['engineering']['wind']['pressure'];
    if (empty($e->windOptions(false)['sets'])) throw new \Exception('no variants');
}
if ($values[0]<=0||$values[1]<=$values[0]) throw new \Exception('height');
echo "Height and options OK\n";
