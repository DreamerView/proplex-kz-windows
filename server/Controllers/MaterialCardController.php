<?php
declare(strict_types=1);
namespace App\Controllers;

use App\Auth;
use App\Audit;
use App\Database;
use App\HttpException;
use App\Licence;
use App\Request;

/** Карточка точной записи. Фото в базе конкретной фирмы, без внешних URL и публичных файлов. */
final class MaterialCardController
{
    private const RATE_FIELDS = ['turn'=>'price_turn','tilt_turn'=>'price_tilt_turn','tilt'=>'price_tilt','handle'=>'price_handle','mid_lock'=>'price_mid_lock','lock'=>'price_lock','cylinder'=>'price_cylinder','hinge'=>'price_hinge','closer'=>'price_closer'];
    private static function rateField(string $table): ?string { return str_starts_with($table,'hardware_rate_') ? (self::RATE_FIELDS[substr($table,14)] ?? null) : null; }
    private static function fields(string $table): array { return self::FIELDS[$table] ?? (self::rateField($table) ? [self::rateField($table)] : []); }
    private static function actualTable(string $table): string { return self::rateField($table) ? 'hardware' : $table; }
    private const FIELDS = [
        'articles' => ['name','supplier_id','price','lam_price'],
        'glass' => ['name','supplier_id','price_m2'],
        'hw_articles' => ['name','supplier_id','price'],
        'hw_kits' => ['name','price','price_black'],
        'reinf_catalog' => ['supplier_id','price'],
        'hw_items' => ['name','price'],
        'hw_options' => ['name','price'],
        'glass_bars' => ['name','price_m','cross_price'],
        'glass_options' => ['name','price_m2','price_pcs'],
        'mosq_meshes' => ['name','price_m2'],
        'colors' => ['name','price_per_m'],
        'acc_colors' => ['name','price_add'],
        'coatings' => ['name','price'],
        'install_services' => ['name','price'],
    ];

    private static function row(string $table, int $id, bool $lock = false): array
    {
        if (!self::fields($table) || $id <= 0) throw new HttpException('Материал не найден', 404);
        $q = Database::pdo()->prepare('SELECT * FROM '.Database::table(self::actualTable($table)).' WHERE id = ?'.($lock?' FOR UPDATE':''));
        $q->execute([$id]);
        $row = $q->fetch();
        if (!$row) throw new HttpException('Материал не найден', 404);
        return $row;
    }

    private static function allowed(string $table, array $row, ?array $system = null, ?array $catalog = null): bool
    {
        if (self::rateField($table)) return Licence::allowsHwRow($row);
        if ($table === 'articles' && !empty($row['system_id']) && Licence::restricted()) {
            if ($system === null) {
                $q = Database::pdo()->prepare('SELECT code FROM '.Database::table('systems').' WHERE id = ?');
                $q->execute([(int)$row['system_id']]);
                $system = $q->fetch() ?: [];
            }
            return $system && Licence::allowsSystem($system);
        }
        if ($table === 'hw_articles' && Licence::hwRestricted()) {
            if ($catalog === null) {
                $q = Database::pdo()->prepare('SELECT brand,brand_id FROM '.Database::table('hw_catalogs').' WHERE id = ?');
                $q->execute([(int)$row['catalog_id']]);
                $catalog = $q->fetch() ?: [];
            }
            return $catalog && Licence::allowsHwRow($catalog);
        }
        if ($table === 'hw_items') {
            if (!empty($row['article_id'])) return false; // linked part: edit its hw_articles row
            if (Licence::hwRestricted()) {
                $q = Database::pdo()->prepare('SELECT brand_id FROM '.Database::table('hardware').' WHERE id=?');
                $q->execute([(int)$row['hardware_id']]);
                $hw = $q->fetch();
                return $hw && Licence::allowsHwRow($hw);
            }
        }
        return $table !== 'hw_kits' || Licence::allowsHwRow($row);
    }

