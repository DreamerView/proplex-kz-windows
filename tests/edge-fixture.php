<?php
namespace App\Calc;
if(PHP_SAPI!=='cli')exit;
function mb_strtolower($s){return strtolower($s);}
define('TEST_67',true);
require __DIR__.'/alhause92.php';
class AuditCatalog extends Catalog {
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
 [$code,$mm,$c]=$test;[$j,$id,$f]=$brand[$code];
 foreach($j['systems'] as &$s){$s['system']['active']=1;$s['system']['brand']=$f==='AL-HAUSE-aluminium'?'AL HAUSE':'Dora';}unset($s);

 $cat=new AuditCatalog($id,false);
 $cat->a[99001]=['id'=>99001,'name'=>'Планка стыка','sku'=>'EST-JOIN-GF50-STD','price'=>1000,'role'=>'addon','conn_kind'=>'plate','active'=>1,'addon_size'=>0,'unit'=>'м','fit_brand'=>'Dora','system_id'=>$id,'waste_pct'=>0,'weight_kg_m'=>null];
 $cat->rules=array_filter($cat->rules,fn($r)=>!empty($r['active']));
 $cat->g['thickness']=$cat->g['thickness_mm']=$mm;
 $cat->g['formula']=$mm===32?'4-10-4-10-4':'4-16-4';$cat->g['price_m2']=11500;
 $c['system_id']=$id;
 $r=(new Engine($cat))->calculate($c);
 $out[] = array_intersect_key($r,array_flip(['geometry','bom','cuts','joints','warnings','issues','totals']));
}
if ($issues) throw new \Exception(implode("\n",array_keys($issues)));
echo json_encode($out,JSON_THROW_ON_ERROR);
