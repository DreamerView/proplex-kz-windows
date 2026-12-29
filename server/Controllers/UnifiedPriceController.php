<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Auth;
use App\Audit;
use App\Database;
use App\Env;
use App\HttpException;
use App\Request;
use App\Xlsx;

/** A supplier fills a single price column. The signed row identifier is installation-specific. */
final class UnifiedPriceController
{
    private const LIMIT = 10000;
    public const FIELDS = [
        'systems'=>['price_kg'], 'articles'=>['price'], 'reinf_catalog'=>['price'],
        'hw_articles'=>['price'], 'hw_items'=>['price'],
        'hardware'=>['price_turn','price_tilt_turn','price_tilt','price_handle','price_mid_lock','price_lock','price_cylinder','price_hinge','price_closer'],
        'hw_kits'=>['price','price_black'], 'hw_options'=>['price'],
        'glass'=>['price_m2'], 'glass_bars'=>['price_m','cross_price'],
        'glass_options'=>['price_m2','price_pcs'], 'mosq_meshes'=>['price_m2'],
        'install_services'=>['price'], 'colors'=>['price_per_m'], 'coatings'=>['price'], 'acc_colors'=>['price_add'],
    ];
    private const HEAD = ['Группа','Подгруппа','Артикул','Наименование','Ед.','Валюта','Цена','Код строки'];
    private const IDENTITY = ['id','sku','code','name','formula','role','system_id','catalog_id','hardware_id','article_id','reinf_cat_id',
        'unit','currency','price_kg_cur','material','price_mode','category','subgroup','grp','kind','brand','shape','dims','thickness_mm','element','opening','per','supplier_id','active','width_mm','color'];

    private static function access(): void
    {
        Auth::need('catalog');
        Auth::need('cost');
    }

    private static function parts(string $key): array
    {
        $p = explode(':', $key);
        if (count($p)!==3 || !preg_match('/^[1-9][0-9]{0,9}$/D',$p[1]) || !in_array($p[2],self::FIELDS[$p[0]]??[],true))
            throw new HttpException('Неизвестный код строки прайса',422);
        if ($p[0]==='systems') Auth::need('rules');
        return [$p[0],(int)$p[1],$p[2]];
    }

    private static function signature(array $data): string
    {
        // The DB password is not exported; installation path and DB name/prefix prevent accidental cross-company imports.
        $secret = hash('sha256', BASE_PATH.'|'.Env::get('DB_HOST').'|'.Env::get('DB_DATABASE').'|'.Env::get('DB_PREFIX').'|'.Env::get('DB_PASSWORD'));
        return hash_hmac('sha256',json_encode($data,JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE|JSON_THROW_ON_ERROR),$secret);
    }

    /** Fetch only selected IDs. Lock in the same order during apply. */
    private static function load(array $keys, bool $lock=false): array
    {
        $ids=[]; $out=[];
        foreach ($keys as $key) {
            [$t,$id]=self::parts($key);
            $ids[$t][$id]=$id;
        }
        ksort($ids);
        $pdo=Database::pdo();
        foreach ($ids as $t=>$list) {
            sort($list,SORT_NUMERIC);
            foreach (array_chunk($list,500) as $chunk) {
                $q=$pdo->prepare('SELECT * FROM '.Database::table($t).' WHERE id IN ('.implode(',',array_fill(0,count($chunk),'?')).') ORDER BY id'.($lock?' FOR UPDATE':''));
                $q->execute($chunk);
                foreach ($q->fetchAll() as $r) $out[$t][(int)$r['id']]=$r;
            }
        }
        // Catalog currencies are inherited. Include these in the signature and lock them on apply.
        foreach (['hw_articles'=>['hw_catalogs','catalog_id'],'hw_items'=>['hardware','hardware_id'],'articles'=>['systems','system_id']] as $t=>[$parent,$fk]) {
            $parents=array_values(array_unique(array_filter(array_map(fn($r)=>(int)($r[$fk]??0),$out[$t]??[]))));
            sort($parents,SORT_NUMERIC);
            foreach (array_chunk($parents,500) as $chunk) {
                $q=$pdo->prepare('SELECT * FROM '.Database::table($parent).' WHERE id IN ('.implode(',',array_fill(0,count($chunk),'?')).') ORDER BY id'.($lock?' FOR UPDATE':''));
                $q->execute($chunk);
                foreach ($q->fetchAll() as $r) $out[$parent][(int)$r['id']]=$r;
            }
        }
        return $out;
    }

