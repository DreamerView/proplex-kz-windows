<?php
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/../server/Http.php';
require __DIR__.'/../server/Calc/ManualPlan.php';
use App\Calc\ManualPlan;
$a=['sku'=>'A','name'=>'test','color'=>'','trim'=>10,'trim_end'=>15,'kerf'=>4,'whip'=>6000,'whips'=>2,'whip_m'=>12,'used_m'=>5.97,'remnant_m'=>5.972,'waste_m'=>0.058,'remnant_min'=>500,'oversize'=>[]];
foreach([3000,2970] as $i=>$l)$a['bars'][]=['pieces'=>[['len'=>$l,'mark'=>"M$i"]],'count'=>1,'free'=>5971-$l,'remnant'=>true];
$p=['order_ids'=>[1],'options'=>[],'articles'=>[$a],'errors'=>[],'summary'=>['bars'=>2,'whip_m'=>12,'used_m'=>5.97,'remnant_m'=>5.972,'waste_m'=>0.058]];
$base=ManualPlan::apply($p,null)['base'];
$save=['base'=>$base,'moves'=>[[0,1,0,0]]];
$r=ManualPlan::apply($p,$save);
if ($r['summary']['bars']!==1||$r['summary']['waste_m']!=0.03||$r['remnants']||$r['articles'][0]['bars'][0]['pieces'][1]['mark']!=='M1')throw new Exception('manual');
$save['moves'][]=[0,0,1,1];
$r=ManualPlan::apply($p,$save);
if(count($r['remnants'])!==2||$r['summary']['bars']!==2)throw new Exception('restore');
foreach(['revision','pair','length','index','sizes'] as $test){
 $q=$p;$m=$save;
 if($test==='pair')$q['articles'][0]['bars'][0]['count']=2;
 if($test==='length')$q['articles'][0]['whip']=5900;
 if($test==='index')$m['moves'][0][1]=-1;
 if($test==='sizes')$q['options']['sizes_max']=1;
 $m['base']=$test==='revision'?'old':ManualPlan::apply($q,null)['base'];
 try{ManualPlan::apply($q,$m);throw new Exception($test);}catch(App\HttpException $e){}
}
echo "Server replay and guarded moves OK\n";
