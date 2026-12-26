<?php
declare(strict_types=1);
require __DIR__.'/../server/Http.php';
require __DIR__.'/../server/Xlsx.php';
require __DIR__.'/../server/Controllers/UnifiedPriceController.php';
use App\Controllers\UnifiedPriceController as U;
use App\HttpException;
use App\Xlsx;
$eq=static function($actual,$expected){if($actual!==$expected)throw new RuntimeException('Mismatch: '.var_export($actual,true).' vs '.var_export($expected,true));};
foreach([['',1,null],['0',1,0.0],['1250',1,1250.0],['1 250,50',1,1250.5],['1\u{00A0}250.5',1,1250.5],['0.0001',10,0.001]] as [$v,$scale,$expected])$eq(U::price(str_replace('\\u{00A0}',"\u{00A0}",$v),$scale),$expected);
foreach(['-10','1,000.50','abc','100 ₸','1e4','1000000000','0.0001'] as $v){try{U::price($v);throw new RuntimeException('Accepted invalid price '.$v);}catch(HttpException $e){}}
if(!Xlsx::available())throw new RuntimeException('PHP zip/xml extensions required');
$file=tempnam(sys_get_temp_dir(),'price-test-');
try{
 Xlsx::write($file,[['name'=>'Прайс','cols'=>[20,15,18],'rows'=>[['Прайс'],['Артикул','Цена','Код'],['001',['v'=>null,'s'=>'entry'],'abc'],['002',['v'=>0,'s'=>'entry'],'def'],['003',['v'=>0.0001,'s'=>'entry'],'ghi']], 'styles'=>[0=>'title',1=>'head'],'filter'=>2,'freeze'=>2]]);
 $list=Xlsx::read($file,15,10);
 $eq($list[2][0],'001'); $eq((string)($list[2][1]??''),'');$eq((float)$list[3][1],0.0);$eq((float)$list[4][1],0.0001);
} finally {unlink($file);}
echo "Unified price checks passed\n";