    private static function record(string $key, array $data): ?array
    {
        [$t,$id,$f]=self::parts($key);
        $r=$data[$t][$id]??null;
        if (!$r || !array_key_exists($f,$r)) return null;
        if (($t==='systems' && $r['material']!=='alu') || ($t==='articles' && !empty($r['reinf_cat_id']))
            || ($t==='hw_items' && !empty($r['article_id'])) || ($t==='coatings' && $r['price_mode']==='none')) return null;
        $parent=match($t) {
            'hw_articles'=>$data['hw_catalogs'][(int)$r['catalog_id']]??[],
            'hw_items'=>$data['hardware'][(int)$r['hardware_id']]??[],
            'articles'=>$data['systems'][(int)($r['system_id']??0)]??[],
            default=>[],
        };
        $slat=$t==='glass' && $r['category']==='Ламбри';
        $unit=match($t) {
            'systems'=>'кг','reinf_catalog','colors'=>'м','hw_kits'=>'компл.',
            'glass'=>$slat?'м':'м²','glass_bars'=>$f==='price_m'?'м':'шт',
            'glass_options'=>$f==='price_m2'?'м²':'шт','mosq_meshes'=>'м²',
            'coatings'=>match($r['price_mode']) {'pct'=>'%','kg'=>'кг',default=>'м'},
            'articles','hw_articles','hw_items','install_services'=>($r['unit']??'')?:'шт',
            default=>'шт',
        };
        $currency=match($t) {
            'systems'=>$r['price_kg_cur']?:'KZT',
            'hw_articles','hw_items'=>($parent['currency']??'')?:'KZT',
            'coatings'=>$unit==='%'?'':'KZT',
            default=>($r['currency']??'')?:'KZT',
        };
        $identity=array_intersect_key($r,array_flip(self::IDENTITY));
        $parentIdentity=array_intersect_key($parent,array_flip(self::IDENTITY));
        ksort($identity); ksort($parentIdentity);
        $fingerprint=self::signature([$key,$identity,$parentIdentity,$unit,$currency]);
        return ['table'=>$t,'id'=>$id,'field'=>$f,'value'=>$r[$f]===null?null:(float)$r[$f],'scale'=>$slat?10:1,
            'unit'=>$unit,'currency'=>$currency,'fingerprint'=>$fingerprint,'row'=>$r];
    }

    private static function selection(mixed $rows): array
    {
        if (!is_array($rows) || !$rows || count($rows)>self::LIMIT) throw new HttpException('Выберите от 1 до '.self::LIMIT.' позиций',422);
        $out=[];
        foreach ($rows as $row) {
            if (!is_array($row) || !is_string($row['key']??null)) throw new HttpException('Неверная строка прайса',422);
            $key=$row['key'];
            self::parts($key);
            if (isset($out[$key])) throw new HttpException('Повтор позиции: '.$key,422);
            $out[$key]=$row;
        }
        return $out;
    }

    /** Условные цены из выбранных: ключ → число, которое считается условным. */
    private static function marked(array $keys): array
    {
        $out=[];
        foreach (array_chunk(array_values($keys),500) as $chunk) {
            $q=Database::pdo()->prepare('SELECT price_key, price FROM '.Database::table('price_marks').' WHERE confirmed = 0 AND price_key IN ('.implode(',',array_fill(0,count($chunk),'?')).')');
            $q->execute($chunk);
            foreach ($q->fetchAll() as $r) $out[$r['price_key']]=(float)$r['price'];
        }
        return $out;
    }

    private static function confirm(array $keys, int $on): void
    {
        foreach (array_chunk($keys,500) as $chunk)
            Database::pdo()->prepare('UPDATE '.Database::table('price_marks').' SET confirmed = '.$on.' WHERE price_key IN ('.implode(',',array_fill(0,count($chunk),'?')).')')->execute($chunk);
    }

