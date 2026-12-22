<?php
declare(strict_types=1);
namespace App\Calc;

/** Предварительная раскладка прямой стороны. Все координаты от нижнего фальца. */
final class GripOffset
{
    // KA/FFH — интервал применения всего привода. Половины интервала ниже
    // используются как оценка хода каждого конца, не как паспорт гильотины.
    private const RANGE=[
        'VGR-1'=>[480,730], 'VGR-2'=>[730,1180], 'VGR-S'=>[950,1400],
        'VGR-3'=>[1180,1630], 'VGR-4'=>[1630,2080], 'VGR-5'=>[1900,2350],
        'XPO.800-1'=>[620,800], 'XPO.1200-1'=>[800,1200], 'XPO.1600-2'=>[1200,1600],
        'XPO.2000-2'=>[1600,2000], 'XPO.2400-4'=>[2000,2400]
    ];

    public static function prepare(array &$items,array $node,float $w,float $h,float $kg,array $codes,array $p,array $edit): ?array
    {
        $vhs=isset($p['vhcorner']);
        $offset=is_numeric($node['gripOffset']??null)?round((float)$node['gripOffset']*2)/2:0;
        if(!$vhs && !in_array('XPO.1600-2',array_column($items,'sku'),true))return null;
        $brand=$vhs?'VHS':'FUTURUSS';
        $center=$h/2;
        $out=compact('brand','center','offset');
        $fail=fn($note)=>!$offset?$out:$out+['note'=>"Смещение не применено. $note В расчёте исходный комплект."];
        if(($p['vhext']??'')==='handle')return $offset?$fail('Отключите прежний VIL у ручки.'):$out+['note'=>'Уже включён VIL у ручки. Для задания высоты отключите его в настройках П/О.'];
        if(!$vhs && ($p['cam']??'')!=='11')return $fail('Для XU.400-1U нужны цапфы 11 мм.');
        foreach(['swap','remove','add','flip'] as $key)if(!empty($edit[$key]))return $fail('Сначала проверьте и сбросьте ручные правки схемы.');
        $ext=$vhs?'VIL':'XU.400-1U';
        $extra=null;
        foreach($items as $i)if($i['sku']===$ext && $i['slot']==='ext' && $i['active'] && ($i['art_active']??true)
            && (!$vhs || $i['lock_side']==='handle'))$extra=$i;
        if(!$extra || (int)$extra['locks']!==1)return $fail("Нет активного $ext с одной цапфой.");
        $blank=(float)$extra['part_len'];
        if($vhs?$blank!=500:!in_array($blank,[396,396.5,397]))return $fail("Проверьте длину $ext в каталоге.");
        $cam=(float)$extra['cam_pos'];
        if(!is_numeric($extra['cam_pos']) || $cam!==($vhs?418.5:55.0))return $fail("Сверьте положение цапфы $ext.");
        $fromCorner=$vhs?$blank-$cam:$cam;
        $a=$b=0;
        $hasTopVil=false;
        $base=HwKit::match($items,'tilt_turn',$w,$h,$kg,$codes,[],$p);
        foreach($base['items'] as $r){
            $i=$r['item'];
            if($i['mount_on']==='frame')continue;
            if($i['lock_side']==='corner_th')$a=(float)$i['part_len'];
            if($i['sku']==='VIL' && $i['lock_side']==='top')$hasTopVil=true;
            // VOK-0 расположен по горизонтали. Плечо со стороны ручки задаёт VAK.
            if(($i['lock_side']==='corner_bh' && $i['sku']!=='VOK-0') || $i['sku']==='VAK')$b=(float)$i['part_len'];
            if($i['slot']==='ext' && $i['lock_side']==='handle')return $fail('Уже есть удлинитель у ручки.');
        }
        if(($p['vhext']??'')==='top' && !$hasTopVil)return $fail('VIL у ножниц не помещается. Проверьте ширину.');
        if($a<=0 || $b<=0)return $fail('Не определены оба плеча у ручки.');
        $g=$center+$offset;
        $up=$offset>0;
        $bands=[];
        $best=null;
        // Для VIL 230 — предварительная граница поиска, не допуск VHS.
        // XU.400-1U: UPT 2024 — 396,5 мм, рубка до 200 мм. Учитываем округление базы.
        $minExt=$vhs?230:max(196.5,$blank-200);
        $maxExt=$vhs?500:396;
        foreach($items as $i){
            $drive=$i['sku'];
            if(!str_starts_with($drive,$vhs?'VGR-':'XPO.') || !isset(self::RANGE[$drive]) || !$i['active'] || !($i['art_active']??true) || $i['slot']!=='drive'
                || !HwKit::openingOk($i['opening'],'tilt_turn') || !HwKit::cond((string)$i['opt'],$codes,['opening'=>'tilt_turn']+$p)
                || !str_starts_with((string)$i['cam_pos'],'g:'))continue;
            [$lo,$hi]=self::RANGE[$drive];
            $stock=(float)$i['part_len'];
            if($stock<=0)continue;
            // UPT 2024, стр. 39, H. Для VHS используем только оценку по интервалу FFH.
            $estimated=$vhs || $drive==='XPO.800-1';
            $limit=$estimated?($hi-$lo)/2:200;
            $cams=array_slice(explode(',',$i['cam_pos']),1);
            if(count($cams)!=(int)$i['locks'])continue;
            $clearTop=$clearBottom=50;
            foreach($cams as $cam){
                if(!is_numeric($cam))continue 2;
                $clearTop=max($clearTop,15+(float)$cam);
                $clearBottom=max($clearBottom,15-(float)$cam);
            }
            // Расстояния от оси до фальца за вычетом удлинителя.
            $topMin=max($lo/2,$a+$clearTop,$a+$stock/2-$limit);
            $topMax=min($hi/2,$a+$stock/2);
            $botMin=max($lo/2,$b+$clearBottom,$b+$stock/2-$limit);
            $botMax=min($hi/2,$b+$stock/2);
            if($topMin>$topMax || $botMin>$botMax)continue;
            $from=($vhs?($i['ffh_from']??0):0)?:($i['h_from']??0);
            $to=($vhs?($i['ffh_to']??0):0)?:($i['h_to']??0);
            $minAdd=max($minExt,$to?$h-$to:0);
            $maxAdd=min($maxExt,$h-$from);
            if($minAdd>$maxAdd || HwKit::misfit($i,[$w,$h-$minAdd,$kg])!=='')continue;
            // Короткое плечо = центр − d, длинное = центр + d − вставка.
            foreach([-1,1] as $dir){
                [$sMin,$sMax,$lMin,$lMax]=$dir<0?[$botMin,$botMax,$topMin,$topMax]:[$topMin,$topMax,$botMin,$botMax];
                $min=max(0.5,ceil(2*max($center-$sMax,$lMin+$minAdd-$center))/2);
                $max=floor(2*min($center-$sMin,$lMax+$maxAdd-$center))/2;
                if($min>$max)continue;
                $bands[]=compact('drive','dir','min','max','ext');
                $d=$dir*$offset;
                if($d<$min || $d>$max)continue;
                $low=max($minAdd,$center+$d-$lMax);
                $high=min($maxAdd,$center+$d-$lMin);
                $add=max($low,min(2*$d,$high));
                $ffh=$h-$add;
                $start=$b+($up?$add:0);
                $end=$h-$a-($up?0:$add);
                $length=$end-$start;
                $top=$stock/2-($end-$g);
                $bottom=$stock/2-($g-$start);
                $joint=$up?$start:$end;
                $pin=$up?$b+$fromCorner:$h-$a-$fromCorner;
                $extTrim=$blank-$add;
                if($extTrim<0 || $add<=$fromCorner || abs($a+$length+$add+$b-$h)>0.001)continue;
                $score=[abs($top-$bottom),$top+$bottom];
                if($best && $score>=$best)continue;
                $best=$score;
                $plan=compact('drive','stock','limit','estimated','length','top','bottom','ext','blank','add','extTrim','joint','pin','start','end','g','ffh');
                $selected=$i;
            }
        }
        $out['bands']=$bands;
        if(!$offset)return $out;
        if(!$best)return ['bands'=>$bands]+$fail(abs($offset)>=$center?'Ручка вне фальца.':"Нет варианта с одним $ext для такой высоты. Проверьте размер, диапазон привода и цапфы.");
        $items=array_values(array_filter($items,fn($i)=>$i['slot']!=='drive' && $i['id']!==$extra['id']));
        $fixed=['opening'=>'tilt_turn','opt'=>'','qty'=>1,'lock_side'=>'handle','w_from'=>null,'w_to'=>null,'h_from'=>null,'h_to'=>null];
        $items[]=$fixed+['_grip'=>$plan,'part_len'=>$plan['length']]+$selected;
        $items[]=$fixed+['_grip'=>$plan,'part_len'=>$plan['add'],'cam_pos'=>(string)abs($plan['pin']-($up?$b:$plan['joint']))]+$extra;
        $note='Эскиз, не карта рубки. Привод принят симметричным. До рубки проверьте концы реек, отверстия, сцепление, ход цапф и ответки. ';
        $note.=$vhs?'Предел рубки VIL требует подтверждения VHS.':"UPT — 396,5 мм, в базе $blank мм. Предел подрезки 200 мм. Сверьте партию XU и направление сцепки.";
        return $out+compact('plan','note');
    }
}
