<?php
declare(strict_types=1);
namespace App\Calc;

/** Per-piece audit. A clean arithmetic check does not certify a building project. */
final class AluReview
{
    // GF50 PDF pp. 13–26. Total section depth, including the nose.
    private const DEPTH=[1004=>82,1005=>102,1006=>122,1007=>137,1008=>147,1009=>157,1011=>172,1013=>187,1014=>202,1016=>212,1017=>227,2001=>24,2002=>36,2003=>56,2004=>81,2005=>101,2006=>121,2007=>136,2008=>146,2009=>156,2010=>156,2011=>171,2012=>171,2013=>186,2014=>201,2015=>201,2016=>211,2017=>226];
    public static function dims(array $a): string
    {
        if (!empty($a['dims'])) return $a['dims'];
        if (preg_match('/^GF50\.(\d{4})\.XX$/D',$a['sku']??'',$m) && isset(self::DEPTH[$m[1]])) return '50x'.self::DEPTH[$m[1]];
        return '';
    }

    // Old frozen reports stored incomplete catalog data in the same list as physical failures.
    public static function provisional(string $message): bool
    {
        return !str_contains($message,'Превышен предел') && (bool)preg_match('/Фурнитура не включена|Соединения не включены|Смета неполная|нет длины Т-закладных|не включены нарезка/u',$message);
    }
    // Check the single-product saw list, preserving repeated lengths and handed ends.
    private static function reverseAudit(array $cells,array $cuts,array $net): array
    {
        $want=$have=$refs=[];
        $key=static fn($len,$angle,$side='')=>round((float)$len,1).' × '.$angle.'°'.($side?' '.$side:'');
        foreach ($cells as $i=>$cell) {
            $rev=$cell['reverse']??[];
            $sku=$rev['sku']??'';
            $xj=in_array($sku,['XJ-65K05','XJ-75K05'],true);
            if (!$xj && !in_array($sku,['CS45.10','CS45.11','4512'],true)) continue;
            $s=$cell['sash']??null;
            if (!$s) continue;
            $leaf=$xj?substr($sku,0,-2).'24':$rev['leaf'];
            $ref=$xj?(isset($rev['offset'])?'4102':'Проём с разворотом').' · '.($sku==='XJ-75K05'?'75K предварительно':'65K')
                :'Лист '.$rev['sheet'].' · углы разворота уточнить';
            $refs[$sku]=$refs[$leaf]=$ref;
            foreach (['w','h'] as $d) for ($j=0;$j<2;$j++) $want[$leaf][]=$key($s[$d],45);
            $next=$cells[$i+1]??[];
            $paired=!$rev['right'] && ($next['reverse']['sku']??'')===$sku && empty($next['reverse']['left']);
            if ($xj) {
                $bay=isset($rev['offset']);
                $height=$bay?$cell['h']-22:$cell['light']['h'];
                $width=$bay?$cell['w']-44:$cell['light']['w']+($paired?$next['light']['w']:0);
                if ($rev['left']) {
                    $want[$sku][]=$key($height,$rev['bottom']?45:'90/45','лево');
                    $want[$sku][]=$key($width,45,'верх');
                    if ($rev['bottom']) $want[$sku][]=$key($width,45,'низ');
                }
                if ($rev['right']) $want[$sku][]=$key($height,$rev['bottom']?45:'45/90','право');
                if ($bay) {
                    $want['XJ-65K10'][]=$key($s['w']-60,90);
                    $refs['XJ-65K10']=$ref;
                }
            } else {
                $gold=$sku==='4512';
                $want[$sku][]=$key($cell['h']-($gold?17.2:15.7),'?');
                if ($rev['left']) {
                    $span=$cell['w']+($paired?$next['w']:0);
                    $want[$sku][]=$key($span-($gold?75.4:72.5),'?');
                    $rail=$gold?'4520':'CS45.03';
                    $sill=$gold?'2049':'CS45.07';
                    $want[$rail][]=$key($span-($gold?83.8:82),90);
                    $want[$sill][]=$key($span-($sku==='CS45.10'?192:158),90);
                    $refs[$rail]=$refs[$sill]=$ref;
                }
            }
        }
        if (!$want) return [];
        foreach ($cuts as $bar) {
            $sku=$bar['sku'];
            if (!isset($want[$sku])) continue;
            foreach ($bar['list'] as $p) {
                $side='';
                if (in_array($sku,['XJ-65K05','XJ-75K05'],true)) $side=trim(explode('·',$p['label']??'')[1]??'');
                $angle=in_array($sku,['CS45.10','CS45.11','4512'],true)?'?':($p['angle']??'');
                $have[$sku][]=$key($p['len'],$angle,$side);
            }
        }
        $rows=[];
        foreach ($want as $sku=>$expected) {
            $actual=$have[$sku]??[];
            sort($actual);sort($expected);
            $ok=$actual===$expected && ($net[$sku]??0)>0;
            $fmt=static fn($list)=>implode(', ',array_map(static fn($s,$n)=>($n>1?$n.' шт. × ':'').$s,array_keys($list),$list));
            $rows[]=['sku'=>(string)$sku,'ref'=>$refs[$sku],'ok'=>$ok,'count'=>count($actual),
                'expected'=>$fmt(array_count_values($expected)), 'actual'=>$ok?'':($fmt(array_count_values($actual))?:'нет резов'),
                'missing'=>!(($net[$sku]??0)>0)];
        }
        return $rows;
    }

