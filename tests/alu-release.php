<?php
declare(strict_types=1);
namespace App;
if (PHP_SAPI !== 'cli') exit;
require __DIR__.'/../server/Orders.php';
class HttpException extends \Exception {}
class Database {
    public static array $rows;
    public static function table($name) { return $name; }
    public static function pdo() { return new self; }
    public function prepare($sql) { return $this; }
    public function execute($args) {}
    public function fetchAll() { return self::$rows; }
}
foreach ([['alu',true,true],['alu',true,false],['alu',false,true],['alu',false,false],['pvc',true,true]] as [$material,$frozen,$bad]) {
    $r=['geometry'=>compact('material'),'alu_review'=>['stops'=>$bad?['test']:[],'est'=>2]];
    $encoded=json_encode($r);
    Database::$rows=[['snapshot'=>$encoded,'position'=>3,'construction'=>$r,'frozen'=>$frozen?$encoded:null]];
    $blocked=false;
    try { Orders::checkAluRelease(123); }
    catch (HttpException $e) { $blocked=$e->getCode()===422 && str_contains($e->getMessage(),'test'); }
    if ($blocked!==($bad && $material==='alu')) throw new \RuntimeException('Unexpected release result');
}
foreach ([false,true] as $failure) {
    $stops=['AWD65.15.06 — на листе 3-7 нет длины Т-закладных.'];
    if ($failure) $stops[]='Не пройдена оценка прогиба по ветру';
    Database::$rows=[['position'=>7,'frozen'=>json_encode(['geometry'=>['material'=>'alu'],'alu_review'=>compact('stops')])]];
    $blocked=false;
    try { Orders::checkAluRelease(123); }
    catch (HttpException $e) { $blocked=str_contains($e->getMessage(),'прогиба'); }
    if ($blocked!==$failure) throw new \RuntimeException('Frozen review policy');
}
echo "Release checks OK\n";
namespace App\Calc;
class Catalog {}
class Engine {
    public function calculate($r) { return $r; }
}
