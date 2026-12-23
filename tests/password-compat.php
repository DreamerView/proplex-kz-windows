<?php
declare(strict_types=1);
namespace App;
use App\Controllers\{ControlController, SystemController};
if (PHP_SAPI !== 'cli') exit;
ob_start();
define('BASE_PATH',sys_get_temp_dir().'/win-compat-'.bin2hex(random_bytes(12)));
mkdir(BASE_PATH.'/storage/update',0700,true);
register_shutdown_function(static function () {
    if (session_status()===PHP_SESSION_ACTIVE) session_write_close();
    $files = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator(BASE_PATH,\FilesystemIterator::SKIP_DOTS),\RecursiveIteratorIterator::CHILD_FIRST);
    foreach ($files as $f) $f->isDir() ? rmdir($f->getPathname()) : unlink($f->getPathname());
    rmdir(BASE_PATH);
});
class Audit {static function log(...$args){}}
foreach (['Env','Database','Http','Auth','Licence','Users','Control','Updater','Owner/Controller',
    'Controllers/SystemController','Controllers/ShopController'] as $f) require __DIR__.'/../server/'.$f.'.php';
function check(bool $test,string $label):void {
    if (!$test) throw new \RuntimeException($label);
    echo "$label OK\n";
}
function denied(callable $fn, int $status, string $label):void {
    try {$fn();} catch (HttpException $e) {check($e->status===$status,$label);return;}
    throw new \RuntimeException($label);
}
function post(string $url,array $data): Request {
    $r=new Request('POST',$url,[]);
    (new \ReflectionProperty(Request::class,'json'))->setValue($r,$data);
    return $r;
}
foreach (['DB_PREFIX'=>'pw_','CONTROL_PANEL'=>'1','CONTROL_OWNERS'=>'owner','APP_URL'=>'https://win.proplex.kz',
    'CONTROL_URL'=>'','CONTROL_KEY'=>'','CONTROL_CODE'=>'','MODULES'=>''] as $k=>$v) Env::set($k,$v);
