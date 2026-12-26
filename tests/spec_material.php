<?php
declare(strict_types=1);
require dirname(__DIR__).'/server/bootstrap.php';
use App\Database;
use App\Auth;
use App\Licence;
use App\Request;
use App\HttpException;
use App\Migrator;
use App\Controllers\MaterialCardController as Card;
function ok(bool $v,string $msg):void{if(!$v)throw new RuntimeException($msg);}
function denied(callable $test,int $status):void{
    try{$test();}catch(HttpException $e){ok($e->status===$status,'Неверный статус: '.$e->status.' '.$e->getMessage());return;}throw new RuntimeException('Ожидалась ошибка '.$status);
}
function req(array $data=[]):Request{$r=new Request('PUT','/material-cards/articles/1',[]);(new ReflectionProperty(Request::class,'json'))->setValue($r,$data);return $r;}
function role(string $role,string $caps=''):void{(new ReflectionProperty(Auth::class,'user'))->setValue(null,['id'=>1,'name'=>'Тест','role'=>$role,'caps'=>$caps]);}
$pdo=Database::pdo();
foreach(Migrator::split(file_get_contents(BASE_PATH.'/database/migrations/210_material_photos.sql')) as $sql)$pdo->exec($sql);
$pdo->exec("CREATE TABLE pw_articles(id INT PRIMARY KEY,system_id INT NULL,sku VARCHAR(80),name VARCHAR(160),supplier_id INT NULL,unit VARCHAR(10),price DECIMAL(12,3),lam_price DECIMAL(12,3) NULL,currency VARCHAR(3),reinf_cat_id INT NULL)");
$pdo->exec("CREATE TABLE pw_systems(id INT PRIMARY KEY,code VARCHAR(80))");
$pdo->exec("CREATE TABLE pw_suppliers(id INT PRIMARY KEY)");
$pdo->exec("CREATE TABLE pw_glass(id INT PRIMARY KEY,name VARCHAR(160),formula VARCHAR(80),supplier_id INT NULL,price_m2 DECIMAL(12,3))");
$pdo->exec("CREATE TABLE pw_hw_catalogs(id INT PRIMARY KEY,name VARCHAR(160),currency VARCHAR(3),supplier_id INT NULL,brand VARCHAR(80),brand_id INT NULL)");
$pdo->exec("CREATE TABLE pw_hw_articles(id INT PRIMARY KEY,catalog_id INT,name VARCHAR(160),sku VARCHAR(80),unit VARCHAR(10),price DECIMAL(12,3),supplier_id INT NULL,note VARCHAR(255))");
$pdo->exec("CREATE TABLE pw_hw_items(id INT PRIMARY KEY,article_id INT,sku VARCHAR(80),name VARCHAR(160),unit VARCHAR(10))");
$pdo->exec("CREATE TABLE pw_hw_kits(id INT PRIMARY KEY,name VARCHAR(160),sku VARCHAR(80),brand VARCHAR(80),price DECIMAL(12,3),price_black DECIMAL(12,3))");
$pdo->exec("CREATE TABLE pw_audit(id INT AUTO_INCREMENT PRIMARY KEY,user_id INT,user_name VARCHAR(160),entity VARCHAR(80),entity_id INT,order_id INT NULL,action VARCHAR(80),summary VARCHAR(255),changes TEXT NULL)");
$pdo->exec("INSERT INTO pw_systems VALUES(1,'S1'),(2,'S2')");
$pdo->exec("INSERT INTO pw_articles VALUES(1,1,'207','Рама',NULL,'м',100,NULL,'KZT',NULL),(2,2,'207','Другая рама',NULL,'м',200,NULL,'KZT',NULL),(3,1,'MET','Металл',NULL,'м',300,NULL,'KZT',7)");
$pdo->exec("INSERT INTO pw_suppliers VALUES(9)");
$pdo->exec("INSERT INTO pw_hw_catalogs VALUES(1,'H1','RUB',9,'A',NULL),(2,'H2','KZT',NULL,'B',NULL)");
$pdo->exec("INSERT INTO pw_hw_articles VALUES(1,1,'Ручка','H','шт',25,NULL,''),(2,2,'Петля','H','шт',30,NULL,'')");
$pdo->exec("INSERT INTO pw_hw_items VALUES(1,1,'H','Ручка','шт')");
role('admin');
$p=['table'=>'articles','id'=>'1'];
$png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jG1sAAAAASUVORK5CYII=';
ok(Card::validatePhoto($png)[0]==='image/png','PNG');
denied(fn()=>Card::validatePhoto(base64_encode('<svg/>')),422);
denied(fn()=>Card::validatePhoto(str_repeat('A',1500000)),422);
$old=Card::show(req(),$p)['data'];
ok((float)$old['fields']['price']===100.0,'исходная цена');
$changed=Card::save(req(['name'=>'Рама новая','supplier_id'=>9,'price'=>105,'expected'=>array_intersect_key($old['fields'],array_flip(['name','supplier_id','price'])),'photo'=>$png,'photo_revision'=>'']),$p)['data'];
ok($changed['fields']['name']==='Рама новая'&&(int)$changed['fields']['supplier_id']===9&&(float)$changed['fields']['price']===105.0,'сохранение');
ok(strlen($changed['revision'])===32,'фото');
ok((float)$pdo->query('SELECT price FROM pw_articles WHERE id=2')->fetchColumn()===200.0,'другая запись с тем же SKU не меняется');
ok(isset(((array)Card::index()['data'])['articles:1']),'индекс');
denied(fn()=>Card::save(req(['price'=>1,'expected'=>['price'=>100]]),$p),409);
denied(fn()=>Card::save(req(['photo'=>null,'photo_revision'=>'']),$p),409);
denied(fn()=>Card::save(req(['system_id'=>2,'expected'=>['system_id'=>1]]),$p),422);
denied(fn()=>Card::save(req(['supplier_id'=>99,'expected'=>['supplier_id'=>9]]),$p),422);
denied(fn()=>Card::save(req(['price'=>1,'expected'=>['price'=>300]]),['table'=>'articles','id'=>'3']),422);
$h=['table'=>'hw_articles','id'=>'1'];$hr=Card::show(req(),$h)['data'];
ok($hr['currency']==='RUB'&&(int)$hr['inherited_supplier']===9,'валюта и поставщик каталога');
Card::save(req(['name'=>'Ручка исправлена','expected'=>['name'=>'Ручка']]),$h);
ok($pdo->query('SELECT name FROM pw_hw_items WHERE id=1')->fetchColumn()==='Ручка исправлена','штатная синхронизация');
role('manager','catalog');denied(fn()=>Card::show(req(),$p),403);
role('manager','cost');denied(fn()=>Card::save(req(['photo'=>null,'photo_revision'=>$changed['revision']]),$p),403);
role('admin');
// Эмуляция уже проверенного лицензией набора разрешений; не трогаем ни одного реального файла лицензии.
(new ReflectionProperty(Licence::class,'lic'))->setValue(null,['modules'=>['systems'=>['S1'],'hw_brands'=>['A']]]);
(new ReflectionProperty(Licence::class,'read'))->setValue(null,true);
denied(fn()=>Card::show(req(),['table'=>'articles','id'=>'2']),403);
denied(fn()=>Card::show(req(),['table'=>'hw_articles','id'=>'2']),403);
Card::save(req(['photo'=>null,'photo_revision'=>$changed['revision']]),$p);
ok(!isset(((array)Card::index()['data'])['articles:1']),'удаление фото');
ok((int)$pdo->query('SELECT COUNT(*) FROM pw_audit')->fetchColumn()>=4,'журнал');
echo "Все проверки карточки на тестовой MySQL пройдены\n";
