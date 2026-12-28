<?php
namespace App\Calc;
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/wind-options.php';
$site=['city'=>'astana','floor'=>9,'step'=>3.1,'terrain'=>'2'];
$pressure=fn($input)=>(new Engine($cat))->calculate(['wind_site'=>$input]+$c)['engineering']['wind'];
$w=$pressure($site);
if(abs($w['height']-27.9)>1e-5||$w['pressure']<=$pressure(['city'=>'almaty']+$site)['pressure']||
    $w['pressure']<=$pressure(['terrain'=>'4']+$site)['pressure']||
    $pressure(['zone'=>'4','city'=>'aktau']+$site)['pressure']!==$w['pressure'])throw new \Exception('pressure');
foreach([['floor'=>100],['city'=>'aktau'],['terrain'=>'6'],['floor'=>1.2]] as $bad){
   try{$pressure($bad+$site);throw new \Exception('invalid');}catch(\App\HttpException $ex){}
}
echo "Wind on site OK\n";
