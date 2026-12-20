<?php
declare(strict_types=1);
namespace App\Calc;

/** Вариант для одной ПВХ-фрамуги. Привод повёрнут на 90°, подбор по ширине фальца. */
final class Transom
{
    public static function prepare(Catalog $catalog, array $hw, array &$items, array $node, float $w,float $h,float $kg,array $codes,array $p,array &$edit): array
    {
        $request=(array)($node['transom']??[]);
        $vhs=isset($p['vhcorner']);
        $plus=($request['mode']??'')==='plus';
        $shop=$vhs && ($request['hinges']??'')!=='catalog' && ($p['axis']??'13')==='13';
        $notes=[];
        $fits=static function($x,$kind,$a,$b,$params)use($kg,$codes){
            if(empty($x['active']) || (isset($x['art_active']) && !$x['art_active']) ||
                !HwKit::openingOk($x['opening'],$kind) || !HwKit::cond((string)$x['opt'],$codes,['opening'=>$kind]+$params))return false;
            foreach(['w'=>$a,'h'=>$b,'kg'=>$kg] as $k=>$d)
                if($d<(float)$x[$k.'_from'] || ((float)$x[$k.'_to']>0 && $d>(float)$x[$k.'_to']))return false;
            return true;
        };
        $first=static function($rows,$test){foreach($rows as $x)if($test($x))return $x;return null;};
        $original=$items;
        $normal=$first($items,fn($x)=>$x['slot']==='drive' && $fits($x,'tilt',$w,$h,$p))
            ??$first($items,fn($x)=>$x['slot']==='drive' && $x['opening']==='turn' && $fits($x,'turn',$h,$w,['turn'=>'simple','vhturn'=>'vta']+$p));
        $po=['vhext'=>'off','vhdrive'=>'std','vhcorner'=>'1','hand'=>'R']+$p;
        $drive=$first($items,fn($x)=>$x['slot']==='drive' && $x['lock_side']==='handle' && $fits($x,'tilt_turn',$h,$w,$po));
        $corner=$first($items,fn($x)=>$x['slot']==='corner' && $x['lock_side']==='corner_th' && $fits($x,'tilt',$w,$h,$p))
            ??$first($items,fn($x)=>$x['slot']==='corner' && $x['lock_side']==='corner_th' && $fits($x,'tilt_turn',$h,$w,$po));
        $horizontal=(float)($corner['part_len2']??0)?:130;
        $vertical=(float)($corner['part_len']??0)?:155;
        $available=$corner && $drive && $w>2*$horizontal+50 && $h>$vertical;
        if($plus && !$available){
            $notes[]='Нет полного комплекта П/О этого бренда на данный фальц. Вернули обычную фрамугу.';
            $plus=false;
        }
        $chosen=$plus?$drive:$normal;
        $choices=[];
        if(!$plus){
            foreach($catalog->windowSets() as $other){
                if($other['id']==$hw['id'])continue;
                $defs=HwKit::resolve($catalog->hwParams((int)$other['id']),[],$codes);
                $defaults=['turn'=>'simple','vhturn'=>'vta','hand'=>'R']+$defs;
                foreach($catalog->hwItems((int)$other['id']) as $x){
                    if($x['slot']!=='drive'||$x['opening']!=='turn'||$x['lock_side']!=='handle'||empty($x['article_id'])||
                       (!$x['h_from']&&!$x['h_to'])||!$fits($x,'turn',$h,$w,$defaults))continue;
                    $choices[$x['id']]=['id'=>(int)$x['id'],'label'=>$other['name'].' · '.$x['sku'].' · '.$x['name']];
                    if((int)($request['drive']??0)==(int)$x['id'])$chosen=$x;
                }
            }
            if(!empty($request['drive']) && !isset($choices[$request['drive']]))$notes[]='Замена не подходит по ширине. Проверьте штатный запор.';
            if($chosen && $chosen['hardware_id']!=$hw['id'])$notes[]='Запор другой фирмы. Сверьте дорнмасс, паз, ответные планки и тип цапф до сборки.';
        }
        $adjust=$shop?$first($items,fn($x)=>$x['sku']==='VABM-13' && $x['active'] && ($x['art_active']??true)):null;
        if($shop&&!$adjust){$shop=false;$notes[]='VABM-13 недоступна. Применён каталожный узел.';}
        $vil=$vhs?$first($items,fn($x)=>$x['sku']==='VIL' && $x['active'] && ($x['art_active']??true)):null;
        // Ось обвязки отстоит от фальца на 14 мм с каждой стороны (Engine::placeParts).
        $free=(int)floor($h-28-$vertical);
        $max=$vil?max(0,min($free,(int)$vil['part_len'])):0;
        $length=0;
        $ext=$request['ext']??'auto';
        if(!in_array($ext,['auto','cut','off'],true))$ext='auto';
        if($plus && $vil && $ext!=='off'){
            if($ext==='cut'){
                $length=(int)($request['length']??0);
                if($length<82 || $length>$max){$notes[]='VIL не добавлен. Проверьте место и положение цапфы 81,5 мм от угла.';$length=0;}
                elseif($length<500)$notes[]='Подрезка VIL предварительная. Проверьте зону рубки, крепёж и зацепление. В закупке две целые детали.';
            }elseif($max>=500)$length=500;
        }
        // Исходные строки остаются в справочнике. Повторно применяем правила ответок к новому комплекту.
        $replace=static function($x,$side,$qty=1){
            return ['opening'=>'tilt','lock_side'=>$side,'qty'=>$qty,'opt'=>'','w_from'=>null,'w_to'=>null,'h_from'=>null,'h_to'=>null]+$x;
        };
        $new=[];
        if($chosen){
            $d=$replace($chosen,'top');
            if($plus)$d['part_from']=$horizontal;
            $new[]=$d;
        }
        if($plus){
            $new[]=$replace($corner,'corner_th',2);
            $notes[]='Улучшенная фрамуга — цеховая схема. Сверьте стыковку двух углов, ход тяг и зазоры у ножниц.';
            if(!$vhs && $ext!=='off'){
                $extra=$first($items,fn($x)=>$x['slot']==='ext' && $x['opening']==='tilt' && $fits($x,'tilt',$w,$h,$p));
                if($extra){
                    $article=$catalog->hwArticle((int)$extra['article_id']);
                    $size=(float)($extra['part_len']?:($article['part_len']??0));
                    if($size>0 && $size<=$free){
                        $new[]=['part_len'=>$size,'part_from'=>$vertical,'_transomExt'=>true]+$replace($extra,'hinge',2);
                        $notes[]=$extra['sku'].' · по одному удлинителю с обеих сторон. Уточните положение цапф.';
                    }else $notes[]='Проверьте длину боковых удлинителей по каталогу.';
                }
            }
            if($length)$new[]=['part_len'=>$length,'part_from'=>$vertical,'cam_pos'=>'81.5','_transomExt'=>true]+$replace($vil,'hinge',2);
        }
        if($shop){
            $new[]=$replace($adjust,'bottom',2);
            $notes[]='Цеховой узел VABM-13 + VUMF + VKPM. Проверьте совместимость по образцу.';
        }
        $items=[];$ids=array_column($new,'id');
        foreach($original as $x){
            if(in_array($x['id'],$ids))continue;
            if(HwKit::openingOk($x['opening'],'tilt')){
                if(in_array($x['slot'],['drive','corner','ext'],true) || ($shop && in_array($x['sku'],['VUM-13','VUM-9','VOBML'],true)))continue;
                if($x['slot']==='scissors')$x['qty']=2;
            }
            $items[]=$x;
        }
        foreach($new as $x){
            $items[]=$x;
            unset($edit['swap'][$x['id']]);
        }
        if(!$chosen)$notes[]='Нет запора на эту ширину фальца.';
        return ['mode'=>$plus?'plus':'simple','available'=>(bool)$available,'shop'=>$shop,'vhs'=>$vhs,
            'canShop'=>$vhs&&($p['axis']??'13')==='13','drive'=>$chosen && $chosen['hardware_id']!=$hw['id']?(int)$chosen['id']:0,
            'choices'=>array_values($choices),'sku'=>$chosen['sku']??'—','plusSku'=>$drive['sku']??'','angle'=>$corner['sku']??'',
            'ext'=>$ext,'max'=>$max,'length'=>$length,'notes'=>$notes];
    }
}
