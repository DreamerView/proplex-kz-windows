<?php
declare(strict_types=1);
namespace App;
if(PHP_SAPI!=='cli') exit;
require __DIR__.'/../server/Http.php';
require __DIR__.'/../server/LiveSnapshot.php';
$check=new \ReflectionMethod(LiveSnapshot::class,'check');
$base=['format'=>1,'view'=>['measures'=>false],'geometry'=>['width'=>2100,'height'=>1320]];
$check->invoke(null,$base);
foreach(['Заказ № 0042 · Окно кухни','Клиент – терраса 2,5 × 3 м',str_repeat('Ж',64)] as $name)
    $check->invoke(null,$base+['caption'=>$name]);
foreach([['caption'=>str_repeat('a',65)],['caption'=>['client_name'=>'hidden']],['caption'=>42],
         ['caption'=>"</script>"],['caption'=>"строка\n2"],['phone'=>'1234'],['geometry'=>['caption'=>'x']]] as $bad){
    try{$check->invoke(null,$bad+$base);throw new \Exception('Bad public input accepted');}
    catch(HttpException $e){if($e->status!==422) throw $e;}
}
$model=['format'=>1,'geometry'=>['width'=>1600,'height'=>2150,'cells'=>[['path'=>'0','type'=>'fixed']]],
    'view'=>['side'=>'in','scenery'=>'garden','pose'=>[0,0,1]],'profile'=>'PROPLEX 58','finish'=>'Тёмный дуб'];
$pack=new \ReflectionMethod(LiveSnapshot::class,'checkPack');
$pack->invoke(null,$model);
$batch=['format'=>2,'start'=>1,'items'=>[$model,$model]];
$pack->invoke(null,$batch);
foreach ([['start'=>3],['items'=>[$model,$model+['client_id'=>25]]],['phone'=>'secret'],['items'=>[$model,['format'=>2]]],
          ['items'=>[$model,array_replace($model,['finish'=>'<img>'])]]] as $invalid) {
    try { $pack->invoke(null,$invalid+$batch); throw new \Exception('Invalid collection accepted'); }
    catch(HttpException $e) { if($e->status!==422)throw $e; }
}
echo "Live collection format and privacy OK\n";
echo "Shared caption and existing snapshot validation OK\n";
