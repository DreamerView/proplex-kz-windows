<?php
declare(strict_types=1);
// Isolated catalog fixture: no DB or live orders. The production catalog remains licence-filtered.
namespace App { final class Licence { public static function filterHardware(array $rows): array {return $rows;} } }
namespace {
require __DIR__.'/../server/Calc/Catalog.php';
require __DIR__.'/../server/Calc/HwKit.php';
require __DIR__.'/../server/Calc/Engine.php';
use App\Calc\Catalog;
use App\Calc\Engine;
function ok($val,$message){if(!$val)throw new \RuntimeException($message);}
function setp($o,$k,$v){(new \ReflectionProperty($o,$k))->setValue($o,$v);}
function getp($o,$k){return (new \ReflectionProperty($o,$k))->getValue($o);}
function callp($o,$k,...$args){return (new \ReflectionMethod($o,$k))->invoke($o,...$args);}
function kit($id,$cat,$name,$note,$extra=[]){return $extra+['id'=>$id,'opening'=>'door_'.$cat,'name'=>$name,'note'=>$note,'sku'=>'TEST-'.$id,'price'=>100,'price_black'=>0,'data_status'=>'ok','brand'=>'TEST','kg_to'=>0,'kg_2'=>0];}
$rows=[
 kit(1,'handle','Ручка-дуга 1000 мм','для ПВХ',['shape'=>'pull_arc','size_mm'=>1000]),
 kit(2,'lock','Замок с бочонком','для ПВХ; Цилиндр: TEST-16'),
 kit(3,'strike','Ответная планка с роликом','для ПВХ'),
 kit(4,'closer','Доводчик','для ПВХ',['kg_to'=>100]),
 kit(5,'hinge','Петлевая группа VHS','для ПВХ',['shape'=>'hinge_g','kg_to'=>100]),
 kit(6,'handle','Ручка-скоба AL','для алюминия',['shape'=>'pull','size_mm'=>500]),
 kit(7,'lock','Многозапорный 1800 мм','для ПВХ; по фальцу 1800–1999 мм'),
 kit(8,'handle','Гарнитур нажимной','для ПВХ',['shape'=>'lever']),
];
$cat=new Catalog();
setp($cat,'cache',['hw_kits|active = 1'=>$rows,'hw_params#by'=>[],'hw_items#1'=>[],'hw_options|active = 1'=>[]]);
function eng($cat,$mat='pvc'){
 $e=new Engine($cat);
 setp($e,'sys',['material'=>$mat,'sash_h'=>60,'falz_deduct'=>40]);
 setp($e,'set',[]);
 setp($e,'doorHw',['id'=>1,'name'=>'TEST','price_hinge'=>100,'price_lock'=>200,'price_cylinder'=>300,'price_handle'=>400,'price_closer'=>500,'hinge_4_from'=>2500]);
 return $e;
}
$s=['x'=>0,'y'=>0,'w'=>900,'h'=>1950,'handle'=>['x'=>40,'y'=>1000,'door'=>true],'hinges'=>[['x'=>800,'y'=>150],['x'=>800,'y'=>1800]]];
$node=['door_parts'=>['handle'=>['id'=>1],'lock'=>['id'=>2],'strike'=>['id'=>3],'closer'=>['id'=>4],'hinge'=>['id'=>5]],'door_closer'=>true];
$e=eng($cat);
callp($e,'doorHardware',$s,1,$node,0,'door_l');
$b=getp($e,'bom');
foreach([1,2,3,4,5] as $id) ok(isset($b['hwk_'.$id]),'explicit PVC part '.$id);
foreach(['dhw_lock','dhw_handle','dhw_hinge','dhw_closer'] as $k)ok(!isset($b[$k]),'duplicate '.$k);
ok(isset($b['dhw_cyl']),'automatic cylinder retained');
ok($b['hwk_5']['qty']===1.0 && $b['hwk_5']['unit']==='компл','hinge group not individual hinges');
$look=$s;
(new \ReflectionMethod($e,'doorLook'))->invokeArgs($e,[&$look,$node,'door',0]);
ok($look['handle']['pull']===1000 && $look['handle']['arc']===true && $look['closer']===true,'drawing pull, arc, closer');
ok(count($look['hinges'])===2,'hinge group retains schematic count');
$e=eng($cat);
callp($e,'doorHardware',$s,1,['door_parts'=>['handle'=>['id'=>6]]],0,'door_l');
ok(!isset(getp($e,'bom')['hwk_6']),'AL part rejected for PVC');
ok(isset(getp($e,'bom')['dhw_handle']),'valid standard fallback');
$e=eng($cat);
callp($e,'doorHardware',$s,1,['door_closer'=>true],0,'door_l');ok(isset(getp($e,'bom')['dhw_closer']),'per-sash closer');
$e=eng($cat);
callp($e,'doorHardware',$s,1,['door_parts'=>['handle'=>['id'=>1]]],0,'door_l');
ok(!isset(getp($e,'bom')['dhw_lock']),'pull cannot fall back to latch multipoint');
ok(count(getp($e,'warnings'))>0,'missing compatible lock warning');
$e=eng($cat,'alu');
ok(callp($e,'doorSelectedPart',$node,'handle')===null,'PVC part rejected for AL');
$e=eng($cat);
callp($e,'doorHardware',$s,1,[],0,'door_l');
$b=getp($e,'bom');foreach(['dhw_lock','dhw_handle','dhw_hinge','dhw_cyl'] as $k)ok(isset($b[$k]),'legacy fallback '.$k);
function visual($e,$cell,$node=[],$kit=null,$defaults=[]){
 (new \ReflectionMethod($e,'doorVisual'))->invokeArgs($e,[&$cell,$node,$kit,$defaults]);
 return $cell['sash']['doorFit'];
}
$f=visual($e,['sash'=>$look],$node);
ok($f['lockKind']==='roller' && $f['strike'] && $f['grip'],'roller set');
$partial=visual($e,['sash'=>$look],['door_parts'=>['handle'=>['id'=>1]]]);
ok($partial['lockKind']==='none' && !$partial['strike'],'missing roller not invented');
$multi=visual($e,['sash'=>$s],['door_parts'=>['lock'=>['id'=>7],'handle'=>['id'=>8]]],null,['pz'=>'85','cyl'=>'kt','bolt'=>'no']);
ok($multi['lockKind']==='multi' && !$multi['strike'] && $multi['cylinder']==='kt' && $multi['pz']===85 && !$multi['deadbolt'],'manual lock and cylinder');
$pass=visual($e,['sash'=>$s,'passive'=>true,'shtulp'=>['x'=>0]]);
ok(!$pass['grip'] && $pass['bolts'] && $pass['cylinder']==='none' && $pass['lockKind']==='none','passive leaf');
$al=eng($cat,'alu');
$no=visual($al,['sash'=>$s],['hw_kit_id'=>-1]);
ok(!$no['strike'] && !$no['grip'] && $no['lockKind']==='none' && $no['cylinder']==='none','AL no unselected hardware');
$full=visual($al,['sash'=>$s],[],['name'=>'Гарнитур нажимной, замок 30/85 с защёлкой']);
ok($full['grip'] && $full['lockKind']==='latch' && $full['pz']===85,'AL full kit');
foreach (['multi'=>'multi','latch'=>'latch','arc'=>'roller','bar'=>'roller'] as $preset=>$expected) {
    $n=['door_pair'=>$preset,'door_length'=>900];
    $e=eng($cat);
    callp($e,'doorHardware',$s,1,$n,0,'door_l');
    $bom=getp($e,'bom');
    ok($bom['dhw_lock']['qty']==1 && $bom['dhw_handle']['qty']==1,'one matching set');
    ok(str_contains($bom['dhw_lock']['name'],'бочонком')===($expected==='roller'),'lock label');
    foreach([$e,$al] as $engine) {
        $c=['sash'=>$s];
        (new \ReflectionMethod($engine,'doorVisual'))->invokeArgs($engine,[&$c,$n,null]);
        $a=$c['sash'];
        ok($a['doorFit']['lockKind']===$expected && $a['doorFit']['grip'],'selected combination');
        ok(($a['handle']['pull']??0)===($expected==='roller'?900:0),'pull length');
        ok(($a['handle']['arc']??false)===($preset==='arc'),'curved grip');
        ok(visual($engine,['sash'=>$s,'passive'=>true],$n)['lockKind']==='none','passive has no lock');
    }
}
// Both materials use the same live catalog resolver, followed by their usual BOM path.
function pullCalculation(array $rows, string $mat, array $n, $black=false, $backset=0) {
    global $s;
    $cat=new Catalog();
    setp($cat,'cache',['hw_kits|active = 1'=>$rows,'hw_params#by'=>[],'hw_items#1'=>[],'hw_options|active = 1'=>[]]);
    $e=eng($cat,$mat);
    setp($e,'c',['hw_color'=>$black?'black':'silver']);
    setp($e,'sys',['door_backset'=>$backset]+getp($e,'sys'));
    $type=callp($e,'pullType',$n);
    ok($type,'pull type');
    $pick=(new \ReflectionMethod($e,'pickDoorPull'))->invokeArgs($e,[&$n,$s,1,$type]);
    if($mat==='alu')callp($e,'aluKit','door',$s,1,$n,0);
    else callp($e,'doorHardware',$s,1,$n,0,'door_l',true);
    $bom=getp($e,'bom');
    foreach(['dhw_lock','dhw_handle','hwk_88','hwk_88_b'] as $key)ok(!isset($bom[$key]),'old component '.$key);
    $articles=getp($e,'sashArticles');
    foreach($articles as $a)ok(!isset($a['price']) && $a['qty']>0 && $a['sku']!=='','public article');
    ok(count($articles)===count(array_filter(array_keys($bom),fn($k)=>str_starts_with($k,'hwk_'))),'each priced kit reported once');
    return [$pick,$bom];
}
$catalogRows=array_merge($rows,[
    kit(9,'lock','Замок роликовый 30/85','Планка: TEST-10'),
    kit(10,'strike','Планка',''),
    kit(11,'handle','Ручка прямая 500 мм, 1 шт','ПВХ',['price'=>340,'price_black'=>490]),
    kit(12,'handle','Дуга 1000 мм','Замок: TEST-9',['price'=>250]),
    kit(13,'strike','Планка под ролик','Замок: TEST-15'),
    kit(14,'lock','С бочонком 25/85','',['price'=>123]),
    kit(16,'cyl','Цилиндр ключ–ключ 35/40','ПВХ',['price_black'=>730]),
    kit(17,'cyl','Цилиндр 35/40','Замок: TEST-9'),
    kit(18,'cyl','Цилиндр 40/35','для алюминия'),
    kit(88,'','Старый комплект','',['opening'=>'door','price'=>50000])
]);
foreach(['pvc','alu'] as $mat)foreach(['arc','bar'] as $mode) {
    $cfg=['door_pair'=>$mode,'door_length'=>$mode==='arc'?1000:500,'hw_kit_id'=>88];
    [$pick,$bom]=pullCalculation($catalogRows,$mat,$cfg,false,30);
    $ids=$mat==='pvc'?[$mode==='arc'?1:11,2,3,16]:[$mode==='arc'?12:6,9,10,17];
    ok(!$pick['missing'] && array_column($pick['parts'],'id')===$ids,"articles $mat $mode");
    foreach($ids as $id)ok($bom['hwk_'.$id]['sku']==='TEST-'.$id,'priced article');
}
$manual=['door_parts'=>['handle'=>['id'=>11]]];
[$pick,$bom]=pullCalculation($catalogRows,'pvc',$manual,true);
ok($bom['hwk_11_b']['qty']==2 && $bom['hwk_11_b']['price']==490,'black individual pull x 2');
ok($bom['hwk_2_b']['price']==100 && $bom['hwk_3_b']['qty']==1,'base price and one strike');
[$pick,$bom]=pullCalculation($catalogRows,'alu',['door_pair'=>'bar']);
ok(isset($pick['missing']['lock'],$pick['missing']['strike'])&&!isset($bom['hwk_9'],$bom['hwk_14']),'ambiguous lock');
[$pick,$bom]=pullCalculation($catalogRows,'alu',['door_pair'=>'bar','door_parts'=>['lock'=>['id'=>9]]]);
ok(!$pick['missing']&&isset($bom['hwk_10']),'explicit lock selects its strike');
[$pick,$bom]=pullCalculation($catalogRows,'alu',['door_pair'=>'arc','door_length'=>1000],false,25);
ok(isset($pick['missing']['lock'])&&!isset($bom['hwk_14']),'do not substitute incompatible linked lock');
$bad=[kit(21,'handle','Дуга 500 мм','ПВХ',['price'=>0]),kit(22,'lock','Замок с роликом','ПВХ',['price'=>10000,'data_status'=>'est']),kit(23,'strike','Планка','ПВХ',['sku'=>''])];
[$pick,$bom]=pullCalculation($bad,'pvc',['door_pair'=>'arc']);
ok(count($pick['missing'])===4,'missing parts');
foreach($bom as $key=>$part)ok(!str_starts_with($key,'hwk_') && (!str_starts_with($key,'door_pending_')||$part['price']==0),'no placeholder cost');
[$pick,$bom]=pullCalculation($catalogRows,'pvc',['door_pair'=>'bar','door_length'=>760]);
ok(isset($pick['missing']['handle'])&&!isset($bom['hwk_11']),'no nearest length');
[$pick,$bom]=pullCalculation($catalogRows,'pvc',$manual,true);
ok($bom['hwk_16_b']['price']==730 && !isset($bom['dhw_cyl']),'single black cylinder');
foreach(['pvc','alu'] as $mat){
    $cfg=['door_pair'=>'bar','hw_params'=>['cyl_size'=>'40/35']];
    [$pick,$bom]=pullCalculation($catalogRows,$mat,$cfg,false,30);
    if($mat==='pvc') ok(isset($pick['missing']['cyl'])&&!isset($bom['dhw_cyl']),'direction matters');
    else ok(isset($bom['hwk_18']),'match directed halves');
}
[$pick,$bom]=pullCalculation($catalogRows,'pvc',['door_pair'=>'arc','door_length'=>1000,'hw_params'=>['cyl'=>'kt']]);
ok(isset($pick['missing']['cyl'])&&!isset($bom['hwk_16']),'wrong type');
echo "door part BOM and drawing: OK\n";
}