    private static function requireRow(string $table, int $id, bool $lock = false): array
    {
        $row = self::row($table,$id,$lock);
        if (!self::allowed($table,$row)) throw new HttpException('Материал не входит в лицензию',403);
        return $row;
    }

    private static function revision(string $table,int $id): string
    {
        $q=Database::pdo()->prepare('SELECT revision FROM '.Database::table('material_photos').' WHERE table_name=? AND row_id=?');
        $q->execute([$table,$id]);
        $v=$q->fetchColumn();return $v===false?'':(string)$v;
    }

    private static function technicalSku(array $row): string
    {
        return (string)(($row['sku']??'') ?: ($row['formula']??'') ?: ($row['code']??''));
    }

    private static function alias(string $table,int $id): string
    {
        $q=Database::pdo()->prepare('SELECT supplier_sku FROM '.Database::table('material_skus').' WHERE table_name=? AND row_id=?');
        $q->execute([$table,$id]);
        $v=$q->fetchColumn();return $v===false?'':(string)$v;
    }

    public static function validateSku(mixed $value): string
    {
        if(!is_string($value)||!mb_check_encoding($value,'UTF-8')||mb_strlen($value)>120||preg_match('/[\x00-\x1f\x7f]/u',$value))throw new HttpException('Артикул: до 120 символов, без управляющих знаков',422);
        return trim($value);
    }

    private static function saveAlias(string $table,array $row,string $value): void
    {
        $pdo=Database::pdo();$id=(int)$row['id'];$name=Database::table('material_skus');
        if($value===''||$value===self::technicalSku($row)){
            $pdo->prepare("DELETE FROM $name WHERE table_name=? AND row_id=?")->execute([$table,$id]);
            return;
        }
        // Never overwrite another technical code. Aliases are unique within a catalog table.
        foreach(['sku','code','formula'] as $col)if(array_key_exists($col,$row)){
            $q=$pdo->prepare('SELECT id FROM '.Database::table($table)." WHERE `$col`=? AND id<>? LIMIT 1");
            $q->execute([$value,$id]);
            if($q->fetchColumn())throw new HttpException('Артикул уже используется другой позицией этого справочника',409);
        }
        try{
            // UPDATE/INSERT separately: ON DUPLICATE KEY could overwrite a different row's alias.
            $q=$pdo->prepare("SELECT row_id FROM $name WHERE table_name=? AND row_id=?");
            $q->execute([$table,$id]);
            if($q->fetchColumn())$pdo->prepare("UPDATE $name SET supplier_sku=?,updated_at=NOW() WHERE table_name=? AND row_id=?")->execute([$value,$table,$id]);
            else $pdo->prepare("INSERT INTO $name(table_name,row_id,supplier_sku,updated_at) VALUES (?,?,?,NOW())")->execute([$table,$id,$value]);
        }catch(\PDOException $e){
            if((string)$e->getCode()==='23000')throw new HttpException('Артикул уже используется другой позицией этого справочника',409);
            throw $e;
        }
    }

    private static function data(string $table,array $row): array
    {
        $catalog=[];
        if($table==='hw_articles'){
            $q=Database::pdo()->prepare('SELECT name,currency,supplier_id FROM '.Database::table('hw_catalogs').' WHERE id=?');
            $q->execute([(int)$row['catalog_id']]);
            $catalog=$q->fetch() ?: [];
        }
        $fields=array_intersect_key($row,array_flip(self::fields($table)));
        // Привязанный металл ведётся в своём справочнике. Не записываем цену в дочерний артикул.
        if($table==='articles'&&!empty($row['reinf_cat_id'])) unset($fields['price']);
        return ['fields'=>$fields,'sku'=>self::technicalSku($row),'supplier_sku'=>self::alias($table,(int)$row['id']),'unit'=>$row['unit']??(self::rateField($table)?(self::rateField($table)==='price_handle'?'компл.':'шт'):(in_array($table,['glass','mosq_meshes','glass_options'],true)?'м²':(in_array($table,['reinf_catalog','glass_bars','colors'],true)?'м':'компл.'))),
            'base_rate'=>self::rateField($table)!==null,'currency'=>$row['currency']??($catalog['currency']??'KZT'),'catalog'=>$catalog['name']??'',
            'inherited_supplier'=>$catalog['supplier_id']??null,'revision'=>self::revision($table,(int)$row['id'])];
    }

