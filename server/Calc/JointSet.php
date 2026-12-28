<?php
declare(strict_types=1);
namespace App\Calc;

final class JointSet
{
    // Piece articles in Doro and Gold45. No door or mixed-system extrapolation.
    public static function needs(string $system,array $count): array
    {
        $f=(int)($count['joint_corner_frame']??0);
        $s=(int)($count['joint_corner_sash']??0);
        $t=(int)($count['joint_t_mech']??0)+2*(int)($count['joint_cross']??0)+(int)($count['joint_sash_mullion']??0);
        if (!empty($count['joint_t_weld'])) return [];
        if ($system==='DORO-CS45') return array_filter(['08.02-26.9'=>$f+$s,'CLS.00.W0160'=>$f+2*$s,'CS45.14'=>$t]);
        if ($system==='GOLD-45-W') return array_filter(['03-132-L42.2'=>$f,'03-131-L42.2'=>$s,'4553'=>$t]);
        if (!in_array($system,['DORO-AWD65-54','DORO-AWD65-63'],true)) return [];
        [$part,$len]=$system==='DORO-AWD65-54'?['75.20-94','18']:['75.20-93','26.9'];
        return array_filter(["$part-L10.3"=>$f,"$part-L18.5"=>$f,"$part-L5.1"=>$s,"$part-L26.5"=>$s,
            'CLS.00.W0160'=>$f+2*$s,"AWD75.043-L$len"=>$t,"AWD75.044-L$len"=>$t]);
    }
    public static function candidates(array $articles,int $system): array
    {
        $out=[];
        foreach ($articles as $a) {
            if ((int)($a['system_id']??0)!==$system||($a['unit']??'')!=='шт'||empty($a['sku'])||(isset($a['active'])&&!$a['active'])) continue;
            $out[$a['sku']]=array_key_exists($a['sku'],$out)?null:$a;
        }
        return $out;
    }
}
