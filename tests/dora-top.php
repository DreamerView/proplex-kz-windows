<?php
use App\Calc\Engine;
require __DIR__.'/../server/Calc/Engine.php';
$m=new ReflectionMethod(Engine::class,'doraTopPlan');
foreach ([
    ['GOLD-45-D','out','4512',2082.8,1524.6,739.5,2052.5,1442,1516.2],
    ['DORO-CS45-D','out','CS45.10',2084.3,1527.5,729.5,2040.5,1408,1518],
    ['DORO-CS45-D','in','CS45.11',2084.3,1527.5,746.5,2057.5,1442,1518]
] as [$code,$dir,$sku,$side,$head,$leaf,$height,$sill,$rail]) {
    $node=['split'=>'h','children'=>[['sash'=>'fixed'],['split'=>'v','shtulp'=>true,'children'=>[
        ['sash'=>"door_{$dir}_l"],['sash'=>"door_{$dir}_r"]]]]];
    $plan=$m->invoke(null,$code,$node,1600,400,2100);
    if ([$plan['sku'],$plan['side'],$plan['head'],800-$plan['dw'],$plan['height'],$plan['sill'],$plan['rail']]!=[$sku,$side,$head,$leaf,$height,$sill,$rail])throw new Exception($sku);
    foreach (['DORO-AWD65-T','AH-XJ75K-D'] as $other) if ($m->invoke(null,$other,$node,1600,400,2100))throw new Exception($other);
    $node['children'][1]['children'][0]['inner']=['split'=>'h'];
    if ($m->invoke(null,$code,$node,1600,400,2100)) throw new Exception('inner');
}
echo "Dora transoms OK\n";
