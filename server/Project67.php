<?php
declare(strict_types=1);
namespace App;

use App\Controllers\CalcController;

final class Project67
{
    public static function create(string $variant): array
    {
        $audit=$variant==='RasKon';
        if ($audit) $variant='AL HAUSE';
        $dora = $variant==='Dora';
        if (!$dora && $variant!=='AL HAUSE') throw new HttpException('Выберите вариант проекта',422);
        $data=json_decode(file_get_contents(dirname(__DIR__).'/tests/alhause67.json'),true,512,JSON_THROW_ON_ERROR);
        usort($data,fn($a,$b)=>$a['num']<=>$b['num']);
        if (array_column($data,'num')!==range(1,170) || array_sum(array_column($data,'quantity'))!==794
            || array_sum(array_map(fn($x)=>$x['quantity']*$x['width']*$x['height'],$data))!==6626740000)
            throw new HttpException('Не совпали контрольные размеры проекта №67',422);
        $map=$dora?[20=>'GF50-STD',2=>'GOLD-45-D',11=>'DORO-AWD65-63',12=>'DORO-AWD65-T']:
            [20=>'AH-MQMK50-100',2=>'AH-ZJYF45-D',11=>'AH-XJ75K',12=>'AH-XJ75K-D'];
        $cat=(new Calc\Catalog())->forClient();
        $systems=array_column($cat['systems'],'id','code');
        $glass=[];
        foreach ($cat['glass'] as $g) if ($g['kind']!=='panel') $glass[(string)$g['thickness']]??=$g['id'];
        $color=null;
        foreach ($cat['coatings'] as $k) if (str_contains($k['name'],'7024')) {$color=$k['id'];break;}
        if (!$color) throw new HttpException('Включите покрытие RAL 7024',422);
        $db=Database::pdo();
        $orders=Database::table('orders');
        $title="Проект №67 · $variant · RAL 7024";
        $note="Предварительное сравнение по эскизу от 04.12.2026. 170 чертежей, 794 шт., 6626,74 м². Листы 74–76 по рисунку как окна 34 мм, в шапке MQ-MK50. На фасадах 14,5 м отметки стыков 4800 и 9650 мм предварительные. Проверить масштаб, статический расчёт, анкеры, опоры и открывания до изготовления. Подтвердить цены и комплектацию.";
        if ($dora) $note.=" Аналоги GF50 1008/2004 Master, 45, AWD 65/63 и T. Совместимость узлов, размеры и нагрузка требуют проверки.";
        if ($audit) {
            $ref=json_decode(file_get_contents(__DIR__.'/raskon67.json'),true,512,JSON_THROW_ON_ERROR);
            $data=array_values(array_filter($data,fn($c)=>isset($ref['marks'][$c['num']])));
            foreach ([true=>[200,2819395000],false=>[593,3793945000]] as $fac=>$totals) {
                $set=array_filter($data,fn($c)=>(int)($c['system_id']===20)===$fac);
                if ([array_sum(array_column($set,'quantity')),array_sum(array_map(fn($x)=>$x['quantity']*$x['width']*$x['height'],$set))]!==$totals)
                    throw new HttpException('Состав не совпал с ведомостями RasKon',422);
            }
            $title='№67 · AL HAUSE · RasKon 21.12 · RAL 7024';
            $note='Контрольный расчёт по ведомостям 21.12.2026. 169 чертежей, 793 шт., 6613,34 м² суммарно. Окна и двери 593 шт., фасады 200 шт. №55 S-10 ВВ-6 исключён по составу ведомости. Эскизы от 05.12, №74–76 как окна 34 мм. Профили, стыки, нагрузки и раскрой требуют сверки. Не в производство.';
        }
        $lock='p67_'.sha1($db->query('SELECT DATABASE()')->fetchColumn().$title);
        if (!(int)$db->query("SELECT GET_LOCK('$lock',1)")->fetchColumn()) throw new HttpException('Идёт создание проекта',409);
        try {
            $find=$db->prepare("SELECT id FROM $orders WHERE object_address=? AND notes=? AND manager_id <=> ? LIMIT 1");
            $find->execute([$title,$note,Auth::id()]);
            if ($old=$find->fetchColumn()) return ['id'=>(int)$old];
            $db->beginTransaction();
            $db->prepare("INSERT INTO $orders (number,status,is_object,object_address,notes,manager_id,manager) VALUES (?,'draft',1,?,?,?,?)")
              ->execute([Orders::draftKey(),$title,$note,Auth::id(),Auth::user()['name']??null]);
            $id=(int)$db->lastInsertId();
            foreach ($data as $c) {
                $num=$c['num']; $type=$c['system_id']; $code=$map[$type]; $mm=$c['mm']??32;
                if (!isset($systems[$code])) throw new HttpException("Включите систему $code",422);
                if (!isset($glass[$mm])) throw new HttpException("Нет заполнения $mm мм",422);
                unset($c['num'],$c['mm']);
                $c['system_id']=$systems[$code]; $c['glass_id']=$glass[$mm];
                $c['hardware_id']=$cat['settings']['default_hardware_id']??$cat['hardware'][0]['id'];
                $c['color_out_id']=$c['color_in_id']=$cat['colors'][0]['id'];
                $c['coat']=['out_id'=>$color,'in_id'=>$color];
                if ($dora && $type===20) {
                    $c['extras']+=['gf50_frame'=>'GF50.1008.XX','gf50_mullion'=>'GF50.2004.XX','gf50_joint'=>'PP0455.50'];
                    if (isset($c['extras']['facade_design'])) $c['extras']['facade_design']['system']=$code;
                }
                $mark=in_array($num,[74,75,76])?' · сверить систему':'';
                if ($audit) $mark=' · '.$ref['marks'][$num];
                try {
                    CalcController::saveItem(['order_id'=>$id,'name'=>"№$num · $variant · ".$c['width'].'×'.$c['height']." · $mm мм".$mark,'construction'=>$c]);
                } catch (HttpException $e) {throw new HttpException("Чертёж №$num · ".$e->getMessage(),422);}
            }
            $db->commit();
            return ['id'=>$id];
        } catch (\Throwable $e) {
            if ($db->inTransaction()) $db->rollBack();
            throw $e;
        } finally { $db->query("SELECT RELEASE_LOCK('$lock')"); }
    }
}
