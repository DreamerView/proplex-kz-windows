<?php
require 'server/bootstrap.php';
$r=new ReflectionClass(App\Calc\Engine::class);
$e=$r->newInstanceWithoutConstructor();
foreach(json_decode(file_get_contents('tests/alhause67.json'),true) as $c){
 $num=$c['num'];if(!in_array($num,[67,169]))continue;
 $c['extras']['raskonDoor']=$num;
 [$sys,$sku,$a,$b]=$num===67?['AH-ZJYF45-D','ZJYF-4505',2360,2351]:['AH-XJ75K-D','XJ-75K09',1672,1722];
 $r->getProperty('sys')->setValue($e,['code'=>$sys]);
 $r->getProperty('c')->setValue($e,$c);
 $m=$r->getMethod('project67Cut');
 if($m->invoke($e,$a,$sku)!=(float)$b)throw new Exception('cut');
 $c['width']++;$r->getProperty('c')->setValue($e,$c);
 if($m->invoke($e,$a,$sku)!=(float)$a)throw new Exception('guard');
}
