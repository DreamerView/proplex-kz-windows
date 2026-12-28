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

$issue=['kind'=>'user_password','id'=>7,'login'=>'pilot-test','before'=>'admin'];
$send=fn($data)=>Controllers\ControlController::command(requestFor($data),['id'=>$created['id']]);
reject(fn()=>$send($issue),409,'reject outdated copy');
$list=[['id'=>7,'login'=>'pilot-test','role'=>'admin','active'=>1],['id'=>8,'login'=>'mgr','role'=>'manager','active'=>1],['id'=>9,'login'=>'off','role'=>'manager','active'=>0]];
$db->prepare('UPDATE ctl_copies SET stats=?')->execute([json_encode(['site'=>$input['domain'],'owner_protocol'=>3,'staff'=>$list])]);
reject(fn()=>$send(['id'=>8]+$issue),409,'reject id mismatch');
reject(fn()=>$send(['before'=>'manager']+$issue),409,'reject role mismatch');
reject(fn()=>$send(['id'=>9,'login'=>'off','before'=>'manager']+$issue),409,'reject blocked user');
$reset=$send($issue);
$reset2=$send(['id'=>8,'login'=>'mgr','before'=>'manager']+$issue);
reject(fn()=>$send($issue),409,'no overlapping resets');
$status=Controllers\ControlController::show(new Request('GET','/control/copies', ['task_status'=>$reset['task']]),['id'=>$created['id']]);
ok($status===['data'=>['status'=>'queued']],'status without private settings');
$messages=$db->query("SELECT payload FROM ctl_tasks WHERE kind='user_password' ORDER BY id")->fetchAll(\PDO::FETCH_COLUMN);
$payload=json_decode($messages[0],true);
ok(count($messages)===2 && !str_contains($messages[0],$reset['account']['password']) && password_verify($reset['account']['password'],$payload['hash']),'hash only');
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
    reject(fn()=>Licence::gate(new Request('GET','/systems/2',[])),403,'profile URL blocked');
}

if(str_contains(file_get_contents(__DIR__.'/../server/Control.php'),"case 'user_password'")){
    $db->exec("INSERT INTO users(id,login,name,role,active,caps,must_change_password) VALUES(7,'pilot-test','Pilot','admin',1,'keep',0),(8,'mgr-b','Office','manager',1,'same',0)");
    $resetRun=fn($data)=>$run->invoke(null,['id'=>42,'kind'=>'user_password','data'=>$data]);
    foreach([['id'=>77],['login'=>'bad'],['before'=>'manager'],['hash'=>'bad']] as $bad)ok(!$resetRun($bad+$payload)['ok'],'reject stale or invalid '.key($bad));
    $db->exec("UPDATE users SET active=0 WHERE id=7");
    ok(!$resetRun($payload)['ok'],'no reactivation');
    $db->exec("UPDATE users SET active=1 WHERE id=7");
    ok($resetRun($payload)['ok'],'admin issued');
    $manager=json_decode($messages[1],true);
    $manager['login']='mgr-b';
    ok($resetRun($manager)['ok'],'manager issued');
    foreach([7=>[$reset,'admin','keep'],8=>[$reset2,'manager','same']] as $id=>[$response,$role,$caps]){
        $row=$db->query("SELECT * FROM users WHERE id=$id")->fetch();
        ok($row['role']===$role && $row['caps']===$caps && $row['must_change_password'] && password_verify($response['account']['password'],$row['password_hash']),'forced change without role or permission changes '.$role);
    }
}

require __DIR__.'/../server/Controllers/SystemController.php';
$service=Controllers\SystemController::class;
$brand=new \ReflectionMethod($service,'brand');
ok($brand->invoke(null)['name']==='qa','licence fallback');
$access=new \ReflectionMethod(Auth::class,'visibleLicence');
foreach(['manager','worker','technologist'] as $role){
    $limited=$access->invoke(null,['role'=>$role]);
    ok(!isset($limited['paid_until']) && !isset($limited['contact']) && !isset($limited['notice']) && $limited['modules']['systems']===['A'],'no billing '.$role);
}
ok(isset($access->invoke(null,['role'=>'admin'])['paid_until']),'admin billing');
$u->setValue(null,['id'=>1,'role'=>'manager','caps'=>'company']);
$storeBrand=fn($name,$logo)=>$service::saveBrand(requestFor(compact('name','logo')));
reject(fn()=>$storeBrand('Other',''),403,'no logo without admin');
$u->setValue(null,['id'=>1,'role'=>'admin']);
reject(fn()=>$storeBrand('Test','data:image/svg+xml;base64,PHN2Zy8+'),422,'reject SVG');
reject(fn()=>$storeBrand('Test','data:image/png;base64,YWJj'),422,'reject fake PNG');
reject(fn()=>$storeBrand(str_repeat('A',61),''),422,'name length');
$im=imagecreatetruecolor(75,36);ob_start();imagepng($im);$logo='data:image/png;base64,'.base64_encode(ob_get_clean());
$storeBrand('OV Test',$logo);
ok($brand->invoke(null)['name']==='OV Test' && str_starts_with($brand->invoke(null)['logo'],'data:image/png;base64,'),'scoped branding');
$storeBrand('','');
ok($brand->invoke(null)['name']==='qa' && $brand->invoke(null)['logo']==='','remove logo and use licence');
unlink(BASE_PATH.'/storage/identity.json');
