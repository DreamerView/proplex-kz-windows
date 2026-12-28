<?php
declare(strict_types=1);
namespace App\Calc;

final class HardwareAudit
{
    /** One product, before the order multiplier. Never merge pieces with sets or metres. */
    public static function inspect(array $r): array
    {
        $stop=$review=$rows=$noSku=[];
        $leaves=array_column($r['engineering']['leaves']??[],null,'n');
        $line=static function(array $a) use (&$rows): string {
            $sku=trim((string)($a['sku']??''));
            $unit=trim((string)($a['unit']??''));
            $key=$sku."\0".$unit;
            $rows[$key]??=['sku'=>$sku,'unit'=>$unit,'name'=>$a['name']??'','used'=>0,'net'=>0,'leaves'=>[],'check'=>false];
            return $key;
        };
        foreach ($r['geometry']['cells']??[] as $c) {
            if (empty($c['sash']) || !empty($c['no_hw'])) continue;
            $n=$c['sash']['n']??'?';
            $kit=$c['hw_kit']??[];
            $items=array_merge($kit['items']??[],$c['hw_articles']??[]);
            if (!$items) $review[]="Створка №$n · состав фурнитуры не раскрыт";
            foreach ($items as $a) {
                $sku=trim((string)($a['sku']??''));
                $name="Створка №$n · ".($sku?:($a['name']??'фурнитура'));
                if (!empty($a['bundle'])) $review[]=$name.' · комплект без разбивки, сверьте состав';
                if (!empty($a['estimated'])) $review[]=$name.' · предварительная позиция';
                // Детали без артикула — одной строкой на створку, а не по строке на каждую деталь
                if ($sku==='') { $noSku[$n][$a['name']??'фурнитура']=true; continue; }
                $k=$line($a);
                $rows[$k]['leaves'][$n]=$n;
                $units=(float)($a['qty']??0)*(!empty($a['two'])?2:1);
                if ($units<=0) $review[]=$name.' · проверьте количество';
                $rows[$k]['used']+=$units;
                foreach (['w'=>$kit['w']??null,'h'=>$kit['h']??null,'kg'=>$leaves[$n]['kg']??$kit['kg']??null] as $axis=>$v) {
                    $lo=$a['range'][$axis.'_from']??0; $hi=$a['range'][$axis.'_to']??0;
                    if ($lo<=0 && $hi<=0) continue;
                    if (!$v) $review[]=$name.' · нет данных для проверки '.$axis;
                    elseif (($lo>0 && $v<$lo)||($hi>0 && $v>$hi)) {
                        $msg=$name.' · '.(['w'=>'ширина','h'=>'высота','kg'=>'масса'][$axis]).' '.$v.' вне диапазона детали';
                        if (empty($a['estimated']) && $axis==='kg') $stop[]=$msg;
                        else $review[]=$msg;
                        $rows[$k]['check']=true;
                    }
                }
            }
        }
        foreach ($noSku as $n=>$names) $review[]="Створка №$n · нет артикула · ".implode(', ',array_keys($names));
        $told=array_keys(array_merge([],...array_values($noSku)));
        foreach ($r['bom']??[] as $b) {
            if (!str_starts_with($b['group']??'','Фурнитура')||($b['qty']??0)<=0) continue;
            if (trim((string)($b['sku']??''))==='') {
                // Та же деталь уже названа у створки (в спецификации к названию добавлен набор: «Ножницы (Эконом)»)
                foreach ($told as $t) if (str_starts_with((string)($b['name']??''),preg_replace('/ \(цвет: .*$/u','',$t))) continue 2;
                $review[]='Фурнитура без артикула · '.($b['name']??'уточните состав');
                continue;
            }
            $k=$line($b);
            $rows[$k]['net']+=$b['net']??$b['qty'];
            if (!empty($b['no_price'])||!empty($b['provisional'])) $rows[$k]['check']=true;
        }
        foreach ($rows as &$a) {
            $a['leaves']=array_values($a['leaves']);
            if ($a['used']>0 && abs($a['net']-$a['used'])>0.001) {
                $a['check']=true;
                $review[]=$a['sku'].' · по створкам '.$a['used'].', в спецификации '.$a['net'].' '.$a['unit'].' · проверьте замены и допы';
            }
        }
        return ['rows'=>array_values($rows),'stop'=>array_values(array_unique($stop)),'review'=>array_values(array_unique($review))];
    }
}
