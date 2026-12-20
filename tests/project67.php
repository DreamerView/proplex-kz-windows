<?php
require 'server/bootstrap.php';
require 'server/Project67.php';
if(App\Env::get('DB_DATABASE')!=='dora_test'||App\Env::get('DB_HOST')!=='127.0.0.1')exit(2);
(new ReflectionProperty(App\Auth::class,'user'))->setValue(null,['role'=>'admin','name'=>'CI','id'=>null]);
$req=new App\Request('POST','/bases/import',[]);
(new ReflectionProperty($req,'json'))->setValue($req,['apply'=>1,'prices'=>1,'file'=>file_get_contents('database/bases/AL-HAUSE-aluminium.pwbase.json')]);
App\Controllers\BaseExchangeController::import($req);
$cat=(new App\Calc\Catalog())->forClient();
echo 'Glass ',json_encode(array_column($cat['glass'],'thickness')),"\n";
echo 'Systems ',implode(' ',array_column($cat['systems'],'code')),"\n";
foreach (['Dora','AL HAUSE'] as $v){
 try{
 $t=microtime(true);
 $id=App\Project67::create($v)['id'];
 $q=App\Database::pdo()->query('SELECT COUNT(*),SUM(quantity) FROM pw_calculations WHERE order_id='.(int)$id)->fetch(PDO::FETCH_NUM);
 if((int)$q[0]!==170||(int)$q[1]!==794||App\Project67::create($v)['id']!==$id)throw new Exception('count');
 $m=App\Controllers\MaterialsController::order($req,['id'=>$id])['data'];
 echo 'Area ', $m['area'],' photos ',count(array_filter(array_column($m['drawing'],'profiles'))),' lines ',count($m['lines']),' errors ',count($m['errors']),' peak ',memory_get_peak_usage(true),"\n";
 if(count($m['drawing'])!==170||count($m['errors']))throw new Exception('materials');
 echo 'Passed ',$v,' ',microtime(true)-$t,"\n";
 }catch(Throwable $e){echo 'Exception ',$v,' ',$e->getMessage(),' ',$e->getFile(),' ',$e->getLine(),"\n";$fail=true;}
}
exit(isset($fail)?1:0);
