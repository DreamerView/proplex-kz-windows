<?php
namespace App\Calc;
define('TEST_67',true);
require __DIR__.'/alhause92.php';
// Reconstructed dimensions, including scaled PDF lines on tall elevations. Test splice heights only.
function verify67($ok,$why){if (!$ok)throw new \Exception($why);}
function simulate67($c,$mm=null){
 $catalog=new Catalog($c['system_id'],false);
 if($mm!==null)$catalog->g['thickness']=$mm;
 $catalog->g['tint']='#8b6240';
 return (new Engine($catalog))->calculate($c);
}
function invalid67($c,$mm=null){
 try{simulate67($c,$mm);}catch(\App\HttpException $e){if($e->getCode()===422)return;}
 throw new \Exception('Invalid case accepted');
}
$data=json_decode(file_get_contents(__DIR__.'/alhause67.json'),true);
$f=$data[0];
$f['extras']['facade_design']=['system'=>'AH-MQMK50-100','depth'=>['v25'=>120,'h'=>80],'cross'=>['420@1625'=>'h']];
$r=simulate67($f);
$g=$r['geometry'];
verify67($g['cells'][0]['glass']['tint']==='#8b6240','Glass tint lost');
verify67(count(array_filter($g['facade_bars'],fn($x)=>$x['axis_key']==='v420'))===2,'Crossing');
foreach(['MQ-MK50120','MQ-MK5080','MQ-MK50120CX','MQ-MK5080CX','MQ-MK50120-YM'] as $sku)verify67(in_array($sku,array_column($r['bom'],'sku')), $sku);
invalid67($f,40);
foreach($data as $c) {
 if($c['num']==169){
  $c['extras']['meeting']=['system'=>'AH-XJ75K-D','stock'=>4800,'top'=>3,'bottom'=>4];
  $cut=simulate67($c)['geometry']['meeting_cut'];
  verify67($cut['length']==2422.4 && $cut['yield']==1,'Meeting stile');
 }
 if($c['num']==89){$c['extras']=[];invalid67($c);}
}
foreach([0,1] as $alt){
 $pieces=[];
 foreach(json_decode(file_get_contents(__DIR__.'/alhause67.json'),true) as $i=>$c){
 if ($alt && $c["system_id"]==12) $c['extras']['ah_variant']=$j['systems'][$c['system_id']]['system']['code'];
 $c['alu_hinge']='black';
 $e=new Engine(new Catalog($c['system_id'],$alt));try{$r=$e->calculate($c);}catch(\Throwable $x){echo $c["num"];throw $x;}
 $out[$alt]['items'][]=['bom'=>$r['bom'],'warnings'=>$r['warnings'],'geometry'=>$r['geometry'],'cuts'=>$r['cuts'],'count'=>(new \ReflectionProperty(Engine::class,'count'))->getValue($e)];
 }
}
if ($issues) throw new \Exception(implode("\n", array_keys($issues)));
echo json_encode($out,JSON_THROW_ON_ERROR);
