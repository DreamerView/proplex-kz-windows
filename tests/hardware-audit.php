<?php
namespace App\Calc;
require __DIR__.'/../server/Calc/ReleaseCheck.php';
$a=['sku'=>'H','unit'=>'шт','qty'=>1,'range'=>['kg_to'=>90]];
$c=['sash'=>['n'=>1],'hw_kit'=>['items'=>[$a+['two'=>true]]]];
$b=['group'=>'Фурнитура','sku'=>'H','unit'=>'шт','qty'=>3,'net'=>3];
$r=['geometry'=>['cells'=>[$c,['sash'=>['n'=>2],'hw_articles'=>[$a]]]],'engineering'=>['leaves'=>[['n'=>1,'kg'=>90,'w'=>500,'h'=>700],['n'=>2,'kg'=>65,'w'=>600,'h'=>900]]],'bom'=>[$b]];
if (array_filter(ReleaseCheck::inspect($r))) throw new \Exception('matching');
$r['bom'][0]['net']=2;
if (!ReleaseCheck::inspect($r)['review']) throw new \Exception('short');
$r['engineering']['leaves'][0]['kg']=91;
if (!ReleaseCheck::inspect($r)['stop']) throw new \Exception('overweight');
$r['geometry']['cells'][0]['no_hw']=true;
$r['geometry']['cells'][1]['hw_articles'][0]['bundle']=true;
$r['bom'][]=array_replace($b,['unit'=>'компл']);
$report=HardwareAudit::inspect($r);
if ($report['stop']||count($report['rows'])!==2||count($report['review'])!==2) throw new \Exception('unit/kit');
$x=['name'=>'Ножницы','unit'=>'шт','qty'=>1]; $y=['name'=>'Ручка (цвет: Белая)','unit'=>'шт','qty'=>1];
$r=['geometry'=>['cells'=>[['sash'=>['n'=>1],'hw_kit'=>['items'=>[$x,$y]]]]],
 'bom'=>[['group'=>'Фурнитура','name'=>'Ножницы (Эконом)','qty'=>1],['group'=>'Фурнитура','name'=>'Ручка (Эконом) (цвет: Белая)','qty'=>1],['group'=>'Фурнитура','name'=>'Доводчик','qty'=>1]]];
if (HardwareAudit::inspect($r)['review']!==['Створка №1 · нет артикула · Ножницы, Ручка (цвет: Белая)','Фурнитура без артикула · Доводчик']) throw new \Exception('no sku');
echo "Hardware, paired handles, separate units, overloading and kits OK\n";
