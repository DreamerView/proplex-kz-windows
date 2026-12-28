<?php
namespace App\Calc;
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/../server/Calc/Catalog.php';
$c=new Catalog;
$cache=new \ReflectionProperty(Catalog::class,'cache');
$set=fn($data)=>$cache->setValue($c,['articles|active = 1 AND system_id IS NULL'=>$data]);
$a=['role'=>'sill','unit'=>'м²','system_id'=>null,'name'=>'Подоконник Crystallit Антрацит','price'=>123,'id'=>1];
$set([$a,array_replace($a,['id'=>2,'name'=>'ПВХ'])]);
if(count(Catalog::SILL_DECORS)!==30 || $c->generalArticle('sill')['id']!==2)throw new \Exception('standard');
foreach(Catalog::SILL_DECORS as $d=>$v){
 $f=$c->crystallit($d);
 if(!preg_match('/^#[a-f0-9]{6}$/',$f['hex']) || (!!$f['article'])!==($d==='Антрацит'))throw new \Exception($d);
}
foreach([[],[$a,$a],[array_replace($a,['price'=>0])],[array_replace($a,['unit'=>'м'])]] as $data){
 $set($data);
 if($c->crystallit('Антрацит')['article'])throw new \Exception('invalid match');
}
echo "30 decors, price matching and standard sill OK\n";
