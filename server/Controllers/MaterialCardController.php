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
    private const FIELDS = [
        'articles' => ['name','supplier_id','price','lam_price'],
        'glass' => ['name','supplier_id','price_m2'],
        'hw_articles' => ['name','supplier_id','price'],
        'hw_kits' => ['name','price','price_black'],
    ];

    private static function row(string $table, int $id, bool $lock = false): array
    {
        if (!isset(self::FIELDS[$table]) || $id <= 0) throw new HttpException('Материал не найден', 404);
        $q = Database::pdo()->prepare('SELECT * FROM '.Database::table($table).' WHERE id = ?'.($lock?' FOR UPDATE':''));
        $q->execute([$id]);
        $row = $q->fetch();
        if (!$row) throw new HttpException('Материал не найден', 404);
        return $row;
    }

    private static function allowed(string $table, array $row, ?array $system = null, ?array $catalog = null): bool
    {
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
        return (string)($q->fetchColumn() ?: '');
    }

    private static function data(string $table,array $row): array
    {
        $catalog=[];
        if($table==='hw_articles'){
            $q=Database::pdo()->prepare('SELECT name,currency,supplier_id FROM '.Database::table('hw_catalogs').' WHERE id=?');
            $q->execute([(int)$row['catalog_id']]);
            $catalog=$q->fetch() ?: [];
        }
        $fields=array_intersect_key($row,array_flip(self::FIELDS[$table]));
        // Привязанный металл ведётся в своём справочнике. Не записываем цену в дочерний артикул.
        if($table==='articles'&&!empty($row['reinf_cat_id'])) unset($fields['price']);
        return ['fields'=>$fields,'sku'=>$row['sku']??($row['formula']??''),'unit'=>$row['unit']??($table==='glass'?'м²':'компл.'),
            'currency'=>$row['currency']??($catalog['currency']??'KZT'),'catalog'=>$catalog['name']??'',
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
        $out=[];
        foreach(array_keys(self::FIELDS) as $table){
            $extra=match($table){'articles'=>',a.system_id','hw_articles'=>',a.catalog_id','hw_kits'=>',a.brand',default=>''};
            $q=$pdo->prepare('SELECT p.row_id,p.revision'.$extra.' FROM '.Database::table('material_photos').' p JOIN '.Database::table($table).' a ON a.id=p.row_id WHERE p.table_name=?');
            $q->execute([$table]);
            foreach($q as $row) if(self::allowed($table,$row,$systems[(int)($row['system_id']??0)]??[],$catalogs[(int)($row['catalog_id']??0)]??[]))
                $out[$table.':'.$row['row_id']]=$row['revision'];
        }
        return ['data'=>(object)$out];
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
        if(!isset(self::FIELDS[$table]))throw new HttpException('Материал не найден',404);
        $changes=array_diff_key($body,array_flip(['expected','photo','photo_revision']));
        if(array_diff(array_keys($changes),self::FIELDS[$table]))throw new HttpException('Недопустимое поле карточки',422);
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
                if(str_starts_with($key,'price')||$key==='lam_price'){
                    if($key==='lam_price'&&$value===null)continue;
                    if(!is_numeric($value)||!is_finite((float)$value)||(float)$value<0||(float)$value>999999999)throw new HttpException('Укажите корректную неотрицательную цену',422);
                }
            }
            if($hasPhoto&&(!is_string($body['photo_revision']??null)||$body['photo_revision']!==self::revision($table,$id)))
                throw new HttpException('Фото изменилось. Откройте карточку заново',409);
            // Штатная обработка справочника: синхронизация артикулов и журнал изменения цены/названия.
            if($changes)AdminController::update($r,$p);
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

    private static function same(mixed $a,mixed $b,bool $exact=false): bool
    {
        if($a===null||$b===null)return $a===$b;
        if(!is_scalar($a)||!is_scalar($b))return false;
        return (string)$a===(string)$b || (!$exact&&is_numeric($a)&&is_numeric($b)&&(float)$a===(float)$b);
    }
}
