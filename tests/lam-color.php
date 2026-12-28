<?php
// Цвет ламинации отрезка: по нему профиль разного цвета режется из отдельных хлыстов
namespace App\Calc;
final class Engine { public const LAM_NAMES = ['wide'=>'широкая сторона', 'narrow'=>'узкая сторона']; }
require __DIR__.'/../server/Controllers/CuttingController.php';
use App\Controllers\CuttingController as C;
$oak=['id'=>1,'name'=>'Золотой дуб']; $nut=['id'=>2,'name'=>'Орех'];
$is=function($want,$lam,$p){$got=C::lamColor($lam,$p); if($got!==$want) throw new \Exception("$want ≠ $got");};
$is('',['out'=>$oak,'in'=>$oak],['lam'=>null]);
$is('',['out'=>$oak,'in'=>null],['lam'=>'in']);
$is('Золотой дуб',['out'=>$oak,'in'=>$oak],['lam'=>'both','why'=>'door_out']);
$is('Золотой дуб снаружи',['out'=>$oak,'in'=>null],['lam'=>'both']);
$is('Орех изнутри',['out'=>$oak,'in'=>$nut],['lam'=>'in']);
$is('Золотой дуб снаружи / Орех изнутри',['out'=>$oak,'in'=>$nut],['lam'=>'both']);
$is('Золотой дуб снаружи · дверь наружу',['out'=>$oak,'in'=>null],['lam'=>'both','why'=>'door_out']);
$is('Золотой дуб снаружи · узкая сторона',['out'=>$oak,'in'=>null],['lam'=>'both','face'=>'narrow']);
$long=fn($t)=>C::lamColor(['out'=>['id'=>1,'name'=>str_repeat('а',50)],'in'=>['id'=>2,'name'=>$t]],['lam'=>'both']);
if(mb_strlen($long('б'))>60||$long('б')===$long('в')) throw new \Exception('long names');
echo "Laminate colour groups OK\n";
