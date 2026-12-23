<?php
namespace App;
if(PHP_SAPI!=='cli')exit;
$P=dirname(__DIR__);
define('BASE_PATH',sys_get_temp_dir().'/hwlic-'.bin2hex(random_bytes(8)));
mkdir(BASE_PATH.'/storage',0700,true);
register_shutdown_function(function(){@unlink(BASE_PATH.'/storage/licence.json');@rmdir(BASE_PATH.'/storage');@rmdir(BASE_PATH);});
class Audit {static function log(...$x){}}
class Database {static $db;static function pdo(){return self::$db;}static function table($s){return $s;}}
foreach(['Env','Http','Auth','Licence','Users','Control','Owner/Controller','Calc/Catalog'] as $file)require $P.'/server/'.$file.'.php';
function ok($b,$test){if(!$b)throw new \Exception('FAIL '.$test);echo "$test OK\n";}
function reject($fn,$code,$label){try{$fn();}catch(HttpException $e){ok($e->status===$code,$label);return;}throw new \Exception('FAIL not rejected: '.$label);}
function req($m,$path,$data=[]){$r=new Request($m,$path,[]);(new \ReflectionProperty(Request::class,'json'))->setValue($r,$data);return $r;}
$db=Database::$db=new \PDO('sqlite::memory:');
$db->setAttribute(\PDO::ATTR_DEFAULT_FETCH_MODE,\PDO::FETCH_ASSOC);
$db->setAttribute(\PDO::ATTR_ERRMODE,\PDO::ERRMODE_EXCEPTION);
$db->exec("CREATE TABLE brands(id INTEGER PRIMARY KEY,kind,name,country,active);
INSERT INTO brands VALUES(1,'hardware','VHS','',1),(2,'hardware','AGB','it',1),(3,'profile','PROPLEX','',1);
CREATE TABLE hardware(id INTEGER PRIMARY KEY,name,kind,brand_id,active);
INSERT INTO hardware VALUES(1,'VHS стандарт','window',1,1),(2,'AGB ARTech','window',2,1),(3,'Свой набор','window',NULL,1),(4,'Дверь AGB','door',2,1);
CREATE TABLE hw_kits(id INTEGER PRIMARY KEY,name,brand,active,sort);
INSERT INTO hw_kits VALUES(1,'Поворот','HOPO',1,1),(2,'Поворот','vhs',1,2),(3,'Без бренда','',1,3);
CREATE TABLE hw_catalogs(id INTEGER PRIMARY KEY,name,brand,brand_id,active,sort);
INSERT INTO hw_catalogs VALUES(1,'VHS','VHS',1,1,1),(2,'AGB','AGB',2,1,2);
CREATE TABLE systems(id INTEGER PRIMARY KEY,code,active,sort,name);");
$key=bin2hex(random_bytes(32));
foreach(['CONTROL_URL'=>'https://win.example.org','CONTROL_CODE'=>'qa','CONTROL_KEY'=>$key,'APP_URL'=>'https://qa.example.org','CONTROL_PANEL'=>'','CONTROL_OWNERS'=>''] as $k=>$v)Env::set($k,$v);
$lic=fn($mods)=>json_encode(['code'=>'qa','status'=>'active','paid_until'=>date('Y-m-d',strtotime('+30 days')),'grace_days'=>0,'modules'=>$mods]);
$put=function($mods)use($lic,$key){$j=$lic($mods);ok(Licence::store($j,Licence::sign($j,$key)),'licence stored '.json_encode($mods));};

// 1. Без ключа — всё разрешено
$put(['deny'=>[]]);
ok(!Licence::hwRestricted(),'no key: not restricted');
$cat=new Calc\Catalog();
ok(count($cat->windowSets())===3 && count($cat->hwKits())===3,'no key: all sets and kits');
ok($cat->hardware(2)['name']==='AGB ARTech','no key: AGB set opens');
Licence::gate(req('POST','/admin/hardware',['name'=>'x','brand_id'=>2]));
ok(true,'no key: create AGB set allowed');

// 2. Разрешён только VHS (регистр не важен)
$put(['deny'=>[],'hw_brands'=>['vhs']]);
ok(Licence::hwRestricted(),'restricted');
$cat=new Calc\Catalog();
ok(array_column($cat->windowSets(),'id')==[1,3],'window sets: VHS + без бренда');
ok(array_column($cat->hwKits(),'id')==[2,3],'alu kits: vhs + без бренда');
ok($cat->hardware(1)['id']==1 && $cat->hardware(3)['id']==3,'allowed sets open');
reject(fn()=>$cat->hardware(2),403,'AGB set blocked in calc');
reject(fn()=>$cat->hardware(4),403,'AGB door set blocked in calc');
ok(array_column(Licence::filterHardware($db->query('SELECT * FROM hw_catalogs')->fetchAll()),'id')==[1],'catalogs filtered');
reject(fn()=>Licence::gate(req('POST','/admin/hardware',['name'=>'x','brand_id'=>2])),403,'create set of denied brand');
Licence::gate(req('POST','/admin/hardware',['name'=>'x','brand_id'=>1])); ok(true,'create set of allowed brand');
Licence::gate(req('POST','/admin/hardware',['name'=>'x'])); ok(true,'create own set without brand');
Licence::gate(req('PUT','/admin/hardware/1',['name'=>'VHS новое имя','brand_id'=>1])); ok(true,'edit set keeping brand');
Licence::gate(req('PUT','/admin/hardware/3',['brand_id'=>1])); ok(true,'own set may join an allowed brand');
reject(fn()=>Licence::gate(req('PUT','/admin/hardware/2',['brand_id'=>null])),403,'cannot strip a denied brand from its set'); reject(fn()=>Licence::gate(req('PUT','/admin/hardware/2',['brand_id'=>1])),403,'cannot move a denied set to an allowed brand'); reject(fn()=>Licence::gate(req('PUT','/admin/hardware/1',['brand_id'=>2])),403,'cannot move a set to a denied brand');
reject(fn()=>Licence::gate(req('PUT','/admin/brands/1',['name'=>'AGB'])),403,'cannot rename hardware brand');
Licence::gate(req('PUT','/admin/brands/1',['name'=>'VHS','country'=>'tr'])); ok(true,'edit brand country');
Licence::gate(req('PUT','/admin/brands/3',['name'=>'PROPLEX 2'])); ok(true,'profile brand untouched');
reject(fn()=>Licence::gate(req('POST','/admin/brands',['kind'=>'hardware','name'=>'Roto'])),403,'cannot add denied hardware brand');
Licence::gate(req('POST','/admin/brands',['kind'=>'hardware','name'=>'VHS'])); ok(true,'add allowed hardware brand');
reject(fn()=>Licence::gate(req('PUT','/admin/hw_kits/2',['brand'=>'HOPO'])),403,'cannot rebrand alu kit');
Licence::gate(req('PUT','/admin/hw_kits/2',['brand'=>'VHS','price'=>5])); ok(true,'edit alu kit same brand');
Licence::gate(req('GET','/admin/hardware')); ok(true,'GET passes');

// 3. Пустой список — только наборы без бренда
$put(['deny'=>[],'hw_brands'=>[]]);
$cat=new Calc\Catalog();
ok(array_column($cat->windowSets(),'id')==[3] && array_column($cat->hwKits(),'id')==[3],'empty list: only unbranded');

// 4. Панель: сохранение ключа
$f=new \ReflectionMethod(Controllers\ControlController::class,'fields');
$run=fn($mods)=>json_decode($f->invoke(null,['modules'=>$mods],false,1)['modules'],true);
ok(!array_key_exists('hw_brands',$run(['deny'=>[]])),'panel: no key kept as "all"');
ok($run(['deny'=>[],'hw_brands'=>null])===$run(['deny'=>[]]),'panel: null = all');
ok($run(['deny'=>[],'hw_brands'=>[' VHS ','VHS','AGB']])['hw_brands']===['VHS','AGB'],'panel: trimmed and unique');
ok($run(['deny'=>[],'hw_brands'=>[]])['hw_brands']===[],'panel: empty list kept');
reject(fn()=>$run(['deny'=>[],'hw_brands'=>'VHS']),422,'panel: not a list');
reject(fn()=>$run(['deny'=>[],'hw_brands'=>['']]),422,'panel: empty name');
echo "ALL DONE\n";
