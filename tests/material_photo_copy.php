<?php
declare(strict_types=1);
namespace App {
    final class Database {
        public static \PDO $db;
        public static function pdo(): \PDO { return self::$db; }
        public static function table(string $t): string { return '`pw_'.$t.'`'; }
    }
    final class HttpException extends \RuntimeException {}
    final class Audit { public static function log(...$args):void {} }
    final class Request {public function __construct(private array $input=[]){}public function json():array{return $this->input;}}
    final class Licence {
        public static bool $block=false;
        public static function restricted():bool{return false;}
        public static function hwRestricted():bool{return false;}
        public static function allowsHwRow(array $row):bool{return !self::$block;}
    }
    final class Auth {public static bool $admin=true;public static function need(...$caps):void{if(!self::$admin)throw new HttpException('denied',403);}public static function user():array{return ['role'=>'admin'];}}
}
namespace App\Controllers {
    // Assert that Card routes a price update to the original physical table, not a virtual table.
    final class AdminController {
        public static function update(\App\Request $r,array $p):array {
            $key=array_key_first($r->json());
            if($p['table']!=='hardware'||$key!=='price_lock')throw new \LogicException('Wrong rate target');
            \App\Database::pdo()->prepare('UPDATE pw_hardware SET price_lock=? WHERE id=?')->execute([$r->json()[$key],$p['id']]);
            return [];
        }
    }
}
namespace {
    use App\{Database,Request,Licence,Auth,HttpException};
    use App\Controllers\MaterialCardController as Card;
    require __DIR__.'/../server/Controllers/MaterialCardController.php';
    Database::$db=new PDO('mysql:host=127.0.0.1;port=3306;dbname=material_test;charset=utf8mb4','root','testpass',[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
    $db=Database::pdo();
    foreach(['210_material_photos','211_material_skus'] as $m)$db->exec(file_get_contents(__DIR__.'/../database/migrations/'.$m.'.sql'));
    $db->exec("CREATE TABLE pw_hardware(id INT PRIMARY KEY,brand_id INT,price_lock DECIMAL(12,2),price_hinge DECIMAL(12,2))");
    $db->exec("INSERT INTO pw_hardware VALUES(1,1,1500,500)");
    $db->exec("CREATE TABLE pw_hw_articles(id INT AUTO_INCREMENT PRIMARY KEY,catalog_id INT,sku VARCHAR(60),name VARCHAR(120),unit VARCHAR(10),price DECIMAL(12,2),active INT,supplier_id INT NULL)");
    $db->exec("INSERT INTO pw_hw_articles(catalog_id,sku,name,unit,price,active,supplier_id) VALUES(1,'ORIG','Lock','шт',123,1,12)");
    $db->exec("CREATE TABLE pw_hw_catalogs(id INT PRIMARY KEY,name VARCHAR(100),currency VARCHAR(3),supplier_id INT NULL)");
    $db->exec("INSERT INTO pw_hw_catalogs VALUES(1,'Test','KZT',12)");
    // minimal tables consulted by the metadata index (no photo records)
    foreach(['articles'=>'system_id INT','glass'=>'','hw_kits'=>'brand VARCHAR(40)','reinf_catalog'=>'','hw_items'=>'article_id INT,hardware_id INT','hw_options'=>'','glass_bars'=>'','glass_options'=>'','mosq_meshes'=>'','colors'=>'','acc_colors'=>'','coatings'=>'','install_services'=>''] as $t=>$extra)
        $db->exec("CREATE TABLE pw_$t(id INT PRIMARY KEY".($extra?','.$extra:'').")");
    function check($v,string $m):void{if(!$v)throw new RuntimeException($m);}
    function fails(callable $f,int $status):void{try{$f();}catch(HttpException $e){check($e->getCode()===$status,'Unexpected status');return;}throw new LogicException('Expected rejection');}
    $a=['table'=>'hw_articles','id'=>'1'];$l=['table'=>'hardware_rate_lock','id'=>'1'];$h=['table'=>'hardware_rate_hinge','id'=>'1'];
    $one='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jG1sAAAAASUVORK5CYII=';
    $two='iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAADUlEQVR4nGP4zwAE/wEHAAH/4iOeWQAAAABJRU5ErkJggg==';
    check(Card::validatePhoto($one)[0]==='image/png','first image');
    check(Card::validatePhoto($two)[0]==='image/png','second image');
    $rev=Card::save(new Request(['photo'=>$one,'photo_revision'=>'']),$a)['data']['revision'];
    check(strlen($rev)===32,'stored');
    $next=Card::save(new Request(['photo'=>$two,'photo_revision'=>$rev]),$a)['data']['revision'];
    check($next!==$rev,'revision changed');
    check($db->query("SELECT image_data FROM pw_material_photos WHERE table_name='hw_articles' AND row_id=1")->fetchColumn()===$two,'replacement bytes stored');
    fails(fn()=>Card::save(new Request(['photo'=>$one,'photo_revision'=>$rev]),$a),409);
    check(Card::show(new Request(),$l)['data']['base_rate'],'base rate card');
    Card::save(new Request(['price_lock'=>1550,'expected'=>['price_lock'=>1500],'supplier_sku'=>'LOCK-1','expected_supplier_sku'=>'','photo'=>$one,'photo_revision'=>'']),$l);
    check((float)$db->query('SELECT price_lock FROM pw_hardware')->fetchColumn()===1550.0,'lock price');
    check((float)$db->query('SELECT price_hinge FROM pw_hardware')->fetchColumn()===500.0,'hinge price untouched');
    check(Card::show(new Request(),$h)['data']['revision']==='','no cross-photo');
    check(Card::index()['aliases']->{'hardware_rate_lock:1'}==='LOCK-1','alias index');
    Licence::$block=true;fails(fn()=>Card::show(new Request(),$l),403);check(!isset(Card::index()['data']->{'hardware_rate_lock:1'}),'licensed rate index');Licence::$block=false;
    Auth::$admin=false;fails(fn()=>Card::duplicate(new Request(['name'=>'Copy','sku'=>'NEW']),$a),403);Auth::$admin=true;
    $copy=Card::duplicate(new Request(['name'=>'Copy','sku'=>'NEW','copy_photo'=>true]),$a)['data']['id'];
    check($copy!==1,'new identity');
    $new=$db->query('SELECT * FROM pw_hw_articles WHERE id='.$copy)->fetch();
    check($new['sku']==='NEW'&&(int)$new['active']===0&&(float)$new['price']===123.0&&(int)$new['supplier_id']===12,'inactive independent clone');
    check(Card::show(new Request(),['table'=>'hw_articles','id'=>$copy])['data']['revision']!==$next,'fresh copy revision');
    check($db->query('SELECT image_data FROM pw_material_photos WHERE table_name=\'hw_articles\' AND row_id='.$copy)->fetchColumn()===$two,'copy photo bytes');
    fails(fn()=>Card::duplicate(new Request(['name'=>'Copy','sku'=>'NEW']),$a),409);
    Card::save(new Request(['photo'=>null,'photo_revision'=>$next]),$a);
    check(Card::show(new Request(),$a)['data']['revision']==='','original removed');
    check(Card::show(new Request(),['table'=>'hw_articles','id'=>$copy])['data']['revision']!=='','copy retains own photo');
    echo "Upload, replacement, isolation by rate and record, duplication, permissions passed\n";
}
