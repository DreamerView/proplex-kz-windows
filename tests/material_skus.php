<?php
declare(strict_types=1);
namespace App {
    final class Database {
        public static \PDO $db;
        public static function pdo(): \PDO {return self::$db;}
        public static function table(string $t): string {return '`pw_'.$t.'`';}
    }
    final class HttpException extends \RuntimeException {}
}
namespace {
    use App\Database;
    use App\Controllers\MaterialCardController as Card;
    require __DIR__.'/../server/Controllers/MaterialCardController.php';
    Database::$db = new PDO('mysql:host=127.0.0.1;port=3306;dbname=material_test;charset=utf8mb4','root','testpass',[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
    $db=Database::pdo();
    $db->exec(file_get_contents(__DIR__.'/../database/migrations/211_material_skus.sql'));
    $db->exec('CREATE TABLE pw_articles(id INT PRIMARY KEY, sku VARCHAR(120), price DECIMAL(10,2))');
    $db->exec("INSERT INTO pw_articles VALUES(1,'ORIG1',100),(2,'ORIG2',200)");
    $db->exec('CREATE TABLE pw_material_photos(table_name VARCHAR(32),row_id INT,revision VARCHAR(32),PRIMARY KEY(table_name,row_id))');
    $db->exec("INSERT INTO pw_material_photos VALUES('articles',1,'image-1')");
    $put=new ReflectionMethod(Card::class,'saveAlias');$get=new ReflectionMethod(Card::class,'alias');
    $a=['id'=>1,'sku'=>'ORIG1'];$b=['id'=>2,'sku'=>'ORIG2'];
    function check($v,string $msg):void{if(!$v)throw new RuntimeException($msg);}
    $put->invoke(null,'articles',$a,'SUP1');
    check($get->invoke(null,'articles',1)==='SUP1','Alias saved');
    foreach(['ORIG1','SUP1'] as $bad){
        try{$put->invoke(null,'articles',$b,$bad);throw new LogicException('Duplicate accepted');}
        catch(App\HttpException $e){check($e->getCode()===409,'Conflict status');}
    }
    $put->invoke(null,'articles',$a,'0');
    check($get->invoke(null,'articles',1)==='0','Zero alias preserved');
    $put->invoke(null,'articles',$a,'');
    check($get->invoke(null,'articles',1)==='','Reset alias');
    check($db->query('SELECT sku FROM pw_articles WHERE id=1')->fetchColumn()==='ORIG1','Technical SKU intact');
    check((float)$db->query('SELECT price FROM pw_articles WHERE id=1')->fetchColumn()===100.0,'Price intact');
    check($db->query("SELECT revision FROM pw_material_photos WHERE row_id=1")->fetchColumn()==='image-1','Photo intact');
    check(Card::validateSku('  A-123  ')==='A-123','Trim');
    try{Card::validateSku("A\nB");throw new LogicException('Control characters accepted');}catch(App\HttpException $e){check($e->getCode()===422,'Invalid alias status');}
    echo "Material alias storage: passed\n";
}
