<?php
namespace App\Calc;
define('TEST_67', true);
require __DIR__.'/alhause92.php';
// Контрольные размеры раскроя ПВХ: створка по наружной кромке, вместе с наплавом (миграция 205).
// Цифры — из двух бланков «Задание в цех» действующей программы: окно 3300 × 1320 и дверь 880 × 1960.
// Только справочник из seed.sql, без базы и цен.
$sql=file_get_contents(__DIR__.'/../database/seed.sql');
function rowsOf($table) {
    global $sql;
    if (!preg_match('/INSERT INTO `pw_'.$table.'` \((.*?)\) VALUES(.*?);/s',$sql,$m)) throw new \Exception($table);
    $cols=explode(',',str_replace('`','',$m[1]));
    foreach (preg_split('/\),\s*\(/',trim($m[2]," \r\n()")) as $line)
        yield array_combine($cols,str_getcsv($line,',',"'",""));
}
// Параметры после миграции 205: нахлёст 28, импост +22,5, штапик +20, вычет до фальца 40, армирование от высоты профиля − 10
$p205=fn($frame,$sash)=>['frame_h'=>$frame,'sash_h'=>$sash,'mullion_h'=>82,'sash_overlap'=>28,'mullion_add'=>22.5,'bead_add'=>20,'falz_deduct'=>40,
    'threshold_overlap'=>8,'weld_allow'=>3,'reinf_inset'=>$frame-10,'reinf_inset_sash'=>$sash-10,'reinf_inset_mullion'=>16,
    'mullion_joint'=>'mech','glass_gap'=>0,'material'=>'pvc','brand'=>'ПРОПЛЕКС'];
$j=['systems'=>[],'general'=>[]];
foreach (rowsOf('systems') as $sys) if ($sys['code']==='OPTIMA') {
    $j['systems'][101]=['system'=>array_merge($sys,$p205(63,77),['id'=>101,'kind'=>'window']),'articles'=>[],'kit_rules'=>[]];
    $j['systems'][106]=['system'=>array_merge($sys,$p205(71,116),['id'=>106,'kind'=>'door','code'=>'OUTDOOR-116','threshold_h'=>20,'threshold_add'=>0]),'articles'=>[],'kit_rules'=>[]];
}
foreach (rowsOf('articles') as $a) if ((int)$a['system_id']===1)
    foreach ([101,106] as $id) $j['systems'][$id]['articles'][]=array_merge($a,['system_id'=>$id,'active'=>1]);

function cutsOf(int $id, array $c): array {
    $cat=new Catalog($id,false);
    $cat->g['thickness']=$cat->g['thickness_mm']=24;
    $cat->g['formula']='4-16-4';
    $r=(new Engine($cat))->calculate($c+['system_id'=>$id,'quantity'=>1,'glass_id'=>1,'hardware_id'=>1,'color_id'=>1,'extras'=>[]]);
    $out=[];
    foreach ($r['cuts'] as $cut) foreach ($cut['list'] as $p) {
        $k=(string)round($p['len'],1);
        $out[$cut['role']][$k]=($out[$cut['role']][$k]??0)+1;
        // Армирование записано в свой отрезок профиля — строка бланка «Задание в цех»
        if (!empty($p['reinf'])) { $pk=$k.'>'.round($p['reinf']['len'],1); $out['pair'][$pk]=($out['pair'][$pk]??0)+1; }
    }
    foreach ($out as &$o) ksort($o, SORT_NUMERIC);
    return $out+['sash_size'=>array_values(array_filter(array_map(fn($x)=>$x['sash']?round($x['sash']['w']).'x'.round($x['sash']['h']):null,$r['geometry']['cells'])))];
}
function same(string $what, array $got, array $want): void {
    foreach ($want as $role=>$lens) {
        if (($got[$role]??null)!=$lens) throw new \Exception("$what · $role: ".json_encode($got[$role]??null).' вместо '.json_encode($lens));
    }
}
// Окно PROPLEX-Optima 3300 × 1320: 1329 + 642 + 1329, средняя створка поворотно-откидная
same('окно', cutsOf(101, ['width'=>3300,'height'=>1320,'root'=>['split'=>'v','sizes'=>[1329,642,1329],'children'=>[['sash'=>'fixed'],['sash'=>'tilt_turn_l'],['sash'=>'fixed']]]]), [
    'frame'=>['1326'=>2,'3306'=>2], 'reinf_frame'=>['1214'=>2,'3194'=>2],
    'pair'=>['3306>3194'=>2,'1326>1214'=>2,'622>482'=>2,'1256>1116'=>2,'1239>1207'=>2],
    'sash'=>['622'=>2,'1256'=>2], 'reinf_sash'=>['482'=>2,'1116'=>2], 'sash_size'=>['616x1250'],
    'mullion'=>['1239'=>2], 'reinf_mullion'=>['1207'=>2],
    'bead'=>['502'=>2,'1136'=>2,'1234'=>4,'1265'=>4],
]);
// Дверь PROPLEX 880 × 1960: рама 71 с четырёх сторон, створка 116 с горизонтальным импостом
same('дверь', cutsOf(106, ['width'=>880,'height'=>1960,'root'=>['sash'=>'door_out_l','inner'=>['split'=>'h','sizes'=>[1051,591],'children'=>[[],[]]]]]), [
    'frame'=>['886'=>2,'1966'=>2], 'reinf_frame'=>['758'=>2,'1838'=>2],
    'pair'=>['886>758'=>2,'1966>1838'=>2,'800>582'=>2,'1880>1662'=>2,'607>575'=>1],
    'sash'=>['800'=>2,'1880'=>2], 'reinf_sash'=>['582'=>2,'1662'=>2], 'sash_size'=>['794x1874'],
    'mullion'=>['607'=>1], 'reinf_mullion'=>['575'=>1],
    'bead'=>['590'=>2,'602'=>4,'1050'=>2],
]);
// Миграция 205 меняет только прежние значения и не трогает Grain и алюминий
$m=file_get_contents(__DIR__.'/../database/migrations/205_pvc_sash_outer_edge.sql');
if (substr_count($m,"material = 'pvc' AND")!==9 || substr_count($m,'sash_overlap = 8')!==9 || stripos($m,'grain')===false || preg_match('/\b(DELETE|TRUNCATE|REPLACE|DROP)\b/',$m))
    throw new \Exception('миграция 205: условие «только прежние значения ПВХ» нарушено');
if ($issues) throw new \Exception(json_encode(array_keys($issues),JSON_UNESCAPED_UNICODE));
echo "PVC control cuts OK: window 3300x1320, door 880x1960, reinforcement paired";
