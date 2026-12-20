<?php
namespace App\Calc;
define('TEST_67', true);
require __DIR__.'/alhause92.php';
// Isolated seed-based checks. No live prices, DB or hardware catalog required.
$sql=file_get_contents(__DIR__.'/../database/seed.sql');
function rowsOf($table) {
    global $sql;
    if (!preg_match('/INSERT INTO `pw_'.$table.'` \((.*?)\) VALUES(.*?);/s',$sql,$m)) throw new \Exception($table);
    $cols=explode(',',str_replace('`','',$m[1]));
    foreach (preg_split('/\),\s*\(/',trim($m[2]," \r\n()")) as $line)
        yield array_combine($cols,str_getcsv($line,',',"'",""));
}
$j=['systems'=>[],'general'=>[]];
foreach (rowsOf('systems') as $sys) {
    $id=100+(int)$sys['id'];
    $j['systems'][$id]=['system'=>array_merge($sys,['id'=>$id,'mullion_joint'=>'mech','glass_gap'=>4,'material'=>'pvc','kind'=>'window','brand'=>'ПРОПЛЕКС']),'articles'=>[],'kit_rules'=>[]];
}
foreach (rowsOf('articles') as $a) {
    $id=100+(int)$a['system_id'];
    if(isset($j['systems'][$id]))$j['systems'][$id]['articles'][]=array_merge($a,['system_id'=>$id,'active'=>1]);
}
foreach($j['systems'] as $id=>$s){
    foreach([['sash'=>'fixed'],['split'=>'v','sizes'=>[700,700],'children'=>[['sash'=>'tilt_turn_l'],['sash'=>'fixed']]]] as $root){
        $cat=new Catalog($id,false);
        $cat->g['thickness']=$cat->g['thickness_mm']=24;
        $cat->g['formula']='4-16-4';
        $c=['system_id'=>$id,'width'=>1400,'height'=>1400,'quantity'=>1,'root'=>$root,'glass_id'=>1,'hardware_id'=>1,'color_id'=>1,'extras'=>[]];
        $e=new Engine($cat);
        $r=$e->calculate($c);
        $count=(new \ReflectionProperty(Engine::class,'count'))->getValue($e);
        if($count['glass']!==(isset($root['split'])?2:1)||empty($r['cuts'])) throw new \Exception($s['system']['code']);
    }
}
if(count($j['systems'])!==5 || $issues)throw new \Exception(json_encode($issues));
echo count($j['systems'])." PVC systems, fixed and split OK. ".json_encode(array_keys($issues),JSON_UNESCAPED_UNICODE);