    /** Export current filtered rows as one sortable sheet; only an explicit internal export includes existing prices. */
    public static function export(Request $r): array
    {
        self::access();
        if (!Xlsx::available()) throw new HttpException('Excel на сервере недоступен',500);
        $in=$r->json();
        $selected=self::selection($in['rows']??null);
        $data=self::load(array_keys($selected));
        $internal=($in['internal']??false)===true;
        $out=[['Единый прайс · '.date('d.m.Y')],['Заполните только колонку «Цена» в указанной единице и валюте. Пустые цены не изменяются. Код строки не менять.'],self::HEAD];
        foreach ($selected as $key=>$v) {
            $rec=self::record($key,$data);
            if (!$rec) throw new HttpException('Позиция изменилась. Обновите прайс и повторите выгрузку.',409);
            // Labels are exactly as presented in the selected price tree. Sign them too, so accidental editing is detected.
            $cells=[];
            foreach (['group','subgroup','sku','name'] as $f) {
                if (!is_string($v[$f]??null) || mb_strlen($v[$f])>1000) throw new HttpException('Слишком длинное или неверное описание',422);
                $cells[]=trim($v[$f]);
            }
            if ($rec['unit']!==($v['unit']??null) || $rec['currency']!==($v['currency']??null))
                throw new HttpException('Единица или валюта изменились. Обновите прайс.',409);
            $cells[]=$rec['unit']; $cells[]=$rec['currency'];
            $sig=self::signature([$internal?'export':'export-supplier',$key,$rec['fingerprint'],$cells]);
            $price=$internal && $rec['value']!==null ? $rec['value']/$rec['scale'] : null;
            $out[]=[...$cells,['v'=>$price,'s'=>'entry'],$key.':'.$sig];
        }
        $tmp=tempnam(sys_get_temp_dir(),'upr');
        try {
            Xlsx::write($tmp,[['name'=>'Прайс','cols'=>[24,36,22,52,8,10,16,36],'rows'=>$out,'styles'=>[0=>'title',2=>'head'],'freeze'=>3,'filter'=>3]]);
            return ['data'=>['file'=>base64_encode(file_get_contents($tmp)),'name'=>($internal?'price-internal-':'price-supplier-').date('Y-m-d').'.xlsx','count'=>count($selected)]];
        } finally { @unlink($tmp); }
    }

    /** A blank cell isn't a zero. Reject ambiguous thousands separators and unsupported precision. */
    public static function price(string $raw, int $scale=1): ?float
    {
        $raw=trim(str_replace(["\u{00A0}","\u{202F}"],' ',$raw));
        if ($raw==='') return null;
        if (!preg_match('/^(?:\d+|\d{1,3}(?: \d{3})+)(?:[.,]\d{1,17})?$/D',$raw)) throw new HttpException('Введите неотрицательное число без обозначения валюты',422);
        $n=(float)str_replace([' ',','],['','.'],$raw)*$scale;
        if (!is_finite($n) || $n>999999999 || abs($n-round($n,3))>0.0000001) throw new HttpException('Цена вне диапазона или слишком много дробных знаков',422);
        return round($n,3);
    }

    private static function readFile(string $encoded): array
    {
        if (strlen($encoded)>14*1024*1024) throw new HttpException('Файл больше 10 МБ',422);
        $bytes=base64_decode($encoded,true);
        if (!$bytes || !str_starts_with($bytes,'PK') || strlen($bytes)>10*1024*1024) throw new HttpException('Выберите выгруженный Excel (.xlsx), до 10 МБ',422);
        if (!Xlsx::available()) throw new HttpException('Excel на сервере недоступен',500);
        $tmp=tempnam(sys_get_temp_dir(),'upr');
        try {
            file_put_contents($tmp,$bytes);
            $z=new \ZipArchive();
            if ($z->open($tmp)!==true) throw new HttpException('Файл Excel повреждён',422);
            try {
                if ($z->numFiles>300) throw new HttpException('Слишком сложный Excel. Используйте бланк программы.',422);
                $size=0;
                for ($i=0;$i<$z->numFiles;$i++) {
                    $n=(int)($z->statIndex($i)['size']??0); $size+=$n;
                    if ($n>16*1024*1024 || $size>32*1024*1024) throw new HttpException('Слишком большой распакованный Excel',422);
                }
            } finally { $z->close(); }
            return Xlsx::read($tmp,self::LIMIT+15,64);
        } finally { @unlink($tmp); }
    }

