<?php
namespace App\Calc;
define('TEST_67',true);
require __DIR__.'/alhause92.php';
class DoraFixture extends Catalog {
    function beadFit(){
        global $j;
        $ix=array_column($this->a,'id','sku');
        $out=[];
        foreach ($j['systems'][1]['bead_fit']??[] as $r)
            $out[]=$r+['bead_id'=>$ix[$r['bead_sku']],'seal_id'=>$ix[$r['seal_sku']]];
        return $out;
    }
}
$m=new \ReflectionMethod(Engine::class,'doraTopPlan');
foreach ([
    ['GOLD-45-D','out','4512',2082.8,1524.6,739.5,2052.5,1442,1516.2],
    ['DORO-CS45-D','out','CS45.10',2084.3,1527.5,729.5,2040.5,1408,1518],
    ['DORO-CS45-D','in','CS45.11',2084.3,1527.5,746.5,2057.5,1442,1518]
] as [$code,$dir,$sku,$side,$head,$leaf,$height,$sill,$rail]) {
    $node=['split'=>'h','children'=>[['sash'=>'fixed'],['split'=>'v','shtulp'=>true,'children'=>[
        ['sash'=>"door_{$dir}_l"],['sash'=>"door_{$dir}_r"]]]]];
    $plan=$m->invoke(null,$code,$node,1600,400,2100);
    if ([$plan['sku'],$plan['side'],$plan['head'],800-$plan['dw'],$plan['height'],$plan['sill'],$plan['rail']]!=[$sku,$side,$head,$leaf,$height,$sill,$rail])throw new \Exception($sku);
    $base=$code==='GOLD-45-D'?'Gold45':'Doro';
    $j=json_decode(file_get_contents(__DIR__."/../database/bases/$base.pwbase.json"),true);
    foreach ($j['systems'] as &$row) {
        $row['system']['brand']='Dora';
        $row['system']['active']=1;
    }
    unset($row);
    $catalog=new DoraFixture(1,false);
    $catalog->g['thickness']=$catalog->g['thickness_mm']=24;
    $catalog->g['formula']='4-16-4';
    $node['sizes']=[400,2100];
    $node['children'][1]['sizes']=[800,800];
    $r=(new Engine($catalog))->calculate(['width'=>1600,'height'=>2500,'quantity'=>1,'system_id'=>1,'glass_id'=>1,'root'=>$node,'extras'=>['threshold'=>'alu']]);
    $rev=$r['alu_review']['reverse'];
    if(count($rev)!==4||in_array(false,array_column($rev,'ok'),true))throw new \Exception(json_encode($rev,JSON_UNESCAPED_UNICODE));
    $cuts=[];
    foreach ($r['cuts'] as $bar) {
        $cuts[$bar['sku']]=array_column($bar['list'],'len');
        sort($cuts[$bar['sku']]);
    }
    if (($cuts[$sku]??[])!=[$head,$side,$side] || ($cuts[$plan['leaf']]??[])!=[$leaf,$leaf,$leaf,$leaf,$height,$height,$height,$height]
        || ($cuts[$plan['gold']?'2049':'CS45.07']??[])!=[$sill]
        || ($cuts[$plan['gold']?'4520':'CS45.03']??[])!=[$rail])
        throw new \Exception(json_encode($cuts));
    if (count(array_filter($r['geometry']['cells'],fn($c)=>($c['reverse']['sku']??null)===$sku))!==2)throw new \Exception("drawing $sku");
    if (!in_array($sku,array_column($r['bom'],'sku'),true)) throw new \Exception("bom $sku");
    if (!$plan['gold'] && ($cuts['CS45.13']??[])!=[$leaf-66,$leaf-66])throw new \Exception('threshold adapter');
    foreach (['DORO-AWD65-T','AH-XJ75K-D'] as $other) if ($m->invoke(null,$other,$node,1600,400,2100))throw new \Exception($other);
    $node['children'][1]['children'][0]['inner']=['split'=>'h'];
    if ($m->invoke(null,$code,$node,1600,400,2100)) throw new \Exception('inner');
}
echo "Dora transoms OK\n";
