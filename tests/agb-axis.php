<?php
declare(strict_types=1);
use App\Calc\{Catalog,Engine};
use App\HttpException;
require_once __DIR__.'/../server/Http.php';
foreach (['Catalog','HwKit','Engine'] as $class) require_once __DIR__."/../server/Calc/$class.php";

function checkAxis(bool $ok,string $label):void {
    if (!$ok) throw new RuntimeException($label);
}
$catalog=new Catalog();
(new ReflectionProperty($catalog,'cache'))->setValue($catalog,[
    'brands|1 = 1'=>[['id'=>42,'name'=>'AGB']],
    'hw_params#by'=>[3=>[['code'=>'axis','vals'=>'9=9 мм|13=13 мм','def'=>'9']]],
]);
$withAxis=new ReflectionMethod($catalog,'withAxis');
$agb=$withAxis->invoke($catalog,['id'=>1,'kind'=>'window','name'=>'Artech','brand_id'=>42]);
checkAxis($agb['required_axis']===13,'brand');
checkAxis($withAxis->invoke($catalog,['name'=>'AGB Artech','kind'=>'window'])['required_axis']===13,'name');
checkAxis(!isset($withAxis->invoke($catalog,['name'=>'AGB','kind'=>'door'])['required_axis']),'door excluded');
$engine=new Engine($catalog);
$set=static fn($k,$v)=>(new ReflectionProperty($engine,$k))->setValue($engine,$v);
$params=new ReflectionMethod($engine,'hwParamValues');
$warning=new ReflectionProperty($engine,'warnings');
foreach ([[],['axis'=>'13'],['axis'=>13]] as $hp) {
    foreach ([true,false] as $local) {
        $set('c',$local?[]:['hw_params'=>$hp]);
        $node=$local?['hw_params'=>$hp]:[];
        $v=$params->invoke($engine,$agb,$node,[],'tilt_turn_r');
        checkAxis($v['axis']==='13'&&$warning->getValue($engine)===[],'AGB 13 mm without selector');
    }
}
$set('c',[]);
$set('sys',['hw_axis'=>13]);
$set('hw',$agb);
$hardware=new ReflectionMethod($engine,'hardware');
foreach ([['axis'=>9],['prof'=>'k9']] as $hp) {
    try {
        $hardware->invoke($engine,'tilt_turn',[],1,['hw_params'=>$hp],0,'tilt_turn_l');
        throw new RuntimeException('Incompatible profile accepted');
    } catch (HttpException $err) {
        checkAxis($err->status===422&&str_contains($err->getMessage(),'13 мм'),'9 mm mismatch');
    }
}
$v=$params->invoke($engine,['id'=>2,'name'=>'Other','kind'=>'window'],['hw_params'=>['axis'=>13]],[],'tilt_turn_l');
checkAxis(!isset($v['axis'])&&count($warning->getValue($engine))===1,'unrelated warning preserved');
echo "AGB 13 mm OK · by name and brand · defaults, per-product, per-sash, mismatch, doors and other kits\n";
