<?php
namespace App\Calc;
require __DIR__.'/../server/Calc/JointSet.php';
$c=['joint_corner_frame'=>4,'joint_corner_sash'=>4,'joint_t_mech'=>2,'joint_cross'=>1,'joint_sash_mullion'=>2];
foreach (['DORO-AWD65-54'=>'AWD75.043-L18','DORO-AWD65-63'=>'AWD75.044-L26.9','DORO-CS45'=>'CS45.14','GOLD-45-W'=>'4553'] as $code=>$sku) {
    $n=JointSet::needs($code,$c);
    if ($n[$sku]!==6 || ($n['CLS.00.W0160']??12)!==12) throw new \Exception($code);
}
$a=['sku'=>'H','system_id'=>4,'unit'=>'шт'];
if (JointSet::needs('DORO-AWD65-76',$c)||JointSet::candidates([$a],9)||JointSet::candidates([$a,$a],4)['H']!==null ||
    JointSet::candidates([['active'=>false]+$a],4)||JointSet::candidates([$a],4)['H']!==$a) throw new \Exception('eligibility');
echo "Joint sets, crosses, inner mullions, units and duplicate protection OK\n";