    public static function preview(Request $r): array
    {
        self::access();
        $rows=self::readFile((string)($r->json()['file']??''));
        $header=null;
        foreach (array_slice($rows,0,15) as $i=>$row) {
            if (count(array_unique(array_intersect($row,self::HEAD)))===count(self::HEAD)) {
                foreach (self::HEAD as $title) if (count(array_keys($row,$title,true))!==1) throw new HttpException('Повтор заголовка в Excel: '.$title,422);
                $header=$i; $map=array_flip($row); break;
            }
        }
        if ($header===null) throw new HttpException('Это не бланк единого прайса. Выгрузите его из программы или используйте «Другой прайс».',422);
        if (count($rows)-$header-1>self::LIMIT) throw new HttpException('Слишком много строк в файле',422);
        $keys=[]; $entries=[]; $errors=[]; $blanks=0; $same=0;
        foreach (array_slice($rows,$header+1) as $i=>$row) {
            $line=$header+$i+2;
            $get=fn($c)=>trim((string)($row[$map[$c]]??''));
            $raw=$get('Цена'); $token=$get('Код строки');
            if ($raw==='') { if ($token!=='') $blanks++; continue; }
            if (!preg_match('/^([a-z_]+:[1-9][0-9]{0,9}:[a-z0-9_]+):([a-f0-9]{64})$/D',$token,$m)) {
                $errors[]=['row'=>$line,'sku'=>$get('Артикул'),'reason'=>'Нет кода строки. Не изменяйте код в бланке.']; continue;
            }
            $key=$m[1];
            try { self::parts($key); } catch(HttpException $e) { $errors[]=['row'=>$line,'sku'=>$get('Артикул'),'reason'=>$e->getMessage()]; continue; }
            $keys[$key]=($keys[$key]??0)+1;
            $entries[]=['key'=>$key,'sig'=>$m[2],'row'=>$line,'raw'=>$raw,'cells'=>array_map($get,array_slice(self::HEAD,0,6))];
        }
        $data=self::load(array_keys($keys));
        $marks=self::marked(array_keys($keys));
        $changes=[];
        foreach ($entries as $e) {
            $key=$e['key']; $cells=$e['cells']; $rec=self::record($key,$data);
            $bad=fn($reason)=>['row'=>$e['row'],'sku'=>$cells[2],'reason'=>$reason];
            if ($keys[$key]>1) { $errors[]=$bad('Дублирующийся код строки — обе строки пропущены'); continue; }
            // Бланк поставщика уходит с пустой ценой: любое число в нём вписал человек
            $supplier=$rec && hash_equals(self::signature(['export-supplier',$key,$rec['fingerprint'],$cells]),$e['sig']);
            if (!$rec || (!$supplier && !hash_equals(self::signature(['export',$key,$rec['fingerprint'],$cells]),$e['sig']))) {
                $errors[]=$bad('Позиция или её описание изменились, либо бланк другой компании. Выгрузите снова.'); continue;
            }
            try { $new=self::price($e['raw'],$rec['scale']); } catch(HttpException $ex) { $errors[]=$bad($ex->getMessage()); continue; }
            $old=$rec['value'];
            // Поставщик назвал то же число, что стояло условно, — это уже его цена: пометку надо снять
            $confirm=$new===$old && $supplier && isset($marks[$key]) && $marks[$key]===$old;
            if ($new===$old && !$confirm) { $same++; continue; }
            $changes[]=['key'=>$key,'row'=>$e['row'],'group'=>$cells[0],'subgroup'=>$cells[1],'sku'=>$cells[2],'name'=>$cells[3],
                'unit'=>$rec['unit'],'currency'=>$rec['currency'],'old'=>$old===null?null:$old/$rec['scale'],'new'=>$new/$rec['scale'],'confirm'=>$confirm,
                'token'=>self::signature(['apply',$key,$rec['fingerprint'],$old,$new])];
        }
        return ['data'=>['changes'=>$changes,'blank'=>$blanks,'same'=>$same,'errors'=>$errors]];
    }

