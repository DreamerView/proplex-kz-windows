<?php
namespace App\Calc;
if (PHP_SAPI!=='cli') exit;
require __DIR__.'/pvc.php';
class WindCatalog extends Catalog {
    function settings(){return ['static_wind_pa'=>700]+parent::settings();}
}
$cat=new WindCatalog($id,false);
$cat->g=['id'=>1,'formula'=>'4-16-4','kind'=>'glass','name'=>'Тест','price_m2'=>100,'min_area'=>0,'weight_m2'=>20,'thickness'=>24,'thickness_mm'=>24];
$base=$cat->roles['reinf_mullion'][0];
$base['j_cm4']=0.1;
$base['price']=100;
$base['fit_ids']=(string)$cat->roles['mullion'][0]['id'];
$base['unit']='м';
$cat->roles['reinf_mullion']=[$base,array_merge($base,['id'=>99999,'sku'=>'TEST-OK','j_cm4'=>50,'price'=>200]),array_merge($base,['id'=>99998,'sku'=>'NO','j_cm4'=>100,'fit_ids'=>'1234567'])];
$e=new Engine($cat);
$r=$e->calculate($c);
$hidden=$e->windOptions(false);
$open=$e->windOptions(true);
if (empty($open['sets']) || array_column(array_values($open['sets'])[0],'sku')!==[$base['sku'],'TEST-OK']) throw new \Exception('fit');
if ($hidden['bars'][1]['price']!==null || array_values($hidden['sets'])[0][1]['price']!==null || $open['bars'][1]['price']!=100) throw new \Exception('prices');
if (!in_array('m::0',array_column($r['issues'],'sel'),true)) throw new \Exception('drawing '.json_encode($r['issues']));
if ($issues) throw new \Exception(json_encode($issues));
echo " Wind options OK\n";
