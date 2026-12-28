<?php
namespace App\Calc;
ob_start(); require __DIR__.'/pvc.php'; ob_end_clean();
class TestMount extends Catalog {
 function article($id){return $id==95601?$this->generalArticle('slope'):parent::article($id);}
 function settings(){return ['install_per_m2'=>5000,'install_min'=>0]+parent::settings();}
 function generalArticle($r){if($r!=='slope')return null;
 return ['id'=>95601,'sku'=>'TEST','role'=>'slope','name'=>'Panel','price'=>2000,'unit'=>'м²','active'=>1,'system_id'=>null,'waste_pct'=>0,'currency'=>'KZT'];}
}
foreach([false,true] as $sl)foreach([false,true] as $m)foreach([1,2] as $q){
 $cat=new TestMount(102,false);$cat->g['thickness']=$cat->g['thickness_mm']=24;$cat->g['price_m2']=11500;$cat->g['formula']='4-16-4';
 $p=['width'=>1400,'height'=>1400,'system_id'=>102,'glass_id'=>1,'hardware_id'=>1,'color_id'=>1,'quantity'=>$q,'root'=>['sash'=>'fixed'],'extras'=>['install'=>$m,'slope_depth'=>$sl?350:0,'slope_sides'=>['left','top','right']],'mount'=>[],'markup_pct'=>10,'markup_install_pct'=>20];
 $result=(new Engine($cat))->calculate($p);$t=$result['totals'];$b=$t['breakdown']['install'];$g=array_values(array_map(fn($x)=>[$x['group'],$x['cost']],array_filter($result['bom'],fn($x)=>$x['section']==='install')));
 if (!$m && array_diff(array_column($g,0),['Откосы'])) throw new \Exception('unexpected installation');
 if ($sl !== in_array('Откосы',array_column($g,0),true)) throw new \Exception('slope');
 if(abs($b['cost']-(($sl?2940:0)+($m?9800:0)))>.01 || abs($b['price_total']-1.2*$b['cost']*$q)>.01)throw new \Exception('amount');
}

echo "8 installation scenarios OK\n";