    public static function inspect(array $r, string $code, bool $mixed=false): array
    {
        $g=$r['geometry']; $net=$pieces=$stops=$notes=$checks=[];
        $j=array_column($r['joints'],'count','code');
        $est=0; $stock=0; $maxKg=0; $fills=0;
        foreach ($r['bom'] as $b) {
            $k=$b['sku']??'';
            $net[$k]=($net[$k]??0)+(float)($b['net']??0);
            if (!empty($b['provisional']) || !empty($b['no_price'])) ++$est;
        }
        foreach ($r['cuts'] as $c) {
            $stock+=(int)$c['whips'];
            foreach ($c['list'] as $p) {
                $pieces[$c['sku']][]=$p['len'];
                if ($p['len']<=0 || ($c['whip']>0 && $p['len']>$c['whip'])) $stops[]=$c['sku'].' · проверьте длину детали и хлыста.';
            }
            foreach ($c['bars'] as $bar) if (($bar['free']??0)<-0.01) $stops[]=$c['sku'].' · раскрой выходит за хлыст.';
        }
        foreach ($g['cells'] as $cell) foreach ($cell['parts']??[] as $p) {
            if (!empty($cell['void'])) continue;
            ++$fills;
            $maxKg=max($maxKg,(float)($p['kg']??0));
            if (($p['glass']['w']??0)<=0 || ($p['glass']['h']??0)<=0) $stops[]='Проверьте размеры заполнения.';
        }
        $expect=static function(string $sku,int $n,string $ref,bool $cut=false) use(&$checks,&$stops,$pieces,$net) {
            if (!$n) return;
            $actual=$cut?count($pieces[$sku]??[]):($net[$sku]??0);
            $checks[]=compact('sku','n','actual','ref');
            if (abs($actual-$n)>0.001) $stops[]="$sku · нужно $n шт., учтено $actual. $ref";
        };
        $ends=2*($j['bar_mullion']??0);
        if ($mixed) {
            $notes[]='В блоках разные системы. Проверьте комплекты соединений каждого блока отдельно.';
        } elseif ($code==='GF50-STD') {
            $ends=(int)($g['gf50_ends']??0);
            if ($ends && isset($pieces['GF50.4001.00'])) {
                $expect('GF50.4001.00',$ends,'GF50 · 7-3',true);
                $expect('WN127-3.9x14',4*$ends,'GF50 · 7-3');
                $bolts=0;
                foreach ($pieces as $sku=>$list) if (preg_match('/^GF50\.(20\d\d)\.XX$/D',(string)$sku,$m)) {
                    $bolts+=2*count($list)*([2,2,2,3,3,3,3,3,4,4,4,4,4,4,5][(int)$m[1]-2003]??0);
                }
                $expect('ISO4762-5.5x13',$bolts,'GF50 · 7-3');
            } elseif ($ends && (isset($net['5507'])||isset($net['PP0455.50']))) {
                $expect(isset($net['5507'])?'5507':'PP0455.50',$ends,'GF50 · 7-1 / 7-2');
                $expect('WN127-3.9x14',2*$ends,'GF50 · 7-1 / 7-2');
            } elseif ($ends) $stops[]='Нет комплекта крепления ригелей. Выберите узел GF50 по листам 7-1…7-3.';
            if ($maxKg>500) $stops[]='Заполнение тяжелее 500 кг. Нужны расчёт и натурные испытания опор, GF50 · 2-2.';
            $notes[]='Проверить опоры стекла, дренаж, кронштейны и анкеровку по проекту. GF50 · стр. 99–105, 114–121.';
        } elseif (in_array($code,['DORO-AWD65-54','DORO-AWD65-63'],true)) {
            $len=$code==='DORO-AWD65-54'?'18':'26.9';
            foreach (['043','044'] as $part) $expect("AWD75.$part-L$len",$ends,'AWD 65 · 3-7');
            $expect('CLS.00.W0160',($j['corner_frame']??0)+2*($j['corner_sash']??0),'AWD 65 · проверить углы');
        } elseif ($code==='DORO-CS45') {
            $expect('CS45.14',$ends,'CS45 · 7-4');
            $expect('08.02-26.9',($j['corner_frame']??0)+($j['corner_sash']??0),'CS45 · 7-2');
        } elseif ($code==='GOLD-45-W') {
            $expect('4553',$ends,'45 · закладные импоста');
        }
        if (str_starts_with($code,'AH-')) {
            if (isset($net['XJ-85K01'])) $notes[]='XJ-85K01 · стр. 51 и 52 показывают разные сечения, 1,774 и 1,871 кг/м. Сверьте маркировку половинок.';
            if (isset($net['XJ-65K24'])&&!isset($net['XJ-65K05'])) $notes[]='Проверьте разворот K05 для K24. Раскрой 4102 относится к двери с боковыми полями и фрамугой.';
            if (str_starts_with($code,'AH-MQMK50')) $notes[]='MQ-MK50 · стр. 74–82. Проверьте вставку CJ, соединители CX и опоры по сборочному чертежу.';
        }
        // Separate estimates never enter production cuts, stock, invoices or frozen prices.
        $advice=$reserve=[];
        $quote=static function(string $sku,int $n,string $source,float $unit=1000.0,string $u='шт.') use(&$reserve,$net) {
            if ($n<=0) return;
            foreach ($net as $k=>$qty) if ($qty>0 && ($sku===(string)$k || str_starts_with((string)$k,$sku.'-L') || str_starts_with((string)$k,$sku.'_'))) return;
            $reserve[]=['sku'=>$sku,'n'=>$n,'unit'=>$u,'source'=>$source,'amount'=>round($n*$unit,2)];
        };
        if (!$mixed && $code==='DORO-AWD65-76' && !empty($pieces['AWD65.15.06'])) {
            $n=2*count($pieces['AWD65.15.06']);
            foreach (['043'=>'наружная','044'=>'внутренняя'] as $id=>$side) {
                $quote("AWD75.$id",$n,"$side чашка · по одной на торец");
            }
            $advice[]='AWD 65 · 2-2, 2-5, 3-7. Для импостов 76 и 85 мм показаны пары закладных длиной 18 и 26,9 мм соответственно. Для 98 мм взято только количество. Нужна сверка полостей, длины и крепежа.';
        }
        if (!$mixed && in_array($code,['DORO-AWD65-Z','DORO-AWD65-T'],true)) {
            $fc=(int)($j['corner_frame']??0); $sc=(int)($j['corner_sash']??0);
            $quote('75.50-97',2*$fc,'Рама · две крайние камеры на угол');
            $quote('75.50-98',$fc+2*$sc,'Рама · одна камера, створка · две на угол');
            $quote('75.51-98',$sc,'Створка · одна камера на угол');
            $advice[]='AWD 65 · 6-1 и 6-2. Количество по камерам сечения. Уточните нарезку, выравнивающие уголки CLS.00.W0160 и способ обжима.';
            $thresholds=array_merge($pieces['AWD65.36.37']??[],$pieces['AWD65.46.47']??[]);
            if ($thresholds) {
                $advice[]='Адаптер 22 мм расположен под створкой. Для сметы взята длина порога. Уточните притвор, торцевые зазоры и число комплектов заглушек на каждую створку.';
                if (empty($net['AWD75.045'])) {
                    $m=array_sum($thresholds)/1000;
                    $reserve[]=['sku'=>'AWD75.045','n'=>round($m,4),'unit'=>'м','source'=>'По порогу · 0,14 кг/м × 3 000 ₸/кг','amount'=>round($m*420,2)];
                }
                $quote('PVCP.WD75.003',count($thresholds),'AWD 65 · стр. 22, пара А + В на порог',1000,'компл.');
            }
        }
        if (!$mixed && str_starts_with($code,'AH-MQMK50')) {
            if (!empty($pieces['MQ-MK5050'])) $advice[]='MQ-MK5050CJ · проверить вставки на '.(2*count($pieces['MQ-MK5050'])).' торцах ригелей 50. CX служит для стыка стоек, не заменяет CJ. Стр. 77–78.';
            if (isset($net['MQ-MK5050-30'])||isset($net['MQ-MK5050-24'])) $advice[]='Стр. 79–80 · маркировка опоры 24 или 30 сама по себе не подтверждает совместимость с толщиной и массой стеклопакета.';
        }
        if (!$mixed && str_starts_with($code,'AH-XJ')) {
            foreach (['65','75'] as $series) if (isset($net["XJ-{$series}K24"])) {
                $advice[]="XJ-{$series}K24 · проверьте K05 на боковых сторонах и сверху у двери с фрамугой. ".($series==='75'?'Вычеты перенесены с 65K предварительно.':'Сверка 4102 относится к узлу с боковыми полями.').' K05 и K05-1.4 учитывайте раздельно.';
            }
        }
        // Inspect actual component families. Never infer a matching vendor part by width alone.
        if (!$mixed && str_starts_with($code,'AH-')) {
            $keys=array_map('strval',array_keys($net));
            $has=static fn(string $pattern):bool=>(bool)preg_grep($pattern,$keys);
            if ($fills && !$has('/^(AH-PODKL|AH-FAC-PAD|MQ-MK5050-(24|30))/'))
                $advice[]='Проверьте опоры и подкладки заполнений. В спецификации не найден типовой комплект AL HAUSE.';
            if (!str_starts_with($code,'AH-MQMK50') && $code!=='AH-KDTL140') {
                if (($j['corner_frame']??0) && !$has('/^(KDJM|MCJM|ASP-.*JM|KDMJM)/'))
                    $advice[]='Углы рамы · '.(int)$j['corner_frame'].' шт. Сверьте закладные с камерой рамы. Клей сам по себе не подтверждает состав узла.';
                if ($ends && !$has('/(LJ[12]?$|CONNECT|CONN-|Т-СТЫК)/iu'))
                    $advice[]="Импост · $ends торцов. Уточните способ крепления. Для винтового узла проверьте крепёж, для механического — закладные.";
                if (($j['threshold']??0) && !$has('/(порог|threshold)/iu') && empty($j['bar_threshold']))
                    $advice[]='Проверьте нижний узел двери, торцевые детали и уплотнение.';
            }
            if (!empty($net['XJ-75K24'])&&empty($net['XJ-75K05'])) $advice[]='XJ-75K24 · проверьте разворот XJ-75K05 в проёме, не подменяйте его исполнением 1.4.';
            if (str_starts_with($code,'AH-MQMK50') && !empty($pieces['MQ-MK5050']) && empty($net['MQ-MK5050CJ']))
                $advice[]='Нет вставки MQ-MK5050CJ. Уточните альтернативное крепление ригеля, лист 78.';
        }
        if (!$mixed && $code==='DORO-AWD65-76' && empty($net['CLS.00.W0160'])) {
            $n=(int)($j['corner_frame']??0)+2*(int)($j['corner_sash']??0);
            if ($n) {
                $quote('CLS.00.W0160',$n,'По аналогии с AWD 65 54/63 · проверить паз');
                $advice[]='Выравнивающие уголки для серии 76 оценены по соседним сериям. До заказа сверьте посадку.';
            }
        }
        $reserveCost=round(array_sum(array_column($reserve,'amount')),2);
        foreach ($r['warnings'] as $w) {
            if (self::provisional($w)) $advice[]=$w;
            elseif (str_contains($w,'Превышен предел')) $stops[]=$w;
        }
        $stats=$r['statics']??[];
        $wind=null;
        if ($stats && isset($stats[0]['trial_pa']) && count(array_unique(array_column($stats,'pressure_pa')))===1) {
            $wind=['base'=>$stats[0]['pressure_pa'],'trial'=>$stats[0]['trial_pa'],
                'failed'=>count(array_filter($stats,fn($x)=>!$x['trial_ok'])),
                'peak'=>max(array_column($stats,'defl')),'trialPeak'=>max(array_column($stats,'trial_mm'))];
        }
        $failed=count(array_filter($stats,fn($a)=>empty($a['ok'])));
        $estimated=count(array_filter($stats,fn($a)=>$a['i_src']!=='catalog'));
        if (!$stats && ($g['kind']==='facade'||$ends)) $notes[]='Нет оценки прогиба. Укажите расчётное давление ветра и проверьте инерцию по паспорту.';
        if ($failed) $stops[]="Не пройдена оценка прогиба по ветру · $failed. Проверьте сечения и пролёты.";
        if ($estimated) $notes[]="Для $estimated проверок инерция оценочная. Запросите паспорт сечения.";
        if (!$r['bom']||!$r['cuts']) $stops[]='Не сформирована спецификация или раскрой.';
        $reverse=$mixed?[]:self::reverseAudit(array_values($g['cells']),$r['cuts'],$net);
        foreach ($reverse as $a) if (!$a['ok']) $stops[]=$a['sku'].' · проверьте раскрой и спецификацию разворота.';
        $stops=array_values(array_unique($stops));
        return compact('code','wind','reverse','advice','reserve','reserveCost','stops','notes','checks','stock','maxKg','fills','est','failed','estimated')+['tested'=>count($stats)];
    }
}
