<?php
require __DIR__.'/../server/Calc/ReleaseCheck.php';
use App\Calc\ReleaseCheck;
$s=['id'=>3,'code'=>'A'];
$a=['role'=>'bead','system_id'=>3,'sku'=>'B','unit'=>'м','active'=>1,'glass_from'=>22,'glass_to'=>24];
foreach ([[[],24,0,0],[[],24.1,1,0],[['active'=>0],22,1,0],[['unit'=>'шт'],22,1,0],[['system_id'=>2],22,0,1],[['system_id'=>null],22,0,0]] as [$delta,$d,$stop,$review]){
    $test=ReleaseCheck::compatibility($delta+$a,$s,true,$d);
    if(count($test['stop'])!==$stop||count($test['review'])!==$review)throw new Exception('fit');
}
echo "Compatibility checks OK\n";
