<?php
namespace App;
if(PHP_SAPI!=='cli')exit;
define('BASE_PATH',sys_get_temp_dir().'/owner-'.bin2hex(random_bytes(8)));
mkdir(BASE_PATH.'/storage',0700,true);
register_shutdown_function(function(){@unlink(BASE_PATH.'/storage/licence.json');@rmdir(BASE_PATH.'/storage');@rmdir(BASE_PATH);});
class Audit {static function log(...$x){}}
class Database {static $db;static function pdo(){return self::$db;}static function table($s){return $s;}}
foreach(['Env','Http','Auth','Licence','Users','Control','Owner/Controller','Calc/Catalog'] as $file)require __DIR__.'/../server/'.$file.'.php';
function ok($b,$test){if(!$b)throw new \Exception($test);echo "$test OK\n";}
$db=Database::$db=new \PDO('sqlite::memory:');
$db->setAttribute(\PDO::ATTR_DEFAULT_FETCH_MODE,\PDO::FETCH_ASSOC);
$db->sqliteCreateFunction('NOW',fn()=>date('Y-m-d H:i:s'));
$db->sqliteCreateFunction('IF',fn($x,$y,$z)=>$x?$y:$z);
$db->exec("CREATE TABLE users(id INTEGER PRIMARY KEY,login unique,name,role,active default 1,caps,phone,password_hash,dealer_id,must_change_password INTEGER DEFAULT 0,failed DEFAULT 0,locked_until);
CREATE TABLE staff(user_id,area);
CREATE TABLE systems(id INTEGER PRIMARY KEY,code,active,sort,name);
INSERT INTO systems VALUES(1,'A',1,1,'A'),(2,'B',1,2,'B');
CREATE TABLE ctl_copies(id INTEGER PRIMARY KEY,code,secret,domain,status,stats,version,update_error,last_seen_at,plan,seats,modules,paid_until,grace_days,notice,name,channel);
CREATE TABLE ctl_tasks(id INTEGER PRIMARY KEY,copy_id,runner,kind,payload,status,created_by,created_at,started_at,finished_at,result)");
foreach(['APP_URL'=>'https://win.proplex.kz','CONTROL_PANEL'=>'1','CONTROL_OWNERS'=>'','CONTROL_URL'=>'','CONTROL_CODE'=>'','CONTROL_KEY'=>''] as $k=>$v)Env::set($k,$v);
$u=new \ReflectionProperty(Auth::class,'user');
$u->setValue(null,['id'=>1,'login'=>'demo','role'=>'admin','name'=>'QA']);
ok(!Control::owner(),'no owner configured');
Env::set('CONTROL_OWNERS','other');
ok(!Control::owner()&&!Auth::can('system'),'other admin');
Env::set('CONTROL_OWNERS','demo');
ok(Control::owner(),'owner');

require __DIR__.'/../server/Controllers/CrmController.php';
function requestFor(array $data){
    $r=new Request('POST','/control/copies',[]);
    (new \ReflectionProperty(Request::class,'json'))->setValue($r,$data);
    return $r;
}
function reject($fn,$code,$label){
    try{$fn();throw new \Exception($label);}catch(HttpException $e){ok($e->status===$code,$label);}
}
$input=['name'=>'Demo','code'=>'test-win','domain'=>'test-win.proplex.kz','paid_until'=>date('Y-m-d',strtotime('+1 day')),
    'modules'=>['systems'=>['A'],'strict_expiry'=>true],'issue_admin'=>true,'admin_login'=>'demo-owner'];
$store=fn($data)=>Controllers\ControlController::store(requestFor($data));
reject(fn()=>$store(['domain'=>'win.proplex.kz']+$input),422,'reject WIN');
reject(fn()=>$store(['paid_until'=>'2001-01-01']+$input),422,'past expiry');
reject(fn()=>$store(['modules'=>['systems'=>['C'],'strict_expiry'=>true]]+$input),422,'unknown profile');
$db->exec("CREATE TRIGGER simulated BEFORE INSERT ON ctl_tasks BEGIN SELECT RAISE(ABORT,'test'); END");
try{$store($input);throw new \Exception('rollback');}catch(\PDOException $e){ok(!$db->query('SELECT count(*) FROM ctl_copies')->fetchColumn(),'atomic rollback');}
$db->exec("DROP TRIGGER simulated");
$created=$store($input);
$firm=Control::copy($created['id']);
$queued=json_decode($db->query('SELECT payload FROM ctl_tasks')->fetchColumn(),true);
ok(password_verify($created['admin']['password'],$queued['hash'])&&!str_contains(json_encode($queued),$created['admin']['password']),'issued once');
ok(json_decode(Control::licence($firm),true)['modules']['systems']===['A'],'selected systems');
reject(fn()=>$store($input),422,'duplicate');
reject(fn()=>Controllers\ControlController::update(requestFor(['paid_until'=>'']),['id'=>$created['id']]),422,'cannot clear strict date');
ok(Control::payState(['paid_until'=>'2001-01-01']+$firm)['mode']==='suspended','strict expiry');
ok(Control::payState(['status'=>'suspended']+$firm)['mode']==='suspended','suspension');
$db->prepare('UPDATE ctl_copies SET stats=?')->execute([json_encode(['owner_protocol'=>2,'staff'=>[['role'=>'admin','id'=>1,'login'=>'demo','active'=>1]]])]);
reject(fn()=>Controllers\ControlController::command(requestFor(['kind'=>'user_edit','role'=>'admin','id'=>1,'login'=>'demo','active'=>false]),['id'=>$created['id']]),409,'sole admin');
$db->exec("DELETE FROM ctl_tasks;DELETE FROM ctl_copies");
$key=bin2hex(random_bytes(32));
foreach(['qa','qb'] as $code)$db->prepare("INSERT INTO ctl_copies(code,domain,secret,name,status,stats,seats,modules,paid_until,grace_days) VALUES(?,?,?,?,'active',?,?,?,?,0)")->execute([$code,$code.'.example.org',$code==='qa'?$key:bin2hex(random_bytes(32)),$code,json_encode(['owner_protocol'=>2,'staff'=>[]]),json_encode(['office'=>1]),json_encode(['deny'=>['cost'],'systems'=>['A']]),date('Y-m-d',strtotime('+5 days'))]);
$r=new Request('POST','/control/copies/1/command',[]);
(new \ReflectionProperty(Request::class,'json'))->setValue($r,['kind'=>'user_create','login'=>'mgr','role'=>'manager','name'=>'Test']);
$ans=Controllers\ControlController::command($r,['id'=>1]);
Control::$raw=json_encode(['ts'=>time(),'stats'=>['owner_protocol'=>2,'site'=>'qa.example.org','version'=>1]]);
$_SERVER['HTTP_X_PW_COPY']='qb';
$_SERVER['HTTP_X_PW_SIGN']=Licence::sign(Control::$raw,$key);
try{Control::receive($r);throw new \Exception('cross copy');}catch(HttpException $e){ok($e->status===403,'copy isolation');}
$_SERVER['HTTP_X_PW_COPY']='qa';
$res=Control::receive($r);
ok(!str_contains($res['cmds'],$ans['account']['password']),'password not queued');
foreach(['CONTROL_URL'=>'https://win.proplex.kz','CONTROL_CODE'=>'qa','CONTROL_KEY'=>$key,'APP_URL'=>'https://qa.example.org'] as $k=>$v)Env::set($k,$v);
ok(!Control::owner()&&!Control::panel(),'managed site');
ok(!Licence::store($res['lic'],'bad')&&Licence::store($res['lic'],$res['lic_sig']),'signed licence');
ok(!Auth::can('cost')&&Auth::can('orders'),'denied admin capability');
$cat=new Calc\Catalog();
ok(array_column($cat->systems(),'code')===['A'],'profiles');
try{$cat->system(2);throw new \Exception('profile not blocked');}catch(HttpException $e){ok($e->status===403,'direct profile');}
$run=new \ReflectionMethod(Control::class,'run');
$c=json_decode($res['cmds'],true)[0];
$out=$run->invoke(null,$c);
ok($out['ok'],$out['msg']);
ok(password_verify($ans['account']['password'],$db->query("SELECT password_hash FROM users")->fetchColumn()),'credential');
$c['data']['login']='mgr2';
$out=$run->invoke(null,$c);
ok(!$out['ok']&&$db->query('SELECT COUNT(*) FROM users')->fetchColumn()==1,'seat limit');
$out=$run->invoke(null,['kind'=>'user_edit','data'=>['id'=>1,'login'=>'mgr','before'=>'manager','role'=>'manager','active'=>false]]);
ok($out['ok']&&!$db->query('SELECT active FROM users')->fetchColumn(),'block employee');

if (str_contains(file_get_contents(__DIR__.'/../server/Control.php'),'must_change_password')) {
    ok((int)$db->query('SELECT must_change_password FROM users')->fetchColumn()===1,'employee change required');
    $out=$run->invoke(null,['id'=>3,'kind'=>'reset_admin','data'=>$queued]);
    ok($out['ok']&&(int)$db->query("SELECT must_change_password FROM users WHERE role='admin'")->fetchColumn()===1,'initial admin change required');
    reject(fn()=>Licence::gate(new Request('POST','/system/migrate',[])),403,'managed migrations blocked');
    reject(fn()=>Licence::gate(new Request('GET','/bases/2',[])),403,'profile URL blocked');
}
