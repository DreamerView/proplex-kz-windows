<?php
require 'server/bootstrap.php';
use App\Calc;
use App\HttpException;
$data=json_decode(file_get_contents('tests/alhause67.json'),true);
$ref=json_decode(file_get_contents('server/raskon67-cuts.json'),true);
$catalog=new Calc\Catalog();
$map=[2=>'AH-ZJYF45-D',11=>'AH-XJ75K',12=>'AH-XJ75K-D'];

$cat=$catalog->forClient();
        $systems=array_column($catalog->systems(),'id','code');
        $glass=[];
        foreach ($cat['glass'] as $g) if ($g['kind']!=='panel') $glass[(string)$g['thickness']]??=$g['id'];
        $color=null;
        foreach ($cat['coatings'] as $k) if (str_contains($k['name'],'7024')) {$color=$k['id'];break;}
        if (!$color) throw new HttpException('Включите покрытие RAL 7024',422);
        
foreach ($data as $c) {
 if (!in_array($c['num'],$ref['map'])) continue;
 
                $num=$c['num']; $type=$c['system_id']; $code=$map[$type]; $mm=$c['mm']??32;
                if (!isset($systems[$code])) throw new HttpException("Включите систему $code",422);
                if (!isset($glass[$mm])) throw new HttpException("Нет заполнения $mm мм",422);
                unset($c['num'],$c['mm']);
                $c['system_id']=$systems[$code]; $c['glass_id']=$glass[$mm];
                $c['hardware_id']=$cat['settings']['default_hardware_id']??$cat['hardware'][0]['id'];
                $c['color_out_id']=$c['color_in_id']=$cat['colors'][0]['id'];
                $c['coat']=['out_id'=>$color,'in_id'=>$color];
                
 $res=(new Calc\Engine($catalog))->calculate($c);
 $tot=[];
 foreach($res['cuts'] as $cut)foreach(Calc\CutOptimizer::pieces($cut) as $p) $tot[$cut['sku']][]=$p['len'];
 echo "DRAW".$num." ".json_encode($tot)."\n";
}
