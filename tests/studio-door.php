<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') exit;
require __DIR__ . '/door-parts.php';
foreach (['pvc','alu'] as $material) {
    $engine = eng($cat, $material);
    $options = ['door_parts'=>['handle'=>['id'=>$material==='pvc'?1:6]]];
    $cell = ['sash'=>$s];
    $base = visual($engine,$cell,$options);
    $requested = $options+['door_finish'=>'nickel'];
    $finish = visual($engine,$cell,$requested);
    ok(($finish['finish'] ?? '')==='nickel','finish not set');
    unset($finish['finish']);
    ok($finish===$base,'finish affected hardware');
    ok(!isset(visual($engine,$cell+['passive'=>true],$requested)['finish']),'passive finish');
    ok(!isset(visual($engine,$cell+['door_pick'=>['missing'=>['handle'=>'missing'],'kind'=>'roller','length'=>1000,'arc'=>false]],$requested)['finish']),'unavailable pull');
}
echo "Door finish display checks OK\n";
