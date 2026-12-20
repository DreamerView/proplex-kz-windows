<?php
declare(strict_types=1);
require __DIR__.'/../server/Calc/HwKit.php';
use App\Calc\HwKit;

$drive = ['id'=>1,'sku'=>'VGR-3','name'=>'Запор','active'=>1,'slot'=>'drive',
    'opening'=>'tilt_turn','lock_side'=>'handle','opt'=>'vhdrive=std','part_len'=>1320];
$choices = [
    ['id'=>2,'sku'=>'VIG-3','opt'=>'vhdrive=slim']+$drive,
    ['id'=>3,'sku'=>'VGR-S','opt'=>'vhdrive=s','ffh_from'=>950,'ffh_to'=>1400]+$drive,
    ['id'=>4,'sku'=>'VGR-4','ffh_from'=>1630]+$drive,
];
foreach ([1290=>['VGR-S'],1400=>['VGR-S'],1401=>[],949=>[]] as $h=>$want) {
    $alts = HwKit::alternatives($choices,$drive,'tilt_turn',['vhcorner'=>'1','vhdrive'=>'std'],[640,$h,30]);
    if (array_column($alts,'sku') !== $want) throw new RuntimeException("Drive selection at $h");
}
$bottom = ['sku'=>'VOK-0','lock_side'=>'corner_bh','ffh_from'=>400,'ffh_to'=>850];
foreach ([399,400,640,850,851] as $w) {
    if ((HwKit::misfit($bottom,[$w,1290,30])==='') !== ($w>=400 && $w<=850)) throw new RuntimeException("VOK-0 width $w");
}
echo "VHS fit OK\n";
