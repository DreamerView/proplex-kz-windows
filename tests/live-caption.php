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
echo "Shared caption and existing snapshot validation OK\n";
