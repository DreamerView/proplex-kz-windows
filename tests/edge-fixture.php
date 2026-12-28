<?php
namespace App\Calc;
if(PHP_SAPI!=='cli')exit;
function mb_strtolower($s){return strtolower($s);}
define('TEST_67',true);
require __DIR__.'/alhause92.php';
class AuditCatalog extends Catalog {
 function settings(){global $scenario;return parent::settings()+['static_wind_pa'=>$scenario['wind']??0];}
 function hwKits(){
   global $scenario;
   if(empty($scenario['kits']))return [];
   // Project seed 098, test only. These estimates are not supplier approvals.
   $a=['brand'=>'HOPO','price'=>50000,'price_black'=>0,'data_status'=>'est'];
   return [
     $a+['id'=>1,'opening'=>'tilt_turn','kg_to'=>100,'name'=>'ПО до 100 кг'],
     $a+['id'=>2,'opening'=>'tilt_turn','kg_to'=>180,'name'=>'ПО до 180 кг'],
     $a+['id'=>3,'opening'=>'door','kg_to'=>null,'name'=>'Дверной комплект'],
   ];
 }
 function forSeries($a,$sys){return $a;}
 function addonMetal(){return null;}
 function beadFit(){global $j; $ix=array_column($this->a,'id','sku');$out=[];
 foreach ($j['systems'][$this->sys['id']]['bead_fit']??[] as $r)
 $out[]=$r+['bead_id'=>$ix[$r['bead_sku']]??0,'seal_id'=>$ix[$r['seal_sku']]??0];return $out;}
}
$brand=[];
foreach(['Doro','Gold45','GF50','AL-HAUSE-aluminium'] as $f){
 $base=json_decode(file_get_contents(__DIR__."/../database/bases/$f.pwbase.json"),true);
 foreach($base['systems'] as $idx=>$row)$brand[$row['system']['code']]=[$base,$idx,$f];
}
foreach(json_decode(stream_get_contents(STDIN),true) as $n=>$test){
 $scenario=$test[3]??[];
 [$code,$mm,$c]=$test;[$j,$id,$f]=$brand[$code];
 foreach($j['systems'] as &$s){$s['system']['active']=1;$s['system']['brand']=$f==='AL-HAUSE-aluminium'?'AL HAUSE':'Dora';}unset($s);

 $cat=new AuditCatalog($id,false);
 $cat->a[99001]=['id'=>99001,'name'=>'Планка стыка','sku'=>'EST-JOIN-GF50-STD','price'=>1000,'role'=>'addon','conn_kind'=>'plate','active'=>1,'addon_size'=>0,'unit'=>'м','fit_brand'=>'Dora','system_id'=>$id,'waste_pct'=>0,'weight_kg_m'=>null];
 if(!empty($scenario['k05']) && $code==='AH-XJ65K-D'){
  // Match migration 119_kunda_connectors.sql, without substituting -1.4 in production.
  foreach($cat->roles['addon'] as $a)if($a['sku']==='XJ-65K05-1.4'){
   $a=array_replace($a,['id'=>99005,'sku'=>'XJ-65K05','name'=>'Переходный профиль XJ-65K05','dims'=>'45.6x64.8','weight_kg_m'=>1.106,'thickness_mm'=>1.6]);
   $cat->roles['addon'][]=$cat->a[99005]=$a;
  }
 }
 if(!empty($scenario['corner90'])){
   $cat->a[99002]=array_replace($cat->a[99001],['id'=>99002,'sku'=>'TEST-90','conn_kind'=>'corner','name'=>'Угол 90°','fit_brand'=>$cat->sys['brand']??'Dora','addon_size'=>65]);
 }
 $cat->rules=array_filter($cat->rules,fn($r)=>!empty($r['active']));
 $cat->g['thickness']=$cat->g['thickness_mm']=$mm;
 $cat->g['formula']=match($mm){32=>'4-10-4-10-4',34=>'6-22-6',20=>'4-12-4',default=>'4-16-4'};$cat->g['price_m2']=11500;
 $c['system_id']=$id;
 $r=(new Engine($cat))->calculate($c);
 $out[] = array_intersect_key($r,array_flip(['geometry','alu_review','facade_choices','statics','bom','cuts','joints','warnings','issues','totals','release_check','engineering','hardware_review']));
}
if ($issues) throw new \Exception(implode("\n",array_keys($issues)));
echo json_encode($out,JSON_THROW_ON_ERROR);
