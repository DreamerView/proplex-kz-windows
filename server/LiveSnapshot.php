<?php
declare(strict_types=1);

namespace App;

/** Независимый снимок без ссылок на базу заказов. Только создание проходит через авторизованный API. */
final class LiveSnapshot
{
    private const LIFE = 30 * 86400;
    private const MAX = 393216;
    private const PACK_MAX = 3145728;
    private const FIELDS = 'format view balcony geometry side scenery facade pose measures width height material kind depth color_in color_out texture_in texture_out core_hex frame_h mullion_h sash_h panel_in panel_out facade_cover_mm sill_depth drip_depth sill drip outer acc handle handle_out hinge_cover seal film in out threshold thresholds frame_bottoms frames facade_bars dims dir mullions connectors size sku angle flip adapter_sku lam adapter axis addons brandMatch holes face on cells type no_hw passive awning bead_out handle_hex path mode cover hw_codes sash light shtulp inner_mullions glass parts x y w h x1 y1 x2 y2 t thickness tint shade look formula slats count offset bars sides rect hex glued v vs hs fz closer hinges o k pull arc locks kn doorFit grip lockKind strike cylinder pz deadbolt bolts mosquito mesh_geo place add frame_w mounts handles cross finish';

    private static function check(mixed $v, int $depth = 0): void
    {
        static $allowed;
        $allowed ??= array_flip(explode(' ', self::FIELDS));
        if (is_array($v)) {
            if ($depth >= 12 || count($v)>2400) throw new HttpException('Слишком сложная модель', 422);
            $list = array_is_list($v);
            foreach ($v as $key => $value) {
                // Публичные подписи разрешены только у корня каждой модели. Остальные строки модели по-прежнему ограничены.
                if ($depth === 0 && in_array($key, ['caption','profile','finish'],true)) {
                    $limit = $key === 'finish' ? 96 : 64;
                    if (!is_string($value) || !preg_match('/^[\pL\pM\pN .,№#_+×()\/·:–—&«»"’\x27-]{1,' . $limit . '}$/uD',$value)) {
                        throw new HttpException('Подпись до 64 знаков. Используйте буквы, цифры и обычные знаки препинания.', 422);
                    }
                    continue;
                }
                if (!$list && !isset($allowed[$key])) throw new HttpException('Недопустимые поля модели', 422);
                if ($key === 'count' && (!is_numeric($value) || abs((float)$value)>200)) throw new HttpException('Проверьте заполнение',422);
                self::check($value, $depth + 1);
            }
        } elseif (is_string($v)) {
            if (strlen($v)>96 || !preg_match('/^[\pL\pN .,#_+×()\/-]*$/uD',$v)) throw new HttpException('Недопустимое значение модели',422);
        } elseif (is_float($v) || is_int($v)) {
            if (!is_finite($v) || abs($v)>100000) throw new HttpException('Проверьте размеры изделия',422);
        }
    }

    private static function dir(): string
    {
        return dirname(__DIR__) . '/storage/live-views';
    }

    private static function file(string $key): string
    {
        return self::dir() . '/' . hash('sha256',$key) . '.dat';
    }

    private static function checkItem(array $data): void
    {
        $g=$data['geometry'] ?? [];
        $v=$data['view'] ?? [];
        if (($data['format'] ?? 0)!==1 || !is_array($g) || !is_array($v)
            || !in_array($v['scenery'] ?? '',['garden','birchPhoto'],true)
            || !in_array($v['side'] ?? '',['in','out'],true)
            || !is_array($v['pose'] ?? null) || count($v['pose'])!==3
            || !is_array($g['cells'] ?? null) || !array_is_list($g['cells']) || count($g['cells'])>300)
            throw new HttpException('Проверьте модель изделия',422);
        foreach (['width','height'] as $dim)
            if (!is_numeric($g[$dim] ?? null) || $g[$dim]<=0 || $g[$dim]>60000) throw new HttpException('Проверьте размеры изделия',422);
        foreach ($g['cells'] as $i=>$cell)
            if (($cell['path'] ?? null)!==(string)$i || !is_string($cell['type'] ?? null)) throw new HttpException('Проверьте створки',422);
        self::check($data);
        if (strlen(json_encode($data,JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG))>self::MAX)
            throw new HttpException('Слишком большая модель для ссылки',413);
    }

