<?php
declare(strict_types=1);
use App\Calc\CutOptimizer as Cut;
require __DIR__.'/../server/Calc/CutOptimizer.php';

$settings = ['pvc_min_frame'=>500,'pvc_min_sash'=>400,'pvc_min_mullion'=>400,'pvc_min_door_frame'=>550,'pvc_min_door_sash'=>450];
foreach ([['frame',false,500],['sash',false,400],['mullion',false,400],['frame',true,550],['sash',true,450],['sash_out',true,450]] as [$role,$door,$limit]) {
    $key = Cut::pvcKey($role,$door,false);
    if (Cut::tailMin($settings,$key,300)!==(float)$limit) throw new Exception($role);
    foreach ([$limit-1,$limit,$limit+1] as $length) {
        $result = Cut::plan([['len'=>6500-$length,'angle'=>45,'label'=>'sample']],6500,0,0,$limit,false,0);
        if ($result['bars'][0]['remnant'] !== ($length >= $limit)) throw new Exception("$role $length");
    }
}
foreach ([['frame',true],['sash',true],['bead',false],['reinf_frame',false]] as [$role,$alu]) {
    if (Cut::tailMin($settings,Cut::pvcKey($role,false,$alu),300)!==300.0) throw new Exception($role);
}
echo "PVC remnants OK\n";