    private static function editor(): void
    {
        Auth::need('catalog');
        Auth::need('cost');
        if ((Auth::user()['role']??'')==='dealer') throw new HttpException('Нет доступа',403);
    }

    public static function show(Request $r,array $p): array
    {
        self::editor();
        return ['data'=>self::data($p['table'],self::requireRow($p['table'],(int)$p['id']))];
    }

    /** Не выдавать даже индекс фотографий закрытых системой/брендом записей. Только метаданные, без содержимого. */
    public static function index(): array
    {
        $pdo=Database::pdo();
        $systems=$catalogs=[];
        if(Licence::restricted()) foreach($pdo->query('SELECT id,code FROM '.Database::table('systems')) as $s) $systems[(int)$s['id']]=$s;
        if(Licence::hwRestricted()) foreach($pdo->query('SELECT id,brand,brand_id FROM '.Database::table('hw_catalogs')) as $h) $catalogs[(int)$h['id']]=$h;
        $out=[];$aliases=[];
        $photos=Database::table('material_photos');$skus=Database::table('material_skus');
        foreach([...array_keys(self::FIELDS),...array_map(fn($k)=>'hardware_rate_'.$k,array_keys(self::RATE_FIELDS))] as $table){
            $extra=self::rateField($table)?',a.brand_id':match($table){'articles'=>',a.system_id','hw_articles'=>',a.catalog_id','hw_items'=>',a.article_id,a.hardware_id','hw_kits'=>',a.brand',default=>''};
            $q=$pdo->prepare('SELECT a.id,p.revision,s.supplier_sku'.$extra.' FROM '.Database::table(self::actualTable($table))." a LEFT JOIN $photos p ON p.row_id=a.id AND p.table_name=? LEFT JOIN $skus s ON s.row_id=a.id AND s.table_name=? WHERE p.row_id IS NOT NULL OR s.row_id IS NOT NULL");
            $q->execute([$table,$table]);
            foreach($q as $row) if(self::allowed($table,$row,$systems[(int)($row['system_id']??0)]??[],$catalogs[(int)($row['catalog_id']??0)]??[])){
                $key=$table.':'.$row['id'];
                if($row['revision'])$out[$key]=$row['revision'];
                if($row['supplier_sku']!==null&&$row['supplier_sku']!=='')$aliases[$key]=$row['supplier_sku'];
            }
        }
        return ['data'=>(object)$out,'aliases'=>(object)$aliases];
    }

    public static function photo(Request $r,array $p): never
    {
        $table=$p['table'];$id=(int)$p['id'];
        self::requireRow($table,$id);
        $q=Database::pdo()->prepare('SELECT mime,image_data,revision FROM '.Database::table('material_photos').' WHERE table_name=? AND row_id=?');
        $q->execute([$table,$id]);$row=$q->fetch();
        if(!$row||!in_array($row['mime'],['image/jpeg','image/png','image/webp'],true)) throw new HttpException('Фото отсутствует',404);
        $bytes=base64_decode($row['image_data'],true);
        if($bytes===false) throw new HttpException('Фото повреждено',404);
        header('Content-Type: '.$row['mime']);
        header('Cache-Control: private, no-store');
        header('X-Content-Type-Options: nosniff');
        header('Content-Security-Policy: default-src \'none\'; sandbox');
        header('Content-Length: '.strlen($bytes));
        echo $bytes;exit;
    }

