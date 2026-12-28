<?php
declare(strict_types=1);
namespace App\Calc;
require_once __DIR__.'/AluReview.php';

final class ReleaseCheck
{
    public static function compatibility(array $a,array $system,bool $cut=false,?float $depth=null): array
    {
        $sku=trim((string)($a['sku']??''))?:($a['name']??'Без артикула');
        $role=$a['role']??'';
        $stop=[]; $review=[];
        if (isset($a['active']) && !$a['active']) $stop[]="$sku · позиция отключена в каталоге";
        if ($cut && ($a['unit']??'')!=='м') $stop[]="$sku · проверьте единицу длины профиля";
        if ($depth!==null && (($a['glass_from']??0)>$depth || (($a['glass_to']??0)>0 && $a['glass_to']<$depth)))
            $stop[]="$sku · заполнение $depth мм вне диапазона артикула";
        if (!empty($a['system_id']) && (int)$a['system_id']!==(int)($system['id']??0))
            $review[]="$sku · артикул другой системы, проверьте совместимость с ".($system['code']??$system['name']??'блоком');
        if ($cut && empty($a['role'])) $review[]="$sku · не указана роль профиля";
        return compact('stop','review');
    }

    public static function inspect(array $r, ?array $hardware=null): array
    {
        require_once __DIR__.'/HardwareAudit.php';
        $hardware??=HardwareAudit::inspect($r);
        $stop=$hardware['stop']; $review=$hardware['review'];
        foreach ($r['compatibility']??[] as $issue) {
            if ($issue['level']==='stop') $stop[]=$issue['text'];
            else $review[]=$issue['text'];
        }
        if (empty($r['geometry'])) $stop[]='Нет геометрии изделия';
        if (($r['geometry']['material']??$r['system']['material']??'')==='alu') {
            foreach ($r['alu_review']['stops']??[] as $why) {
                if (AluReview::provisional($why)) $review[]=$why;
                else $stop[]=$why;
            }
        }
        foreach ($r['engineering']['leaves']??[] as $s) {
            $name='Створка №'.$s['n'].' · ';
            foreach (['w'=>'ширина','h'=>'высота'] as $k=>$label) {
                $v=$s[$k]??0; $lo=$s['min_'.$k]??0; $hi=$s['max_'.$k]??0;
                if ($v<=0 || ($lo>0 && $v<$lo) || ($hi>0 && $v>$hi)) $stop[]=$name.$label.' '.$v.' мм вне допуска';
            }
            foreach (['hardware_kg'=>'фурнитуры','system_kg'=>'системы'] as $k=>$label) {
                if (($s[$k]??0)>0 && ($s['kg']??0)>$s[$k]) $stop[]=$name.$s['kg'].' кг больше предела '.$label.' '.$s[$k].' кг';
            }
        }
        foreach ($r['engineering']['reinforcement']??[] as $a) {
            if (!empty($a['minWhite'])) continue;
            $name=($a['label']??'Армирование').' · '.($a['sku']??'');
            if (empty($a['sku'])) $review[]=$name.' · не указан вкладыш';
            elseif (($a['fit']??null)===false || ($a['length']??0)<=0 || $a['length']>$a['span']) $stop[]=$name.' · проверьте посадку и длину вкладыша';
            elseif (($a['j']??0)>0 && $a['j']+1e-6<($a['floor']??0)) {
                if (!empty($a['derived'])) $review[]=$name.' · оценочный J ниже требуемого';
                else $stop[]=$name.' · недостаточное армирование по длине';
            } elseif (empty($a['j']) || !isset($a['fit'])) $review[]=$name.' · уточнить J и посадку';
        }
        foreach ($r['cuts']??[] as $c) {
            $sku=trim((string)($c['sku']??''));
            if ($sku==='') $stop[]='Нет артикула отрезка · '.($c['name']??'профиль');
            $usable=($c['whip']??0)-($c['trim']??0)-($c['trim_end']??$c['trim']??0);
            foreach ($c['list']??[] as $p) {
                if (($p['len']??0)<=0 || (($c['whip']??0)>0 && $p['len']>$usable+1e-6)) $stop[]=$sku.' · недопустимая длина реза '.($p['len']??0).' мм';
            }
        }
        if (!empty($r['no_price'])) $review[]='Позиции без цены · '.count($r['no_price']);
        foreach ($r['warnings']??[] as $w) {
            if (!is_string($w)) continue;
            if (preg_match('/не входит в диапазон системы|В справочнике нет артикула с ролью|длиннее хлыста|масса .*превышает предел комплекта|нет ножниц на выбранную ширину|нет среднего запора для этой высоты|Неполный комплект\. Проверьте позиции/u',$w)) $stop[]=$w;
            elseif (!str_contains($w,'Не проставлены цены')) $review[]=$w;
        }
        return ['stop'=>array_values(array_unique($stop)), 'review'=>array_values(array_unique($review))];
    }
}