$db=new \PDO('sqlite::memory:');
$db->setAttribute(\PDO::ATTR_DEFAULT_FETCH_MODE,\PDO::FETCH_ASSOC);
(new \ReflectionProperty(Database::class,'pdo'))->setValue(null,$db);
$db->sqliteCreateFunction('NOW',fn()=>date('c'));
$db->exec("CREATE TABLE pw_users(id INTEGER PRIMARY KEY, login, name, role, password_hash, active DEFAULT 1, phone, caps, failed DEFAULT 0, locked_until, last_login_at);
CREATE TABLE pw_schema_migrations(name);
CREATE TABLE pw_ctl_copies(id INTEGER PRIMARY KEY, status,domain,stats,name);
CREATE TABLE pw_ctl_tasks(id INTEGER PRIMARY KEY,copy_id INTEGER,runner,kind,payload,status,created_by,created_at);
CREATE TABLE pw_orders(id INTEGER PRIMARY KEY,amount); INSERT INTO pw_orders VALUES(1,9900)");
$pass=bin2hex(random_bytes(12));
$hash=password_hash($pass,PASSWORD_DEFAULT);
$db->prepare("INSERT INTO pw_users VALUES (1,'owner','Owner','admin',?,1,NULL,NULL,0,NULL,NULL)")->execute([$hash]);
$user=new \ReflectionProperty(Auth::class,'user');
$user->setValue(null,['id'=>1,'role'=>'admin','login'=>'owner','name'=>'Test']);
$db->prepare("INSERT INTO pw_ctl_copies VALUES(1,'active','test.example.org',?,'QA')")->execute([json_encode(['owner_protocol'=>3,'site'=>'test.example.org'])]);
$command=fn($sha,$kind='sync_version')=>ControlController::command(post('/control/copies',['kind'=>$kind,'sha'=>$sha]),['id'=>1]);
$files=['database/migrations/200_owner_password_change.sql','server/Auth.php','server/Users.php',
    'server/Controllers/SystemController.php','server/Control.php','client/js/router.js','client/js/views/LoginView.js','client/js/api.js','api/index.php'];
foreach ($files as $file) {
    $dir=BASE_PATH.'/'.dirname($file);
    if (!is_dir($dir)) mkdir($dir,0700,true);
    copy(__DIR__.'/../'.$file,BASE_PATH.'/'.$file);
}
$sha=bin2hex(random_bytes(20));
$short=substr($sha,0,7);
$save=fn($list)=>file_put_contents(BASE_PATH.'/storage/update/state.json',json_encode(['files'=>$list,'sha'=>$sha]));
$save($files);
denied(fn()=>$command($short),409,'pending migration');
$db->exec("INSERT INTO pw_schema_migrations VALUES('200_owner_password_change.sql')");
denied(fn()=>$command($short),409,'missing column');
$db->exec(file_get_contents(BASE_PATH.'/'.$files[0]));
check($db->query('SELECT password_hash FROM pw_users')->fetchColumn()===$hash && !$db->query('SELECT must_change_password FROM pw_users')->fetchColumn(),'existing accounts unchanged');
$save(array_slice($files,1));
denied(fn()=>$command($short),409,'old package despite local migration');
$save($files);
denied(fn()=>$command('stale'),409,'stale version confirmation');
denied(fn()=>$command($short,'update'),409,'no unpinned update');
$command($short);
$rows=$db->query("SELECT * FROM pw_ctl_tasks")->fetchAll();
check(count($rows)===1 && $rows[0]['copy_id']===1 && json_decode($rows[0]['payload'],true)===['sha'=>$sha],'single target and pinned version');
check(empty(Auth::login('owner',$pass)['user']['must_change_password']),'existing owner keeps access');
Auth::logout();
foreach (['CONTROL_URL'=>'https://win.proplex.kz','CONTROL_KEY'=>bin2hex(random_bytes(32)),'CONTROL_CODE'=>'test',
    'APP_URL'=>'https://test.example.org','CONTROL_PANEL'=>'0'] as $k=>$v) Env::set($k,$v);
$temp=bin2hex(random_bytes(12));
$db->prepare("INSERT INTO pw_users(id,login,name,role,caps,password_hash,must_change_password) VALUES(2,'qa','QA','manager','orders',?,1)")->execute([password_hash($temp,PASSWORD_DEFAULT)]);
$me=Auth::login('qa',$temp);
check($me['user']['must_change_password'] && !$me['caps'],'first login restricted');
denied(fn()=>Auth::check(new Request('GET','/orders',[])),403,'orders blocked');
$_SERVER['HTTP_X_REQUESTED_WITH']='pw';
$change=static function($old,$new) {
    $r=post('/auth/password',['current'=>$old,'password'=>$new]);
    Auth::check($r);
    Licence::gate($r);
    SystemController::password($r);
};
foreach (['empty'=>'','short'=>'abc','unchanged'=>$temp] as $case=>$new)
    denied(fn()=>$change($temp,$new),422,$case);
$next=bin2hex(random_bytes(12));
denied(fn()=>$change('invalid',$next),422,'invalid current password');
check((bool)$db->query('SELECT must_change_password FROM pw_users WHERE id=2')->fetchColumn(),'flag remains until valid change');
$change($temp,$next);
check(!Auth::user(),'previous session closed');
denied(fn()=>Auth::login('qa',$temp),401,'temporary password retired');
$me=Auth::login('qa',$next);
Auth::check(new Request('GET','/orders',[]));
check(!$me['user']['must_change_password'] && $me['user']['role']==='manager' && in_array('orders',$me['caps'],true),'login with new password and original rights');
check($db->query('SELECT amount FROM pw_orders WHERE id=1')->fetchColumn()===9900,'order preserved');