    /** Доверяем только содержимому, не имени файла / MIME браузера. */
    public static function validatePhoto(mixed $value): ?array
    {
        if($value===null)return null;
        if(!is_string($value)||strlen($value)>1400000)throw new HttpException('Фото должно быть не более 1 МБ',422);
        $bytes=base64_decode($value,true);
        if($bytes===false||strlen($bytes)>1048576)throw new HttpException('Фото должно быть не более 1 МБ',422);
        $info=@getimagesizefromstring($bytes);
        $mime=$info['mime']??'';
        if(!$info||!in_array($mime,['image/jpeg','image/png','image/webp'],true)||$info[0]<1||$info[1]<1||$info[0]>1600||$info[1]>1600)
            throw new HttpException('Нужно изображение JPG, PNG или WebP до 1600×1600',422);
        return [$mime,base64_encode($bytes)];
    }

    public static function save(Request $r,array $p): array
    {
        self::editor();
        $table=$p['table'];$id=(int)$p['id'];$body=$r->json();
        if(!self::fields($table))throw new HttpException('Материал не найден',404);
        $changes=array_diff_key($body,array_flip(['expected','photo','photo_revision','supplier_sku','expected_supplier_sku']));
        if(array_diff(array_keys($changes),self::fields($table)))throw new HttpException('Недопустимое поле карточки',422);
        $hasAlias=array_key_exists('supplier_sku',$body);
        $alias=$hasAlias?self::validateSku($body['supplier_sku']):'';
        $hasPhoto=array_key_exists('photo',$body);
        $image=$hasPhoto?self::validatePhoto($body['photo']):null;
        $pdo=Database::pdo();
        $pdo->beginTransaction();
        try{
            $before=self::requireRow($table,$id,true);
            $fields=self::data($table,$before)['fields'];
            foreach($changes as $key=>$value){
                if(!array_key_exists($key,$fields))throw new HttpException('Это поле настраивается в другом справочнике',422);
                if(!is_array($body['expected']??null)||!array_key_exists($key,$body['expected'])||
                    !self::same($body['expected'][$key],$before[$key],$key==='name'))throw new HttpException('Карточка изменилась. Откройте её заново',409);
                if($key==='name'&&(!is_string($value)||trim($value)===''||mb_strlen(trim($value))>160))throw new HttpException('Укажите название до 160 символов',422);
                if($key==='supplier_id'&&$value!==null){
                    if(!is_numeric($value)||(int)$value<=0||(float)$value!==(float)(int)$value)throw new HttpException('Неверный поставщик',422);
                    $q=$pdo->prepare('SELECT id FROM '.Database::table('suppliers').' WHERE id=?');
                    $q->execute([(int)$value]);if(!$q->fetchColumn())throw new HttpException('Поставщик не найден',422);
                }
                if(str_starts_with($key,'price')||in_array($key,['lam_price','cross_price'],true)){
                    if($key==='lam_price'&&$value===null)continue;
                    if(!is_numeric($value)||!is_finite((float)$value)||(float)$value<0||(float)$value>999999999)throw new HttpException('Укажите корректную неотрицательную цену',422);
                }
            }
            if($hasPhoto&&(!is_string($body['photo_revision']??null)||$body['photo_revision']!==self::revision($table,$id)))
                throw new HttpException('Фото изменилось. Откройте карточку заново',409);
            if($hasAlias){
                $old=self::alias($table,$id);
                if(!is_string($body['expected_supplier_sku']??null)||$body['expected_supplier_sku']!==$old)
                    throw new HttpException('Артикул изменился. Откройте карточку заново',409);
                self::saveAlias($table,$before,$alias);
                if($old!==self::alias($table,$id))Audit::log($table,$id,'sku','Артикул поставщика обновлён');
            }
            // Штатная обработка справочника: синхронизация артикулов и журнал изменения цены/названия.
            if($changes)AdminController::update($r,['table'=>self::actualTable($table),'id'=>$id]);
            if($hasPhoto){
                $name=Database::table('material_photos');
                if($image===null)$pdo->prepare("DELETE FROM $name WHERE table_name=? AND row_id=?")->execute([$table,$id]);
                else $pdo->prepare("INSERT INTO $name (table_name,row_id,mime,image_data,revision,updated_at) VALUES (?,?,?,?,?,NOW()) ON DUPLICATE KEY UPDATE mime=VALUES(mime),image_data=VALUES(image_data),revision=VALUES(revision),updated_at=NOW()")
                    ->execute([$table,$id,$image[0],$image[1],bin2hex(random_bytes(16))]);
                Audit::log($table,$id,'photo',$image===null?'Фото товара удалено':'Фото товара обновлено');
            }
            $data=self::data($table,self::requireRow($table,$id));
            $pdo->commit();
            return ['data'=>$data];
        }catch(\Throwable $e){if($pdo->inTransaction())$pdo->rollBack();throw $e;}
    }