    /** Prices only: check the preview signature and current value again under row locks, all or nothing. */
    public static function apply(Request $r): array
    {
        self::access();
        $selected=self::selection($r->json()['rows']??null);
        $pdo=Database::pdo();
        $pdo->beginTransaction();
        try {
            $data=self::load(array_keys($selected),true);
            $prepared=[];
            foreach ($selected as $key=>$v) {
                $rec=self::record($key,$data);
                if (!$rec || !is_numeric($v['new']??null) || !is_string($v['token']??null)) throw new HttpException('Повторите проверку Excel',409);
                $new=self::price((string)$v['new'],$rec['scale']);
                if ($new===null || !hash_equals(self::signature(['apply',$key,$rec['fingerprint'],$rec['value'],$new]),$v['token']))
                    throw new HttpException('Цена или позиция изменилась после проверки. Загрузите файл заново.',409);
                $prepared[]=[$rec,$new];
            }
            $log=[];
            foreach ($prepared as [$rec,$new]) {
                $t=$rec['table']; $id=$rec['id']; $f=$rec['field']; $table=Database::table($t);
                $pdo->prepare("UPDATE $table SET `$f` = ? WHERE id = ?")->execute([$new,$id]);
                $q=$pdo->prepare("SELECT `$f` FROM $table WHERE id = ?");
                $q->execute([$id]);
                if (abs((float)$q->fetchColumn()-$new)>0.0000001) throw new HttpException('Цена не помещается в точность справочника. Изменения отменены.',422);
                if ($t==='reinf_catalog') {
                    // Price alone is changed in linked articles (not the rest of their technical data).
                    $pdo->prepare('UPDATE '.Database::table('articles').' SET price = ? WHERE reinf_cat_id = ?')->execute([$new,$id]);
                }
                $log[$t][$id][$f]=[$rec['value'],$new];
            }
            // Цена не изменилась, но подтверждена поставщиком
            self::confirm(array_keys(array_filter($selected,fn($v,$k)=>self::record($k,$data)['value']===self::price((string)$v['new'],self::record($k,$data)['scale']),ARRAY_FILTER_USE_BOTH)),1);
            $n=count($prepared);
            $audit=Audit::log('unified_prices',null,'import','Единый прайс: обновлено цен — '.$n,$log);
            if (!$audit) throw new HttpException('Не удалось записать историю. Цены не изменены.',500);
            $pdo->commit();
            return ['data'=>['updated'=>$n,'audit_id'=>$audit]];
        } catch (\Throwable $ex) { $pdo->rollBack(); throw $ex; }
    }

    /** Undo one unified-price import, without overwriting a subsequent manual price. */
    public static function undo(int $auditId): array
    {
        self::access();
        $pdo=Database::pdo();
        $pdo->beginTransaction();
        try {
            $q=$pdo->prepare('SELECT * FROM '.Database::table('audit').' WHERE id = ? FOR UPDATE');
            $q->execute([$auditId]); $e=$q->fetch();
            if (!$e || $e['entity']!=='unified_prices' || $e['action']!=='import' || $e['undone']) throw new HttpException('Загрузка не найдена или уже отменена',409);
            $changes=json_decode($e['changes'],true); $keys=[];
            foreach ($changes as $t=>$records) foreach ($records as $id=>$fields) foreach ($fields as $f=>$pair) $keys[$t.':'.$id.':'.$f]=$pair;
            $data=self::load(array_keys($keys),true);
            foreach ($keys as $key=>$pair) {
                $rec=self::record($key,$data);
                if (!$rec || $rec['value']!==(float)$pair[1]) throw new HttpException('После загрузки цена менялась. Автоматическая отмена невозможна.',409);
            }
            foreach ($keys as $key=>$pair) {
                [$t,$id,$f]=self::parts($key);
                $pdo->prepare('UPDATE '.Database::table($t)." SET `$f` = ? WHERE id = ?")->execute([$pair[0],$id]);
                if ($t==='reinf_catalog') $pdo->prepare('UPDATE '.Database::table('articles').' SET price = ? WHERE reinf_cat_id = ?')->execute([$pair[0],$id]);
            }
            self::confirm(array_keys(array_filter($keys,fn($pair)=>$pair[0]!==null && (float)$pair[0]===(float)$pair[1])),0);
            $pdo->prepare('UPDATE '.Database::table('audit').' SET undone=1 WHERE id=?')->execute([$auditId]);
            if (!Audit::log('unified_prices',null,'undo','Отменена загрузка единого прайса',$changes)) throw new HttpException('Не удалось записать историю',500);
            $pdo->commit();
            return ['undone'=>$auditId,'entity'=>'unified_prices','entity_id'=>null];
        } catch (\Throwable $ex) { $pdo->rollBack(); throw $ex; }
    }
}