    private static function checkPack(array $data): void
    {
        if (($data['format'] ?? null)!==2) { self::checkItem($data); return; }
        $items=$data['items'] ?? null;
        if (array_diff(array_keys($data),['format','items','start']) || !is_array($items) || !array_is_list($items)
            || !is_int($data['start'] ?? null) || !isset($items[$data['start']]))
            throw new HttpException('Проверьте список изделий',422);
        foreach ($items as $item) {
            if (!is_array($item)) throw new HttpException('Проверьте изделие',422);
            self::checkItem($item);
        }
    }

    // Миниатюра хранится рядом с моделью, в JSON и HTML её содержимое не попадает.
    private static function jpeg(mixed $cover): string
    {
        if (!is_string($cover) || strlen($cover)>270000) return '';
        $bytes=base64_decode($cover,true);
        if (!$bytes || !str_ends_with($bytes,"\xff\xd9")) return '';
        $size=@getimagesizefromstring($bytes);
        return $size && $size[2]===IMAGETYPE_JPEG && $size[0]===960 && $size[1]===540 ? $bytes : '';
    }

    public static function create(Request $req): array
    {
        if (!Auth::id()) throw new HttpException('Для создания ссылки войдите в программу',403);
        if (strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json'
            || ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin') !== 'same-origin')
            throw new HttpException('Откройте расчёт на сайте',403);
        if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0)>self::PACK_MAX+270000) throw new HttpException('Заказ слишком большой для ссылки',413);
        $data=$req->json();
        $jpeg=self::jpeg($data['cover'] ?? null);
        unset($data['cover']);
        self::checkPack($data);
        $json=json_encode($data,JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG);
        if (strlen($json)>self::PACK_MAX) throw new HttpException('Заказ слишком большой для ссылки',413);
        $dir=self::dir();
        if (!is_dir($dir) && !@mkdir($dir,0700,true) && !is_dir($dir)) throw new HttpException('Не удалось сохранить вид',503);
        $lock=fopen($dir.'/'.(int)Auth::id().'.lock','c+');
        if (!$lock || !flock($lock,LOCK_EX)) throw new HttpException('Повторите через минуту',503);
        try {
            $recent=array_filter(explode(',',stream_get_contents($lock)),static fn($t)=>(int)$t>time()-3600);
            if (count($recent)>=100) throw new HttpException('Слишком много ссылок за час. Повторите позже',429);
            $recent[]=time();
            rewind($lock);
            ftruncate($lock,0);
            fwrite($lock,implode(',',$recent));
        } finally { fclose($lock); }
        // Устаревшие снимки недоступны сразу по истечении срока. На диске чистим при создании.
        $stamp=$dir.'/clean.lock';
        if ((int)@filemtime($stamp)<time()-3600 && @touch($stamp)) {
            foreach (glob($dir.'/*.dat') ?: [] as $p)
                if (@filemtime($p)<time()-self::LIFE) { @unlink($p.'.jpg'); @unlink($p); }
        }
        $key=bin2hex(random_bytes(20));
        $path=self::file($key);
        if (file_put_contents($path,$json,LOCK_EX)!==strlen($json)) {
            @unlink($path);
            throw new HttpException('Не удалось сохранить вид',503);
        }
        if ($jpeg!=='' && @file_put_contents($path.'.jpg',$jpeg,LOCK_EX)!==strlen($jpeg)) @unlink($path.'.jpg');
        return ['data'=>['path'=>'/window/'.$key,'expires'=>time()+self::LIFE]];
    }

    public static function coverPath(string $key): ?string
    {
        if (!preg_match('/^[a-f0-9]{40}$/D',$key)) return null;
        $path=self::file($key);
        if ((int)@filemtime($path)<=time()-self::LIFE || !is_file($path.'.jpg')) return null;
        return $path.'.jpg';
    }

    // Читает только заранее созданный снимок. Не подключает сессию, конфигурацию или базу.
    public static function read(string $key): ?string
    {
        if (!preg_match('/^[a-f0-9]{40}$/D',$key)) return null;
        $path=self::file($key);
        if ((int)@filemtime($path)<=time()-self::LIFE) return null;
        return @file_get_contents($path) ?: null;
    }
}