    /** Copy a real catalog product, never the selection rule. New row initially inactive. */
    public static function duplicate(Request $r,array $p): array
    {
        self::editor();
        $table=$p['table'];$id=(int)$p['id'];$body=$r->json();
        $limits=['articles'=>40,'hw_articles'=>80,'hw_kits'=>60,'glass_bars'=>60];
        if(!isset($limits[$table])) throw new HttpException('Эта строка — не самостоятельный товар с артикулом',422);
        $sku=self::validateSku($body['sku']??null);
        $label=$body['name']??null;
        if($sku===''||mb_strlen($sku)>$limits[$table]||!is_string($label)||trim($label)===''||mb_strlen(trim($label))>120)
            throw new HttpException('Укажите новый артикул и название (до 120 символов)',422);
        $pdo=Database::pdo();$pdo->beginTransaction();
        try{
            $row=self::requireRow($table,$id,true);
            if($table==='articles'&&!empty($row['reinf_cat_id']))throw new HttpException('Связанный профиль армирования копируется из каталога металла',422);
            $tn=Database::table($table);$aliases=Database::table('material_skus');$photos=Database::table('material_photos');
            $q=$pdo->prepare("SELECT id FROM $tn WHERE sku=? LIMIT 1");$q->execute([$sku]);
            if($q->fetchColumn())throw new HttpException('Артикул уже существует',409);
            $q=$pdo->prepare("SELECT row_id FROM $aliases WHERE table_name=? AND supplier_sku=? LIMIT 1");$q->execute([$table,$sku]);
            if($q->fetchColumn())throw new HttpException('Артикул уже существует',409);
            // Columns solely from the locked, allowlisted DB table; not request data.
            unset($row['id'],$row['created_at'],$row['updated_at']);
            $row['sku']=$sku;$row['name']=trim($label);$row['active']=0;
            if(isset($row['dealer_sale']))$row['dealer_sale']=0;
            if($table==='articles'){foreach(['reinf_cat_id','reinf_id','ext_code'] as $col)if(array_key_exists($col,$row))$row[$col]=null;}
            $cols=array_keys($row);
            $sql="INSERT INTO $tn (`".implode('`,`',$cols)."`) VALUES (".implode(',',array_fill(0,count($cols),'?')).")";
            $pdo->prepare($sql)->execute(array_values($row));$newId=(int)$pdo->lastInsertId();
            if(($body['copy_photo']??false)===true)$pdo->prepare("INSERT INTO $photos(table_name,row_id,mime,image_data,revision,updated_at) SELECT table_name,?,mime,image_data,?,NOW() FROM $photos WHERE table_name=? AND row_id=?")->execute([$newId,bin2hex(random_bytes(16)),$table,$id]);
            Audit::log($table,$newId,'create','Копия товара '.$id.' · '.$sku.' (неактивна)');
            $pdo->commit();return ['data'=>['id'=>$newId,'sku'=>$sku]];
        }catch(\Throwable $e){if($pdo->inTransaction())$pdo->rollBack();if($e instanceof \PDOException&&(string)$e->getCode()==='23000')throw new HttpException('Артикул уже существует или копия несовместима со справочником',409);throw $e;}
    }

    private static function same(mixed $a,mixed $b,bool $exact=false): bool
    {
        if($a===null||$b===null)return $a===$b;
        if(!is_scalar($a)||!is_scalar($b))return false;
        return (string)$a===(string)$b || (!$exact&&is_numeric($a)&&is_numeric($b)&&(float)$a===(float)$b);
    }
}

