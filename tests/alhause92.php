<?php
namespace App;
if (isset($_SERVER['REQUEST_URI']) && PHP_SAPI !== 'cli' && PHP_SAPI !== 'wasm') exit;
class HttpException extends \Exception{}
namespace App\Controllers; class ProfileBaseController{static function accessMap(){return [];}}
namespace App\Calc;
foreach(['Engine','CutOptimizer','Section','GlassSpec','SpacerCut','HwKit','KzClimate'] as $f)require __DIR__."/../server/Calc/$f.php";
(new \ReflectionProperty(CutOptimizer::class,'aluIds'))->setValue(null,[2=>1,20=>1,21=>1,11=>1,12=>1]);
$j=json_decode(file_get_contents(__DIR__.'/../database/bases/AL-HAUSE-aluminium.pwbase.json'),true);
$issues=[];
set_error_handler(function($n,$m,$f,$l)use(&$issues){$issues["$l $m"]=1;return true;});
// Local fixture only. Systems, profiles, glazing and kit rules come from the project base. No production data.
class Catalog{
 public $notices=[],$a=[],$roles=[],$rules=[],$sys,$g;
 function __construct($id,$alt){
 global $j;
 $r=$j['systems'][$id];$this->sys=$r['system']+['id'=>$id,'brand'=>'AL HAUSE'];
 $this->g=['id'=>1,'name'=>'Стеклопакет','kind'=>'glass','thickness'=>in_array($id,[20,21])?32:($id==2?24:34),'thickness_mm'=>in_array($id,[20,21])?32:($id==2?24:34),'price'=>0,'formula'=>in_array($id,[20,21])?'6-20-6':($id==2?'4-16-4':'6-22-6'),'price_m2'=>0,'min_area'=>0,'weight_m2'=>30];
 foreach(array_merge($r['articles'],$j['general']) as $i=>$a){
 if(($a['whip_len']??0)==6500)$a['whip_len']=6000;
 $a+=['weight_kg_m'=>null,'glass_from'=>null,'glass_to'=>null,'id'=>1000*$id+$i+1,'system_id'=>$id];$this->a[$a['id']]=$a;$this->roles[$a['role']][]=$a;$ix[$a['sku']]=$a['id'];
 }
 foreach($r['kit_rules'] as $k)$this->rules[]=$k+['id'=>count($this->rules)+1,'system_id'=>$id,'article_id'=>$ix[$k['article']['sku']]];
 }
 function articleByKind($kind){foreach($this->a as $a)if(($a['conn_kind']??'')===$kind)return $a;return null;}
 function system(){return $this->sys;} function systems(){global $j;return array_map(fn($r,$i)=>$r['system']+['id'=>$i,'brand'=>'AL HAUSE'],$j['systems'],array_keys($j['systems']));}
 function articlesForSystem($id){return $this->sys['id']==$id ? $this->roles : (new self($id,false))->roles;}
 function article($id){return $this->a[$id]??(new self(intdiv($id,1000),false))->a[$id]??null;}function kitRules(){return $this->rules;}
 function glassById(){return [1=>$this->g];}function glass(){return $this->g;}
 function settings(){return ['saw_kerf'=>5,'bar_trim'=>20,'remnant_min'=>500,'whip_len'=>6000,'sash_gap'=>4,'profile_kg_m'=>1.5,'sill_overhang'=>0,'labor_per_item'=>0,'labor_per_m2'=>0,'labor_per_sash'=>0,'markup_pct'=>0];}
 function __call($k,$a){return match($k){'hardware','doorHardware'=>['id'=>1,'name'=>'HOPO','max_sash_kg'=>150,'hinge_4_from'=>2300,'price_lock'=>0,'price_cylinder'=>0,'price_hinge'=>0,'price_handle'=>0,'price_tilt_turn'=>0,'mid_lock_from'=>1800,'mid_lock_step'=>700,'kind'=>'window'],'accColor','color'=>['id'=>1,'name'=>'RAL 7024','is_default'=>1,'price_add'=>0,'price_per_m'=>0,'hex'=>'#484c56'],'usdRate'=>500,'rubRate'=>5,'articleByKind','sashLimit','coating','generalArticle','hwArticle','settingId'=>null,default=>[]};}
}
if (defined('TEST_67')) return;
foreach([0,1] as $alt){
 $pieces=[];
 foreach(json_decode(file_get_contents(__DIR__.'/alhause92.json'),true) as $i=>$c){
 if ($alt && $c['system_id']!=11) $c['extras']['ah_variant']=$j['systems'][$c['system_id']]['system']['code'];
 // При рамке K05 на пассивной створке 350 мм остаётся 99,4 мм под заполнение.
 // Сохраняем исходную геометрию №92 для варианта 04, проверяем границу для K24.
 if (!$alt && $c['system_id']==12 && $c['root']['sizes']==[350,950]) {
  try {
   (new Engine(new Catalog(12,false)))->calculate($c);
   throw new \Exception('K05: expected rejection below 100 mm');
  } catch (\App\HttpException $ex) {
   if(!str_contains($ex->getMessage(),'K05') || $ex->getCode()!=422) throw $ex;
  }
  $c['root']['sizes']=[351,949];
 }
 $c['alu_hinge']='black';
 $e=new Engine(new Catalog($c['system_id'],$alt));try{$r=$e->calculate($c);}catch(\Throwable $x){throw $x;}
 $out[$alt]['items'][]=['bom'=>$r['bom'],'warnings'=>$r['warnings'],'geometry'=>$r['geometry'],'cuts'=>$r['cuts'],'count'=>(new \ReflectionProperty(Engine::class,'count'))->getValue($e)];
 }
}
if ($issues) throw new \Exception(implode("\n", array_keys($issues)));
echo json_encode($out,JSON_THROW_ON_ERROR);
