<?php
declare(strict_types=1);
namespace App\Calc;
use App\HttpException;

/** Only replay indices on the exact server plan. Never accept lengths or warehouse quantities. */
final class ManualPlan
{
    public static function apply(array $plan,?array $saved): array
    {
        $base=hash('sha256',json_encode([$plan['order_ids'],$plan['options'],$plan['articles']],JSON_THROW_ON_ERROR));
        $moves=$saved['moves']??[];
        if ($saved && ($saved['base']??null)!==$base) throw new HttpException('Исходная карта изменилась. Сбросьте ручной раскрой в задании до начала работ.',409);
        if (!is_array($moves)||!array_is_list($moves)||count($moves)>200 ||
            ($moves && ($plan['errors'] || !empty($plan['remnants_used'])))) throw new HttpException('Недопустимый вариант раскроя',422);
        $plan['base']=$base;
        $plan['revision']=hash('sha256',$base.json_encode($moves));
        $plan['saved_manual']=(bool)$moves;
        if (!$moves) return $plan;
        $touched=[];
        foreach ($moves as $move) {
            if (!is_array($move)||!array_is_list($move)||count($move)!==4||count(array_filter($move,'is_int'))!==4||min($move)<0)
                throw new HttpException('Проверьте переносы',422);
            [$i,$from,$index,$to]=$move;
            $piece=$plan['articles'][$i]['bars'][$from]['pieces'][$index]??null;
            if (!$piece || $from===$to || $plan['articles'][$i]['oversize']) throw new HttpException('Проверьте отрезок',422);
            $a=&$plan['articles'][$i];
            $bars=&$a['bars'];
            if ($to===count($bars)) $bars[]=['pieces'=>[],'count'=>$bars[$from]['count']];
            if (($bars[$to]['count']??0)!==$bars[$from]['count']) throw new HttpException('Проверьте парность хлыстов',422);
            $bars[$to]['pieces'][]=$piece;
            array_splice($bars[$from]['pieces'],$index,1);
            foreach ([$from,$to] as $j) {
                $b=&$bars[$j];
                $lens=array_column($b['pieces'],'len');
                if (!$lens) continue;
                $b['used']=array_sum($lens);
                $room=$a['whip']-$a['trim']-$a['trim_end']-$b['used']-$a['kerf']*(count($lens)-1);
                $limit=$plan['options']['sizes_max']??0;
                if ($room < -1e-6 || ($limit>0 && count(array_unique($lens))>$limit))
                    throw new HttpException('Недостаточно длины или превышен лимит размеров',422);
                $b['free']=(int)round(max(0,$room-$a['kerf'])+1e-6);
                $b['remnant']=$a['remnant_min']>0 && $b['free']>=$a['remnant_min'];
                $b['pct']=round(100*$b['used']/$a['whip'],1);
            }
            unset($b);
            if (!$bars[$from]['pieces']) array_splice($bars,$from,1);
            $touched[$i]=true;
            unset($bars,$a);
        }
        $sum=&$plan['summary'];
        $plan['batch']=null;
        $rem=[];
        foreach ($plan['articles'] as $i=>&$a) {
            $n=$tail=0;
            foreach ($a['bars'] as &$b) {
                $first=$n+1;$n+=$b['count'];
                $b['n']=$first===$n?(string)$n:"$first–$n";
                if (!$b['remnant']) continue;
                $key=json_encode([$a['sku'],$a['color']??'',$b['free']]);
                $rem[$key]??=['sku'=>$a['sku'],'color'=>$a['color']??null,'name'=>$a['name'],'len'=>$b['free'],'qty'=>0];
                $rem[$key]['qty']+=$b['count'];
                $tail+=$b['free']*$b['count'];
            }
            unset($b);
            if (!isset($touched[$i])) continue;
            $a['batch']=null;$a['algo']='manual';
            $sum['bars']+=$n-$a['whips'];$a['whips']=$n;
            $m=round($n*$a['whip']/1000,3);
            foreach (['whip_m'=>$m,'remnant_m'=>$tail/1000,'waste_m'=>max(0,round($m-$tail/1000-$a['used_m'],3))] as $key=>$v) {
                $sum[$key]=round($sum[$key]-$a[$key]+$v,3);
                $a[$key]=$v;
            }
            $a['use_pct']=100*$a['used_m']/$m;
            $a['waste_pct']=100*$a['waste_m']/$m;
        }
        unset($a);
        $sum['use_pct']=100*$sum['used_m']/$sum['whip_m'];
        $sum['waste_pct']=100*$sum['waste_m']/$sum['whip_m'];
        $plan['remnants']=array_values($rem);
        return $plan;
    }
}
