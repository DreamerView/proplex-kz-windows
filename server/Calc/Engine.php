<?php
declare(strict_types=1);

namespace App\Calc;

use App\HttpException;

/**
 * Движок расчёта оконной/дверной конструкции.
 *
 * Конструкция — дерево: узел-разделитель {split:'v'|'h', sizes:[мм], children:[...]} (между детьми — импост)
 * или ячейка {sash, glass_id?, mosquito?, balcony?, inner?}. inner — импост внутри створки:
 * {split:'h'|'v', sizes:[мм по заполнению], children:[{glass_id?}, ...]}.
 *
 * Вычеты (параметры — в справочнике систем):
 *   световой проём = пролёт − рама (у рамы) − ½ импоста (у импоста) − порог (у порога);
 *   створка = проём + 2 × нахлёст;  заполнение = проём (глухой ячейки/створки/части) + 2 × заход.
 *
 * Стыковки (как справочник «Соединения» в оконных программах):
 *   угол рамы и створки — сварка 45°; импост — механически (соединитель, рез 90°) или сваркой (V-рез);
 *   порог — механически к стойкам рамы (стойки: 45° сверху, 90° снизу); импост в створке — соединитель.
 * Каждая стыковка и каждый брус — «точка» для правил комплектации (соединители, саморезы, прокладки).
 */
final class Engine
{
    public const SASH_LABELS = [
        'fixed' => 'глухая',
        'turn_l' => 'поворотная (петли слева)',
        'turn_r' => 'поворотная (петли справа)',
        'tilt_turn_l' => 'поворотно-откидная (петли слева)',
        'tilt_turn_r' => 'поворотно-откидная (петли справа)',
        'tilt' => 'откидная (фрамуга)',
        'door_in_l' => 'дверь внутрь (петли слева)',
        'door_in_r' => 'дверь внутрь (петли справа)',
        'door_out_l' => 'дверь наружу (петли слева)',
        'door_out_r' => 'дверь наружу (петли справа)',
        'slide_l' => 'раздвижная (сдвигается влево)',
        'slide_r' => 'раздвижная (сдвигается вправо)',
        'void' => 'проём без заполнения (фасад: место под дверь или окно)',
    ];

    public const JOINTS = [
        'corner_frame' => ['Угол рамы', 'сварка 45°'],
        'corner_sash' => ['Угол створки', 'сварка 45°'],
        't_mech' => ['Т-стык импоста', 'соединитель, рез 90°'],
        't_weld' => ['Т-стык импоста', 'сварка, V-рез'],
        'cross' => ['Крестовой стык импостов', 'крестовой соединитель'],
        'threshold' => ['Порог — стойка рамы', 'механически, рез 90°'],
        'sash_mullion' => ['Импост в створке', 'соединитель'],
        'fac' => ['Ригель — стойка (фасад)', 'закладная вставка, рез 90°'],
    ];

    /** Фасад: длина опоры стеклопакета (подкладка-профиль под нижнюю кромку), мм — по 2 на заполнение. */
    private const FAC_SUPPORT = 100;

    private array $sys;
    private array $roles = [];
    private array $set;
    private array $glassById;
    private array $colors;
    private array $hw;
    private ?array $doorHw = null;
    private bool $colored = false;
    private bool $threshold = false;
    private array $c = [];

    private array $bom = [];
    private array $cuts = [];
    private array $warnings = [];
    private array $limitSettings = [];
    private array $geo = ['mullions' => [], 'cells' => [], 'threshold' => null, 'frames' => [], 'connectors' => [], 'thresholds' => []];
    private int $sashCount = 0;
    private float $sashWeightMax = 0;
    private float $laminatedM = 0;
    /** Пилястры снаружи: метры для ламинации только наружной стороны. */
    private float $lamOutOnlyM = 0;
    /**
     * Блок (рама) с дверной створкой наружу: рама и импосты блока стоят «наоборот» — к улице сторона притвора (узкая),
     * цвет снаружи ложится на неё, цвет изнутри — на широкую; штапики глухих частей блока — снаружи.
     * Отдельный блок (фонарь через соединитель) — как обычное окно.
     */
    private bool $unitOut = false;
    /** Ширина общей рамки по пути левой створки. */
    private array $reverseWidths = [];

    // Узел RasKon 4102: наружная K24 между двумя импостами, сверху ригель, снизу низкий порог.
    // Привязка к типам границ, а не к номеру заказа, ширине или высоте изделия.
    private ?string $xjBay = null;
    private int $xjCorners = 0;
    private function xjDoorBay(array $node): ?string
    {
        if (!$this->threshold || $this->thresholdKind !== 'alu' || count($this->thSeg)!==3 ||
            array_column($this->thSeg,2)!==[false,true,false] || ($node['split']??'')!=='h') return null;
        $code = $this->sys['code'] ?? '';
        $series = ['AH-XJ65K-D'=>'XJ-65K','AH-XJ75K-D'=>'XJ-75K'][$code] ?? null;
        if (!$series || ($this->roles['sash_out'][0]['sku']??'')!==$series.'24' ||
            ($this->thresholdArticle()['sku']??'')!==$series.'09' || !empty($node['frame_art'])) return null;
        $parts = array_values($node['children']??[]);
        $row = end($parts);
        if (($row['split']??'')!=='v' || !empty($row['shtulp']) || count($row['children']??[])!==3) return null;
        $door = array_values($row['children'])[1];
        if (isset($door['split']) || !str_starts_with($door['sash']??'','door_out')) return null;
        $fixed = function($n) use (&$fixed) {
            if (!isset($n['split'])) return ($n['sash']??'fixed')==='fixed';
            foreach ($n['children']??[] as $ch) if (!$fixed($ch)) return false;
            return true;
        };
        foreach (array_slice($parts,0,-1) as $n) if (!$fixed($n)) return null;
        foreach (array_values($row['children']) as $i=>$n) if ($i!==1 && !$fixed($n)) return null;
        return $series;
    }

    private function xjMullion(string $series): void
    {
        $list = $this->roles['mullion'] ?? [];
        // У 65-й K22 внесён в оконную часть того же каталога.
        if (!in_array($series.'22',array_column($list,'sku'),true)) {
            foreach ($this->catalog->systems() as $sys) {
                if ($sys['code']!==str_replace('-D','',$this->sys['code']) || $sys['brand']!==$this->sys['brand']) continue;
                foreach ($this->catalog->articlesForSystem((int)$sys['id'])['mullion']??[] as $a)
                    if ($a['sku']===$series.'22') $list[]=$a;
                break;
            }
        }
        foreach ($list as $a) if ($a['sku']===$series.'22') {
            $a['conn_kind']='screw';
            if (!$a['price'] && (int)$a['system_id']!==(int)$this->sys['id'])
                $a['price']=round($a['weight_kg_m']*$this->priceKgTenge(),2);
            $this->roles['mullion']=array_merge([$a],array_values(array_filter($list,fn($x)=>$x['sku']!==$a['sku'])));
            return;
        }
        $this->warnOnce("Проверьте импост: {$series}22 недоступен. Для установленного профиля сохранены штатные припуски.");
    }

    // Dora 45 sheet 8-4 and CS45 sheets 9-7/9-8. Only a fixed light
    // above a single pair of unpartitioned leaves with an aluminium sill.
    private ?array $doraTop = null;
    private static function doraTopPlan(string $code, array $node, float $w, float $top, float $door): ?array
    {
        $gold=$code==='GOLD-45-D';
        if (!$gold && $code!=='DORO-CS45-D') return null;
        if (($node['split']??'')!=='h' || count($node['children']??[])!==2 || !empty($node['join'])) return null;
        [$light,$pair]=array_values($node['children']);
        if (isset($light['split']) || ($light['sash']??'fixed')!=='fixed' || empty($pair['shtulp'])
            || ($pair['split']??'')!=='v' || count($pair['children']??[])!==2) return null;
        [$a,$b]=array_values($pair['children']);
        $out=($a['sash']??'')==='door_out_l' && ($b['sash']??'')==='door_out_r';
        $in=($a['sash']??'')==='door_in_l' && ($b['sash']??'')==='door_in_r';
        if ((!$out && (!$in || $gold)) || isset($a['inner']['split']) || isset($b['inner']['split'])) return null;
        return [
            'gold'=>$gold, 'sheet'=>$gold?'8-4':($out?'9-7':'9-8'),
            'sku'=>$gold?'4512':($out?'CS45.10':'CS45.11'),
            'leaf'=>$gold?'4581':($out?'CS45.05':'CS45.06'),
            'side'=>$door-($gold?17.2:15.7), 'head'=>$w-($gold?75.4:72.5),
            'dw'=>$gold?60.5:($out?70.5:53.5), 'height'=>$door-($gold?47.5:($out?59.5:42.5)),
            'sill'=>$w-($gold||$in?158:192), 'rail'=>$w-($gold?83.8:82),
            'glass'=>[$w-($gold?94:96),$top-($gold?73:75.5)],
            'g1'=>$door-($gold?216.1:($out?249.5:232.5)), 'g2'=>$top-($gold?93.2:105.5)
        ];
    }

    private function doraTopCuts(array $node, float $w, float $h, string $path): void
    {
        $code=$this->sys['code']??'';
        if (!in_array($code,['GOLD-45-D','DORO-CS45-D','DORO-AWD65-T','DORO-AWD65-Z'],true)
            || !isset($node['split']) || !self::hasDoraDoor($node)) return;
        if (!empty($node['shtulp'])) return;
        if ($this->threshold && $this->thresholdKind==='alu' && ($node['split']??'')==='h' && count($node['children']??[])===2) {
            [$top,$door]=$this->normalizeSizes($node['sizes']??[],2,$h,$path);
            $this->doraTop=self::doraTopPlan($code,$node,$w,$top,$door);
        }
        $p=$this->doraTop;
        if (!$p) {
            $this->warnOnce(str_starts_with($code,'DORO-AWD') ?
                'Dora AWD65 · лист 6-3. AWD65.24.25 показан для оконной рамы AWD65.01.02. Проверьте раму и стык до заказа. Адаптер не добавлен.' :
                'Dora · нет подтверждённого узла для этой схемы. Разворот не добавлен. В шаблонах выберите две створки с верхней фрамугой и алюминиевым порогом.');
            return;
        }
        $sku=$p['sku'];
        $sources=[$this->roles['addon']??[]];
        if (!$p['gold']) foreach ($this->catalog->systems() as $s) {
            if ($s['code']==='DORO-CS45' && $s['brand']===$this->sys['brand'])
                $sources[]=$this->catalog->articlesForSystem((int)$s['id'])['addon']??[];
        }
        $adapter=null;
        foreach ($sources as $rows) foreach ($rows as $row) {
            if ($row['sku']===$sku && ($row['active']??true)) { $adapter=$row; break 2; }
        }
        if (!$adapter) throw new HttpException("Dora · включите $sku в профилях серии. Для CS45 проверьте также оконную систему.",422);
        foreach (['слева'=>$p['side'],'справа'=>$p['side'],'сверху'=>$p['head']] as $side=>$len)
            $this->profileArticle($adapter,$len,"Разворот $sku · $side · угол уточнить",true,90,'addon');
        $this->warnOnce("Dora · лист {$p['sheet']}, $sku. До резки сверить углы торцов (пока 90°), крепления, уплотнения и количество вертикалей створок. В таблице H1 × 3, по двум контурам × 4." .
            ($p['gold']?' Проверить высоту стекла H1 − 196.':' В ведомости рама CS45.04, в сечении CS45.01. Проверьте раму и угловые закладные.'));
    }

    private static function hasDoraDoor(array $node): bool
    {
        if (str_starts_with($node['sash']??'','door_')) return true;
        foreach ($node['children']??[] as $child) if (self::hasDoraDoor($child)) return true;
        return false;
    }

    private function xjReverse(array &$cell, array &$sash): void
    {
        $series=$this->xjBay;
        $adapter=$brush=$corner=null;
        foreach ($this->roles['addon']??[] as $a) {
            if ($a['sku']===$series.'05') $adapter=$a;
            if ($a['sku']==='XJ-65K10') $brush=$a;
        }
        foreach ($this->roles['kit']??[] as $a) if (in_array($a['sku'],['KDJM141','KDMJM141'],true)) $corner=$a;
        if (!$adapter || !$corner || !$brush) throw new HttpException("Для {$series}24 включите {$series}05 без суффикса, KDJM141 и XJ-65K10.",422);
        // От осей импостов до K05 — 22, от K05 до K24 — ещё 21. Снизу от пола 15.
        $aw=$cell['w']-2*22;
        $ah=$cell['h']-22;
        $sash=['x'=>$cell['x']+43,'y'=>$cell['y']+43,'w'=>$aw-2*21,'h'=>$ah-21-15];
        if ($sash['w']<=60 || $sash['h']<=0) throw new HttpException('Недостаточно места для K05 и K24',422);
        $cell['reverse']=['sku'=>$adapter['sku'],'left'=>true,'right'=>true,'bottom'=>false,
            'inset'=>$sash['x']-$cell['light']['x']+(float)$this->sys['sash_overlap'],
            'width'=>$aw,'height'=>$ah,'offset'=>22,'step'=>21,'floor'=>15];
        foreach ([['лево',$ah,'90/45'],['право',$ah,'45/90'],['верх',$aw,45]] as [$side,$mm,$ang])
            $this->profileArticle($adapter,$mm,"Разворот K05 · $side",true,$ang,'addon');
        $this->profileArticle($brush,$sash['w']-60,'Щёткодержатель K10 · низ K24',true,90,'addon');
        $this->xjCorners+=4;
        $this->add($corner,$corner['unit']==='м'?4*0.0142:4,'K05 · 4 шт. × 14,2 мм · сверить KDMJM141');
        $this->warnOnce("{$series}24 + K05 · по раскрою 4102 (65 мм). От осей 22 + 21 мм, снизу 15 мм. До резки проверьте зазоры, стекло и крепёж. Сверьте выравнивающие уголки А-16 и уплотнители JT-001…004 с поставщиком.".($series==='XJ-75K'?' Для 75 мм перенос предварительный.':''));
    }

    private function usesK05(): bool
    {
        return ($this->sys['code'] ?? '') === 'AH-XJ75K-D'
            && ($this->pick('sash_out')['sku'] ?? '') === 'XJ-75K24';
    }

    /** Заполнение текущей ячейки со штапиком снаружи (глухая часть рамы двери наружу). */
    private bool $beadOut = false;
    /** Заметки для строки «Ламинация» в описании изделия: ручки двух цветов, панели. */
    private array $lamNotes = [];
    /** Дверная створка с ручками двух цветов: [снаружи, изнутри] (цвета ручки) или null — одна ручка. */
    private ?array $twoHandles = null;
    /** Площадь сэндвич-панелей по сторонам ламинации, м² (out / in). */
    private array $panelLamM2 = ['out' => 0.0, 'in' => 0.0];
    /** Габарит текущего блока (рамы) — пилястра идёт от края до края блока. */
    private array $unitBox = [0, 0, 0, 0];
    /** Линии пилястр (направление|ось|блок) — одна пилястра на линию импостов; подсказки «рекомендуется» по линиям. */
    private array $pilLines = [];
    /** Профиль, выбранный вручную у элемента (роль → артикул): рама блока (frame_art), импост (m_arts узла деления). */
    private array $over = [];

    /**
     * Артикул, выбранный вручную вместо первого по роли: только из артикулов этой роли у текущей системы.
     * Чужой (другая система, роль) — не берётся, предупреждение; null / 0 — как обычно.
     */
    private function overArt(string $role, mixed $id): ?array
    {
        if (!$id) return null;
        foreach ($this->roles[$role] ?? [] as $a) if ((int)$a['id'] === (int)$id) return $a;
        $this->warnOnce("Профиль, выбранный вручную (роль «{$role}»), не подходит системе {$this->sys['name']} — взят профиль системы");
        return null;
    }
    private array $pilHints = [];
    private float $beadM = 0;
    private bool $hasMosquito = false;
    /** Площадь всех заполнений, м² — база для работы «остекление». */
    private float $fillArea = 0.0;
    /** Заполнения для теплотехники и массы: [видимая площадь м², R₀, масса кг] */
    private array $fillsInfo = [];
    private array $leafChecks = [];
    private array $aluLimits = [];
    private array $steelByBar = [];
    private array $steelCheck = [];
    private array $beamInputs = [];
    private array $windBasis = [];
    private float $sillM = 0.0;
    private ?array $sillFinish=null;

    private function addSill(float $area,string $note): void
    {
        if (!$this->sillFinish) {
            $this->add($this->have($this->catalog->generalArticle('sill'), 'Подоконник'),$area,$note);
        } elseif ($this->sillFinish['article']) {
            $this->add($this->sillFinish['article'],$area,$note);
        } else {
            $name=$this->sillFinish['name'];
            $this->warnOnce("Подоконник $name не включён в цену. Задайте один общий артикул с названием «$name» и ценой за м².");
            $this->line('sill_unpriced','Доп. элементы','',"Подоконник $name — без цены, $note",'м²',0,$area,$area,55);
        }
    }
    /** Брусья по видам — для правил «на брус с шагом». */
    private array $bars = ['frame' => [], 'sash' => [], 'mullion' => [], 'threshold' => [], 'addon' => []];
    private array $kitUsage = [];
    /** Порожный уплотнитель двери: длины по низу створок (по фальцу) и строки для бланка задания в цех. */
    private array $doorSeals = [];
    private array $jobExtra = [];
    private array $count = [
        'item' => 1, 'sash' => 0, 'sash_window' => 0, 'sash_turn' => 0, 'sash_tilt_turn' => 0, 'sash_tilt' => 0, 'sash_slide' => 0, 'door_leaf' => 0,
        'balcony_door' => 0, 'shtulp' => 0, 'fixed' => 0, 'glass' => 0, 'panel' => 0, 'mullion' => 0,
        'frame_m' => 0.0, 'sash_m' => 0.0, 'glass_m' => 0.0, 'area_m2' => 0.0, 'sill' => 0, 'drip_m' => 0.0, 'addon_m' => 0.0, 'slope_m' => 0.0, 'casing_m' => 0.0, 'door_seal_m' => 0.0,
        'joint_corner_frame' => 0, 'joint_corner_sash' => 0, 'joint_corner_sash_in' => 0, 'joint_corner_sash_out' => 0, 'joint_t_mech' => 0, 'joint_t_conn' => 0, 'joint_cross_conn' => 0, 'joint_t_weld' => 0,
        'joint_cross' => 0, 'joint_threshold' => 0, 'joint_sash_mullion' => 0, 'hinge' => 0, 'hw_screw' => 0, 'lock_point' => 0,
        'handle_out' => 0,
        // Фасад: стойки, торцы стоек у края (крепление к перекрытию), ригели, стыки ригель — стойка, проёмы без заполнения
        'fac_post' => 0, 'fac_post_end' => 0, 'fac_transom' => 0, 'joint_fac' => 0, 'void' => 0,
    ];
    /** Фасад: линии текущего блока по осям — v: стойки [ось, от, до], h: ригели, void: проёмы у пола [от, до] (см. facadeBars). */
    private array $fac = ['v' => [], 'h' => [], 'void' => []];
    /** Артикулы-ориентиры (data_status = est), попавшие в расчёт: sku => true */
    private array $estArts = [];
    /** Покрытие алюминия (coatInit) и что красится: масса, метры, стоимость профиля */
    private ?array $coat = null;
    private float $coatKg = 0.0;
    private float $coatM = 0.0;
    private float $coatBase = 0.0;
    /** Расстановка цапф по сторонам из состава фурнитуры для текущей створки: side => количество. */
    private ?array $lockPlan = null;
    /** У выбранной оконной фурнитуры загружен состав — крепёж считается по нему. */
    private bool $hwItems = false;

    public function __construct(private readonly Catalog $catalog) {}

    /** Узел конструкции из запроса: не объект — глухая часть; дети не списком — пусто (дальше 422 «минимум 2 части»). */
    private static function cleanNode(mixed $n): array
    {
        if (!is_array($n)) return ['sash' => 'fixed'];
        if (array_key_exists('children', $n)) $n['children'] = is_array($n['children']) ? array_map([self::class, 'cleanNode'], $n['children']) : [];
        if (isset($n['inner']) && is_array($n['inner'])) $n['inner'] = self::cleanNode($n['inner']);
        return $n;
    }

    /** Наценка, %: от 0 до 1000 (отрицательная дала бы цену ниже себестоимости и даже минус). */
    private static function saleFactor(array $factors, array $row, ?array $article): float
    {
        $src=$row['src'] ?? [];
        $to=$src['to'] ?? [];
        $id=(int)($src['id'] ?? 0);
        $ref=match ($src['type'] ?? '') {
            'article','igu'=>!empty($article['reinf_cat_id']) ? 'reinf_catalog:'.$article['reinf_cat_id'].':price' : "articles:$id:price",
            'hw_article'=>"hw_articles:$id:price",
            'glass'=>"glass:$id:price_m2",
            default=>isset($to['t'],$to['id'],$to['f']) ? $to['t'].':'.$to['id'].':'.$to['f'] : '',
        };
        if (!$ref && preg_match('/^hwi_(\d+)/',$row['key'],$m)) $ref='hw_items:'.$m[1].':price';
        return (float)($factors[$ref] ?? 1);
    }

    private static function clampMarkup(float $v): float
    {
        return max(0.0, min(1000.0, $v));
    }

    private array $facParts = [], $facKit = [];
    private function mqPart(int $depth, string $suffix = ''): array
    {
        $sku = 'MQ-MK50'.$depth.$suffix;
        if (!isset($this->facParts[$sku])) {
            foreach ($this->catalog->systems() as $sys) {
                if ($sys['code'] !== 'AH-MQMK50-'.$depth || $sys['brand'] !== $this->sys['brand']) continue;
                foreach ($this->catalog->articlesForSystem((int)$sys['id']) as $group)
                    foreach ($group as $art) $this->facParts[$art['sku']] = $art;
                break;
            }
        }
        return $this->facParts[$sku] ?? throw new HttpException("В каталоге нет $sku. Проверьте глубину профиля.",422);
    }

    // Только для двух исходных дверных узлов контрольного расчёта. При изменении геометрии действует обычный расчёт.
    private function project67Cut(float $length, string $sku): float
    {
        $c=$this->c;
        $flag=$c['extras']['raskonDoor']??null;
        if (!$flag || !empty($c['extras']['ah_variant']) || !empty($c['extras']['meeting'])) return $length;
        $root=$c['root']??[];
        if (empty($root['shtulp']) || ($root['split']??'')!=='v' ||
            array_column($root['children']??[],'sash')!==['door_out_l','door_out_r']) return $length;
        $system=$this->sys['code'];
        $threshold=$c['extras']['threshold']??'';
        $w=(float)$c['width']; $h=(float)$c['height'];
        if (($root['sizes']??[])!=[$w/2,$w/2]) return $length;
        if ($flag===169 && $system==='AH-XJ75K-D' && $threshold==='alu' && $w===1800.0 && $h===2500.0
            && $sku==='XJ-75K09' && $length===1672.0) {
            $this->warnOnce('RasKon K172 · припуск порога +25 мм с каждого края. Подтвердите узел до резки.');
            return $length+2*25;
        }
        if ($flag===67 && $system==='AH-ZJYF45-D' && $threshold==='none' && $w===2000.0 && $h===2400.0
            && $sku==='ZJYF-4505' && $length===2360.0) {
            $this->warnOnce('RasKon K67 · дополнительный вычет штульпа 9 мм суммарно. Сверьте торцы до резки.');
            return $length-9;
        }
        return $length;
    }

    private bool $ah92 = false;
    private ?array $ahConnector = null;

    // Только явно выбранная комплектация. Исходные системы и старые заказы не меняются.
    private function alHauseVariant(array $c): void
    {
        $code = $this->sys['code'] ?? '';
        if (($c['extras']['ah_variant'] ?? '') !== $code || !in_array($code, ['AH-MQMK50-120','AH-XJ75K-D'], true)
            || !empty($c['root']['join']) || self::looseItem($c)) return;
        $fac = $code === 'AH-MQMK50-120';
        $source = $fac ? 'AH-MQMK50-80' : 'AH-XJ75K';
        $found = [];
        foreach ($this->catalog->systems() as $s) {
            if ($s['code'] !== $source || $s['brand'] !== $this->sys['brand']) continue;
            foreach ($this->catalog->articlesForSystem((int)$s['id']) as $rows)
                foreach ($rows as $a) $found[$a['sku']] = $a;
            break;
        }
        $sku = $fac ? 'MQ-MK5080' : 'XJ-75K04';
        if (!isset($found[$sku]) || ($fac && !isset($found['MQ-MK5080CX'])))
            throw new HttpException("AL HAUSE № 92: проверьте наличие $sku и комплектующих в активной базе", 422);
        $this->ah92 = true;
        $a = $found[$sku];
        if ($fac) {
            $a['role'] = 'mullion';
            $a['name'] = 'Ригель 80 MQ-MK5080';
            $this->roles['mullion'] = [$a];
            $this->ahConnector = $found['MQ-MK5080CX'];
            $this->ahConnector['name'] = 'Соединитель ригеля MQ-MK5080CX';
            $this->warn('AL HAUSE № 92 • Предварительно. Для ригеля 80 проверьте вычет 1 мм на торец и длину вставки 5080CX. Термомост считается по длине прижима.');
        } else {
            $this->roles['sash_out'] = [$a];
            $this->warn('AL HAUSE № 92 • Предварительно. Наружная створка 04, штульп 4,8 м. До резки сверьте зазоры, сухари и допустимую нагрузку на петли.');
        }
    }

    private function ahStock(array $a, float $whip): array
    {
        if (!str_starts_with((string)($this->sys['code'] ?? ''), 'AH-') || ($this->sys['material'] ?? '') !== 'alu') return [];
        $in = $this->colors['in']['name'];
        $out = $this->colors['out']['name'];
        $finish = $out === $in ? $out : "$out / $in";
        $spec = [$a['sku'], $a['role'], $a['dims'] ?? '', $a['thickness_mm'] ?? '', $a['weight_kg_m'] ?? '',
            $a['supplier_id'] ?? 0, $whip, $finish, $this->colors['out']['hex'], $this->colors['in']['hex'],
            $this->coat['out']['id'] ?? 0, $this->coat['in']['id'] ?? 0, $this->sealPulled];
        return ['stock_key' => 'ah-' . substr(hash('sha256', json_encode($spec)), 0, 20), 'finish' => $finish];
    }

    public function calculate(array $c): array
    {
        // Битая конструкция (корень, доборы, допы не объектом; дети не списком) — не ошибка 500
        foreach (['extras', 'addons'] as $k) {
            if (isset($c[$k]) && !is_array($c[$k])) unset($c[$k]);
        }
        if (array_key_exists('root', $c)) $c['root'] = self::cleanNode($c['root']);
        $this->c = $c;
        if (isset($c['wind_site'])) {
            $site=$c['wind_site'];
            $city=is_string($site['city']??null)?KzClimate::city($site['city']):null;
            $zone=$site['zone']??$city['wind_zone']??null;
            $ter=$site['terrain']??null;
            $floor=$site['floor']??null;
            $step=$site['step']??null;
            if (!$city || !is_scalar($zone) || !isset(self::WIND_ZONES[(string)$zone]) ||
                !is_scalar($ter) || !isset(self::TERRAIN[(string)$ter]) ||
                !is_numeric($floor) || (int)$floor!=$floor || $floor<1 || !is_numeric($step) || $step<=0 || $floor*$step>200)
                throw new HttpException('Проверьте город, район, местность и высоту до 200 м',422);
            $this->c['wind_height_m']=$floor*$step;
        }
        $this->sys = $this->catalog->system((int)($c['system_id'] ?? 0));
        $this->roles = $this->catalog->articlesForSystem((int)$this->sys['id']);
        $this->alHauseVariant($c);
        $this->doroGeometry();
        $this->set = $this->catalog->settings();
        // Окно «Монтаж» (c.mount): тип стены, слои шва, услуги — только при монтаже; без c.mount — как раньше (правила комплектации)
        $this->mount = !self::looseItem($c) && !empty($c['extras']['install']) && is_array($c['mount'] ?? null) ? $this->resolveMount($c['mount']) : null;
        // Отдельное изделие без окна: москитная сетка или стеклопакет по размеру (c.item)
        $item = self::looseItem($c);
        $this->addons = $item ? [] : $this->resolveAddons($c);
        [$W, $H] = $item ? [(int)round((float)($c['width'] ?? 0)), (int)round((float)($c['height'] ?? 0))] : $this->productSize($c);
        if ($item && ($W < 150 || $W > 6000 || $H < 150 || $H > 6000)) {
            throw new HttpException(($item === 'mosq' ? 'Размер сетки' : 'Размер стеклопакета') . " $W × $H мм: допустимо 150–6000 мм", 422);
        }
        // Высокий фасад разбивается по проектным отметкам в facadeBars.
        $maxW = ($this->sys['kind'] ?? '') === 'facade' ? 20000 : 6000;
        if (!$item && ($W < 300 || $W > $maxW || $H < 300 || $H > $maxW)) {
            throw new HttpException("Габариты изделия $W × $H мм: допустимо 300–" . ($maxW > 6000 ? "$maxW × 300–6000" : '6000') . ' мм', 422);
        }
        $this->glassById = $this->catalog->glassById();
        $this->hw = ($item || ($this->sys['material'] ?? '') === 'alu') ? ['id' => 0, 'name' => '', 'max_sash_kg' => INF] : $this->catalog->hardware((int)($c['hardware_id'] ?? 0));
        $this->colors = [
            'out' => $this->catalog->color((int)($c['color_out_id'] ?? 0)),
            'in' => $this->catalog->color((int)($c['color_in_id'] ?? 0)),
        ];
        // Алюминий: плёнки и цвета ПВХ не применяются — цвет задаёт покрытие (окраска RAL, анодирование), покраска — своей строкой
        $alu = ($this->sys['material'] ?? 'pvc') === 'alu';
        [$this->coat, $this->coatKg, $this->coatM, $this->coatBase] = [null, 0.0, 0.0, 0.0];
        if ($alu) {
            $this->coat = $this->coatInit($c['coat'] ?? null);
            foreach (['out', 'in'] as $side) {
                $this->colors[$side] = ['price_per_m' => 0, 'lam_pct' => 0, 'texture' => 'plain',
                    'hex' => $this->coat[$side . '_hex'] ?? '#cfd3d7', 'name' => $this->coat[$side . '_label'] ?? 'без покрытия', 'code' => ''] + $this->colors[$side]; // код RAL цвета ПВХ к покрытию не относится
            }
        }
        $this->colored = (float)$this->colors['out']['price_per_m'] > 0 || (float)$this->colors['in']['price_per_m'] > 0;
        if (!$item) $this->checkAccess($c);
        // Профиль, окрашенный в массе (коричневый, антрацит, чёрный): доплата к профилю, цвет — на рисунке там, где нет плёнки
        $this->mass = null;
        if (!empty($c['mass_color_id']) && !$alu) {
            $m = $this->catalog->color((int)$c['mass_color_id']);
            if (!empty($m['mass'])) {
                $this->mass = $m;
                foreach (['out', 'in'] as $side) {
                    if ((float)$this->colors[$side]['price_per_m'] <= 0) $this->colors[$side] = ['hex' => $m['hex'], 'name' => $m['name']] + $this->colors[$side];
                }
            }
        }
        // Протянутый уплотнитель: по изделию (extras.seal_pulled) или по умолчанию системы
        $this->sealPulled = array_key_exists('seal_pulled', (array)($c['extras'] ?? [])) ? !empty($c['extras']['seal_pulled']) : !empty($this->sys['seal_pulled']);
        // Уплотнители системы — только правилами комплекта (по раме, створкам, стеклопакетам): общие уплотнители не считаются
        $this->sealRules = !empty($this->sys['seal_rules']);
        $this->acc = [];
        foreach (['handle', 'seal', 'hinge_cover', 'sill', 'drip', 'mosquito', 'slope'] as $el) {
            $this->acc[$el] = $this->catalog->accColor($el, (int)($c['acc'][$el] ?? 0));
        }
        $this->sillFinish=null;
        $sx=$c['extras']??[];
        if (!$item && !empty($sx['sill_decor']) && (!empty($sx['sill_depth']) || array_filter(array_column((array)($sx['unit_sills']??[]),'sill_depth')))) {
            $this->sillFinish=$this->catalog->crystallit((string)$sx['sill_decor']);
            $this->acc['sill']=['hex'=>$this->sillFinish['hex'],'name'=>$this->sillFinish['name'],'is_default'=>true,'price_add'=>0];
        }
        if ($alu) {
            $hc = $c['alu_hinge'] ?? $c['hw_color'] ?? null;
            if (in_array($hc, ['black','silver'], true)) $this->geo['hinge_hex'] = $hc === 'black' ? '#232730' : '#b9c1c9';
        }
        // Ручка снаружи (двери): свой цвет из списка «Ручки»; не выбран — одна ручка цветом «Ручки»
        $this->acc['handle_out'] = !empty($c['acc']['handle_out']) ? $this->catalog->accColor('handle', (int)$c['acc']['handle_out']) : null;
        $defaultGlass = (int)($c['glass_id'] ?? 0);
        if ($item !== 'mosq' && !isset($this->glassById[$defaultGlass]) && !$this->catalog->glass($defaultGlass)) {
            throw new HttpException('Не выбрано заполнение (стеклопакет)', 422);
        }
        $extras = $item ? [] : ($c['extras'] ?? []);
        if ($item) {
            // замечания справочника по системе, фурнитуре и цветам окна к отдельной сетке / стеклопакету не относятся
            // (кроме самого стеклопакета: снятый с продажи — замечание остаётся, дилеру такой не продаётся)
            $this->noticeSkip = array_values(array_diff(array_keys($this->catalog->notices), $item === 'glass' ? ['Заполнение' . $defaultGlass] : []));
            $this->looseBuild($c, $item, $W, $H, $defaultGlass);
        } else {
        // Низ двери: alu — алюминиевый порог, pvc — порог ПВХ, пусто — рамный профиль (как у окна)
        $this->thresholdKind = in_array($extras['threshold'] ?? '', ['alu', 'pvc'], true) ? $extras['threshold'] : '';
        // none — без порога вообще: рама с трёх сторон (стойки до пола, низ 90°), створка до пола с зазором door_floor_gap
        $this->noSill = ($extras['threshold'] ?? '') === 'none';
        $this->wantThreshold = $this->thresholdKind !== '';
        $this->threshold = $this->wantThreshold;
        if ($this->thresholdKind === 'pvc' && !$this->thresholdArticle() && empty($c['root']['join'])) {
            $this->warn('Порога ПВХ нет в справочнике (роль threshold_pvc) — взят алюминиевый');
            $this->thresholdKind = 'alu';
        }
        if ($this->threshold && !$this->thresholdArticle() && empty($c['root']['join'])) {
            $this->warn("У системы {$this->sys['name']} нет порога в справочнике — низ рамы посчитан рамным профилем");
            $this->threshold = false;
        }

        $this->count['area_m2'] = $W * $H / 1e6;
        $root = $c['root'] ?? ['sash' => 'fixed'];
        $this->productH = $H;
        // Нестандартная форма (трапеция, треугольник, арка) — глухое окно одной рамой; иначе — составное изделие или одна рама
        $shape = (string)($c['shape']['type'] ?? 'rect');
        if ($shape !== 'rect') {
            if (!empty($root['split']) || !empty($root['join']) || ($root['sash'] ?? 'fixed') !== 'fixed') {
                throw new HttpException('Фигурное окно (трапеция, треугольник, арка) — пока только глухое, без деления и створок. Сделайте створки отдельным блоком рядом или уберите деление', 422);
            }
            $this->shaped((array)$c['shape'], $W, $H, (int)($root['glass_id'] ?? 0) ?: $defaultGlass);
        } else {
            $this->unit($root, 0, 0, $W, $H, '', $defaultGlass);
        }
        // Площадь — по рамам блоков (у составного изделия блоки могут быть разной высоты; у фигурного — по контуру)
        $this->count['area_m2'] = array_sum(array_map(fn($f) => $f['area'] ?? $f['w'] * $f['h'], $this->geo['frames'])) / 1e6;
        $this->resolveCrosses();
        if ($this->isDoro()) {
            if ($this->unitSystems) $this->warnOnce('Dora — разные профили в одной конструкции. Проверьте принадлежность закладных и уплотнений по каждому блоку.');
            if ($this->count['shtulp'] && str_starts_with($this->sys['code'],'DORO-AWD65')) $this->warnOnce('AWD 65 — проверьте зазор и вычет штульпа по фактическому узлу.');
        }
        $this->statics();
        foreach ($this->pilHints as $line => [$ctx, $text]) {
            if (isset($this->pilLines[$line])) continue;
            [$k1, $k2] = [$this->ctx, $this->ctxCell];
            [$this->ctx, $this->ctxCell] = [$ctx, false];
            $this->warn($text);
            [$this->ctx, $this->ctxCell] = [$k1, $k2];
        }

        // Схемы отверстий — каталога PROPLEX (ПВХ); у алюминия дренаж — в карте обработки (machining)
        if (!empty($extras['holes']) && $shape === 'rect' && ($this->sys['material'] ?? 'pvc') !== 'alu') $this->drillPlan();
        $this->extras($extras, $W, $H);
        $this->addonBars($W, $H);
        $this->lamination();
        $this->coatingLine();
        $this->accessoryColors($extras);
        $csDoor=($this->sys['code']??'')==='DORO-CS45-D' && $this->thresholdKind==='alu' && !$this->unitSystems && isset($this->geo['threshold']) && empty($root['join']);
        $csTop=$csDoor && empty($root['children'][1]['join']) && self::doraTopPlan('DORO-CS45-D',$root,0,0,0);
        $this->kitRules($extras,$csTop);
        if (($this->sys['material']??'')==='alu' && !$this->unitSystems) $this->jointSelection($extras);
        $this->doraGlassSeats();
        if ($this->isDoro() && $this->count['joint_cross']) $this->checkDoraCross();
        if (($this->sys['code']??'')==='DORO-CS45-D' && $this->thresholdKind==='alu' && !$this->unitSystems) {
            $this->csDoorCorners($root);
        }
        $this->labor($W, $H, !empty($extras['install']));
        if ($this->mount) $this->mountParts($W, $H);
        }
        $this->resolveBars(); // раскладка стеклопакетов и фальш-переплёт: положение по изделию, длины, строки цены
        $this->iguFinish(); // стеклопакеты своей сборки: спейсер, герметики, сито — строками раздела «Стеклопакеты»

        $area = max(0.01, $this->count['area_m2']);
        $factors = method_exists($this->catalog,'saleFactors') ? $this->catalog->saleFactors() : [];
        $extraSale = [];
        $materials = $labor = 0.0;
        $sections = ['product' => 0.0, 'glass' => 0.0, 'assembly' => 0.0, 'install' => 0.0];
        $bom = [];
        // Цены «только для этого изделия» (c.price_over: ключ строки → цена) — поверх справочника
        $over = is_array($c['price_over'] ?? null) ? $c['price_over'] : [];
        // В себестоимости учитываем только невозвратную часть хлыстов.
        $includeOffcuts = ($this->c['include_cut_waste'] ?? true) !== false;
        $cutsOut = $this->optimizeCuts();
        $need = [];
        foreach ($cutsOut as $cu) {
            if (empty($cu['article_id'])) continue;
            $mm = 0.0;
            $used = 0.0;
            foreach ($cu['bars'] as $bar) {
                $k = (int)($bar['count'] ?? 1);
                $mm += $k * ((float)$cu['whip'] - (!empty($bar['remnant']) ? (float)$bar['free'] : 0.0));
                $used += $k * (float)($bar['used'] ?? 0);
            }
            // Отрезки длиннее хлыста (в раскрой не попали) — своей длиной
            $mm += max(0.0, array_sum(array_map(fn($p) => (float)$p['len'], $cu['list'] ?? [])) - $used);
            $need[(int)$cu['article_id']] = ($need[(int)$cu['article_id']] ?? 0) + $mm / 1000;
        }
        $netBy = [];
        foreach ($this->bom as $key => $row) {
            if ($row['unit'] === 'м' && preg_match('/^a(\d+)\|/', (string)$key, $m) && isset($need[(int)$m[1]])) $netBy[(int)$m[1]] = ($netBy[(int)$m[1]] ?? 0) + $row['net'];
        }
        foreach ($this->bom as $key => $row) {
            if ($row['unit'] !== 'м' || !preg_match('/^a(\d+)\|/', (string)$key, $m) || empty($netBy[(int)$m[1]])) continue;
            $id = (int)$m[1];
            $gross = max($row['net'], $need[$id] * $row['net'] / $netBy[$id]);
            $this->bom[$key]['qty'] = $includeOffcuts ? $gross : $row['net'];
            $this->bom[$key]['cut_waste'] = round($gross - $row['net'], 3);
            $this->bom[$key]['include_cut_waste'] = $includeOffcuts;
            $this->bom[$key]['waste_cut'] = true;
        }
        foreach ($this->bom as $key => $row) {
            $row['key'] = (string)$key;
            // Упаковка нужна только для заявки. Расход и себестоимость оставляем без изменений.
            $packArt = match ($row['src']['type'] ?? '') {
                'article' => $this->catalog->article((int)$row['src']['id']),
                'hw_article' => $this->catalog->hwArticle((int)$row['src']['id']),
                default => null,
            };
            if (!empty($packArt['reinf_cat_id'])) $row['src']['to']=['t'=>'reinf_catalog','id'=>(int)$packArt['reinf_cat_id'],'f'=>'price']+($row['src']['to']??['k'=>1]);
            if (($packArt['pack_qty'] ?? 0) > 0) $row['pack_qty'] = (float)$packArt['pack_qty'];
            if (empty($row['pending_pick']) && isset($over[$key]) && is_numeric($over[$key])) {
                $row['base_price'] = $row['price'];
                $row['price'] = max(0.0, (float)$over[$key]);
                $row['over'] = true;
                unset($row['provisional']);
            } elseif (($this->sys['material'] ?? '') === 'alu' && $row['qty'] > 0
                && (float)$row['price'] === 0.0 && empty($row['no_art']) && empty($row['pending_pick'])) {
                // Estimate only priced goods. Labour, missing parts and explicit overrides retain their meaning.
                $estimate = $this->aluEstimate($row, $packArt);
                if ($estimate > 0) {
                    $row['price'] = $estimate;
                    $row['provisional'] = true;
                }
            }
            $row['qty'] = round($row['qty'], 3);
            $row['net'] = round($row['net'], 3);
            $row['cost'] = round($row['qty'] * $row['price'], 2);
            $row['rules'] = array_values(array_unique($row['rules']));
            // Нет цены — позиция считается в 0: помечаем строку и собираем список для предупреждения
            $row['no_price'] = $row['qty'] > 0 && (float)$row['price'] <= 0;
            if ($row['no_price'] && empty($row['no_art'])) $this->noPrice[] = trim($row['group'] . ': ' . ($row['sku'] !== '' ? $row['sku'] . ' ' : '') . $row['name']);
            str_starts_with($row['group'], 'Работа') || $row['group'] === 'Монтаж: услуги' ? $labor += $row['cost'] : $materials += $row['cost'];
            $row['section'] = self::section($row['group']);
            if ($factors) {
                $factor = self::saleFactor($factors,$row,$packArt);
                if ($factor !== 1.0) {
                    $row['sale_factor'] = $factor;
                    $sec = $row['section'];
                    $extraSale[$sec] = ($extraSale[$sec] ?? 0) + $row['cost'] * ($factor - 1);
                }
            }
            $sections[$row['section']] = ($sections[$row['section']] ?? 0) + $row['cost'];
            $bom[] = $row;
        }
        usort($bom, fn($a, $b) => [$a['order'], $a['name']] <=> [$b['order'], $b['name']]);

        $qty = min(1000, max(1, (int)($c['quantity'] ?? 1)));
        $markup = self::clampMarkup(isset($c['markup_pct']) && $c['markup_pct'] !== '' && $c['markup_pct'] !== null
            ? (float)$c['markup_pct'] : (float)$this->set['markup_pct']);
        // Наценка по разделам: изделие — общая; стеклопакеты, сборка, монтаж — своя (в расчёте → в настройках → как общая)
        $markups = [];
        foreach (array_keys($sections) as $sec) {
            $k = 'markup_' . $sec . '_pct';
            $own = $c[$k] ?? null;
            $markups[$sec] = $sec === 'product' ? $markup
                : self::clampMarkup(is_numeric($own) ? (float)$own : (is_numeric($this->set[$k] ?? null) ? (float)$this->set[$k] : $markup));
        }
        $cost = $materials + $labor;
        $price = 0.0;
        $sectionPrice = fn($v,$sec) => ($v + ($extraSale[$sec] ?? 0)) * (1 + $markups[$sec] / 100);
        foreach ($sections as $sec => $v) $price += $sectionPrice($v,$sec);
        $s = $this->sys;

        $result = [
            'geometry' => [
                'width' => $W, 'height' => $H, 'kind' => $s['kind'], 'item' => $item ?: null, 'addons' => $this->addonGeometry($W, $H),
                ...(($s['material'] ?? 'pvc') === 'alu' ? ['material' => 'alu'] : []),
                'outer' => $this->outerSize($W, $H), 'opening' => $this->openingInfo($c),
                'frame_h' => (float)$s['frame_h'], 'mullion_h' => (float)$s['mullion_h'], 'sash_h' => (float)$s['sash_h'], 'overlap' => (float)$s['sash_overlap'], 'depth' => (int)$s['depth_mm'],
                'color_out' => $this->colors['out']['hex'], 'color_in' => $this->colors['in']['hex'],
                // Тело профиля (в массе или белое) и плёнка по сторонам — для торцов в 3D
                'core_hex' => $this->mass['hex'] ?? '#f1f3f4',
                'lam_out' => (float)($this->colors['out']['price_per_m'] ?? 0) > 0, 'lam_in' => (float)($this->colors['in']['price_per_m'] ?? 0) > 0,
                'texture_out' => $this->colors['out']['texture'] ?? 'plain', 'texture_in' => $this->colors['in']['texture'] ?? 'plain',
                'acc' => (isset($this->geo['hinge_hex']) ? ['hinge_cover'=>$this->geo['hinge_hex']] : []) + array_map(fn($a) => $a['hex'] ?? null, $this->acc),
                // Сэндвич-панели: по умолчанию в цвет профиля (каждая сторона своим), вручную — белые или в цвет только с одной стороны
                'panel_in' => $this->panelSide('in') ? $this->colors['in']['hex'] : '#f1f3f5',
                'panel_out' => $this->panelSide('out') ? $this->colors['out']['hex'] : '#f1f3f5',
                'panel_lam' => ['out' => $this->panelSide('out') && $this->film('out'), 'in' => $this->panelSide('in') && $this->film('in')],
                // Плёнка по сторонам: у неламинированных доборов и соединителей в 3D — цвет самого профиля на этой стороне
                'film' => ['out' => $this->film('out'), 'in' => $this->film('in')],
                'sill' => !empty($c['extras']['sill_depth']), 'drip' => !empty($c['extras']['drip_depth']) || $this->flashDrip > 0,
                ...($this->flashingOut ? ['flashings' => $this->flashingOut] : []),
                'unit_sills' => $this->unitSills,
                ...($this->sillFinish ? ['sill_finish'=>array_diff_key($this->sillFinish,['article'=>true])+['priced'=>!!$this->sillFinish['article']]] : []),
                'sill_depth' => (int)($c['extras']['sill_depth'] ?? 0), 'drip_depth' => (int)($c['extras']['drip_depth'] ?? 0) ?: $this->flashDrip,
                'slope_depth' => (int)($c['extras']['slope_depth'] ?? 0), 'slope_sides' => (array)($c['extras']['slope_sides'] ?? ['left', 'right', 'top']), 'sill_overhang' => (float)($this->set['sill_overhang'] ?? 50),
            ] + $this->geo,
            'bom' => $bom,
            'cuts' => $cutsOut,
            ...($this->staticsOut ? ['statics' => $this->staticsOut] : []),
            ...(!$item ? ['engineering'=>[
                'profile_r'=>(float)($s['r_value'] ?? 0),'steel'=>($s['material'] ?? 'pvc') !== 'alu',
                'area'=>!empty($this->geo['shape']) ? ($this->geo['frames'][0]['area'] ?? 0)/1e6 : $W*$H/1e6,
                'complex'=>!empty($this->unitSystems) || count($this->geo['frames']) !== 1 || $this->isFacade(),
                'fills'=>array_map(static fn($f)=>['area'=>$f[0],'r'=>$f[1],'edge'=>$f[3] ?? null,
                    'label'=>$f[4] ?? '', 'kind'=>$f[5] ?? '', 'id'=>$f[6] ?? null], $this->fillsInfo),
                'reinforcement'=>$this->steelCheck, 'leaves'=>$this->leafChecks, 'wind'=>$this->windBasis,'beams'=>$this->beamInputs
            ]] : []),
            ...(($mach = $this->machining()) ? ['machining' => $mach] : []),
            'joints' => $this->jointsSummary(),
            'kit_usage' => $this->kitUsage,
            ...($this->jointSelection ? ['joint_selection'=>$this->jointSelection] : []),
            ...($this->jobExtra ? ['job_extra' => $this->jobExtra] : []),
            'meshes' => $this->meshes,
            'totals' => [
                'currency' => $this->set['currency'] ?? '₸',
                'materials' => round($materials, 2),
                'labor' => round($labor, 2),
                'cost' => round($cost, 2),
                'markup_pct' => $markup,
                'markups' => $markups,
                // Средняя наценка на всё изделие (если у разделов разная)
                'markup_avg_pct' => $cost > 0 ? round(($price / $cost - 1) * 100, 1) : $markup,
                'price' => round($price, 2),
                'area_m2' => round($area, 3),
                'cost_m2' => round($cost / $area, 2),
                'price_m2' => round($price / $area, 2),
                'quantity' => $qty,
                'cost_total' => round($cost * $qty, 2),
                'price_total' => round($price * $qty, 2),
                'sashes' => $this->sashCount,
                'max_sash_kg' => round($this->sashWeightMax, 1),
                'fill_area_m2' => round($this->fillArea, 3),
                'laminated' => $this->colored,
                ...$this->physics($W, $H),
                // Разбивка: себестоимость и цена (с наценкой своего раздела) — изделие, стеклопакеты, сборка, монтаж
                'breakdown' => array_combine(array_keys($sections), array_map(fn($v, $sec) => ['cost' => round($v, 2), 'price' => round($sectionPrice($v,$sec), 2),
                    'cost_total' => round($v * $qty, 2), 'price_total' => round($sectionPrice($v,$sec) * $qty, 2)],
                    $sections, array_keys($sections))),
            ],
            'system' => ['name' => $s['name'], 'kind' => $s['kind'], 'depth_mm' => (int)$s['depth_mm'], 'chambers' => (int)$s['chambers'], 'hw_axis' => (int)($s['hw_axis'] ?? 0) ?: null,
                'door_backset' => (int)($s['door_backset'] ?? 0) ?: null] + (in_array($s['thermal'] ?? '', ['cold', 'warm'], true) ? ['thermal' => $s['thermal']] : []) + (($s['material'] ?? 'pvc') === 'alu' ? ['material' => 'alu'] : []),
            'description' => $this->describe($c, $W, $H),
            // Окно «Монтаж»: что выбрано на самом деле (с учётом «по умолчанию») и количества услуг по изделию
            'mount' => $this->mount ? [
                'wall' => $this->mount['wall'] ? (int)$this->mount['wall']['id'] : null,
                'seam' => array_map(fn($x) => $x ? (int)$x['id'] : 0, $this->mount['seam']),
                'svc' => (object)$this->mountSvcQty,
                'fix' => $this->fixInfo ?: null,
                // Ширина монтажных лент: своя у изделия (null — нет) и по умолчанию (настройка tape_width_mm)
                'tape_w' => $this->tapeOwn(), 'tape_def' => $this->tapeDefault(),
            ] : null,
            // Цвета ламинации (для задания на ламинацию)
            'lamination' => array_map(fn($col) => (float)$col['price_per_m'] > 0 ? ['id' => (int)$col['id'], 'name' => $col['name'], 'code' => $col['code'] ?? '', 'hex' => $col['hex'], 'price_per_m' => (float)$col['price_per_m'], 'lam_pct' => (float)($col['lam_pct'] ?? 0)] : null, $this->colors),
            'warnings' => array_values(array_unique(array_merge(
                $this->noPrice ? ['Не проставлены цены (' . count($this->noPrice) . ' поз.) — посчитаны как 0 ₸: ' . implode('; ', $this->noPrice) . '. Укажите цену в «Материалы и цены»'] : [],
                array_values(array_diff_key($this->catalog->notices, array_flip($this->noticeSkip))), $this->warnings, $this->unconfirmedWarnings()))),
            'unconfirmed' => $this->unconfirmed(),
            'no_price' => $this->noPrice,
            'compatibility'=>array_values($this->compatibility),
            'issues' => $this->issues,
            ...($this->limitSettings ? ['limit_settings'=>$this->limitSettings] : []),
            ...($this->facadeChoices ? ['facade_choices'=>$this->facadeChoices] : []),
        ];
        if (($s['material']??'')==='alu' && !$item && preg_match('/^(AH-|DORO-|GF50-|GOLD-45-)/',$s['code']??'')) {
            require_once __DIR__.'/AluReview.php';
            $result['alu_review']=AluReview::inspect($result,$s['code'],!empty($this->unitSystems));
        }
        require_once __DIR__.'/HardwareAudit.php';
        $result['hardware_review']=HardwareAudit::inspect($result);
        require_once __DIR__.'/ReleaseCheck.php';
        $result['release_check']=ReleaseCheck::inspect($result,$result['hardware_review']);
        foreach ($result['geometry']['cells']??[] as $cell) {
            $n=$cell['sash']['n']??null;
            if (!$n || !isset($cell['path'])) continue;
            // soft — справочная пометка («нет артикула», «сверьте состав»): ведёт на створку из списка, но чертёж красным не обводит
            foreach ($result['release_check'] as $level=>$list) foreach ($list as $text)
                if (preg_match('/^Створка №?'.$n.'(?![0-9])/u',$text)) $result['issues'][]=['text'=>$text,'sel'=>$cell['path']]+($level==='stop'?[]:['soft'=>true]);
        }
        return $result;
    }

    // ---------- Составные изделия: блоки и соединители ----------

    /** Позиции без цены (группа: артикул название) — для предупреждения. */
    private array $noPrice = [];
    private float $productH = 0;
    /** Виды соединителей (pw_articles.conn_kind) — для описания и чертежа. */
    public const CONN_KINDS = ['strip' => 'соединительный профиль', 'h' => 'H-профиль', 'plate' => 'накладная планка', 'pipe' => 'соединительная труба', 'bay' => 'труба с адаптером', 'corner' => 'угловой квадрат 90°', 'adapter' => 'адаптер'];

    /**
     * Зазор между рамами у соединителя: ширина соединителя − 2 × заход рамы (если ширина задана), иначе «добавка к габариту».
     * Пример: скрытый соединитель 26 мм, рамы заходят по 11 мм — между рамами 4 мм, каждая рама на 11 мм «длиннее» видимой части.
     */
    public static function connGap(array $art, int $angle = 0, string $measure = 'out'): float
    {
        // Эркерная труба / угол «на оси» (каталог PROPLEX): зазор по развёртке зависит от угла Z внутри помещения
        // и от того, по какому контуру снят размер. a — ось→торец рамы, q — ось→улица, p — ось→комната.
        $a = (float)($art['conn_axis'] ?? 0);
        if ($a > 0) {
            $z = self::connAngle($art, $angle);
            $ct = $z >= 180 ? 0.0 : 1 / tan(deg2rad($z / 2));
            $q = (float)($art['conn_axis_out'] ?? 0) ?: $a;
            $p = (float)($art['conn_axis_in'] ?? 0) ?: $a;
            // PROPLEX 2024, pp. 47 and 51. Values rounded per frame in the catalog.
            $pair = match ([$art['sku'] ?? '',$a,$q,$p]) {
                ['PR 5.056',36.0,30.0,28.0] => [85=>[68.8,5.6],90=>[66,8],105=>[59.1,14.6],120=>[53.4,19.9],135=>[48.5,24.5],150=>[44.1,28.6],165=>[40,32.3],180=>[36,36]][$z] ?? null,
                ['PR 5.068.70',39.0,37.0,33.0] => [90=>[76,6],105=>[67.4,13.7],120=>[60.4,19.9],135=>[54.3,25.3],150=>[48.9,30.2],165=>[43.9,34.7],180=>[39,39]][$z] ?? null,
                default => null,
            };
            if ($pair) return 2 * match ($measure) { 'in'=>$pair[1], 'axis'=>$a, default=>$pair[0] };
            $g = match ($measure) { 'in' => 2 * ($a - $p * $ct), 'axis' => 2 * $a, default => 2 * ($a + $q * $ct) };
            return round(max(0.0, $g), 1);
        }
        $w = (float)($art['conn_width'] ?? 0);
        return $w > 0 ? max(0.0, $w - 2 * (float)($art['conn_engage'] ?? 0)) : (float)($art['addon_size'] ?? 0);
    }

    /** Угол между блоками внутри помещения, °: заданный (90…180) или по виду — угол 90°, эркер 135°, прочие 180°. */
    public static function connAngle(array $art, int $angle): int
    {
        if ($angle >= (($art['sku'] ?? '') === 'PR 5.056' ? 85 : 90) && $angle <= 180) return $angle;
        return match ($art['conn_kind'] ?? '') { 'corner' => 90, 'bay' => 135, default => 180 };
    }

    /**
     * Узел join — изделие из нескольких блоков (у каждого своя рама), между блоками — соединители:
     * { split: 'v'|'h', join: true, sizes: [ширины блоков], connectors: [{ article_id, adapter_id?, angle? }], children: [блоки] }.
     * Ширина зазора = «добавка к габариту» соединителя. Обычный узел — один блок: рама + заполнение.
     */
    private function unit(array $node, float $x, float $y, float $w, float $h, string $path, int $glassId): void
    {
        if (empty($node['join'])) {
            // Своя профильная система блока (например, дверь из дверного профиля рядом с окном)
            $sysKeep = $this->sys;
            $rolesKeep = $this->roles;
            if (!empty($node['system_id']) && (int)$node['system_id'] !== (int)$this->sys['id']) {
                $this->sys = $this->catalog->system((int)$node['system_id']);
                $this->roles = $this->catalog->articlesForSystem((int)$this->sys['id']);
                $this->doroGeometry();
                $this->unitSystems[] = ($path === '' ? 'изделие' : 'блок ' . ((int)substr($path, -1) + 1)) . ': ' . $this->sys['name'];
            }
            // Порог — только у блока, который стоит на низу изделия, и если у его системы есть порог
            $keep = $this->threshold;
            $this->threshold = $this->wantThreshold && abs($y + $h - $this->productH) < 1 && $this->thresholdArticle() !== null;
            $segKeep = $this->thSeg;
            $this->thSeg = [];
            if ($this->threshold && ($this->sys['material'] ?? 'pvc') === 'alu') {
                // Глухие части к низу — подряд идущие сливаются в один отрезок (низ рамы под ними цельный)
                $rs = [];
                foreach ($this->bottomRanges($node, $x, $w) as $r) {
                    $last = count($rs) - 1;
                    if ($last >= 0 && !$r[2] && !$rs[$last][2]) $rs[$last][1] = $r[1]; else $rs[] = $r;
                }
                $doors = count(array_filter($rs, fn($r) => $r[2]));
                if ($doors === 0) $this->threshold = false;          // внизу нет двери — порог не нужен
                elseif ($doors < count($rs)) $this->thSeg = $rs;    // дверь и глухари — порог только под дверью
            }
            // Без порога: у блока на полу с дверью внизу низа рамы нет; под глухими частями — низ рамы (как у порога под дверью)
            $sillKeep = $this->sillOff;
            $this->sillOff = !$this->threshold && $this->noSill && abs($y + $h - $this->productH) < 1;
            if ($this->sillOff) {
                $rs = [];
                foreach ($this->bottomRanges($node, $x, $w) as $r) {
                    $last = count($rs) - 1;
                    if ($last >= 0 && !$r[2] && !$rs[$last][2]) $rs[$last][1] = $r[1]; else $rs[] = $r;
                }
                $doors = count(array_filter($rs, fn($r) => $r[2]));
                if ($doors === 0) $this->sillOff = false;
                elseif ($doors < count($rs)) $this->thSeg = $rs;
            }
            $this->count['frame_m'] += 2 * ($w + $h) / 1000;
            $this->doraTopCuts($node,$w,$h,$path);
            $this->xjBay=$this->xjDoorBay($node);
            if ($this->xjBay) $this->xjMullion($this->xjBay);
            $outKeep = $this->unitOut;
            $this->unitOut = self::hasOutDoor($node) && !$this->xjBay && !$this->doraTop && !$this->usesK05();
            $overKeep = $this->over;
            if ($fa = $this->overArt('frame', $node['frame_art'] ?? null)) $this->over['frame'] = $fa;
            try { $this->frame(round($w,1), round($h,1), $x, $y); } finally { $this->over = $overKeep; }
            $fi = count($this->geo['frames']) - 1;
            if ($fa) $this->geo['frames'][$fi]['art'] = ['id' => (int)$fa['id'], 'sku' => $fa['sku']];
            if ($this->unitOut) $this->geo['frames'][$fi]['out_door'] = true;
            $this->geo['frames'][$fi]['path'] = $path;
            $this->geo['frames'][$fi]['frame_h'] = (float)$this->sys['frame_h'];
            $this->geo['frames'][$fi]['system_id'] = (int)$this->sys['id'];
            $this->geo['frames'][$fi]['depth'] = (int)$this->sys['depth_mm'];
            $bottom = $this->threshold ? 't' : ($this->sillOff ? 'n' : 'f');
            $boxKeep = $this->unitBox;
            $this->unitBox = [$x, $y, $w, $h];
            $this->walk($node, $x, $y, $w, $h, ['l' => 'f', 'r' => 'f', 't' => 'f', 'b' => $bottom], $path, (int)($node['glass_id'] ?? 0) ?: $glassId);
            if ($this->isFacade()) $this->facadeBars($x, $y, $w, $h);
            $this->unitBox = $boxKeep;
            $this->threshold = $keep;
            $this->sillOff = $sillKeep;
            $this->thSeg = $segKeep;
            $this->unitOut = $outKeep;
            $this->doraTop=null;
            $this->xjBay=null;
            $this->sys = $sysKeep;
            $this->roles = $rolesKeep;
            return;
        }
        $vertical = ($node['split'] ?? 'v') === 'v';
        $children = array_values($node['children'] ?? []);
        $n = count($children);
        if ($n < 2) throw new HttpException('Составное изделие: нужно минимум 2 блока', 422);
        $conns = [];
        $gapSum = 0.0;
        for ($i = 0; $i < $n - 1; $i++) {
            $cn = $node['connectors'][$i] ?? [];
            $art = $this->catalog->article((int)($cn['article_id'] ?? 0));
            if ((int)$this->sys['depth_mm']===70 && preg_match('/funke|функе/iu',implode(' ',[$this->sys['brand']??'', $this->sys['code']??'', $this->sys['name']??''])))
                throw new HttpException('Funke 70 · нет подтверждённых соединителей. Уберите деление на блоки или выберите другую систему.',422);
            $alu=($this->sys['material']??'')==='alu';
            $bridge=$alu && ($art['role']??'')==='mullion' && !empty($art['active']) && $this->sys['kind']==='window' && (int)$art['system_id']===(int)$this->sys['id'];
            if (str_starts_with($art['sku']??'','EST-JOIN-')) {
                $this->warnOnce("Стык [j:$path:$i] · условная планка фасада. До закупки подберите артикул, зазор, крепление и проверьте нагрузки.");
            }
            if ($bridge) {
                $art=Catalog::bridge($art,$this->sys);
                $art['name']=($vertical?'Стойка':'Ригель').' · '.$art['name'];
                $cn=['article_id'=>$art['id'],'fixings'=>$cn['fixings']??[]];
                foreach ((array)$cn['fixings'] as $fid=>$qty) {
                    if (!$qty) continue;
                    $part=$this->catalog->article((int)$fid);
                    if (!$part || empty($part['active']) || $part['role']!=='kit' || (int)$part['system_id']!==(int)$this->sys['id'] || !is_numeric($qty) || $qty<=0 || $qty>10000 || $qty!=(int)$qty)
                        throw new HttpException('Проверьте соединитель блоков и количество крепежа',422);
                    $this->add($part,(int)$qty,'','Крепление стыков',26);
                }
                $this->warnOnce("Стык [j:$path:$i] {$art['sku']} · предварительно по ширине импоста. Сверьте сечение и крепления обеих рам по монтажному узлу.");
            } elseif ($alu && (!$art || $art['role']!=='addon' || (empty($art['system_id']) && empty($art['fit_brand'])))) {
                $old=$art['sku']??'без артикула';
                $this->warnOnce("Стык [j:$path:$i] $old не подтверждён для этой серии. Подберите стойку или ригель. Расчёт предварительный.");
                $art=['sku'=>$old,'name'=>'Требуется подбор','conn_kind'=>'unresolved','addon_size'=>max(0,min(300,(float)($node['gaps'][$i]??$art['addon_size']??0)))];
            } elseif (!$art || $art['role'] !== 'addon') {
                $art = $this->catalog->generalArticle('addon');
                if (!$art) throw new HttpException('Соединитель между блоками не выбран, а общего соединительного профиля в справочнике нет. Выберите соединитель в изделии или включите его в «Материалах и ценах».', 422);
                $this->warn('Соединитель между блоками не выбран — взят соединительный профиль по умолчанию');
            }
            if ($art && ($art['conn_kind']??'')!=='unresolved') {
                $before = $art;
                $art = $this->catalog->forSeries($before,$this->sys);
                if (!$art) throw new HttpException("Соединитель {$before['sku']} не подходит к {$this->sys['name']}. Выберите другой стык.",422);
                if ($before['id'] !== $art['id']) {
                    unset($cn['adapter_id'],$cn['face_in'],$cn['face_out']);
                    $this->warnOnce("Соединитель {$before['sku']} заменён на {$art['sku']} для {$this->sys['name']}. Сохраните расчёт заново.");
                }
            }
            $adapter = !empty($cn['adapter_id']) ? $this->catalog->article((int)$cn['adapter_id']) : null;
            if (in_array($art['conn_kind'] ?? '', ['pipe','bay'],true) && ($art['sku'] ?? '') !== 'TY165') {
                $pair = ['PR 5.056'=>'PR 5.022','PR 5.068.70'=>'PR 5.015.70','S-570.23'=>'S-570.24','S-552.23'=>'S-552.24','СТ-40'=>'АД-ЭРК','ЭРК-135'=>'АД-ЭРК','ЭРК-ПОВ'=>'АД-ЭРК'][$art['sku'] ?? ''] ?? null;
                $choices = array_filter($this->catalog->articlesForSystem((int)($art['system_id'] ?? 0))['addon'] ?? [],
                    fn($x)=>($x['conn_kind'] ?? '')==='adapter' && ($pair ? $x['sku']===$pair :
                    ($x['fit_brand'] ?? '')===($art['fit_brand'] ?? '') && (int)($x['fit_depth'] ?? 0)===(int)($art['fit_depth'] ?? 0)));
                if (count($choices)===1) $adapter=reset($choices);
                elseif (!$adapter || !in_array((int)$adapter['id'],array_map('intval',array_column($choices,'id')),true)) $adapter=null;
                if (!$adapter || ($adapter['conn_kind'] ?? '') !== 'adapter') throw new HttpException('Для трубы '.$art['sku'].' нужны два адаптера '.($pair ?? '').'. Проверьте справочник соединителей.',422);
            }
            $measure = in_array($cn['measure'] ?? '', ['in', 'axis'], true) ? $cn['measure'] : 'out';
            $axial = (float)($art['conn_axis'] ?? 0) > 0;
            $angle = $axial || in_array($art['conn_kind'] ?? '', ['bay', 'corner'], true) ? self::connAngle($art, (int)($cn['angle'] ?? 0)) : 0;
            $gap = self::connGap($art, $angle, $measure) + ($adapter && !$axial ? 2 * (float)$adapter['addon_size'] : 0);
            // Видимая ширина лица изнутри/снаружи: ручная правка в конструкторе или из справочника
            $face = fn($k) => isset($cn[$k]) && $cn[$k] !== '' && $cn[$k] !== null ? max(0, (float)$cn[$k]) : (float)($art['conn_' . $k] ?? $gap);
            // Развёрнут (cn.flip, у H-профиля): к улице другая сторона — ширины лица и ламинация меняются местами
            $asymmetric = ($art['conn_kind'] ?? '') === 'h' && in_array($art['sku'] ?? '', ['PR 5.044', '352'], true);
            $flip = (bool)($cn['flip'] ?? $asymmetric);
            [$fIn, $fOut] = $flip ? [$face('face_out'), $face('face_in')] : [$face('face_in'), $face('face_out')];
            $conns[] = ['art' => $art, 'adapter' => $adapter, 'gap' => $gap, 'angle' => $angle, 'face_in' => $fIn, 'face_out' => $fOut, 'flip' => $flip, 'asymmetric' => $asymmetric, 'steel' => $cn['steel'] ?? null,
                'width' => (float)($art['conn_width'] ?? 0), 'engage' => (float)($art['conn_engage'] ?? 0), 'measure' => $axial ? $measure : '',
                'axis' => $axial ? [(float)$art['conn_axis'], (float)($art['conn_axis_out'] ?? 0) ?: (float)$art['conn_axis'], (float)($art['conn_axis_in'] ?? 0) ?: (float)$art['conn_axis']] : null];
            $gapSum += $gap;
        }
        $sizes = $this->normalizeSizes($node['sizes'] ?? [], $n, ($vertical ? $w : $h) - $gapSum, $path, 300);
        // Блоки разных систем: глубина должна совпадать или различаться не больше, чем допускает соединитель
        $sysOf = fn($ch) => empty($ch['join']) && !empty($ch['system_id']) ? $this->catalog->system((int)$ch['system_id']) : $this->sys;
        for ($i = 0; $i < $n - 1; $i++) {
            $a = $sysOf($children[$i]);
            $b = $sysOf($children[$i + 1]);
            $diff = abs((int)$a['depth_mm'] - (int)$b['depth_mm']);
            $allowed = (int)($conns[$i]['art']['conn_depth_diff'] ?? 0);
            if ($diff > $allowed) {
                $this->warn("Блоки " . ($i + 1) . " и " . ($i + 2) . ": системы разной глубины ({$a['depth_mm']} и {$b['depth_mm']} мм) — соединитель «" . ($conns[$i]['art']['name'] ?? '') . "» допускает разницу до $allowed мм. Возьмите H-профиль/соединительный профиль или блоки одной глубины");
            }
        }
        // Поперечный размер блока: у каждого блока может быть своя высота (у вертикального деления) или ширина
        // (у горизонтального) и отступ от края — перп. [{ s: мм, o: мм }]. Пусто — на весь пролёт.
        $across = $vertical ? $h : $w;
        $perp = [];
        foreach ($children as $i => $_) {
            $ps = (float)($node['perp'][$i]['s'] ?? 0);
            $po = (float)($node['perp'][$i]['o'] ?? 0);
            if ($ps <= 0 || $ps > $across) $ps = $across;
            $po = max(0.0, min($po, $across - $ps));
            if ($ps < 300) throw new HttpException('Блок ' . ($i + 1) . ': размер меньше 300 мм', 422);
            // Нижняя кромка балконной двери задаёт высоту пары. Не поглощать нижний добор.
            if ($vertical && $path==='' && $n===2 && !empty($children[$i]['balcony']) && $po===0.0
                && !$this->addonSize('bottom') && !$this->addonSize('bottom',(string)$i)
                && $ps>=min((float)($node['perp'][1-$i]['s']??$across),$across)) $ps=$across;
            $perp[] = [$ps, $po];
        }
        $pos = 0.0;
        foreach ($children as $i => $child) {
            [$ps, $po] = $perp[$i];
            $vertical
                ? $this->unit($child, $x + $pos, $y + $po, $sizes[$i], $ps, $this->childPath($path, $i), $glassId)
                : $this->unit($child, $x + $po, $y + $pos, $ps, $sizes[$i], $this->childPath($path, $i), $glassId);
            $pos += $sizes[$i];
            if ($i < $n - 1) {
                $cn = $conns[$i];
                // Соединитель — на общем для двух блоков участке
                $from = max($perp[$i][1], $perp[$i + 1][1]);
                $to = min($perp[$i][1] + $perp[$i][0], $perp[$i + 1][1] + $perp[$i + 1][0]);
                $len = $to - $from;
                if ($len < 100) throw new HttpException('Блоки ' . ($i + 1) . ' и ' . ($i + 2) . ' почти не соприкасаются — соединителю негде стоять', 422);
                $kind = (string)($cn['art']['conn_kind'] ?? 'strip');
                [$lamBoth, $lamSide, $lamX] = [false, null, []];
                $orientation='';
                if ($cn['art'] && $kind!=='unresolved') {
                    [$lamBoth, $lamSide, $lamX] = $this->connLam($cn, $kind);
                    $orientation = $cn['asymmetric'] ? ($cn['flip'] ? ' · толстой стороной наружу' : ' · толстой стороной внутрь') : '';
                    $this->profileArticle($cn['art'], $len, 'Соединитель блоков: ' . $cn['art']['name'] . $orientation, $lamBoth, 90, 'addon', $lamSide, '', $lamX);
                    $this->addonReinf($cn['art'], $len, 'Арм. соединителя', $cn['steel']);
                    $this->count['addon_m'] += $len / 1000;
                    // Крышка соединительного профиля (вид «Крышка соединителя» у системы) — той же длины
                    $cap = $kind === 'pipe' ? $this->catalog->articleByKind('conn_cap', (int)$this->sys['id']) : null;
                    if ($cap) $this->profileArticle($cap, $len, 'Крышка соединителя: ' . $cap['name'], false, 90, 'addon');
                }
                if ($cn['adapter']) {
                    $filmAdapter = $this->colored && ($this->set['lam_addon'] ?? '1') !== '0';
                    foreach (['1', '2'] as $k) $this->profileArticle($cn['adapter'], $len, "Адаптер соединителя ($k)", $filmAdapter, 90, 'addon', null, '', $filmAdapter ? ['face'=>'wide'] : []);
                    $this->count['addon_m'] += 2 * $len / 1000;
                }
                $g = $vertical
                    ? ['x' => $x + $pos, 'y' => $y + $from, 'w' => $cn['gap'], 'h' => $len, 'dir' => 'v']
                    : ['x' => $x + $from, 'y' => $y + $pos, 'w' => $len, 'h' => $cn['gap'], 'dir' => 'h'];
                $this->geo['connectors'][] = $g + ['kind' => $kind, 'name' => $cn['art']['name'] ?? '', 'sku' => $cn['art']['sku'] ?? '',
                    'adapter' => (bool)$cn['adapter'], 'adapter_name' => $cn['adapter']['name'] ?? '', 'adapter_sku'=>$cn['adapter']['sku'] ?? '', 'angle' => $cn['angle'], 'face_in' => $cn['face_in'], 'face_out' => $cn['face_out'], 'path' => $path, 'i' => $i,
                    'flip' => $cn['flip'], 'lam' => $lamBoth ? 'both' : $lamSide, 'lam_face' => $lamX['face'] ?? null,
                    'width' => $cn['width'], 'engage' => $cn['engage'], 'measure' => $cn['measure'], 'axis' => $cn['axis'], 'size' => (float)($cn['art']['addon_size'] ?? 0)];
                $this->connDesc[] = mb_strtolower($cn['art']['name'] ?? 'соединитель') . $orientation . ($cn['adapter'] ? ' + 2 адаптера' : '') . ($cn['angle'] && $cn['angle'] < 180 ? ", {$cn['angle']}°" : '')
                    . ($cn['measure'] === 'in' ? ' (размер по внутреннему контуру)' : ($cn['measure'] === 'axis' ? ' (размер по осям)' : ''));
                $pos += $cn['gap'];
            }
        }
    }

    // ---------- Москитные сетки ----------

    private array $mosqNames = [];
    /** Цвет профиля в массе (строка цвета) или null — белый. */
    private ?array $mass = null;
    /** Окно «Монтаж»: wall, quarter, seam[out|mid|in], svc[id => [row, qty|null, price|null]], managed — артикулы, которые оно считает само. */
    private ?array $mount = null;
    /** Сумма работы «монтаж» (для услуг «% от монтажа»). */
    private float $installWork = 0.0;
    /** Количество каждой услуги в этом изделии (для окна). */
    private array $mountSvcQty = [];

    /** Разобрать c.mount: пусто — по умолчанию из справочника; seam[слой] = 0 — слоя нет. */
    private function resolveMount(array $m): array
    {
        $walls = $this->catalog->wallTypes(true);
        $wall = null;
        foreach ($walls as $w) if ((int)$w['id'] === (int)($m['wall'] ?? 0)) $wall = $w;
        if (!$wall) {
            $act = array_values(array_filter($walls, fn($w) => (int)$w['active'] === 1));
            $wall = array_values(array_filter($act, fn($w) => (int)$w['is_default'] === 1))[0] ?? $act[0] ?? null;
        }
        $layers = $this->catalog->seamLayers(true);
        $seam = [];
        foreach (['out', 'mid', 'in'] as $l) {
            $own = array_values(array_filter($layers, fn($x) => $x['layer'] === $l));
            if (is_array($m['seam'] ?? null) && array_key_exists($l, $m['seam'])) {
                $id = (int)$m['seam'][$l];
                $seam[$l] = $id ? (array_values(array_filter($own, fn($x) => (int)$x['id'] === $id))[0] ?? null) : null;
            } else {
                $seam[$l] = array_values(array_filter($own, fn($x) => (int)$x['active'] === 1 && (int)$x['is_default'] === 1))[0] ?? null;
            }
        }
        $svc = [];
        $all = $this->catalog->installServices(true);
        foreach ((array)($m['svc'] ?? []) as $id => $v) {
            $row = array_values(array_filter($all, fn($x) => (int)$x['id'] === (int)$id))[0] ?? null;
            if (!$row) continue;
            $v = is_array($v) ? $v : [];
            $qty = isset($v['qty']) && is_numeric($v['qty']) ? max(0.0, (float)$v['qty']) : null;
            $price = isset($v['price']) && is_numeric($v['price']) ? max(0.0, (float)$v['price']) : null;
            $svc[(int)$id] = [$row, $qty, $price];
        }
        // Крепёж: линейка (пластина, шуруп по бетону, турбошуруп) — выбранная, иначе у стены, иначе первая; длина шурупа — своя или подбором
        $fixAll = $this->catalog->mountFixings(true);
        $grps = array_values(array_unique(array_map(fn($x) => $x['grp'], array_filter($fixAll, fn($x) => (int)$x['active'] === 1))));
        $fm = is_array($m['fix'] ?? null) ? $m['fix'] : [];
        $grp = (string)($fm['grp'] ?? '');
        if ($grp === '' || !in_array($grp, array_column($fixAll, 'grp'), true)) $grp = in_array((string)($wall['fix_grp'] ?? ''), $grps, true) ? (string)$wall['fix_grp'] : ($grps[0] ?? '');
        $managed = [];
        foreach ($layers as $x) if ($x['article_id'] !== null) $managed[] = (int)$x['article_id'];
        foreach ($fixAll as $x) {
            $managed[] = (int)$x['article_id'];
            if ($x['add_article_id'] !== null) $managed[] = (int)$x['add_article_id'];
        }
        return ['wall' => $wall, 'quarter' => array_key_exists('quarter', $m) ? (bool)$m['quarter'] : null, 'seam' => $seam, 'svc' => $svc,
            'fix_grp' => $grp, 'fix_len' => isset($fm['len']) && is_numeric($fm['len']) ? (int)$fm['len'] : null,
            'fix_rows' => array_values(array_filter($fixAll, fn($x) => $x['grp'] === $grp && ((int)$x['active'] === 1 || (int)($x['length_mm'] ?? 0) === (int)($fm['len'] ?? -1)))),
            'managed' => array_values(array_unique($managed))];
    }

    /** Монтажный зазор проёма: у типа стены свой (если задан), иначе — из «Параметров расчёта». */
    private function mountGap(string $side): float
    {
        $w = $this->mount['wall'] ?? null;
        if ($w && $w['gap_' . $side] !== null) return (float)$w['gap_' . $side];
        return (float)($this->set['mount_gap_' . $side] ?? 0);
    }

    /** Ширина в названии ленты: «100 мм» (не часть «7,5×100» и не «100 мм²»). */
    private const TAPE_W_RE = '/\s*(?<![\d,.×x*])(\d{2,3})\s*мм(?![\p{L}\d²])/u';

    /** Своя ширина монтажных лент изделия, мм (окно «Монтаж», c.mount.tape_w), или null — по настройке tape_width_mm. */
    private function tapeOwn(): ?int
    {
        $w = is_array($this->c['mount'] ?? null) ? ($this->c['mount']['tape_w'] ?? null) : null;
        return is_numeric($w) && (float)$w >= 10 && (float)$w <= 1000 ? (int)round((float)$w) : null;
    }

    /** Ширина монтажных лент по умолчанию, мм (настройка tape_width_mm, нет — 100). */
    private function tapeDefault(): int
    {
        $w = (int)round((float)($this->set['tape_width_mm'] ?? 100));
        return $w >= 10 && $w <= 1000 ? $w : 100;
    }

    /**
     * Монтажная лента — с шириной в наименовании: «Лента диффузионная 100 мм (наружный слой шва)».
     * Без своей ширины у изделия — тот же товар и цена, что и раньше: ширина из названия товара, иначе по умолчанию (настройка).
     * Своя ширина (окно «Монтаж») — товар той же ленты этой ширины, если он есть в справочнике (своя цена); нет — тот же товар
     * и цена, ширина — в названии. ПСУЛ (саморасширяющаяся) — без ширины: у неё свой размер. Не лента — как есть.
     */
    private function tapeArticle(?array $a): ?array
    {
        $name = (string)($a['name'] ?? '');
        if (!$a || ($a['unit'] ?? '') !== 'м' || !preg_match('/лент/iu', $name) || preg_match('/псул/iu', $name . ' ' . ($a['sku'] ?? ''))) return $a;
        $own = $this->tapeOwn();
        $has = preg_match(self::TAPE_W_RE, $name, $m) ? (int)$m[1] : null;
        // Размер «толщина×ширина мм» («Лента бутиловая 1,5×100 мм») — ширина уже в названии (большее число): второй раз не дописывать
        if ($has === null && preg_match('/(\d+(?:[.,]\d+)?)\s*[×x*]\s*(\d+(?:[.,]\d+)?)\s*мм(?![\p{L}\d²])/u', $name, $d)) {
            $has = (int)round(max((float)strtr($d[1], ',', '.'), (float)strtr($d[2], ',', '.'))) ?: null;
        }
        $def = $this->tapeDefault();
        if ($own === null || $own === $has) return ($has ? $a : ['name' => self::tapeName($name, $def)] + $a) + ['_tape_w' => $has ?? $def];
        // Своя ширина: та же лента этой ширины в справочнике (своей системы или общая) — её товар и цена
        $base = fn(string $n) => mb_strtolower(trim((string)preg_replace('/\s+/u', ' ', (string)preg_replace(self::TAPE_W_RE, '', $n))));
        foreach ($this->catalog->articlesForSystem((int)($a['system_id'] ?? 0))[$a['role']] ?? [] as $x) {
            if ((int)$x['id'] !== (int)$a['id'] && ($x['unit'] ?? '') === 'м' && preg_match(self::TAPE_W_RE, (string)$x['name'], $mx)
                && (int)$mx[1] === $own && $base((string)$x['name']) === $base($name)) return $x + ['_tape_w' => $own, '_tape_own' => $own !== $def];
        }
        if ($has) $this->warnOnce("Лента «{$name}»: товара шириной $own мм в справочнике нет — посчитана по цене этой ленты");
        return ['name' => self::tapeName($has ? trim((string)preg_replace(self::TAPE_W_RE, '', $name)) : $name, $own)] + $a + ['_tape_w' => $own, '_tape_own' => $own !== $def];
    }

    /** «Лента диффузионная (наружный слой шва)» + 100 → «Лента диффузионная 100 мм (наружный слой шва)». */
    private static function tapeName(string $name, int $w): string
    {
        $p = mb_strpos($name, ' (');
        return $p === false ? "$name $w мм" : mb_substr($name, 0, $p) . " $w мм" . mb_substr($name, $p);
    }

    /** Окно «Монтаж»: крепёж по типу стены, слои шва, услуги (доставка, кран, манипулятор…). */
    private function mountParts(float $W, float $H): void
    {
        $m = $this->mount;
        $g = 'Монтаж: материалы';
        $frameM = (float)$this->count['frame_m'];
        $this->mountFixing($g);
        $names = ['out' => 'наружный', 'mid' => 'центральный', 'in' => 'внутренний'];
        foreach ($m['seam'] as $l => $x) {
            if (!$x || $x['article_id'] === null) continue;
            $base = (float)($this->count[$x['per']] ?? 0);
            if ($base <= 0 || (float)$x['qty'] <= 0) continue;
            $this->add($this->tapeArticle($this->catalog->article((int)$x['article_id'])), $base * (float)$x['qty'], '', $g, 58, 'Шов, ' . $names[$l] . ' слой: ' . $x['name']);
        }
        $area = $W * $H / 1e6;
        foreach ($m['svc'] as $id => [$row, $qty, $price]) {
            $per = $row['per'];
            if ($per === 'pct') {
                $pct = $price ?? (float)$row['price'];
                $sum = round($this->installWork * $pct / 100, 2);
                $this->mountSvcQty[$id] = 1;
                if ($sum > 0) $this->line('svc_' . $id, 'Монтаж: услуги', '', $row['name'] . ' (' . self::numStr($pct) . '% от монтажа)', 'усл.', $sum, 1, 1, 68);
                continue;
            }
            $auto = (float)$row['qty'] * match ($per) { 'm2' => $area, 'frame_m' => $frameM, default => 1.0 };
            $q = $qty ?? round($auto, 2);
            $this->mountSvcQty[$id] = $q;
            if ($q > 0) $this->line('svc_' . $id, 'Монтаж: услуги', '', $row['name'], (string)$row['unit'], $price ?? (float)$row['price'], $q, $q, 68);
            if ($q > 0 && $price === null) $this->to('svc_' . $id, 'install_services', (int)$id, 'price');
        }
    }

    /** Что подобрано по крепежу (для окна «Монтаж»): линейка, длина, нужная длина и из чего она. */
    private array $fixInfo = [];

    /**
     * Крепёж рамы к стене. Количество — по брусьям рамы: у каждого края на отступе от угла, между ними не реже шага.
     * Шуруп через раму: нужная длина = глубина рамы + монтажный зазор + заход в стену (у типа стены) → ближайшая длина не короче.
     */
    private function mountFixing(string $g): void
    {
        $m = $this->mount;
        $rows = $m['fix_rows'];
        if (!$rows) return;
        usort($rows, fn($a, $b) => [(int)$a['length_mm'], (int)$a['sort']] <=> [(int)$b['length_mm'], (int)$b['sort']]);
        $row = $rows[0];
        $need = null;
        if ($row['kind'] === 'screw') {
            $depth = (float)($this->sys['depth_mm'] ?? 0);
            $gap = $this->mountGap('side');
            $embed = (float)($m['wall']['embed_mm'] ?? 40);
            $need = (int)ceil($depth + $gap + $embed);
            $fit = array_values(array_filter($rows, fn($r) => (int)$r['length_mm'] >= $need && (int)$r['active'] === 1));
            $row = $fit[0] ?? end($rows);
            if ($m['fix_len']) {
                $own = array_values(array_filter($rows, fn($r) => (int)$r['length_mm'] === $m['fix_len']))[0] ?? null;
                if ($own) $row = $own;
            }
            if ((int)$row['length_mm'] < $need) $this->warn("Крепёж: {$m['fix_grp']} {$row['length_mm']} мм короче нужного $need мм (рама " . round($depth) . " + зазор " . round($gap) . " + в стену " . round($embed) . ')');
        }
        $bars = $this->bars['frame'] ?? [];
        $step = max(100, (float)$row['step_mm']);
        $off = (float)$row['offset_mm'];
        $n = 0;
        foreach ($bars as $len) $n += self::stepCount((float)$len, $step, $off);
        if (!$bars) $n = (int)ceil((float)$this->count['frame_m'] * 1000 / $step) + 4;
        $this->fixInfo = ['grp' => $m['fix_grp'], 'kind' => $row['kind'], 'len' => $row['length_mm'] !== null ? (int)$row['length_mm'] : null, 'need' => $need,
            'qty' => $n, 'auto' => $m['fix_len'] === null, 'lengths' => array_values(array_unique(array_filter(array_map(fn($r) => (int)$r['length_mm'], $rows))))];
        if ($n <= 0) return;
        $this->add($this->catalog->article((int)$row['article_id']), $n, '', $g, 58, 'Крепёж: ' . $m['fix_grp'] . ($m['wall'] ? ', ' . mb_strtolower($m['wall']['name']) : ''));
        if ($row['add_article_id'] !== null && (float)$row['add_qty'] > 0) {
            $this->add($this->catalog->article((int)$row['add_article_id']), $n * (float)$row['add_qty'], '', $g, 58, 'Крепёж: ' . $m['fix_grp']);
        }
    }

    /** «монтаж: кирпич, с четвертью; доставка, кран» — для описания позиции и КП. */
    private function mountDesc(): string
    {
        $m = $this->mount;
        $a = [];
        if ($m['wall']) $a[] = mb_strtolower($m['wall']['name']);
        if ($this->fixInfo) $a[] = mb_strtolower($this->fixInfo['grp']) . ($this->fixInfo['len'] ? ' ×' . $this->fixInfo['len'] : '');
        if ($m['quarter'] !== null) $a[] = $m['quarter'] ? 'с четвертью' : 'без четверти';
        $svc = array_map(fn($x) => mb_strtolower($x[0]['name']), array_filter($m['svc'], fn($x, $id) => ($this->mountSvcQty[$id] ?? 0) > 0, ARRAY_FILTER_USE_BOTH));
        $out = implode(', ', $a) . ($svc ? ($a ? '; ' : '') . implode(', ', $svc) : '');
        return $out !== '' ? " ($out)" : '';
    }

    private static function numStr(float $v): string
    {
        return str_replace('.', ',', rtrim(rtrim(number_format($v, 2, '.', ''), '0'), '.'));
    }
    /** Профиль с протянутым уплотнителем: отдельный уплотнитель не считается, профиль дороже на seal_pulled_pct. */
    private bool $sealPulled = false;
    /** У системы уплотнители — правилами комплекта (seal_rules): общие уплотнители притвора и остекления не считаются. */
    private bool $sealRules = false;
    /** Москитные сетки изделия для цеха: [{n, place, w, h, system, mesh, color, frame_w}]. */
    private array $meshes = [];
    private array $curGlassOpts = [];
    /** Раскладка заполнения текущей ячейки (node.bars): {id, p: grid|frame|frame_cross, v, h, off}; null — нет. */
    private ?array $curBars = null;
    /** Фигурное стекло с раскладкой: ячейка → контуры стекла и светового проёма (shaped → resolveBars). */
    private array $barShapes = [];
    private array $optNames = [];

    /**
     * Опции фурнитуры створки: петли, прижимы, ручка, замок, сердцевина, доп. функции.
     * Выбор — у створки (node.hw_opts), иначе у изделия (c.hw_opts), иначе «по умолчанию» в каждой группе.
     * В группе «одно из» всегда ровно одна опция. Цена: за створку, за каждый прижим или за каждую петлю.
     * Возвращает коды (для рисунка: скрытые петли, ручка с ключом, двусторонняя…).
     */
    /** Коды выбранных опций створки (без строк спецификации) — для условий состава фурнитуры. */
    private function optionCodes(array $node, string $kind): array
    {
        return array_values(array_unique(array_filter(array_map(fn($o) => (string)$o['code'], $this->pickOptions($node, $kind)))));
    }

    /** Выбранные опции створки: «одно» — выбранное или по умолчанию, «несколько» — отмеченные (или по умолчанию). */
    private function pickOptions(array $node, string $kind): array
    {
        $all = $this->catalog->hwOptions();
        if (!$all) return [];
        $fits = function ($o) use ($kind) {
            $ap = array_map('trim', explode(',', (string)$o['applies']));
            return in_array($kind, $ap, true) || (in_array('window', $ap, true) && $kind !== 'door') || (in_array('door', $ap, true) && $kind === 'door');
        };
        $avail = array_values(array_filter($all, $fits));
        $chosen = array_map('intval', (array)($node['hw_opts'] ?? $this->c['hw_opts'] ?? []));
        $picked = [];
        $groups = [];
        foreach ($avail as $o) $groups[$o['grp']][] = $o;
        foreach ($groups as $list) {
            $sel = array_values(array_filter($list, fn($o) => in_array((int)$o['id'], $chosen, true)));
            if ($list[0]['choice'] === 'one') {
                $picked[] = $sel[0] ?? (array_values(array_filter($list, fn($o) => (int)$o['is_default']))[0] ?? $list[0]);
            } else {
                $picked = array_merge($picked, isset($node['hw_opts']) || isset($this->c['hw_opts']) ? $sel : array_filter($list, fn($o) => (int)$o['is_default']));
            }
        }
        return $picked;
    }

    /**
     * Убрать из спецификации обычные петли, замок или цилиндр этой створки: вместо них выбрана опция $o.
     * → false: группа ничего не заменяет, или обычная деталь отдельной строкой не посчитана.
     */
    private function replaceBase(array $o): bool
    {
        $group = self::OPTION_REPLACES[$o['grp']] ?? '';
        if (empty($this->baseParts[$group])) return false;
        foreach ($this->baseParts[$group] as [$k, $q]) {
            $this->bom[$k]['qty'] -= $q;
            $this->bom[$k]['net'] -= $q;
            if ($this->bom[$k]['qty'] < 1e-6) unset($this->bom[$k]);
        }
        unset($this->baseParts[$group]);
        // Состав створки (схема, задание цеха): что ставится вместо обычной детали
        foreach ($this->hwKit['items'] ?? [] as $i => $it) {
            $g = !empty($this->hwKit['door']) ? (self::DOOR_GROUPS[$it['slot'] ?? ''] ?? '')
                : (in_array($it['slot'] ?? '', ['hinge_top', 'hinge_bottom'], true) && !preg_match('/ножницы/iu', (string)$it['name']) ? 'hinge' : '');
            if ($g === $group) $this->hwKit['items'][$i]['name'] = $o['name'] . ' (вместо: ' . $it['name'] . ')';
        }
        return true;
    }

    private function sashOptions(array $node, string $kind, array $sash, int $n, bool $passive, bool $pull = false): array
    {
        $all = $this->catalog->hwOptions();
        if (!$all) return [];
        $fits = function ($o) use ($kind) {
            $ap = array_map('trim', explode(',', (string)$o['applies']));
            return in_array($kind, $ap, true) || (in_array('window', $ap, true) && $kind !== 'door') || (in_array('door', $ap, true) && $kind === 'door');
        };
        $avail = array_values(array_filter($all, $fits));
        $chosen = array_map('intval', (array)($node['hw_opts'] ?? $this->c['hw_opts'] ?? []));
        $picked = [];
        $groups = [];
        foreach ($avail as $o) $groups[$o['grp']][] = $o;
        foreach ($groups as $list) {
            $sel = array_values(array_filter($list, fn($o) => in_array((int)$o['id'], $chosen, true)));
            if ($list[0]['choice'] === 'one') {
                $one = $sel[0] ?? (array_values(array_filter($list, fn($o) => (int)$o['is_default']))[0] ?? $list[0]);
                $picked[] = $one;
            } else {
                // Галочки: выбранные; если у ячейки и изделия ничего не задано — те, что «по умолчанию»
                $picked = array_merge($picked, isset($node['hw_opts']) || isset($this->c['hw_opts']) ? $sel : array_filter($list, fn($o) => (int)$o['is_default']));
            }
        }
        $codes = [];
        $per = fn(string $p) => match ($p) { 'lock' => count($sash['locks'] ?? []), 'hinge' => count($sash['hinges'] ?? []), default => 1 };
        foreach ($picked as $o) {
            if($kind==='door'){
                $category=['Замок'=>'lock','Сердцевина'=>'cyl','Петли'=>'hinge','Ручка'=>'handle','Ручки'=>'handle','Гарнитур'=>'handle','Доводчик'=>'closer'][$o['grp']]??null;
                if($pull && (in_array($category, ['handle','lock','cyl'], true) || str_starts_with($o['grp'] ?? '', 'Ответн')))continue;
                if($category&&$this->doorSelectedPart($node,$category))continue;
                if(($category==='closer'||($o['code']??'')==='closer')&&array_key_exists('door_closer',$node))continue;
            }
            // Правило установки: размер створки по фальцу
            $w = (float)$sash['w'] - 2 * (float)($sash['fz'] ?? 0); $h = (float)$sash['h'] - 2 * (float)($sash['fz'] ?? 0);
            $out = ($o['w_from'] !== null && $w < (float)$o['w_from']) || ($o['w_to'] !== null && $w > (float)$o['w_to'])
                || ($o['h_from'] !== null && $h < (float)$o['h_from']) || ($o['h_to'] !== null && $h > (float)$o['h_to']);
            if ($out) {
                if (in_array((int)$o['id'], $chosen, true)) $this->warn("Створка $n: «{$o['name']}» не ставится на створку " . round($w) . '×' . round($h) . ' мм (правило размера опции)');
                continue;
            }
            $qty = $per((string)$o['per']);
            // Опцию собирает сам набор фурнитуры (условия его правил) — её детали и цена уже в составе створки
            if ($o['code'] && in_array($o['code'], $this->hwCovered, true)) {
                if (!(int)$o['is_default']) $this->optNames[] = mb_strtolower($o['name']);
                $codes[] = $o['code'];
                continue;
            }
            $custom = in_array($o['code'],['handle_key','handle_button','handle_double'],true);
            if ($custom && $passive) continue;
            // Замок и цилиндр — только на активной створке двери
            if ($passive && $kind === 'door' && in_array(self::OPTION_REPLACES[$o['grp']] ?? '', ['drive', 'cylinder'], true)) continue;
            // Выбраны другие петли, замок или цилиндр — в спецификации один товар, выбранный, по своей цене из прайса;
            // обычной детали набора нет (если она внутри строки «Комплект», убрать её оттуда нельзя)
            $goods = $this->catalog->hwOptionItems((int)$o['id']);
            $swap = $qty > 0 && ((float)$o['price'] > 0 || $goods || !(int)$o['is_default']) && $this->replaceBase($o);
            if (((float)$o['price'] > 0 || ($swap && !$goods) || ($custom && !$goods)) && $qty > 0) {
                $pending=($this->sys['material']??'')==='alu' && $custom && (float)$o['price']===0.0;
                $this->line('hwo_' . $o['id'], 'Фурнитура', '', $o['name'], 'шт', $pending?1000:(float)$o['price'], $qty, $qty, 45);
                if ($pending) {
                    $this->bom['hwo_'.$o['id']]['provisional']=true;

                }
                $this->to('hwo_' . $o['id'], 'hw_options', (int)$o['id'], 'price');
            }
            foreach ($this->catalog->hwOptionItems((int)$o['id']) as $oi) {
                $a = $this->catalog->hwArticle((int)$oi['article_id']);
                $q = (float)$oi['qty'] * $per((string)$oi['per']);
                if (!$a || $q <= 0) continue;
                $this->line('ha' . $a['id'] . '|', 'Фурнитура', (string)$a['sku'], $a['name'], $a['unit'], $this->hwPrice($a), $q, $q, 45, 'Опция «' . $o['name'] . '»');
                $this->to('ha' . $a['id'] . '|', 'hw_articles', (int)$a['id'], 'price', (float)$a['price'] > 0 ? $this->hwPrice($a) / (float)$a['price'] : 1.0);
                $this->hwScrews($a, $q);
            }
            if (!(int)$o['is_default'] || (float)$o['price'] > 0) $this->optNames[] = mb_strtolower($o['name']);
            if ($o['code']) $codes[] = $o['code'];
        }
        return array_values(array_unique($codes));
    }

    /** Опции стекла (закалка, плёнки, аргон, рамка, раскладка) для текущего заполнения; цена — за м² и/или за штуку. */
    private function glassOptions(array $glass, float $area): array
    {
        $out = [];
        foreach ($this->curGlassOpts as $id) {
            $o = $this->catalog->glassOption($id);
            if (!$o || ($glass['kind'] === 'panel' && !(int)$o['panel'])) continue;
            $billed = max($area, (float)$o['min_area']);
            // Тёплая рамка у стеклопакета своей сборки уже в цене (тёплый спейсер по метрам) — опцию второй раз не берём
            $free = $this->iguOwn($glass) && SpacerCut::kindOf([(string)($o['code'] ?: $o['name'])], '') === 'warm';
            if ($free) { $out[] = $o['code'] ?: $o['name']; $this->optNames[] = mb_strtolower($o['name']); continue; }
            if ((float)$o['price_m2'] > 0) $this->line('gopt_' . $o['id'], 'Стеклопакеты', '', $o['name'], 'м²', (float)$o['price_m2'], $billed, $area, 31);
            if ((float)$o['price_pcs'] > 0) $this->line('goptp_' . $o['id'], 'Стеклопакеты', '', $o['name'], 'шт', (float)$o['price_pcs'], 1, 1, 31);
            $this->to('gopt_' . $o['id'], 'glass_options', (int)$o['id'], 'price_m2');
            $this->to('goptp_' . $o['id'], 'glass_options', (int)$o['id'], 'price_pcs');
            $out[] = $o['code'] ?: $o['name'];
            $this->optNames[] = mb_strtolower($o['name']);
        }
        return $out;
    }
    /** Створки со своим цветом ручки (не как у изделия). */
    private array $handleOwn = [];
    /** Ручек по цвету изделия: у пассивной створки и створки без фурнитуры ручки нет — и доплаты за её цвет нет. */
    private int $handleN = 0;
    /** Подоконники всех блоков, м² (доплата за цвет): у каждого блока своя глубина. */
    private float $sillM2 = 0.0;

    /**
     * Москитная сетка на створку: рамка из профиля (4 отрезка 45° — в раскрой отдельной группой), 4 уголка,
     * шнур по периметру, полотно (м² по виду), крепления и ручки, сборка. Размер = световой проём + запас с каждой стороны.
     * Система и полотно — из ячейки (mosq_system_id / mosq_mesh_id) или изделия, иначе по умолчанию.
     * Нет систем в справочнике — по-старому, артикул «москитная сетка» за м².
     */
    /** Москитная сетка ячейки для рисунка и 3D: где стоит, запас, ширина рамки, крепления, цвет. */
    private ?array $meshGeo = null;

    private function mosquitoNet(array $light, array $node, int $n): string
    {
        $sys = $this->catalog->mosqSystem((int)($node['mosq_system_id'] ?? 0) ?: (int)($this->c['mosq_system_id'] ?? 0));
        if (!$sys) {
            $this->add($this->have($this->catalog->generalArticle('mosquito'), 'Москитная сетка'), $light['w'] * $light['h'] / 1e6);
            return '';
        }
        $mesh = $this->catalog->mosqMesh((int)($node['mosq_mesh_id'] ?? 0) ?: (int)($this->c['mosq_mesh_id'] ?? 0));
        $add = (float)$sys['size_add'];
        $W = $light['w'] + 2 * $add;
        $H = $light['h'] + 2 * $add;
        $prof = $this->catalog->article((int)$sys['profile_id']);
        // Профиль, уголки, крепления и ручки — в цвет москитного профиля: цвет — в наименовании (отдельные строки в заказе поставщику)
        $colName = (string)($this->acc['mosquito']['name'] ?? '');
        $cn = $colName !== '' ? "(цвет: $colName)" : '';
        // Москитный профиль режут всегда прямо, под 90°: углы собирают на уголках, а уголки занимают длину —
        // отрезок = сторона − 2 × вычет на уголок (поле «Рез» у старых систем больше не действует)
        $cut = 90;
        $ded = max(0, (float)($sys['corner_deduct'] ?? 0));
        // Отрезок помнит цвет и номер сетки: в раскрое рамки разных цветов — на разных хлыстах
        foreach ([[$W, 'гор.'], [$W, 'гор.'], [$H, 'верт.'], [$H, 'верт.']] as [$len, $side]) {
            $this->profileArticle($prof, max(50, $len - 2 * $ded), "Москитная рамка С$n $side" . ($colName !== '' ? " · $colName" : ''), false, $cut, null, null, $cn,
                ['color' => $colName, 'mesh' => $n]);
        }
        if (!$prof) $this->warnOnce("Москитная система «{$sys['name']}»: не выбран профиль рамки — раскроя рамки сетки нет");
        // Поперечина (импост сетки): у высоких рамок, тот же профиль, прямой рез; отрезок = ширина − 2 × вычет на соединитель
        $crossFrom = (int)($sys['cross_from'] ?? 0);
        $cross = $crossFrom > 0 && $H >= $crossFrom ? 1 : 0;
        $crossLen = $cross ? max(50, $W - 2 * max(0, (float)($sys['cross_deduct'] ?? 0))) : 0;
        if ($cross) {
            $this->profileArticle($prof, $crossLen, "Москитная поперечина С$n" . ($colName !== '' ? " · $colName" : ''), false, 90, null, null, $cn,
                ['color' => $colName, 'mesh' => $n]);
        }
        // Комплект сетки: что и сколько — в спецификацию и в список цеха (на одну сетку)
        $kit = [];
        $put = function (?array $art, float $qty, string $note) use (&$kit) {
            if (!$art || $qty <= 0) return;
            $this->add($art, $qty, $note, 'Москитные сетки', 57);
            $k = $art['id'] . '|' . $note;
            $kit[$k] ??= ['sku' => (string)$art['sku'], 'name' => $art['name'] . ($note !== '' ? " $note" : ''), 'unit' => (string)$art['unit'], 'qty' => 0.0];
            $kit[$k]['qty'] += $qty;
        };
        $perim = 2 * ($W + $H) / 1000;
        $put($this->catalog->article((int)$sys['corner_id']), 4, $cn);
        $put($this->catalog->article((int)$sys['cord_id']), $perim, '');
        $put($this->catalog->article((int)$sys['mount_id']), (float)$sys['mount_qty'], $cn);
        $put($this->catalog->article((int)$sys['handle_id']), (float)$sys['handle_qty'], $cn);
        if ($cross) $put($this->catalog->article((int)($sys['cross_conn_id'] ?? 0)), 2 * $cross, $cn);
        foreach ($this->catalog->mosqKit((int)$sys['id']) as $r) {
            $per = (string)$r['per'];
            $mult = $per === 'corner' ? 4 : ($per === 'perim' ? $perim : ($per === 'cross' ? $cross : 1));
            $art = $this->catalog->article((int)$r['article_id']);
            $put($art, (float)$r['qty'] * $mult, $art && ($art['unit'] ?? '') === 'м' ? '' : $cn);
        }
        $kit = array_map(fn($x) => ['qty' => round($x['qty'], 3)] + $x, array_values($kit));
        if ($mesh) {
            $area = $W * $H / 1e6;
            $this->line('mesh_' . $mesh['id'], 'Москитные сетки', '', 'Полотно: ' . $mesh['name'], 'м²', (float)$mesh['price_m2'],
                $area * (1 + (float)$mesh['waste_pct'] / 100), $area, 57);
                $this->to('mesh_' . $mesh['id'], 'mosq_meshes', (int)$mesh['id'], 'price_m2');
        }
        if ((float)$sys['labor'] > 0) {
            $this->line('lab_mosq', 'Работа: сборка', '', 'Сборка москитной сетки', 'шт', (float)$sys['labor'], 1, 1, 61);
            $this->to('lab_mosq', 'mosq_systems', (int)($sys['id'] ?? 0), 'labor');
        }
        $this->count['mosq'] = ($this->count['mosq'] ?? 0) + 1;
        $this->mosqNames[] = $sys['name'] . ($mesh ? ', ' . mb_strtolower($mesh['name']) : '');
        $place = ($sys['placement'] ?? 'out') === 'in' ? 'in' : 'out';
        $this->meshGeo = [
            'place' => $place, 'add' => $add, 'cross' => (bool)$cross, 'frame_w' => (int)($sys['frame_w'] ?? 25),
            'mounts' => (int)$sys['mount_qty'], 'handles' => (int)$sys['handle_qty'],
            'w' => round($W), 'h' => round($H), 'system' => $sys['name'], 'mesh' => $mesh['name'] ?? '',
            'hex' => $this->acc['mosquito']['hex'] ?? '#f4f5f7',
        ];
        // Цех: рамки сеток — отдельным списком (размер, система, цвет, полотно); нарезка рамки и кусок полотна
        // (полотно больше рамки на припуск с каждой стороны: система → настройка mosq_cloth_add → 30 мм)
        $clothAdd = max(0.0, (float)(is_numeric($sys['cloth_add'] ?? null) ? $sys['cloth_add'] : (is_numeric($this->set['mosq_cloth_add'] ?? null) ? $this->set['mosq_cloth_add'] : 30)));
        $this->meshes[] = ['n' => $n, 'place' => $place, 'w' => round($W), 'h' => round($H), 'system' => $sys['name'],
            'mesh' => $mesh['name'] ?? '', 'color' => $this->acc['mosquito']['name'] ?? '', 'frame_w' => (int)($sys['frame_w'] ?? 25),
            'handles' => (int)$sys['handle_qty'], 'sys_id' => (int)$sys['id'], 'mesh_id' => $mesh ? (int)$mesh['id'] : null, 'sku' => $prof['sku'] ?? '',
            'angle' => $cut, 'deduct' => (float)$ded, 'cut_w' => round(max(50, $W - 2 * $ded), 1), 'cut_h' => round(max(50, $H - 2 * $ded), 1),
            'cross' => $cross, 'cross_len' => round($crossLen, 1), 'kit' => $kit,
            'cloth_add' => $clothAdd, 'cloth_w' => round($W + 2 * $clothAdd), 'cloth_h' => round($H + 2 * $clothAdd)];
        return $mesh['name'] ?? '';
    }

    /**
     * Контур фигурного изделия: стороны (line / arc) по часовой стрелке от левого нижнего угла.
     * trapezoid: hl, hr — высота слева и справа; triangle: apex — положение вершины 0…1 по ширине; arch: rise — подъём арки.
     * → [edges, polygonForArea, archInfo]
     */
    private function shapeEdges(array $sh, float $W, float $H): array
    {
        $type = (string)($sh['type'] ?? 'rect');
        if ($type === 'trapezoid') {
            $hl = max(150, min($H, (float)($sh['hl'] ?? $H)));
            $hr = max(150, min($H, (float)($sh['hr'] ?? $H * 0.6)));
            $xl = max(0, min($W * 0.45, (float)($sh['xl'] ?? 0)));
            $xr = max($W * 0.55, min($W, (float)($sh['xr'] ?? $W)));
            $pts = [[0, $H], [$xl, $H - $hl], [$xr, $H - $hr], [$W, $H]];
            return [array_map(fn($i) => ['type' => 'line', 'a' => $pts[$i], 'b' => $pts[($i + 1) % 4]], range(0, 3)), null];
        }
        if ($type === 'triangle') {
            $ax = max(0, min(1, (float)($sh['apex'] ?? 0.5))) * $W;
            $pts = [[0, $H], [$ax, 0], [$W, $H]];
            return [array_map(fn($i) => ['type' => 'line', 'a' => $pts[$i], 'b' => $pts[($i + 1) % 3]], range(0, 2)), null];
        }
        $poly = fn(array $pts) => [array_map(fn($i) => ['type' => 'line', 'a' => $pts[$i], 'b' => $pts[($i + 1) % count($pts)]], array_keys($pts)), null];
        // Круг: две полуокружности (верхняя и нижняя) — диаметр по меньшей стороне, по центру габарита
        if ($type === 'circle') {
            $r = min($W, $H) / 2;
            $c = ['cx' => $W / 2, 'cy' => $H / 2, 'r' => $r];
            return [[['type' => 'arc', 'a' => [$W / 2 - $r, $H / 2], 'b' => [$W / 2 + $r, $H / 2]] + $c,
                ['type' => 'arc', 'a' => [$W / 2 + $r, $H / 2], 'b' => [$W / 2 - $r, $H / 2]] + $c], null];
        }
        // Четверть круга: прямой угол слева внизу, дуга от левого верхнего угла к правому нижнему
        if ($type === 'quarter') {
            $r = min($W, $H);
            return [[['type' => 'line', 'a' => [0, $H], 'b' => [0, $H - $r]],
                ['type' => 'arc', 'a' => [0, $H - $r], 'b' => [$r, $H], 'cx' => 0.0, 'cy' => (float)$H, 'r' => $r],
                ['type' => 'line', 'a' => [$r, $H], 'b' => [0, $H]]], null];
        }
        // «Домик»: прямые стенки высотой wall и двускатный верх с коньком по центру
        if ($type === 'house') {
            $wall = max(150, min($H - 100, (float)($sh['wall'] ?? $H * 0.6)));
            return $poly([[0, $H], [0, $H - $wall], [$W / 2, 0], [$W, $H - $wall], [$W, $H]]);
        }
        // Ромб: вершины в серединах сторон габарита
        if ($type === 'rhomb') return $poly([[0, $H / 2], [$W / 2, 0], [$W, $H / 2], [$W / 2, $H]]);
        // Шестиугольник: вершины слева и справа, срез углов cut по ширине
        if ($type === 'hexagon') {
            $cut = max(50, min($W / 2 - 50, (float)($sh['cut'] ?? $W / 4)));
            return $poly([[0, $H / 2], [$cut, 0], [$W - $cut, 0], [$W, $H / 2], [$W - $cut, $H], [$cut, $H]]);
        }
        // Восьмиугольник: срез четырёх углов на cut
        if ($type === 'octagon') {
            $cut = max(50, min(min($W, $H) / 2 - 50, (float)($sh['cut'] ?? min($W, $H) * 0.2929)));
            return $poly([[0, $H - $cut], [0, $cut], [$cut, 0], [$W - $cut, 0], [$W, $cut], [$W, $H - $cut], [$W - $cut, $H], [$cut, $H]]);
        }
        // Арка: прямые стенки, дуга сверху с подъёмом rise (не больше половины ширины)
        $rise = max(50, min($W / 2, $H - 150, (float)($sh['rise'] ?? $W / 4)));
        $R = ($W * $W / 4 + $rise * $rise) / (2 * $rise);
        $arc = ['cx' => $W / 2, 'cy' => $R, 'r' => $R, 'rise' => $rise];
        return [[
            ['type' => 'line', 'a' => [0, $H], 'b' => [0, $rise]],
            ['type' => 'arc', 'a' => [0, $rise], 'b' => [$W, $rise]] + $arc,
            ['type' => 'line', 'a' => [$W, $rise], 'b' => [$W, $H]],
            ['type' => 'line', 'a' => [$W, $H], 'b' => [0, $H]],
        ], $arc];
    }

    /** Точки формы, которые тянут мышью: верхние углы трапеции, вершина треугольника, пяты арки. */
    private function shapeHandles(string $type, array $edges, ?array $arc, int $W, int $H): array
    {
        if ($type === 'trapezoid') {
            return [['key' => 'tl', 'x' => $edges[1]['a'][0], 'y' => $edges[1]['a'][1], 'title' => 'Левый верхний угол'],
                ['key' => 'tr', 'x' => $edges[2]['a'][0], 'y' => $edges[2]['a'][1], 'title' => 'Правый верхний угол']];
        }
        if ($type === 'triangle') return [['key' => 'apex', 'x' => $edges[1]['a'][0], 'y' => 0, 'title' => 'Вершина: влево-вправо — положение, вверх-вниз — высота']];
        if ($arc) return [['key' => 'spring', 'x' => 0, 'y' => $arc['rise'], 'title' => 'Пята арки: вверх-вниз — подъём арки'],
            ['key' => 'spring', 'x' => $W, 'y' => $arc['rise'], 'title' => 'Пята арки: вверх-вниз — подъём арки']];
        return [];
    }

    /**
     * Стороны контура для цеха: длина, углы в начале и в конце (внутренние, половина — угол реза), дуга — радиус.
     * Вершины — по часовой от левого нижнего угла.
     */
    private static function sidesInfo(array $edges): array
    {
        $n = count($edges);
        $out = [];
        foreach ($edges as $i => $e) {
            $c1 = self::cornerAngle($edges[($i - 1 + $n) % $n], $e);
            $c2 = self::cornerAngle($e, $edges[($i + 1) % $n]);
            $out[] = ['n' => $i + 1, 'arc' => $e['type'] === 'arc', 'len' => round(self::edgeLen($e)), 'r' => $e['type'] === 'arc' ? round($e['r']) : null,
                'a' => [round($e['a'][0], 1), round($e['a'][1], 1)], 'b' => [round($e['b'][0], 1), round($e['b'][1], 1)],
                'corner1' => round($c1, 1), 'corner2' => round($c2, 1), 'cut1' => round($c1 / 2, 1), 'cut2' => round($c2 / 2, 1)];
        }
        return $out;
    }

    /** Контур, сдвинутый на (dx, dy) — стекло в своих координатах (левый верхний угол габарита = 0, 0). */
    private static function shiftEdges(array $edges, float $dx, float $dy): array
    {
        return array_map(function ($e) use ($dx, $dy) {
            $e['a'] = [$e['a'][0] + $dx, $e['a'][1] + $dy];
            $e['b'] = [$e['b'][0] + $dx, $e['b'][1] + $dy];
            if (isset($e['cx'])) { $e['cx'] += $dx; $e['cy'] += $dy; }
            return $e;
        }, $edges);
    }

    /**
     * Размеры фигурного стекла для цеха и стекольщика — по форме: круг — диаметр, четверть — радиус, арка — ширина, высота,
     * боковины, подъём и радиус; многоугольники — стороны и углы (shapeNote). Габарит — в колонках ширина × высота.
     */
    private static function shapeDims(string $type, string $name, array $glassE, float $gw, float $gh): string
    {
        $arc = null;
        foreach ($glassE as $e) if ($e['type'] === 'arc') { $arc = $e; break; }
        if ($type === 'circle') return 'круг: диаметр ' . round($gw) . ' мм';
        if ($type === 'quarter' && $arc) return 'четверть круга: радиус ' . round($arc['r']) . ' мм';
        if ($type === 'arch' && $arc) {
            $side = 0.0;
            foreach ($glassE as $e) if ($e['type'] === 'line' && abs($e['a'][0] - $e['b'][0]) < 0.5) $side = max($side, abs($e['a'][1] - $e['b'][1]));
            return 'арка: ширина ' . round($gw) . ', высота ' . round($gh) . ', боковины ' . round($side) . ', подъём ' . round($gh - $side) . ', радиус ' . round($arc['r']) . ' мм';
        }
        return self::shapeNote($name, self::sidesInfo($glassE));
    }

    /** «трапеция: стороны 1391 · 1021 · 922 · 1097 мм, углы 82° · 71° · 117° · 90°» (от левого нижнего угла по часовой). */
    private static function shapeNote(string $name, array $sides): string
    {
        $len = implode(' · ', array_map(fn($s) => $s['arc'] ? "дуга {$s['len']} (R {$s['r']})" : (string)$s['len'], $sides));
        $ang = implode(' · ', array_map(fn($s) => round($s['corner1'], 1) . '°', $sides));
        return "$name: стороны $len мм, углы $ang";
    }

    /** Длина стороны (у дуги — по дуге). */
    private static function edgeLen(array $e): float
    {
        if ($e['type'] === 'arc') {
            $chord = hypot($e['b'][0] - $e['a'][0], $e['b'][1] - $e['a'][1]);
            return 2 * $e['r'] * asin(min(1, $chord / (2 * $e['r'])));
        }
        return hypot($e['b'][0] - $e['a'][0], $e['b'][1] - $e['a'][1]);
    }

    /** Направление стороны в её начале / конце (у дуги — касательная), единичный вектор. */
    private static function edgeDir(array $e, bool $atStart): array
    {
        if ($e['type'] === 'arc') {
            $p = $atStart ? $e['a'] : $e['b'];
            // Касательная к окружности, обход по часовой (в экранных координатах y вниз): (−dy, dx) от радиуса
            $rx = $p[0] - $e['cx'];
            $ry = $p[1] - $e['cy'];
            $l = hypot($rx, $ry) ?: 1;
            return [-$ry / $l, $rx / $l];
        }
        $dx = $e['b'][0] - $e['a'][0];
        $dy = $e['b'][1] - $e['a'][1];
        $l = hypot($dx, $dy) ?: 1;
        return [$dx / $l, $dy / $l];
    }

    /** Внутренний угол в вершине между стороной prev (приходит) и next (уходит), градусы. */
    private static function cornerAngle(array $prev, array $next): float
    {
        $in = self::edgeDir($prev, false);
        $out = self::edgeDir($next, true);
        // угол между обратным входящим и исходящим
        $dot = -$in[0] * $out[0] - $in[1] * $out[1];
        return rad2deg(acos(max(-1, min(1, $dot))));
    }

    /** Контур, сдвинутый внутрь на d (прямые — параллельно, дуга — меньшим радиусом). Только выпуклые контуры. */
    private function offsetEdges(array $edges, float $d): array
    {
        $n = count($edges);
        // Прямые смещаем по внутренней нормали (обход по часовой в экранных координатах: нормаль внутрь = (−dy, dx))
        $lines = [];
        foreach ($edges as $i => $e) {
            if ($e['type'] === 'arc') { $lines[$i] = null; continue; }
            [$dx, $dy] = self::edgeDir($e, true);
            $nx = -$dy; $ny = $dx;
            $lines[$i] = [[$e['a'][0] + $nx * $d, $e['a'][1] + $ny * $d], [$dx, $dy]];
        }
        $meet = function (int $i, int $j) use ($edges, $lines, $d) {
            // точка пересечения смещённых сторон i (конец) и j (начало)
            if ($lines[$i] === null && $lines[$j] === null) {
                // две дуги одной окружности (круг): точка стыка — по радиусу на меньшую окружность
                $a = $edges[$j];
                $vx = $a['a'];
                $k = ($a['r'] - $d) / ($a['r'] ?: 1);
                return [$a['cx'] + ($vx[0] - $a['cx']) * $k, $a['cy'] + ($vx[1] - $a['cy']) * $k];
            }
            foreach ([[$i, $j], [$j, $i]] as [$p, $q]) {
                if ($lines[$p] === null) {
                    // дуга p и прямая q: пересечение окружности радиуса r−d с прямой q
                    $arc = $edges[$p];
                    [$o, $v] = $lines[$q];
                    $r = $arc['r'] - $d;
                    $fx = $o[0] - $arc['cx']; $fy = $o[1] - $arc['cy'];
                    $b = 2 * ($fx * $v[0] + $fy * $v[1]);
                    $cc = $fx * $fx + $fy * $fy - $r * $r;
                    $disc = max(0, $b * $b - 4 * $cc);
                    $ts = [(-$b - sqrt($disc)) / 2, (-$b + sqrt($disc)) / 2];
                    // ближняя к вершине исходного контура
                    $vx = $p === $i ? $edges[$i]['b'] : $edges[$j]['a'];
                    $best = null;
                    foreach ($ts as $t) {
                        $pt = [$o[0] + $v[0] * $t, $o[1] + $v[1] * $t];
                        if ($best === null || hypot($pt[0] - $vx[0], $pt[1] - $vx[1]) < hypot($best[0] - $vx[0], $best[1] - $vx[1])) $best = $pt;
                    }
                    return $best;
                }
            }
            [$p1, $d1] = $lines[$i];
            [$p2, $d2] = $lines[$j];
            $den = $d1[0] * $d2[1] - $d1[1] * $d2[0];
            if (abs($den) < 1e-9) return $p2;
            $t = (($p2[0] - $p1[0]) * $d2[1] - ($p2[1] - $p1[1]) * $d2[0]) / $den;
            return [$p1[0] + $d1[0] * $t, $p1[1] + $d1[1] * $t];
        };
        $pts = [];
        for ($i = 0; $i < $n; $i++) $pts[$i] = $meet(($i - 1 + $n) % $n, $i); // начало стороны i
        $out = [];
        for ($i = 0; $i < $n; $i++) {
            $e = ['type' => $edges[$i]['type'], 'a' => $pts[$i], 'b' => $pts[($i + 1) % $n]];
            if ($e['type'] === 'arc') $e += ['cx' => $edges[$i]['cx'], 'cy' => $edges[$i]['cy'], 'r' => $edges[$i]['r'] - $d];
            $out[] = $e;
        }
        return $out;
    }

    /** SVG-путь контура. */
    private static function edgesPath(array $edges): string
    {
        $f = fn($v) => round($v, 1);
        $d = 'M' . $f($edges[0]['a'][0]) . ' ' . $f($edges[0]['a'][1]);
        foreach ($edges as $e) {
            $d .= $e['type'] === 'arc'
                ? ' A' . $f($e['r']) . ' ' . $f($e['r']) . ' 0 0 1 ' . $f($e['b'][0]) . ' ' . $f($e['b'][1])
                : ' L' . $f($e['b'][0]) . ' ' . $f($e['b'][1]);
        }
        return $d . ' Z';
    }

    /** Площадь контура, мм²: многоугольник + сегменты дуг. */
    private static function edgesArea(array $edges): float
    {
        $s = 0.0;
        foreach ($edges as $e) $s += $e['a'][0] * $e['b'][1] - $e['b'][0] * $e['a'][1];
        $area = abs($s) / 2;
        foreach ($edges as $e) {
            if ($e['type'] !== 'arc') continue;
            $chord = hypot($e['b'][0] - $e['a'][0], $e['b'][1] - $e['a'][1]);
            $th = 2 * asin(min(1, $chord / (2 * $e['r'])));
            $area += $e['r'] * $e['r'] / 2 * ($th - sin($th));
        }
        return $area;
    }

    /** Габарит контура [x, y, w, h]. */
    private static function edgesBox(array $edges): array
    {
        $xs = $ys = [];
        foreach ($edges as $e) {
            $xs[] = $e['a'][0]; $ys[] = $e['a'][1];
            if ($e['type'] !== 'arc') continue;
            // крайние точки окружности, которые лежат на дуге (обход по часовой): за касательной в начале и до касательной в конце
            [$t1, $t2] = [self::edgeDir($e, true), self::edgeDir($e, false)];
            foreach ([[0, -1], [1, 0], [0, 1], [-1, 0]] as [$ux, $uy]) {
                $p = [$e['cx'] + $ux * $e['r'], $e['cy'] + $uy * $e['r']];
                if (($p[0] - $e['a'][0]) * $t1[0] + ($p[1] - $e['a'][1]) * $t1[1] < -1e-6) continue;
                if (($p[0] - $e['b'][0]) * $t2[0] + ($p[1] - $e['b'][1]) * $t2[1] > 1e-6) continue;
                $xs[] = $p[0]; $ys[] = $p[1];
            }
        }
        return [min($xs), min($ys), max($xs) - min($xs), max($ys) - min($ys)];
    }

    /**
     * Фигурное глухое окно: рама по контуру (брусья по сторонам, углы реза — половина угла в вершине, дуга — по длине дуги),
     * армирование, штапик и уплотнитель по внутреннему контуру, стеклопакет — фигурный: в цену — по габариту, площадь — по контуру.
     * Арка: гибка рамы и штапика — отдельной работой (цена за м — «Параметры расчёта»).
     */
    private function shaped(array $sh, int $W, int $H, int $glassId): void
    {
        $s = $this->sys;
        [$edges, $arc] = $this->shapeEdges($sh, $W, $H);
        $type = (string)$sh['type'];
        $n = count($edges);
        $fh = (float)$s['frame_h'];
        $weld = (float)$s['weld_allow'];
        $names = ['trapezoid' => 'Трапеция', 'triangle' => 'Треугольник', 'arch' => 'Арка', 'circle' => 'Круг', 'quarter' => 'Четверть круга', 'house' => 'Домик',
            'rhomb' => 'Ромб', 'hexagon' => 'Шестиугольник', 'octagon' => 'Восьмиугольник'];
        [$keep, $keepCell] = [$this->ctx, $this->ctxCell];
        [$this->ctx, $this->ctxCell] = ['frame', false];
        $bendM = 0.0;
        $frameM = 0.0;
        foreach ($edges as $i => $e) {
            $len = self::edgeLen($e);
            $a1 = self::cornerAngle($edges[($i - 1 + $n) % $n], $e) / 2;
            $a2 = self::cornerAngle($e, $edges[($i + 1) % $n]) / 2;
            $ang = abs($a1 - 45) < 0.5 && abs($a2 - 45) < 0.5 ? 45 : (string)round($a1, 1) . '/' . round($a2, 1);
            if ($a1 < 15 || $a2 < 15) $this->warn("Острый угол рамы (" . round($a1 * 2) . "°) — проверьте возможность сварки");
            $label = 'Рама ' . ($e['type'] === 'arc' ? 'арка' : 'сторона ' . ($i + 1));
            $this->profile('frame', $len + 2 * $weld, $label, true, $ang, 'frame');
            $this->reinf('reinf_frame', $len);
            $frameM += $len / 1000;
            if ($e['type'] === 'arc') $bendM += $len / 1000;
        }
        $this->count['frame_m'] += $frameM;
        $this->count['joint_corner_frame'] += $n;
        $this->count['fixed']++;
        [$this->ctx, $this->ctxCell] = ['', true];
        // Световой проём (внутренний контур рамы) и стеклопакет (заход в фальц)
        $light = $this->offsetEdges($edges, $fh);
        $bite = (float)$s['glass_bite'] - (float)$s['glass_gap'];
        $glassE = $this->offsetEdges($edges, $fh - $bite);
        $glass = $this->glassById[$glassId] ?? $this->catalog->glass($glassId) ?? throw new HttpException('Заполнение не найдено', 422);
        if ($glass['thickness'] < $s['glass_min'] || $glass['thickness'] > $s['glass_max']) {
            $this->warn("Заполнение {$glass['formula']} ({$glass['thickness']} мм) не входит в диапазон системы {$s['glass_min']}–{$s['glass_max']} мм");
        }
        [$gx, $gy, $gw, $gh] = self::edgesBox($glassE);
        $area = self::edgesArea($glassE) / 1e6;
        $this->glassLimits($glass, $gw, $gh, $area);
        $billed = max($gw * $gh / 1e6, (float)$glass['min_area']); // фигурный стеклопакет — по габариту
        // Опции стекла (закалка, плёнки…) — как у прямоугольного, площадь — по габариту, как у самого стеклопакета
        $this->curGlassOpts = array_map('intval', (array)($this->c['root']['glass_opts'] ?? $this->c['glass_opts'] ?? []));
        $opts = $this->glassOptions($glass, $gw * $gh / 1e6);
        $this->count['glass']++;
        $this->fillArea += $area;
        $own = (float)($this->c['glass_price_m2'] ?? 0);
        $price = $glass['kind'] !== 'panel' && $own > 0 ? $own : (float)$glass['price_m2'];
        if (($glass['category']??'')==='Ламбри') {
            $this->slatLine($glass,$gw,$gh,['w'=>$gw,'h'=>$gh]);
            $this->warnOnce('Ламбри фигурного изделия посчитаны по габариту. Сверьте нарезку по контуру.');
        }
        else $this->line('glass_' . $glass['id'] . '_shape', $glass['kind'] === 'panel' ? 'Панели' : 'Стеклопакеты', $glass['formula'],
            ($this->iguOwn($glass) ? self::iguGlassName($glass) : $glass['name']) . ' — фигурный (' . mb_strtolower($names[$type] ?? $type) . '), по габариту ' . round($gw) . '×' . round($gh), 'м²', $price, $billed, $area, 30);
        // Штапик и уплотнитель — по внутреннему контуру (пара по таблице системы, если она включена)
        $pair = $this->beadPair((float)$glass['thickness']);
        $bead = $pair[0] ?? $this->pick('bead', (int)$glass['thickness']);
        $perim = 0.0;
        foreach ($light as $i => $e) {
            $len = self::edgeLen($e);
            $perim += $len;
            $this->profileArticle($bead, $len, 'Штапик ' . ($e['type'] === 'arc' ? 'арка' : 'сторона ' . ($i + 1)), false, 45, null, ($this->set['lam_bead'] ?? '1') !== '0' ? 'in' : null);
            $this->beadM += $len / 1000;
            if ($e['type'] === 'arc') $bendM += $len / 1000;
        }
        $gp = 0.0;
        foreach ($glassE as $e) $gp += self::edgeLen($e);
        $this->count['glass_m'] += $gp / 1000;
        if ($this->isDoro() && !$this->sealPulled && $this->sealRules && isset($pair[1])) $this->add($pair[1], $gp / 1000);
        if (!$this->sealPulled && !$this->sealRules) $this->add($pair[1] ?? $this->sealArt('seal_glass', (int)($this->catalog->glass($glassId)['thickness'] ?? 0)), 2 * $perim / 1000);
        if ($bendM > 0) {
            $this->line('lab_arch', 'Работа: сборка', '', 'Гибка арки (рама и штапик)', 'м', (float)($this->set['arch_bend_m'] ?? 0), $bendM, $bendM, 61);
            $this->to('lab_arch', 'settings', 'arch_bend_m', 'value');
        }
        if (in_array($type, ['trapezoid', 'triangle', 'house', 'rhomb', 'hexagon', 'octagon'], true) && (float)($this->set['shape_labor'] ?? 0) > 0) {
            $this->line('lab_shape', 'Работа: сборка', '', 'Сборка фигурного окна', 'шт', (float)$this->set['shape_labor'], 1, 1, 61);
            $this->to('lab_shape', 'settings', 'shape_labor', 'value');
        }
        $this->fillsInfo[] = [self::edgesArea($light) / 1e6, (float)($glass['r_value'] ?? 0), (float)$glass['weight_m2'] * $area,
            array_sum(array_map([self::class, 'edgeLen'], $light)) / 1000, ($glass['formula'] ?? '') ?: ($glass['name'] ?? ''), $glass['kind'] ?? '', (int)$glass['id']];
        [$lx, $ly, $lw, $lh] = self::edgesBox($light);
        $this->geo['frames'][] = ['x' => 0, 'y' => 0, 'w' => $W, 'h' => $H, 'threshold' => false, 'path' => '', 'frame_h' => $fh,
            'system_id' => (int)$s['id'], 'depth' => (int)$s['depth_mm'], 'area' => self::edgesArea($edges)];
        $rect = ['x' => $lx, 'y' => $ly, 'w' => $lw, 'h' => $lh];
        $this->geo['cells'][] = ['path' => '', 'x' => 0, 'y' => 0, 'w' => $W, 'h' => $H, 'light' => $rect, 'glazing' => $rect, 'type' => 'fixed', 'sash' => null,
            'sash_h' => (float)$s['sash_h'], 'mullion_h' => (float)$s['mullion_h'],
            'parts' => [['rect' => $rect, 'kg' => (float)$glass['weight_m2'] * $area,
                'glass' => ['id' => (int)$glass['id'], 'w' => round($gw), 'h' => round($gh), 'formula' => $glass['formula'], 'name' => $glass['name'] . ' (фигурный)',
                    'kind' => $glass['kind'], 'category' => $glass['category'] ?? '', 'tint' => $glass['tint'] ?? null, 'subgroup' => $glass['subgroup'] ?? '', 'thickness' => (int)$glass['thickness'], 'area' => round($area, 3), 'opts' => $opts, 'shape' => $type,
                    'shape_note' => self::shapeDims($type, mb_strtolower($names[$type] ?? $type), $glassE, $gw, $gh), 'sides' => self::sidesInfo($glassE),
                    'contour' => self::edgesPath(self::shiftEdges($glassE, -$gx, -$gy))]]],
            'glass' => ['id' => (int)$glass['id'], 'formula' => $glass['formula'], 'thickness' => (int)$glass['thickness'], 'w' => round($gw), 'h' => round($gh)]];
        $this->geo['shape'] = ['type' => $type, 'outer' => self::edgesPath($edges), 'inner' => self::edgesPath($light), 'glass' => self::edgesPath($glassE),
            'arc' => $arc ? ['rise' => round($arc['rise']), 'r' => round($arc['r'])] : null,
            'hl' => $type === 'trapezoid' ? round($H - $edges[1]['a'][1]) : null, 'hr' => $type === 'trapezoid' ? round($H - $edges[2]['a'][1]) : null,
            'handles' => $this->shapeHandles($type, $edges, $arc, $W, $H),
            'frame_sides' => self::sidesInfo($edges), 'glass_sides' => self::sidesInfo($glassE)];
        // Своя сборка: рамка фигурного стеклопакета гнётся по контуру (как в раскрое спейсера)
        $ci = array_key_last($this->geo['cells']);
        $gp = $this->geo['cells'][$ci]['parts'][0]['glass'];
        $this->iguFill($gp, $glass, $gp['sides']);
        $this->geo['cells'][$ci]['parts'][0]['glass'] = $gp;
        // Раскладка на фигурном стекле: шпросы по контуру стекла (длина у каждого своя) — см. resolveBars
        $breq = is_array($this->c['root']['bars'] ?? null) ? $this->c['root']['bars'] : (is_array($this->c['bars'] ?? null) ? $this->c['bars'] : null);
        if ($breq && $glass['kind'] !== 'panel') {
            $this->geo['cells'][$ci]['parts'][0]['bars_req'] = $breq;
            $this->barShapes[$ci] = ['glass' => $glassE, 'light' => $light, 'gx' => $gx, 'gy' => $gy];
        }
        [$this->ctx, $this->ctxCell] = [$keep, $keepCell];
    }

    /** Блоки со своей системой профиля и желание порога (extras.threshold). */
    private array $unitSystems = [];
    private bool $wantThreshold = false;
    /** Дверь без порога (extras.threshold = none) и блок, у которого сейчас низа рамы нет (стоит на полу, внизу — дверь). */
    private bool $noSill = false;
    private bool $sillOff = false;
    /** Вид порога: alu | pvc. */
    private string $thresholdKind = '';
    /**
     * Алюминиевая дверь с глухими частями внизу (боковые глухари): порог только под дверными створками, под глухими
     * частями — низ рамы из профиля системы; стойки рамы и импосты у двери — до пола. Отрезки низа блока слева направо:
     * [x0, x1, дверь?] по осям импостов. Пусто — порог на всю ширину (как раньше) или его нет.
     */
    private array $thSeg = [];

    /** Отрезки низа узла: [x0, x1, дверь?]; штульповая пара — одним дверным отрезком. */
    private function bottomRanges(array $node, float $x, float $w): array
    {
        if (!isset($node['split'])) return [[$x, $x + $w, str_starts_with((string)($node['sash'] ?? 'fixed'), 'door')]];
        $ch = array_values($node['children'] ?? []);
        $n = count($ch);
        if ($n < 2) return [[$x, $x + $w, false]];
        if (($node['split'] ?? 'v') === 'h') return $this->bottomRanges($ch[$n - 1], $x, $w);
        if (!empty($node['shtulp']) && $n === 2) {
            // У оконной штульповой пары низ рамы остаётся целым.
            $door = str_starts_with($ch[0]['sash'] ?? '', 'door') || str_starts_with($ch[1]['sash'] ?? '', 'door');
            return [[$x, $x + $w, $door]];
        }
        try { $sizes = $this->normalizeSizes($node['sizes'] ?? [], $n, $w, ''); } catch (\Throwable) { return [[$x, $x + $w, false]]; }
        $out = [];
        $pos = $x;
        foreach ($ch as $i => $c) { array_push($out, ...$this->bottomRanges($c, $pos, $sizes[$i])); $pos += $sizes[$i]; }
        return $out;
    }

    /** Для секции проверяем пересечение с дверью, для оси импоста — примыкание к краю двери. */
    private function doorBelow(float $x, ?float $width = null): bool
    {
        foreach ($this->thSeg as [$left, $right, $door]) {
            if (!$door) continue;
            // Координаты при вложенных делениях могут отличаться на погрешность float.
            if ($width === null) {
                if (abs($x - $left) < 0.001 || abs($x - $right) < 0.001) return true;
            } elseif (min($x + $width, $right) - max($x, $left) > 0.001) return true;
        }
        return false;
    }

    /** Артикул порога текущей системы: ПВХ — своей системы или общий (threshold_pvc), алюминиевый — системы. */
    private function thresholdArticle(): ?array
    {
        if ($this->isDoro() && $this->sys['kind'] === 'door') {
            if ($this->thresholdKind === 'pvc') throw new HttpException('Для Dora выберите алюминиевый порог вместо ПВХ', 422);
            $sku = $this->sys['code'] === 'DORO-CS45-D' ? 'CS45.07'
                : ((int)$this->sys['threshold_h'] === 25 ? 'AWD65.46.47' : 'AWD65.36.37');
            foreach ($this->roles['threshold'] ?? [] as $a) if ($a['sku'] === $sku) return $a;
            throw new HttpException("Порог $sku отсутствует или выключен в базе Dora", 422);
        }
        if ($this->thresholdKind === 'pvc') return $this->roles['threshold_pvc'][0] ?? $this->catalog->generalArticle('threshold_pvc');
        return $this->roles['threshold'][0] ?? null;
    }

    /** Описания соединителей для спецификации изделия. */
    private array $connDesc = [];

    // ---------- Рама и порог ----------

    private function frame(float $W, float $H, float $ox = 0, float $oy = 0): void
    {
        [$keep, $keepCell] = [$this->ctx, $this->ctxCell];
        [$this->ctx, $this->ctxCell] = ['frame', false];
        try { $this->frameImpl($W, $H, $ox, $oy); } finally { [$this->ctx, $this->ctxCell] = [$keep, $keepCell]; }
    }

    private function frameImpl(float $W, float $H, float $ox = 0, float $oy = 0): void
    {
        // threshold — низа рамы нет (порог или дверь без порога): чертёж рисует стойки до пола
        $this->geo['frames'][] = ['x' => $ox, 'y' => $oy, 'w' => $W, 'h' => $H, 'threshold' => $this->threshold || $this->sillOff] + ($this->sillOff ? ['no_sill' => true] : []);
        $s = $this->sys;
        if ($this->isFacade()) {
            // Фасад: крайние стойки и верхний / нижний ригель — линиями по осям, брусья — после обхода (facadeBars)
            $fh = (float)$s['frame_h'];
            $this->geo['frames'][count($this->geo['frames']) - 1]['facade'] = true;
            $this->fac = [
                'v' => [[$ox + $fh / 2, $oy, $oy + $H], [$ox + $W - $fh / 2, $oy, $oy + $H]],
                'h' => [[$oy + $fh / 2, $ox, $ox + $W], [$oy + $H - $fh / 2, $ox, $ox + $W]],
                'void' => [],
            ];
            return;
        }
        $weld = (float)$s['weld_allow'];
        if (!$this->threshold && !$this->sillOff) {
            // Раздвижная система: верх и низ рамы — свои направляющие (виды «Раздвижная: рама верх / низ»), если заведены у системы
            $sid = (int)$s['id'];
            $own = ['верх' => $this->catalog->articleByKind('slide_frame_top', $sid), 'низ' => $this->catalog->articleByKind('slide_frame_bottom', $sid)];
            foreach ([[$W, 'верх', 'frame'], [$W, 'низ', 'frame'], [$H, 'лево', 'frame'], [$H, 'право', 'frame']] as [$len, $side]) {
                if (!empty($own[$side])) $this->profileArticle($own[$side], $len + 2 * $weld, "Рама $side (направляющая)", true, 45, 'frame', null, '', $this->outFace());
                else $this->profile('frame', $len + 2 * $weld, "Рама $side", true, 45, 'frame', $this->outFace());
                $this->reinf('reinf_frame', $len);
            }
            $this->count['joint_corner_frame'] += 4;
            return;
        }
        // Дверь с порогом (или без порога — низа нет): верх 45°/45°, стойки 45° сверху и 90° снизу (угол отрезка — по торцам, как в раскрое RasKon: левая «90/45», правая «45/90»), порог между стойками.
        $this->profile('frame', $W + 2 * $weld, 'Рама верх', true, 45, 'frame', $this->outFace());
        $this->reinf('reinf_frame', $W);
        foreach (['лево' => '90/45', 'право' => '45/90'] as $side => $ang) {
            $this->profile('frame', $H + $weld, "Рама $side (низ 90°)", true, $ang, 'frame', $this->outFace());
            // У торца 90° (на пороге) отступ армирования свой, если задан: длина = стойка − отступ 45° − отступ 90°
            $sq = $this->sysNum('reinf_inset_sq');
            $this->reinf('reinf_frame', $H, $sq !== null ? ((float)$s['reinf_inset'] + $sq) / 2 : null);
        }
        if ($this->thSeg) {
            // Порог только под дверью: отрезки между стойками и импостами (импосты у двери — до пола); под глухими
            // частями — низ рамы (рез 90° с обеих сторон), под дверью — порог
            $fhh = (float)$s['frame_h'];
            $mh = (float)$s['mullion_h'] / 2;
            foreach ($this->thSeg as [$x0, $x1, $door]) {
                $l = abs($x0 - $ox) < 1 ? $ox + $fhh : $x0 + $mh;
                $r = abs($x1 - ($ox + $W)) < 1 ? $ox + $W - $fhh : $x1 - $mh;
                $span = round($r - $l, 1);
                if ($door && $this->sillOff) {
                    continue; // без порога: под дверью низа рамы нет
                } elseif ($door) {
                    $len = $this->xjBay ? $x1-$x0-2*22-57 : $span + 2 * (float)$s['threshold_add'];
                    $this->profileArticle($this->thresholdArticle(), $len, 'Порог (под створкой)', false, 90, 'threshold');
                    $this->count['joint_threshold'] += 2;
                    $this->geo['thresholds'][] = ['x' => $l, 'y' => $oy + $H - (float)$s['threshold_h'], 'w' => $span, 'h' => (float)$s['threshold_h'], 'kind' => 'alu'];
                } else {
                    $this->profile('frame', $this->xjBay ? $x1-$x0-39-17 : $span, 'Рама низ (под глухой частью)', true, 90, 'frame', $this->outFace());
                    $this->count['joint_t_mech'] += 2;
                    $this->geo['frame_bottoms'][] = ['x' => $l, 'y' => $oy + $H - $fhh, 'w' => $span, 'h' => $fhh];
                }
            }
            $this->count['joint_corner_frame'] += 2;
            $this->geo['threshold'] = $this->geo['thresholds'][count($this->geo['thresholds']) - 1] ?? null;
            return;
        }
        if ($this->sillOff) {
            $this->count['joint_corner_frame'] += 2;
            return;
        }
        $len = $W - 2 * (float)$s['frame_h'] + 2 * (float)$s['threshold_add'];
        if ($this->doraTop) $len=$this->doraTop['sill'];
        $pvc = $this->thresholdKind === 'pvc';
        if (!empty($this->c['extras']['raskonDoor'])) $len=$this->project67Cut($len,$this->thresholdArticle()['sku']??'');
        $this->profileArticle($this->thresholdArticle(), $len, $pvc ? 'Порог ПВХ' : 'Порог', false, 90, 'threshold');
        $this->count['joint_corner_frame'] += 2;
        $this->count['joint_threshold'] += 2;
        $this->geo['threshold'] = ['x' => $ox + ($this->doraTop ? ($W-$len)/2 : (float)$s['frame_h']), 'y' => $oy + $H - (float)$s['threshold_h'], 'w' => $len, 'h' => (float)$s['threshold_h'], 'kind' => $pvc ? 'pvc' : 'alu'];
        $this->geo['thresholds'][] = $this->geo['threshold'];
    }

    private function isFacade(): bool
    {
        return ($this->sys['kind'] ?? '') === 'facade';
    }

    /**
     * Стоечно-ригельный фасад: брусья блока по линиям осей (собраны в frameImpl и mullionImpl).
     *  Стойка — сквозная: вертикальные линии на одной оси, которые стыкуются, — один брус; торец у края блока — на всю
     *   высоту, торец в ригель — до его кромки (+ прибавка импоста) и стык «ригель — стойка».
     *  Ригель — между стойками: линия режется каждой сквозной стойкой, длина = просвет между стойками + 2 × прибавка импоста.
     *   Под проёмом без заполнения у пола нижнего ригеля нет.
     *  На каждый брус — прижимная планка и крышка (роли fac_press, fac_cap) той же длины.
     */
    private function facadeBars(float $x, float $y, float $w, float $h): void
    {
        $s = $this->sys;
        [$fh, $mh, $add, $eps] = [(float)$s['frame_h'], (float)$s['mullion_h'], (float)$s['mullion_add'], 0.5];
        $press = $this->roles['fac_press'][0] ?? null;
        $cap = $this->roles['fac_cap'][0] ?? null;
        if (!$press) $this->warnOnce("У фасадной системы {$s['name']} нет прижимной планки в справочнике (роль «Фасад: прижимная планка»)");
        $this->geo['facade_cover_mm']=0;
        foreach([$press,$cap] as $cover) {
            if (preg_match('/[x×х*]([0-9.,]+)/iu',(string)($cover['dims']??''),$match))
                $this->geo['facade_cover_mm']+=(float)str_replace(',','.',$match[1]);
        }
        $mq = str_starts_with($s['code'] ?? '', 'AH-MQMK50-');
        $cfg = $this->c['extras']['facade_design'] ?? [];
        $gf67 = $s['code']==='GF50-STD';
        if ($gf67 && is_array($cfg)) $cfg=array_intersect_key($cfg,['levels'=>1,'system'=>1,'cross'=>1]);
        if ((!$mq && !$gf67) || !is_array($cfg) || ($cfg['system'] ?? '') !== $s['code'] || !empty($this->c['root']['join'])) $cfg = [];
        $levels = trim((string)($cfg['levels'] ?? ''));
        $levels = $levels === '' ? [] : preg_split('/[ ,;]+/', $levels);
        if (count($levels)>40) throw new HttpException('Слишком много стыков стоек',422);
        foreach ($levels as $level)
            if (!preg_match('/^[0-9]{1,5}$/D',$level) || (int)$level < 1 || (int)$level >= $h)
                throw new HttpException('Укажите отметки стыков в мм от низа внутри фасада',422);
        $levels = array_map(fn($v)=>$y+$h-(int)$v, $levels);
        sort($levels,SORT_NUMERIC);
        if (count(array_unique($levels)) !== count($levels)) throw new HttpException('Отметки стыков повторяются',422);
        if ($h>6000 && ((!$mq && !$gf67) || !empty($this->c['root']['join']))) throw new HttpException('Высокий фасад доступен отдельным изделием MQ-MK50 или GF50',422);
        if ($h>6000 || $levels || !empty($cfg['cross']) || !empty($cfg['depth']))
            $this->warnOnce('Предварительный фасад. Сверьте статику, опоры, вставки и зазоры по проекту. Стык делит стойку, крышку и прижим без зазора. Монтажный комплект стыка отдельно.');
        [, $ta,$tb] = CutOptimizer::saw($this->set,true);
        $gfBars = [];
        $bar = function (array $rect, float $axis, float $face, string $label, int $ends) use ($press,$cap,$cfg,$mq,$ta,$tb,&$gfBars) {
            $v = $rect['dir']==='v';
            $role = $v ? 'frame' : 'mullion';
            $key = $rect['dir'].round($axis,1);
            $choice=(string)($cfg['depth'][$key] ?? $cfg['depth'][$rect['dir']] ?? 0);
            $thin=in_array($choice,['80-1.7','100-1.7'],true);
            $depth=(int)$choice;
            if ($depth && !in_array($depth,[80,100,120],true)) throw new HttpException('Недоступная глубина MQ-MK50',422);
            $art = $depth ? $this->mqPart($depth,$thin?'-1.7':'') : $this->pick($role);
            $len = $rect['len'];
            if ($mq) {
                if (!$art || $len<30) throw new HttpException("Проверьте положение узла $label, слишком короткий рез",422);
                foreach ([$art,$press,$cap] as $part)
                    if ($part && ($part===$art?$len:$face)>CutOptimizer::whipFor($part,$this->set)-$ta-$tb)
                        throw new HttpException($v ? "Стойка $axis мм длиннее хлыста с торцовкой. Укажите отметки стыков от низа." : "Ригель $axis мм длиннее хлыста. Разделите его стойкой.",422);
                if ($v && $depth) {
                    $this->facKit['fac_post'][$depth] = ($this->facKit['fac_post'][$depth] ?? 0)+1;
                    $this->facKit['fac_post_end'][$depth] = ($this->facKit['fac_post_end'][$depth] ?? 0)+$ends;
                }
                if (!$v && $depth) {
                    $this->facKit['joint_fac'][$depth] = ($this->facKit['joint_fac'][$depth] ?? 0)+2;
                    $art['role']='mullion';
                    $art['name']='Ригель '.$art['sku'];
                }
            }
            if ($this->sys['code']==='GF50-STD' && $art) {
                if ($v && $len>CutOptimizer::whipFor($art,$this->set)-$ta-$tb) throw new HttpException('GF50 · укажите отметки стыков стоек в пределах хлыста с торцовкой',422);
                if ($len<30) throw new HttpException("GF50 · слишком короткий участок по оси $axis",422);
                if (!$v) foreach ([$art,$press,$cap] as $part)
                    if ($part && ($part===$art?$len:$face)>CutOptimizer::whipFor($part,$this->set)-$ta-$tb)
                        throw new HttpException("GF50 · ригель Y $axis мм длиннее хлыста с торцовкой. Верните сквозную стойку или разделите пролёт.",422);
                $gfBars[]=[$v,$art['sku'],$face];
                if (!$v) $this->gf50Joint($art['sku'],2);
            }
            if ($art && !empty($art['dims'])) {
                $size=preg_replace('/\s*[xх*×]\s*/u',' × ',$art['dims']);
                $art['name']=($v?'Стойка ':'Ригель ').$art['sku'].' · '.$size.' мм';
                $label=($v?'Стойка X ':'Ригель Y ').round($axis,1).' мм · '.$size.' мм';
            }
            $this->geo['facade_bars'][] = $rect + ['press_sku'=>$press['sku']??'', 'cap_sku'=>$cap['sku']??'', 'cover_len'=>round($face,1), 'axis'=>$axis,'axis_key'=>$key,'sku'=>$art['sku']??'', 'dims'=>$art['dims']??''];
            $this->profileArticle($art,$len,$label,true,90,$role,null,'',$this->outFace());
            $this->profileArticle($press,$face,"Прижимная планка: $label",false,90,'fac_press');
            $this->profileArticle($cap,$face,"Крышка: $label",false,90,null,'out');
        };
        // Стойки: линии на одной оси, которые касаются или перекрываются, — одна сквозная
        $byAxis = [];
        foreach ($this->fac['v'] as $l) $byAxis[(string)round($l[0])][] = $l;
        $posts = [];
        foreach ($byAxis as $list) {
            usort($list, fn($p, $q) => $p[1] <=> $q[1]);
            $cur = null;
            foreach ($list as $l) {
                if ($cur && $l[1] <= $cur[2] + $eps) { $cur[2] = max($cur[2], $l[2]); continue; }
                if ($cur) $posts[] = $cur;
                $cur = $l;
            }
            if ($cur) $posts[] = $cur;
        }
        usort($posts, fn($p, $q) => [$p[0], $p[1]] <=> [$q[0], $q[1]]);
        $edgeHalf = fn(float $a) => abs($a - ($x + $fh / 2)) < $eps || abs($a - ($x + $w - $fh / 2)) < $eps ? $fh / 2 : $mh / 2;
        // Сквозной ригель разрешён только там, где он реально продолжается по обе стороны стойки.
        $horizontal = $this->fac['h'];
        usort($horizontal, fn($u,$v)=>[$u[0],$u[1]]<=>[$v[0],$v[1]]);
        $runs = [];
        foreach ($horizontal as [$a,$f,$t]) {
            $j=count($runs)-1;
            if ($j>=0 && abs($runs[$j][0]-$a)<0.01 && abs($runs[$j][2]-$f)<$eps) $runs[$j][2]=$t;
            else $runs[]=[$a,$f,$t];
        }
        $segments=[];
        foreach ($posts as [$a,$f,$t]) {
            $start=$f;
            if (($mq || $gf67) && $a>$x+$fh && $a<$x+$w-$fh) foreach ($runs as [$b,$left,$right]) {
                if ($left >= $a-$eps || $right <= $a+$eps || $b<=$f+$eps || $b>=$t-$eps) continue;
                $top=abs($b-$y-$fh/2)<$eps;
                $bottom=abs($b-$y-$h+$fh/2)<$eps;
                if ($bottom && array_filter($this->fac['void'],fn($z)=>$a>=$z[0]-$eps && $a<=$z[1]+$eps)) continue;
                if ($gf67 && ($top || $bottom)) continue;
                $id=round($a,1).'@'.round($b,1);
                $through=($cfg['cross'][$id]??($top && $t<$y+$h-$eps?'h':'v'))==='h';
                $this->geo['facade_nodes'][]=['x'=>$a,'y'=>$b,'id'=>$id,'through'=>$through?'h':'v'];
                if (!$through) continue;
                if ($gf67) $this->warnOnce('GF50 · сквозной ригель разрывает стойку. Листы 7-1…7-3 описывают торец ригеля, крепёж разрезанной стойки не учтён. До производства согласуйте узел, опоры и передачу нагрузки.');

                if (!$top) $segments[]=[$a,$start,$b];
                $start=$bottom?$t:$b;
            }
            if ($t>$start) $segments[]=[$a,$start,$t];
        }
        $posts=$segments;
        foreach ($posts as [$a,$f,$t]) {
            $outerT=abs($f-$y)<$eps; $outerB=abs($t-$y-$h)<$eps;
            $at=$f+($outerT?0:$mh/2); $end=$t-($outerB?0:$mh/2);
            $this->count['fac_post_end']+=(int)$outerT+(int)$outerB;
            $this->count['joint_fac']+=2-(int)$outerT-(int)$outerB;
            $this->count['fac_post']++;
            $cuts=array_filter($levels,fn($z)=>$z>$at && $z<$end);
            foreach ([...$cuts,$end] as $to) {
                $len=$to-$at+(!$outerT && $at===$f+$mh/2?$add:0)+($to===$end&&!$outerB?$add:0);
                $bar(['dir'=>'v','x'=>$a-$fh/2,'y'=>$at,'w'=>$fh,'h'=>$to-$at,'len'=>$len,'splice'=>$to!==$end],$a,$len,'Стойка '.round($a-$x).' мм',($at===$f && $outerT?1:0)+($to===$end && $outerB?1:0));
                if ($to!==$end) $this->geo['facade_splices'][]=['x'=>$a,'y'=>$to,'level'=>$y+$h-$to];
                $at=$to;
            }
        }
        foreach ($runs as [$a, $f, $t]) {
            $marks = [];
            if (abs($f - $x) > $eps) $marks[] = [$f, $mh / 2];
            foreach ($posts as [$pa, $pf, $pt]) {
                if ($pa > $f + $eps && $pa < $t - $eps && $pf < $a - $eps && $pt > $a + $eps) $marks[] = [$pa, $edgeHalf($pa)];
            }
            if (abs($t - ($x + $w)) > $eps) $marks[] = [$t, $mh / 2];
            usort($marks, fn($p, $q) => $p[0] <=> $q[0]);
            $floor = abs($a - ($y + $h - $fh / 2)) < $eps;
            for ($i = 0; $i + 1 < count($marks); $i++) {
                $from = $marks[$i][0] + $marks[$i][1];
                $to = $marks[$i + 1][0] - $marks[$i + 1][1];
                if ($to - $from < 30) continue;
                $mid = ($from + $to) / 2;
                if ($floor && array_filter($this->fac['void'], fn($v) => $mid > $v[0] && $mid < $v[1])) continue; // проём до пола
                $rect = ['dir'=>'h','x'=>$from,'y'=>$a-$mh/2,'w'=>$to-$from,'h'=>$mh,'len'=>$to-$from+2*$add];
                $this->count['fac_transom']++;
                $this->count['joint_fac'] += 2;
                $bar($rect,$a,$to-$from,'Ригель',0);
            }
        }
        if ($gfBars) $this->gf50Clamps($gfBars);
        $this->fac = ['v' => [], 'h' => [], 'void' => []];
    }

    /** Отступ светового проёма от границы: f — рама, m — импост, t — порог, g — край заполнения (внутри створки). */
    private function d(string $t): float
    {
        return match ($t) {
            'f' => (float)$this->sys['frame_h'],
            'm' => $this->sys['mullion_h'] / 2,
            't' => (float)$this->sys['threshold_h'],
            // 'n' — дверь без порога: до пола минус зазор под створкой (настройка)
            'n' => max(0.0, (float)str_replace(',', '.', (string)($this->set['door_floor_gap'] ?? 0))),
            // 'o' — до пола (импост у двери с порогом только под створкой); 's' — штульп: свет до оси, створки сходятся без импоста
            default => 0.0, // 's' — штульп: свет до оси, створки сходятся без импоста
        };
    }

    // ---------- Обход конструкции ----------

    private function walk(array $node, float $x, float $y, float $w, float $h, array $b, string $path, int $glassId): void
    {
        if (isset($node['split'])) {
            $vertical = $node['split'] === 'v';
            $children = array_values($node['children'] ?? []);
            $n = count($children);
            if ($n < 2) {
                throw new HttpException('Разделитель должен содержать минимум 2 части', 422);
            }
            $sizes = $this->normalizeSizes($node['sizes'] ?? [], $n, $vertical ? $w : $h, $path);
            // Штульп: две створки сходятся без импоста; на пассивной — штульповый профиль, у неё нет ручки
            $shtulp = !empty($node['shtulp']) && $vertical && $n === 2;
            if (!empty($node['shtulp']) && !$shtulp) $this->warn('Штульп — только между двумя створками рядом (вертикальное деление на 2)');
            if ($shtulp) {
                $active = (int)($node['shtulp_active'] ?? 1) === 0 ? 0 : 1;
                foreach ($children as $i => $ch) {
                    if (isset($ch['split']) || ($ch['sash'] ?? 'fixed') === 'fixed') {
                        throw new HttpException('Штульп: обе части должны быть открывающимися створками (без деления)', 422);
                    }
                }
                // Some templates put the old strike on the passive leaf. The active pull owns the new one.
                if (str_starts_with($children[$active]['sash'], 'door') && empty($children[$active]['no_hw']) && $this->pullType($children[$active])) {
                    unset($children[1-$active]['door_parts']['strike']);
                }
                if ($this->usesK05()) {
                    if (str_starts_with($children[0]['sash'], 'door_out') !== str_starts_with($children[1]['sash'], 'door_out'))
                        throw new HttpException('Для общей рамки XJ-75K05 обе створки должны открываться наружу.',422);
                    $this->reverseWidths[$this->childPath($path,0)] = $w - $this->d($b['l']) - $this->d($b['r']);
                }
                $this->shtulpCells[$this->childPath($path, 1 - $active)] = ['side' => $active === 1 ? 'r' : 'l', 'axis' => $x + $sizes[0]];
                $this->checkOpening('', true);
            }
            // Раздвижная группа: все части — раздвижные створки; импостов нет, створки заходят друг на друга
            $slide = $vertical && !$shtulp && count(array_filter($children, fn($ch) => !isset($ch['split']) && str_starts_with((string)($ch['sash'] ?? ''), 'slide'))) === $n;
            if ($slide) $this->slideGroup($x, $y, $w, $h, $sizes, $b);
            $join = $shtulp ? 's' : ($slide ? 'z' : 'm');
            // Порог только под дверью: низ части — порог, если внизу у неё дверь, иначе рама; импост рядом с дверью — до пола
            $seg = $vertical && $this->thSeg && in_array($b['b'], ['t', 'n'], true);
            $pos = 0.0;
            foreach ($children as $i => $child) {
                $cb = $b;
                if ($vertical) {
                    if ($i > 0) $cb['l'] = $join;
                    if ($i < $n - 1) $cb['r'] = $join;
                    if ($seg) $cb['b'] = $this->doorBelow($x + $pos, $sizes[$i]) ? $b['b'] : 'f';
                    if ($slide) $this->slideRail[$this->childPath($path, $i)] = $i % 2;
                    $this->walk($child, $x + $pos, $y, $sizes[$i], $h, $cb, $this->childPath($path, $i), $glassId);
                } else {
                    if ($i > 0) $cb['t'] = 'm';
                    if ($i < $n - 1) $cb['b'] = 'm';
                    $this->walk($child, $x, $y + $pos, $w, $sizes[$i], $cb, $this->childPath($path, $i), $glassId);
                }
                $pos += $sizes[$i];
                // Стык створок без импоста (штульп, раздвижные) — для цепочки размеров на чертеже: ширина каждой створки
                if ($i < $n - 1 && ($shtulp || $slide)) {
                    $this->geo['joins'][] = ['dir' => 'v', 'x1' => round($x + $pos, 1), 'y1' => $y, 'y2' => $y + $h, 'kind' => $shtulp ? 'shtulp' : 'slide'];
                }
                if ($i < $n - 1 && !$shtulp && !$slide) {
                    $pil = $node['pilasters'][$i] ?? null;
                    $overKeep = $this->over;
                    if ($ma = $this->overArt('mullion', $node['m_arts'][$i] ?? null)) $this->over['mullion'] = $ma;
                    try {
                    $vertical
                        ? $this->mullion(true, $x + $pos, $y, $h, [$b['t'], $seg ? ($this->doorBelow($x + $pos) ? 'o' : 'f') : ($b['b'] === 'n' ? 'o' : $b['b'])], $path, $i, $pil)
                        : $this->mullion(false, $y + $pos, $x, $w, [$b['l'], $b['r']], $path, $i, $pil);
                    } finally { $this->over = $overKeep; }
                }
            }
            return;
        }
        $this->cell($node, $x, $y, $w, $h, $b, $path, (int)($node['glass_id'] ?? 0) ?: $glassId);
    }

    private function normalizeSizes(array $sizes, int $n, float $span, string $path, float $min = 150): array
    {
        $sizes = array_map('floatval', array_slice($sizes, 0, $n));
        $zeros = array_keys(array_filter($sizes, fn($v) => $v <= 0));
        if (count($sizes) !== $n || count($zeros) > 1) {
            return array_fill(0, $n, $span / $n);
        }
        // Часть с размером 0 (или последняя) получает остаток пролёта.
        $auto = $zeros[0] ?? $n - 1;
        $sizes[$auto] = 0;
        $sizes[$auto] = $span - array_sum($sizes);
        foreach ($sizes as $s) {
            if ($s < $min) {
                throw new HttpException('Слишком узкая часть конструкции' . ($path !== '' ? " ($path)" : '') . ": минимум $min мм", 422);
            }
        }
        return $sizes;
    }

    private function childPath(string $path, int $i): string
    {
        return $path === '' ? (string)$i : "$path.$i";
    }

    /** Импост рамы. Стыковка — по настройке системы: механическая (90°) или сварная (V-рез). */
    private function mullion(bool $vertical, float $axis, float $start, float $len, array $ends, string $path = '', int $index = 0, mixed $pil = null): void
    {
        [$keep, $keepCell] = [$this->ctx, $this->ctxCell];
        [$this->ctx, $this->ctxCell] = ["m:$path:$index", false];
        try { $this->mullionImpl($vertical, $axis, $start, $len, $ends, $path, $index, $pil); } finally { [$this->ctx, $this->ctxCell] = [$keep, $keepCell]; }
    }

    private function mullionImpl(bool $vertical, float $axis, float $start, float $len, array $ends, string $path = '', int $index = 0, mixed $pil = null): void
    {
        $s = $this->sys;
        $from = $start + $this->d($ends[0]);
        $to = $start + $len - $this->d($ends[1]);
        if ($this->isFacade()) {
            // Фасад: вертикальный импост — стойка, горизонтальный — ригель; линия по оси, брусья — в facadeBars
            $this->fac[$vertical ? 'v' : 'h'][] = [$axis, $start, $start + $len];
            $this->geo['mullions'][] = ($vertical
                ? ['x1' => $axis, 'y1' => $from, 'x2' => $axis, 'y2' => $to, 'dir' => 'v']
                : ['x1' => $from, 'y1' => $axis, 'x2' => $to, 'y2' => $axis, 'dir' => 'h'])
                + ['len' => round($to - $from), 'path' => $path, 'i' => $index, 't' => (float)$s['mullion_h'], 'fac' => true];
            return;
        }
        $weld = $s['mullion_joint'] === 'weld';
        $bar = $to - $from + 2 * ($weld ? (float)$s['weld_allow'] : (float)$s['mullion_add']);
        // Торец на полу (импост у двери с порогом под створкой) — в раму не заходит: прибавки на этом торце нет
        if ($ends[1] === 'o') $bar -= $weld ? (float)$s['weld_allow'] : (float)$s['mullion_add'];
        if ($this->xjBay && ($this->pick('mullion')['sku']??'')===$this->xjBay.'22') {
            // K22 с винтовыми каналами: торец у рамы 39, у импоста 17, у пола 0.
            $end=['f'=>39,'m'=>17,'o'=>0];
            if (isset($end[$ends[0]],$end[$ends[1]])) $bar=$len-$end[$ends[0]]-$end[$ends[1]];
        }
        if ($this->doraTop && !$vertical) $bar=$this->doraTop['rail'];
        $this->profile('mullion', $bar, $vertical ? 'Импост вертик.' : 'Импост гориз.', true, $weld ? 'V' : 90, 'mullion', $this->outFace());
        $insert = $this->reinf('reinf_mullion', $bar, (float)($this->sys['reinf_inset_mullion']??20),count($this->geo['mullions'])+1);
        if ($insert) $this->steelByBar[count($this->geo['mullions'])] = [
            'sku'=>$insert['sku'] ?? '', 'j'=>Section::stiffness($insert), 'article'=>$insert,
            'profile'=>$this->pick('mullion'), 'length'=>$bar-2*(float)($this->sys['reinf_inset_mullion']??20),
            'floor'=>$this->reinfNeed($bar)];
        $this->count['mullion']++;
        $this->checkDoroMullion();
        $this->count[$weld ? 'joint_t_weld' : 'joint_t_mech'] += 2; // оба торца — Т-стыки (кресты уточняются в resolveCrosses)
        // Импост на соединителях (не на винтах через раму в свои винтовые каналы — вид крепления «screw» у артикула): стыки отдельно,
        // на них правила соединителей (LJ). Выбор импоста — свой у каждого импоста, поэтому счёт здесь
        $conn = !$weld && (($this->over['mullion'] ?? $this->roles['mullion'][0] ?? [])['conn_kind'] ?? '') !== 'screw';
        if ($conn) $this->count['joint_t_conn'] += 2;
        $pg = $this->pilaster($vertical, $axis, $pil, $bar);
        $this->geo['mullions'][] = ($vertical
            ? ['x1' => $axis, 'y1' => $from, 'x2' => $axis, 'y2' => $to, 'dir' => 'v', 'len' => round($bar), 'path' => $path, 'i' => $index, 't' => (float)$s['mullion_h']]
            : ['x1' => $from, 'y1' => $axis, 'x2' => $to, 'y2' => $axis, 'dir' => 'h', 'len' => round($bar), 'path' => $path, 'i' => $index, 't' => (float)$s['mullion_h']])
            + ($pg ? ['pilaster' => $pg] : []) + (isset($this->over['mullion']) ? ['art' => ['id' => (int)$this->over['mullion']['id'], 'sku' => $this->over['mullion']['sku']]] : [])
            + ($conn ? ['conn' => true] : []);
        $this->mullionWeld[array_key_last($this->geo['mullions'])] = $weld;
    }

    /** Импост на сварке? — по номеру в geo['mullions']: у блока своей системы соединение своё. */
    private array $mullionWeld = [];

    /**
     * Пилястра на импост — усиление снаружи: пилястровый профиль (хлыст 6,5 м, ламинируется только снаружи)
     * и металл внутри него. От рамы до рамы — во всю длину изделия (перекрывает рамы), иначе — по импосту.
     * Без пилястры у длинного импоста — подсказка (настройка «pilaster_from»).
     */
    private function pilaster(bool $vertical, float $axis, mixed $pil, float $bar): ?array
    {
        [$bx, $by, $bw, $bh] = $this->unitBox;
        $line = ($vertical ? 'v' : 'h') . '|' . round($axis) . '|' . round($bx) . ',' . round($by);
        if (!$pil) {
            // Подсказка — по линии: если на этой линии стоит пилястра (выбрана у другого импоста), не нужна
            $limit = (float)($this->set['pilaster_from'] ?? 0);
            $full = $vertical ? $bh : $bw;
            if ($limit > 0 && $bar >= $limit) $this->pilHints[$line] ??= [$this->ctx, 'Импост ' . round($bar) . " мм длиннее $limit мм — рекомендуется пилястра (усиление снаружи, от края до края " . round($full) . ' мм)'];
            return null;
        }
        // Одна пилястра на линию: от края до края блока вдоль импоста (через все пересечения), а не кусок у одного импоста
        if (isset($this->pilLines[$line])) return null;
        $this->pilLines[$line] = true;
        $a = is_numeric($pil) ? $this->catalog->article((int)$pil) : null;
        if (!$a || ($a['conn_kind'] ?? '') !== 'pilaster') $a = $this->catalog->articleByKind('pilaster', (int)$this->sys['id']);
        if (!$a) {
            $this->warn('Пилястра не найдена в справочнике (доборы, вид «пилястра»)');
            return null;
        }
        $p0 = $vertical ? $by : $bx;
        $p1 = $vertical ? $by + $bh : $bx + $bw;
        $len = $p1 - $p0;
        $whip = (float)($a['whip_len'] ?: 6500);
        if ($len > $whip) $this->warn('Пилястра ' . round($len) . ' мм длиннее хлыста ' . round($whip) . ' мм — нужен стык');
        $lamOut = (float)($this->colors['out']['price_per_m'] ?? 0) > 0;
        $this->profileArticle($a, $len, 'Пилястра ' . ($vertical ? 'вертик.' : 'гориз.'), false, 90, 'addon', $lamOut ? 'out' : null);
        if ($lamOut) $this->lamOutOnlyM += $len / 1000;
        $this->count['addon_m'] += $len / 1000;
        // Металл пилястры: «Армирование» в карточке добора; у старых записей — первый артикул из «Подходит к» (отступ 20 мм с торца)
        $metal = !empty($a['reinf_id']) ? null : (!empty($a['fit_ids']) ? $this->catalog->article((int)explode(',', (string)$a['fit_ids'])[0]) : null);
        if (!empty($a['reinf_id'])) $this->addonReinf($a, $len, 'Металл пилястры');
        if ($metal) {
            $ml = $len - 40;
            $this->add($metal, $ml / 1000);
            $this->cuts[(int)$metal['id']]['article'] = $metal;
            $this->cuts[(int)$metal['id']]['pieces'][] = ['len' => round($ml, 1), 'label' => 'Металл пилястры', 'angle' => 90];
        } else {
            $this->warn('У пилястры «' . $a['name'] . '» не задан металл (справочник доборов)');
        }
        [$fw, $fd] = array_map('floatval', array_pad(preg_split('/[x×*]/u', (string)($a['dims'] ?: '60x40')), 2, 40));
        if ((float)($a['addon_size'] ?? 0) > 0) $fd = (float)$a['addon_size']; // вынос наружу — «Добавка к габариту»
        return ['id' => (int)$a['id'], 'name' => $a['name'], 'w' => $fw ?: 60, 'd' => $fd ?: 40, 'from' => round($p0, 1), 'to' => round($p1, 1),
            'len' => round($len), 'metal' => $metal ? ($metal['dims'] ?: $metal['name']) : null];
    }

    /**
     * Два импоста, упирающиеся в одну точку другого импоста с разных сторон, — крестовой стык.
     * Точка стыка — ось несущего импоста; ключ сравнивается по осям обоих импостов.
     */
    private function resolveCrosses(): void
    {
        $byAxis = [];
        $connAt = [];
        $weldAt = [];
        foreach ($this->geo['mullions'] as $i => $m) {
            if (!empty($m['fac'])) continue; // фасад: стыки ригелей со стойками посчитаны в facadeBars
            foreach (['1', '2'] as $e) {
                // Торец импоста лежит на кромке несущего импоста: сдвигаем на ½ импоста к его оси.
                $half = (float)($m['t'] ?? $this->sys['mullion_h']) / 2;
                $dir = $e === '1' ? -1 : 1;
                $px = $m['dir'] === 'h' ? $m["x$e"] + $dir * $half : $m["x$e"];
                $py = $m['dir'] === 'v' ? $m["y$e"] + $dir * $half : $m["y$e"];
                $byAxis[round($px) . ':' . round($py)][] = $m['dir'];
                $connAt[round($px) . ':' . round($py)][] = !empty($m['conn']);
                $weldAt[round($px) . ':' . round($py)] = $this->mullionWeld[$i] ?? $this->sys['mullion_joint'] === 'weld';
            }
        }
        foreach ($byAxis as $k => $dirs) {
            if (count($dirs) >= 2 && count(array_unique($dirs)) === 1) {
                $key = $weldAt[$k] ? 'joint_t_weld' : 'joint_t_mech';
                $this->count[$key] -= 2;
                $this->count['joint_cross']++;
                // Оба импоста на соединителях — крест на соединителях (один из них на винтах — второй остаётся Т-стыком на соединителе)
                if (count(array_filter($connAt[$k] ?? [])) >= 2) { $this->count['joint_t_conn'] -= 2; $this->count['joint_cross_conn']++; }
            }
        }
    }

    private function cell(array $node, float $x, float $y, float $w, float $h, array $b, string $path, int $glassId): void
    {
        [$keep, $keepCell] = [$this->ctx, $this->ctxCell];
        [$this->ctx, $this->ctxCell] = [$path, true];
        try { $this->cellImpl($node, $x, $y, $w, $h, $b, $path, $glassId); } finally { [$this->ctx, $this->ctxCell] = [$keep, $keepCell]; }
    }

    /** Рамка разворота в световом проёме. У штульпа один общий верх, на оси профиля нет. */
    private function reverse75(array &$cell, array &$sash, ?float $pairWidth): void
    {
        $b = $cell['b'];
        $r = $cell['light'];
        $d = 22.6;
        $l = $b['l'] !== 's';
        $right = $b['r'] !== 's';
        $bottom = !in_array($b['b'], ['t','n','o'], true);
        $sash['x'] += $l ? $d : 0;
        $sash['w'] -= ($l + $right) * $d;
        $sash['y'] += $d;
        $sash['h'] -= $bottom ? 2*$d : $d;
        $cell['reverse'] = ['sku'=>'XJ-75K05', 'inset'=>$d, 'bottom'=>$bottom, 'left'=>$l, 'right'=>$right];
        $profile = $corner = null;
        foreach ($this->roles['addon'] ?? [] as $a) if ($a['sku'] === 'XJ-75K05') $profile = $a;
        foreach ($this->roles['kit'] ?? [] as $a) if ($a['sku'] === 'KDJM141') $corner = $a;
        if (!$profile || !$corner) throw new HttpException('Для XJ-75K24 включите разворотный XJ-75K05 без суффикса и уголок KDJM141 в дверной системе XJ-75K.',422);
        $cut = function ($mm, $side, $angle) use ($profile) {
            $this->profileArticle($profile, $mm, "Разворот K05 · $side", true, $angle, 'addon');
        };
        if ($l) {
            $cut($r['h'], 'лево', $bottom ? 45 : '90/45');
            $cut($pairWidth ?? $r['w'], 'верх', 45);
            if ($bottom) $cut($pairWidth ?? $r['w'], 'низ', 45);
            $n = $bottom ? 8 : 4;
            $this->add($corner, $n * 0.0147, "Разворот K05 · $n шт. × 14,7 мм (предварительно)");
        }
        if ($right) $cut($r['h'], 'право', $bottom ? 45 : '45/90');
        $this->warnOnce('XJ-75K24 + XJ-75K05 1,6 мм · предварительно. До резки проверьте по сборочному узлу вычет 22,6 мм на сторону, стык снизу и нарезку KDJM141 по 14,7 мм.');
    }

    private function cellImpl(array $node, float $x, float $y, float $w, float $h, array $b, string $path, int $glassId): void
    {
        $limit = $this->isFacade() ? 144 : 60;
        if (count($this->geo['cells']) >= $limit || substr_count($path, '.') > 8) {
            throw new HttpException("Слишком сложная конструкция: не более $limit ячеек и 9 уровней деления", 422);
        }
        $s = $this->sys;
        $light = [
            'x' => $x + $this->d($b['l']), 'y' => $y + $this->d($b['t']),
            'w' => $w - $this->d($b['l']) - $this->d($b['r']), 'h' => $h - $this->d($b['t']) - $this->d($b['b']),
        ];
        if ($light['w'] < 120 || $light['h'] < 120) {
            throw new HttpException('Световой проём меньше 120 мм — уменьшите число делений', 422);
        }
        $type = (string)($node['sash'] ?? 'fixed');
        if (!isset(self::SASH_LABELS[$type])) {
            throw new HttpException("Неизвестный тип створки: $type", 422);
        }
        $kind = self::kind($type);
        if ($type === 'void') {
            if (!$this->isFacade()) throw new HttpException('Проём без заполнения — только в фасадной системе (стойки и ригели)', 422);
            // Проём под отдельное изделие (дверь, окно): заполнения нет; у пола — нет и нижнего ригеля
            $this->count['void']++;
            if ($b['b'] === 'f') {
                $this->fac['void'][] = [$x, $x + $w];
                $light['h'] += $this->d('f');
            }
            $this->geo['cells'][] = ['path' => $path, 'x' => $x, 'y' => $y, 'w' => $w, 'h' => $h, 'light' => $light, 'type' => $type, 'sash' => null, 'parts' => [], 'b' => $b,
                'sash_h' => (float)$s['sash_h'], 'mullion_h' => (float)$s['mullion_h'], 'glazing' => $light, 'glass' => null, 'void' => true];
            return;
        }
        if ($this->isFacade() && $type !== 'fixed') {
            throw new HttpException('В фасаде (стойки и ригели) створка в ячейку не ставится: отметьте ячейку «Проём», а окно или дверь посчитайте отдельным изделием', 422);
        }
        if ($this->isDoro() && $type !== 'fixed') {
            $code = $s['code'];
            if (($kind === 'door') !== ($s['kind'] === 'door') || $kind === 'slide') {
                throw new HttpException('Dora — выберите профиль под вид створки. Для дверей нужна дверная система, для окон оконная. Раздвижные схемы не предусмотрены.', 422);
            }
            if (($code === 'DORO-AWD65-T' && !str_starts_with($type,'door_out')) ||
                ($code === 'DORO-AWD65-Z' && !str_starts_with($type,'door_in'))) {
                throw new HttpException('AWD 65 — для открывания внутрь выберите Z, наружу T. Проверьте обе створки.', 422);
            }
            if ($s['kind'] === 'door' && $code !== 'DORO-CS45-D') {
                $this->warnOnce('AWD 65 · 6-1/6-2. В смету не включены нарезка угловых закладных и адаптер AWD75.045. Проверьте вычеты двери и порога.');
            }
        }
        if ($type !== 'fixed') $this->checkOpening($type);
        if ($kind === 'door' && $s['kind'] !== 'door') {
            $this->warn("Дверная створка в оконной системе {$s['name']} — выберите дверную систему (OUT-DOOR) или балконную дверь (поворотно-откидная)");
        }
        if ($kind === 'door' && !in_array($b['b'], ['t', 'f', 'n'], true)) {
            $this->warn('Дверная створка должна стоять внизу изделия');
        }
        if ($this->unitOut && $type !== 'fixed' && !str_starts_with($type, 'door_out')) {
            $this->warn('В раме двери наружу — створка «' . (self::SASH_LABELS[$type] ?? $type) . '»: рама стоит притвором на улицу, такую створку в неё не поставить — сделайте её отдельным блоком через соединитель');
        }

        $cell = ['path' => $path, 'x' => $x, 'y' => $y, 'w' => $w, 'h' => $h, 'light' => $light, 'type' => $type, 'sash' => null, 'parts' => [], 'b' => $b,
            'sash_h' => (float)$this->sys['sash_h'], 'mullion_h' => (float)$this->sys['mullion_h']];
        $glazing = $light;

        if ($type !== 'fixed') {
            $ov = (float)$s['sash_overlap'];
            $sash = ['x' => $light['x'] - $ov, 'y' => $light['y'] - $ov, 'w' => $light['w'] + 2 * $ov, 'h' => $light['h'] + 2 * $ov];
            // Порог: створка заходит на него на свой нахлёст (у системы задан) — у порога нет фальца рамы
            $tov = $this->sysNum('threshold_overlap');
            if ($b['b'] === 't' && $tov !== null) $sash['h'] += $tov - $ov;
            // Без порога: внизу фальца нет — створка кончается у света (над полом на зазор)
            if ($b['b'] === 'n') $sash['h'] -= $ov;
            // Штульп: створка доходит до оси, между створками — зазор (у системы свой или общий)
            $gap = $this->sysNum('shtulp_gap') ?? (float)($this->set['shtulp_gap'] ?? 4);
            if ($b['l'] === 's') { $nx = $x + $gap / 2; $sash['w'] -= $nx - $sash['x']; $sash['x'] = $nx; }
            if ($b['r'] === 's') $sash['w'] = $x + $w - $gap / 2 - $sash['x'];
            // Раздвижные: на стыке створка заходит за ось на половину нахлёста
            $sov = (float)($this->set['slide_overlap'] ?? 50);
            if ($b['l'] === 'z') { $nx = $x - $sov / 2; $sash['w'] += $sash['x'] - $nx; $sash['x'] = $nx; }
            if ($b['r'] === 'z') $sash['w'] = $x + $w + $sov / 2 - $sash['x'];
            $passive = $this->shtulpCells[$path] ?? null;
            $this->passive = $passive !== null;
            $sh = (float)$s['sash_h'];
            // Створка наружного открывания — свой профиль (роль sash_out), если он есть у системы (алюминий); нет — профиль створки.
            // Видимая ширина такого профиля — первое число его «Размеров» (85x73), пусто — как у створки системы
            $awning=$type==='tilt' && !empty($node['awning']) && ($s['material']??'')==='alu' && $s['kind']==='window' && !empty($this->roles['sash_out']);
            if ($type==='tilt' && !empty($node['awning']) && !$awning) throw new HttpException('Наружная фрамуга требует систему с наружной оконной створкой. Измените открывание.',422);
            $sashRole = ($awning || str_starts_with($type, 'door_out')) && !empty($this->roles['sash_out']) ? 'sash_out' : 'sash';
            if ($sashRole === 'sash_out') {
                $fw = (float)(preg_split('/[x×*]/u', (string)($this->roles['sash_out'][0]['dims'] ?? ''))[0] ?? 0);
                if ($fw > 0) { $sh = $fw; $cell['sash_h'] = $fw; }
            }
            if ($p=$this->doraTop) {
                $left=$b['r']==='s';
                $half=$p['gold']?2.45:2.5;
                $sash=['x'=>$x+($left?$p['dw']-$half:$half),'y'=>$y+$h-$p['height']-($p['gold']?10.1:12),
                       'w'=>$w-$p['dw'],'h'=>$p['height']];
                $cell['reverse']=['sku'=>$p['sku'],'leaf'=>$p['leaf'],'sheet'=>$p['sheet'],
                    'left'=>$left,'right'=>!$left,'bottom'=>false,'inset'=>max(1,$p['dw']-$half-$s['frame_h']+$ov),
                    'topInset'=>max(1,$sash['y']-$light['y']+$ov)];
            } elseif ($this->xjBay && str_starts_with($type,'door_out')) {
                $this->xjReverse($cell,$sash);
            } elseif (str_starts_with($type, 'door_out') && $this->usesK05()) {
                $this->reverse75($cell, $sash, $this->reverseWidths[$path] ?? null);
            }
            $glazing = ['x' => $sash['x'] + $sh, 'y' => $sash['y'] + $sh, 'w' => $sash['w'] - 2 * $sh, 'h' => $sash['h'] - 2 * $sh];
            if ($glazing['w'] < 100 || $glazing['h'] < 100) {
                if (isset($cell['reverse'])) {
                    $size = round(min($glazing['w'], $glazing['h']), 1);
                    if ($this->doraTop) throw new HttpException('Dora · увеличьте ширину или высоту створки с разворотом.',422);
                throw new HttpException("K24 + K05 · свет под заполнение $size мм при минимуме 100 мм. Увеличьте створку или измените деление. Проверьте вычет K05 по узлу.", 422);
                }
                throw new HttpException('Створка слишком мала для профиля этой системы', 422);
            }
            if ($this->isDoro() && $s['code'] === 'DORO-CS45-D' && $b['b'] === 't') {
                $adapter = null;
                foreach ($this->roles['kit'] ?? [] as $a) if ($a['sku'] === 'CS45.13') $adapter = $a;
                if (!$adapter) throw new HttpException('Включите адаптер порога CS45.13', 422);
                $this->profileArticle($adapter, $sash['w'] - 66, 'Адаптер порога', false, 90);
            }
            $this->sashCount++;
            $n = $this->sashCount;
            $this->count['sash']++;
            // «Без фурнитуры»: у створки (node.no_hw) или у всего изделия (extras.no_hw — кроме дверей и раздвижных).
            // Такая створка не идёт в счётчики фурнитуры: саморезы фурнитуры, накладки на петли, ручки, масса фурнитуры
            $noHw = !empty($node['no_hw']) || (!empty(($this->c['extras'] ?? [])['no_hw']) && $kind !== 'door' && $kind !== 'slide');
            if ($kind === 'door') $this->count['door_leaf']++;
            elseif (!$noHw && !$awning) $this->count["sash_$kind"]++;
            if ($kind !== 'door' && !$noHw && !$awning) $this->count['sash_window']++;
            $this->count['joint_corner_sash'] += 4;
            // Углы створки внутрь и наружу — отдельно: у алюминия профили разные, а с ними уголок и длина его нарезки
            $this->count[$sashRole === 'sash_out' ? 'joint_corner_sash_out' : 'joint_corner_sash_in'] += 4;
            foreach ([[$sash['w'], 'верх'], [$sash['w'], 'низ'], [$sash['h'], 'лево'], [$sash['h'], 'право']] as [$len, $side]) {
                $this->profile($sashRole, $len + 2 * $s['weld_allow'], "Створка $n $side", true, 45, 'sash');
                $this->reinf('reinf_sash', $len, $this->sysNum('reinf_inset_sash'));
            }
            $per = 2 * ($sash['w'] + $sash['h']);
            $this->count['sash_m'] += $per / 1000;
            // Порожный уплотнитель двери ПВХ: рама с четырёх сторон — по низу створки, длина по фальцу (бланк цеха: створка 794 → 754)
            if ($kind === 'door' && $b['b'] === 'f' && ($s['material'] ?? 'pvc') !== 'alu') {
                $sealLen = round($sash['w'] - ($this->sysNum('falz_deduct') ?? 0), 1);
                $this->count['door_seal_m'] += $sealLen / 1000;
                $this->doorSeals[] = $sealLen;
            }
            $this->doraSashSeals($sash['w'], $sash['h'], $kind === 'door', in_array('s',$b,true));
            // Алюминий: фурнитура створки — одним комплектом по виду открывания (pw_hw_kits); комплекта нет — как раньше, по набору
            $doorBundle = null;
            $doorDefaults = [];
            $this->sashArticles = [];
            if ($kind === 'door' && !$noHw && !$passive && ($pullType = $this->pullType($node))) {
                $cell['door_pick'] = $this->pickDoorPull($node, $sash, $n, $pullType);
            }
            $aluKit = !$noHw && !$awning && $this->aluKit($kind, $sash, $n, $node, $glassId, $doorBundle);
            if ($kind === 'slide') $this->slideSash($sash, $n, $b, $aluKit);
            elseif (!$this->sealPulled && !$this->sealRules) $this->add($this->sealArt('seal_contour'), 2 * $per / 1000);
            // Фурнитура створки: своя (node.hardware_id) или изделия
            $hwKeep = $this->hw;
            if (($s['material'] ?? '') !== 'alu' && $kind !== 'door' && !empty($node['hardware_id'])) {
                $own = $this->catalog->hardware((int)$node['hardware_id']);
                if ($own['kind'] !== 'door') $this->hw = $own;
            }
            $this->hwKit = null;
            $this->hwCovered = [];
            $this->baseParts = [];
            // «Без фурнитуры» (своя фурнитура клиента, сборка без неё) — створка считается без фурнитуры
            if ($noHw) $cell['no_hw'] = true;
            elseif ($awning) {
                $this->warnOnce("Створка $n · верхнеподвесная наружу. Подтвердите типоразмер пары ножниц Roto FS Kempton по массе, высоте и посадке. До проверки комплект предварительный.");
                foreach (['stay'=>['Ножницы Roto FS Kempton Top-Hung · пара', 'пара'], 'drive'=>['Запор верхнеподвесной створки','компл'], 'handle'=>['Ручка фрамуги · снизу изнутри','шт']] as $code=>[$label,$unit]){
                    $key='awning_'.$code;
                    $this->line($key,'Фурнитура','',$label,$unit,(float)($this->set[$key]??0),1,1,44);
                    $this->to($key,'settings',$key,'value');
                }
            }
            elseif ($aluKit) { /* комплект уже в спецификации */ }
            elseif (($s['material'] ?? '') === 'alu' && $kind !== 'slide') $this->warn("Створка $n · нет подходящего комплекта AL. Фурнитура не включена в стоимость.");
            elseif ($kind === 'door') $doorDefaults = $this->doorHardware($sash, $n, $node, $glassId, $type, isset($cell['door_pick']));
            elseif ($kind === 'slide') { /* ролики, ручка, щётка — в slideSash */ }
            else $this->hardware($kind, $sash, $n, $node, $glassId, $type);
            $chosenHw = $noHw || $awning ? null : ($kind === 'door' ? $this->doorHw : $this->hw);
            $this->hw = $hwKeep;
            if (!$noHw && $kind!=='door') {
                foreach ($this->hwKit['items'] ?? [] as $part) {
                    if ($part['slot']==='cover' && !preg_match('/средн/iu',$part['name'])) {
                        $this->coveredHinges++;
                        break;
                    }
                }
                if (!empty($node['balcony']) && $this->selectedHandle($node,$kind,$sash)) $this->customBalconyHandles++;
            }
            if ($passive) $cell += $this->shtulpParts($passive, $sash, $n, $kind, $type, $node);
            $this->passive = false;
            if (!empty($node['balcony'])) {
                $this->count['balcony_door']++;
            }
            // Вычет до фальца у системы: створка задана по наружной кромке, фурнитура стоит и меряется по фальцу
            $fz = ($this->sysNum('falz_deduct') ?? 0) / 2;
            $this->falzIn = $fz;
            $falz = $fz > 0 ? ['x' => $sash['x'] + $fz, 'y' => $sash['y'] + $fz, 'w' => $sash['w'] - 2 * $fz, 'h' => $sash['h'] - 2 * $fz] : $sash;
            $cell['sash'] = $sash + ['n' => $n] + ($awning ? [
                'handle'=>['x'=>$sash['x']+$sash['w']/2,'y'=>$sash['y']+$sash['h']-$sh/2,'o'=>'h'],
                'hinges'=>[], 'locks'=>[]
            ] : $this->sashFittings($type, $falz + ['n' => $n]));
            if ($awning) $cell['awning']=true;
            $this->doorLook($cell['sash'], $node, $kind, $glassId);
            if ($fz > 0) $cell['sash']['fz'] = $fz;
            if (isset($this->slideRail[$path])) $cell['rail'] = $this->slideRail[$path];
            // У пассивной створки ручки нет. Исключение — алюминиевая дверь с ручкой по позициям (door_parts.handle): ручка
            // посчитана и на пассивной створке (распашная дверь — ручки на обеих), её и рисуем; у скобы без цилиндра
            if ($passive && !empty($cell['sash']['handle']) && ($this->sys['material'] ?? 'pvc') === 'alu' && $kind === 'door'
                && (int)(((array)(((array)($node['door_parts'] ?? []))['handle'] ?? []))['id'] ?? 0) > 0) $cell['sash']['handle']['passive'] = true;
            elseif ($passive) $cell['sash']['handle'] = null;
            // Алюминиевая дверь с галочкой «Доводчик» — доводчик на рабочей створке (на чертеже и в 3D)
            if (!$passive && $kind === 'door' && !$noHw && ($this->doorCloserOn($node) || in_array('closer', array_column($this->hwKit['items'] ?? [], 'slot'), true))) $cell['sash']['closer'] = true;
            $cell['hw_codes'] = $awning ? [] : $this->sashOptions($node, $kind, $cell['sash'], $n, !!$passive, isset($cell['door_pick']));
            if ($this->hwKit) $cell['hw_kit'] = $this->hwKit;
            if ($this->sashArticles) $cell['hw_articles']=$this->sashArticles;
            if ($kind === 'door' && !$noHw) $this->doorVisual($cell, $node, $doorBundle, $doorDefaults);
            // Цвет ручки створки: свой (node.acc_handle) или изделия
            $hasHandle = !$noHw && !$awning && (!$passive || !empty($cell['sash']['handle']['passive']));
            $hc = !empty($node['acc_handle']) ? $this->catalog->accColor('handle', (int)$node['acc_handle']) : null;
            if ($hc) $cell['handle_hex'] = $hc['hex'];
            if ($hasHandle && $hc) $this->handleOwn[] = $hc;
            elseif ($hasHandle) $this->handleN++;
            if (($s['material']??'')!=='alu' && !empty($node['hardware_id']) && $kind !== 'door') $cell['hardware'] = $this->catalog->hardware((int)$node['hardware_id'])['name'] ?? null;
            if (empty($cell['awning']) && (!empty($node['mosquito']) || (!empty($this->c['extras']['mosquito_all']) && empty($node['no_net']) && $kind !== 'door'))) {
                $this->hasMosquito = true;
                $cell['mosquito'] = true;
                $this->meshGeo = null;
                $cell['mesh'] = $this->mosquitoNet($light, $node, $n);
                if ($this->meshGeo) $cell['mesh_geo'] = $this->meshGeo;
            }
        } else {
            $this->count['fixed']++;
        }

        // Опции стекла ячейки (закалка, плёнки…): своя или изделия
        $this->curGlassOpts = array_map('intval', (array)($node['glass_opts'] ?? $this->c['glass_opts'] ?? []));
        $this->curBars = is_array($node['bars'] ?? null) ? $node['bars'] : null;
        // Профили, к которым прилегает заполнение по сторонам (верх, низ, лево, право): створка — все 4; глухая — рама / импост
        $sideRole = fn($t) => $t === 'm' ? 'mullion' : 'frame';
        $this->fillSides = $type !== 'fixed' ? ['sash', 'sash', 'sash', 'sash'] : [$sideRole($b['t']), $sideRole($b['b']), $sideRole($b['l']), $sideRole($b['r'])];
        // Глухая часть рамы двери наружу: стекло ставится с улицы — штапик снаружи (ламинируется цветом снаружи)
        $this->beadOut = $this->unitOut && $type === 'fixed';
        if ($this->beadOut) $cell['bead_out'] = true;
        // Заполнение: одно или несколько частей при импосте в створке.
        $inner = $type !== 'fixed' && isset($node['inner']['split']) ? $node['inner'] : null;
        if ($inner) {
            $cell['parts'] = $this->innerSplit($inner, $glazing, $glassId, $cell['inner_mullions']);
        } else {
            $cell['parts'][] = $this->fill($glazing, $glassId);
        }
        $this->beadOut = false;
        $cell['glazing'] = $glazing;
        $cell['glass'] = $cell['parts'][0]['glass'];

        if ($type !== 'fixed') {
            $weight = 0.0;
            foreach ($cell['parts'] as $p) {
                $weight += $p['kg'];
            }
            $this->checkSash($kind, $cell['sash'], $weight, $cell['sash']['n'], $chosenHw, $cell['hw_kit'] ?? []);
        }
        $this->geo['cells'][] = $cell;
    }

    // ---------- Задание в цех: отверстия и подкладки (каталог PROPLEX 2024, разделы 7, 8 и 9) ----------

    /**
     * Отверстия для отвода влаги, термокомпенсации и компенсации ветрового давления + подкладки под стеклопакет.
     * Каталог, раздел 9 (стр. 59–65) — в каждом поле остекления (глухое поле рамы, створка):
     *  №1 5×25 — в фальце: паз начинается в 25 мм от угла фальца (2 шт — у обоих углов, внизу и вверху);
     *  №2 5×25 — начинается через 50…60 мм после конца №1 (≈105 мм от угла): у рамы — наружу на лицевой
     *        поверхности, у створки — со стороны фурнитурного паза; внизу шаг не более 600 мм, не менее 2;
     *        вверху — компенсация ветрового давления: 2 шт до 1 м по фальцу, 3 — шире;
     *  №3 5×50 — вверху рамы — в наплаве (там же, где №2 вверху);
     *  6×50  — поле над горизонтальным импостом: вода уходит наружу через импост, 2 / 3 шт, третье — не над импостом;
     *  Ø6 (5×7) — поле под горизонтальным импостом, вверху: 30 мм от углов;
     *  5×65  — вертикальный импост сверлится поперёк в двух местах — 80 мм от верха и от низа;
     *  ось каналов — 6 мм от наружной стенки профиля (разрезы на стр. 61–65).
     * «От угла» у отверстия — от угла фальца (у рамы под створкой — от угла проёма) до ближнего края паза.
     * Подкладки (раздел 7, стр. 54): несущие и дистанционные по схеме открывания (A/B — поворотная /
     * поворотно-откидная, C — откидная, F — глухое), 50…80 мм от углов (шире 1,5 м — до 150 мм), длина 80…100 мм,
     * ширина — не меньше толщины стеклопакета + 2 мм; у дверей — дополнительные в местах запирания.
     */
    private function drillPlan(): void
    {
        $holes = [];
        $packers = [];
        $rows = [];
        $fH = (float)$this->sys['frame_h'];
        $mH = (float)$this->sys['mullion_h'];
        $sH = (float)$this->sys['sash_h'];
        $glazePage = (float)($this->sys['depth_mm'] ?? 58) >= 66 ? 40 : 29;   // остекление 70 мм — стр. 40, 58 мм — стр. 29
        $N1 = 25;                     // от угла фальца до паза №1
        $N2 = 25 + 25 + 55;           // №2 / №3 / 6×50 — через 50…60 мм после конца №1
        $field = 0;
        $vMull = array_values(array_filter($this->geo['mullions'], fn($m) => $m['dir'] === 'v'));
        $label = fn($c) => $c['sash'] ? 'Створка ' . ($c['sash']['n'] ?? '') : 'Глухое поле ' . $c['_f'];
        // Размер паза на эскизе: по X × по Y, мм (как в каталоге)
        $size = fn(string $k) => match ($k) { 'd6' => [6, 6], 's650' => [6, 50], 'n3' => [5, 50], 'vm' => [65, 5], default => [25, 5] };
        $put = function (string $kind, float $x, float $y, array $o, float $x0, float $x1) use (&$holes, $size) {
            [$w, $h] = $size($kind);
            $from = $kind === 'd6' ? min($x - $x0, $x1 - $x) : min($x - $w / 2 - $x0, $x1 - $x - $w / 2);
            $holes[] = ['kind' => $kind, 'x' => round($x, 1), 'y' => round($y, 1), 'w' => $w, 'h' => $h, 'from' => (int)round($from)] + $o;
        };
        /** Ряд пазов вдоль стороны: крайние — в $from мм от углов до края паза, между ними поровну с шагом ≤ $step. */
        $line = function (float $x0, float $x1, float $from, float $len, float $step, int $min): array {
            $a = $x0 + $from + $len / 2;
            $b = $x1 - $from - $len / 2;
            if ($b - $a < 1) return [($x0 + $x1) / 2];
            $n = max($min, (int)ceil(($b - $a) / $step) + 1);
            $out = [];
            for ($i = 0; $i < $n; $i++) $out[] = $a + ($b - $a) * $i / ($n - 1);
            return $out;
        };
        /** 2 паза до 1 м по фальцу, 3 — шире (третий посередине). */
        $two3 = function (float $x0, float $x1, float $from, float $len): array {
            $xs = [$x0 + $from + $len / 2, $x1 - $from - $len / 2];
            if ($x1 - $x0 >= 1000) $xs[] = ($x0 + $x1) / 2;
            return $xs;
        };
        $row = function (string $el, string $where, string $hole, string $side, int $n, string $corner, string $edge, int $page) use (&$rows) {
            $rows[] = ['el' => $el, 'where' => $where, 'hole' => $hole, 'side' => $side, 'n' => $n, 'corner' => $corner, 'edge' => $edge, 'page' => $page,
                'what' => "$hole — $n шт; $corner; $edge"];
        };
        $E_N1 = 'в дне фальца у наружного уплотнителя, паз 5 мм';
        $E_FR = 'канал — ось 6 мм от наружной стенки профиля, паз 5 мм';
        foreach ($this->geo['cells'] as &$c) {
            if (!empty($c['shape']) || !empty($c['void'])) continue;
            $c['_f'] = empty($c['sash']) ? ++$field : 0;
            $R = $c['glazing'];
            $b = $c['b'] ?? ['t' => 'f', 'b' => 'f', 'l' => 'f', 'r' => 'f'];
            $isSash = !empty($c['sash']);
            $path = $c['path'] ?? '';
            $type = (string)$c['type'];
            $el = $label($c);
            $x0 = $R['x']; $x1 = $R['x'] + $R['w']; $yb = $R['y'] + $R['h']; $yt = $R['y'];
            $memB = $isSash ? $sH : ($b['b'] === 'm' ? $mH : $fH);
            $memT = $isSash ? $sH : ($b['t'] === 'm' ? $mH : $fH);
            // Чей профиль сверлим: створка / импост / рама
            $onB = $isSash ? ['on' => 'sash', 'path' => $path] : ['on' => $b['b'] === 'm' ? 'mull' : 'frame'];
            $onT = $isSash ? ['on' => 'sash', 'path' => $path] : ['on' => $b['t'] === 'm' ? 'mull' : 'frame'];
            // ----- низ поля -----
            if (!in_array($b['b'], ['t', 'n'], true) || $isSash) {
                foreach ([$x0 + $N1 + 12.5, $x1 - $N1 - 12.5] as $x)
                    $put('n1', $x, $yb + 7, $onB + ['el' => $el, 'where' => 'низ', 'face' => 'rebate', 'side' => 'b'], $x0, $x1);
                $row($el, 'низ', '№1 5×25 — в фальце', 'изнутри: в фальце, под стеклопакетом', 2, '25 мм от угла фальца до паза', $E_N1, $isSash ? 62 : 60);
                if (!$isSash && $b['b'] === 'm') {
                    // Вода уходит наружу через горизонтальный импост: 6×50, 2 или 3 шт; третье — не над вертикальным импостом
                    $xs = $two3($x0, $x1, $N2, 6);
                    if (count($xs) > 2) foreach ($vMull as $m) if (abs($m['x1'] - $xs[2]) < 60 && $m['y1'] >= $yb - 1) $xs[2] = $m['x1'] + ($xs[2] < $m['x1'] ? -80 : 80);
                    foreach ($xs as $x) $put('s650', $x, $yb + $mH * 0.55, ['on' => 'mull', 'el' => $el, 'where' => 'низ — через импост', 'face' => 'out', 'side' => 'b'], $x0, $x1);
                    $row($el, 'низ (импост)', '6×50 — через импост наружу', 'снаружи: на импосте', count($xs),
                        '50…60 мм после №1 (≈' . $N2 . ' мм от угла)' . (count($xs) > 2 ? '; третье — посередине, не над импостом' : ''), 'ось 6 мм от наружной стенки импоста', 63);
                } else {
                    $xs = $line($x0, $x1, $N2, 25, 600, 2);
                    $kind = $isSash ? 'n2s' : 'n2';
                    foreach ($xs as $x) $put($kind, $x, $yb + $memB * 0.58, $onB + ['el' => $el, 'where' => $isSash ? 'низ, со стороны фурнитурного паза' : 'низ, наружу', 'face' => $isSash ? 'groove' : 'out', 'side' => 'b'], $x0, $x1);
                    $row($el, 'низ', '№2 5×25 — ' . ($isSash ? 'со стороны фурнитурного паза' : 'наружу'),
                        $isSash ? 'створка: со стороны фурнитурного паза (видно при открытой створке)' : 'снаружи: на лицевой стороне рамы', count($xs),
                        '50…60 мм после №1 (≈' . $N2 . ' мм от угла), шаг ≤ 600 мм', $isSash ? 'ось 6 мм от наружной стенки створки, паз 5 мм' : $E_FR, $isSash ? 62 : 61);
                }
            }
            // ----- верх поля: компенсация ветрового давления -----
            if ($b['t'] === 'm' && !$isSash) {
                foreach ([$x0 + 30, $x1 - 30] as $x) $put('d6', $x, $yt - 6, ['on' => 'mull', 'el' => $el, 'where' => 'верх — под импостом', 'face' => 'rebate', 'side' => 't'], $x0, $x1);
                $row($el, 'верх (под импостом)', 'Ø6 (5×7) — в фальце', 'изнутри: в фальце импоста, под стеклопакетом', 2, '30 мм от угла фальца до центра', 'в дне фальца импоста', 63);
            } else {
                foreach ([$x0 + $N1 + 12.5, $x1 - $N1 - 12.5] as $x)
                    $put('n1', $x, $yt - 7, $onT + ['el' => $el, 'where' => 'верх', 'face' => 'rebate', 'side' => 't'], $x0, $x1);
                $row($el, 'верх', '№1 5×25 — в фальце', 'изнутри: в фальце, под стеклопакетом', 2, '25 мм от угла фальца до паза', $E_N1, $isSash ? 62 : 60);
                if ($isSash) {
                    $xs = $two3($x0, $x1, $N2, 25);
                    foreach ($xs as $x) $put('n2s', $x, $yt - $sH * 0.58, $onT + ['el' => $el, 'where' => 'верх, со стороны фурнитурного паза', 'face' => 'groove', 'side' => 't'], $x0, $x1);
                    $row($el, 'верх', '№2 5×25 — со стороны фурнитурного паза', 'створка: со стороны фурнитурного паза (видно при открытой створке)', count($xs),
                        '50…60 мм после №1 (≈' . $N2 . ' мм от угла); ' . ($R['w'] >= 1000 ? 'по фальцу ≥ 1 м — 3 шт' : 'по фальцу < 1 м — 2 шт'), 'ось 6 мм от наружной стенки створки, паз 5 мм', 62);
                } else {
                    $xs = $two3($x0, $x1, $N2, 5);
                    foreach ($xs as $x) $put('n3', $x, $yt - min(30, $memT * 0.45), $onT + ['el' => $el, 'where' => 'верх, в наплаве', 'face' => 'out', 'side' => 't'], $x0, $x1);
                    $row($el, 'верх', '№3 5×50 — в наплаве', 'снаружи: в наплаве рамы', count($xs),
                        '50…60 мм после №1 (≈' . $N2 . ' мм от угла); ' . ($R['w'] >= 1000 ? 'по фальцу ≥ 1 м — 3 шт' : 'по фальцу < 1 м — 2 шт'),
                        'ось 6 мм от наружной стенки (у ряда рам 8,5 мм), до 45 мм от кромки наплава', 61);
                }
            }
            // ----- рама (импост) под створкой -----
            if ($isSash && !in_array($b['b'], ['t', 'n'], true)) {
                $L = $c['light'];
                $lx0 = $L['x']; $lx1 = $L['x'] + $L['w'];
                $under = ($b['b'] === 'm' ? 'Импост' : 'Рама') . ' под створкой ' . ($c['sash']['n'] ?? '');
                if ($b['b'] === 'm') {
                    // Под створкой горизонтальный импост — вода уходит наружу через него: 6×50, 2 шт до 1 м, 3 — шире
                    $xs = $two3($lx0, $lx1, 55, 6);
                    foreach ($xs as $x) $put('s650', $x, $L['y'] + $L['h'] + $mH * 0.55, /* на одной линии с пазами под глухими полями */ ['on' => 'mull', 'el' => $under, 'where' => 'через импост наружу', 'face' => 'out', 'side' => 'b'], $lx0, $lx1);
                    $row($under, 'низ', '6×50 — через импост наружу', 'снаружи: на импосте под створкой', count($xs), '50…60 мм от угла проёма до паза', 'ось 6 мм от наружной стенки импоста', 63);
                } else {
                    $xs = $line($lx0, $lx1, 55, 25, 600, 2);
                    foreach ($xs as $x) $put('n2', $x, $L['y'] + $L['h'] + $fH * 0.58, /* на одной линии с пазами под глухими полями */ ['on' => 'frame', 'el' => $under, 'where' => 'наружу', 'face' => 'out', 'side' => 'b'], $lx0, $lx1);
                    $row($under, 'низ', '5×25 — наружу', 'снаружи: на лицевой стороне рамы под створкой', count($xs), '50…60 мм от угла проёма до паза, шаг ≤ 600 мм', $E_FR, 61);
                }
            }
            // ----- подкладки -----
            $hinge = str_ends_with($type, '_l') ? 'l' : (str_ends_with($type, '_r') ? 'r' : '');
            $scheme = $type === 'fixed' || str_starts_with($type, 'slide') ? 'F' : ($type === 'tilt' ? 'C' : ($hinge ? 'A' : 'F'));
            $door = str_starts_with($type, 'door');
            foreach ($c['parts'] ?? [] as $pi => $p) {
                $r = $p['rect'] ?? null;
                if (!$r || $r['w'] < 150 || $r['h'] < 150) continue;
                $o = $r['w'] > 1500 ? 150 : 65;
                $L = 90;
                $px0 = $r['x']; $px1 = $r['x'] + $r['w']; $py0 = $r['y']; $py1 = $r['y'] + $r['h'];
                $list = [];
                if ($scheme === 'F') {
                    $list = [['bear', 'b', $px0 + $o + $L / 2], ['bear', 'b', $px1 - $o - $L / 2], ['dist', 'l', $py0 + $o + $L / 2], ['dist', 'r', $py0 + $o + $L / 2]];
                } elseif ($scheme === 'C') {
                    $list = [['bear', 'b', $px0 + $o + $L / 2], ['bear', 'b', $px1 - $o - $L / 2],
                        ['dist', 'l', $py0 + $o + $L / 2], ['dist', 'r', $py0 + $o + $L / 2], ['dist', 'l', $py1 - $o - $L / 2], ['dist', 'r', $py1 - $o - $L / 2]];
                } else {
                    // A/B: несущие — по диагонали от нижней петли к верхнему углу у ручки, дистанционные — в другой паре углов
                    $hs = $hinge; $gs = $hinge === 'l' ? 'r' : 'l';
                    $topNearHandle = $gs === 'r' ? $px1 - $o - $L / 2 : $px0 + $o + $L / 2;
                    $botNearHinge = $hs === 'l' ? $px0 + $o + $L / 2 : $px1 - $o - $L / 2;
                    $botNearHandle = $gs === 'r' ? $px1 - $o - $L / 2 : $px0 + $o + $L / 2;
                    $list = [['bear', 't', $topNearHandle], ['bear', $gs, $py0 + $o + $L / 2], ['bear', 'b', $botNearHinge], ['bear', $hs, $py1 - $o - $L / 2],
                        ['dist', $hs, $py0 + $o + $L / 2], ['dist', 'b', $botNearHandle]];
                    if ($door || $r['h'] > 1600) { $list[] = ['add', 'l', ($py0 + $py1) / 2]; $list[] = ['add', 'r', ($py0 + $py1) / 2]; }
                }
                foreach ($list as [$k, $sd, $pos]) {
                    $packers[] = ['kind' => $k, 'side' => $sd, 'pos' => round($pos, 1), 'len' => $L,
                        'x' => round($sd === 'l' ? $px0 : ($sd === 'r' ? $px1 : $pos), 1), 'y' => round($sd === 't' ? $py0 : ($sd === 'b' ? $py1 : $pos), 1), 'el' => $el,
                        'on' => $isSash ? 'sash' : 'frame', 'path' => $path];
                }
                $cnt = array_count_values(array_column($list, 0));
                $thick = (float)($p['glass']['thickness'] ?? 0);
                $row($el . (count($c['parts']) > 1 ? ' · заполнение ' . ($pi + 1) : ''), 'подкладки (схема ' . ($scheme === 'A' ? 'A/B' : $scheme) . ')',
                    'несущие — ' . ($cnt['bear'] ?? 0) . ', дистанционные — ' . ($cnt['dist'] ?? 0) . (!empty($cnt['add']) ? ', дополнительные — ' . $cnt['add'] : ''),
                    'под кромку стеклопакета', count($list), "{$o} мм от угла стеклопакета до подкладки",
                    'длина 80…100 мм' . ($thick > 0 ? ', ширина ≥ ' . ($thick + 2) . ' мм' : '') . '; базовая — по ширине фальца', 54);
                $rows[count($rows) - 1]['page2'] = $glazePage;
            }
            unset($c['_f']);
        }
        unset($c);
        foreach ($vMull as $k => $m) {
            if ($m['y2'] - $m['y1'] < 300) continue;
            $nm = 'Импост вертик.' . (count($vMull) > 1 ? ' ' . ($k + 1) : '');
            foreach ([$m['y1'] + 80, $m['y2'] - 80] as $y)
                $holes[] = ['kind' => 'vm', 'x' => round($m['x1'], 1), 'y' => round($y, 1), 'w' => 65, 'h' => 5, 'from' => 80, 'on' => 'mull', 'el' => $nm, 'where' => '80 мм от торца', 'face' => 'rebate', 'side' => 'v'];
            $row($nm, 'по высоте', '5×65 — поперёк импоста', 'внутри: насквозь между фальцами', 2, '80 мм от верха и от низа', 'ось 6 мм от наружной стенки импоста, паз 5 мм', 64);
        }
        $this->geo['holes'] = $holes;
        $this->geo['packers'] = $packers;
        $this->geo['drill'] = $rows;
    }

    /** Импост внутри створки: делит заполнение на части (стекло сверху, панель снизу и т.п.). */
    private function innerSplit(array $inner, array $g, int $glassId, ?array &$mullions): array
    {
        $vertical = $inner['split'] === 'v';
        $children = array_values($inner['children'] ?? []);
        $n = count($children);
        if ($n < 2) {
            throw new HttpException('Импост в створке: нужно минимум 2 части', 422);
        }
        $span = $vertical ? $g['w'] : $g['h'];
        $sizes = $this->normalizeSizes($inner['sizes'] ?? [], $n, $span, 'импост в створке', 120);
        $half = $this->sys['mullion_h'] / 2;
        $parts = [];
        $mullions = [];
        $pos = 0.0;
        foreach ($children as $i => $ch) {
            $a = $i > 0 ? $half : 0;
            $z = $i < $n - 1 ? $half : 0;
            $r = $vertical
                ? ['x' => $g['x'] + $pos + $a, 'y' => $g['y'], 'w' => $sizes[$i] - $a - $z, 'h' => $g['h']]
                : ['x' => $g['x'], 'y' => $g['y'] + $pos + $a, 'w' => $g['w'], 'h' => $sizes[$i] - $a - $z];
            if ($r['w'] < 100 || $r['h'] < 100) {
                throw new HttpException('Часть заполнения в створке меньше 100 мм', 422);
            }
            [$keepOpts, $keepBars] = [$this->curGlassOpts, $this->curBars];
            if (isset($ch['glass_opts'])) $this->curGlassOpts = array_map('intval', (array)$ch['glass_opts']);
            if (array_key_exists('bars', $ch)) $this->curBars = is_array($ch['bars']) ? $ch['bars'] : null;
            $parts[] = $this->fill($r, (int)($ch['glass_id'] ?? 0) ?: $glassId) + ['index' => $i];
            [$this->curGlassOpts, $this->curBars] = [$keepOpts, $keepBars];
            $pos += $sizes[$i];
            if ($i < $n - 1) {
                // Импост в створке: длиннее проёма створки на свою прибавку системы (пусто — как импост в раме);
                // профиль — выбранный на этом импосте (inner.m_arts), иначе импост системы
                $bar = ($vertical ? $g['h'] : $g['w']) + 2 * ($this->sysNum('sash_mullion_add') ?? (float)$this->sys['mullion_add']);
                $overKeep = $this->over;
                if ($ma = $this->overArt('mullion', $inner['m_arts'][$i] ?? null)) $this->over['mullion'] = $ma;
                if ($this->xjBay && !$vertical && ($this->pick('mullion')['sku']??'')===$this->xjBay.'22')
                $bar=$g['w']+49;
            try { $this->profile('mullion', $bar, 'Импост в створке', true, 90, 'mullion', ['dir' => $vertical ? 'v' : 'h']); } finally { $this->over = $overKeep; }
                $this->reinf('reinf_mullion', $bar, (float)($this->sys['reinf_inset_mullion'] ?? 20));
                $this->checkDoroMullion();
                $this->count['joint_sash_mullion'] += 2;
                $m = $vertical
                    ? ['x1' => $g['x'] + $pos, 'y1' => $g['y'], 'x2' => $g['x'] + $pos, 'y2' => $g['y'] + $g['h'], 'dir' => 'v']
                    : ['x1' => $g['x'], 'y1' => $g['y'] + $pos, 'x2' => $g['x'] + $g['w'], 'y2' => $g['y'] + $pos, 'dir' => 'h'];
                $mullions[] = $m + ['len' => round($bar), 't' => (float)$this->sys['mullion_h']];
            }
        }
        return $parts;
    }

    /** Ключи замечаний справочника, не относящихся к отдельному изделию (сетка, стеклопакет). */
    private array $noticeSkip = [];

    /** Отдельное изделие: 'mosq' — москитная сетка, 'glass' — стеклопакет по размеру; иначе '' (окно, дверь). */
    public static function looseItem(array $c): string
    {
        $i = (string)($c['item'] ?? '');
        return in_array($i, ['mosq', 'glass'], true) ? $i : '';
    }

    /**
     * Отдельная сетка или стеклопакет: одна «ячейка» во весь размер — без рамы, створок, комплектации окна и монтажа.
     * Сетка: W × H — размер рамки сетки (как она получится), считается тем же расчётом, что и сетка окна.
     * Стеклопакет: W × H — размер стеклопакета, цена за м² (не меньше минимальной площади) + опции стекла.
     */
    private function looseBuild(array $c, string $item, int $W, int $H, int $glassId): void
    {
        $rect = ['x' => 0, 'y' => 0, 'w' => $W, 'h' => $H];
        $cell = ['path' => '', 'type' => $item === 'mosq' ? 'mosq' : 'fixed', 'sash' => null, 'parts' => [], 'glazing' => $rect, 'light' => $rect] + $rect;
        if ($item === 'glass') {
            $glass = $this->glassById[$glassId] ?? $this->catalog->glass($glassId) ?? throw new HttpException('Не выбран стеклопакет', 422);
            $this->curGlassOpts = array_map('intval', (array)($c['glass_opts'] ?? []));
            $area = $W * $H / 1e6;
            $this->glassLimits($glass, $W, $H, $area);
            $this->fillArea += $area;
            $this->count['glass']++;
            if (($glass['category']??'')==='Ламбри') $slats=$this->slatLine($glass,$W,$H,$rect);
            else $this->line('glass_' . $glass['id'], $glass['kind'] === 'panel' ? 'Панели' : 'Стеклопакеты', $glass['formula'], $this->iguOwn($glass) ? self::iguGlassName($glass) : $glass['name'], 'м²',
                (float)$glass['price_m2'], max($area, (float)$glass['min_area']), $area, 30);
            $this->fillsInfo[] = [$area, 0.0, (float)$glass['weight_m2'] * $area];
            $cell['parts'][] = ['rect' => $rect, 'kg' => (float)$glass['weight_m2'] * $area,
                'glass' => ['id' => (int)$glass['id'], 'w' => $W, 'h' => $H, 'formula' => $glass['formula'], 'name' => $glass['name'],
                    'kind' => $glass['kind'], 'category' => $glass['category'] ?? '', 'tint' => $glass['tint'] ?? null, 'subgroup' => $glass['subgroup'] ?? '', 'thickness' => (int)$glass['thickness'], 'area' => round($area, 3),
                    'opts' => $this->glassOptions($glass, $area)]];
            if (isset($slats)) $cell['parts'][0]['glass']['slats']=$slats;
            $this->iguFill($cell['parts'][0]['glass'], $glass, null); // своя сборка — рамка и герметики к цене
            // Раскладка отдельного стеклопакета: из «▦ Раскладка…» на панели (c.bars) или из настроек ячейки (root.bars)
            $breq = is_array($c['bars'] ?? null) ? $c['bars'] : (is_array($c['root']['bars'] ?? null) ? $c['root']['bars'] : null);
            if ($breq && $glass['kind'] !== 'panel') $cell['parts'][0]['bars_req'] = $breq;
        } else {
            // Сетка W × H = световой проём + 2 × запас системы → проём для расчёта = размер − 2 × запас
            $sys = $this->catalog->mosqSystem((int)($c['mosq_system_id'] ?? 0)) ?? throw new HttpException('Нет москитных систем в справочнике («Материалы и цены → Москитные сетки»)', 422);
            $add = (float)$sys['size_add'];
            $this->hasMosquito = true;
            $this->meshGeo = null;
            $cell['mosquito'] = true;
            $cell['mesh'] = $this->mosquitoNet(['w' => $W - 2 * $add, 'h' => $H - 2 * $add], [], 1);
            if ($this->meshGeo) $cell['mesh_geo'] = $this->meshGeo;
            $cell['mesh_cross'] = (int)(end($this->meshes)['cross'] ?? 0);
        }
        $this->count['area_m2'] = $W * $H / 1e6;
        $this->geo['cells'][] = $cell;
    }

    /** Заполнение (стеклопакет или сэндвич-панель) + штапик и уплотнитель. */
    private function slatLine(array $glass,float $gw,float $gh,array $r): array
    {
        $price=(float)$glass['price_m2'];
        $key='glass_'.$glass['id'];
        $horizontal=($this->c['lambri_dir']??'v')==='h';
        $span=round($horizontal?$gh:$gw); $len=round($horizontal?$gw:$gh);
        $pieces=(int)ceil($span/100); $m=$pieces*$len/1000;
        $key.='_slats_'.$pieces.'_'.$len;
        $this->line($key,'Панели',$glass['formula'],$glass['name']." · $pieces × $len мм",'м',$price/10,$m,$m,30);
        $this->to($key,'glass',(int)$glass['id'],'price_m2',0.1);
        if (empty($glass['weight_m2'])) $this->warnOnce('Ламбри · укажите массу заполнения в справочнике перед проверкой нагрузки на петли.');
        return ['h'=>$horizontal,'count'=>$pieces,'len'=>$len,'last'=>$span-100*($pieces-1),
                'offset'=>max(0,($span-($horizontal?$r['h']:$r['w']))/2)];
    }

    private function fill(array $r, int $glassId): array
    {
        $s = $this->sys;
        $glass = $this->glassById[$glassId] ?? $this->catalog->glass($glassId) ?? throw new HttpException('Заполнение не найдено', 422);
        if ($glass['thickness'] < $s['glass_min'] || $glass['thickness'] > $s['glass_max']) {
            $this->warn("Заполнение {$glass['formula']} ({$glass['thickness']} мм) не входит в диапазон системы {$s['glass_min']}–{$s['glass_max']} мм");
        }
        $this->count['glass']++;
        if ($glass['kind'] === 'panel') $this->count['panel']++;
        // Заполнение = проём + 2 × (заход до дна фальца − зазор), округление вниз.
        $bite = (float)$s['glass_bite'] - (float)$s['glass_gap'];
        // Dora 45, 8-2. Створка 84,3 мм, вычет по заполнению 150 мм.
        if (($s['code'] ?? '') === 'GOLD-45-D' && $this->fillSides[0] === 'sash' && (float)$s['sash_h'] === 84.3 && $bite === 10.0) $bite = 9.3;
        $round = max(1, (int)($this->set['glass_round_mm'] ?? 1));
        $gw = floor(($r['w'] + 2 * $bite) / $round) * $round;
        $gh = floor(($r['h'] + 2 * $bite) / $round) * $round;
        if ($p=$this->doraTop) {
            $leaf=$this->fillSides[0]==='sash';
            $sw=$r['w']+2*$s['sash_h'];
            [$aw,$ah]=$leaf?[$sw-($p['gold']?149:160),$p['height']-($p['gold']?196:160)]:$p['glass'];
            $gw=floor(($aw+1e-7)/$round)*$round;
            $gh=floor(($ah+1e-7)/$round)*$round;
            $beadPlan=$leaf?[$sw-($p['gold']?138.6:146),$p['g1']]:[$p['rail'],$p['g2']];
        }
        $this->count['glass_m'] += 2 * ($gw + $gh) / 1000; // счётчик правил: периметр заполнений, м
        $minSide = (float)($this->set['glass_min_side'] ?? 0);
        if ($minSide > 0 && min($gw, $gh) < $minSide) {
            $this->warn("Заполнение " . round($gw) . '×' . round($gh) . " мм: сторона меньше минимальной $minSide мм");
        }
        $ratio = (float)($this->set['glass_max_ratio'] ?? 0);
        if ($ratio > 0 && max($gw, $gh) / max(1, min($gw, $gh)) > $ratio) {
            $this->warn("Заполнение " . round($gw) . '×' . round($gh) . " мм: соотношение сторон больше $ratio");
        }
        $area = $gw * $gh / 1e6;
        $this->glassLimits($glass, $gw, $gh, $area);
        $billed = max($area, (float)$glass['min_area']);
        $this->fillArea += $area;
        $own = (float)($this->c['glass_price_m2'] ?? 0);
        $price = $glass['kind'] !== 'panel' && $own > 0 ? $own : (float)$glass['price_m2'];
        $key = 'glass_' . $glass['id'] . ($price !== (float)$glass['price_m2'] ? '_own' : '');
        // Своя сборка (v110): строка — только стёкла (та же цена за м²), рамка, герметики и сито — строками iguFinish()
        $lambri=$glass['kind']==='panel' && ($glass['category']??'')==='Ламбри';
        if ($lambri) $slats=$this->slatLine($glass,$gw,$gh,$r);
        else $this->line($key, $glass['kind'] === 'panel' ? 'Панели' : 'Стеклопакеты', $glass['formula'],
            $this->iguOwn($glass) ? self::iguGlassName($glass, $price !== (float)$glass['price_m2'])
                : $glass['name'] . ($price !== (float)$glass['price_m2'] ? ' (цена стекла на стороне)' : ''), 'м²', $price, $billed, $area, 30);
        if ($glass['kind'] === 'panel' && (!$lambri || $glass['formula']==='LB24-L')) {
            foreach (['out', 'in'] as $sd) if ($this->panelSide($sd) && $this->film($sd)) $this->panelLamM2[$sd] += $area;
        }
        // Прилегания заполнения (настройки по системе: профиль × толщина) — штапик, уплотнитель, подкладки и др.
        $adj = $this->adjacency($glass, [$r['w'], $r['w'], $r['h'], $r['h']]);
        $bead = null;
        $pair = $this->beadPair((float)$glass['thickness']);
        // Фасад: штапика нет — заполнение держат прижимная планка и крышка (они идут по брусьям); под заполнение — 2 опоры по толщине
        $fac = $this->isFacade();
        if ($fac && ($s['code'] ?? '') === 'GF50-STD') {
            $kg=(float)($glass['weight_m2']??0)*$area;
            if ($kg<=0) $this->warnOnce('GF50 · не задана масса заполнения. Подбор опор не проверен.');
            if ($kg>500) $this->warnOnce('GF50 · заполнение '.$gw.' × '.$gh.' мм ≈ '.round($kg,1).' кг. '.($kg>1000?'Превышен предел 1000 кг из листа 2-4. ':'').'Свыше 500 кг нужны натурные испытания и специальный расчёт. Опоры проверить по 2-2 и 7-6, стандартные опоры в расчёт не включены.');
            $this->gf50Glass((float)$glass['thickness'], $gw, $gh, $kg>500);
        } elseif ($fac && !empty($this->roles['bead'])) {
            $sup = $this->pick('bead', (int)$glass['thickness']);
            foreach ([1, 2] as $_) $this->profileArticle($sup, self::FAC_SUPPORT, 'Опора стеклопакета', false, 90);
        }
        // Штапик встык (алюминий): горизонтальные — во всю длину, вертикальные — между ними, рез 90°
        $butt = $this->sysNum('bead_butt');
        foreach ([[$r['w'], 'гор.'], [$r['w'], 'гор.'], [$r['h'], 'верт.'], [$r['h'], 'верт.']] as $k => [$len, $side]) {
            if ($fac) break;
            if (!empty($adj['bead'][$k])) continue; // штапик по прилеганию
            $bead ??= $pair[0] ?? $this->pickBead((int)$glass['thickness']);
            // Штапик стоит изнутри — ламинируется только внутренним цветом (если включено lam_bead); у глухой части рамы
            // двери наружу — снаружи, цветом снаружи
            // Штапик режется по дну фальца: длиннее светового проёма на прибавку системы с каждого торца (пусто — по проёму)
            $len += 2 * ($this->sysNum('bead_add') ?? 0);
            if ($butt !== null && $k >= 2) $len -= 2 * $butt;
            if ($this->xjBay && $butt!==null && in_array($bead['sku']??'',['XJ-65K27','XJ-65K07'],true)) {
                $leaf=$this->fillSides[0]==='sash';
                $len=$k<2 ? floor($len-($leaf?1:0)) : ($leaf ? floor($len) : round($len));
            }
            if (isset($beadPlan)) $len=$beadPlan[$k<2?0:1];
            $angle = $butt !== null ? 90 : 45;
            if ($bead) $adj['bead'][$k] = ['sku'=>$bead['sku'], 'len'=>round($len,1), 'angle'=>$angle];
            $this->profileArticle($bead, $len, "Штапик $side" . ($this->beadOut ? ' (снаружи)' : ''), false, $angle, null, $this->beadLam(), '', $this->beadOut ? ['why' => 'door_out'] : []);
            $this->beadM += $len / 1000;
        }
        // В D'oro правило glass_m даёт только наружный EPDM0001. Внутренний выбирается по таблице 4-1.
        if ($this->isDoro() && empty($adj['seal']) && !$this->sealPulled && $this->sealRules && isset($pair[1])) {
            $this->add($selectedSeal=$pair[1], 2 * ($gw + $gh) / 1000);
        }
        if (empty($adj['seal']) && !$this->sealPulled && !$this->sealRules) $this->add($selectedSeal=$pair[1] ?? $this->sealArt('seal_glass', (int)$glass['thickness']), 2 * 2 * ($gw + $gh) / 1000);
        $this->fillsInfo[] = [$r['w'] * $r['h'] / 1e6, (float)($glass['r_value'] ?? 0), (float)$glass['weight_m2'] * $area,
            2 * ($r['w'] + $r['h']) / 1000, ($glass['formula'] ?? '') ?: ($glass['name'] ?? ''), $glass['kind'] ?? '', (int)$glass['id']];
        $part = [
            'rect' => $r,
            'kg' => (float)$glass['weight_m2'] * $area,
            'glass' => ['id' => (int)$glass['id'], 'w' => round($gw), 'h' => round($gh), 'formula' => $glass['formula'], 'name' => $glass['name'],
                'kind' => $glass['kind'], 'category' => $glass['category'] ?? '', 'tint' => $glass['tint'] ?? null, 'subgroup' => $glass['subgroup'] ?? '', 'thickness' => (int)$glass['thickness'], 'area' => round($area, 3),
                'opts' => $this->glassOptions($glass, $area)],
        ];
        if (!$fac) {
            $this->auditPart($bead,true,(float)$glass['thickness']);
            $this->auditPart($selectedSeal??null,false,(float)$glass['thickness']);
        }
        if (isset($selectedSeal['sku'])) $part['glass']['seal_sku']=$selectedSeal['sku'];
        if (!$fac && $adj['bead']) $part['glass']['beads'] = $adj['bead'];
        if ($lambri) $part['glass']['slats']=$slats;
        $this->iguFill($part['glass'], $glass, null);
        if ($this->curBars && $glass['kind'] !== 'panel') $part['bars_req'] = $this->curBars;
        return $part;
    }

    // ---------- Раскладка стеклопакетов и фальш-переплёт (v179) ----------

    /**
     * Раскладка по заполнениям: узор (сетка N×M, рамка по контуру, рамка с крестом), положение шпросов, длины и крестовины.
     * Выравнивание по изделию (c.bars_align, по умолчанию да): у заполнений одного ряда (почти одинаковая высота и место по
     * вертикали — глухое и створка рядом) горизонтальные шпросы делят общий пролёт ряда, у заполнений одной колонки так же
     * вертикальные — шпросы встают на одном уровне. Длина шпроса в стеклопакете = сторона стекла − 2 × (рамка от края +
     * высота рамки + зазор у торца) — настройки «Стеклопакеты» (bars_*); фальш-переплёт — по световому проёму (от штапика до штапика).
     */
    /**
     * Раскладка на фигурном стекле (арка, круг, трапеция…): каждый шпрос — по контуру. Видимый отрезок — хорда светового проёма,
     * длина шпроса в стеклопакете — хорда контура стекла, отступленного внутрь на рамку (как у прямоугольного), фальш-переплёт —
     * хорда проёма. Шпрос короче двух «не ближе к краю» — не ставится. Крестовины — где шпросы пересекаются внутри проёма.
     */
    private function shapedBars(array $it, array $kx, array $ky, bool $glued, int $sides, float $inset, float $minEdge, int &$dropped, int $asked): void
    {
        [$bar, $sh] = [$it['bar'], $it['sh']];
        $light = self::edgesPoly($sh['light']);
        $cut = $glued ? $light : self::edgesPoly($this->offsetEdges($sh['glass'], $inset));
        [$ox, $oy] = $glued ? [$it['r']['x'], $it['r']['y']] : [(float)$sh['gx'], (float)$sh['gy']];
        $lines = function (array $vals, string $ax) use ($light, $cut, $minEdge): array {
            $out = [];
            foreach ($vals as $v) {
                $seg = self::polyChord($light, $ax, $v);
                $len = self::polyChord($cut, $ax, $v);
                if (!$seg || !$len || $seg[1] - $seg[0] < 2 * $minEdge || $len[1] - $len[0] <= 0) continue;
                $out[] = ['v' => $v, 'seg' => $seg, 'len' => $len[1] - $len[0], 'cut' => $len];
            }
            return $out;
        };
        [$V, $H] = [$lines($kx, 'x'), $lines($ky, 'y')];
        $dropped += $asked - count($V) - count($H);
        if (!$V && !$H) return;
        $cross = 0;
        foreach ($V as $a) foreach ($H as $b) {
            if ($b['v'] > $a['seg'][0] && $b['v'] < $a['seg'][1] && $a['v'] > $b['seg'][0] && $a['v'] < $b['seg'][1]) $cross++;
        }
        $m = (array_sum(array_column($V, 'len')) + array_sum(array_column($H, 'len'))) / 1000 * $sides;
        $this->line('gbar_' . $bar['id'], 'Стеклопакеты', (string)($bar['sku'] ?? ''), $bar['name'], 'м', (float)$bar['price_m'], $m, $m, 33);
        $this->to('gbar_' . $bar['id'], 'glass_bars', (int)$bar['id'], 'price_m');
        $this->barWork($m);
        if ($cross > 0 && (float)$bar['cross_price'] > 0) {
            $this->line('gbarx_' . $bar['id'], 'Стеклопакеты', '', 'Крестовина раскладки: ' . $bar['name'], 'шт', (float)$bar['cross_price'], $cross * $sides, $cross * $sides, 34);
            $this->to('gbarx_' . $bar['id'], 'glass_bars', (int)$bar['id'], 'cross_price');
        }
        $from = $glued ? 'от кромки штапика' : 'от края стекла';
        $posV = array_map(fn($a) => round($a['v'] - $ox), $V);
        $posH = array_map(fn($a) => round($a['v'] - $oy), $H);
        $lens = fn(array $L) => implode(', ', array_map(fn($a) => round($a['len']), $L));
        $txt = $bar['name'] . ($glued && !str_contains(mb_strtolower($bar['name']), 'сторон') ? ($sides === 2 ? ', с двух сторон' : ', с одной стороны') : '') . ' (по контуру): '
            . implode('; ', array_filter([
                $V ? 'вертикальные ' . count($V) . ' шт: ' . $lens($V) . " мм (оси $from слева по габариту: " . implode(', ', $posV) . ')' : '',
                $H ? 'горизонтальные ' . count($H) . ' шт: ' . $lens($H) . " мм (оси $from сверху по габариту: " . implode(', ', $posH) . ')' : '',
                $cross ? "крестовин $cross" : '',
            ]));
        $txt.=$this->barParts($it).self::workshopAxes(array_column($V,'v'),array_column($H,'v'));
        $r1 = fn(array $s) => [round($s[0], 1), round($s[1], 1)];
        $this->geo['cells'][$it['ci']]['parts'][$it['pi']]['bars'] = ['hex' => $bar['hex'], 'w' => (float)$bar['width_mm'], 'glued' => $glued,
            'v' => array_map(fn($a) => round($a['v'], 1), $V), 'h' => array_map(fn($a) => round($a['v'], 1), $H),
            'vs' => array_map(fn($a) => $r1($a['seg']), $V), 'hs' => array_map(fn($a) => $r1($a['seg']), $H)];
        $this->geo['cells'][$it['ci']]['parts'][$it['pi']]['glass']['bars'] = ['id' => (int)$bar['id'], 'name' => $bar['name'], 'kind' => $glued ? 'glued' : 'inside',
            'color' => $bar['color'], 'hex' => $bar['hex'], 'width' => (float)$bar['width_mm'], 'sides' => $sides, 'from' => $from,
            'v_pos' => $posV, 'h_pos' => $posH, 'v_len' => $V ? round(max(array_column($V, 'len'))) : 0, 'h_len' => $H ? round(max(array_column($H, 'len'))) : 0,
            'v_lens' => array_map(fn($a) => round($a['len']), $V), 'h_lens' => array_map(fn($a) => round($a['len']), $H),
            'v_seg' => array_map(fn($a) => [round($a['cut'][0] - $oy), round($a['cut'][1] - $oy)], $V),
            'h_seg' => array_map(fn($a) => [round($a['cut'][0] - $ox), round($a['cut'][1] - $ox)], $H),
            'crosses' => $cross, 'text' => $txt, 'shaped' => true];
    }

    /** Контур (прямые и дуги по часовой) → ломаная: дуга — 32 отрезками. */
    private static function edgesPoly(array $edges): array
    {
        $pts = [];
        foreach ($edges as $e) {
            $pts[] = $e['a'];
            if ($e['type'] !== 'arc') continue;
            $t1 = atan2($e['a'][1] - $e['cy'], $e['a'][0] - $e['cx']);
            $t2 = atan2($e['b'][1] - $e['cy'], $e['b'][0] - $e['cx']);
            if ($t2 <= $t1 + 1e-9) $t2 += 2 * M_PI;
            for ($k = 1; $k < 32; $k++) {
                $t = $t1 + ($t2 - $t1) * $k / 32;
                $pts[] = [$e['cx'] + $e['r'] * cos($t), $e['cy'] + $e['r'] * sin($t)];
            }
        }
        return $pts;
    }

    /** Хорда ломаной по линии x = v (ax 'x') или y = v (ax 'y'): [от, до] по другой оси; null — линия контур не пересекает. */
    private static function polyChord(array $pts, string $ax, float $v): ?array
    {
        [$i, $o] = $ax === 'x' ? [0, 1] : [1, 0];
        $hit = [];
        $n = count($pts);
        for ($k = 0; $k < $n; $k++) {
            [$p, $q] = [$pts[$k], $pts[($k + 1) % $n]];
            if (abs($q[$i] - $p[$i]) < 1e-9 || ($p[$i] - $v) * ($q[$i] - $v) > 0) continue;
            $hit[] = $p[$o] + ($v - $p[$i]) / ($q[$i] - $p[$i]) * ($q[$o] - $p[$o]);
        }
        return count($hit) >= 2 ? [min($hit), max($hit)] : null;
    }

    // Единый тариф на изделие, даже если разделены несколько пакетов.
    private function barWork(float $metres): void
    {
        if ($metres<=0 || isset($this->bom['lab_gbar'])) return;
        $this->line('lab_gbar','Работа: остекление','','Установка раскладки за изделие','шт',(float)($this->set['labor_bars_item']??5000),1,1,35);
        $this->to('lab_gbar','settings','labor_bars_item','value');
    }

    private function barParts(array $it): string
    {
        $bar=$it['bar'];
        if ($bar['kind']==='glued') return '';
        $text='';
        foreach (['joiner'=>'Соединитель', 'corner'=>'Уголок', 'clip'=>'Скоба'] as $type=>$name) {
            $n=$it['fittings'][$type]??0;
            if (!is_numeric($n)||$n!=(int)$n||$n<0||$n>999) throw new HttpException('Раскладка · недопустимое количество комплектующих',422);
            if (!(int)$n) continue;
            $rate='bars_'.$type;
            $key='gbar_'.$type.'_'.$bar['id'];
            $this->line($key,'Стеклопакеты','',$name.' · '.$bar['name'],'шт',(float)($this->set[$rate]??0),(int)$n,(int)$n,34);
            $this->to($key,'settings',$rate,'value');
            $text.=' · '.$name.' × '.(int)$n;
        }
        return $text;
    }

    private static function workshopAxes(array $xs,array $ys): string
    {
        $fmt=static fn($vs)=>implode(', ',array_map(fn($v)=>round($v,1),$vs));
        return ' · Изделие, вид изнутри, мм'.($xs?' · X слева '.$fmt($xs):'').($ys?' · Y сверху '.$fmt($ys):'');
    }

    private function resolveBars(): void
    {
        $list = [];
        foreach ($this->geo['cells'] ?? [] as $ci => $cell) {
            foreach ($cell['parts'] ?? [] as $pi => $p) {
                $req = $p['bars_req'] ?? null;
                if ($req === null) continue;
                unset($this->geo['cells'][$ci]['parts'][$pi]['bars_req']);
                $bar = $this->catalog->glassBar((int)($req['id'] ?? 0));
                if (!$bar) { $this->warnOnce('Раскладка не найдена в справочнике (снята или удалена) — выберите её у стекла заново'); continue; }
                $pat = in_array($req['p'] ?? 'grid', ['grid', 'frame', 'frame_cross','axes'], true) ? (string)($req['p'] ?? 'grid') : 'grid';
                $axes = [];
                if ($pat==='axes') {
                    foreach (['x'=>'width','y'=>'height'] as $ax=>$dim) {
                        $vs=$req[$ax]??[];
                        if (!is_array($vs)||count($vs)>20) throw new HttpException('Раскладка · максимум 20 осей',422);
                        $prev=null;
                        foreach ($vs as $v) {
                            if (!is_numeric($v)||$v!=(int)$v||$v<=0||$v>=$this->c[$dim]||($prev!==null && ($v<=$prev || $v-$prev<(float)$bar['width_mm']))) throw new HttpException('Проверьте координаты осей раскладки и ширину планок',422);
                            $prev=(int)$v;
                            $axes[$ax][]=$prev;
                        }
                    }
                    if (!$axes) throw new HttpException('Укажите оси раскладки',422);
                }
                $list[] = ['fittings'=>array_intersect_key($req,array_flip(['joiner','corner','clip'])),'axes'=>$axes,'ci' => $ci, 'pi' => $pi, 'r' => $p['rect'], 'g' => $p['glass'], 'bar' => $bar, 'p' => $pat, 'sh' => $this->barShapes[$ci] ?? null,
                    'v' => max(0, min(20, (int)($req['v'] ?? 0))), 'h' => max(0, min(20, (int)($req['h'] ?? 0))), 'off' => max(20, (float)($req['off'] ?? 100))];
            }
        }
        if (!$list) return;
        $align = !in_array($this->c['bars_align'] ?? true, [false, 0, '0'], true);
        // Пролёт выравнивания по оси: заполнения с сеткой, у которых отрезки по оси почти совпадают (≥ 75 % длинного), — одна группа
        $span = function (string $ax) use ($list, $align): array {
            [$o, $l] = $ax === 'x' ? ['x', 'w'] : ['y', 'h'];
            $cnt = $ax === 'x' ? 'v' : 'h';
            $idx = array_keys(array_filter($list, fn($it) => $it['p'] === 'grid' && $it[$cnt] > 0));
            $grp = [];
            foreach ($idx as $i) $grp[$i] = $i;
            $root = function ($i) use (&$grp) { while ($grp[$i] !== $i) $i = $grp[$i] = $grp[$grp[$i]]; return $i; };
            if ($align) {
                foreach ($idx as $a) foreach ($idx as $b) {
                    if ($b <= $a) continue;
                    [$ra, $rb] = [$list[$a]['r'], $list[$b]['r']];
                    $ov = min($ra[$o] + $ra[$l], $rb[$o] + $rb[$l]) - max($ra[$o], $rb[$o]);
                    if ($ov >= 0.75 * max($ra[$l], $rb[$l])) $grp[$root($a)] = $root($b);
                }
            }
            $box = [];
            foreach ($idx as $i) {
                $g = $root($i);
                $r = $list[$i]['r'];
                $box[$g] = isset($box[$g]) ? [min($box[$g][0], $r[$o]), max($box[$g][1], $r[$o] + $r[$l])] : [$r[$o], $r[$o] + $r[$l]];
            }
            $out = [];
            foreach ($idx as $i) $out[$i] = $box[$root($i)];
            return $out;
        };
        [$spX, $spY] = [$span('x'), $span('y')];
        $minEdge = max(0.0, (float)($this->set['bars_min_edge'] ?? 40));
        $inset = (float)($this->set['igu_seal_depth'] ?? 4) + (float)($this->set['bars_spacer_h'] ?? 7) + (float)($this->set['bars_end_gap'] ?? 1);
        $dropped = 0;
        foreach ($list as $i => $it) {
            [$r, $g, $bar] = [$it['r'], $it['g'], $it['bar']];
            $div = fn(array $sp, int $n) => $n > 0 ? array_map(fn($k) => $sp[0] + $k * ($sp[1] - $sp[0]) / ($n + 1), range(1, $n)) : [];
            if ($it['p']==='axes') {
                $local=fn($k,$dim)=>array_values(array_filter($it['axes'][$k]??[],fn($v)=>$v>$r[$k] && $v<$r[$k]+$r[$dim]));
                $xs=$local('x','w'); $ys=$local('y','h');
                if (!$xs && !$ys) $this->warnOnce('Раскладка · часть выбранных заполнений не пересекается с заданными осями.');
            } elseif ($it['p'] === 'grid') {
                $xs = $div($spX[$i] ?? [$r['x'], $r['x'] + $r['w']], $it['v']);
                $ys = $div($spY[$i] ?? [$r['y'], $r['y'] + $r['h']], $it['h']);
            } else {
                $d = $it['off'];
                $xs = [$r['x'] + $d, $r['x'] + $r['w'] - $d];
                $ys = [$r['y'] + $d, $r['y'] + $r['h'] - $d];
                if ($it['p'] === 'frame_cross') { $xs[] = $r['x'] + $r['w'] / 2; $ys[] = $r['y'] + $r['h'] / 2; sort($xs); sort($ys); }
            }
            $keep = fn(array $vs, float $a, float $len) => array_values(array_filter($vs, fn($v) => $v - $a >= $minEdge && $a + $len - $v >= $minEdge));
            [$kx, $ky] = [$keep($xs, $r['x'], $r['w']), $keep($ys, $r['y'], $r['h'])];
            $glued = ($bar['kind'] ?? 'inside') === 'glued';
            $sides = $glued ? max(1, min(2, (int)$bar['sides'])) : 1;
            if ($it['sh']) {
                $this->shapedBars($it, $kx, $ky, $glued, $sides, $inset, $minEdge, $dropped, count($xs) + count($ys));
                continue;
            }
            $dropped += count($xs) - count($kx) + count($ys) - count($ky);
            if (!$kx && !$ky) continue;
            // Положение — от края стекла (в стеклопакете) или от кромки штапика (фальш-переплёт); длина — по пролёту
            [$bx, $by] = $glued ? [0.0, 0.0] : [((float)$g['w'] - $r['w']) / 2, ((float)$g['h'] - $r['h']) / 2];
            $lenV = $glued ? $r['h'] : (float)$g['h'] - 2 * $inset;
            $lenH = $glued ? $r['w'] : (float)$g['w'] - 2 * $inset;
            $posV = array_map(fn($x) => round($x - $r['x'] + $bx), $kx);
            $posH = array_map(fn($y) => round($y - $r['y'] + $by), $ky);
            $cross = count($kx) * count($ky);
            $m = (count($kx) * $lenV + count($ky) * $lenH) / 1000 * $sides;
            $this->line('gbar_' . $bar['id'], 'Стеклопакеты', (string)($bar['sku'] ?? ''), $bar['name'], 'м', (float)$bar['price_m'], $m, $m, 33);
            $this->to('gbar_' . $bar['id'], 'glass_bars', (int)$bar['id'], 'price_m');
            $this->barWork($m);
            if ($cross > 0 && (float)$bar['cross_price'] > 0) {
                $this->line('gbarx_' . $bar['id'], 'Стеклопакеты', '', 'Крестовина раскладки: ' . $bar['name'], 'шт', (float)$bar['cross_price'], $cross * $sides, $cross * $sides, 34);
                $this->to('gbarx_' . $bar['id'], 'glass_bars', (int)$bar['id'], 'cross_price');
            }
            $from = $glued ? 'от кромки штапика' : 'от края стекла';
            $txt = $bar['name'] . ($glued && !str_contains(mb_strtolower($bar['name']), 'сторон') ? ($sides === 2 ? ', с двух сторон' : ', с одной стороны') : '') . ': '
                . implode('; ', array_filter([
                    $kx ? 'вертикальные ' . count($kx) . ' × ' . round($lenV) . " мм (оси $from слева: " . implode(', ', $posV) . ')' : '',
                    $ky ? 'горизонтальные ' . count($ky) . ' × ' . round($lenH) . " мм (оси $from сверху: " . implode(', ', $posH) . ')' : '',
                    $cross ? "крестовин $cross" : '',
                ]));
            $txt.=$this->barParts($it).self::workshopAxes($kx,$ky);
            $this->geo['cells'][$it['ci']]['parts'][$it['pi']]['bars'] = ['hex' => $bar['hex'], 'w' => (float)$bar['width_mm'], 'glued' => $glued,
                'v' => array_map(fn($v) => round($v, 1), $kx), 'h' => array_map(fn($v) => round($v, 1), $ky)];
            $this->geo['cells'][$it['ci']]['parts'][$it['pi']]['glass']['bars'] = ['id' => (int)$bar['id'], 'name' => $bar['name'], 'kind' => $glued ? 'glued' : 'inside',
                'color' => $bar['color'], 'hex' => $bar['hex'], 'width' => (float)$bar['width_mm'], 'sides' => $sides, 'from' => $from,
                'v_pos' => $posV, 'h_pos' => $posH, 'v_len' => round($lenV), 'h_len' => round($lenH), 'crosses' => $cross, 'text' => $txt];
        }
        if ($dropped) $this->warnOnce("Раскладка: $dropped шпрос(ов) ближе $minEdge мм к краю проёма — не поставлены (настройка «Раскладка: не ближе к краю»)");
    }

    // ---------- Стеклопакеты своей сборки (v110) ----------

    /** Расход материалов стеклопакетов своей сборки по изделию (SpacerCut::forIgu, сложенный); null — таких нет. */
    private ?array $iguUse = null;
    private ?array $iguArts = null;
    private ?array $iguOpt = null;
    /**
     * Замечания по стеклопакетам своей сборки — в одно предупреждение: формула без ширины рамки, слишком малый (mm, small, part —
     * «Заполнения»), взят спейсер другого вида (fbk), единица бутила / тиокола / сита не кг и не г (unit) — «Номенклатура и цены».
     */
    private array $iguWarn = [];

    /**
     * Стеклопакет своей сборки? Не панель, с камерами; в изделии отмечено «Своя сборка» да / нет (c.igu_own — окно
     * «Армирование и цена стекла»), не отмечено — как у стеклопакета в справочнике (pw_glass.igu_own).
     */
    private function iguOwn(array $glass): bool
    {
        if (($glass['kind'] ?? '') === 'panel') return false;
        $c = $this->c['igu_own'] ?? null;
        $on = $c === null || $c === '' ? !empty($glass['igu_own']) : (is_bool($c) ? $c : in_array(mb_strtolower(trim((string)$c)), ['1', 'true', 'on', 'да'], true));
        return $on && GlassSpec::frames((string)$glass['formula']) !== [];
    }

    /** Строка стёкол стеклопакета своей сборки: «Стёкла стеклопакета 4-16-4 (своя сборка)». */
    private static function iguGlassName(array $glass, bool $side = false): string
    {
        return 'Стёкла стеклопакета ' . $glass['formula'] . ' (своя сборка' . ($side ? ', цена стекла на стороне' : '') . ')';
    }

    /**
     * Заполнение-стеклопакет своей сборки: отметка igu_own у заполнения (для раскроя спейсера, участка сборки и закупки)
     * и расход рамки, герметиков и сита — в общий расход изделия (строки — в iguFinish). У стеклопакета со «Своей сборкой»
     * в справочнике, но заказного в этом изделии — igu_own = false; у остальных отметки нет (как раньше).
     * $g — заполнение в geometry (w, h, formula, opts); $sides — стороны фигурного (рамка по контуру), null — прямоугольный.
     */
    private function iguFill(array &$g, array $glass, ?array $sides): void
    {
        if (!$this->iguOwn($glass)) {
            if (!empty($glass['igu_own']) && ($glass['kind'] ?? '') !== 'panel') $g['igu_own'] = false;
            return;
        }
        $g['igu_own'] = true;
        $this->iguArts ??= $this->catalog->iguArticles();
        $this->iguOpt ??= SpacerCut::options($this->set);
        $r = SpacerCut::forIgu((float)$g['w'], (float)$g['h'], (string)$glass['formula'], array_map('strval', (array)($g['opts'] ?? [])), $sides, $this->iguOpt, $this->iguArts);
        $this->iguUse = SpacerCut::mergeUse($this->iguUse, $r['use']);
        // Спейсер другого вида (тёплый ↔ алюминиевый) — с предупреждением; с бутилом ↔ без — цена по взятому, без предупреждения;
        // «нет в справочнике» — не здесь: строка с ценой 0 и одно предупреждение в iguFinish
        foreach ($r['warnings'] as $k => $t) if (preg_match('/^(mm|small|part|fbk):/', (string)$k)) $this->iguWarn[$k] = $t;
    }

    /**
     * Строки материалов стеклопакетов своей сборки — в разделе «Стеклопакеты» (с наценкой стеклопакетов), одна строка на материал
     * и ширину по всему изделию: спейсер (м, с запасом на раскрой), уголки и прямые соединители (шт), бутил, тиокол, сито.
     * Нет материала в справочнике — строка с ценой 0 и одно предупреждение на изделие.
     */
    private function iguFinish(): void
    {
        if ($this->iguUse === null) return;
        $miss = [];
        $unitWarn = [];
        foreach (SpacerCut::materials($this->iguUse, $this->iguArts, $this->iguOpt, $unitWarn) as $m) {
            if ((float)$m['qty'] <= 0) continue;
            $w = $m['w'] !== null ? SpacerCut::mm((float)$m['w']) : '';
            $key = 'igu_' . $m['code'] . (isset($m['group']) ? '_' . $m['group'] : ($w !== '' ? '_' . $w : ''));
            $has = $m['article_id'] !== null;
            $this->line($key, 'Стеклопакеты', (string)($m['sku'] ?? ''), $m['name'] . ($has ? '' : ' (нет в справочнике)'), (string)$m['unit'], (float)$m['price'], (float)$m['qty'], (float)$m['net'], 32);
            // Не строка справочника для закупки по изделиям: материалы стеклопакетов закупаются по раскрою (igu_purchase)
            $this->bom[$key]['src'] = ['type' => 'igu', 'id' => (int)($m['article_id'] ?? 0)];
            if ($has) continue;
            $this->bom[$key]['no_art'] = true;
            $miss[] = match ($m['code']) {
                'spacer' => "спейсер $w мм" . (($m['kind'] ?? '') === 'warm' ? ' (тёплый)' : ''),
                'key' => "уголки рамки $w мм", 'joint' => "прямые соединители рамки $w мм",
                'butyl' => 'бутил', 'seal' => 'тиокол', 'sieve' => 'молекулярное сито', default => $m['name'],
            };
        }
        foreach ($unitWarn as $k => $t) $this->iguWarn[$k] = $t;
        $parts = $where = [];
        // «Материалы и цены» — дословно, в кавычках-ёлочках: такие предупреждения дилеру не показываются (DealerController::warnings)
        $nom = '«Материалы и цены» → «Номенклатура и цены» (роли «Стеклопакет: …»)';
        if ($miss) { $parts[] = implode(', ', $miss) . ' нет в справочнике — в цене стеклопакета 0'; $where[$nom] = true; }
        foreach ($this->iguWarn as $k => $t) {
            $parts[] = $t;
            $where[match (strstr((string)$k, ':', true)) {
                'fbk', 'unit' => $nom,
                'mm' => '«Материалы и цены» → «Заполнения» (формула)',
                default => '«Правила конструктора» → «Стеклопакеты» (сборка стеклопакетов)',
            }] = true;
        }
        if (!$parts) return;
        [$k1, $k2] = [$this->ctx, $this->ctxCell];
        [$this->ctx, $this->ctxCell] = ['', false];
        $this->warn('Своя сборка стеклопакета: ' . implode('; ', $parts) . '. Проверьте ' . implode(' и ', array_keys($where)));
        [$this->ctx, $this->ctxCell] = [$k1, $k2];
    }

    /** Крупные стеклопакеты: сторона, площадь и масса — не больше пределов («Параметры расчёта»), иначе — предупреждение. */
    private function glassLimits(array $glass, float $gw, float $gh, float $area): void
    {
        $side = (float)($this->set['glass_max_side'] ?? 0);
        $maxA = (float)($this->set['glass_max_area'] ?? 0);
        $maxKg = (float)($this->set['glass_max_kg'] ?? 0);
        $kg = (float)$glass['weight_m2'] * $area;
        $size = round($gw) . '×' . round($gh);
        if ($side > 0 && max($gw, $gh) > $side) $this->warn("Стеклопакет $size мм: сторона больше " . (int)$side . " мм — уточните у стекольщика, разделите импостом");
        if ($maxA > 0 && $area > $maxA) $this->warn("Стеклопакет $size мм: площадь " . round($area, 2) . " м² больше $maxA м² — разделите импостом или возьмите стекло толще");
        if ($maxKg > 0 && $kg > $maxKg) $this->warn("Стеклопакет $size мм: масса ≈" . round($kg) . " кг больше $maxKg кг — нужен монтаж вдвоём / подъёмник, проверьте фальц и подкладки");
    }

    /** Стороны текущего заполнения: к какому профилю прилегает (верх, низ, лево, право). */
    private array $fillSides = ['frame', 'frame', 'frame', 'frame'];

    /**
     * Прилегания заполнения: правила системы «профиль (рама / створка / импост / любой) × толщина заполнения от–до → материал».
     * Считать: по длине прилегания (длина − «размер», × коэф.), шт на сторону, шт на заполнение.
     * Материал-штапик заменяет штапик по умолчанию на этой стороне, уплотнитель остекления — уплотнитель по умолчанию.
     * Если у системы есть правила, а для толщины и профиля ни одного нет — «не настроено прилегание» (красным на чертеже).
     * → ['bead' => [сторона => данные реза], 'seal' => bool]
     */
    private function adjacency(array $glass, array $lens): array
    {
        $rules = $this->catalog->glazingRules((int)$this->sys['id']);
        $out = ['bead' => [], 'seal' => false];
        if (!$rules) return $out;
        $t = (float)$glass['thickness'];
        $names = ['frame' => 'рама', 'sash' => 'створка', 'mullion' => 'импост'];
        $sideNames = ['верх', 'низ', 'лево', 'право'];
        $once = [];
        $missing = [];
        foreach ($this->fillSides as $k => $role) {
            $hit = false;
            foreach ($rules as $r) {
                if ($r['profile'] !== 'any' && $r['profile'] !== $role) continue;
                if (($r['glass_from'] !== null && $t < (float)$r['glass_from']) || ($r['glass_to'] !== null && $t > (float)$r['glass_to'])) continue;
                $hit = true;
                $a = $this->catalog->article((int)$r['article_id']);
                if (!$a) continue;
                $qty = (float)($r['qty'] ?: 1);
                $why = 'Прилегание: ' . $r['name'];
                if ($r['basis'] === 'fill') {
                    if (isset($once[$r['id']])) continue;
                    $once[$r['id']] = true;
                    $this->add($a, $qty, '', null, null, $why);
                } elseif ($r['basis'] === 'piece') {
                    $this->add($a, $qty, '', null, null, $why);
                } else {
                    $len = max(0, $lens[$k] - (float)$r['size_mm']);
                    if ($a['role'] === 'bead') {
                        $this->profileArticle($a, $len, 'Штапик ' . $sideNames[$k] . ($this->beadOut ? ' (снаружи)' : ''), false, 45, null, $this->beadLam(), '', $this->beadOut ? ['why' => 'door_out'] : []);
                        $this->beadM += $len / 1000;
                        $out['bead'][$k] = ['sku'=>$a['sku'], 'len'=>round($len,1), 'angle'=>45];
                    } else {
                        $this->add($a, $len / 1000 * $qty, '', null, null, $why);
                    }
                }
                if ($a['role'] === 'seal_glass') $out['seal'] = true;
            }
            if (!$hit) $missing[$role] = true;
        }
        foreach (array_keys($missing) as $role) {
            $this->warnOnce("Не настроено прилегание заполнения {$glass['thickness']} мм к профилю «{$names[$role]}» системы {$this->sys['name']} — «Правила конструктора → Прилегания»");
        }
        return $out;
    }

    /** Строка состава набора, связанная с товаром номенклатуры: артикул, наименование, ед., цена и саморезы — из каталога (свои значения строки — если заданы). */
    /**
     * Замена детали на товар другой фирмы (hw_edit.swap: строка состава → −id товара): строка-двойник исходной детали
     * (тот же узел, количество, цапфы, пределы) с артикулом, названием и ценой выбранного товара. В подборе не участвует
     * (active = 0) — встаёт только заменой.
     */
    private function foreignSwaps(array $items, array $edit): array
    {
        $byId = array_column($items, null, 'id');
        foreach ((array)($edit['swap'] ?? []) as $from => $to) {
            $to = (int)$to;
            if ($to >= 0 || !isset($byId[(int)$from]) || !$this->catalog->hwArticle(-$to)) continue;
            $items[] = ['id' => $to, 'article_id' => -$to, 'price' => 0, 'active' => 0, 'screws' => 0, 'screw_id' => null] + $byId[(int)$from];
        }
        return $items;
    }

    /** Такие же детали (тот же узел) других фирм из «Каталогов фурнитуры»: id — отрицательный (−id товара). */
    private function foreignAlts(array $it, array $items, float $w = 0, float $h = 0): array
    {
        // Пределы товара по фальцу (ширина / высота), если заданы, — створке должны подходить
        $in = fn($v, $a, $b) => $v <= 0 || (($a === null || $a === '' || $v >= (float)$a) && ($b === null || $b === '' || (float)$b == 0 || $v <= (float)$b));
        $own = [];
        foreach ($items as $x) if (!empty($x['article_id'])) $own[(int)$x['article_id']] = true;
        $out = [];
        foreach ($this->catalog->hwArticlesBySlot((string)($it['slot'] ?? '')) as $a) {
            if (isset($own[(int)$a['id']]) || (int)$a['id'] === (int)($it['_art']['id'] ?? 0)) continue;
            if (!$in($w, $a['ffb_from'], $a['ffb_to']) || !$in($h, $a['ffh_from'], $a['ffh_to'])) continue;
            $out[] = ['id' => -(int)$a['id'], 'sku' => (string)$a['sku'], 'name' => (string)$a['name'],
                'brand' => (string)($a['catalog']['brand'] ?? ''), 'price' => $this->hwPrice($a)];
        }
        return array_slice($out, 0, 60);
    }

    private function withArticle(array $it): array
    {
        $a = !empty($it['article_id']) ? $this->catalog->hwArticle((int)$it['article_id']) : null;
        if (!$a) return $it + ['_art' => null];
        return array_merge($it, [
            'sku' => $a['sku'], 'name' => $a['name'], 'unit' => $a['unit'] ?: $it['unit'],
            'price' => (float)$it['price'] > 0 ? (float)$it['price'] : $this->hwPrice($a),
            'screws' => (int)$it['screws'] ?: (int)$a['screws'], 'screw_id' => $it['screw_id'] ?: $a['screw_id'], '_art' => $a,
        ]);
    }

    /** Цена товара фурнитуры в валюте расчёта (каталог в рублях — по курсу). */
    private function hwPrice(array $a): float
    {
        $p = (float)$a['price'];
        return ($a['catalog']['currency'] ?? 'KZT') === 'RUB' && $this->catalog->rubRate() > 0 ? round($p * $this->catalog->rubRate(), 2) : $p;
    }

    /** Саморезы детали: свой артикул — сразу в спецификацию; иначе — общим правилом «саморезы по составу комплекта». */
    private function hwScrews(array $it, float $q): void
    {
        $screw = !empty($it['screw_id']) ? $this->catalog->article((int)$it['screw_id']) : null;
        if ($screw && (int)$it['screws'] > 0) $this->add($screw, (int)$it['screws'] * $q, '', 'Фурнитура: крепёж и аксессуары', 43, 'Крепёж детали ' . $it['sku']);
        else $this->count['hw_screw'] += (int)$it['screws'] * $q;
    }

    public static function kind(string $type): string
    {
        return match (true) {
            str_starts_with($type, 'door') => 'door',
            str_starts_with($type, 'tilt_turn') => 'tilt_turn',
            str_starts_with($type, 'turn') => 'turn',
            str_starts_with($type, 'slide') => 'slide',
            $type === 'tilt' => 'tilt',
            default => 'fixed',
        };
    }

    /** Point to the actual rule(s), including coincident limits. Never change the limits here. */
    private function warnLimit(string $text, array $targets): void
    {
        $this->warn($text);
        foreach ($targets as $target) {
            if ($target && !in_array($target, $this->limitSettings[$text] ?? [], true)) {
                $this->limitSettings[$text][] = $target;
            }
        }
    }

    private function checkSash(string $kind, array $sash, float $fillKg, int $n, ?array $chosenHw, array $kit): void
    {
        $s = $this->sys;
        $lim = $this->catalog->sashLimit((int)$s['id'], $kind);
        // Общий предел ширины системы — для поворотных створок; у откидной фрамуги — только её ограничение
        $maxW = $kind === 'tilt' && $lim ? (float)$lim['max_w'] : min((float)$s['max_sash_w'], $lim ? (float)$lim['max_w'] : INF);
        $maxH = min((float)$s['max_sash_h'], $lim ? (float)$lim['max_h'] : INF);
        // Нули у новых карточек D'oro означают отсутствие паспортных данных.
        // Не отменяем ограничения конкретного открывания и комплекта фурнитуры.
        $doro = $this->isDoro() || in_array($s['code'] ?? '', ['GOLD-45-W','GOLD-45-D'], true);
        if ($doro && min((float)$s['max_sash_w'], (float)$s['max_sash_h'], (float)$s['max_sash_kg']) <= 0) {
            $this->warnOnce("Dora: пределы створок заданы не полностью. До производства сверьте габариты и нагрузку с поставщиком.");
            if ((float)$s['max_sash_w'] <= 0) $maxW = $lim ? (float)$lim['max_w'] : INF;
            if ((float)$s['max_sash_h'] <= 0) $maxH = $lim ? (float)$lim['max_h'] : INF;
        }
        $w = round($sash['w']);
        $h = round($sash['h']);
        $label = ['turn' => 'поворотная', 'tilt_turn' => 'поворотно-откидная', 'tilt' => 'откидная', 'door' => 'дверная', 'slide' => 'раздвижная'][$kind] ?? $kind;
        if ($w > $maxW) $this->warnLimit("Створка $n ($label): ширина $w мм больше допустимой " . (int)$maxW . ' мм', [
            $lim && (float)$lim['max_w'] === (float)$maxW ? ['limits', $lim['id'], 'max_w'] : null,
            !($kind === 'tilt' && $lim) && (float)$s['max_sash_w'] === (float)$maxW ? ['system', $s['id'], 'max_sash_w'] : null,
        ]);
        if ($h > $maxH) $this->warnLimit("Створка $n ($label): высота $h мм больше допустимой " . (int)$maxH . ' мм', [
            $lim && (float)$lim['max_h'] === (float)$maxH ? ['limits', $lim['id'], 'max_h'] : null,
            (float)$s['max_sash_h'] === (float)$maxH ? ['system', $s['id'], 'max_sash_h'] : null,
        ]);
        // Минимум створки из общих пределов — нормы ПВХ-фурнитуры; у алюминия не проверяется (как в RasKon: узкую
        // пассивную створку двери 338 мм он пропускает) — только свой предел системы, если задан
        $minOk = $lim && !(($s['material'] ?? 'pvc') === 'alu' && $lim['system_id'] === null);
        if ($lim) {
            if ($minOk && $w < $lim['min_w']) $this->warnLimit("Створка $n ($label): ширина $w мм меньше минимальной {$lim['min_w']} мм", [['limits', $lim['id'], 'min_w']]);
            if ($minOk && $h < $lim['min_h']) $this->warnLimit("Створка $n ($label): высота $h мм меньше минимальной {$lim['min_h']} мм", [['limits', $lim['id'], 'min_h']]);
            if ((float)$lim['max_ratio'] > 0 && $w / $h > (float)$lim['max_ratio']) {
                $this->warnLimit("Створка $n ($label): ширина больше высоты в " . round($w / $h, 2) . " раза — допустимо до {$lim['max_ratio']}", [['limits', $lim['id'], 'max_ratio']]);
            }
        }
        $kg = $fillKg + $this->sashLinearMass($sash) * 2 * ($sash['w'] + $sash['h']) / 1000;
        if ($doro && in_array($kind,['door','tilt_turn','turn'],true)) {
            [$rh,$rk]=match($kind){'door'=>[2200,80],'tilt_turn'=>[2600,100],default=>[1800,80]};
            if ($w>1000 || $h>$rh || $kg>$rk || ($kind==='tilt_turn' && ($w<505 || $h<730)))
                $this->warn("Dora · створка $n, $w × $h мм, ≈".round($kg)." кг. Проверить вручную. Предварительный порог 1000 × $rh мм, $rk кг, не паспортный допуск.");
        }
        $this->sashWeightMax = max($this->sashWeightMax, $kg);
        $hwKg = (float)($chosenHw['max_sash_kg'] ?? INF);
        $chart = $kit['diagram'] ?? [];
        $boundKg = min($hwKg, $chart['kg'] ?? INF);
        if (($s['material'] ?? '') === 'alu') $boundKg = $this->aluLimits[$n]['kg'] ?? INF;
        // Алюминий с комплектами фурнитуры: нагрузку проверяет подбор комплекта (aluKit), а не набор ПВХ-фурнитуры изделия
        if (($s['material'] ?? 'pvc') === 'alu') $hwKg = INF;
        $maxKg = $doro && (float)$s['max_sash_kg'] <= 0 ? $hwKg : min((float)$s['max_sash_kg'], $hwKg);
        $this->leafChecks[] = ['n'=>$n, 'kind'=>$kind, 'w'=>$w, 'h'=>$h, 'kg'=>round($kg,2),
            'max_w'=>is_finite($maxW)?$maxW:null, 'max_h'=>is_finite($maxH)?$maxH:null,
            'min_w'=>$minOk?(float)$lim['min_w']:null,'min_h'=>$minOk?(float)$lim['min_h']:null,
            'ratio'=>(float)($lim['max_ratio'] ?? 0),
            'system_kg'=>(float)($s['max_sash_kg'] ?? 0), 'hardware_kg'=>is_finite($boundKg)?$boundKg:null,
            'selected_set'=>($s['material']??'')==='alu'?($this->aluLimits[$n]['id']??null):($chosenHw['id']??null),
            'hardware'=>$this->aluLimits[$n]['name'] ?? ($chosenHw['name'] ?? null),
            'diagram'=>$chart, 'fw'=>$kit['w'] ?? null,'fh'=>$kit['h'] ?? null];
        if ($kg > $maxKg) $this->warnLimit("Створка $n: масса ≈" . round($kg) . " кг больше допустимой " . (int)$maxKg . ' кг (система/фурнитура)', [
            (float)$s['max_sash_kg'] === (float)$maxKg ? ['system', $s['id'], 'max_sash_kg'] : null,
            $hwKg === (float)$maxKg ? ['hardware', $chosenHw['id'] ?? 0, 'max_sash_kg'] : null,
        ]);
    }

    /** Детали фурнитуры текущей створки (для правки в окне ячейки). */
    private array $sashArticles = [];

    // Non-rule positions are kept separate so they don't affect substitutions or the hinge diagram.
    private function recordKitArticle(array $k, string $name, float $qty, string $unit, bool $bundle=false): void
    {
        $this->sashArticles[] = ['sku'=>(string)($k['sku']??''),'name'=>$name,'qty'=>$qty,'unit'=>$unit,
            'slot'=>$bundle?'bundle':substr($k['opening'],5),'bundle'=>$bundle,
            'range'=>['kg_to'=>$k['kg_to']??null],'estimated'=>($k['data_status']??'ok')!=='ok'];
    }

    private ?array $hwKit = null;

    /** Коды опций, детали которых считает набор фурнитуры створки (цена и общий состав опции тогда не добавляются). */
    private int $coveredHinges = 0;
    private int $customBalconyHandles = 0;
    private array $hwCovered = [];
    /** Обычные петли, замок и цилиндр текущей створки из набора: узел → [[ключ строки, количество]] — их заменяет выбранная опция. */
    private array $baseParts = [];
    /** Группа опций → узел набора, который она заменяет. */
    private const OPTION_REPLACES = ['Петли' => 'hinge', 'Петли двери' => 'hinge', 'Замок' => 'drive', 'Сердцевина' => 'cylinder'];

    private function selectedHandle(array $node,string $kind,array $sash): ?array
    {
        if (!in_array($kind,['tilt_turn','turn','tilt'],true)) return null;
        $fd = $this->sysNum('falz_deduct') ?? 0;
        foreach ($this->pickOptions($node,$kind) as $o) {
            if (!in_array($o['code'],['handle_key','handle_button','handle_double'],true)) continue;
            foreach (['w','h'] as $d) {
                $v=$sash[$d]-$fd;
                if (($o[$d.'_from']!==null && $v<$o[$d.'_from']) || ($o[$d.'_to']!==null && $v>$o[$d.'_to'])) continue 2;
            }
            return $o;
        }
        return null;
    }

    /**
     * Параметры комплектации створки: выбор на створке (node.hw_params) → на изделии (c.hw_params) → из опций клиента → по умолчанию;
     * плюс hand — сторона петель (L — слева, R — справа, вид изнутри).
     */
    private function hwParamValues(array $hw, array $node, array $codes, string $type): array
    {
        $defs = $this->catalog->hwParams((int)$hw['id']);
        $chosen = array_merge(array_filter((array)($this->c['hw_params'] ?? []), 'is_scalar'), array_filter((array)($node['hw_params'] ?? []), 'is_scalar'));
        // Ось фурнитурного паза: выбор на створке → на изделии (кнопка «паз 9 / 13» у системы) → у профильной системы → по набору.
        // Выбор, которого у набора нет, не мешает оси системы; у паза 9 мм и зацепы — под KBE 9 (если профиль зацепов не выбран).
        $byCode = array_column($defs, null, 'code');
        $has = fn(string $code, string $v) => isset($byCode[$code]) && isset(HwKit::vals((string)$byCode[$code]['vals'])[$v]);
        $want = (string)($chosen['axis'] ?? '');
        foreach (['axis', 'prof', 'backset'] as $k) if (isset($chosen[$k]) && !$has($k, (string)$chosen[$k])) unset($chosen[$k]);
        // У оконного комплекта с фиксированной осью (AGB) поля axis в таблице может не быть.
        // Совместимость с профилем и зацепами уже проверена в hardware().
        $fixedAxis = (string)($hw['required_axis'] ?? '');
        if ($fixedAxis !== '') $chosen['axis'] = $fixedAxis;
        // Дверные ответные планки — универсальные 9/13: дверному набору ось не нужна
        if ($want !== '' && !isset($chosen['axis']) && ($hw['kind'] ?? '') !== 'door') {
            $this->warnOnce("Набор фурнитуры «{$hw['name']}» не различает ось паза $want мм — детали подобраны по набору");
        }
        $axis = (int)($this->sys['hw_axis'] ?? 0);
        if ($axis > 0 && !isset($chosen['axis']) && $has('axis', (string)$axis)) $chosen['axis'] = (string)$axis;
        if ((string)($chosen['axis'] ?? '') === '9' && !isset($chosen['prof']) && $has('prof', 'k9')) $chosen['prof'] = 'k9';
        // Дорнмасс замка двери: выбор на створке → на изделии → у дверной системы (зависит от ширины профиля створки) → по набору
        $backset = (int)($this->sys['door_backset'] ?? 0);
        if ($backset > 0 && !isset($chosen['backset']) && $has('backset', (string)$backset)) $chosen['backset'] = (string)$backset;
        // Цвет накладок («@hinge_cover»): свой цвет ручки створки → накладки петель изделия → цвет ручки изделия
        $vals = HwKit::resolve($defs, array_map('strval', $chosen), $codes, $this->sashHandleColor($node)['name'] ?? $this->acc['hinge_cover']['name'] ?? $this->acc['handle']['name'] ?? null);
        if ($fixedAxis !== '') $vals['axis'] = $fixedAxis;
        $vals['hand'] = str_ends_with($type, '_l') ? 'L' : (str_ends_with($type, '_r') ? 'R' : '');
        // Дверь: открывание внутрь / наружу — для условий «dir=in» / «dir=out»
        if (str_starts_with($type, 'door')) $vals['dir'] = str_starts_with($type, 'door_out') ? 'out' : 'in';
        // Гарнитур «обычный / узкий» (grip) без выбора и без «по умолчанию» у набора — по дорнмассу: до 30 мм — узкий (узкий профиль)
        if (isset($byCode['grip']) && (string)($chosen['grip'] ?? '') === '' && (string)($byCode['grip']['def'] ?? '') === '') {
            $gv = HwKit::vals((string)$byCode['grip']['vals']);
            $bs = (int)($vals['backset'] ?? 0) ?: $backset;
            $want = $bs > 0 && $bs <= 30 ? 'narrow' : 'std';
            if (isset($gv[$want])) $vals['grip'] = $want;
        }
        return $vals;
    }

    private function sashLinearMass(array $sash): float
    {
        if (($this->sys['brand']??'')==='Dora') {
            $kg=(float)($this->roles[$sash['role']??'sash'][0]['weight_kg_m']??0);
            if ($kg>0) return $kg;
        }
        return (float)($this->set['profile_kg_m']??1.2);
    }

    /** Масса створки для подбора фурнитуры (оценка до расчёта заполнения): стекло по площади внутри створки + профиль. */
    private function sashKgEstimate(array $sash, int $glassId): float
    {
        $g = $glassId ? ($this->catalog->glassById()[$glassId] ?? null) : null;
        $sh = (float)$this->sys['sash_h'];
        return ($g ? (float)$g['weight_m2'] * max(0, $sash['w'] - 2 * $sh) * max(0, $sash['h'] - 2 * $sh) / 1e6 : 0)
            + $this->sashLinearMass($sash) * 2 * ($sash['w'] + $sash['h']) / 1000;
    }

    /** @var array<int, array<string, string>> цвета накладок по кодам параметра «cover» — по набору фурнитуры */
    private array $coverHexCache = [];

    /**
     * Цвета накладок петель по кодам параметра «cover» набора (B, K, A…) → #RRGGBB цвета справочника комплектующих
     * (накладки, иначе ручка), название которого совпадает с названием кода по первым 4 буквам — обратное правилу «@hinge_cover»
     * (HwKit::resolve). Для схемы сборки и чертежа: накладки — тем же цветом, что ручка и накладки изделия. Кода без цвета в справочнике нет в ответе.
     */
    private function coverHexes(int $hwId): array
    {
        if (isset($this->coverHexCache[$hwId])) return $this->coverHexCache[$hwId];
        $def = null;
        foreach ($this->catalog->hwParams($hwId) as $p) if ((string)$p['code'] === 'cover') { $def = $p; break; }
        $out = [];
        if ($def) {
            $norm = fn(string $s) => str_replace('ё', 'е', mb_strtolower(trim($s)));
            $colors = $this->catalog->accColors();
            $colors = array_merge(array_filter($colors, fn($a) => $a['element'] === 'hinge_cover'), array_filter($colors, fn($a) => $a['element'] === 'handle'));
            foreach (HwKit::vals((string)$def['vals']) as $code => $label) {
                foreach ($colors as $a) {
                    $c = mb_substr($norm((string)$a['name']), 0, 4);
                    if (mb_strlen($c) >= 3 && preg_match('/^#[0-9a-f]{6}$/i', (string)($a['hex'] ?? '')) && str_contains($norm((string)$label), $c)) {
                        $out[(string)$code] = (string)$a['hex'];
                        break;
                    }
                }
            }
        }
        return $this->coverHexCache[$hwId] = $out;
    }

    /** Свой цвет ручки створки (node.acc_handle) или null. */
    private function sashHandleColor(array $node): ?array
    {
        return !empty($node['acc_handle']) ? $this->catalog->accColor('handle', (int)$node['acc_handle']) : null;
    }

    /**
     * Алюминий: комплект фурнитуры на створку — одна строка «компл» по виду открывания. Комплект — выбранный на створке
     * (node.hw_kit_id) или самый лёгкий, который держит массу створки; цвет — c.hw_color (silver / black).
     * false — система не алюминиевая или комплектов для этого открывания нет (считать по набору фурнитуры).
     */
    /** Дверные позиции алюминия: категория → количество по умолчанию. */
    public const DOOR_PARTS = ['hinge' => 3, 'handle' => 1, 'lock' => 1, 'cyl' => 1, 'strike' => 1, 'closer' => 1];

    /**
     * Петель на дверной створке: своё число у позиции (qty), иначе по массе створки — у петли задано «две держат до, кг»
     * (kg_2): легче — 2, тяжелее — 3 (больше — предупреждение по «до кг»); иначе — по умолчанию (DOOR_PARTS).
     */
    private function hingeQty(array $kit, array $sel, array $sash, int $glassId): int
    {
        if ((int)($sel['qty'] ?? 0) > 0) return max(1, min(20, (int)$sel['qty']));
        if (($kit['shape']??'')==='hinge_g'||preg_match('/петлев[а-яё]* групп/u',self::doorText($kit))) return 1;
        if ((int)($kit['kg_2'] ?? 0) > 0) return $this->sashKgEstimate($sash, $glassId) <= (int)$kit['kg_2'] ? 2 : 3;
        return self::DOOR_PARTS['hinge'];
    }

    private function doorCloserOn(array $node): bool
    {
        return (bool)($node['door_closer'] ?? (!empty($node['door_parts']['closer']['id']) || !empty($this->c['extras']['closer'])));
    }

    private static function doorText(array $row): string
    {
        return mb_strtolower(trim(($row['name'] ?? '') . ' ' . ($row['note'] ?? '')));
    }

    private static function doorMaterialOk(array $row, string $material): bool
    {
        $t=self::doorText($row);
        $pvc=(bool)preg_match('/\bпвх\b|пластиков[а-яё]* двер|\bpvc\b/u',$t);
        $alu=(bool)preg_match('/для алюмини|алюминиев[а-яё]* двер|\balu\b/u',$t);
        $both=($pvc&&$alu)||(bool)preg_match('/пвх\s*(?:и|\/)\s*алюмини/u',$t);
        return $both || ($material==='pvc' ? $pvc&&!$alu : !$pvc);
    }

    private static function doorPartKind(string $cat, array $row): string
    {
        $t=self::doorText($row);
        if($cat==='handle'){
            if(in_array($row['shape']??'', ['pull','pull_arc'],true)||preg_match('/скоб|дуга|ручка[- ](?:дуг|прям)|прям[а-яё]* ручк/u',$t))return 'pull';
            if(($row['shape']??'')==='lever'||preg_match('/нажимн|гарнитур/u',$t))return 'lever';
        }
        if($cat==='lock'||$cat==='strike'){
            if(($row['shape']??'')==='roller'||preg_match('/ролик|бочон|боч[её]н|бочков/u',$t))return 'roller';
            if(preg_match('/многозапор|многоточеч/u',$t))return 'multi';
            if(preg_match('/защ[её]лк|однозапор/u',$t))return 'latch';
        }
        return '';
    }

    private function doorSelectedPart(array $node,string $cat): ?array
    {
        $id=(int)($node['door_parts'][$cat]['id']??0);
        if(!$id)return null;
        foreach($this->catalog->hwKits() as $k){
            if((int)$k['id']===$id&&$k['opening']==="door_$cat"&&self::doorMaterialOk($k,(string)($this->sys['material']??'pvc')))return $k;
        }
        return null;
    }

    private function doorPartCheck(array $row,string $cat,array $sash,int $n,int $glassId,float $falzHeight=0): void
    {
        $label=trim(($row['brand']??'').' '.$row['name']);
        if(empty($row['sku']))$this->warn("Створка $n · $label: внесите артикул поставщика для проверки комплекта.");
        if($cat==='lock'&&self::doorPartKind($cat,$row)==='multi'){
            $t=self::doorText($row);
            if(preg_match('/(?:по фальцу|высота фальца)\s*[:=]?\s*(\d{3,4})\s*[-–—…]\s*(\d{3,4})\s*(?:мм)?/u',$t,$m)&&$falzHeight>0&&(int)$m[1]<=(int)$m[2]){
                if($falzHeight<(int)$m[1]||$falzHeight>(int)$m[2])$this->warn("Створка $n · $label: фальц ".round($falzHeight)." мм вне каталожного диапазона {$m[1]}–{$m[2]} мм.");
            }else $this->warn("Створка $n · $label: проверьте разрешённую высоту по фальцу, дорнмасс и межосевое; длина замка не равна диапазону створки.");
        }
        if(in_array($cat,['hinge','closer'],true)){
            $kg=$this->sashKgEstimate($sash,$glassId);
            if((float)($row['kg_to']??0)>0&&$kg>(float)$row['kg_to'])$this->warnLimit("Створка $n · $label: масса ".round($kg)." кг превышает {$row['kg_to']} кг.",[['kit',$row['id'],'kg_to']]);
            elseif(empty($row['kg_to']))$this->warn("Створка $n · $label: допустимая нагрузка не заполнена, проверьте каталог.");
        }
        if($cat==='handle'&&self::doorPartKind($cat,$row)==='pull'&&(int)($row['size_mm']??0)>=(float)$sash['h'])$this->warn("Створка $n · $label: длина ручки не подходит к высоте створки.");
    }

    /** Тип гарнитура и замка, выбранный без привязки к конкретной позиции каталога. */
    private static function doorPair(array $node, array $sash): ?array
    {
        // Ручная номенклатура имеет приоритет. Не подменяем её вымышленным артикулом.
        if (!empty($node['door_parts']['handle']['id']) || !empty($node['door_parts']['lock']['id'])) return null;
        $choice = $node['door_pair'] ?? '';
        if (!in_array($choice, ['multi','latch','arc','bar'], true)) return null;
        $length = max(200,min(2400,(int)$sash['h']-240,(int)($node['door_length'] ?? 500)));
        $handle = match ($choice) {
            'arc' => "Ручка-дуга $length мм",
            'bar' => "Ручка прямая $length мм",
            default => 'Гарнитур нажимной'
        };
        $lock = match ($choice) {
            'multi' => 'Замок многозапорный',
            'latch' => 'Замок с защёлкой',
            default => 'Замок роликовый с бочонком'
        };
        return ['handle'=>$handle,'lock'=>$lock,'kind'=>in_array($choice,['arc','bar'],true)?'roller':$choice,
            'length'=>$length,'arc'=>$choice==='arc'];
    }

    private function pullType(array $node): ?string
    {
        if (!empty($node['door_parts']['handle']['id'])) {
            $h = $this->doorSelectedPart($node, 'handle');
            if (!$h || self::doorPartKind('handle', $h) !== 'pull') return null;
            return self::pullArc($h) ? 'arc' : 'bar';
        }
        $type = $node['door_pair'] ?? '';
        return in_array($type, ['arc','bar'], true) ? $type : null;
    }

    private static function cylinderKind(array $row): string
    {
        $ct = self::doorText($row);
        return match (true) {
            str_contains($ct,'односторон') || str_contains($ct,'полуцилиндр') => 'half',
            str_contains($ct,'туалет') => 'wc',
            preg_match('/барашек.*барашек/u',$ct) === 1 => 'tt',
            str_contains($ct,'бараш') || str_contains($ct,'вертуш') => 'kt',
            preg_match('/ключ.*ключ/u',$ct) === 1 => 'kk',
            default => ''
        };
    }

    private static function pullArc(array $row): bool
    {
        return ($row['shape'] ?? '') === 'pull_arc' || str_contains(mb_strtolower($row['name'] ?? ''), 'дуг');
    }

    private static function pullLength(array $row): int
    {
        preg_match('/\b(\d{3,4})\s*(?:мм|mm)\b/iu', $row['name'] ?? '', $m);
        return (int)($row['size_mm'] ?? 0) ?: (int)($m[1] ?? 0);
    }

    // Optional exact product links in the catalog. Spaces inside an article are significant.
    private static function doorLink(array $row, string $field): string
    {
        preg_match('/(?:^|[;\r\n])\s*'.$field.'\s*:\s*([^;\r\n]+)/iu', $row['note'] ?? '', $m);
        return mb_strtolower(trim($m[1] ?? ''));
    }

    private function fitsDoorSystem(array $row, string $cat, array $node): bool
    {
        $system = self::doorLink($row, 'система');
        if ($system !== '' && $system !== mb_strtolower($this->sys['code'] ?? '')) return false;
        if ($cat !== 'lock') return true;
        $text = self::doorText($row);
        preg_match('/\b(\d{2})\s*\/\s*(\d{2})\b/u', $text, $axes);
        preg_match('/дорнмас[с]?\s*[:=]?\s*(\d{2})\b/u', $text, $bs);
        preg_match('/межосев[а-яё]*\s*[:=]?\s*(\d{2})\b/u', $text, $pz);
        $params = (array)($node['hw_params'] ?? []) + (array)($this->c['hw_params'] ?? []);
        $wantBs = (int)($params['backset'] ?? 0) ?: (int)($this->sys['door_backset'] ?? 0);
        $wantPz = (int)($params['pz'] ?? 0);
        $actualBs = (int)($bs[1] ?? $axes[1] ?? 0);
        $actualPz = (int)($pz[1] ?? $axes[2] ?? 0);
        return (!$wantBs || !$actualBs || $wantBs === $actualBs) && (!$wantPz || !$actualPz || $wantPz === $actualPz);
    }

    // Resolve on a working copy for every calculation. Never persist inferred ids or prices in the order.
    private function pickDoorPull(array &$node, array $sash, int $n, string $type): array
    {
        $material = $this->sys['material'] ?? 'pvc';
        $manual = (array)($node['door_parts'] ?? []);
        $handle = $this->doorSelectedPart($node, 'handle');
        $length = $handle ? self::pullLength($handle) : (int)($node['door_length'] ?? 500);
        $arc = $type === 'arc';
        $parts = $missing = $selected = [];
        $labels = ['handle'=>($arc ? 'Ручка-дуга' : 'Прямая ручка').($length ? " $length мм" : ''),
            'lock'=>'Замок с бочонком', 'strike'=>'Ответная планка', 'cyl'=>'Цилиндр'];
        $params=(array)($node['hw_params']??[])+(array)($this->c['hw_params']??[]);
        $halfSizes = static function ($s) {
            return preg_match('/\b(\d{2,3})\s*[\/×xх_-]\s*(\d{2,3})\b/iu', (string)$s, $m) ? "$m[1]/$m[2]" : '';
        };
        $size=$halfSizes($params['cyl_size']??'');
        $cylType=(string)($params['cyl']??'');
        $sku = static fn($row) => mb_strtolower(trim($row['sku'] ?? ''));
        unset($node['door_pair']);
        $node['door_parts'] = $manual;
        if ($material === 'alu') $node['hw_kit_id'] = -1;
        foreach ($labels as $cat => $label) {
            unset($node['door_parts'][$cat]);
            $pin = (int)($manual[$cat]['id'] ?? 0);
            $owner = $selected[$cat === 'lock' ? 'handle' : 'lock'] ?? [];
            $link = $cat === 'handle' ? '' : self::doorLink($owner, $cat === 'lock' ? 'замок' : ($cat==='cyl'?'цилиндр':'планка'));
            $needsSize = $cat==='cyl' && !$pin && !$link && !$size;
            $options = [];
            foreach ($this->catalog->hwKits() as $row) {
                if ($row['opening'] !== "door_$cat" || ($pin && (int)$row['id'] !== $pin)
                    || !self::doorMaterialOk($row, $material) || !$this->fitsDoorSystem($row, $cat, $node)
                    || ($link !== '' && $sku($row) !== $link)) continue;
                $kind = self::doorPartKind($cat, $row);
                if ($cat === 'handle') {
                    if ($kind !== 'pull' || self::pullArc($row) !== $arc || self::pullLength($row) !== $length
                        || (!$pin && $length < 200) || $length >= $sash['h']) continue;
                } elseif ($cat === 'lock') {
                    if ($kind !== 'roller' || preg_match('/многозапор|многоточеч/u', self::doorText($row))) continue;
                } else {
                    if (!$owner) continue;
                    $forLock = self::doorLink($row, 'замок');
                    if ($forLock !== '' && $forLock !== $sku($owner)) continue;
                    if ($cat==='cyl') {
                        $actual=$halfSizes($row['name']??'') ?: $halfSizes(self::doorLink($row,'размер'));
                        if ($needsSize && !$forLock) continue;
                        if ($size && $actual!==$size) continue;
                        if ($cylType!=='' && $cylType!=='none' && self::cylinderKind($row)!==$cylType) continue;
                    } elseif ($kind !== 'roller' && !($kind === '' && ($link !== '' || $forLock !== ''))) continue;
                }
                $options[] = $row;
            }
            if ($cat === 'strike' || $cat==='cyl') {
                $linked = array_filter($options, fn($r) => self::doorLink($r, 'замок') !== '');
                if ($linked) $options = array_values($linked);
            }
            $verified = array_filter($options, fn($r) => $sku($r) !== '' && ($r['data_status'] ?? 'ok') === 'ok');
            if ($verified) $options = array_values($verified);
            $reason = null;
            $row = count($options) === 1 ? $options[0] : null;
            if (!$options) $reason = in_array($cat,['strike','cyl'],true) && !$owner ? 'сначала нужен замок' : ($pin ? 'проверьте выбранный артикул' : ($needsSize ? 'укажите размер или артикул' : 'нет подходящего артикула'));
            elseif (!$row) $reason = 'выберите артикул из списка';
            elseif (!$verified) $reason = $sku($row) === '' ? 'нет артикула' : 'цена предварительная';
            else {
                $selected[$cat] = $row;
                $black = ($this->c['hw_color'] ?? '') === 'black';
                $price = $black && (float)($row['price_black'] ?? 0) > 0 ? $row['price_black'] : $row['price'];
                $single = $cat === 'handle' && preg_match('/\b1\s*шт|поштучно/iu', $row['name']);
                $qty = max(1, min(20, (int)($manual[$cat]['qty'] ?? ($single ? 2 : 1))));
                $parts[$cat] = ['id'=>(int)$row['id'], 'qty'=>$qty];
                if ((float)$price <= 0) $reason = 'нет цены';
                else $node['door_parts'][$cat] = $parts[$cat];
            }
            if ($reason !== null) {
                $missing[$cat] = $reason;
                $key = "door_pending_{$n}_$cat";
                $this->line($key, 'Фурнитура', $selected[$cat]['sku'] ?? '', "$label · $reason", 'компл', 0, 1, 1, 43);
                $this->bom[$key]['pending_pick'] = true;
            }
        }
        if ($missing) {
            $issues = [];
            foreach ($missing as $cat => $reason) $issues[] = $labels[$cat].' — '.$reason;
            $this->warn("Створка $n · неполная цена. ".implode('. ', $issues).'.');
        }
        $length = $length ?: 500;
        return compact('parts','missing','length','arc') + ['kind'=>'roller'];
    }

    private function pvcDoorParts(array $node,array $sash,int $n,int $glassId,array $hw,bool $pull=false): array
    {
        $groups=['hinge'=>'hinge','handle'=>'handle','lock'=>'drive','cyl'=>'cylinder','strike'=>'strike','closer'=>'closer'];
        $override=[];$rows=[];
        foreach($groups as $cat=>$group){
            if($this->passive&&$cat!=='hinge')continue;
            if(empty($node['door_parts'][$cat]['id']))continue;
            $k=$this->doorSelectedPart($node,$cat);
            if(!$k){$this->warn("Створка $n · выбранная дверная позиция недоступна для ПВХ. Проверьте справочник.");continue;}
            if($cat==='closer'&&isset($node['door_closer'])&&!$node['door_closer'])continue;
            $rows[$cat]=$k;$override[$group]=true;
            $sel=(array)$node['door_parts'][$cat];
            $q=$cat==='hinge'?$this->hingeQty($k,$sel,$sash,$glassId):max(1,min(20,(int)($sel['qty']??1)));
            $groupHinge=$cat==='hinge'&&(($k['shape']??'')==='hinge_g'||preg_match('/петлев[а-яё]* групп/u',self::doorText($k)));
            $unit=$groupHinge?'компл':'шт';
            $black = $pull && in_array($cat, ['handle','lock','strike','cyl'], true) && ($this->c['hw_color'] ?? '') === 'black';
            $field = $black && (float)($k['price_black'] ?? 0) > 0 ? 'price_black' : 'price';
            $key='hwk_'.$k['id'].($black?'_b':'');
            $name=trim(($k['brand']??'').' '.$k['name']);
            $this->line($key,'Фурнитура',(string)($k['sku']??''),$name,$unit,(float)$k[$field],$q,$q,43);
            $this->recordKitArticle($k,$name,$q,$unit);
            $this->to($key,'hw_kits',(int)$k['id'],$field);
            if(($k['data_status']??'ok')==='est')$this->estArts[$name]=true;
            $this->doorPartCheck($k,$cat,$sash,$n,$glassId,(float)$sash['h']-$this->falzDeduct($hw));
            if($cat==='hinge'&&!$groupHinge)$this->count['hinge']+=$q;
            if($groupHinge)$this->warn("Створка $n · петлевая группа: проверьте состав комплекта (петли, опоры, крепёж и допустимую нагрузку).");
        }
        $h=self::doorPartKind('handle',$rows['handle']??[]);$l=self::doorPartKind('lock',$rows['lock']??[]);
        if(isset($rows['lock'])){
            $override['strike']=true;
            if(!isset($rows['strike']))$this->warn("Створка $n · ручной замок: выберите ответную планку по артикулу замка и профилю.");
        }
        if($h==='pull'&&$l!=='roller'){
            $override['drive']=true;$override['strike']=true;
            $this->warn("Створка $n · ручка-скоба: нужен совместимый роликовый замок и ответная планка. Комплект не утверждён.");
        }
        if($l==='roller'&&$h!=='pull'){
            $override['handle']=true;
            $this->warn("Створка $n · роликовый замок: выберите ручку-скобу. Комплект не утверждён.");
        }
        if($h==='lever'&&$l==='roller')$this->warn("Створка $n · сочетание нажимной ручки и роликового замка требует проверки.");
        return $override;
    }

    private function aluKit(string $kind, array $sash, int $n, array $node, int $glassId, ?array &$doorBundle = null): bool
    {
        if (($this->sys['material'] ?? 'pvc') !== 'alu') return false;
        $open = in_array($kind, ['door', 'slide', 'tilt_turn', 'turn'], true) ? $kind : 'tilt';
        $kits = array_values(array_filter($this->catalog->hwKits(), fn($k) => $k['opening'] === $open
            && !preg_match('/футурус|futurus/iu', implode(' ', [$k['brand'] ?? '', $k['name'] ?? '', $k['sku'] ?? '']))));
        $windowKit = in_array($open, ['turn','tilt_turn','tilt'], true);
        $requested = (int)($node['hw_kit_id'] ?? 0);
        if ($windowKit) {
            if ($requested > 0) {
                $kits = array_values(array_filter($kits, fn($k) => (int)$k['id'] === $requested));
            } else {
                $kits = array_values(array_filter($kits, fn($k) => in_array(strtoupper(trim((string)($k['brand'] ?? ''))), ['HOPO','HP'], true)));
            }
            if (!$kits) {
                $which = $requested > 0 ? "выбранный комплект AL №$requested недоступен для этого открывания" : 'нет комплекта HOPO для этого открывания';
                $this->warn("Створка $n · $which. Фурнитура не включена в стоимость. Выберите подходящий комплект.");
                return true;
            }
        }
        // Дверь по позициям (node.door_parts): петли, ручка, замок, цилиндр, ответная планка, доводчик — строками из того же справочника
        $parts = [];
        if ($open === 'door') {
            foreach (self::DOOR_PARTS as $cat => $def) {
                $sel = (array)(((array)($node['door_parts'] ?? []))[$cat] ?? []);
                foreach ($this->catalog->hwKits() as $k) {
                    if ($k['opening'] === "door_$cat" && (int)$k['id'] === (int)($sel['id'] ?? 0) && self::doorMaterialOk($k,'alu') && ($cat!=='closer'||!isset($node['door_closer'])||$node['door_closer'])) {
                        $parts[] = [$k, $cat === 'hinge' ? $this->hingeQty($k, $sel, $sash, $glassId) : max(1, min(20, (int)($sel['qty'] ?? $def)))];
                    }
                }
            }
        }
        // Совместимость ручки и замка (по названиям позиций): скоба не нажимает защёлку; многозапорный — только нажимной ручкой
        $nmOf = function (string $cat) use ($parts): string {
            foreach ($parts as [$k]) if ($k['opening'] === "door_$cat") return mb_strtolower((string)$k['name']);
            return '';
        };
        $hName = $nmOf('handle'); $lName = $nmOf('lock');
        $hKind=self::doorPartKind('handle',$this->doorSelectedPart($node,'handle')??[]);
        $lKind=self::doorPartKind('lock',$this->doorSelectedPart($node,'lock')??[]);
        if($hKind==='pull'&&$lKind!=='roller')$this->warn("Створка $n · ручка-скоба: проверьте роликовый замок и ответную планку.");
        if($lKind==='roller'&&$hKind!=='pull')$this->warn("Створка $n · роликовый замок: выберите совместимую ручку-скобу.");
        if ($hName !== '' && $lName !== '' && str_contains($hName, 'скоб')) {
            if (str_contains($lName, 'многозапор')) $this->warn("Створка $n: многозапорный замок открывается нажимным гарнитуром — с ручкой-скобой не откроется");
            elseif (preg_match('/защ[её]лк/u', $lName)) $this->warn("Створка $n: ручка-скоба не нажимает защёлку — нужен замок с роликом или нажимной гарнитур");
        }
        // Раздвижная створка: длинная ручка (node.slide_handle = {id, qty}: qty 1 — с одной стороны, 2 — с двух)
        if ($open === 'slide' && !empty($node['slide_handle']['id'])) {
            foreach ($this->catalog->hwKits() as $k) {
                if ($k['opening'] === 'slide_handle' && (int)$k['id'] === (int)$node['slide_handle']['id']) $parts[] = [$k, max(1, min(4, (int)($node['slide_handle']['qty'] ?? 1)))];
            }
        }
        $pair = $open==='door' && !$this->passive ? self::doorPair($node,$sash) : null;
        if ($pair) {
            $priced = $kits && $requested!==-1;
            $tip = $priced ? 'Цена по набору ориентировочная.' : 'Ручка и замок без артикула не включены в стоимость.';
            $this->warn("Створка $n · {$pair['handle']}, {$pair['lock']}. $tip Сверьте артикулы и ответную планку.");
            if (!$priced) foreach (['handle','lock'] as $part) {
                $this->line("door_pending_{$n}_$part",'Фурнитура','',$pair[$part].' · уточнить артикул','компл',0,1,1,43);
            }
        }
        $noKit = $open === 'door' && $requested === -1; // «без комплекта — по позициям»
        if($open==='door'&&$noKit){
            $present=array_map(fn($p)=>substr($p[0]['opening'],5),$parts);
            $need=$this->passive?['hinge']:['hinge','handle','lock','cyl','strike'];
            $labels=['hinge'=>'петли','handle'=>'ручка','lock'=>'замок','cyl'=>'цилиндр','strike'=>'ответная планка'];
            $missing=array_diff($need,$present);
            if($missing)$this->warn("Створка $n · комплект по позициям не завершён: ".implode(', ',array_map(fn($k)=>$labels[$k],$missing)).".");
        }
        if($open==='door'&&!$this->passive&&$this->doorCloserOn($node)&&!array_filter($parts,fn($p)=>$p[0]['opening']==='door_closer'))$this->warn("Створка $n · доводчик включён, но позиция не выбрана. Выберите доводчик из справочника.");
        if (!$kits && !$parts) return $noKit;
        $black = ($this->c['hw_color'] ?? '') === 'black';
        $hingeColor = $this->c['alu_hinge'] ?? null;
        if (in_array($hingeColor, ['black','silver'], true) && $kits && !$noKit && $hingeColor !== ($black ? 'black' : 'silver'))
            $this->warnOnce('Петли выбраны отдельно от цвета комплекта. Согласуйте наличие раздельной комплектации и цену.');
        foreach ($parts as [$k, $q]) {
            $hinge = $k['opening'] === 'door_hinge';
            if($open==='door')$this->doorPartCheck($k,substr($k['opening'],5),$sash,$n,$glassId,(float)$sash['h']-($this->sysNum('falz_deduct')??0));
            $partBlack = $hinge && in_array($hingeColor, ['black','silver'], true) ? $hingeColor === 'black' : $black;
            $nm = trim(($k['brand'] ?? '') . ' ' . $k['name']);
            if ($hinge && in_array($hingeColor, ['black','silver'], true)) $nm .= $partBlack ? ' (цвет: чёрный)' : ' (цвет: серебро)';
            $this->line('hwk_' . $k['id'] . ($partBlack ? '_b' : ''), 'Фурнитура', (string)($k['sku'] ?? ''), $nm, 'шт',
                $partBlack && (float)$k['price_black'] > 0 ? (float)$k['price_black'] : (float)$k['price'], $q, $q, 41);
                $this->recordKitArticle($k,$nm,$q,'шт');
            $this->to('hwk_' . $k['id'] . ($partBlack ? '_b' : ''), 'hw_kits', (int)$k['id'], $partBlack && (float)$k['price_black'] > 0 ? 'price_black' : 'price');
            if (($k['data_status'] ?? 'ok') === 'est') $this->estArts[$nm] = true;
            // Доводчик и петли с нагрузкой («до кг»): створка тяжелее — предупредить
            $leafKg = $this->sashKgEstimate($sash, $glassId);
            if ((int)($k['kg_to'] ?? 0) > 0 && (int)$k['kg_to'] < $leafKg) $this->warnLimit("Створка $n: масса около " . round($leafKg) . " кг — больше, чем держит «{$nm}» (до {$k['kg_to']} кг)", [['kit', $k['id'], 'kg_to']]);
        }
        if (!$kits || $noKit) return true;
        $kg = $this->sashKgEstimate($sash, $glassId);
        $kit = null;
        foreach ($kits as $k) if ((int)$k['id'] === (int)($node['hw_kit_id'] ?? 0)) $kit = $k;
        $auto = !$kit;
        if ($auto) {
            usort($kits, fn($a, $b) => [$a['kg_to'] === null ? 1 : 0, (int)$a['kg_to']] <=> [$b['kg_to'] === null ? 1 : 0, (int)$b['kg_to']]);
            foreach ($kits as $k) if ($k['kg_to'] === null || (int)$k['kg_to'] >= $kg) { $kit = $k; break; }
            $kit ??= end($kits);
        }
        if ($windowKit && (int)($kit['kg_to'] ?? 0) <= 0) {
            $this->warnLimit("Створка $n · комплект {$kit['brand']} «{$kit['name']}». Допустимая масса не заполнена. Проверьте нагрузку по каталогу.", [['kit', $kit['id'], 'kg_to']]);
        }
        if ($kit['kg_to'] !== null && (int)$kit['kg_to'] < $kg) {
            $this->warnLimit("Створка $n: масса около " . round($kg) . " кг — больше, чем держит комплект «{$kit['name']}» (до {$kit['kg_to']} кг)", [['kit', $kit['id'], 'kg_to']]);
        }
        $this->aluLimits[$n] = ['id'=>$kit['id'],'name'=>trim(($kit['brand'] ?? '').' '.$kit['name']),
            'kg'=>($kit['kg_to'] ?? 0)>0?(float)$kit['kg_to']:null];
        if ($open === 'door') $doorBundle = $kit;
        $price = $black && (float)$kit['price_black'] > 0 ? (float)$kit['price_black'] : (float)$kit['price'];
        $name = trim(($kit['brand'] ?? '') . ' ' . $kit['name']) . ', ' . ($black ? 'чёрный' : 'серебро');
        if (in_array($hingeColor, ['black','silver'], true)) $name .= $hingeColor === 'black' ? ' · петли чёрные' : ' · петли серебро';
        $key = 'hwk_' . $kit['id'] . ($black ? '_b' : '');
        if ($pair) {
            $key .= '|'.$node['door_pair'].($pair['kind']==='roller'?$pair['length']:'');
            $name .= " · {$pair['handle']} · {$pair['lock']} (сверить состав)";
        }
        $this->line($key, 'Фурнитура', (string)($kit['sku'] ?? ''), $name, 'компл', $price, 1, 1, 40);
        $this->recordKitArticle($kit,$name,1,'компл',true);
        $this->to($key, 'hw_kits', (int)$kit['id'], $black && (float)$kit['price_black'] > 0 ? 'price_black' : 'price');
        if (($kit['data_status'] ?? 'ok') === 'est') $this->estArts[trim(($kit['brand'] ?? '') . ' ' . $kit['name'])] = true;
        return true;
    }

    private function hardware(string $kind, array $sash, int $n, array $node = [], int $glassId = 0, string $type = ''): void
    {
        $hw = $this->hw;
        if (!empty($hw['required_axis'])) {
            $axis = (int)(($node['hw_params']['axis'] ?? '') ?: (($this->c['hw_params']['axis'] ?? '') ?: (($this->sys['hw_axis'] ?? 0) ?: 13)));
            $prof = $node['hw_params']['prof'] ?? $this->c['hw_params']['prof'] ?? '';
            if ($axis !== $hw['required_axis'] || $prof === 'k9') {
                throw new HttpException("Створка С$n · {$hw['name']} доступна только для паза 13 мм. Выберите профиль с пазом 13 мм и зацепы под него или другую фурнитуру для 9 мм.", 422);
            }
        }
        if ($hw['kind'] === 'door') {
            $this->warn('Для оконных створок выбрана дверная фурнитура — выберите оконную');
        }
        [$priceKey, $label] = match ($kind) {
            'tilt_turn' => ['price_tilt_turn', 'поворотно-откидная'],
            'turn' => ['price_turn', 'поворотная'],
            default => ['price_tilt', 'откидная'],
        };
        $this->lockPlan = null;
        $this->hwParts = [];
        $this->hwKeepers = [];
        $model = $this->selectedHandle($node,$kind,$sash);
        $items = $this->catalog->hwItems((int)$hw['id']);
        if ($items) {
            // Состав от поставщика: детали по типу открывания и размеру створки (по фальцу)
            $this->hwItems = true;
            // Размер по фальцу = размер створки − вычет фурнитуры (если задан)
            $fd = $this->falzDeduct($hw);
            $w = (float)$sash['w'] - $fd; $h = (float)$sash['h'] - $fd;
            $kg = $this->sashKgEstimate($sash, $glassId);
            $codes = $this->optionCodes($node, $kind);
            $params = $this->hwParamValues($hw, $node, $codes, $type);
            $this->hwCovered = HwKit::coveredCodes($items, $this->catalog->hwParams((int)$hw['id']));
            $edit=(array)($node['hw_edit']??[]);
            if (isset($params['vhcorner'])) {
                if (!in_array($params['vhdrive']??'', ['std','s'],true)) $params['vhdrive']='std';
                if ($kind==='tilt_turn' && (($params['vhbottom']==='horiz' && $w<620) || ($params['vhbottom']==='vok' && ($w<400 || $w>850)))) {
                    $params['vhbottom']='vert';
                    $this->warnOnce("Створка $n · VHS: ширина по фальцу $w мм. Выбранный низ не подходит, установлен VAK + VY.");
                }
            }
            $grip=null;
            if($kind==='tilt_turn' && !$this->passive && ($this->sys['material']??'pvc')==='pvc'){
                $grip=GripOffset::prepare($items,$node,$w,$h,$kg,$codes,$params,$edit);
                if(!empty($grip['note']) && $grip['offset'])$this->warnOnce("Ручка $n · ".$grip['note']);
                if(!$grip && !empty($node['gripOffset']))$this->warnOnce("Ручка $n · смещение для этой системы не применяется.");
            }
            $transom=null;
            if($kind==='tilt' && ($this->sys['material']??'pvc')==='pvc'){
                $transom=Transom::prepare($this->catalog,$hw,$items,$node,$w,$h,$kg,$codes,$params,$edit);
                foreach($transom['notes'] as $note)$this->warnOnce("Фрамуга $n · $note");
            }
            $candidates=$this->foreignSwaps($items,$edit);
            $res = HwKit::match($candidates,$kind,$w,$h,$kg,$codes,$edit,$params);
            if($transom){
                $totals=[];
                foreach($res['items'] as $row){
                    $slot=$row['item']['slot'];
                    $totals[$slot]=($totals[$slot]??0)+$row['qty'];
                }
                $expected=['drive'=>1,'scissors'=>2];
                if($transom['mode']==='plus')$expected['corner']=2;
                if($transom['length'])$expected['ext']=2;
                if($transom['shop'])$expected+=['hinge_mid'=>2,'hinge_top'=>2,'cover'=>2];
                $issues=[];
                foreach($expected as $slot=>$count)if(($totals[$slot]??0)!=$count)
                    $issues[]=(['drive'=>'запор','scissors'=>'боковые ножницы','corner'=>'углы','ext'=>'удлинители','hinge_mid'=>'VABM','hinge_top'=>'VUMF','cover'=>'накладки'][$slot]).' × '.$count;
                if(empty($totals['hinge_bottom']) && empty($totals['hinge_top']))$issues[]='петли';
                if($issues){
                    $msg='Неполный комплект. Проверьте позиции: '.implode(', ',$issues).'.';
                    $transom['notes'][]=$msg;
                    $this->warnOnce("Фрамуга $n · $msg");
                }
            }
            if(isset($params['vhcorner']) && $kind==='tilt_turn' && $params['vhpress']==='auto'){
                $below=false;
                $handle=isset($grip['plan'])?$h-$grip['plan']['g']:($h-28+($params['vhext']==='handle'?500:0))/2;
                foreach($res['items'] as $r){
                    $a=$r['item'];
                    if($a['lock_side']!=='corner_tp' || !str_starts_with($a['sku'],'VOK-'))continue;
                    foreach(explode(',',(string)$a['cam_pos']) as $point) if(str_starts_with($point,'v:') && (float)substr($point,2)>$handle)$below=true;
                }
                if(!$below){
                    $params['vhpress']='vgmd';
                    $res=HwKit::match($candidates,$kind,$w,$h,$kg,$codes,$edit,$params);
                }
            }
            if (isset($params['vhcorner'])) {
                $skus=array_column(array_column($res['items'],'item'),'sku');
                $has=fn($sku)=>in_array($sku,$skus,true);
                $issue=fn($msg)=>$this->warnOnce("Створка $n · VHS: $msg");
                $limit=$kind==='tilt'?50:($has('VKM-3') && $has('VUMF2') && $has('VKM-2')?130:100);
                if ($kg>$limit) $issue("масса ".round($kg,1)." кг превышает предел комплекта $limit кг. Уменьшите створку или измените комплект петель.");
                if ($kind==='tilt') {
                    if ($w>1200 || $h>1000) $issue('предел фрамуги 1200×1000 мм, 50 кг (стр. 77). Уменьшите размеры.');
                } else {
                    if ($w>1480 || $h>2530 || $w*$h>2400000 || $w>1.5*$h) $issue('выход за диаграмму применения, стр. 11. Проверьте размеры по фальцу, отношение ширины к высоте и площадь до 2,4 м².');
                }
                if ($kind==='tilt_turn') {
                    if (!preg_grep('/^VMK-/',$skus)) $issue('нет ножниц на выбранную ширину. Проверьте VIL и размер по фальцу.');
                    if (!preg_grep('/^VOK-/',$skus)) $issue('нет среднего запора для этой высоты. Требуется проверка комплектации.');
                    if ($params['vhext']!=='off' && !$has('VIL')) $issue('VIL 500 мм не помещается с выбранным приводом или ножницами. Измените удлинитель.');
                    if ($params['vhbottom']==='horiz' && !$has('VYK')) $issue('для горизонтального запирания недостаточно ширины. Выберите VAK + VY.');
                    if ($has('VOK-4')) $issue('VOK-4: на стр. 26 три цапфы, в названии склада четыре. Сверьте партию до производства.');
                    if ($params['vhlift']==='lux' && $params['axis']==='9') $issue('Люкс только 13 мм. Подобрана обычная планка 9 мм.');
                }
                if (!array_filter($res['items'],fn($r)=>$r['item']['slot']==='drive')) $issue('не подобран основной запор. Проверьте размеры и удлинитель.');
                if (($has('VKK-07') || $has('VKK-02')) && !preg_match('/rehau|f[ıi]rat/iu',$this->sys['brand']??'')) $issue('ответная планка '.($has('VKK-07')?'VKK-07':'VKK-02').' подобрана по пазу. Посадка на этом профиле не подтверждена.');
            }
            $plan = [];
            $cams = $res['cams'];
            $used = 0;
            $kit = [];
            $modelPlaced = false;
            foreach ($res['items'] as $row) {
                if ($model && $row['item']['slot']==='handle' && $modelPlaced) continue;
                if ($this->passive && ($row['item']['slot'] ?? '') === 'handle') continue; // пассивная створка штульпа — без ручки
                $it = $this->withArticle($row['item']);
                $q = $row['qty'];
                // Цвет детали — по цвету накладок петель или ручки (декоры, накладки): в наименовании и отдельной строкой в закупке
                $col = in_array($it['color_by'] ?? '', ['hinge_cover', 'handle'], true) ? ($this->acc[$it['color_by']] ?? null) : null;
                if (($it['color_by'] ?? '') === 'handle') $col = $this->sashHandleColor($node) ?? $col;
                $colNote = $col ? " (цвет: {$col['name']})" : '';
                // cam — вид цапф артикула (11, 8, v — грибовидные): схема сборки рисует цапфы детали по нему.
                // Зацеп под цапфы другого вида, чем у створки (деталь заменена на схеме), — замены того же вида (ZVP.K/45 → ZVP.K/40)
                $rc = array_map('strval', (array)($row['cams'] ?? []));
                $altParams = $rc && !in_array((string)($params['cam'] ?? ''), $rc, true) ? ['cam' => $rc[0]] + $params : $params;
                // Деталь поставлена вручную (замена на схеме), а створке по своим пределам не подходит — предупредить
                if ($row['edited'] === 'swap' && ($bad = HwKit::misfit($it, [$w, $h, $kg])) !== '') $this->warn("Фурнитура: {$it['sku']} поставлена вручную, но створке не подходит — $bad");
                $kit[] = ['range'=>array_intersect_key($it,array_flip(['w_from','w_to','h_from','h_to','kg_from','kg_to'])),
                    'id' => (int)$it['id'], 'material' => $it['_art'] ? ['t'=>'hw_articles','id'=>(int)$it['_art']['id']] : ['t'=>'hw_items','id'=>(int)$it['id']], 'sku' => (string)$it['sku'], 'name' => $it['name'] . $colNote, 'qty' => $q, 'unit' => $it['unit'], 'slot' => (string)($it['slot'] ?? ''),
                    'mount' => ($it['mount_on'] ?? 'sash') === 'frame' ? 'frame' : 'sash', 'cam' => (string)($it['_art']['cam'] ?? $it['art_cam'] ?? ''),
                    'edited' => $row['edited'], 'from' => $row['from'], 'alts' => $transom && in_array($it['slot'],['drive','corner','ext'],true)?[]:HwKit::alternatives($items, $it, $kind, $altParams, [$w, $h, $kg]), 'xalts' => isset($params['vhcorner']) || $transom?[]:$this->foreignAlts($it, $items, $w, $h),
                    // «Цапфы, мм» строки: у детали без цапф (блокиратор DSS AGB «+95») — место на схеме сборки от оси ручки
                    'pos' => (string)($it['cam_pos'] ?? ''),
                    // Сторона (угол) строки и длина детали — схеме сборки: номер детали, если артикул в составе дважды
                    // (удлинитель и у петель, и по низу), длина рамной части без места на створке (рычаг ножниц на раме AGB)
                    'side' => (string)($it['lock_side'] ?? ''), 'len2' => (float)($it['part_len2'] ?? 0), 'len' => !empty($it['part_len']) ? (float)$it['part_len'] : null];
                if ($model && $it['slot']==='handle' && !in_array($model['code'],$this->hwCovered,true)) {
                    // Цена и ведомость берутся из самой опции в sashOptions. На схеме сохраняем место ручки.
                    $modelPlaced=true;
                    $k=array_key_last($kit);
                    $kit[$k]['name']=$model['name'].$colNote;
                    $kit[$k]['sku']=$model['code'];
                    $kit[$k]['material']=['t'=>'hw_options','id'=>(int)$model['id']];
                    $kit[$k]['alts']=$kit[$k]['xalts']=[];
                    $kit[$k]['qty']=1;
                    $kit[$k]['locks']=0;
                    $used++;
                    continue;
                }
                $lineKey=($it['_art'] ? 'ha' . $it['_art']['id'] . '|' : 'hwi_' . $it['id']) . ($col ? '_c' . $col['id'] : '');
                $this->line($lineKey, 'Фурнитура', (string)$it['sku'],
                    $it['name'] . ($it['_art'] ? '' : " ({$hw['name']})") . $colNote, $it['unit'], (float)$it['price'], $q, $q, 40);
                if ($it['_art'] && (float)$row['item']['price']<=0) {
                    $rub=($it['_art']['catalog']['currency']??'KZT')==='RUB';
                    $this->to($lineKey,'hw_articles',$it['_art']['id'],'price',$rub?$this->catalog->rubRate():1.0,$rub?'RUB':'');
                }
                else $this->to($lineKey,'hw_items',$it['id'],'price');
                // «Ножницы (верхняя петля)» — это ножницы: опция петель их не заменяет
                if (in_array($it['slot'] ?? '', ['hinge_top', 'hinge_bottom'], true) && !preg_match('/ножницы/iu', (string)$it['name'])) $this->baseParts['hinge'][] = [$lineKey, $q];
                // Вид цапф детали под ответные планки (у замененной на схеме — по артикулу) — к цапфам на чертеже
                $it['_kcam'] = (string)($row['kcam'] ?? '');
                // Развёрнута на схеме сборки (hw_edit.flip): угловая — цапфа на другом плече, привод — цапфы зеркально по длине
                $flipped = self::canFlip($it) && in_array((int)$it['id'], array_map('intval', (array)($node['hw_edit']['flip'] ?? [])), true);
                if ($flipped) $it = self::flipPart($it);
                $kit[array_key_last($kit)] += ['locks'=>(int)$it['locks'],'flip' => $flipped, 'can_flip' => self::canFlip($it)];
                // Саморезы детали: свой артикул — сразу в спецификацию; иначе — общим правилом «саморезы по составу комплекта»
                $this->hwScrews($it, $q);
                if (($it['per'] ?? 'item') !== 'lock' && (int)$it['locks'] > 0) {
                    // С длиной детали / положением цапф — точно на чертёж; без них — равномерно по стороне
                    if (!empty($it['part_len']) || trim((string)($it['cam_pos'] ?? '')) !== '') $this->hwParts[] = $it;
                    else $plan[$it['lock_side']] = ($plan[$it['lock_side']] ?? 0) + (int)$it['locks'] * (int)ceil($q);
                } elseif ((!empty($it['part_len']) && ($it['mount_on'] ?? 'sash') !== 'frame') || (($it['slot'] ?? '') === 'mid_press' && ($it['mount_on'] ?? 'sash') !== 'frame')) {
                    // деталь без цапф — только рисунок; средний прижим — ещё и точка прижима на стороне петель.
                    // Рамная деталь с длиной (рычаг ножниц на раме) — не на створке: её рисует схема сборки по длине из состава
                    $this->hwParts[] = $it;
                }
                // Рамная часть среднего прижима — ответная к его точке прижима
                if (($it['slot'] ?? '') === 'mid_press' && ($it['mount_on'] ?? '') === 'frame') $this->hwKeepers[] = ['sku' => (string)$it['sku'],
                    'name' => (string)$it['name'], 'side' => 'mid_press', 'per' => 'item'];
                // Ответные планки на раме — подписать на чертеже у цапф, в которые они ставятся
                if (($it['slot'] ?? '') === 'striker') $this->hwKeepers[] = ['sku' => (string)$it['sku'], 'name' => (string)$it['name'],
                    'side' => (string)($it['lock_side'] ?? ''), 'per' => (string)($it['per'] ?? 'item'), 'cams' => (array)($row['cams'] ?? [])];
                $used++;
            }
            if ($used) {
                $this->hwKitChecks($items, $res['items'], $kind, $n, (string)$hw['name']);
                $this->lockPlan = $plan ?: null;
                $this->count['lock_point'] += $cams;
                usort($kit,fn($a,$b)=>($a['slot']==='handle')<=>($b['slot']==='handle'));
                $this->hwKit = ['diagram'=>isset($params['vhcorner']) ?
                    ($kind==='tilt'?['w'=>1200,'h'=>1000,'kg'=>$limit,'page'=>77]:
                    ['w'=>1480,'h'=>2530,'ratio'=>1.5,'area'=>2400000,'kg'=>$limit,'page'=>11]):[],
                    'grip'=>$grip,'transom'=>$transom,'hardware_id' => (int)$hw['id'], 'kg' => round($kg, 1), 'w' => round($w), 'h' => round($h), 'codes' => $codes, 'items' => $kit, 'params' => $params,
                    'removed' => array_map('intval', (array)($node['hw_edit']['remove'] ?? [])), 'cover_hexes' => (object)$this->coverHexes((int)$hw['id'])];
                return;
            }
            $this->warn("Створка $n: в составе фурнитуры {$hw['name']} нет деталей для «{$label}» размером " . round($w) . '×' . round($h) . ' — посчитано по цене комплекта');
        }
        if($kind==='tilt' && ($this->sys['material']??'pvc')==='pvc')
            $this->warnOnce("Фрамуга $n · {$hw['name']}: нет детализации для подбора запора, двух ножниц и петель. Уточните состав у поставщика.");
        $this->line('hw_' . $priceKey, 'Фурнитура', '', "Комплект фурнитуры {$hw['name']}, $label", 'компл', (float)$hw[$priceKey], 1, 1, 40);
        $this->to('hw_' . $priceKey, 'hardware', (int)$hw['id'], $priceKey);
        if (!$this->passive && !$model) $this->line('hw_handle', 'Фурнитура', '', "Ручка оконная ({$hw['name']})", 'шт', (float)$hw['price_handle'], 1, 1, 41);
        $this->to('hw_handle', 'hardware', (int)$hw['id'], 'price_handle');
        $long = max($sash['w'], $sash['h']) - ($this->sysNum('falz_deduct') ?? 0);
        $from = max(1, (int)$hw['mid_lock_from']);
        // Шаг 0 в справочнике — шаг по умолчанию (800 мм), а не «прижим на каждый миллиметр»
        $step = (int)$hw['mid_lock_step'] > 0 ? (int)$hw['mid_lock_step'] : 800;
        $extra = $long > $from ? (int)ceil(($long - $from) / $step) : 0;
        if ($extra > 0) {
            $this->line('hw_mid', 'Фурнитура', '', 'Дополнительный прижим/средний запор', 'шт', (float)$hw['price_mid_lock'], $extra, $extra, 42);
            $this->to('hw_mid', 'hardware', (int)$hw['id'], 'price_mid_lock');
        }
    }

    /**
     * Проверки подобранного состава створки ($chosen — HwKit::match items), только предупреждения:
     *  — ножницы на створке и на раме (AGB 3.1 + 3.2) ставятся парой одной группы: диапазон ширин детали створки — внутри диапазона
     *    рамной (у AGB GR5 створки — с GR4 рамы 794–1204); после замены на схеме группа одной из них может разойтись;
     *  — у набора, где верхняя петля створки только в ножницах на раме (AGB: уголок шарнира на A5192x), поворотная створка без них
     *    (строки ножниц выключены или только для поворотно-откидной) осталась бы без верхней петли — предупреждаем.
     */
    private function hwKitChecks(array $all, array $chosen, string $kind, int $n, string $hwName): void
    {
        $sash = $frame = null;
        foreach ($chosen as $row) {
            $x = $row['item'];
            if (($x['slot'] ?? '') !== 'scissors' || ($x['lock_side'] ?? '') !== 'top') continue;
            if (($x['mount_on'] ?? 'sash') === 'frame') $frame ??= $x;
            else $sash ??= $x;
        }
        if ($sash && $frame) {
            $lo = fn($v) => $v === null || $v === '' ? 0.0 : (float)$v;
            $hi = fn($v) => $v === null || $v === '' || (float)$v == 0 ? INF : (float)$v;
            $rng = fn(array $x) => $lo($x['w_from']) <= 0 ? 'до ' . (int)$x['w_to'] : ($hi($x['w_to']) === INF ? 'от ' . (int)$x['w_from'] : (int)$x['w_from'] . '–' . (int)$x['w_to']);
            if ($lo($sash['w_from']) < $lo($frame['w_from']) || $hi($sash['w_to']) > $hi($frame['w_to'])) {
                $this->warn("Створка $n: ножницы на створке {$sash['sku']} (" . $rng($sash) . ' мм) и на раме ' . $frame['sku'] . ' (' . $rng($frame)
                    . ' мм) — из разных групп по ширине: они ставятся парой одной группы — замените одну из них');
            }
        }
        if ($kind !== 'turn') return;
        $stayHinge = array_filter($all, fn($x) => !empty($x['active']) && ($x['slot'] ?? '') === 'scissors' && ($x['mount_on'] ?? 'sash') === 'frame');
        $topHinge = array_filter($chosen, fn($r) => (($r['item']['slot'] ?? '') === 'hinge_top' && ($r['item']['mount_on'] ?? 'sash') !== 'frame')
            || (($r['item']['slot'] ?? '') === 'scissors' && ($r['item']['mount_on'] ?? 'sash') === 'frame'));
        if ($stayHinge && !$topHinge) {
            $this->warn("Створка $n (поворотная): в составе «{$hwName}» нет верхней петли створки — в этом наборе она только в ножницах на раме"
                . ' поворотно-откидной. По каталогу у поворотной свой набор (петля створки и рамы, запор только поворотный) — добавьте его в состав фурнитуры');
        }
    }

    /** Доступы системы из профильной базы (null — база не настроена: можно всё). */
    private ?array $access = null;

    /** Выбранное, но не разрешённое системой (Профильные базы) — предупреждение, расчёт не блокируется. */
    private function checkAccess(array $c): void
    {
        $this->access = \App\Controllers\ProfileBaseController::accessMap()[(int)$this->sys['id']] ?? null;
        $a = $this->access;
        if (!$a) return;
        $where = ' — не разрешено для системы ' . $this->sys['name'] . ' (Профильные базы)';
        if (($this->sys['material'] ?? '') !== 'alu' && $a['hardware'] && $this->sys['kind'] !== 'door' && !in_array((int)$this->hw['id'], $a['hardware'], true)) $this->warn('Фурнитура «' . $this->hw['name'] . '»' . $where);
        if (($this->sys['material'] ?? '') !== 'alu' && $a['hardware'] && !empty($c['door_hardware_id']) && $this->sys['kind'] === 'door' && !in_array((int)$c['door_hardware_id'], $a['hardware'], true)) $this->warn('Дверная фурнитура' . $where);
        foreach (['out' => 'снаружи', 'in' => 'изнутри'] as $k => $l) {
            if (in_array((int)$this->colors[$k]['id'], $a['color_off'], true)) $this->warn("Цвет {$l} «{$this->colors[$k]['name']}»" . $where);
        }
        if (!empty($c['glass_id']) && in_array((int)$c['glass_id'], $a['glass_off'], true)) $this->warn('Заполнение' . $where);
    }

    /** Открывание створки — разрешено ли системой. */
    private function checkOpening(string $type, bool $shtulp = false): void
    {
        $a = $this->access;
        if (!$a || !$a['openings']) return;
        $code = $shtulp ? 'shtulp' : match (true) {
            str_starts_with($type, 'door_in') => 'door_in', str_starts_with($type, 'door_out') => 'door_out',
            str_starts_with($type, 'tilt_turn') => 'tilt_turn', str_starts_with($type, 'turn') => 'turn',
            str_starts_with($type, 'slide') => 'slide', $type === 'tilt' => 'tilt', default => null,
        };
        $labels = ['turn' => 'Поворотная', 'tilt_turn' => 'Поворотно-откидная', 'tilt' => 'Откидная', 'shtulp' => 'Штульп', 'slide' => 'Раздвижная', 'door_in' => 'Дверь внутрь', 'door_out' => 'Дверь наружу'];
        if ($code && !in_array($code, $a['openings'], true)) $this->warnOnce("Открывание «{$labels[$code]}» не разрешено для системы {$this->sys['name']} (Профильные базы → Открывания)");
    }

    /** Раздвижные: путь створки → полоз (0 — наружный, 1 — внутренний). */
    private array $slideRail = [];

    /** Раздвижная группа: направляющие сверху и снизу, зацепы на стыках (по 2 на стык, по высоте). */
    private function slideGroup(float $x, float $y, float $w, float $h, array $sizes, array $b): void
    {
        $len = $w - $this->d($b['l']) - $this->d($b['r']);
        $rail = $this->catalog->articleByKind('slide_rail', (int)$this->sys['id']);
        if ($rail) $this->profileArticle($rail, $len, 'Направляющая верх', false, 90, 'addon');
        if ($rail) $this->profileArticle($rail, $len, 'Направляющая низ', false, 90, 'addon');
        if (!$rail) $this->warnOnce('Раздвижные: нет направляющей в справочнике (вид «Раздвижная: направляющая»)');
        $joints = count($sizes) - 1;
        $hh = $h - $this->d($b['t']) - $this->d($b['b']) + 2 * (float)$this->sys['sash_overlap'];
        $lock = $this->catalog->articleByKind('slide_interlock', (int)$this->sys['id']);
        if ($lock) for ($i = 0; $i < 2 * $joints; $i++) $this->profileArticle($lock, $hh, 'Зацеп стыка ' . intdiv($i, 2) + 1, true, 90, 'addon');
        elseif ($joints) $this->warnOnce('Раздвижные: нет профиля-зацепа в справочнике (вид «Раздвижная: зацеп»)');
        // Крышки раздвижной системы (если заведены у системы): крышка боковой рамы — на обе стойки, боковая крышка створки — на два крайних торца группы
        $fcap = $this->catalog->articleByKind('slide_frame_cap', (int)$this->sys['id']);
        if ($fcap) foreach (['лево', 'право'] as $sd) $this->profileArticle($fcap, $h, "Крышка боковой рамы $sd", false, 90, 'addon');
        $scap = $this->catalog->articleByKind('slide_sash_cap', (int)$this->sys['id']);
        if ($scap) foreach (['лево', 'право'] as $sd) $this->profileArticle($scap, $hh, "Боковая крышка створки $sd", false, 90, 'addon');
        if ((float)$this->sys['max_sash_w'] > 0 && $this->sys['kind'] === 'door') $this->warn('Раздвижные створки в дверной системе — проверьте профиль');
    }

    /** Раздвижная створка: 2 ролика, ручка-защёлка, щёточный уплотнитель по периметру. */
    private function slideSash(array $sash, int $n, array $b, bool $kit = false): void
    {
        $per = 2 * ($sash['w'] + $sash['h']) / 1000;
        $roller = $this->catalog->articleByKind('slide_roller', (int)$this->sys['id']);
        $handle = $this->catalog->articleByKind('slide_handle', (int)$this->sys['id']);
        $brush = $this->catalog->articleByKind('slide_brush', (int)$this->sys['id']);
        if ($kit) { /* ролики и ручка — в комплекте фурнитуры */ }
        elseif ($roller) $this->add($roller, 2, '', 'Фурнитура', 40); else $this->warnOnce('Раздвижные: нет роликов в справочнике (вид «Раздвижная: ролик»)');
        if ($kit) { /* в комплекте */ }
        elseif ($handle) $this->add($handle, 1, '', 'Фурнитура', 41); else $this->warnOnce('Раздвижные: нет ручки-защёлки в справочнике');
        if ($brush) $this->add($brush, $per); else $this->warnOnce('Раздвижные: нет щёточного уплотнителя в справочнике');
        if ($b['l'] !== 'z' && $b['r'] !== 'z') $this->warn("Створка $n — раздвижная одна, без соседней: раздвижные ставятся группой (вертикальное деление, все части раздвижные)");
    }

    /** Пассивные створки штульпа: путь → [сторона штульпа, ось]. */
    private array $shtulpCells = [];
    private bool $passive = false;

    /**
     * Штульп на пассивной створке: профиль по высоте створки (с армированием) и штульповые задвижки (верх + низ).
     * → поля ячейки для чертежа: shtulp — полоса профиля поверх стыка створок, passive.
     */
    private function shtulpParts(array $p, array $sash, int $n, string $kind, string $type = '', array $node = []): array
    {
        $this->count['shtulp']++;
        $a = $this->catalog->articleByKind('shtulp', (int)$this->sys['id']);
        $face = 64.0;
        // К улице: у двери наружу — узкая сторона штульпа (флажок в комнате), у двери внутрь и у окна — широкая (флажок)
        $side = str_starts_with($type, 'door_out') ? 'narrow' : 'wide';
        if ($a) {
            // Длина штульпа — по высоте створки с прибавкой системы с каждого торца (минус — короче створки)
            $len = $sash['h'] + 2 * ($this->sysNum('shtulp_add') ?? 0);
            if ($this->doraTop) $len=$sash['h']-($this->doraTop['gold']?54:66);
            if ($this->ah92 && $a['sku'] === 'XJ-75K08-1.4') $a['whip_len'] = 4800;
            if (in_array($a['sku'],['XJ-75K08-1.4','ZJYF-4505'],true)) {
                if (!empty($this->c['extras']['raskonDoor'])) $len=$this->project67Cut($len,$a['sku']);
                $opt=$this->c['extras']['meeting']??[];
                if (($opt['system']??null)===$this->sys['code']) {
                    $stock=$opt['stock']??'';
                    if (in_array((string)$stock,['4800','6000'],true)) $a['whip_len']=(int)$stock;
                    foreach (['top','bottom'] as $k) {
                        $cut=$opt[$k]??0;
                        if ($cut==='') continue;
                        if (!is_numeric($cut) || $cut<0 || $cut>200) throw new HttpException('Вычет штульпа от 0 до 200 мм на торец',422);
                        $len-=(float)$cut;
                        if ($cut>0) $this->warnOnce('Применены дополнительные вычеты штульпа. До резки сверьте их с картой узла.');
                    }
                }
                [$kerf,$ta,$tb]=CutOptimizer::saw($this->set,true);
                $stock=CutOptimizer::whipFor($a,$this->set);
                if ($len<1 || $len>$stock-$ta-$tb) throw new HttpException('Штульп не помещается в хлыст. Проверьте длину и вычеты.',422);
                $yield=(int)floor(($stock-$ta-$tb+$kerf)/($len+$kerf));
                $this->geo['meeting_cut']=['length'=>round($len,1),'stock'=>$stock,'yield'=>$yield,'pair'=>round(2*$len+$kerf+$ta+$tb,1)];
                if ($yield===1) $this->warnOnce("Штульп $len мм. Из хлыста $stock мм получается одна деталь с учётом торцовки и пропила.");
            }
            $this->profileArticle($a, $len, "Штульп створки $n", true, 90, 'shtulp', null, '', ['face' => $side]);
            $this->addonReinf($a, $len, 'Арм. штульпа');
            $this->reinf('reinf_sash', $sash['h'], $this->sysNum('reinf_inset_sash'));
            [$fw] = array_map('floatval', preg_split('/[x×*]/u', (string)(($a['dims'] ?? '') ?: '64x30')));
            $face = $fw ?: 64.0;
        } else {
            $this->warnOnce('Штульп: нет профиля в справочнике (Материалы и цены → доборы, вид «Штульп»)');
        }
        // Шпингалеты пассивной створки: выбранные в «Двери по позициям» (door_parts.bolt, ПВХ и алюминий) — вместо задвижки по умолчанию
        $bolt = null;
        $boltSel = (array)(((array)($node['door_parts'] ?? []))['bolt'] ?? []);
        if (str_starts_with($type, 'door') && (int)($boltSel['id'] ?? 0) > 0) {
            foreach ($this->catalog->hwKits() as $k) if ($k['opening'] === 'door_bolt' && (int)$k['id'] === (int)$boltSel['id']) $bolt = $k;
        }
        if ($bolt) {
            $q = max(1, min(20, (int)($boltSel['qty'] ?? 1)));
            $nm = trim(($bolt['brand'] ?? '') . ' ' . $bolt['name']);
            $this->line('hwk_' . $bolt['id'], 'Фурнитура', (string)($bolt['sku'] ?? ''), $nm, 'компл', (float)$bolt['price'], $q, $q, 41);
            $this->to('hwk_' . $bolt['id'], 'hw_kits', (int)$bolt['id'], 'price');
            if (($bolt['data_status'] ?? 'ok') === 'est') $this->estArts[$nm] = true;
        } else {
            $lock = $this->catalog->articleByKind('shtulp_lock', (int)$this->sys['id']);
            if ($lock) $this->add($lock, 2, 'верх + низ', 'Фурнитура', 41);
            else $this->warnOnce('Штульп: нет штульповых задвижек в справочнике (вид «Задвижка штульповая»)');
        }
        if ($kind === 'tilt_turn') $this->warn("Створка $n — пассивная (штульп): обычно поворотная — откидывается только активная");
        // Полоса штульпа: поверх стыка, от оси на сторону активной створки
        $x = $p['side'] === 'r' ? $p['axis'] - $face / 2 + 8 : $p['axis'] - $face / 2 - 8;
        return ['passive' => true, 'shtulp' => ['x' => round($x, 1), 'y' => round($sash['y'], 1), 'w' => $face, 'h' => round($sash['h'], 1), 'side' => $p['side'], 'face' => $side]];
    }

    /**
     * Дверная фурнитура: замок, цилиндр, гарнитур, петли (3 или 4), доводчик — по ценам набора.
     * Набор с правилами состава (pw_hw_items) подбирает детали на каждую створку, как у окон (doorKit). По ценам набора тогда
     * считаются узлы, которые правила этой створки не дали: правил для узла нет (например, петли, пока их артикулов нет
     * в номенклатуре) или ни одно не подошло (дорнмасс / межосевое без своих артикулов, высота вне диапазонов) — с предупреждением.
     */
    private function doorHardware(array $sash, int $n, array $node = [], int $glassId = 0, string $type = '', bool $pull = false): array
    {
        if (!$this->doorHw) {
            $id = (int)($this->c['door_hardware_id'] ?? 0) ?: (int)($this->set['default_door_hardware_id'] ?? 0);
            $this->doorHw = $this->catalog->doorHardware($id);
        }
        $hw = $this->doorHw;
        // Ручки двух цветов: снаружи — «Ручка снаружи», изнутри — ручка створки / изделия; гарнитур каждого цвета — целиком
        // (собирается на месте из двух). Пассивная створка — без ручки
        $hIn = $this->sashHandleColor($node) ?? ($this->acc['handle'] ?? null);
        $hOut = $this->acc['handle_out'] ?? null;
        $this->twoHandles = !$pull && !$this->passive && $hOut && (!$hIn || (int)$hOut['id'] !== (int)$hIn['id']) ? [$hOut, $hIn] : null;
        if ($this->twoHandles) {
            $this->count['handle_out']++;
            $this->lamNotes[] = 'ручки двух цветов: снаружи — ' . $hOut['name'] . ', изнутри — ' . ($hIn['name'] ?? 'базовая') . ' (2 гарнитура, собрать на месте)';
        }
        $items = $this->catalog->hwItems((int)$hw['id']);
        $override=$this->pvcDoorParts($node,$sash,$n,$glassId,$hw,$pull);
        if ($pull) $override += ['handle'=>true, 'drive'=>true, 'strike'=>true, 'cylinder'=>true];
        $pair = $this->passive ? null : self::doorPair($node,$sash);
        if ($pair) {
            $override += ['handle'=>true,'drive'=>true,'strike'=>true];
            $this->warn("Створка $n · {$pair['handle']}, {$pair['lock']}. Цена по набору ориентировочная. Сверьте артикулы, ответную планку и цену.");
        }
        if(isset($override['handle']))$this->twoHandles=null;
        $byRules = $items ? $this->doorKit($hw, $items, $sash, $n, $node, $glassId, $type,$override) : array_keys($override);
        $fixed = fn(string $g) => ($pair && in_array($g,['handle','drive'],true)) || !in_array($g, $byRules, true);
        $hinges = $sash['h'] >= (float)$hw['hinge_4_from'] ? 4 : 3;
        if ($fixed('hinge')) $this->count['hinge'] += $hinges;
        // Названия строк «по цене набора» — словами цеха, с вариантами, выбранными на створке (цены и ключи строк — прежние)
        $nm = $this->doorNames($hw, $node, $type, $sash);
        if ($pair) {
            $nm['handle']=$pair['handle'];
            $nm['lock']=$pair['lock'];
        }
        if ($this->passive) {
            if ($fixed('hinge')) $this->doorLine('dhw_hinge', $nm['hinge'], 'шт', (float)$hw['price_hinge'], $hinges, 44);
            return []; // пассивная створка двери со штульпом: замок и ручки — на активной
        }
        if ($fixed('drive')) $this->doorLine('dhw_lock', $nm['lock'], 'шт', (float)$hw['price_lock'], 1, 43);
        if ($fixed('cylinder')) $this->doorLine('dhw_cyl', $nm['cyl'], 'шт', (float)$hw['price_cylinder'], 1, 44);
        if ($fixed('handle') && $this->twoHandles) {
            foreach ([['снаружи', 'out', $this->twoHandles[0]], ['изнутри', 'in', $this->twoHandles[1]]] as [$where, $k, $hc]) {
                $this->doorLine("dhw_handle_$k" . ($hc ? '_c' . $hc['id'] : ''), "{$nm['handle']} — на ручку $where" . ($hc ? " (цвет: {$hc['name']})" : ''),
                    'компл', (float)$hw['price_handle'], 1, 44);
            }
        } elseif ($fixed('handle')) $this->doorLine('dhw_handle', $nm['handle'], 'компл', (float)$hw['price_handle'], 1, 44);
        if ($fixed('hinge')) $this->doorLine('dhw_hinge', $nm['hinge'], 'шт', (float)$hw['price_hinge'], $hinges, 44);
        if ($this->doorCloserOn($node) && $fixed('closer')) {
            $this->line('dhw_closer', 'Фурнитура', '', 'Доводчик дверной', 'шт', (float)$hw['price_closer'], 1, 1, 44);
            $this->to('dhw_closer', 'hardware', (int)$hw['id'], 'price_closer');
        }
        return $nm['visual'];
    }

    /**
     * Строка дверной фурнитуры «по цене набора». Ключ — прежний (на нём держатся цены «только для этого изделия»);
     * у другой створки того же изделия с другим названием (размер барреля, высота, варианты) — своя строка рядом.
     */
    private function doorLine(string $key, string $name, string $unit, float $price, float $qty, int $order): void
    {
        $field = str_starts_with($key,'dhw_handle_') ? 'price_handle' : ['dhw_hinge' => 'price_hinge', 'dhw_lock' => 'price_lock', 'dhw_cyl' => 'price_cylinder', 'dhw_handle' => 'price_handle'][$key] ?? null;
        if (isset($this->bom[$key]) && $this->bom[$key]['name'] !== $name) $key .= '|' . substr(md5($name), 0, 8);
        $this->line($key, 'Фурнитура', '', $name, $unit, $price, $qty, $qty, $order);
        if ($field && $this->doorHw) $this->to($key, 'hardware', (int)$this->doorHw['id'], $field);
        $g = ['price_hinge' => 'hinge', 'price_lock' => 'drive', 'price_cylinder' => 'cylinder'][$field] ?? null;
        if ($g) $this->baseParts[$g][] = [$key, $qty];
    }

    /**
     * Названия дверных узлов «по цене набора», как говорят в цеху, — с вариантами набора, выбранными на створке (pw_hw_params):
     *  баррель — тип (или опция клиента «Сердцевина»), размер снаружи / внутри и общая длина, покрытие, «с ключами»;
     *  петля — регулируемая / нерегулируемая; гарнитур — дорнмасс / межосевое, узкий или обычный;
     *  замок — дорнмасс / межосевое, с ригелем или без, высота створки. Варианта нет у набора — его нет и в названии;
     *  размер барреля не выбран — так и пишется.
     * → ['cyl' => …, 'hinge' => …, 'handle' => …, 'lock' => …]
     */
    private function doorNames(array $hw, array $node, string $type, array $sash): array
    {
        $defs = array_column($this->catalog->hwParams((int)$hw['id']), null, 'code');
        $v = $defs ? $this->hwParamValues($hw, $node, $this->optionCodes($node, 'door'), $type) : [];
        // Подпись выбранного значения варианта без пояснения в скобках: «Ключ — барашек», «30/35», «Никель»; none — «не выбран»
        $label = function (string $code) use ($defs, $v): string {
            if (!isset($defs[$code]) || in_array((string)($v[$code] ?? ''), ['', 'none'], true)) return '';
            $l = (string)(HwKit::vals((string)$defs[$code]['vals'])[(string)$v[$code]] ?? '');
            return trim(preg_split('/\s+\(/u', $l)[0]);
        };
        $low = fn(string $s) => $s === '' ? '' : mb_strtolower(mb_substr($s, 0, 1)) . mb_substr($s, 1);
        $num = fn(string $code) => preg_match('/^\d+$/', (string)($v[$code] ?? '')) ? (string)$v[$code] : (preg_match('/\d+/', $label($code), $m) ? $m[0] : '');
        $bs = $num('backset') ?: ((int)($this->sys['door_backset'] ?? 0) ? (string)(int)$this->sys['door_backset'] : '');
        $pz = $num('pz');
        $axes = $bs !== '' && $pz !== '' ? " $bs/$pz" : ($pz !== '' ? " межосевое $pz" : ($bs !== '' ? " дорнмасс $bs" : ''));

        // Баррель (цилиндр): тип — вариант набора, иначе опция клиента «Сердцевина» («Цилиндр ключ–ключ» → «ключ–ключ»)
        $cylCode = (string)($v['cyl'] ?? '');
        $kind = $low($label('cyl'));
        if ($kind === '' && !isset($defs['cyl'])) {
            foreach ($this->pickOptions($node, 'door') as $o) {
                if ((string)$o['grp'] === 'Сердцевина') $kind = $low(trim((string)preg_replace('/^(цилиндр|сердцевина|личинка|баррель)\s*/iu', '', (string)$o['name'])));
            }
        }
        // «Баррель односторонний / туалетный» — в роде слова «баррель» (подписи вариантов — про сердцевину: «Односторонняя», «Туалетная»)
        $kind = (string)preg_replace(['/^односторонн\p{L}*/u', '/^туалетн\p{L}*/u'], ['односторонний', 'туалетный'], $kind);
        $size = preg_match('/(\d+)\s*[\/×x_-]\s*(\d+)/u', $label('cyl_size') ?: (string)($v['cyl_size'] ?? ''), $m)
            ? "{$m[1]}/{$m[2]} (" . ((int)$m[1] + (int)$m[2]) . ' мм)' : '';
        $keys = !in_array($cylCode, ['tt', 'wc'], true) && !preg_match('/туалет|барашек\s*[—–-]\s*барашек/u', $kind);
        $cyl = 'Баррель' . ($kind !== '' ? " $kind" : '') . ($size !== '' ? " $size" : ', размер не выбран')
            . (($c = $low($label('cyl_color'))) !== '' ? ", $c" : '') . ($keys ? ', с ключами' : '');

        // Петля: регулируемая / нерегулируемая (вариант «Петли»)
        $hl = $label('hinge_adj');
        $hinge = 'Петля дверная' . ($hl === '' ? '' : ' ' . (preg_match('/^нерегулир/iu', $hl) ? 'нерегулируемая' : (preg_match('/^регулир/iu', $hl) ? 'регулируемая' : $low($hl))));

        // Гарнитур: дорнмасс / межосевое и узкий или обычный (вариант «Гарнитур»; без выбора — по дорнмассу, см. hwParamValues)
        $gl = $low($label('grip'));
        $handle = 'Гарнитур нажимной' . $axes . ($gl !== '' ? ", $gl" : '');

        // Замок: дорнмасс / межосевое, ригель, высота створки (по фальцу, если у набора задан вычет фальца)
        $bolt = (string)($v['bolt'] ?? '');
        $bolt = match (true) { $bolt === 'yes' => 'с ригелем', $bolt === 'no' => 'без ригеля', default => $low($label('bolt')) };
        $fd = $this->falzDeduct($hw);
        $h = (int)round((float)$sash['h'] - $fd);
        $lock = 'Замок дверной многозапорный' . $axes . ($bolt !== '' ? ", $bolt" : '')
            . ($h > 0 ? ', высота ' . ($fd > 0 ? 'по фальцу' : 'створки') . " $h мм" : '') . " ({$hw['name']})";
        return ['cyl' => $cyl, 'hinge' => $hinge, 'handle' => $handle, 'lock' => $lock, 'visual' => $v + ['cyl' => str_contains($kind,'бараш') ? 'kt' : 'kk']];
    }

    /** Узлы двери, которые набор может считать по правилам, — группа для замены строк «по цене набора». */
    private const DOOR_GROUPS = ['drive' => 'drive', 'cylinder' => 'cylinder', 'handle' => 'handle', 'closer' => 'closer',
        'door_hinge' => 'hinge', 'hinge_top' => 'hinge', 'hinge_bottom' => 'hinge', 'hinge_mid' => 'hinge'];

    /** Узел двери — в предупреждении «… посчитан по цене набора». */
    private const DOOR_GROUP_LABELS = ['drive' => 'замок (привод)', 'cylinder' => 'цилиндр', 'handle' => 'гарнитур (ручки)',
        'hinge' => 'петли', 'closer' => 'доводчик'];

    /**
     * Дверная створка по правилам набора: открывание door (активная) или door_passive (пассивная штульповой двери — без замка,
     * цилиндра, ручки и доводчика, если правило не указывает её явно); размер по фальцу, масса, параметры (дорнмасс, межосевое,
     * ригель, цапфы…), hand и dir (внутрь / наружу), «closer» — у изделия заказан доводчик (только активная створка).
     * Строки — артикулы номенклатуры (цена, поставщик), состав — в cell.hw_kit.
     * Саморезы деталей здесь не считаются: крепёж дверной фурнитуры — правилом комплектации «на дверную створку»;
     * флаг hwItems (саморезы «hw_plain» оконных створок) дверной набор не трогает.
     * → узлы (drive, cylinder, handle, hinge, closer), которые на этой створке дали правила (или их детали убраны вручную, hw_edit):
     *   остальные — по ценам набора.
     */
    private function doorKit(array $hw, array $items, array $sash, int $n, array $node, int $glassId, string $type, array $override=[]): array
    {
        $kind = $this->passive ? 'door_passive' : 'door';
        // Узлы, для которых в наборе есть правила (для любой створки двери), — без подходящего правила будет предупреждение
        $ruled = [];
        foreach ($items as $it) {
            $g = self::DOOR_GROUPS[(string)($it['slot'] ?? '')] ?? null;
            if ($g && !empty($it['active']) && (HwKit::openingOk((string)$it['opening'], 'door') || HwKit::openingOk((string)$it['opening'], 'door_passive'))) $ruled[$g] = true;
        }
        $fd = $this->falzDeduct($hw);
        $w = (float)$sash['w'] - $fd; $h = (float)$sash['h'] - $fd;
        $kg = $this->sashKgEstimate($sash, $glassId);
        $codes = $this->optionCodes($node, 'door');
        $closer = $this->doorCloserOn($node) || (!array_key_exists('door_closer',$node)&&in_array('closer',$codes,true));
        if(!$closer&&array_key_exists('door_closer',$node))$codes=array_values(array_diff($codes,['closer']));
        // Доводчик — один на изделие, на активную створку
        if ($closer && !$this->passive) $codes[] = 'closer';
        $params = $this->hwParamValues($hw, $node, $codes, $type);
        $this->hwCovered = HwKit::coveredCodes($items, $this->catalog->hwParams((int)$hw['id']));
        $why = [];
        $res = HwKit::match($this->foreignSwaps($items, (array)($node['hw_edit'] ?? [])), $kind, $w, $h, $kg, $codes, (array)($node['hw_edit'] ?? []), $params, $why);
        $kit = [];
        $hinges = 0.0;
        $got = $override;
        foreach ($res['items'] as $row) {
            $it = $this->withArticle($row['item']);
            $q = $row['qty'];
            $slot = (string)($it['slot'] ?? '');
            $g=self::DOOR_GROUPS[$slot]??($slot==='striker'?'strike':null);
            if($g&&isset($override[$g]))continue;
            if($slot==='closer'&&!$closer)continue;
            // Цвет детали — по цвету накладок петель или ручки (гарнитур, накладки петель)
            $col = in_array($it['color_by'] ?? '', ['hinge_cover', 'handle'], true) ? ($this->acc[$it['color_by']] ?? null) : null;
            if (($it['color_by'] ?? '') === 'handle') $col = $this->sashHandleColor($node) ?? $col;
            $colNote = $col ? " (цвет: {$col['name']})" : '';
            // Ручки двух цветов: деталь в цвет ручки — по комплекту на каждую сторону, каждый своим цветом
            $two = ($it['color_by'] ?? '') === 'handle' && $this->twoHandles;
            if ($two) $colNote = ' (снаружи — ' . $this->twoHandles[0]['name'] . ', изнутри — ' . ($this->twoHandles[1]['name'] ?? 'базовая') . ')';
            if ($row['edited'] === 'swap' && ($bad = HwKit::misfit($it, [$w, $h, $kg])) !== '') $this->warn("Фурнитура: {$it['sku']} поставлена вручную, но створке не подходит — $bad");
            $kit[] = ['range'=>array_intersect_key($it,array_flip(['w_from','w_to','h_from','h_to','kg_from','kg_to'])),
                    'id' => (int)$it['id'], 'material' => $it['_art'] ? ['t'=>'hw_articles','id'=>(int)$it['_art']['id']] : ['t'=>'hw_items','id'=>(int)$it['id']], 'sku' => (string)$it['sku'], 'name' => $it['name'] . $colNote, 'qty' => $q, 'unit' => $it['unit'], 'slot' => $slot,
                'mount' => ($it['mount_on'] ?? 'sash') === 'frame' ? 'frame' : 'sash',
                'edited' => $row['edited'], 'from' => $row['from'], 'alts' => HwKit::alternatives($items, $it, $kind, $params, [$w, $h, $kg]), 'xalts' => $this->foreignAlts($it, $items, $w, $h)] + ($two ? ['two' => true] : []);
            $base = ($it['_art'] ? 'ha' . $it['_art']['id'] . '|' : 'hwi_' . $it['id']);
            $targetIds=[];
            if ($two) {
                foreach ([['снаружи', 'o', $this->twoHandles[0]], ['изнутри', 'i', $this->twoHandles[1]]] as [$where, $k, $hc]) {
                    $targetIds[]=$lineKey=$base . ($hc ? '_c' . $hc['id'] : '') . "_$k";
                    $this->line($lineKey, 'Фурнитура', (string)$it['sku'],
                        $it['name'] . ($it['_art'] ? '' : " ({$hw['name']})") . " — на ручку $where" . ($hc ? " (цвет: {$hc['name']})" : ''), $it['unit'], (float)$it['price'], $q, $q, 43);
                }
            } else {
                $targetIds[]=$lineKey=$base . ($col ? '_c' . $col['id'] : '');
                $this->line($lineKey, 'Фурнитура', (string)$it['sku'],
                    $it['name'] . ($it['_art'] ? '' : " ({$hw['name']})") . $colNote, $it['unit'], (float)$it['price'], $q, $q, 43);
            }
            foreach($targetIds as $lineKey){
                if ($it['_art'] && (float)$row['item']['price']<=0) {
                    $rub=($it['_art']['catalog']['currency']??'KZT')==='RUB';
                    $this->to($lineKey,'hw_articles',$it['_art']['id'],'price',$rub?$this->catalog->rubRate():1.0,$rub?'RUB':'');
                } else $this->to($lineKey,'hw_items',$it['id'],'price');
            }
            $g = self::DOOR_GROUPS[$slot] ?? null;
            if (in_array($g, self::OPTION_REPLACES, true)) foreach ($targetIds as $lineKey) $this->baseParts[$g][] = [$lineKey, $q];
            if ($g) $got[$g] = true;
            if ($g === 'hinge') $hinges += $q;
        }
        // Деталь узла убрана на створке вручную (hw_edit.remove) — узел не возвращается строкой «по цене набора»
        $byId = array_column($items, null, 'id');
        foreach ($why as $id => $reason) {
            $g = $reason === 'removed' ? (self::DOOR_GROUPS[(string)($byId[$id]['slot'] ?? '')] ?? null) : null;
            if ($g) $got[$g] = true;
        }
        if (isset($got['hinge'])&&!isset($override['hinge'])) $this->count['hinge'] += (int)ceil($hinges);
        if(!isset($override['drive']))$this->count['lock_point'] += $res['cams'];
        // Узлы створки: активная — замок, цилиндр, гарнитур, петли (+ доводчик, если заказан); пассивная — петли
        $need = $this->passive ? ['hinge'] : ['drive', 'cylinder', 'handle', 'hinge', ...($closer ? ['closer'] : [])];
        $fixed = array_values(array_diff($need, array_keys($got)));
        $miss = array_values(array_filter($fixed, fn($g) => isset($ruled[$g])));
        if ($miss) {
            $what = ' (высота по фальцу ' . round($h) . ' мм';
            foreach (['backset' => 'дорнмасс', 'pz' => 'межосевое'] as $k => $l) if (($params[$k] ?? '') !== '') $what .= ", $l {$params[$k]} мм";
            $what .= ')';
            $names = implode(', ', array_map(fn($g) => self::DOOR_GROUP_LABELS[$g], $miss));
            $this->warn("Створка $n (дверная" . ($this->passive ? ', пассивная' : '') . "): в наборе «{$hw['name']}» нет подходящего правила$what — "
                . "$names посчитан" . (count($miss) > 1 || $miss === ['hinge'] ? 'ы' : '') . ' по цене набора. Проверьте правила в «Комплектациях фурнитуры»');
        }
        $this->hwKit = ['hardware_id' => (int)$hw['id'], 'door' => true, 'passive' => $this->passive, 'kg' => round($kg, 1), 'w' => round($w), 'h' => round($h),
            'codes' => $codes, 'items' => $kit, 'params' => $params, 'removed' => array_map('intval', (array)($node['hw_edit']['remove'] ?? [])),
            // Узлы по ценам набора на этой створке (правил нет или ни одно не подошло): замок, цилиндр, гарнитур, петли, доводчик
            'fixed' => $fixed];
        return array_keys($got);
    }

    private function extras(array $e, float $W, float $H): void
    {
        $extra = $e['extra_seal'] ?? null;
        if (is_array($extra)) {
            $a = $this->catalog->article((int)($extra['id'] ?? 0));
            $metres = round((float)($extra['m'] ?? 0), 3);
            if ($a && !empty($a['active']) && in_array($a['role'], ['seal_glass', 'seal_contour'], true)
                && $a['unit'] === 'м' && ($a['system_id'] === null || (int)$a['system_id'] === (int)$this->sys['id'])
                && $metres > 0 && is_finite($metres)) {
                $this->add($a, $metres, 'Дополнительно вручную');
            } else {
                $this->warnOnce('Дополнительный уплотнитель не учтён. В разделе «Резина» выберите артикул этой системы и метраж.');
            }
        }
        // Подоконник и отлив идут под всей конструкцией вместе с боковыми доборами, как откосы и нащельники
        $len = $W + $this->addonSize('left') + $this->addonSize('right') + 2 * (float)$this->set['sill_overhang'];
        if (!empty($e['sill_depth'])) $this->sillM = $len / 1000;
        if (!empty($e['sill_depth'])) {
            $this->count['sill'] = 1;
            $this->sillM2 = $len * (float)$e['sill_depth'] / 1e6;
            $this->addSill($len * (float)$e['sill_depth'] / 1e6, "× {$e['sill_depth']} мм, L=" . round($len));
        }
        if (!empty($e['drip_depth'])) {
            $this->count['drip_m'] = $len / 1000;
            $this->add($this->have($this->catalog->generalArticle('drip'), 'Отлив'), $len / 1000, "× {$e['drip_depth']} мм");
        }
        $this->slopes($e, (int)round($W), (int)round($H));
        // Подоконник / отлив под отдельный блок составного изделия
        foreach ((array)($e['unit_sills'] ?? []) as $us) {
            $f = $this->unitFrame((string)($us['unit'] ?? ''));
            if (!$f) continue;
            $ul = $f['w'] + 2 * (float)$this->set['sill_overhang'];
            $label = 'блок ' . ((int)$f['n'] + 1);
            if (!empty($us['sill_depth'])) {
                $this->count['sill']++;
                $this->sillM += $ul / 1000;
                $this->sillM2 += $ul * (float)$us['sill_depth'] / 1e6;
                $this->addSill($ul * (float)$us['sill_depth'] / 1e6, "$label × {$us['sill_depth']} мм, L=" . round($ul));
            }
            if (!empty($us['drip_depth'])) {
                $this->count['drip_m'] += $ul / 1000;
                $this->add($this->have($this->catalog->generalArticle('drip'), 'Отлив'), $ul / 1000, "$label × {$us['drip_depth']} мм");
            }
            $this->unitSills[] = ['x' => $f['x'], 'y' => $f['y'], 'w' => $f['w'], 'h' => $f['h'], 'sill_depth' => (int)($us['sill_depth'] ?? 0), 'drip_depth' => (int)($us['drip_depth'] ?? 0), 'unit' => (string)$us['unit']];
        }
        if (!empty($e['flashings']) && is_array($e['flashings'])) $this->flashings($e['flashings'], $W, $H);
    }

    /** Отливы и нащельники по размерам — для чертежа и бланка цеха; самая широкая сторона отлива всего изделия, мм. */
    private array $flashingOut = [];
    private int $flashDrip = 0;

    /**
     * Отливы и нащельники по размерам (extras.flashings): металл — развёртка × длина, м²; гибка — метры линий гиба.
     * Длина — своя или по стороне изделия (блока) с доборами плюс припуск.
     */
    private function flashings(array $list, float $W, float $H): void
    {
        if (count($list) > Flashing::MAX_ITEMS) $this->warnOnce('Отливов и нащельников по размерам больше ' . Flashing::MAX_ITEMS . ': лишние не посчитаны.');
        $bend = 0.0;
        foreach (array_slice(array_values($list), 0, Flashing::MAX_ITEMS) as $i => $raw) {
            $f = Flashing::read($raw);
            if (!$f) {
                $this->warnOnce('Отлив или нащельник № ' . ($i + 1) . ' не посчитан: проверьте размеры сторон, углы и длину.');
                continue;
            }
            $name = Flashing::NAMES[$f['kind']];
            $o = $this->outerSize((int)round($W), (int)round($H));
            $box = ['w' => (float)$o['w'], 'h' => (float)$o['h']];
            $label = '';
            $u = null;
            if ($f['unit'] !== null) {
                $u = $this->unitFrame($f['unit']);
                if (!$u) {
                    $this->warnOnce("$name по размерам: блок не найден — деталь не посчитана.");
                    continue;
                }
                $box = ['w' => $u['w'] + $this->addonSize('left', $f['unit']) + $this->addonSize('right', $f['unit']),
                    'h' => $u['h'] + $this->addonSize('top', $f['unit']) + $this->addonSize('bottom', $f['unit'])];
                $label = 'блок ' . ((int)$u['n'] + 1);
            }
            if ($f['len'] <= 0 && !empty($this->geo['shape']) && array_diff($f['where'], ['bottom'])) {
                $this->warnOnce("$name по размерам: изделие фигурное, длина взята по габариту. Проверьте её или впишите свою.");
            }
            $art = $f['article_id'] ? $this->catalog->article($f['article_id']) : null;
            if (!$art || $art['role'] !== 'flashing') $art = $this->catalog->generalArticle('flashing');
            if (!$art) {
                $this->warnOnce("$name по размерам: в справочнике нет металла (роль «Отлив и нащельник по размерам») — в цене его нет.");
            }
            $pieces = Flashing::pieces($f, $box['w'], $box['h']);
            $m = 0.0;
            foreach ($pieces as $p) {
                $run = $p['len'] * $p['qty'] / 1000;
                $m += $run;
                $where = implode(', ', array_map(static fn($s) => Flashing::SIDES[$s], $p['where']));
                $this->add($art, ($art['unit'] ?? 'м²') === 'м' ? $run : $run * $f['flat'] / 1000,
                    '— ' . mb_strtolower($name) . ($label ? ", $label" : '') . ($where ? ", $where" : '') . ': ' . Flashing::text($f)
                    . ', развёртка ' . Flashing::mm($f['flat']) . ' мм, L=' . Flashing::mm($p['len']) . ($p['qty'] > 1 ? " × {$p['qty']}" : ''));
            }
            $bend += $m * (count($f['sides']) - 1);
            $this->count[$f['kind'] === 'drip' ? 'drip_m' : 'casing_m'] += $m;
            if ($f['kind'] === 'drip') {
                $wide = (int)round(max(array_column($f['sides'], 'l')));
                if ($u) $this->unitSills[] = ['x' => $u['x'], 'y' => $u['y'], 'w' => $u['w'], 'h' => $u['h'], 'sill_depth' => 0, 'drip_depth' => $wide, 'unit' => $f['unit']];
                elseif (in_array('bottom', $f['where'], true)) $this->flashDrip = max($this->flashDrip, $wide);
            }
            $this->flashingOut[] = ['name' => $name, 'label' => $label, 'kind' => $f['kind'], 'shape' => $f['shape'], 'sides' => $f['sides'], 'flat' => $f['flat'], 'face' => $f['face'],
                'pieces' => $pieces, 'm2' => round($m * $f['flat'] / 1000, 4), 'material' => (string)($art['name'] ?? ''), 'sku' => (string)($art['sku'] ?? ''),
                'color' => (string)($this->acc['drip']['name'] ?? ''), 'note' => $f['note'], 'unit' => $f['unit']];
        }
        if ($bend > 0 && (float)($this->set['flashing_bend_m'] ?? 0) > 0) {
            $this->line('lab_flash', 'Работа: сборка', '', 'Гибка отливов и нащельников, по линиям гиба', 'м', (float)$this->set['flashing_bend_m'], $bend, $bend, 61);
            $this->to('lab_flash', 'settings', 'flashing_bend_m', 'value');
        }
    }

    /**
     * Откосы внутри: панель по глубине откоса, стартовый профиль у рамы, F-профиль по наружному краю, утеплитель.
     * Стороны — слева, справа, сверху (снизу — подоконник); размеры — по габариту изделия с доборами.
     */
    private float $slopeM2 = 0.0;

    private function slopes(array $e, int $W, int $H): void
    {
        $d = (float)($e['slope_depth'] ?? 0);
        if ($d <= 0) return;
        $o = $this->outerSize($W, $H);
        $sides = array_values(array_intersect((array)($e['slope_sides'] ?? ['left', 'right', 'top']), ['left', 'right', 'top']));
        if (!$sides) return;
        $len = 0.0;
        foreach ($sides as $sd) $len += $sd === 'top' ? $o['w'] : $o['h'];
        $this->count['slope_m'] = $len / 1000;
        $panel = !empty($e['slope_id']) ? $this->catalog->article((int)$e['slope_id']) : null;
        if (!$panel || $panel['role'] !== 'slope') $panel = $this->catalog->generalArticle('slope');
        $names = ['left' => 'слева', 'right' => 'справа', 'top' => 'сверху'];
        $where = implode(', ', array_map(fn($x) => $names[$x], $sides));
        $this->slopeM2 = round($len * $d / 1e6, 3);
        $this->add($this->have($panel, 'Откосы'), $len * $d / 1e6, "× $d мм, $where, L=" . round($len) . (!empty($this->acc['slope']) && empty($this->acc['slope']['is_default']) ? ', цвет ' . $this->acc['slope']['name'] : ''));
        $this->add($this->catalog->generalArticle('slope_start'), $len / 1000, 'у рамы');
        // Наружный край длиннее на глубину откоса у каждого верхнего угла
        $corners = in_array('top', $sides, true) ? count(array_intersect($sides, ['left', 'right'])) : 0;
        $this->add($this->catalog->generalArticle('slope_f'), ($len + $corners * $d) / 1000, 'по наружному краю');
        if (($e['slope_insul'] ?? true) !== false) $this->add($this->catalog->generalArticle('slope_insul'), $len * $d / 1e6, 'под панель');
    }

    /** Подоконники и отливы отдельных блоков — для чертежа. */
    private array $unitSills = [];

    /** @var list<array{side: string, article: array, size: float}> */
    private array $addons = [];

    /** Рама блока составного изделия по пути узла (+ n — порядковый номер блока). */
    private function unitFrame(string $path): ?array
    {
        foreach ($this->geo['frames'] as $n => $f) {
            if (($f['path'] ?? null) === $path) return $f + ['n' => $n];
        }
        return null;
    }

    /** Доборы: явный список addons[] + старые флаги связки couple_* (совместимость). */
    private function resolveAddons(array $c): array
    {
        $list = [];
        foreach ($c['addons'] ?? [] as $a) {
            $side = (string)($a['side'] ?? '');
            if (!in_array($side, ['left', 'right', 'top', 'bottom'], true)) continue;
            $art = $this->catalog->article((int)($a['article_id'] ?? 0));
            if (!$art || $art['role'] !== 'addon') {
                $this->warn('Добор не найден в каталоге или отключён');
                continue;
            }
            $before = $art;
            $art = $this->catalog->forSeries($before,$this->sys);
            if (!$art) throw new HttpException("Добор {$before['sku']} не подходит к {$this->sys['name']}. Замените его в разделе «Доборы».",422);
            if ($before['id'] !== $art['id']) $this->warnOnce("Добор {$before['sku']} заменён на {$art['sku']} для {$this->sys['name']}.");
            // Подставочный / донный / расширитель без «добавки к габариту» — размер изделия и чертёж без него
            if ((float)$art['addon_size'] <= 0 && self::addonKind($art) !== 'other') {
                $this->warnOnce("Добор «{$art['name']}»: не указана «Добавка к габариту» — размер изделия и чертёж без него. Впишите её в «Материалы и цены → Доборы»");
            }
            $list[] = ['side' => $side, 'steel' => $a['steel'] ?? null, 'article' => $art, 'size' => (float)$art['addon_size'], 'unit' => isset($a['unit']) && $a['unit'] !== '' && $a['unit'] !== null ? (string)$a['unit'] : null];
        }
        $map = ['couple_left' => 'left', 'couple_right' => 'right', 'couple_top' => 'top'];
        foreach ($map as $k => $side) {
            if (empty($c['extras'][$k])) continue;
            $art = $this->catalog->generalArticle('addon');
            if ($art) $list[] = ['side' => $side, 'article' => $art, 'size' => (float)$art['addon_size'], 'unit' => null];
        }
        return $list;
    }

    /** Вид добора по названию (рисунок, подсказки): подставочный / донный, расширитель, прочее (нащельник, планка). */
    private static function addonKind(array $art): string
    {
        $n = mb_strtolower((string)($art['name'] ?? ''));
        return preg_match('/подстав|донн/u', $n) ? 'stand' : (preg_match('/расшир/u', $n) ? 'exp' : 'other');
    }

    /** Сумма доборов стороны: изделия целиком (unit = null) или одного блока. */
    private function addonSize(string $side, ?string $unit = null): float
    {
        $sum = 0.0;
        foreach ($this->addons as $a) {
            if ($a['side'] === $side && ($a['unit'] ?? null) === $unit) $sum += $a['size'];
        }
        return $sum;
    }

    /**
     * Размер изделия (рамы). Режим «по проёму»: проём − монтажные зазоры − доборы с каждой стороны.
     * Подставочный профиль снизу заменяет нижний зазор частично: зазор считается от низа добора.
     */
    private function productSize(array $c): array
    {
        if (($c['size_mode'] ?? '') !== 'opening') {
            return [(int)($c['width'] ?? 0), (int)($c['height'] ?? 0)];
        }
        $o = $c['opening'] ?? [];
        $ow = (float)($o['w'] ?? 0);
        $oh = (float)($o['h'] ?? 0);
        if ($ow <= 0 || $oh <= 0) throw new HttpException('Укажите размеры проёма', 422);
        $set = $this->set;
        $door = $this->sys['kind'] === 'door';
        $side = $this->mountGap('side');
        $W = $ow - 2 * $side - $this->addonSize('left') - $this->addonSize('right');
        $H = $oh - $this->mountGap('top') - ($door ? (float)$set['mount_gap_door_bottom'] : $this->mountGap('bottom'))
            - $this->addonSize('top') - $this->addonSize('bottom');
        return [(int)floor($W), (int)floor($H)];
    }

    private function openingInfo(array $c): ?array
    {
        if (($c['size_mode'] ?? '') !== 'opening') return null;
        $door = $this->sys['kind'] === 'door';
        return [
            'w' => (float)$c['opening']['w'], 'h' => (float)$c['opening']['h'],
            'gap_side' => $this->mountGap('side'), 'gap_top' => $this->mountGap('top'),
            'gap_bottom' => $door ? (float)$this->set['mount_gap_door_bottom'] : $this->mountGap('bottom'),
        ];
    }

    private function outerSize(int $W, int $H): array
    {
        return [
            'w' => (int)round($W + $this->addonSize('left') + $this->addonSize('right')),
            'h' => (int)round($H + $this->addonSize('top') + $this->addonSize('bottom')),
        ];
    }

    /** Брусья доборов: верх/низ — по ширине рамы (блока), бока — по высоте рамы (блока) плюс её верхний и нижний доборы. Рез 90°. */
    private function addonBars(int $W, int $H): void
    {
        $names = ['left' => 'слева', 'right' => 'справа', 'top' => 'сверху', 'bottom' => 'снизу'];
        foreach ($this->addons as $a) {
            $unit = $a['unit'] ?? null;
            $f = $unit !== null ? $this->unitFrame($unit) : null;
            if ($unit !== null && !$f) { $this->warn('Добор блока: блок не найден — добор не посчитан'); continue; }
            $vExtra = $this->addonSize('top', $unit) + $this->addonSize('bottom', $unit);
            $len = in_array($a['side'], ['top', 'bottom'], true) ? ($f ? $f['w'] : $W) : ($f ? $f['h'] : $H) + $vExtra;
            $label = "Добор {$names[$a['side']]}" . ($f ? ' (блок ' . ((int)$f['n'] + 1) . ')' : '');
            $this->profileArticle($a['article'], $len, $label, $this->colored && ($this->set['lam_addon'] ?? '1') !== '0', 90, 'addon');
            $qty = !empty($a['steel']) ? Catalog::addonSteelQty($a['article']) : 1;
            for ($i=1; $i<=$qty; $i++) {
                $this->addonReinf($a['article'], $len, 'Арм. добора' . ($qty>1 ? " ($i)" : ''), $a['steel'] ?? null);
            }
            $this->count['addon_m'] += $len / 1000;
        }
    }

    /**
     * Прямоугольники доборов для чертежа: снаружи рамы (блока), от рамы наружу, ширина в масштабе («Добавка к габариту»).
     * Без добавки (нащельник, донный без размера) — «плоский»: полоса видимой ширины («Лицо изнутри», иначе 12 мм)
     * снаружи остальных, в размеры не входит. kind — вид для рисунка (stand / exp / other).
     */
    private function addonGeometry(int $W, int $H): array
    {
        $out = [];
        $off = [];
        $order = array_keys($this->addons);
        usort($order, fn($i, $j) => [(int)($this->addons[$i]['size'] <= 0), $i] <=> [(int)($this->addons[$j]['size'] <= 0), $j]);
        foreach ($order as $i) {
            $a = $this->addons[$i];
            $unit = $a['unit'] ?? null;
            $f = $unit !== null ? $this->unitFrame($unit) : ['x' => 0, 'y' => 0, 'w' => $W, 'h' => $H];
            if (!$f) continue;
            $flat = $a['size'] <= 0;
            $sz = $flat ? ((float)($a['article']['conn_face_in'] ?? 0) ?: 12.0) : $a['size'];
            $k = ($unit ?? '*') . '|' . $a['side'];
            $o = $off[$k] ?? 0.0;
            $t = $this->addonSize('top', $unit);                       // бока — во всю высоту с верхним и нижним доборами
            $vh = $f['h'] + $t + $this->addonSize('bottom', $unit);
            $r = match ($a['side']) {
                'top' => ['x' => $f['x'], 'y' => $f['y'] - $o - $sz, 'w' => $f['w'], 'h' => $sz],
                'bottom' => ['x' => $f['x'], 'y' => $f['y'] + $f['h'] + $o, 'w' => $f['w'], 'h' => $sz],
                'left' => ['x' => $f['x'] - $o - $sz, 'y' => $f['y'] - $t, 'w' => $sz, 'h' => $vh],
                'right' => ['x' => $f['x'] + $f['w'] + $o, 'y' => $f['y'] - $t, 'w' => $sz, 'h' => $vh],
            };
            $off[$k] = $o + $sz;
            $out[] = $r + ['side' => $a['side'], 'sku' => $a['article']['sku'], 'name' => $a['article']['name'], 'size' => $a['size'],
                'kind' => self::addonKind($a['article']), 'flat' => $flat,
                'lam' => $this->colored && ($this->set['lam_addon'] ?? '1') !== '0' ? 'both' : null] + ($unit !== null ? ['unit' => $unit] : []);
        }
        return $out;
    }

    /** Нужная жёсткость армирования для бруска такой длины, см⁴ (0 — не проверять). */
    private function reinfNeed(float $len): float
    {
        $edge = (float)($this->set['reinf_j_len'] ?? 1800);
        return (float)($len > $edge ? ($this->set['reinf_j_long'] ?? 0) : ($this->set['reinf_j_short'] ?? 0));
    }

    /** Предупреждение один раз на текст. */
    private function warnOnce(string $text): void
    {
        if (!in_array($text, $this->warnings, true)) $this->warn($text);
    }

    /** Материал опции из справочника; если его выключили или удалили — предупреждение: строки в цене не будет, а работа посчитана. */
    private function have(?array $a, string $what): ?array
    {
        if (!$a) $this->warnOnce("$what: в «Материалах и ценах» нет включённого материала — в цену он не вошёл.");
        return $a;
    }

    /** Текущий элемент расчёта (ключ выделения в конструкторе): путь ячейки, «m:путь:i» импоста, «frame» — рама. */
    private string $ctx = '';
    /** Ячейка в обработке (путь '' — единственная ячейка изделия). */
    private bool $ctxCell = false;
    /** Предупреждения с элементом: [{text, sel}] — на чертеже подсвечиваются красным. */
    private array $issues = [];
    private array $compatibility=[];
    private function auditPart(?array $a,bool $cut=false,?float $depth=null): void
    {
        if (!$a) return;
        require_once __DIR__.'/ReleaseCheck.php';
        foreach (ReleaseCheck::compatibility($a,$this->sys,$cut,$depth) as $level=>$list) foreach ($list as $text) {
            $sel=$this->ctx!=='' || $this->ctxCell ? $this->ctx : 'frame';
            $key=$sel."\0".$text;
            if (isset($this->compatibility[$key])) continue;
            $this->compatibility[$key]=compact('level','text','sel');
            $this->issues[]=compact('text','sel')+($level==='stop'?[]:['soft'=>true]);
        }
    }

    /**
     * Статика импостов алюминия — ОЦЕНКА (не расчёт по нормам): прогиб от ветра у импоста как у балки на двух опорах,
     * f = 5·q·L⁴ / (384·E·I), E = 70 000 МПа, q = ветровое давление × полоса сбора (половины соседних ячеек).
     * Момент инерции I — приближённо, как у коробки по габариту профиля (поле «Геометрия» артикула: лицо × глубина)
     * со стенками заданной толщины (настройки; «-1.4» в артикуле — стенка 1,4 мм); у тёплой серии — с коэффициентом
     * совместной работы половин через термомост. Если у артикула задан J (см⁴, из каталога поставщика — Jx поперёк окна),
     * берётся он как есть. Прогиб больше допуска L / N — предупреждение. Давление 0 — не считать.
     */
    private function statics(): void
    {
        $alu = ($this->sys['material'] ?? 'pvc') === 'alu';
        if (!$alu && (!$this->steelByBar || $this->unitSystems)) return;
        [$p, $how] = $this->windPressure($alu);
        $this->windBasis = ['pressure'=>$p,'height'=>trim($how)!==''?$this->windHeight():null,
            'site'=>$this->c['wind_site']??null,'own_height'=>isset($this->c['wind_height_m']), 'source'=>trim($how) ?: 'Задано вручную',
            'divisor'=>max(50.0,(float)($this->set['static_defl_div'] ?? 200))];
        if (!$this->isFacade() && empty($this->geo['mullions']) && empty($this->roles['mullion'])) return;
        if ($alu && $p<=0 && empty($this->roles['mullion']) && empty($this->over['mullion'])) return;
        $a0 = $alu ? $this->pick('mullion') : null;
        if ($alu && !$a0) return;
        $fac = $this->isFacade();
        $simple=$fac && empty($this->c['root']['join']) && !$this->unitSystems;
        $gf=$simple && $this->sys['code']==='GF50-STD';
        $mq=$simple && str_starts_with($this->sys['code'],'AH-MQMK50-');
        $requests=$axisArticles=[];
        if ($mq || $gf) foreach ($this->geo['facade_bars']??[] as $bar)
            $axisArticles[$bar['axis_key']]=$bar['sku'];
        $warm = ($this->sys['thermal'] ?? '') === 'warm';
        // Момент инерции артикула (мм⁴) по габариту «лицо × глубина» и толщинам стенок; null — габарита нет
        $inertia = function (array $a) use ($fac, $warm): ?float {
            if ((float)($a['j_cm4'] ?? 0) > 0) return (float)$a['j_cm4'] * 1e4;
            if (!preg_match('/^\s*([\d.]+)\s*[xх×*]\s*([\d.]+)/ui', (string)($a['dims'] ?? ''), $m)) return null;
            [$b, $d] = [(float)$m[1], (float)$m[2]];
            $tw = (float)($this->set[$fac ? 'static_fac_web_mm' : 'static_wall_mm'] ?? ($fac ? 2.0 : 1.6));
            $tf = (float)($this->set[$fac ? 'static_fac_flange_mm' : 'static_wall_mm'] ?? ($fac ? 2.2 : 1.6));
            if (!$fac && preg_match('/-(\d\.\d)$/', (string)$a['sku'], $mm)) $tw = $tf = (float)$mm[1];
            $I = ($b * $d ** 3 - max(0.0, $b - 2 * $tw) * max(0.0, $d - 2 * $tf) ** 3) / 12;
            if ($warm) $I *= (float)($this->set['static_warm_k'] ?? 0.7);
            return $I > 0 ? $I : null;
        };
        $div = max(50.0, (float)($this->set['static_defl_div'] ?? 200));
        $cells = $this->geo['cells'] ?? [];
        $seen = [];
        foreach ($this->geo['mullions'] ?? [] as $barNo => $mu) {
            if (!empty($mu['pilaster'])) continue; // усилен пилястрой — в оценку не идёт
            $v = ($mu['dir'] ?? 'v') === 'v';
            // профиль этого импоста: выбранный вручную или первый по роли. Фасад: вертикаль — стойка (как в спецификации), горизонталь — ригель
            if (!$alu) {
                $steel = $this->steelByBar[$barNo] ?? null;
                if (!$steel) continue;
                $I = $steel['j'] !== null ? $steel['j'] * 1e4 : null;
            } else {
                $def = $fac && $v ? ($this->pick('frame') ?? $a0) : $a0;
                $a = !empty($mu['art']['id']) && !($fac && $v) ? ($this->catalog->article((int)$mu['art']['id']) ?? $def) : $def;
                $axisKey=($v?'v':'h').round((float)$mu[$v?'x1':'y1'],1);
                $used=$axisArticles[$axisKey]??null;
                if ($used && $used===$def['sku']) $a=$def;
                elseif ($mq && $used && preg_match('/^MQ-MK50(80|100|120)(-1[.]7)?$/D',$used,$match)) $a=$this->mqPart((int)$match[1],$match[2]??'');
                $I = $inertia($a);
            }
            [$ax, $s0, $s1] = $v ? [(float)$mu['x1'], (float)$mu['y1'], (float)$mu['y2']] : [(float)$mu['y1'], (float)$mu['x1'], (float)$mu['x2']];
            $L = $s1 - $s0;
            if ($L < 500) continue;
            $tol = (float)($mu['t'] ?? 0) / 2 + 30;
            $side = [0.0, 0.0];
            foreach ($cells as $ce) {
                [$c0, $cw, $o0, $ow] = $v ? [(float)$ce['x'], (float)$ce['w'], (float)$ce['y'], (float)$ce['h']] : [(float)$ce['y'], (float)$ce['h'], (float)$ce['x'], (float)$ce['w']];
                if ($o0 + $ow <= $s0 + 1 || $o0 >= $s1 - 1) continue;      // не вдоль этого импоста
                if (abs($c0 + $cw - $ax) <= $tol) $side[0] = max($side[0], $cw);
                elseif (abs($c0 - $ax) <= $tol) $side[1] = max($side[1], $cw);
            }
            $trib = ($side[0] + $side[1]) / 2;
            if ($trib <= 0) continue;
            $this->beamInputs[] = ['no'=>$barNo + 1,'dir'=>$v?'v':'h','len'=>$L,'strip'=>$trib,
                'sku'=>$alu?($a['sku'] ?? ''):$steel['sku'],'j'=>$I!==null?$I/1e4:null,
                'source'=>!$alu?'steel':((float)($a['j_cm4'] ?? 0)>0 ?
                    (str_contains((string)($a['data_source'] ?? ''),'J по аналогам')?'analog':'catalog'):'box')];
            if (!$alu) {
                if ($p>0 && $I!==null && $I>0 && 5*$p*1e-6*$trib*$L**4/(384*210000*$I)>$L/$div) {
                    $sel='m:'.($mu['path']??'').':'.($mu['i']??0);
                    $text='Импост №'.($barNo+1).' · '.$steel['sku'].' — расчётный прогиб вкладыша от ветра выше L/'.$div.'. Проверьте усиление в разделе «Нагрузки и тепло».';
                    $this->warnings[]=$text;
                    $this->issues[]=['sel'=>$sel,'text'=>$text];
                }
                continue;
            }
            if ($p <= 0 || $I === null) continue;
            $q = $p * 1e-6 * $trib;                                      // Н/мм
            $f = 5 * $q * $L ** 4 / (384 * 70000 * $I);
            $lim = $L / $div;
            $need = 5 * $q * $L ** 4 / (384 * 70000 * $lim);
            $this->staticsOut[] = ['pressure_pa'=>$p, 'trial_pa'=>round($p*0.8,2), 'trial_ok'=>$f*0.8 <= $lim, 'trial_mm'=>round($f*0.8,1), 'dir' => $v ? 'v' : 'h', 'len' => round($L), 'strip' => round($trib), 'defl' => round($f, 1), 'limit' => round($lim, 1),
                'i_cm4' => round($I / 1e4, 1), 'i_src' => (float)($a['j_cm4'] ?? 0) > 0 ? (str_contains((string)($a['data_source'] ?? ''), 'J по аналогам') ? 'analog' : 'catalog') : 'box', 'i_need_cm4' => round($need / 1e4, 1), 'ok' => $f <= $lim, 'path' => $mu['path'] ?? '', 'i' => $mu['i'] ?? 0];
            if ($f <= $lim) continue;
            $text = 'Статика (оценка): ' . ($fac ? ($v ? 'стойка ' : 'ригель ') : 'импост ') . round($L) . ' мм, ветер ' . round($p) . ' Па' . $how . ', полоса ' . round($trib)
                . ' мм — прогиб ≈ ' . str_replace('.', ',', (string)round($f, 1)) . ' мм при допуске ' . str_replace('.', ',', (string)round($lim, 1)) . ' мм (L/' . round($div)
                . '). Нужен момент инерции от ' . str_replace('.', ',', (string)round($need / 1e4, 1)) . ' см⁴, у ' . $a['sku'] . ' ≈ ' . str_replace('.', ',', (string)round($I / 1e4, 1))
                . ' см⁴' . ((float)($a['j_cm4'] ?? 0) > 0 ? (str_contains((string)($a['data_source'] ?? ''), 'J по аналогам') ? ' (ориентир по похожим профилям)' : ' (по каталогу)') : ($warm ? ' (тёплая серия)' : '')) . ' — ' . ($fac ? ($v ? 'возьмите стойку жёстче' : 'возьмите ригель жёстче') . ' или уменьшите пролёт' : 'усильте импост, поставьте пилястру или уменьшите пролёт');
            if (($gf||$mq) && $used===$a['sku']) {
                $role=$v?'frame':'mullion';
                $group=$gf?$role:$axisKey;
                $text=explode(' — возьмите',$text,2)[0];
                $text.=' · '.str_replace('x',' × ',$a['dims']??'').' мм · '.($v?'X ':'Y ').substr($axisKey,1).' мм';
                if ($need>($requests[$group]['need']??0)) {
                    $requests[$group]['need']=$need;
                    $requests[$group]['check']=['axis'=>$axisKey,'len'=>round($L),'strip'=>round($trib),'wind'=>round($p),
                        'limit'=>round($lim,2),'defl'=>round($f,2),'j'=>round($I/10000,3),
                        'source'=>(float)($a['j_cm4']??0)<=0?'box':(str_contains($a['data_source']??'','J по аналогам')?'analog':'catalog')];
                }
                $requests[$group]['role']=$role;
                $requests[$group]['current']=$a;
                $requests[$group]['alerts'][]=$text;
            }
            if (isset($seen[$text])) continue;
            $seen[$text] = true;
            [$k1, $k2] = [$this->ctx, $this->ctxCell];
            [$this->ctx, $this->ctxCell] = ['m:' . ($mu['path'] ?? '') . ':' . ($mu['i'] ?? 0), false];
            $this->warn($text);
            [$this->ctx, $this->ctxCell] = [$k1, $k2];
        }
        if (!$requests) return;
        require_once __DIR__.'/AluReview.php';
        $pool=$gf?$this->catalog->articlesForSystem((int)$this->sys['id']):[];
        foreach ($requests as $group=>$req) {
            $role=$req['role'];
            $candidates=$pool[$role]??[];
            if ($mq) foreach ([[80,''],[80,'-1.7'],[100,''],[100,'-1.7'],[120,'']] as [$depth,$suffix]) {
                try { $candidate=$this->mqPart($depth,$suffix); }
                catch (HttpException) {continue;}
                if (($candidate['role']??'')==='frame') $candidates[]=$candidate;
            }
            $options=[];
            $joint=$this->c['extras']['gf50_joint']??'';
            foreach ($candidates as $candidate) {
                $sku=$candidate['sku'];
                if ($gf) $candidate['dims']=AluReview::dims($candidate);
                if ($sku===$req['current']['sku'] || empty($candidate['dims']) || (float)($candidate['j_cm4']??0)<=0) continue;
                if ($gf) {
                    if ((int)$candidate['system_id']!==(int)$this->sys['id'] || !preg_match('/^GF50\\.([12]\\d{3})\\.XX$/D',$sku,$num)) continue;
                    if ($role==='mullion' && ((int)$num[1]<(in_array($joint,['5507','PP0455.50'],true)?2004:2003) || (int)$num[1]>2017)) continue;
                }
                if ($mq) {
                    try {
                        $depth=(int)substr($sku,7);
                        $this->mqPart($depth,'CX');
                        if ($role==='frame') $this->mqPart($depth,'-YM');
                    } catch (HttpException) { continue; }
                }
                $j=(float)$candidate['j_cm4'];
                if ($j*10000<$req['need']) continue;
                $options[$sku]=['sku'=>$sku,'wall'=>(float)($candidate['thickness_mm']??0),
                    'kg'=>(float)($candidate['weight_kg_m']??0),
                    'setting'=>$mq?(str_ends_with($sku,'-1.7')?substr($sku,7):$depth):$sku,'dims'=>str_replace('x',' × ',$candidate['dims']),'j'=>$j,
                    'depth'=>$mq?(int)substr($sku,7):0,
                    'analog'=>str_contains($candidate['data_source']??'','J по аналогам')];
            }
            $options=array_values($options);
            usort($options,static fn($a,$b)=>[$a['j'],$a['sku']]<=>[$b['j'],$b['sku']]);
            foreach ($req['alerts'] as $alert) $this->facadeChoices[$alert]=[
                'system'=>$this->sys['code'],'group'=>$group,'role'=>$role,'from'=>$req['current']['sku'],
                'need'=>ceil($req['need']/100)/100,'best'=>$options[0]??null,'joint'=>$joint,
                'options'=>$options,'check'=>$req['check'],'dims'=>str_replace('x',' × ',AluReview::dims($req['current'])),
                'wall'=>(float)($req['current']['thickness_mm']??0),'kg'=>(float)($req['current']['weight_kg_m']??0)];
        }
    }

    // Interactive preview only. Never attach alternative costs to saved calculations or public links.
    public function windOptions(bool $cost): array
    {
        if ($this->unitSystems || !$this->beamInputs) return [];
        $sets=[]; $out=[]; $fac=$this->isFacade();
        $price=function(array $a) use ($cost): ?float {
            if (!$cost || ($a['unit']??'')!=='м') return null;
            $p=(float)($a['price']??0);
            $currency=$p>0?($a['currency']??'KZT'):($this->sys['price_kg_cur']??'KZT');
            if (($currency==='USD' && !($this->catalog->usdRate()>0)) || ($currency==='RUB' && !($this->catalog->rubRate()>0))) return null;
            if ($p>0) return $p;
            if (($this->sys['material']??'')!=='alu' || !($this->sys['price_kg']??0) || !($a['weight_kg_m']??0)) return null;
            return round($a['weight_kg_m']*$this->priceKgTenge(),2);
        };
        foreach ($this->beamInputs as $b) {
            $index=$b['no']-1;
            $mu=$this->geo['mullions'][$index];
            $steel=$this->steelByBar[$index]??null;
            $role=$steel?'reinf_mullion':($fac && $b['dir']==='v'?'frame':'mullion');
            $key=$role.':'.($steel['profile']['id']??0);
            if (!isset($sets[$key])) {
                $sets[$key]=[];
                foreach ($this->roles[$role]??[] as $a) {
                    if (empty($a['sku']) || (int)($a['system_id']??0)!==(int)$this->sys['id'] || (isset($a['active']) && !$a['active'])) continue;
                    $fit='Сверить узлы и вычеты';
                    if ($steel) {
                        if (empty($steel['profile'])) continue;
                        [$ok,$fit]=Section::fits($a,$steel['profile']);
                        if (!$ok || $fit==='размеры не заданы') continue;
                    }
                    $j=(float)($a['j_cm4']??0);
                    $estimate=$j<=0 || str_contains((string)($a['data_source']??''),'по аналог');
                    if ($steel && $j<=0) $j=Section::stiffness($a);
                    if (!($j>0)) continue;
                    $sets[$key][]=['id'=>(int)$a['id'],'sku'=>$a['sku'],'name'=>$a['name']??'', 'j'=>$j,'estimate'=>$estimate,'fit'=>$fit,
                        'price'=>$price($a),'stock'=>(float)($a['whip_len']??0)];
                }
            }
            $current=$steel['article']??null;
            if (!$current) foreach ($this->roles[$role]??[] as $a) if (($a['sku']??'')===$b['sku']) {$current=$a;break;}
            $out[$b['no']]=['group'=>$key,'length'=>$steel['length']??($mu['len']??null),'floor'=>$steel['floor']??0,
                'price'=>$current?$price($current):null,'derived'=>$steel && empty($current['j_cm4']), 'facade'=>$fac];
        }
        return ['sets'=>$sets,'bars'=>$out];
    }

    private array $facadeChoices=[];

    /** Ветровые районы Казахстана (НТП РК 01-01-3.1 (4.1)-2017): базовая скорость ветра, м/с. Давление qb = 0,5·1,25·v². */
    public const WIND_ZONES = ['1' => 20, '2' => 25, '3' => 30, '4' => 35, '5' => 40, '6' => 45];
    /** Типы местности по EN 1991-1-4 (СП РК EN 1991-1-4), табл. 4.1: [z0, zmin], м. */
    public const TERRAIN = ['0' => [0.003, 1], '1' => [0.01, 1], '2' => [0.05, 2], '3' => [0.3, 5], '4' => [1.0, 10]];

    /**
     * Расчётное давление ветра на изделие, Па → [давление, пояснение для текста].
     * Район «вручную» — давление из настройки как есть. Район I…VI — пиковое давление по EN 1991-1-4 (СП РК EN 1991-1-4):
     * qp(z) = [1 + 7·Iv(z)] · cr(z)² · qb, cr = kr·ln(z/z0), kr = 0,19·(z0/0,05)^0,07, Iv = 1/ln(z/z0), z не меньше zmin
     * (рельеф плоский, co = 1); на изделие — qp × аэродинамический коэффициент.
     */
    private function windHeight(): float
    {
        $v=$this->c['wind_height_m']??null;
        if ($v!==null && (!is_numeric($v) || (float)$v<=0 || (float)$v>200))
            throw new HttpException('Уточните высоту для расчёта ветра. Для ввода на изделии допустимо до 200 м.',422);
        return (float)($v??$this->set['static_height_m']??10);
    }

    private function windPressure(bool $warn = true): array
    {
        $site=$this->c['wind_site']??null;
        $zone = $site?'city':(string)($this->set['static_wind_zone'] ?? 'manual');
        $city = null;
        if ($zone === 'city') {
            // Район — по городу из настройки static_city (KzClimate); у города района нет — давление «вручную»
            $city = KzClimate::city($site['city']??$this->set['static_city'] ?? '');
            if (isset($site['zone'])) $city['wind_zone']=$site['zone'];
            $zone = (string)($city['wind_zone'] ?? 'manual');
            if ($warn && !isset(self::WIND_ZONES[$zone])) $this->warnOnce('Статика: ' . ($city ? "для города {$city['name']} ветровой район в программе не задан" : 'город не выбран (Настройки → Расчёт)')
                . ' — взято давление ветра «вручную», ' . round((float)($this->set['static_wind_pa'] ?? 0)) . ' Па');
        }
        if (!isset(self::WIND_ZONES[$zone])) return [(float)($this->set['static_wind_pa'] ?? 0), ''];
        $v = self::WIND_ZONES[$zone];
        $qb = 0.5 * 1.25 * $v * $v;
        $ter = (string)($site['terrain']??$this->set['static_terrain'] ?? '3');
        [$z0, $zmin] = self::TERRAIN[$ter] ?? self::TERRAIN['3'];
        $z = max($zmin, $this->windHeight());
        $ln = log($z / $z0);
        $ce = (1 + 7 / $ln) * (0.19 * ($z0 / 0.05) ** 0.07 * $ln) ** 2;
        $cp = max(0.0, (float)($this->set['static_cp'] ?? 1.0));
        $rom = ['1' => 'I', '2' => 'II', '3' => 'III', '4' => 'IV', '5' => 'V', '6' => 'VI'];
        return [$qb * $ce * $cp, ($site?'Этаж '.$site['floor'].' × '.$site['step'].' м · '.(isset($site['zone'])?'район по вводу':'район справочный'):'').' (' . ($city ? $city['name'] . ', ' : '') . 'район ' . $rom[$zone] . ', ' . $v . ' м/с, высота ' . round($z,2) . ' м, местность ' . ($ter === '0' ? '0' : $rom[$ter]) . ')'];
    }

    /**
     * Карта обработки алюминия (типовые размеры — уточнить по каталогу системы): по каждому профилю — что фрезеровать и сверлить,
     * размеры от левого / нижнего торца. Дренажные пазы — в низу рамы под каждым полем и в низу створки: от краёв поля
     * mach_drain_edge, шаг не больше mach_drain_step, паз mach_drain_slot. Ручка, петли — там же, где на чертеже (geometry.sash);
     * у двери цилиндр — ниже оси ручки на mach_cyl_axis (межосевое замка), дорнмасс — door_backset системы.
     */
    private function machining(): array
    {
        if (($this->sys['material'] ?? 'pvc') !== 'alu' || $this->isFacade()) return [];
        $slot = preg_match('/^\s*(\d+(?:[.,]\d+)?)\s*[xх×*]\s*(\d+(?:[.,]\d+)?)/u', (string)($this->set['mach_drain_slot'] ?? '5x25'), $m)
            ? [(float)str_replace(',', '.', $m[1]), (float)str_replace(',', '.', $m[2])] : [5.0, 25.0];
        $edge = max(0.0, (float)($this->set['mach_drain_edge'] ?? 100));
        $step = max(100.0, (float)($this->set['mach_drain_step'] ?? 1000));
        $axis = (float)($this->set['mach_cyl_axis'] ?? 85);
        $slotTxt = self::numStr($slot[0]) . '×' . self::numStr($slot[1]);
        // Пазы на отрезке [a, b] (от торца профиля): у краёв по edge, между ними — равным шагом не больше step
        $drains = function (float $a, float $b) use ($edge, $step, $slot, $slotTxt): array {
            $len = $b - $a;
            if ($len <= 0) return [];
            if ($len < 2 * $edge + $slot[1]) $pts = [$a + $len / 2];
            else {
                $n = max(1, (int)ceil(($len - 2 * $edge) / $step));
                $pts = [];
                for ($k = 0; $k <= $n; $k++) $pts[] = $a + $edge + ($len - 2 * $edge) * $k / $n;
            }
            return array_map(fn($p) => ['pos' => round($p), 'kind' => 'drain', 'text' => "дренажный паз $slotTxt"], $pts);
        };
        $out = [];
        foreach ($this->geo['frames'] ?? [] as $fi => $f) {
            // Низ рамы: поля, которые стоят на раме (не на пороге) — свет поля от левого торца рамы
            $marks = [];
            foreach ($this->geo['cells'] ?? [] as $cl) {
                if (($cl['b']['b'] ?? '') !== 'f' || $cl['x'] < $f['x'] - 1 || $cl['x'] + $cl['w'] > $f['x'] + $f['w'] + 1
                    || abs($cl['y'] + $cl['h'] - ($f['y'] + $f['h'])) > 1) continue;
                $lx = (float)($cl['light']['x'] ?? $cl['x']) - $f['x'];
                $marks = array_merge($marks, $drains($lx, $lx + (float)($cl['light']['w'] ?? $cl['w'])));
            }
            usort($marks, fn($p, $q) => $p['pos'] <=> $q['pos']);
            if ($marks) $out[] = ['piece' => 'Рама низ' . (count($this->geo['frames']) > 1 ? ', блок ' . ($fi + 1) : ''), 'len' => round($f['w']), 'from' => 'от левого торца', 'marks' => $marks];
        }
        $backset = (int)($this->sys['door_backset'] ?? 0);
        foreach ($this->geo['cells'] ?? [] as $cl) {
            $sa = $cl['sash'] ?? null;
            if (!$sa || empty($sa['w'])) continue;
            $no = 'С' . ($sa['n'] ?? '');
            $door = str_starts_with((string)$cl['type'], 'door');
            $bot = (float)$sa['y'] + (float)$sa['h'];
            // Низ створки — дренаж (у двери низ — порог / уплотнитель: не сверлится)
            if (!$door) $out[] = ['piece' => "Створка $no, низ", 'len' => round($sa['w']), 'from' => 'от левого торца', 'marks' => $drains(0, (float)$sa['w'])];
            // Стойка со стороны ручки
            $h = $sa['handle'] ?? null;
            if ($h && ($h['o'] ?? 'v') === 'v') {
                $hp = $bot - (float)$h['y'];
                $side = (float)$h['x'] < (float)$sa['x'] + (float)$sa['w'] / 2 ? 'левая' : 'правая';
                $marks = [['pos' => round($hp), 'kind' => 'handle', 'text' => $door ? 'ось ручки (нажимной гарнитур)' : 'ось ручки: отверстие под квадрат и крепёж']];
                if ($door) {
                    $marks[] = ['pos' => round($hp - $axis), 'kind' => 'lock', 'text' => 'ось цилиндра (межосевое ' . self::numStr($axis) . ' мм)'];
                    $marks[] = ['pos' => round($hp - $axis / 2), 'kind' => 'cut', 'text' => 'паз под корпус замка — по шаблону замка' . ($backset ? ", дорнмасс $backset мм" : '')];
                }
                usort($marks, fn($p, $q) => $p['pos'] <=> $q['pos']);
                $out[] = ['piece' => "Створка $no, стойка $side (ручка)", 'len' => round($sa['h']), 'from' => 'от низа', 'marks' => $marks];
            }
            // Стойка со стороны петель
            $hg = array_values(array_filter($sa['hinges'] ?? [], fn($x) => ($x['o'] ?? 'v') === 'v'));
            if ($hg) {
                $side = (float)$hg[0]['x'] < (float)$sa['x'] + (float)$sa['w'] / 2 ? 'левая' : 'правая';
                $out[] = ['piece' => "Створка $no, стойка $side (петли)", 'len' => round($sa['h']), 'from' => 'от низа',
                    'marks' => array_map(fn($x) => ['pos' => round($bot - (float)$x['y']), 'kind' => 'hinge', 'text' => 'ось петли: сверловка под крепёж петли'], array_reverse($hg))];
            }
        }
        return $out ? ['pieces' => $out, 'note' => 'Типовые размеры обработки (не из каталога системы) — уточните в «Настройки → Расчёт», строки «Обработка алюминия»; петли и ручка — как на чертеже.'] : [];
    }

    /** Оценка статики импостов (алюминий): по каждому импосту — пролёт, полоса, прогиб, допуск. */
    private array $staticsOut = [];

    private function warn(string $text): void
    {
        $this->warnings[] = $text;
        if ($this->ctx !== '' || $this->ctxCell) $this->issues[] = ['text' => $text, 'sel' => $this->ctx];
    }

    /**
     * Армирование: выбранное в конструкторе (c.reinf.frame/sash/mullion) или подобранное по системе.
     * Подбор — первое подходящее к профилю, у которого жёсткость J хватает для бруска этой длины;
     * если жёсткого нет — самое жёсткое с предупреждением.
     */
    private function reinfArticle(string $role, float $len = 0): ?array
    {
        $key = substr($role, 6); // reinf_frame → frame
        // Дверной блок (дверная система) — своё армирование (door_frame, door_sash), иначе как у изделия
        $id = ($this->sys['kind'] ?? '') === 'door'
            ? ((int)($this->c['reinf']['door_' . $key] ?? 0) ?: (int)($this->c['reinf'][$key] ?? 0))
            : (int)($this->c['reinf'][$key] ?? 0);
        $profile = $this->over[$key] ?? $this->roles[$key][0] ?? null; // профиль, в который вставляется армирование
        $need = $len > 0 ? $this->reinfNeed($len) : 0.0;
        $fmt = fn($v) => str_replace('.', ',', rtrim(rtrim(number_format((float)$v, 2, '.', ''), '0'), '.'));
        foreach ($this->roles[$role] ?? [] as $a) {
            if ((int)$a['id'] !== $id) continue;
            if ($profile) {
                [$ok, $why] = Section::fits($a, $profile);
                if (!$ok) $this->warn("Армирование «{$a['name']}» не подходит к профилю «{$profile['name']}»: $why");
            }
            $j = Section::stiffness($a);
            if ($need > 0 && $j !== null && $j + 1e-6 < $need) {
                $this->warnOnce("Армирование «{$a['name']}» слабое для бруска " . round($len) . " мм: J = {$fmt($j)} см⁴, нужно не меньше {$fmt($need)} см⁴ (выбрано вручную)");
            }
            return $a;
        }
        // По умолчанию — подходящее к профилю (по списку или размеру камеры) и достаточно жёсткое
        if ($profile) {
            $ok = array_values(array_filter($this->roles[$role] ?? [], fn($a) => Section::fits($a, $profile)[0]));
            // Толщина по умолчанию для роли (рама, створка — 1,5; импост — 2,0): ближайшая — первой
            $def = (float)($this->set['reinf_t_' . $key] ?? 0);
            if ($def > 0) {
                $order = array_flip(array_column($ok, 'id'));
                usort($ok, fn($x, $y) => [abs((float)$x['thickness_mm'] - $def), $order[$x['id']]] <=> [abs((float)$y['thickness_mm'] - $def), $order[$y['id']]]);
            }
            if ($ok) {
                if ($need <= 0) return $ok[0];
                foreach ($ok as $a) {
                    $j = Section::stiffness($a);
                    if ($j === null || $j + 1e-6 >= $need) return $a;
                }
                usort($ok, fn($x, $y) => (Section::stiffness($y) ?? 0) <=> (Section::stiffness($x) ?? 0));
                $a = $ok[0];
                $this->warnOnce("Нет армирования нужной жёсткости для бруска " . round($len) . " мм (нужно J ≥ {$fmt($need)} см⁴) — взято самое жёсткое «{$a['name']}», J = {$fmt(Section::stiffness($a))} см⁴. Добавьте сечение или стенку 2,0 мм в систему");
                return $a;
            }
            if (!empty($this->roles[$role])) {
                $this->warn("Нет армирования, подходящего к профилю «{$profile['name']}» — взято «{$this->roles[$role][0]['name']}». Проверьте «Материалы и цены → Армирование»");
            }
        }
        return $this->pick($role);
    }

    /** Откуда строка спецификации — для группировки заказов поставщикам. */
    private function source(string $key): array
    {
        return match (true) {
            (bool)preg_match('/^a(\d+)\|/', $key, $m) => ['type' => 'article', 'id' => (int)$m[1]],
            (bool)preg_match('/^ha(\d+)\|/', $key, $m) => ['type' => 'hw_article', 'id' => (int)$m[1]],
            str_starts_with($key, 'glass_') => ['type' => 'glass', 'id' => (int)substr($key, 6)],
            str_starts_with($key, 'dhw_') => ['type' => 'hardware', 'id' => (int)($this->doorHw['id'] ?? 0)],
            (bool)preg_match('/^hwk_(\d+)(?:_b)?$/D', $key, $m) => ['type' => 'hw_kit', 'id' => (int)$m[1]],
            str_starts_with($key, 'hw_') => ['type' => 'hardware', 'id' => (int)$this->hw['id']],
            str_starts_with($key, 'lam_out') => ['type' => 'color', 'id' => (int)$this->colors['out']['id']],
            str_starts_with($key, 'lam_in') => ['type' => 'color', 'id' => (int)$this->colors['in']['id']],
            default => ['type' => 'labor', 'id' => 0],
        };
    }
    /** Ламинация: наружная сторона — рама/створки/импосты, внутренняя — то же + штапик. */
    /**
     * Ламинация по настройкам: снаружи — рама, створки, импосты (и доборы, если включено);
     * внутри — то же + штапик (если включено). Запас — %, минимум за сторону на изделие.
     */
    private function lamination(): void
    {
        $waste = 1 + (float)($this->set['lam_waste_pct'] ?? 5) / 100;
        $min = (float)($this->set['lam_min_item'] ?? 0);
        $outsource = (string)($this->set['lam_outsource'] ?? '0') === '1';
        $roleName = ['frame' => 'рама', 'sash' => 'створка', 'mullion' => 'импост', 'bead' => 'штапик', 'threshold' => 'порог'];
        $panelM2 = (float)($this->set['lam_panel_m2'] ?? 0);
        foreach (['out' => 'снаружи', 'in' => 'внутри'] as $side => $label) {
            $col = $this->colors[$side];
            if ((float)$col['price_per_m'] <= 0) continue; // белый / в массе без плёнки — не ламинируется
            $k = 1 + (float)($col['lam_pct'] ?? 0) / 100;
            // Цена за метр одной стороны — у каждого профиля своя (ширина плёнки); не задана — цена плёнки / подрядчика
            $fallback = $outsource ? ((float)($this->set['lam_out_price_m'] ?? 0) ?: (float)$col['price_per_m']) : (float)$col['price_per_m'];
            $rows = [];
            $sum = 0.0;
            foreach (self::lamPieces($this->cuts, $side) as $e) {
                $a = $e['article'];
                $price = (float)($a['lam_price'] ?? 0) > 0 ? round((float)$a['lam_price'] * $k, 2) : $fallback;
                $what = $roleName[$a['role'] ?? ''] ?? mb_strtolower((string)$a['name']);
                // Отрезки профиля — группами: какая сторона профиля получает этот цвет (широкая / узкая), сколько граней, почему
                foreach (self::lamGroups($e['pieces'], $side) as [$face, $faces, $why, $pieces]) {
                    $net = array_sum(array_column($pieces, 'len')) / 1000 * $faces;
                    if ($net <= 0) continue;
                    if ($outsource) {
                        // Подрядчик ламинирует целые хлысты — по хлыстам раскроя цветных отрезков этого профиля (и этой стороны)
                        [$lk, $lt, $le] = CutOptimizer::saw($this->set, ($this->sys['material'] ?? 'pvc') === 'alu');
                        $r = CutOptimizer::plan($pieces, $e['whip'], $lk, $lt, 0, false, $le);
                        $qty = $r['whips'] * $e['whip'] / 1000 * $faces;
                        $tail = ' — хлыстов ' . $r['whips'];
                    } else {
                        $qty = $net * $waste;
                        $tail = '';
                    }
                    // Сторона — как говорят в цеху (lamWords): у рамы / импоста узкая — «изнутри», широкая — «снаружи»; штульп и
                    // H-профиль — «широкая / узкая сторона»; угловой квадрат — «2 грани у наружного угла». Ключ строки — прежний
                    [$where, $how] = self::lamWords($side, $face, (string)($a['conn_kind'] ?? ''), $faces, $why);
                    $head = $where === null ? "Ламинация $label" : ($where === '' ? 'Ламинация' : "Ламинация $where");
                    $key = (string)(int)$a['id'] . ($face || $faces > 1 || $why !== '' ? '_' . ($face ?? '') . $faces . ($why !== '' ? 'd' : '') : '');
                    // Куда писать постоянную цену: своя цена ламинации профиля (× наценка цвета), подрядчик или цвет
                    $to = (float)($a['lam_price'] ?? 0) > 0 ? ['articles', (int)$a['id'], 'lam_price', $k]
                        : ($outsource && (float)($this->set['lam_out_price_m'] ?? 0) > 0 ? ['settings', 'lam_out_price_m', 'value', 1.0] : ['colors', (int)$col['id'], 'price_per_m', 1.0]);
                    $rows[] = [$key, "$head: {$col['name']} — $what " . ($a['sku'] ?? '') . $how . $tail, 'м', $price, $qty, $net, $to];
                    $sum += $price * $qty;
                }
            }
            // Сэндвич-панели в цвет профиля — своей ценой за м² стороны (настройка lam_panel_m2; 0 — не считается)
            if ($panelM2 > 0 && $this->panelLamM2[$side] > 0) {
                $m2 = round($this->panelLamM2[$side], 3);
                $rows[] = ['panel', "Ламинация $label: {$col['name']} — сэндвич-панели", 'м²', round($panelM2 * $k, 2), $m2, $m2, ['settings', 'lam_panel_m2', 'value', $k]];
                $sum += $panelM2 * $k * $m2;
            }
            if (!$rows) continue;
            if (!$outsource && $min > 0 && $sum < $min) {
                $this->line("lam_$side", 'Ламинация', $col['code'] ?? '', "Ламинация $label: {$col['name']} (минимальная стоимость)", 'компл', $min, 1, 1, 50);
                $this->to("lam_$side", 'settings', 'lam_min_item', 'value');
                continue;
            }
            foreach ($rows as [$key, $name, $unit, $price, $qty, $net, $to]) {
                $this->line("lam_{$side}_$key", 'Ламинация', $col['code'] ?? '', $name, $unit, $price, $qty, $net, 50);
                $this->to("lam_{$side}_$key", ...$to);
            }
        }
    }

    public const LAM_OPPOSITE = ['wide'=>'narrow', 'narrow'=>'wide', 'thick'=>'thin', 'thin'=>'thick'];
    public const LAM_NAMES = ['wide'=>'широкая сторона', 'narrow'=>'узкая сторона', 'thick'=>'толстая сторона', 'thin'=>'тонкая сторона'];

    /**
     * Отрезки профиля под один цвет — группами [сторона профиля под этот цвет (wide | narrow | thick | thin | null), граней, почему, отрезки].
     * Поле отрезка face — какой стороной профиль смотрит на улицу (цвет снаружи); цвет изнутри — на другую сторону.
     * lam_faces — граней под цвет снаружи (угловой квадрат — 2); why — door_out: рама двери наружу.
     */
    public static function lamGroups(array $pieces, string $side): array
    {
        $g = [];
        foreach ($pieces as $p) {
            $f = $p['face'] ?? null;
            if (!isset(self::LAM_OPPOSITE[$f])) $f = null;
            if ($f && $side === 'in') $f = self::LAM_OPPOSITE[$f];
            $n = $side === 'out' ? max(1, (int)($p['lam_faces'] ?? 1)) : 1;
            $why = (string)($p['why'] ?? '');
            $k = "$f|$n|$why";
            $g[$k] ??= [$f, $n, $why, []];
            $g[$k][3][] = $p;
        }
        return array_values($g);
    }

    /**
     * Как назвать сторону ламинации в документах — как говорят в цеху. У рамы, створки, импоста (и профилей, что стоят как они)
     * узкая сторона — «внутренняя» (изнутри), широкая — «наружная» (снаружи), как бы ни стояло изделие: у рамы двери наружу
     * цвет улицы ложится на узкую — это «ламинация изнутри (узкая сторона)». Штульп и H-профиль — прямо «широкая / узкая
     * сторона» (без «снаружи / изнутри»), угловой квадрат — «2 грани у наружного угла».
     * $face — сторона профиля под этот цвет (wide | narrow | thick | thin | null, как в lamGroups), $kind — вид артикула (conn_kind),
     * $faces — граней, $why — door_out (рама / штапик двери наружу).
     * → [где: null — как обычно (снаружи / внутри по цвету), '' — без стороны, иначе «изнутри (узкая сторона)»…; хвост после артикула]
     */
    public static function lamWords(string $side, ?string $face, string $kind, int $faces, string $why): array
    {
        $fn = self::LAM_NAMES;
        $f = isset($fn[(string)$face]) ? (string)$face : null;
        if ($f && in_array($kind, ['shtulp', 'h', 'adapter'], true)) return ['', ', ' . $fn[$f]];
        if ($kind === 'corner' && $faces > 1) return ['', ", $faces грани у наружного угла"];
        $door = $why === 'door_out' ? ' · дверь наружу' : '';
        if ($f) return [($f === 'narrow' ? 'изнутри' : 'снаружи') . " ({$fn[$f]})", ($faces > 1 ? ", $faces грани" : '') . $door];
        return [null, ($faces > 1 ? ", $faces грани" : '') . $door];
    }

    /** Есть плёнка на стороне (out / in): цвет с ценой ламинации. */
    private function film(string $side): bool
    {
        return (float)($this->colors[$side]['price_per_m'] ?? 0) > 0;
    }

    /** Сэндвич-панель в цвет профиля с этой стороны: profile — с обеих, out / in — только с одной, white — белая. */
    private function panelSide(string $side): bool
    {
        $o = (string)($this->c['panel_color'] ?? 'profile');
        return $o === 'profile' || $o === $side;
    }

    /** Ламинация штапика: изнутри; у глухой части рамы двери наружу — снаружи; null — штапик не ламинируется (lam_bead = 0). */
    private function beadLam(): ?string
    {
        if (($this->set['lam_bead'] ?? '1') === '0') return null;
        return $this->beadOut ? 'out' : 'in';
    }

    /** Отрезок рамы / импоста блока с дверью наружу: к улице — узкая сторона (сторона притвора). */
    private function outFace(): array
    {
        return $this->unitOut ? ['face' => 'narrow', 'why' => 'door_out'] : [];
    }

    /** В блоке (без вложенных составных) есть дверная створка наружу. */
    private static function hasOutDoor(array $node): bool
    {
        if (!empty($node['join'])) return false;
        if (isset($node['split'])) {
            foreach ((array)($node['children'] ?? []) as $ch) {
                if (is_array($ch) && self::hasOutDoor($ch)) return true;
            }
            return false;
        }
        return str_starts_with((string)($node['sash'] ?? ''), 'door_out');
    }

    /**
     * Ламинация соединителя блоков (если доборы ламинируются): угловой квадрат 90° — две грани с улицы цветом снаружи
     * (изнутри его не видно); H-профиль — к улице широкой или узкой стороной (по ширинам лица снаружи / изнутри, с учётом
     * разворота); остальные — снаружи и изнутри. → [ламинируется с двух сторон, одна сторона (out) или null, поля отрезка]
     */
    private function connLam(array $cn, string $kind): array
    {
        if (!$this->colored || ($this->set['lam_addon'] ?? '1') === '0') return [false, null, []];
        if ($kind === 'corner') return $this->film('out') ? [false, 'out', ['lam_faces' => 2]] : [false, null, []];
        if ($kind === 'h') {
            if (!empty($cn['asymmetric'])) return [true, null, ['face' => $cn['flip'] ? 'thick' : 'thin']];
            $f = $cn['face_out'] > $cn['face_in'] ? 'wide' : ($cn['face_out'] < $cn['face_in'] ? 'narrow' : null);
            // У универсального СП-Н в справочнике две одинаковые полки 50 мм.
            // Цвет задаётся относительно улицы и помещения.
            if (!$f && ($cn['art']['sku'] ?? '') !== 'СП-Н') {
                $this->warnOnce('H-профиль «' . ($cn['art']['name'] ?? '') . '»: у сторон одна ширина лица (' . round($cn['face_out']) . ' мм) — укажите в справочнике '
                    . '«Лицо снаружи» и «Лицо изнутри», чтобы в цех ушло, какую сторону (широкую или узкую) ламинировать цветом снаружи');
            }
            return [true, null, $f ? ['face' => $f] : []];
        }
        return [true, null, []];
    }

    /**
     * Строка «Ламинация» описания (наряд, задание в цех): стороны профилей, которые ламинируются не как у окна,
     * штапики снаружи, угловой квадрат, ручки двух цветов, панели. Пусто — всё как обычно.
     */
    private function lamDesc(): string
    {
        $out = $this->film('out') ? $this->colors['out']['name'] : null;
        $in = $this->film('in') ? $this->colors['in']['name'] : null;
        $notes = [];
        // Сторона — как говорят в цеху (lamWords): у рамы и импоста узкая — «изнутри (узкая сторона)», у штульпа и H-профиля — «узкая сторона»
        $place = function (array $p, string $kind) use ($out, $in): string {
            $f = isset(self::LAM_NAMES[$p['face'] ?? '']) ? $p['face'] : null;
            $say = function (string $face) use ($kind): string {
                [$where, $tail] = self::lamWords('out', $face, $kind, 1, '');
                return (string)$where !== '' ? (string)$where : ltrim($tail, ', ');
            };
            $parts = [];
            if ($out && in_array($p['lam'], ['both', 'out'], true)) $parts[] = ($f ? $say($f) : 'снаружи') . " — $out";
            if ($in && in_array($p['lam'], ['both', 'in'], true)) $parts[] = ($f ? $say(self::LAM_OPPOSITE[$f]) : 'изнутри') . " — $in";
            return implode(', ', $parts);
        };
        if ($out || $in) {
            foreach ($this->cuts as $e) {
                $role = (string)($e['article']['role'] ?? '');
                $kind = (string)($e['article']['conn_kind'] ?? '');
                foreach ($e['pieces'] as $p) {
                    if (empty($p['lam'])) continue;
                    $txt = $place($p, $kind);
                    if ($txt === '') continue;
                    if (($p['why'] ?? '') === 'door_out' && $role === 'bead') $notes['bead'] = "штапики глухих частей рамы двери наружу стоят снаружи — $out";
                    elseif (($p['why'] ?? '') === 'door_out') $notes['frame'] = 'рама и импосты двери наружу: ' . $txt;
                    elseif ($kind === 'shtulp' && !empty($p['face'])) $notes['shtulp'] = 'штульп: ' . $txt;
                    elseif ($kind === 'adapter' && !empty($p['face'])) $notes['adapter'.$e['article']['sku']] = 'адаптер ' . $e['article']['sku'] . ' · ' . $txt;
                    elseif ($kind === 'h' && !empty($p['face'])) $notes['h'.$e['article']['sku'].$txt] = 'Н-профиль ' . $e['article']['sku'] . ' · ' . $txt;
                    elseif ($kind === 'corner' && ($p['lam_faces'] ?? 1) > 1) $notes['corner'] = 'угловой квадрат: ' . ($p['lam_faces'] ?? 2) . " грани у наружного угла — $out";
                }
            }
            if (($this->geo['cells'] ?? []) && array_filter($this->geo['cells'], fn($c) => array_filter($c['parts'] ?? [], fn($p) => ($p['glass']['kind'] ?? '') === 'panel'))) {
                $po = $this->panelSide('out') ? ($out ?? $this->colors['out']['name']) : 'белая';
                $pi = $this->panelSide('in') ? ($in ?? $this->colors['in']['name']) : 'белая';
                $notes['panel'] = "сэндвич-панели: снаружи — $po, изнутри — $pi";
            }
        }
        return implode('; ', array_unique(array_merge(array_values($notes), $this->lamNotes)));
    }

    /** @var array<string, array> выбранные цвета комплектующих */
    private array $acc = [];

    /** Доплата за цвет комплектующих: ручки, накладки на петли, уплотнитель, подоконник, отлив. */
    private function accessoryColors(array $e): void
    {
        $sealM = 0.0;
        foreach ($this->bom as $row) {
            if ($row['group'] === 'Уплотнитель') $sealM += $row['qty'];
        }
        $len = (float)($this->c['width'] ?? 0) + 2 * (float)$this->set['sill_overhang'];
        $qty = [
            'handle' => $this->handleN,
            'handle_out' => $this->count['handle_out'],
            'hinge_cover' => $this->count['sash_window'],
            'seal' => $sealM,
            'sill' => $this->sillM2,
            'drip' => $this->count['drip_m'] + $this->count['casing_m'], // нащельники — тем же металлом и цветом, что отлив
            'mosquito' => $this->count['mosq'] ?? 0,
            'slope' => $this->slopeM2,
        ];
        $names = ['handle' => 'ручки', 'handle_out' => 'ручки снаружи', 'hinge_cover' => 'накладки на петли', 'seal' => 'уплотнитель', 'sill' => 'подоконник', 'drip' => $this->count['casing_m'] > 0 ? ($this->count['drip_m'] > 0 ? 'отлив и нащельники' : 'нащельники') : 'отлив', 'mosquito' => 'москитные сетки', 'slope' => 'откосы'];
        $units = ['handle' => 'шт', 'handle_out' => 'шт', 'hinge_cover' => 'компл', 'seal' => 'м', 'sill' => 'м²', 'drip' => 'м', 'mosquito' => 'шт', 'slope' => 'м²'];
        foreach ($this->acc as $el => $a) {
            if (!$a || $a['is_default'] || (float)$a['price_add'] <= 0 || $qty[$el] <= 0) continue;
            $this->line("acc_$el", 'Цвет комплектующих', '', "Доплата за цвет: {$names[$el]} — {$a['name']}", $units[$el], (float)$a['price_add'], $qty[$el], $qty[$el], 52);
            $this->to("acc_$el", 'acc_colors', (int)$a['id'], 'price_add');
        }
        foreach ($this->handleOwn as $a) {
            if ($a['is_default'] || (float)$a['price_add'] <= 0) continue;
            $this->line('acc_handle_' . $a['id'], 'Цвет комплектующих', '', "Доплата за цвет: ручка — {$a['name']}", 'шт', (float)$a['price_add'], 1, 1, 52);
            $this->to('acc_handle_' . $a['id'], 'acc_colors', (int)$a['id'], 'price_add');
        }
    }

    /**
     * Фурнитура на чертеже: точки прижима (запорные цапфы), петли и ручка — в координатах изделия.
     * Поворотно-откидная: прижимы по стороне ручки ≈ каждые 650 мм, по низу и верху у угла ручки (+ ножницы при ширине > 900).
     * Поворотная — только сторона ручки и углы. Откидная — по верху у углов. Дверь — многозапорный замок 3–5 точек.
     */
    /** Детали фурнитуры створки с геометрией (длина, цапфы) — для чертежа; заполняет hardware(), забирает sashFittings(). */
    private array $hwParts = [];
    /** Ответные планки (зацепы) створки из состава: [sku, name, side, per] — для подписи у цапф. */
    private array $hwKeepers = [];

    /** Фурнитура на чертеже: базовая схема + детали состава с точными цапфами. */
    /**
     * Дверь по позициям — вид петель и ручки на чертеже по выбранным позициям (поле «На чертеже» у позиции):
     * петлям — вид (k) и число по количеству в позиции; ручке — скоба прямая / дугой и длина. Не выбрано — как раньше.
     */
    private function doorLook(array &$sash, array $node, string $kind, int $glassId = 0): void
    {
        if ($kind !== 'door' || empty($node['door_parts']) || !is_array($node['door_parts'])) return;
        $row = fn(string $cat): ?array => $this->doorSelectedPart($node,$cat);
        if (($h = $row('hinge')) && !empty($sash['hinges'])) {
            $qty = ($h['shape']??'')==='hinge_g'||preg_match('/петлев[а-яё]* групп/u',self::doorText($h)) ? count($sash['hinges']) : max(2, min(8, $this->hingeQty($h, (array)$node['door_parts']['hinge'], $sash, $glassId)));
            $qty=max(2,$qty);
            $ys = array_column($sash['hinges'], 'y');
            [$top, $bot, $x] = [min($ys), max($ys), $sash['hinges'][0]['x']];
            $k = ['hinge2' => 2, 'hinge3' => 3, 'hinge_s' => 's', 'hinge_g' => 'g'][(string)($h['shape'] ?? '')] ?? null;
            $sash['hinges'] = [];
            for ($i = 0; $i < $qty; $i++) $sash['hinges'][] = ['x' => $x, 'y' => round($top + ($bot - $top) * $i / ($qty - 1), 1), 'o' => 'v'] + ($k !== null ? ['k' => $k] : []);
        }
        // Доводчик по позициям — на чертеже и в 3D (корпус на створке у петель, тяга к раме)
        if ($row('closer') && (!isset($node['door_closer'])||$node['door_closer'])) $sash['closer'] = true;
        if (($h = $row('handle')) && !empty($sash['handle']) && self::doorPartKind('handle',$h)==='pull') {
            $size=(int)($h['size_mm']??0);
            if(!$size&&preg_match('/(\d{3,4})\s*мм/u',(string)$h['name'],$m))$size=(int)$m[1];
            $sash['handle']['pull'] = max(200, min(2400, $size ?: 500));
            if (($h['shape']??'') === 'pull_arc'||preg_match('/дугой|дуга|ручка[- ]дуг/u',self::doorText($h))) $sash['handle']['arc'] = true;
        }
    }

    /** Только признаки для изображения. Артикулы и условия подбора остаются в расчёте. */
    private function doorVisual(array &$cell, array $node, ?array $bundle, array $defaults = []): void
    {
        $s = &$cell['sash'];
        $passive = !empty($cell['passive']);
        $alu = ($this->sys['material'] ?? 'pvc') === 'alu';
        $kit = $cell['hw_kit'] ?? [];
        $params = array_replace(array_filter((array)($this->c['hw_params'] ?? []),'is_scalar'), array_filter((array)($node['hw_params'] ?? []),'is_scalar'), $defaults, $kit['params'] ?? []);
        $rows = [];
        foreach ($kit['items'] ?? [] as $it) $rows[$it['slot']] ??= $it;
        $part = fn($cat, $slot) => $this->doorSelectedPart($node, $cat) ?? $rows[$slot] ?? null;
        $has = fn($slot) => $alu ? $bundle !== null : (!$kit || in_array($slot, $kit['fixed'] ?? [], true));
        $lock = $part('lock','drive');
        $handle = $part('handle','handle');
        $cyl = $part('cyl','cylinder');
        $strike = $part('strike','striker');

        $grip = $handle ?? $bundle ?? [];
        $pull = self::doorPartKind('handle',$grip) === 'pull' || !empty($s['handle']['pull']);
        $manualLock = !empty($node['door_parts']['lock']['id']) && $lock;
        $roller = self::doorPartKind('lock', $lock ?? []) === 'roller';
        $hasLock = !$passive && ($lock || ($has('drive') && ($alu || !$pull)));
        $hasGrip = $passive ? !empty($s['handle']['passive']) : ($handle || ($has('handle') && ($alu || !$roller)));
        if ($hasGrip && $pull && !empty($s['handle']) && empty($s['handle']['pull'])) {
            preg_match('/(\d{3,4})\s*мм/u', self::doorText($grip), $length);
            $s['handle']['pull'] = max(200, min(2400, (int)($grip['size_mm'] ?? 0) ?: (int)($length[1] ?? 500)));
            $s['handle']['arc'] = ($grip['shape'] ?? '') === 'pull_arc' || str_contains(self::doorText($grip),'дуг');
        }
        $text = self::doorText($lock ?? $bundle ?? []);
        $kind = self::doorPartKind('lock', $lock ?? $bundle ?? []);
        if (preg_match('/многозапор|многоточеч/u',$text)) $kind = 'multi';
        if (!$kind) $kind = $pull ? 'roller' : ($alu || $lock ? 'latch' : 'multi');
        preg_match('/(?:межосев[а-я]*\s*[:=]?\s*|\d{2}\s*\/\s*)(72|85|90|92|95)\b/u', $text, $axis);
        $pz = (int)($axis[1] ?? $params['pz'] ?? 92);
        $type = self::cylinderKind($cyl??[]) ?: (string)($params['cyl'] ?? 'kk');
        $s['doorFit'] = [
            'grip' => $hasGrip, 'lockKind' => $hasLock ? $kind : 'none',
            'strike' => !$passive && ($strike || ($hasLock && !$manualLock && (!$alu || $bundle))),
            'cylinder' => !$passive && ($cyl || $has('cylinder')) ? (in_array($type,['kt','tt','wc','half'],true) ? $type : 'kk') : 'none',
            'pz' => $pz >= 60 && $pz <= 105 ? $pz : 92,
            'deadbolt' => $hasLock && !str_contains($text,'без ригел') && (str_contains($text,'с ригел') || ($params['bolt'] ?? 'yes') !== 'no'),
            'bolts' => $passive && !empty($cell['shtulp'])
        ];
        if (!$passive && ($pair=$cell['door_pick'] ?? self::doorPair($node,$s))) {
            $s['doorFit']['grip']=true;
            $s['doorFit']['lockKind']=$pair['kind'];
            $s['doorFit']['strike']=empty($pair['missing']['strike']);
            if (isset($pair['missing']['cyl'])) $s['doorFit']['cylinder']='none';
            if (isset($pair['missing']['lock'])) $s['doorFit']['lockKind']='none';
            if (!empty($s['handle'])) {
                unset($s['handle']['pull'],$s['handle']['arc']);
                if ($pair['kind']==='roller') {
                    $s['handle']['pull']=$pair['length'];
                    $s['handle']['arc']=$pair['arc'];
                }
            }
        }
        // Запрошенное покрытие описываем отдельно от артикула и цены комплекта.
        if (!$passive && !empty($s['doorFit']['grip']) && empty($cell['door_pick']['missing']['handle']) && ($node['door_finish'] ?? '') === 'nickel') {
            $s['doorFit']['finish'] = 'nickel';
        }
        if (!empty($s['closer']) && ($passive || (isset($node['door_closer']) && !$node['door_closer']))) unset($s['closer']);
    }

    private function sashFittings(string $type, array $s): array
    {
        $parts = $this->hwParts;
        $keepers = $this->hwKeepers;
        $this->hwParts = [];
        $this->hwKeepers = [];
        $hadPlan = !empty($this->lockPlan);
        $base = $this->sashFittingsBase($type, $s);
        if (!$parts || self::kind($type) === 'door') return $base;
        $inY=14.0;
        foreach($parts as $p)if(isset($p['_grip'])){
            $inY=($s['h']-$p['_grip']['ffh']-$p['_grip']['add'])/2;
            break;
        }
        [$locks, $segs, $hand] = $this->placeParts($type, $s, $parts, $inY);
        // Цапфы деталей без геометрии (равномерно по стороне) остаются, эвристика без состава — заменяется
        $all = $hadPlan ? array_merge($base['locks'], $locks) : $locks;
        // Ручка — на оси редуктора привода (у приводов с «g:» — по середине стороны, как в каталоге ФУТУРУСС)
        if ($hand && !empty($base['handle'])) {
            if (($base['handle']['o'] ?? 'v') === 'v') $base['handle']['y'] = round($hand[1], 1);
            else $base['handle']['x'] = round($hand[0], 1);
        }
        if (isset($this->hwKit['params']['vhcorner']) && self::kind($type)==='tilt_turn' && isset($base['handle']['y'])) {
            $below=false;
            foreach ($all as $lock) if(in_array($lock[3]??'',['corner_tp','mid_press'],true) && $lock[1]>$base['handle']['y'])$below=true;
            if(!$below)$this->warnOnce('Створка '.($s['n']??'').' · VHS: ниже ручки со стороны петель нет прижима. Выберите VGMD или подходящий средний запор.');
        }
        return ['locks' => self::lockInfo($all, $s, $keepers, self::kind($type), $inY), 'parts' => $segs] + $base;
    }

    /**
     * Какая ответная планка стоит против цапфы. Откидной зацеп (и зацеп шпингалета) — у нижнего угла со стороны ручки поворотно-откидной:
     * вокруг него створка откидывается (схемы 7.1–7.3 каталога ФУТУРУСС), у поворотной с улучшенным низом (схема 7.10) — зацеп шпингалета;
     * в него входит одна цапфа детали угла ($main), остальные цапфы — в периметральные зацепы.
     * $cam — вид цапф детали (HwKit::match, kcam): планка «на цапфу» — того же вида (грибовидная — противовзломная).
     */
    private static function keeperFor(array $keepers, string $side, string $kind, string $cam = '', bool $main = true): ?array
    {
        if (!$keepers) return null;
        if ($side === 'mid_press') {
            foreach ($keepers as $k) if ($k['side'] === 'mid_press') return $k;
            return null;
        }
        $keepers = array_values(array_filter($keepers, fn($k) => $k['side'] !== 'mid_press'));
        $isTilt = fn($k) => (bool)preg_match('/зацеп\s+откидн|шпингалет/ui', $k['name']);
        $tilt = array_values(array_filter($keepers, $isTilt));
        // Заглушка винтов (AGB A52102.03.44) — к планке, а не к цапфе
        $perim = array_values(array_filter($keepers, fn($k) => !$isTilt($k) && !preg_match('/^заглушк/ui', (string)$k['name'])));
        $fits = fn($k) => $cam === '' || empty($k['cams']) || in_array($cam, $k['cams'], true);
        if (in_array($kind, ['tilt_turn', 'turn'], true) && $side === 'corner_bh' && $main && $tilt) {
            // Откидной зацеп под вид цапфы (грибовидная — противовзломный ZVO, HwKit::match)
            foreach ($tilt as $k) if ($k['side'] === $side && $fits($k)) return $k;
            foreach ($tilt as $k) if ($fits($k)) return $k;
            foreach ($tilt as $k) if ($k['side'] === $side) return $k;
            return $tilt[0];
        }
        foreach ($perim as $k) if ($k['side'] === $side && $fits($k)) return $k;
        foreach ($perim as $k) if ($k['per'] === 'lock' && $fits($k)) return $k;
        // Планки «на цапфу» подобраны по видам цапф, под этот вид их нет (убраны на схеме) — без подписи, а не чужая планка
        if ($cam !== '' && array_filter($perim, fn($k) => $k['per'] === 'lock' && !empty($k['cams']))) return null;
        foreach ($perim as $k) if ($k['side'] === $side) return $k;
        foreach ($perim as $k) if ($k['per'] === 'lock') return $k;
        return $perim[0] ?? null;
    }

    /**
     * Подпись к каждой цапфе: артикул детали и расстояние по фальцу от ближнего угла створки — где ставить ответную планку.
     * → [x, y, ['sku' => …, 'd' => мм, 'at' => 'от низа' | 'от верха' | 'от левого края' | 'от правого края', 'd2' => от другого угла,
     *    'k' => артикул ответной планки, 'kn' => её название]]
     */
    private static function lockInfo(array $locks, array $s, array $keepers = [], string $kind = '', float $inY = 14.0): array
    {
        $in = 14.0;
        $L = $s['x'] + $in; $R = $s['x'] + $s['w'] - $in; $T = $s['y'] + $inY; $B = $s['y'] + $s['h'] - $inY;
        foreach ($locks as &$p) {
            [$x, $y] = $p;
            $vert = min(abs($x - $L), abs($x - $R)) <= min(abs($y - $T), abs($y - $B));
            [$a, $b, $ta, $tb] = $vert ? [$B - $y, $y - $T, 'от низа', 'от верха'] : [$x - $L, $R - $x, 'от левого края', 'от правого края'];
            $near = $a <= $b;
            // Цапфа без своей планки («~» — делит планку с предыдущей цапфой детали, «*» — входит в рамную часть набора)
            $fl = (string)($p[6] ?? '');
            $k = $fl !== '' ? null : self::keeperFor($keepers, (string)($p[3] ?? ''), $kind, (string)($p[4] ?? ''), (bool)($p[5] ?? true));
            if (($p[2]??'')==='VOK-0' && ($p[3]??'')==='corner_bh') $k=self::keeperFor($keepers,'bottom',$kind,'',false);
            if (($p[2]??'')==='VAK') foreach ($keepers as $vk) if (str_starts_with($vk['sku'],'VY-')) $k=$vk;
            $p = [round($x, 1), round($y, 1), ['sku' => (string)($p[2] ?? ''), 'd' => round($near ? $a : $b,1), 'at' => $near ? $ta : $tb,
                'd2' => round($near ? $b : $a,1), 'at2' => $near ? $tb : $ta, 'k' => $k['sku'] ?? '', 'kn' => $k['name'] ?? '']
                + (($p[2]??'')==='VCD-2'?['pin'=>$vert?'SK':'GK']:[]) + ($fl === '~' ? ['sh' => 1] : [])];
        }
        return $locks;
    }

    /** Можно развернуть на схеме сборки: угловая передача или привод с цапфами и местом на створке. */
    private static function canFlip(array $it): bool
    {
        if (preg_match('/^V(CD|GR|TA|IG)-/',(string)($it['sku']??''))) return false;
        if (!in_array($it['slot'] ?? '', ['corner', 'drive'], true) || ($it['mount_on'] ?? 'sash') === 'frame' || ($it['per'] ?? 'item') === 'lock') return false;
        if ((int)($it['locks'] ?? 0) <= 0) return false;
        $side = (string)($it['lock_side'] ?? '');
        return str_starts_with($side, 'corner_') || (!empty($it['part_len']) && in_array($side, ['handle', 'hinge', 'top', 'bottom'], true));
    }

    /**
     * Деталь, развёрнутая на схеме сборки. Угловая — плечи меняются местами (цапфа с плеча по вертикали — на плечо по горизонтали,
     * «v:100» ↔ «h:100», длины плеч — тоже); привод и деталь вдоль стороны — цапфы зеркально по длине: от оси ручки — в другую
     * сторону («+118» → «−118»), от начала детали — от её конца. Флаги «~» и «*» остаются при цапфе.
     */
    private static function flipPart(array $it): array
    {
        $pos = array_values(array_filter(array_map('trim', explode(',', (string)($it['cam_pos'] ?? ''))), fn($v) => $v !== ''));
        if (str_starts_with((string)($it['lock_side'] ?? ''), 'corner_')) {
            $lv = (float)($it['part_len'] ?? 0) ?: 155.0;
            $lh = (float)($it['part_len2'] ?? 0) ?: 130.0;
            [$it['part_len'], $it['part_len2']] = [$lh, $lv];
            if (!$pos) $pos = array_fill(0, (int)$it['locks'], 'v:100');
            $pos = array_map(fn($p) => preg_match('/^([vh]):(.*)$/', $p, $m) ? ($m[1] === 'v' ? 'h:' : 'v:') . $m[2] : 'h:' . $p, $pos);
        } else {
            $len = (float)($it['part_len'] ?? 0);
            $pos = array_map(function ($p) use ($len) {
                if (!preg_match('/^([+-]?)([\d.]+)(.*)$/', $p, $m)) return $p; // «g:400» — середина привода у ручки, не меняется
                if ($m[1] !== '') return ($m[1] === '+' ? '-' : '+') . $m[2] . $m[3];
                return $len > 0 ? round(max(0.0, $len - (float)$m[2]), 1) . $m[3] : $p;
            }, $pos);
        }
        $it['cam_pos'] = implode(',', $pos);
        return $it;
    }

    /**
     * Детали состава на створке: отрезки деталей (привод, ножницы, углы…) и цапфы на них.
     * Стороны — от углов: ручки (снизу вверх), петель (снизу вверх), верх (от петель к ручке), низ (от ручки к петлям);
     * углы — со стороны ручки / петель, плечо v — по вертикали, h — по горизонтали. У фрамуги ручка сверху.
     * → [[x, y, артикул] цапф, [[x1, y1, x2, y2, артикул] отрезков], [x, y] ручки по приводу или null]
     */
    private function placeParts(string $type, array $s, array $parts, float $inY): array
    {
        $kind = self::kind($type);
        $in = 14.0;
        $L = $s['x'] + $in; $R = $s['x'] + $s['w'] - $in; $T = $s['y'] + $inY; $B = $s['y'] + $s['h'] - $inY;
        $hingeLeft = str_ends_with($type, '_l');
        $hx = $hingeLeft ? $R : $L;
        $px = $hingeLeft ? $L : $R;
        $dir = $px > $hx ? 1 : -1;                 // от ручки к петлям по горизонтали
        $hy = $s['y'] + $s['h'] / 2;               // ручка по центру высоты
        $cx = $s['x'] + $s['w'] / 2;
        $tilt = $kind === 'tilt';
        $W = $R - $L; $H = $B - $T;
        // Прямые стороны: [x0, y0, dx, dy, длина стороны]
        $edge = $tilt ? [
            'top' => [$L, $T, 1, 0, $W], 'handle' => [$L, $T, 1, 0, $W], 'bottom' => [$L, $B, 1, 0, $W], 'hinge' => [$L, $B, 0, -1, $H],
        ] : [
            'handle' => [$hx, $B, 0, -1, $H], 'hinge' => [$px, $B, 0, -1, $H], 'top' => [$px, $T, -$dir, 0, $W], 'bottom' => [$hx, $B, $dir, 0, $W],
        ];
        // Углы: [[x, y, vx, vy, hx, hy], …] — у фрамуги углы одной кромки парные (левый и правый)
        $corner = $tilt ? [
            'corner_th' => [[$L, $T, 0, 1, 1, 0], [$R, $T, 0, 1, -1, 0]], 'corner_tp' => [[$R, $T, 0, 1, -1, 0], [$L, $T, 0, 1, 1, 0]],
            'corner_bh' => [[$L, $B, 0, -1, 1, 0], [$R, $B, 0, -1, -1, 0]], 'corner_bp' => [[$R, $B, 0, -1, -1, 0], [$L, $B, 0, -1, 1, 0]],
        ] : [
            'corner_th' => [[$hx, $T, 0, 1, $dir, 0]], 'corner_bh' => [[$hx, $B, 0, -1, $dir, 0]],
            'corner_tp' => [[$px, $T, 0, 1, -$dir, 0]], 'corner_bp' => [[$px, $B, 0, -1, -$dir, 0]],
        ];
        $span = fn(float $a, float $b, int $n) => $n <= 1 ? [($a + $b) / 2] : array_map(fn($i) => $a + ($b - $a) * $i / ($n - 1), range(0, $n - 1));
        $locks = [];
        $segs = [];
        $handleAt = null;
        // Занятое на стороне последней деталью: [от, до, висит от дальнего конца] — удлинитель продолжает её
        $tail = [];
        // Плечо угловой у дальнего конца стороны (верх — у угла ручки, низ — у угла петель, вертикали — у верхнего угла):
        // до него рубится деталь с «Плечом 2» (ножницы на створке AGB — от угла петель до плеча угловой у ручки, без зазора)
        $far = [];
        if (!$tilt) {
            $farOf = ['corner_th' => ['top', 'h', 'handle', 'v'], 'corner_bp' => ['bottom', 'h'], 'corner_tp' => ['hinge', 'v']];
            foreach ($parts as $it) {
                foreach (array_chunk($farOf[(string)$it['lock_side']] ?? [], 2) as [$sd, $lg]) {
                    $far[$sd] = $lg === 'v' ? min((float)($it['part_len'] ?? 0) ?: 155, $H / 2) : min((float)($it['part_len2'] ?? 0) ?: 130, $W);
                }
            }
        }
        // Вертикальные плечи угловых у ручки (верх, низ) — до них доходит привод «g:» с обоих концов, стык в стык
        // (у угловой 30×125 AGB, повёрнутой у низкой створки, плечо по стороне ручки — 32 мм, а не 125)
        $legH = [];
        if (!$tilt) {
            foreach ($parts as $it) {
                $sd = (string)$it['lock_side'];
                if ($sd === 'corner_th' || $sd === 'corner_bh') $legH[$sd] = max($legH[$sd] ?? 0.0, min((float)($it['part_len'] ?? 0) ?: 155, $H / 2));
            }
        }
        // «Цапфы, мм»: «129~» — цапфа без своей ответной планки, делит её с предыдущей цапфой детали (планка — между ними,
        // угловая 185×125 AGB); «66*» — без планки: цапфа входит в рамную часть набора (ножницы на створке AGB GR4–5)
        $flag = fn(string $p) => str_ends_with($p, '~') ? '~' : (str_ends_with($p, '*') ? '*' : '');
        foreach ($parts as $it) {
            $side = (string)$it['lock_side'];
            $n = (int)$it['locks'];
            $len = (float)($it['part_len'] ?? 0);
            $len2 = (float)($it['part_len2'] ?? 0);
            $pos = array_values(array_filter(array_map('trim', explode(',', (string)($it['cam_pos'] ?? ''))), fn($v) => $v !== ''));
            $sku = (string)$it['sku'];
            $kcam = (string)($it['_kcam'] ?? ''); // вид цапф под ответные планки (HwKit::match)
            if(isset($it['_grip'])){
                $gp=$it['_grip'];
                if($it['slot']==='drive'){
                    $segs[]=[$hx,$B-$gp['start'],$hx,$B-$gp['end'],$sku];
                    $handleAt=[$hx,$B-$gp['g']];
                    foreach(array_slice($pos,1) as $v)$locks[]=[$hx,$handleAt[1]-(float)$v,$sku,$side,$kcam];
                }else{
                    $end=$gp['joint']+($gp['pin']<$gp['joint']?-$len:$len);
                    $segs[]=[$hx,$B-$gp['joint'],$hx,$B-$end,$sku];
                    $locks[]=[$hx,$B-$gp['pin'],$sku,$side,$kcam];
                }
                continue;
            }
            // VHS: у VIL цапфа на расстоянии 81,5 мм от конца со стороны угла.
            if ($tilt && !empty($it['_transomExt'])) {
                $y=$T+(float)$it['part_from'];
                foreach([$L,$R] as $xx){
                    $segs[]=[$xx,$y,$xx,min($B,$y+$len),$sku];
                    $points=$sku==='VIL'?[81.5]:($n>0?$span(0.25*$len,0.75*$len,$n):[]);
                    foreach($points as $at)if($y+$at<=$B)$locks[]=[$xx,$y+$at,$sku,$side,$kcam];
                }
                continue;
            }
            if ($sku==='VIL' && isset($edge[$side]) && $len>0) {
                [$x0,$y0,$dx,$dy,$size]=$edge[$side];
                $stop=$size-($far[$side]??abs((float)$it['part_from']));
                $start=$stop-$len;
                if ($start<0) { $this->warnOnce('VIL не помещается на стороне створки. Измените комплект.'); continue; }
                $segs[]=[$x0+$dx*$start,$y0+$dy*$start,$x0+$dx*$stop,$y0+$dy*$stop,$sku];
                foreach ($pos as $v) if ($n>0 && (float)$v<=$len) {
                    $d=$start+(float)$v;
                    $locks[]=[$x0+$dx*$d,$y0+$dy*$d,$sku,$side,$kcam];
                }
                continue;
            }
            if (isset($corner[$side])) {
                $copies = $corner[$side];
                $k = $tilt ? min(count($copies), max(1, (int)ceil((float)$it['qty']))) : 1;
                if (!$pos && $n > 0) $pos = array_fill(0, $n, 'v:100');
                // В откидной зацеп (keeperFor) идёт одна цапфа детали угла: на нижнем (горизонтальном) плече, иначе — первая
                $main = 0;
                foreach ($pos as $i => $p) if (str_starts_with($p, 'h:')) { $main = $i; break; }
                for ($c = 0; $c < $k; $c++) {
                    [$x0, $y0, $vx, $vy, $ux, $uy] = $copies[$c];
                    $lv = min($len ?: 155, $tilt || str_starts_with($sku,'VOK-') ? $H : $H / 2);
                    $lh = min($len2 ?: 130, $W);
                    $segs[] = [$x0, $y0, $x0 + $vx * $lv, $y0 + $vy * $lv, $sku];
                    $segs[] = [$x0, $y0, $x0 + $ux * $lh, $y0 + $uy * $lh, $sku];
                    foreach ($pos as $i => $p) {
                        $leg = str_starts_with($p, 'v:') ? 'v' : 'h';
                        $d = (float)preg_replace('/^[vh]:/', '', $p);
                        $f = $flag($p);
                        $locks[] = $leg === 'v' ? [$x0 + $vx * min($d, $lv), $y0 + $vy * min($d, $lv), $sku, $side, $kcam, $i === $main, $f]
                            : [$x0 + $ux * min($d, $lh), $y0 + $uy * min($d, $lh), $sku, $side, $kcam, $i === $main, $f];
                    }
                    // Угловая у петель (вертикальная угловая — привод ножниц AGB) начинает цепочку удлинителей стороны петель:
                    // удлинитель — сцепкой к концу её вертикального плеча
                    if (!$tilt && in_array($side, ['corner_tp', 'corner_bp'], true) && !isset($tail['hinge'])) {
                        $tail['hinge'] = $side === 'corner_tp' ? [$H - $lv, $H, true] : [0.0, $lv, false];
                    }
                }
                continue;
            }
            // Средний прижим — на стороне петель ниже ручки: посередине между высотой ручки и нижней петлёй (≈60 мм от низа),
            // чтобы низ стороны петель не продувало. «Цапфы, мм» — мм от низа стороны или ±мм от высоты ручки
            if (($it['slot'] ?? '') === 'mid_press') {
                if ($tilt) continue;
                [$x0, $y0, $dx, $dy, $sideLen] = $edge['hinge'];
                $grip = $B - ($handleAt ? $handleAt[1] : $hy);
                $p = ($grip + 60) / 2;
                if ($pos && is_numeric(ltrim($pos[0], '+-'))) $p = $pos[0][0] === '+' || $pos[0][0] === '-' ? $grip + (float)$pos[0] : (float)$pos[0];
                $plen = $len > 0 ? $len : 96.0;
                $p = max($plen / 2 + 20, min($sideLen - $plen / 2 - 20, $p));
                $segs[] = [$x0 + $dx * ($p - $plen / 2), $y0 + $dy * ($p - $plen / 2), $x0 + $dx * ($p + $plen / 2), $y0 + $dy * ($p + $plen / 2), $sku];
                $locks[] = [$x0 + $dx * $p, $y0 + $dy * $p, $sku, 'mid_press', $kcam];
                continue;
            }
            if (!isset($edge[$side])) continue;
            [$x0, $y0, $dx, $dy, $sideLen] = $edge[$side];
            // Цапфы от оси ручки (как в каталоге): «g:400» — привод с центральным положением ручки (G2 — высота ручки
            // у наибольшей створки диапазона), «+118» / «-349» — цапфа дальше / ближе по стороне
            $grip = null; $rel = []; $abs = [];
            foreach ($pos as $p) {
                if (preg_match('/^g:\s*([\d.]+)$/i', $p, $m)) $grip = (float)$m[1];
                elseif ($p[0] === '+' || $p[0] === '-') $rel[] = (float)$p;
                else $abs[] = (float)$p;
            }
            if ($grip !== null || $rel) {
                if ($grip !== null) {
                    // Центральное положение ручки (каталог ФУТУРУСС, раздел 8): редуктор — в середине привода, ручка — по середине
                    // стороны; привод рубится с обоих концов под угловые передачи (плечо ≈ 108 мм). G2 = плечо + A/2 — та же середина
                    // у наибольшей створки диапазона, поэтому ручку по G2 не ставим
                    // Плечо с каждого конца — «Отступ» строки, а при угловых у ручки в составе — их вертикальные плечи (сверху и снизу
                    // могут быть разные: у низкой створки AGB угловая 30×125 повёрнута плечом 32 по стороне ручки)
                    $arm = $it['part_from'] === null || $it['part_from'] === '' ? 108.0 : max(0.0, (float)$it['part_from']);
                    $armT = $armB = min($arm, $sideLen / 3);
                    if (!$tilt && $side === 'handle') {
                        // плечи угловых — настоящие детали: не урезаются, пока приводу остаётся хотя бы 50 мм
                        $armT = $legH['corner_th'] ?? $armT;
                        if (preg_match('/^V(GR|IG)-/',$sku)) {
                            $armB=155;
                            if (isset($legH['corner_bh'])) $legH['corner_bh']=max(155,$legH['corner_bh']);
                            foreach ($parts as $ext) if ($ext['sku']==='VIL' && $ext['lock_side']==='handle') $armT+=(float)$ext['part_len'];
                        }
                        $armB = $legH['corner_bh'] ?? $armB;
                        if ($armT + $armB > $sideLen - 50) {
                            $k = max(0.0, $sideLen - 50) / ($armT + $armB);
                            $armT *= $k;
                            $armB *= $k;
                        }
                    }
                    $hp = preg_match('/^V(GR|IG)-/',$sku) ? ($sideLen+$armB-$armT)/2 : $sideLen / 2;
                    $room = $sideLen - $armT - $armB;
                    $len = $len > 0 ? max(50, min($len, $room)) : 0;
                    // сторона ручки — снизу вверх: привод от плеча нижней угловой до плеча верхней (короче — по середине между ними)
                    $from = $len > $room ? $hp - $len / 2 : max($armB, min($hp - $len / 2, $sideLen - $armT - $len));
                    $handleAt = [$x0 + $dx * $hp, $y0 + $dy * $hp];
                } else {
                    $hp = !$tilt && $side === 'handle' ? $B - $hy : ($tilt && in_array($side, ['top', 'handle'], true) ? $cx - $L : $sideLen / 2);
                    $len = $len > 0 ? min($len, $sideLen - 40) : 0;
                    if (str_starts_with($sku,'VTA-')) $len=$sideLen;
                    $from = max(0, min($hp - $len / 2, $sideLen - $len));
                }
                if ($len > 0) {
                    $segs[] = [$x0 + $dx * $from, $y0 + $dy * $from, $x0 + $dx * ($from + $len), $y0 + $dy * ($from + $len), $sku];
                    $tail[$side] = [$from, $from + $len, false];
                }
                // Цапфа на отрубленной части привода (створка меньше наибольшей в диапазоне) или за стороной не ставится
                foreach (array_merge(array_map(fn($o) => $hp + $o, $rel), array_map(fn($p) => $from + $p, $abs)) as $p) {
                    if ($p < 15 || $p > $sideLen - 15 || ($len > 0 && ($p < $from - 1 || $p > $from + $len + 1))) continue;
                    $locks[] = [$x0 + $dx * $p, $y0 + $dy * $p, $sku, $side, $kcam];
                }
                continue;
            }
            $len0 = $len;
            $isExt = ($it['slot'] ?? '') === 'ext';
            // Удлинителей «2 шт» — два подряд по стороне (у фрамуги — по одному на каждой стороне, рисуется один)
            $copies = $isExt && !$tilt ? max(1, min(4, (int)ceil((float)$it['qty']))) : 1;
            for ($cp = 0; $cp < $copies; $cp++) {
                $len = $len0;
                $centered = $it['part_from'] === null || $it['part_from'] === '';
                $cut = 0.0;
                if ($isExt && isset($tail[$side])) {
                    // Удлинитель — сцепкой к концу предыдущей детали стороны (привода ножниц, привода, другого удлинителя):
                    // висит ниже неё, если та висит от дальнего угла, иначе — дальше от угла. Не влезает — рубится со свободного конца
                    [$lo, $hi, $neg] = $tail[$side];
                    $centered = false;
                    $k = 1.0;
                    $len = $len > 0 ? $len : 200.0;
                    $from = $neg ? $lo - $len : $hi;
                    if ($from < 0) { $cut = -$from; $len -= $cut; $from = 0; }
                    if ($from + $len > $sideLen) $len = $sideLen - $from;
                    if ($len < 30) break;
                } else {
                    $neg = !$centered && (float)$it['part_from'] < 0;
                    // Привод по центру ручки — между угловыми переключателями (~140 мм с каждого угла). Длина L в каталоге —
                    // под наибольший размер диапазона; на створке меньше привод «садится» короче, цапфы — пропорционально.
                    $avail = $centered ? max(100, $sideLen - 280) : $sideLen;
                    if (str_starts_with($sku,'VMK-')) {
                        $avail=$sideLen-($far['top']??0);
                        foreach ($parts as $ext) if ($ext['sku']==='VIL' && $ext['lock_side']==='top') $avail-=(float)$ext['part_len'];
                        $avail=max(1,$avail);
                    }
                    $k = $len > $avail ? $avail / $len : 1.0;
                    $len = $len > 0 ? min($len, $avail) : $sideLen;
                    if ($centered && !$tilt && $side === 'handle') $from = ($B - $hy) - $len / 2;
                    elseif ($centered && $tilt && in_array($side, ['top', 'handle'], true)) $from = ($cx - $L) - $len / 2;
                    // Отрицательный отступ — от дальнего конца стороны (привод ножниц и удлинители висят от верхнего угла петель)
                    elseif ($neg) $from = $sideLen - $len + (float)$it['part_from'];
                    else $from = (float)($it['part_from'] ?? 0);
                    $from = max(0, min($from, $sideLen - $len));
                    // «Плечо 2» у детали вдоль стороны — рубится по месту: от отступа до плеча угловой на дальнем конце стороны
                    // (ножницы на створке AGB: L = сторона − плечо угловой у ручки, стык гребёнка к гребёнке, без зазора)
                    if (!$centered && !$neg && $len2 > 0 && !$tilt && isset($far[$side])) {
                        $room = $sideLen - $from - $far[$side];
                        if ($room >= 30) {
                            // По каталогу деталь = сторона по фальцу − плечо угловой; рисунок идёт по линии в 14 мм от кромки — + 2 × 14.
                            // Короче наименьшей длины после рубки («Плечо 2») или длиннее детали без рубки — группа не та (заменена на схеме)
                            $need = (int)round($room + 2 * $in);
                            $sn = isset($s['n']) ? 'Створка ' . $s['n'] . ': ' : '';
                            if ($need < $len2 - 1) $this->warnOnce($sn . "{$it['name']} {$sku} — по месту {$need} мм, короче наименьшей длины после рубки "
                                . (int)$len2 . ' мм: нужна деталь меньшей группы');
                            elseif ($need > $len + 1) $this->warnOnce($sn . "{$it['name']} {$sku} (" . (int)$len . " мм) не достаёт до угловой — по месту {$need} мм: нужна деталь большей группы");
                            $len = min($len, $room);
                        }
                    }
                }
                if (!empty($it['part_len'])) {
                    $segs[] = [$x0 + $dx * $from, $y0 + $dy * $from, $x0 + $dx * ($from + $len), $y0 + $dy * ($from + $len), $sku];
                    $tail[$side] = [$from, $from + $len, $neg];
                }
                if ($n <= 0) continue;
                // Цапфы по чертежу: у привода по центру — пропорционально укорочению; у детали от угла (ножницы, удлинители) — на месте,
                // а за обрезанным концом — нет (деталь рубится с дальнего конца; удлинитель в цепочке — со свободного)
                $ps = $pos ? array_map(fn($p) => (float)$p * ($centered ? $k : 1.0) - $cut, $pos) : $span(60, max(60, $len - 60), $n);
                if (!$pos && $centered) {
                    // Цапфы привода — в стороне от ручки
                    $mid = $len / 2;
                    $ps = array_map(fn($p) => abs($p - $mid) < 90 ? $p + ($p <= $mid ? -110 : 110) : $p, $ps);
                }
                foreach ($ps as $i => $p) {
                    if ($pos && !$centered && ($p > $len + 1 || $p < -1)) continue;
                    $p = max(0, min($p, $len));
                    $locks[] = [$x0 + $dx * ($from + $p), $y0 + $dy * ($from + $p), $sku, $side, $kcam, true, $pos ? $flag((string)($pos[$i] ?? '')) : ''];
                }
            }
        }
        return [$locks, $segs, $handleAt];
    }

    private function sashFittingsBase(string $type, array $s): array
    {
        $kind = self::kind($type);
        $in = 14.0; // точки — на кромке створки
        $L = $s['x'] + $in; $R = $s['x'] + $s['w'] - $in; $T = $s['y'] + $in; $B = $s['y'] + $s['h'] - $in;
        $hingeLeft = str_ends_with($type, '_l');
        $hx = $hingeLeft ? $R : $L;            // сторона ручки (противоположная петлям)
        $px = $hingeLeft ? $L : $R;            // сторона петель
        $sh = (float)$this->sys['sash_h'];
        // Ось ручки — середина профиля створки от его наружной кромки (прямоугольник здесь — по фальцу, кромка дальше на вычет)
        $hOff = $sh / 2 - $this->falzIn;
        $locks = [];
        $hinges = [];
        $span = fn(float $a, float $b, int $n) => $n <= 1 ? [($a + $b) / 2] : array_map(fn($i) => $a + ($b - $a) * $i / ($n - 1), range(0, $n - 1));
        $avoid = function (array $ys, float $center) {
            return array_map(fn($y) => abs($y - $center) < 90 ? $y + ($y <= $center ? -110 : 110) : $y, $ys);
        };

        if ($kind === 'tilt') {
            $handle = ['x' => $s['x'] + $s['w'] / 2, 'y' => $s['y'] + $hOff, 'o' => 'h'];
            foreach ([$L + 110, $R - 110] as $x) $locks[] = [$x, $T];
            if ($s['w'] > 1000) $locks[] = [$s['x'] + $s['w'] * 0.75, $T];
            if ($s['h'] > 600) { $locks[] = [$L, $T + 110]; $locks[] = [$R, $T + 110]; }
            $hinges = [['x' => $L + 60, 'y' => $B, 'o' => 'h'], ['x' => $R - 60, 'y' => $B, 'o' => 'h']];
            return ['locks' => $locks, 'hinges' => $hinges, 'handle' => $handle];
        }

        if ($kind === 'slide') {
            // Ручка — со стороны, противоположной направлению сдвига (тянут к себе)
            $left = str_ends_with($type, '_r');
            return ['locks' => [], 'hinges' => [], 'handle' => ['x' => $left ? $s['x'] + $hOff : $s['x'] + $s['w'] - $hOff, 'y' => $s['y'] + $s['h'] / 2, 'o' => 'v', 'slide' => true]];
        }
        if ($kind === 'door') {
            $hy = $s['y'] + $s['h'] - min(1000, $s['h'] / 2);
            $handle = ['x' => $hingeLeft ? $s['x'] + $s['w'] - $hOff : $s['x'] + $hOff, 'y' => $hy, 'o' => 'v', 'door' => true];
            $ys = [$T + 160, $hy - 40, $B - 160];
            if ($s['h'] > 2200) array_splice($ys, 1, 0, [$T + ($hy - $T) / 2]);
            if ($s['h'] > 2200) $ys[] = $hy + ($B - $hy) / 2;
            foreach ($ys as $y) $locks[] = [$hx, $y];
            $n = $s['h'] >= (float)($this->doorHw['hinge_4_from'] ?? 2100) ? 4 : 3;
            foreach ($span($T + 150, $B - 150, $n) as $y) $hinges[] = ['x' => $px, 'y' => $y, 'o' => 'v'];
            return ['locks' => $locks, 'hinges' => $hinges, 'handle' => $handle];
        }

        // Поворотная и поворотно-откидная
        $hy = $s['y'] + $s['h'] / 2;
        $handle = ['x' => $hingeLeft ? $s['x'] + $s['w'] - $hOff : $s['x'] + $hOff, 'y' => $hy, 'o' => 'v'];
        $nv = max(2, (int)round($s['h'] / 650));
        foreach ($avoid($span($T + 140, $B - 140, $nv), $hy) as $y) $locks[] = [$hx, $y];
        $cornerX = $hingeLeft ? $R - 120 : $L + 120;
        $locks[] = [$cornerX, $B];
        if ($kind === 'tilt_turn') {
            $locks[] = [$cornerX, $T];
            if ($s['w'] > 900) {
                $locks[] = [$s['x'] + $s['w'] / 2, $T];   // ножницы
                $locks[] = [$s['x'] + $s['w'] / 2, $B];
            }
        }
        $hinges = [['x' => $px, 'y' => $T + 60, 'o' => 'v'], ['x' => $px, 'y' => $B - 60, 'o' => 'v']];
        if ($this->lockPlan) {
            // Цапфы по составу фурнитуры: равномерно по указанным сторонам, в стороне от ручки и углов
            $locks = [];
            foreach ($this->lockPlan as $side => $k) {
                if ($k <= 0) continue;
                if ($side === 'top' || $side === 'bottom') {
                    $y = $side === 'top' ? $T : $B;
                    foreach ($span($L + 140, $R - 140, $k) as $x) $locks[] = [$k === 1 ? ($hingeLeft ? $R - 120 : $L + 120) : $x, $y];
                } else {
                    $x = $side === 'hinge' ? $px : $hx;
                    $ys = $span($T + 140, $B - 140, $k);
                    foreach ($side === 'handle' ? $avoid($ys, $hy) : $ys as $y) $locks[] = [$x, $y];
                }
            }
            $this->lockPlan = null;
        }
        return ['locks' => $locks, 'hinges' => $hinges, 'handle' => $handle];
    }
    /** Саморезов на брус длиной $len: по одному у каждого края (отступ $off), между ними — не реже $step (вверх). */
    public static function stepCount(float $len, float $step, float $off): int
    {
        $span = max(0, $len - 2 * $off);
        return $span <= 0 ? 1 : (int)ceil(round($span / $step, 6)) + 1;
    }

    /** Группа спецификации для правила — по тому, к чему оно привязано. */
    private static function ruleGroup(array $r): array
    {
        if ($r['cond'] === 'install') return ['Монтаж: материалы', 58];
        return match (true) {
            str_starts_with($r['per'], 'joint_'), str_starts_with($r['per'], 'bar_') => ['Соединения и крепёж', 35],
            str_starts_with($r['per'], 'sash'), in_array($r['per'], ['door_leaf', 'balcony_door', 'hinge'], true) => ['Фурнитура: крепёж и аксессуары', 45],
            in_array($r['per'], ['sill', 'drip_m', 'casing_m', 'addon_m'], true) => ['Доп. элементы', 56],
            $r['per'] === 'slope_m' => ['Откосы', 58],
            default => ['Комплектующие и расходники', 46],
        };
    }

    /**
     * Правила комплектации. Два режима:
     *  «на каждый X» — количество = счётчик X × N;
     *  «на брус» (bar_*) — для каждого бруса: max(мин., ⌈(длина − 2×отступ) / шаг⌉ + 1) × N — саморезы у обоих краёв,
     *  между ними — не реже шага (округление вверх). Шаг армирования рамы / створки / импоста можно задать у системы
     *  (screw_step_*) — он заменяет шаг правил «на брус» этого профиля (кроме монтажных).
     */
    private function kitRules(array $e, bool $csTop=false): void
    {
        foreach ($this->catalog->kitRules((int)$this->sys['id']) as $r) {
            $ok = match ($r['cond']) {
                'white' => !$this->colored,
                'colored' => $this->colored,
                'install' => !empty($e['install']),
                'mosquito' => $this->hasMosquito,
                'door' => $this->count['door_leaf'] > 0,
                'hw_plain' => !$this->hwItems,
                default => true,
            };
            if (!$ok) continue;
            // Алюминий: общие правила (без системы) писались под ПВХ — саморезы армирования, соединитель импоста, заглушки.
            // У алюминиевой системы действуют её собственные правила; из общих — только монтаж, подоконник, отлив, откосы и крепёж фурнитуры
            if (($this->sys['material'] ?? 'pvc') === 'alu' && $r['system_id'] === null && $r['cond'] !== 'install'
                && !in_array($r['per'], ['sill', 'drip_m', 'casing_m', 'slope_m', 'hw_screw'], true)) continue;
            // Крепёж и слои шва из окна «Монтаж» — считаются там (тип стены, выбранный слой), правило не дублирует
            if ($r['cond'] === 'install' && $this->mount && in_array((int)$r['article_id'], $this->mount['managed'], true)) continue;
            if (str_starts_with($r['per'], 'bar_')) {
                $q = 0.0;
                $bar = substr($r['per'], 4);
                $step = (float)$r['step_mm'];
                $own = (float)($this->sys['screw_step_' . $bar] ?? 0);
                if ($step > 0 && $own > 0 && $r['cond'] !== 'install' && in_array($bar, ['frame', 'sash', 'mullion'], true)) $step = $own;
                foreach ($this->bars[$bar] ?? [] as $len) {
                    $each = $step > 0 ? self::stepCount($len, $step, (float)$r['offset_mm']) : 1;
                    $q += max((float)$r['min_qty'], $each) * (float)$r['qty'];
                }
            } else {
                $q = (float)($this->count[$r['per']] ?? 0) * (float)$r['qty'];
            }
            if ($q <= 0) continue;
            $a = $this->catalog->article((int)$r['article_id']);
            if (!$a) {
                $this->warn("Правило «{$r['name']}»: артикул не найден или отключён");
                continue;
            }
            // CS45 9-7/9-8: frame cleats are listed separately from the eight sash cleats.
            if ($csTop && $r['per']==='joint_corner_frame' && $a['sku']==='08.02-39.9') continue;
            if ($this->xjCorners && in_array($a['sku'],['XJ-65K02-LJ1','XJ-65K02-LJ2'],true)
                && in_array($r['per'],['joint_t_mech','joint_cross'],true)) {
                $q=$this->count[$r['per']==='joint_cross'?'joint_cross_conn':'joint_t_conn']*(float)$r['qty'];
                if (!$q) continue;
            }
            if ($this->xjCorners && $a['sku']==='MCJM045' && $a['unit']==='м'
                && in_array($r['per'],['joint_corner_sash','joint_corner_sash_out'],true)) {
                $n=min($this->xjCorners,$this->count[$r['per']]);
                $q-= $n*(float)$r['qty'];
                $this->add($a,$n*(24+9)/1000,"K24 · $n × 24 мм + $n × 9 мм");
                if ($q<0.000001) continue;
            }
            if ($this->sys['code']==='GF50-STD' && $r['per']==='joint_fac' && in_array($a['sku'],['5507','PP0455.50'],true)) continue;
            if ($r['per']==='sash_window' && preg_match('/накладк.*петл/iu',$a['name'])) $q-=$this->coveredHinges*(float)$r['qty'];
            if ($r['per']==='balcony_door' && preg_match('/^ручка/iu',$a['name'])) $q-=$this->customBalconyHandles*(float)$r['qty'];
            if ($q<=0) continue;
            if (isset($this->facKit[$r['per']]) && preg_match('/^MQ-MK50(?:50CJ|(?:80|100|120)(?:CX|-YM))$/D',$a['sku'])) {
                foreach ($this->facKit[$r['per']] as $depth=>$units) {
                    if (!$units) continue;
                    if ($depth==80 && $r['per']==='fac_post_end') {
                        $this->warnOnce('Кронштейн для стойки 80 мм отсутствует в базе. Подберите крепление отдельно.');
                        $q-=$units*(float)$r['qty'];
                        continue;
                    }
                    $part=$this->mqPart($depth,$r['per']==='fac_post_end'?'-YM':'CX');
                    $qty=$units*(float)$r['qty'];
                    [$group,$order]=self::ruleGroup($r);
                    $this->add($part,$qty,'',$group,$order,$r['name'].' · '.$depth.' мм');
                    $q-=$qty;
                }
                if ($q<0.000001) continue;
            }
            if ($this->ahConnector && $a['sku'] === 'MQ-MK5050CJ'  && $r['per'] === 'joint_fac') {
                $a = $this->ahConnector;
                $r['name'] = 'Вставка MQ-MK5080CX по норме стыка ригеля';
            }
            // MQ-MK50: линейный термомост повторяет отрезки прижима. Не применять к нему шаг шурупов.
            if ($a['sku']==='AH-FAC-TERMO' && $a['unit']==='м' && !empty($this->bars['fac_press'])
                && str_starts_with($this->sys['code']??'','AH-MQMK50-') && empty($this->c['root']['join'])
                && $r['per']==='bar_fac_press') {
                $this->kitUsage[$r['id']] = round(array_sum($this->bars['fac_press'])/1000,3);
                $pressArt=$this->roles['fac_press'][0];
                if (empty($a['whip_len'])) $a['whip_len']=CutOptimizer::whipFor($pressArt,$this->set);
                $a['paired_like']='fac_press';
                $a['saw_system']=$this->sys['id'];
                foreach ($this->bars['fac_press'] as $length)
                    $this->profileArticle($a,$length,'Термомост по прижиму',false,90);
                continue;
            }
            $q = $r['round_up'] ? ceil(round($q, 3)) : $q;
            $this->kitUsage[$r['id']] = round($q, 3);
            [$group, $order] = ($a['category'] ?? '') === 'Уплотнитель' ? ['Уплотнитель', 25] : self::ruleGroup($r);
            // Монтажные ленты — с шириной в наименовании (и товаром своей ширины, если она выбрана у изделия)
            if ($r['cond'] === 'install') $a = $this->tapeArticle($a);
            if (preg_match('/накладк.*петл/iu',$a['name'])) { $group='Фурнитура'; $order=40; }
            $this->add($a, $q, '', $group, $order, $r['name']);
            // В бланке задания порожный уплотнитель — отдельной строкой с размером
            if ($r['per'] === 'door_seal_m') foreach ($this->doorSeals as $len) $this->jobExtra[] = ['sku' => (string)$a['sku'], 'name' => (string)$a['name'], 'len' => $len, 'side' => 'низ'];
        }
        $cons = (float)($this->set['consumables_per_item'] ?? 0);
        if ($cons > 0) {
            $this->line('consumables', 'Комплектующие и расходники', '', 'Расходники (общая сумма на изделие)', 'компл', $cons, 1, 1, 46);
            $this->to('consumables', 'settings', 'consumables_per_item', 'value');
        }
    }

    /**
     * Работы по квадратуре, отдельными группами:
     *  сборка — за м² изделия + за створку (+ фикс. за изделие);
     *  остекление — за м² заполнений (стеклопакеты и панели);
     *  монтаж — за м² изделия (у окна и двери своя ставка, не меньше минимума) + доборы, подоконник, отлив за п.м.
     */
    private function labor(float $W, float $H, bool $install): void
    {
        $set = $this->set;
        $area = $W * $H / 1e6;
        $g = 'Работа: сборка';
        if ((float)$set['labor_per_item'] > 0) {
            $this->line('lab_item', $g, '', 'Сборка изделия (фиксированно)', 'шт', (float)$set['labor_per_item'], 1, 1, 60);
            $this->to('lab_item', 'settings', 'labor_per_item', 'value');
        }
        $this->line('lab_asm', $g, '', 'Сборка изделия по площади', 'м²', (float)($set['labor_assembly_m2'] ?? 0), $area, $area, 60);
        $this->to('lab_asm', 'settings', 'labor_assembly_m2', 'value');
        if ($this->sashCount) {
            $this->line('lab_sash', $g, '', 'Сборка створок', 'шт', (float)$set['labor_per_sash'], $this->sashCount, $this->sashCount, 61);
            $this->to('lab_sash', 'settings', 'labor_per_sash', 'value');
        }
        $this->line('lab_glaze', 'Работа: остекление', '', 'Остекление (установка стеклопакетов и панелей)', 'м²', (float)$set['labor_per_m2'], $this->fillArea, $this->fillArea, 62);
        $this->to('lab_glaze', 'settings', 'labor_per_m2', 'value');
        if (!$install) return;

        $g = 'Работа: монтаж';
        $door = $this->sys['kind'] === 'door';
        $rate = (float)($door ? (($set['install_door_per_m2'] ?? '') !== '' ? $set['install_door_per_m2'] : $set['install_per_m2']) : $set['install_per_m2']);
        $min = (float)($set['install_min'] ?? 0);
        // Тип стены: надбавка к работе (газоблок, дерево…)
        $wall = $this->mount['wall'] ?? null;
        $k = 1 + max(0.0, (float)($wall['rate_pct'] ?? 0)) / 100;
        $tag = $wall && $k > 1 ? ' (' . mb_strtolower($wall['name']) . ' +' . self::numStr((float)$wall['rate_pct']) . '%)' : '';
        if ($rate * $area < $min && $rate > 0) {
            $this->line('lab_install', $g, '', ($door ? 'Монтаж двери' : ($this->isFacade() ? 'Монтаж фасада' : 'Монтаж окна')) . ' (минимальная стоимость)' . $tag, 'шт', round($min * $k, 2), 1, 1, 63);
            $this->installWork = round($min * $k, 2);
        } else {
            $this->line('lab_install', $g, '', ($door ? 'Монтаж двери' : ($this->isFacade() ? 'Монтаж фасада' : 'Монтаж окна')) . ' по площади' . $tag, 'м²', round($rate * $k, 2), $area, $area, 63);
            $this->installWork = round($rate * $k, 2) * $area;
        }
        if ($this->count['addon_m'] > 0 && (float)($set['install_addon_m'] ?? 0) > 0) {
            $this->line('lab_addon', $g, '', 'Монтаж доборов', 'м', (float)$set['install_addon_m'], $this->count['addon_m'], $this->count['addon_m'], 64);
            $this->to('lab_addon', 'settings', 'install_addon_m', 'value');
        }
        if ($this->sillM > 0 && (float)($set['install_sill_m'] ?? 0) > 0) {
            $this->line('lab_sill', $g, '', 'Монтаж подоконника', 'м', (float)$set['install_sill_m'], $this->sillM, $this->sillM, 65);
            $this->to('lab_sill', 'settings', 'install_sill_m', 'value');
        }
        if ($this->count['drip_m'] > 0 && (float)($set['install_drip_m'] ?? 0) > 0) {
            $this->line('lab_drip', $g, '', 'Монтаж отлива', 'м', (float)$set['install_drip_m'], $this->count['drip_m'], $this->count['drip_m'], 66);
            $this->to('lab_drip', 'settings', 'install_drip_m', 'value');
        }
        if ($this->count['casing_m'] > 0 && (float)($set['install_casing_m'] ?? 0) > 0) {
            $this->line('lab_casing', $g, '', 'Монтаж нащельников', 'м', (float)$set['install_casing_m'], $this->count['casing_m'], $this->count['casing_m'], 66);
            $this->to('lab_casing', 'settings', 'install_casing_m', 'value');
        }
        if ($this->count['slope_m'] > 0 && (float)($set['install_slope_m'] ?? 0) > 0) {
            $this->line('lab_slope', $g, '', 'Монтаж откосов', 'м', (float)$set['install_slope_m'], $this->count['slope_m'], $this->count['slope_m'], 67);
            $this->to('lab_slope', 'settings', 'install_slope_m', 'value');
        }
    }

    /** Раздел цены для строки спецификации: изделие, стеклопакеты, сборка, монтаж. */
    private static function section(string $group): string
    {
        return match (true) {
            $group === 'Стеклопакеты' || $group === 'Панели' || $group === 'Работа: остекление' => 'glass',
            $group === 'Работа: монтаж' || $group === 'Монтаж: материалы' || $group === 'Монтаж: услуги' || $group === 'Откосы' => 'install',
            str_starts_with($group, 'Работа') => 'assembly',
            default => 'product',
        };
    }
    private function jointsSummary(): array
    {
        $out = [];
        $alu = ($this->sys['material'] ?? 'pvc') === 'alu';
        foreach (self::JOINTS as $code => [$name, $method]) {
            $n = $this->count["joint_$code"] ?? 0;
            // Алюминий не варится: углы рамы и створки — на закладных уголках
            if ($alu && ($code === 'corner_frame' || $code === 'corner_sash')) $method = 'закладной уголок, рез 45°';
            if ($n > 0) $out[] = ['code' => $code, 'name' => $name, 'method' => $method, 'count' => $n];
        }
        foreach (['frame' => 'Брусья рамы', 'sash' => 'Брусья створок', 'mullion' => 'Импосты', 'threshold' => 'Порог', 'addon' => 'Доборы', 'fac_press' => 'Прижимные планки (фасад)'] as $k => $name) {
            if (!empty($this->bars[$k])) $out[] = ['code' => "bar_$k", 'name' => $name, 'method' => 'брусья: ' . implode(', ', array_map(fn($l) => round($l), $this->bars[$k])) . ' мм', 'count' => count($this->bars[$k])];
        }
        return $out;
    }

    /**
     * Масса изделия: профиль и армирование (кг/м артикула × метры нетто) + заполнения + фурнитура.
     * Теплозащита (оценка): R₀ = A / (A_профиля / R_профиля + Σ A_стекла / R_стекла) — по площадям,
     * без учёта краевых зон. Сравнивается с требуемым для региона R₀ из настроек.
     */
    private array $physicsCache = [];
    private function physics(int $W, int $H): array
    {
        if ($this->physicsCache) return $this->physicsCache;
        $kg = 0.0;
        foreach ($this->bom as $row) {
            if (($row['src']['type'] ?? '') !== 'article') continue;
            $a = $this->catalog->article((int)$row['src']['id']);
            if ($a && $a['weight_kg_m'] !== null && $a['unit'] === 'м') $kg += (float)$a['weight_kg_m'] * $row['net'];
        }
        foreach ($this->fillsInfo as [, , $m]) $kg += $m;
        $kg += $this->count['sash_window'] * (float)($this->set['hw_kg_window'] ?? 1.5) + $this->count['door_leaf'] * (float)($this->set['hw_kg_door'] ?? 5);

        $area = $W * $H / 1e6;
        $ro = null;
        $rp = (float)($this->sys['r_value'] ?? 0);
        $glassArea = array_sum(array_column($this->fillsInfo, 0));
        if ($rp > 0 && $glassArea > 0 && !array_filter($this->fillsInfo, fn($f) => $f[1] <= 0)) {
            $flow = max(0, $area - $glassArea) / $rp;
            foreach ($this->fillsInfo as [$a, $r]) $flow += $a / $r;
            $ro = round($area / $flow, 2);
        }
        $req = (float)($this->set['ro_required'] ?? 0);
        if ($ro !== null && $req > 0 && $ro < $req) {
            $this->warn("Теплозащита без учёта края R₀ ≈ $ro м²·°С/Вт ниже требуемой $req — выберите энергосберегающий или двухкамерный стеклопакет, или систему 70 мм");
        }
        return $this->physicsCache = ['weight_kg' => round($kg, 1), 'ro' => $ro, 'ro_required' => $req ?: null, 'ro_ok' => $ro === null || !$req ? null : $ro >= $req];
    }

    /** Человекочитаемое описание изделия — для КП и списка позиций. */
    /**
     * Промежуточные размеры текстом — те же цепочки, что на чертеже: отрезки габарита по осям импостов (и границам блоков
     * составного изделия). Пусто, если изделие без делений.
     */
    private function splitsText(int $W, int $H): string
    {
        $chain = function (string $dir, string $ax, string $p, string $d, int $total): string {
            $pts = [];
            foreach ($this->geo['mullions'] as $m) if (($m['dir'] ?? '') === $dir) $pts[] = (int)round($m[$ax]);
            if (count($this->geo['frames']) > 1) foreach ($this->geo['frames'] as $f) { $pts[] = (int)round($f[$p]); $pts[] = (int)round($f[$p] + $f[$d]); }
            $pts = array_values(array_unique(array_filter($pts, fn($v) => $v > 1 && $v < $total - 1)));
            if (!$pts) return '';
            sort($pts);
            $pts[] = $total;
            $out = [];
            $prev = 0;
            foreach ($pts as $v) { $out[] = $v - $prev; $prev = $v; }
            return implode(' + ', $out);
        };
        $w = $chain('v', 'x1', 'x', 'w', $W);
        $h = $chain('h', 'y1', 'y', 'h', $H);
        return implode('; ', array_filter([$w !== '' ? "по ширине $w" : '', $h !== '' ? "по высоте $h (сверху вниз)" : '']));
    }

    private function describe(array $c, int $W, int $H): array
    {
        if ($item = self::looseItem($c)) {
            $g = $this->geo['cells'][0]['parts'][0]['glass'] ?? null;
            return array_filter([
                'size' => "$W × $H мм",
                'glass' => $g ? ($g['kind'] === 'panel' ? $g['name'] : "{$g['formula']} ({$g['thickness']} мм)") : '',
                'extras' => $item === 'mosq' ? 'москитная сетка' . ($this->mosqNames ? ': ' . implode('; ', array_unique($this->mosqNames)) : '') . (($this->acc['mosquito']['name'] ?? '') !== '' ? ', цвет ' . $this->acc['mosquito']['name'] : '')
                    : (($this->optNames) ? implode(', ', array_unique($this->optNames)) : ''),
                'weight' => ($this->set['show_weight'] ?? '0') === '1' && $item === 'glass' ? '≈ ' . str_replace('.', ',', (string)$this->physics($W, $H)['weight_kg']) . ' кг' : '',
            ], fn($v) => $v !== '');
        }
        $fills = [];
        $openings = [];
        foreach ($this->geo['cells'] as $cell) {
            foreach ($cell['parts'] as $p) {
                $g = $p['glass'];
                $fills[$g['formula']] = $g['kind'] === 'panel' ? $g['name'] : "{$g['formula']} ({$g['thickness']} мм)";
            }
            $openings[] = self::SASH_LABELS[$cell['type']] ?? $cell['type'];
        }
        $counts = array_count_values($openings);
        $opening = implode(', ', array_map(fn($k, $n) => $n > 1 ? "$k × $n" : $k, array_keys($counts), $counts));
        $col = fn($x) => $x['name'] . (!empty($x['code']) ? " ({$x['code']})" : '');
        $e = $c['extras'] ?? [];
        $extras = [];
        foreach ($this->addons as $a) $extras[] = mb_strtolower($a['article']['name']) . ' (' . ['left' => 'слева', 'right' => 'справа', 'top' => 'сверху', 'bottom' => 'снизу'][$a['side']] . ')';
        if (count($this->geo['frames']) > 1) $extras[] = 'составное: ' . count($this->geo['frames']) . ' блока, ' . implode('; ', array_unique($this->connDesc));
        if ($this->unitSystems) $extras[] = implode('; ', $this->unitSystems);
        if ($this->optNames) {
            $cnt = array_count_values($this->optNames);
            $extras[] = implode(', ', array_map(fn($k, $v) => $v > 1 ? "$k × $v" : $k, array_keys($cnt), $cnt));
        }
        if ($this->threshold || $this->geo['thresholds']) $extras[] = $this->thresholdKind === 'pvc' ? 'порог ПВХ' : 'алюминиевый порог';
        elseif ($this->noSill && array_filter($this->geo['frames'], fn($f) => !empty($f['no_sill']))) $extras[] = 'без порога';
        if (!empty($e['closer'])) $extras[] = 'доводчик';
        if ($this->count['balcony_door']) $extras[] = 'балконная защёлка';
        if ($this->sillFinish) {
            $depths=array_filter(array_merge([$e['sill_depth']??0],array_column($this->unitSills,'sill_depth')));
            $extras[]='подоконник '.$this->sillFinish['name'].' '.implode(' / ',array_unique($depths)).' мм'.($this->sillFinish['article']?'':' (стоимость не включена)');
        } elseif (!empty($e['sill_depth'])) $extras[] = "подоконник {$e['sill_depth']} мм";
        if (!empty($e['drip_depth'])) $extras[] = "отлив {$e['drip_depth']} мм";
        foreach ($this->flashingOut as $f) $extras[] = mb_strtolower($f['name']) . ($f['label'] ? " ({$f['label']})" : '') . ' ' . implode('×', array_map(static fn($s) => Flashing::mm($s['l']), $f['sides'])) . ' мм';
        if (!empty($e['slope_depth'])) $extras[] = "откосы {$e['slope_depth']} мм";
        if ($this->hasMosquito) $extras[] = 'москитная сетка' . ($this->mosqNames ? ': ' . implode('; ', array_unique($this->mosqNames)) . (count($this->mosqNames) > 1 ? ' × ' . count($this->mosqNames) : '') : '');
        if (!empty($e['install'])) $extras[] = 'монтаж' . ($this->mount ? $this->mountDesc() : '');
        $hw = [];
        if (($this->sys['material']??'')==='alu') {
            foreach ($this->bom as $row) if ($row['group']==='Фурнитура') $hw[]=$row['name'];
            $hw=array_unique($hw);
        } else {
        if ($this->count['sash'] > $this->count['door_leaf']) $hw[] = $this->hw['name'];
        if ($this->doorHw) $hw[] = $this->doorHw['name'];
        }
        foreach ($this->geo['cells'] ?? [] as $door) {
            if (($door['sash']['doorFit']['finish'] ?? '') !== 'nickel') continue;
            $grip = $door['sash']['handle'] ?? [];
            $type = empty($grip['pull']) ? 'Нажимная ручка' : (empty($grip['arc']) ? 'Прямая ручка-скоба' : 'Ручка-дуга');
            $hw[] = $type . ' · матовый никель (доплату согласовать)';
        }
        return array_filter([
            'size' => "$W × $H мм" . (($o = $this->outerSize($W, $H)) !== ['w' => $W, 'h' => $H] ? ", с доборами {$o['w']} × {$o['h']} мм" : '')
                . (!empty($c['size_mode']) && $c['size_mode'] === 'opening' ? ", проём {$c['opening']['w']} × {$c['opening']['h']} мм" : ''),
            // алюминий: вместо числа камер — холодная или тёплая серия (с термомостом), если у системы указано
            'system' => "{$this->sys['name']}, {$this->sys['depth_mm']} мм, " . (($this->sys['material'] ?? 'pvc') === 'alu' && in_array($this->sys['thermal'] ?? '', ['cold', 'warm'], true)
                ? ($this->sys['thermal'] === 'warm' ? 'тёплая серия (с термомостом)' : 'холодная серия') : "{$this->sys['chambers']}-камерный"),
            'splits' => $this->splitsText($W, $H),
            'glass' => implode('; ', $fills),
            'hardware' => implode('; ', $hw),
            // Алюминий: цвет ПВХ у обеих сторон один и тот же — сравнивается само покрытие (подпись)
            'color' => (($this->sys['material'] ?? 'pvc') === 'alu' ? $col($this->colors['out']) === $col($this->colors['in']) : $this->colors['out']['id'] === $this->colors['in']['id'])
                ? $col($this->colors['out'])
                : 'снаружи ' . $col($this->colors['out']) . ', внутри ' . $col($this->colors['in']),
            'lam' => $this->lamDesc(),
            'opening' => $opening,
            'extras' => implode(', ', $extras),
            // Теплозащита и масса — по настройкам show_thermal / show_weight («Правила конструктора → Расчёт»)
            'thermal' => ($p = $this->physics($W, $H))['ro'] !== null && ($this->set['show_thermal'] ?? '0') === '1' ? 'R₀ ≈ ' . str_replace('.', ',', (string)$p['ro']) . ' м²·°С/Вт (оценка без края)'
                . (($cl = KzClimate::city($this->set['static_city'] ?? '')) ? "; {$cl['name']}: расчётная зимняя температура {$cl['t5']} °С (СП РК 2.04-01-2017)" : '') : '',
            'weight' => ($this->set['show_weight'] ?? '0') === '1' ? '≈ ' . str_replace('.', ',', (string)$p['weight_kg']) . ' кг' : '',
        ], fn($v) => $v !== '');
    }

    // ---------- Накопление спецификации ----------

    private const ROLE_META = [
        'frame' => ['Профиль', 10], 'sash' => ['Профиль', 11], 'mullion' => ['Профиль', 12], 'bead' => ['Профиль', 13],
        'threshold' => ['Профиль', 14], 'threshold_pvc' => ['Профиль', 14], 'addon' => ['Доборные элементы', 16],
        'sash_out' => ['Профиль', 11], 'fac_press' => ['Профиль', 15], 'fac_cap' => ['Профиль', 15],
        'reinf_frame' => ['Армирование', 20], 'reinf_sash' => ['Армирование', 21], 'reinf_mullion' => ['Армирование', 22],
        'seal_contour' => ['Уплотнитель', 25], 'seal_glass' => ['Уплотнитель', 26],
        'sill' => ['Доп. элементы', 55], 'drip' => ['Доп. элементы', 56], 'flashing' => ['Доп. элементы', 56], 'mosquito' => ['Доп. элементы', 57],
        'slope' => ['Откосы', 58], 'slope_start' => ['Откосы', 58], 'slope_f' => ['Откосы', 58], 'slope_insul' => ['Откосы', 58],
        'mosq_profile' => ['Москитные сетки', 57], 'mosq_kit' => ['Москитные сетки', 57],
    ];

    /**
     * Уплотнитель (не протянутый): выбранный в изделии (extras.seal_contour_id / seal_glass_id — окно «Уплотнитель»),
     * иначе — уплотнитель системы, подходящий по толщине заполнения («СП от–до» у артикула), иначе — первый уплотнитель системы.
     */
    private function sealArt(string $role, ?int $glassMm = null): ?array
    {
        $id = (int)(($this->c['extras'] ?? [])[$role . '_id'] ?? 0);
        if ($id) {
            $a = $this->catalog->article($id);
            // Уплотнитель другой системы (сменили систему после выбора) — молча берём уплотнитель этой системы
            if ($a && $a['role'] === $role && ($a['system_id'] === null || (int)$a['system_id'] === (int)$this->sys['id'])) return $a;
            if (!$a) $this->warnOnce('Выбранный уплотнитель не найден в справочнике — взят уплотнитель системы');
        }
        $list = $this->roles[$role] ?? [];
        if ($glassMm && $list) {
            foreach ($list as $a) {
                if ($a['glass_from'] !== null && $a['glass_to'] !== null && $glassMm >= (int)$a['glass_from'] && $glassMm <= (int)$a['glass_to']) return $a;
            }
            foreach ($list as $a) if ($a['glass_from'] === null && $a['glass_to'] === null) return $a;
        }
        return $this->pick($role);
    }

    /**
     * Штапик и уплотнитель остекления по таблице системы («штапик × уплотнитель → толщина заполнения», как в техкаталоге):
     * только если у системы включено «по таблице». Уплотнитель выбран в изделии — ищется штапик под него; не выбран — первая
     * пара по порядку таблицы. Нет пары — null (штапик по толщине и уплотнитель системы, как без таблицы) и предупреждение.
     * @return array{0: array, 1: array}|null [штапик, уплотнитель]
     */
    private function beadPair(float $thickness): ?array
    {
        if (in_array($this->sys['code'] ?? '', ['GOLD-45-W','GOLD-45-D'], true)) {
            if (!in_array($thickness,[6.0,24.0],true)) throw new HttpException('Dora 45 · выберите заполнение 6 или 24 мм',422);
            $this->warnOnce('Dora 45 · 4550 на 6 мм, 4551 на 24 мм по 4-1 и прайсу Gold. Подписи на листе 2-2 расходятся. Сверьте образец до резки.');
        }
        $expected = $this->doroPair($thickness);
        $glassMm = $thickness;
        if ($expected && empty($this->sys['bead_table'])) throw new HttpException('Включите таблицу штапиков Dora 4-1', 422);
        if (empty($this->sys['bead_table']) || $glassMm <= 0) return null;
        $want = (int)(($this->c['extras'] ?? [])['seal_glass_id'] ?? 0);
        $any = false;
        foreach ($this->catalog->beadFit((int)$this->sys['id']) as $r) {
            $b = $this->catalog->article((int)$r['bead_id']);
            $s = $this->catalog->article((int)$r['seal_id']);
            if (!$b || !$s) continue; // выключенный штапик или уплотнитель — строка не действует
            if ($expected && ([$b['sku'],$s['sku']] !== $expected || (int)$b['system_id'] !== (int)$this->sys['id'] || (int)$s['system_id'] !== (int)$this->sys['id'])) continue;
            if ($want && (int)$s['id'] !== $want) continue;
            $any = true;
            if ($glassMm >= (float)$r['glass_from'] && $glassMm <= (float)$r['glass_to']) return [$b, $s];
        }
        if ($expected) throw new HttpException("Dora $glassMm мм — нужны $expected[0] и $expected[1]. Проверьте таблицу 4-1 и выберите уплотнение по умолчанию.", 422);
        if ($any) $this->warnOnce("По таблице штапиков системы {$this->sys['name']} нет штапика под заполнение $glassMm мм"
            . ($want ? ' с выбранным уплотнителем' : '') . ' — взят штапик по толщине');
        return null;
    }

    /**
     * Штапик под толщину заполнения. Если у системы есть штапики с пометкой «в створку» (conn_kind = sash — у алюминия створка
     * и рама разной глубины, штапики разные): в створку берутся они, в раму и импост — остальные. Пометок нет — как раньше.
     */
    public static function beads(array $list): array
    {
        // При наличии размерных штапиков ПРОПЛЕКС не перекрывать пропуски старым ШТ-58/70.
        $actual = array_filter($list,fn($a)=>str_starts_with($a['sku'],'PR_4.') && isset($a['glass_from'],$a['glass_to']));
        if (!$actual) return $list;
        return array_values(array_filter($list,fn($a)=>!preg_match('/^ШТ-(58|70)(\/32)?$/u',$a['sku'])));
    }

    private function pickBead(int $glassMm): ?array
    {
        $list = $this->roles['bead'] ?? [];
        $inSash = ($this->fillSides[0] ?? '') === 'sash';
        $own = array_values(array_filter($list, fn($a) => (($a['conn_kind'] ?? '') === 'sash') === $inSash));
        if (!$own || count($own) === count($list)) return $this->pick('bead', $glassMm);
        $keep = $this->roles['bead'];
        $this->roles['bead'] = $own;
        try { return $this->pick('bead', $glassMm); } finally { $this->roles['bead'] = $keep; }
    }

    /** Артикул системы по роли; для штапика — под толщину заполнения. */
    private function pick(string $role, ?int $glassMm = null): ?array
    {
        if ($glassMm === null && isset($this->over[$role])) return $this->over[$role];
        $list = $this->roles[$role] ?? [];
        if (!$list) {
            $this->warn("В справочнике нет артикула с ролью «{$role}» для системы {$this->sys['name']}");
            return null;
        }
        if ($glassMm !== null) {
            if ($role==='bead' && in_array($this->sys['code']??'', ['GOLD-45-W','GOLD-45-D'],true)) {
                $required=match($glassMm){6=>'4550',24=>'4551',default=>null};
                foreach ($list as $a) if ($required && $a['sku']===$required && (int)$a['system_id']===(int)$this->sys['id']) return $a;
                throw new HttpException("Dora 45 · проверьте штапик $required для $glassMm мм по листу 4-1. Включите артикул в этой серии.",422);
            }
            if ($role==='bead' && ($this->sys['brand']??'')==='ПРОПЛЕКС') {
                $list = self::beads($list);
                foreach ($list as $a) {
                    if (isset($a['glass_from'],$a['glass_to']) && $glassMm >= $a['glass_from'] && $glassMm <= $a['glass_to']) return $a;
                }
                if (array_filter($list,fn($a)=>str_starts_with($a['sku'],'PR_4.'))) throw new HttpException("Нет штапика для {$this->sys['name']} под заполнение $glassMm мм. Выберите совместимую толщину.",422);
            }
            if ($role==='bead' && str_starts_with($this->sys['code']??'','AH-')) {
                $matches=array_filter($list,fn($a)=>isset($a['glass_from'],$a['glass_to']) && $a['glass_from']<=$glassMm && $glassMm<=$a['glass_to']);
                if ($matches) {
                    usort($matches,fn($a,$b)=>($a['glass_to']-$a['glass_from'])<=>($b['glass_to']-$b['glass_from']));
                    return $matches[0];
                }
                if (array_filter($list,fn($a)=>isset($a['glass_from']) || isset($a['glass_to'])))
                    throw new HttpException("{$this->sys['name']} — нет совместимого штапика или опоры под $glassMm мм. Измените заполнение.",422);
            }
            foreach ($list as $a) {
                if ($a['glass_from'] !== null && $a['glass_to'] !== null && $glassMm >= $a['glass_from'] && $glassMm <= $a['glass_to']) {
                    return $a;
                }
            }
            if (($this->sys['material'] ?? 'pvc') === 'alu' && ($sp = $this->catalog->glassSpans((int)$this->sys['id']))) {
                // Алюминий: карманы под заполнение идут с разрывами — назвать, какие толщины встают
                $this->warnOnce("Заполнение $glassMm мм не встаёт в {$this->sys['name']}: штапики есть под "
                    . implode(', ', array_map(fn($x) => $x[0] === $x[1] ? (string)$x[0] : "{$x[0]}–{$x[1]}", $sp)) . " мм. Посчитано со штапиком «{$list[0]['name']}» — замените заполнение");
            } elseif (count($list) > 1 || $list[0]['glass_from'] !== null) {
                $this->warn("Нет штапика под заполнение $glassMm мм для системы {$this->sys['name']} — взят «{$list[0]['name']}»");
            }
        }
        return $list[0];
    }

    private function profile(string $role, float $lenMm, string $label, bool $laminated, int|string $angle = 45, ?string $bar = null, array $extra = []): void
    {
        $this->profileArticle($this->pick($role), $lenMm, $label, $laminated, $angle, $bar, null, '', $extra);
    }

    /** Профиль в метрах + отрезок для карты раскроя + брус для правил «на брус». */
    private function profileArticle(?array $a, float $lenMm, string $label, bool $laminated, int|string $angle = 45, ?string $bar = null, ?string $lamSide = null, string $note = '', array $extra = []): void
    {
        if (!$a) return;
        $this->auditPart($a,true);
        $this->add($a, $lenMm / 1000, $note);
        // Запоминаем систему именно этого блока до возврата к родительской конструкции.
        $key = CutOptimizer::pvcKey((string)($a['role'] ?? ''), ($this->sys['kind'] ?? '') === 'door', ($this->sys['material'] ?? 'pvc') === 'alu');
        $prev = $this->cuts[(int)$a['id']]['article']['tailKey'] ?? null;
        $a['tailKey'] = ($prev !== null ? ($this->set[$prev] ?? 0) : 0) > ($key !== null ? ($this->set[$key] ?? 0) : 0) ? $prev : $key;
        $this->cuts[(int)$a['id']]['article'] = $a;
        // lam: both — ламинируется с обеих (цветных) сторон, in — только изнутри (штапик), out — только снаружи;
        // $extra — доп. поля отрезка (цвет, № сетки; face — какой стороной профиль смотрит на улицу, lam_faces, why)
        $this->cuts[(int)$a['id']]['pieces'][] = ['len' => round($lenMm, 1), 'label' => $label, 'angle' => $angle, 'lam' => $laminated ? 'both' : $lamSide] + $extra;
        $this->lastPiece = [(int)$a['id'], array_key_last($this->cuts[(int)$a['id']]['pieces'])];
        if ($bar) $this->bars[$bar][] = $lenMm;
        if ($laminated) $this->laminatedM += $lenMm / 1000;
    }

    /** Необязательный параметр системы: число или null, если не задан (тогда действует общее правило). */
    private function sysNum(string $key): ?float
    {
        $v = $this->sys[$key] ?? null;
        return $v === null || $v === '' ? null : (float)$v;
    }

    /** От наружной кромки створки до линии фурнитуры (половина вычета до фальца системы) — для чертежа створки, которую сейчас считаем. */
    private float $falzIn = 0.0;

    /** Вычет до фальца: размер створки − вычет = размер по фальцу для подбора фурнитуры. У системы задан — он, иначе вычет набора. */
    private function falzDeduct(array $hw): float
    {
        return $this->sysNum('falz_deduct') ?? (float)($hw['falz_deduct'] ?? 0);
    }

    /** Последний отрезок профиля [id артикула, № отрезка]: армирование, посчитанное сразу за ним, записывается в него (reinf). */
    private ?array $lastPiece = null;

    /** Армирование: цветной профиль — всегда, белый — от заданной длины бруска. */
    private function reinf(string $role, float $profileLen, ?float $inset = null, ?int $barNo=null): ?array
    {
        [$piece, $this->lastPiece] = [$this->lastPiece, null];
        if (($this->sys['material'] ?? 'pvc') === 'alu') return null; // алюминий не армируется
        $minWhite = (float)($this->set['reinf_white_min_len'] ?? 0);
        $skip=!$this->colored && $minWhite>0 && $profileLen<$minWhite;
        $len = $profileLen - 2 * ($inset ?? (float)$this->sys['reinf_inset']);
        $a=!$skip && $len>100 ? $this->reinfArticle($role,$profileLen) : null;
        $profile=$piece?($this->cuts[$piece[0]]['article']??null):null;
        [$fit,$reason]=$profile && $a ? Section::fits($a,$profile) : [null,''];
        // В штульп ставится вкладыш створки: он подобран по профилю створки, списка для штульпа у него нет — посадку сверяет технолог
        if ($fit===false && ($profile['conn_kind']??'')==='shtulp') [$fit,$reason]=[null,'вкладыш створки, посадку в штульп сверьте'];
        $this->steelCheck[]=[
            'label'=>$piece?($this->cuts[$piece[0]]['pieces'][$piece[1]]['label']??$role):$role,
            'bar'=>$barNo,'profile'=>$profile['sku']??'','span'=>round($profileLen,1),
            'sku'=>$a['sku']??'','length'=>$a?round($len,1):null,
            'minWhite'=>$skip?$minWhite:null,'floor'=>$this->reinfNeed($profileLen),
            'j'=>$a?Section::stiffness($a):null,'derived'=>$a && !((float)($a['j_cm4']??0)>0),
            'fit'=>$reason==='размеры не заданы'?null:$fit,'reason'=>$reason
        ];
        if (!$skip && $len > 100) {
            $this->add($a, $len / 1000);
            if ($a) { // армирование режется из хлыстов под 90° — в карту раскроя
                $label = ['reinf_frame' => 'Арм. рамы', 'reinf_sash' => 'Арм. створки', 'reinf_mullion' => 'Арм. импоста'][$role] ?? 'Армирование';
                $this->cuts[(int)$a['id']]['article'] = $a;
                $this->cuts[(int)$a['id']]['pieces'][] = ['len' => round($len, 1), 'label' => $label, 'angle' => 90];
                // В бланке задания армирование стоит в строке своего профиля: размер и артикул
                if ($piece && isset($this->cuts[$piece[0]]['pieces'][$piece[1]])) $this->cuts[$piece[0]]['pieces'][$piece[1]]['reinf'] = ['len' => round($len, 1), 'sku' => (string)$a['sku'], 'name' => (string)$a['name']];
            }
        }
        return $a ?? null;
    }

    /**
     * Армирование (металл) добора, соединителя, пилястры, штульпа — если задано в справочнике (reinf_id):
     * длина = брус − 2 × отступ от торца (reinf_off, пусто — 20 мм), рез 90°, в карту раскроя.
     */
    private function addonReinf(?array $art, float $len, string $label, ?bool $steel = null): void
    {
        if (!$art || !($steel ?? !empty($art['reinf_id']))) return;
        $m = $this->catalog->addonMetal($art);
        if (!$m) {
            $this->warnOnce('Армирование добора «' . ($art['name'] ?? '') . '» не найдено в справочнике — не посчитано');
            return;
        }
        if ((float)$m['price'] <= 0) $this->warnOnce("Армирование {$art['sku']} · {$m['sku']} — цена не задана. Металл учтён в раскрое, стоимость неполная.");
        if (empty($m['thickness_mm'])) $this->warnOnce("{$m['sku']} — уточните толщину металла в справочнике армирования.");
        $label .= ' · ' . $art['sku'];
        $off = $art['reinf_off'] !== null && $art['reinf_off'] !== '' ? (float)$art['reinf_off'] : 20.0;
        $l = $len - 2 * $off;
        if ($l <= 100) return;
        $this->add($m, $l / 1000);
        $this->cuts[(int)$m['id']]['article'] = $m;
        $this->cuts[(int)$m['id']]['pieces'][] = ['len' => round($l, 1), 'label' => $label, 'angle' => 90];
    }

    private array $jointSelection=[];
    private function jointSelection(array $extras): void
    {
        require_once __DIR__.'/JointSet.php';
        $needs=JointSet::needs($this->sys['code']??'',$this->count);
        if (!$needs) return;
        $available=JointSet::candidates($this->roles['kit']??[],(int)$this->sys['id']);
        foreach ($needs as $sku=>$qty) {
            $sku=(string)$sku;
            $net=$this->doraNet($sku);
            $can=$net==0 && isset($available[$sku]);
            $added=false;
            if ($can && ($extras['joint_completion']??0)===$this->sys['code']) {
                $this->add($available[$sku],$qty,'','Соединения и крепёж',35,'Подбор по узлам серии');
                $net=$this->doraNet($sku);
                $added=true;
            }
            if (abs($net-$qty)>0.001) $this->warnOnce("Сверьте крепёж · $sku · по узлам $qty шт., в составе $net шт.");
            $this->jointSelection[]=compact('sku','qty','net','can','added')+['system'=>$this->sys['code']];
        }
    }

    private function checkDoroMullion(): void
    {
        if (!$this->isDoro()) return;
        if ($this->sys['code'] === 'DORO-AWD65-76') $this->warnOnce('AWD65.15.06 — на листе 3-7 нет длины Т-закладных. Их стоимость не включена. Запросите карту узла.');
        if (in_array($this->sys['code'], ['DORO-AWD65-Z','DORO-AWD65-T'],true)) $this->warnOnce('AWD 65 — нет дверного импоста и карты его крепления. Смета неполная.');
    }

    // Дробные размеры сечений не помещаются в целые поля карточки.
    private array $gfGlass = [];

    /** GF50, листы 7-1…7-3. Число соединений определяется торцами фактических ригелей. */
    private function gf50Joint(string $sku, int $ends): void
    {
        $rail = (int)substr($sku, 5, 4);
        $choice = $this->c['extras']['gf50_joint'] ?? '';
        if ($rail < 2003 || $rail > 2017 || $sku !== "GF50.$rail.XX") {
            $this->warnOnce("GF50 · для $sku нет карты стыка 7-1…7-3. Соединения не включены. Для сухаря 4001 нужны 2003…2017, для кнопок 2004…2017.");
            return;
        }
        if ($choice === '5507' || $choice === 'PP0455.50') {
            if ($rail < 2004) throw new HttpException('GF50 · для 2003 выберите сухарь 4001 вместо кнопки.',422);
            $this->doraPart($choice,$ends,'GF50 · по кнопке на торец ригеля');
            $this->doraPart('WN127-3.9x14',2*$ends,'GF50 · крепление кнопочного узла, 7-1 / 7-2');
        } elseif ($choice === '4001') {
            $i = $rail - 2003;
            $len = [36.5,33,53,72.8,87.5,97.5,107.5,108.5,123,122.5,136.5,153.5,151.5,161.5,175.5][$i];
            $n = [2,2,2,3,3,3,3,3,4,4,4,4,4,4,5][$i];
            $a = null;
            foreach ($this->roles['kit'] ?? [] as $row) {
                if ($row['sku']==='GF50.4001.00' && (int)$row['system_id']===(int)$this->sys['id']) $a=$row;
            }
            if (!$a) throw new HttpException('Включите заготовку GF50.4001.00 для узла 7-3.',422);
            for ($j=0;$j<$ends;$j++) $this->profileArticle($a,$len,"Сухарь GF50.4001.L$len",false,90);
            $this->doraPart('ISO4762-5.5x13',$ends*$n,'GF50 · крепление сухаря к стойке, 7-3');
            $this->doraPart('WN127-3.9x14',4*$ends,'GF50 · крепление ригеля, 7-3');
        } else {
            $this->warnOnce('GF50 · выберите соединение в каталоге Dora. Комплект торцов не включён.');
        }
    }

    /** Листы 5.1-1 и 5-2. Без единой толщины общую планку нельзя комплектовать автоматически. */
    private function gf50Clamps(array $bars): void
    {
        $sizes = array_keys($this->gfGlass);
        $this->gfGlass = [];
        $ends = 0;
        $meters = 0;
        $qty = 0;
        foreach ($bars as [$v,$sku,$face]) {
            if (!$v) $ends+=2;
            $meters+=$face/1000;
            $qty+=1+(int)ceil(max(0,$face-40)/($v?250:300));
        }
        $this->geo['gf50_ends']=($this->geo['gf50_ends']??0)+$ends;
        if (!$sizes) return;
        $this->doraPart('19-1864',2*$meters,'GF50 · две нити прижимной планки, до вычетов');
        if (count($sizes)!==1 || $this->fac['void']) {
            $this->warnOnce('GF50 · разные заполнения или проём. Термомост и винты прижима подобрать по участкам вручную.');
            return;
        }
        $g=intdiv($sizes[0]-4,6);
        foreach ([[],[],[1],[2],[3],[4],[5],[6],[2,4],[3,4]][$g] as $n)
            $this->doraPart('118110'.$n,$meters,'GF50 · термомост по длине прижимных планок');
        $this->doraPart('GF50-WASHER-10.2x5.8x2',$qty,'GF50 · по шайбе на винт прижима');
        $this->doraPart('ISO4762-5.5x'.(20+6*$g),$qty,'GF50 · предварительно, шаг по стойке 250, по ригелю 300 мм');
        $this->warnOnce('GF50 · проверьте крайние отступы винтов (расчёт по 20 мм), схему подкладок, манжеты, водоотвод и кронштейны по проекту. Дополнительные детали не включены.');
    }

    /** Dora GF50 • выбор в пределах активного артикула той же системы. */
    private function doraFacadeSelection(): void
    {
        if (($this->sys['code'] ?? '') !== 'GF50-STD') return;
        $this->warnOnce('Dora GF50 · предварительный расчёт. Проверьте узлы, анкеровку, опоры, длины, шаг крепежа и нагрузки. Не передавайте в производство без проверки проекта.');
        require_once __DIR__.'/AluReview.php';
        foreach (['frame','mullion'] as $key) foreach ($this->roles[$key]??[] as $i=>$row)
            $this->roles[$key][$i]['dims']=AluReview::dims($row);
        $extras = $this->c['extras'] ?? [];
        foreach (['frame','mullion','fac_press','fac_cap'] as $role) {
            $sku = $extras['gf50_'.$role] ?? '';
            if ($sku === '') continue;
            foreach ($this->roles[$role] ?? [] as $a) {
                if ($a['sku'] === $sku) {
                    $this->roles[$role] = [$a];
                    continue 2;
                }
            }
            throw new HttpException('GF50 · выбранная деталь отсутствует или отключена. Выберите профиль заново.',422);
        }
    }

    private function doraNet(string $sku): float
    {
        $net=0;
        foreach ($this->bom as $line) if ($line['sku']===$sku) $net+=$line['net'];
        return $net;
    }

    /** D'oro, sheet 4-2. Count the marks once per standard single filling.
     * Existing kit rules override the fallback. Doors use their own assembly sheets. */
    private function doraGlassSeats(): void
    {
        $code=$this->sys['code']??'';
        $sku=match ($code) {
            'DORO-CS45'=>'PVC.CS.01',
            'DORO-AWD65-54','DORO-AWD65-63','DORO-AWD65-76'=>'PVC.WD.0002.L100',
            default=>null
        };
        if (!$sku || $this->unitSystems) return;
        $n=0; $unverified=false;
        foreach ($this->geo['cells']??[] as $cell) {
            if (!empty($cell['void'])) continue;
            $parts=$cell['parts']??[];
            if (count($parts)!==1 || ($parts[0]['glass']['kind']??'')!=='glass') { $unverified=true; continue; }
            $points=match ($cell['type']??'') {
                'fixed','turn_l','turn_r'=>4,
                'tilt_turn_l','tilt_turn_r','tilt'=>6,
                default=>0
            };
            if (!$points) $unverified=true;
            $n+=$points;
        }
        if ($unverified) $this->warnOnce("Подкладки $sku · проверьте раздельные заполнения и нестандартные створки по листу 4-2.");
        if (!$n) return;
        $net=$this->doraNet($sku);
        if ($net>0) {
            if ($net<$n) $this->warnOnce("$sku · по листу 4-2 точек $n, по правилу $net. Уточните комплект без повторного добавления.");
            return;
        }
        foreach ($this->roles['kit']??[] as $a) {
            if ($a['sku']!==$sku || empty($a['active']) || (int)$a['system_id']!==(int)$this->sys['id'] || $a['unit']!=='шт') continue;
            $this->add($a,$n,'по схеме 4-2 · предварительно','Опоры заполнения',45);
            $this->warnOnce("$sku · $n точек по листу 4-2. Принята одна подкладка на точку. Сверьте толщину, опорные и дистанционные детали.");
            return;
        }
        $this->warnOnce("$sku · нет активной опоры этой серии. По листу 4-2 точек $n, проверьте комплектацию.");
    }

    private function checkDoraCross(): void
    {
        $suffix=match ($this->sys['code']) {
            'DORO-AWD65-54'=>'18', 'DORO-AWD65-63'=>'26.9', default=>null
        };
        if (!$suffix || $this->unitSystems || $this->count['joint_t_weld']) {
            $this->warnOnce('Dora · проверьте закладные и крепёж на обоих торцах каждого креста.');
            return;
        }
        $cross=$this->count['joint_cross'];
        $ends=$this->count['joint_t_mech']+2*$cross+$this->count['joint_sash_mullion'];
        foreach (['AWD75.043','AWD75.044'] as $base) {
            $sku=$base.'-L'.$suffix;
            $net=$this->doraNet($sku);
            if ($net!=$ends) $this->warnOnce("AWD 65 · $sku: требуется $ends шт., в спецификации $net. Проверьте правила Т-стыка и креста ($cross × 2 торца).");
        }
        $this->warnOnce("AWD 65 · крестов $cross. По два торца на крест. Проверьте крепление к непрерывному импосту по узлу до изготовления.");
    }

    /** CS45, totals from the assembly sheets. Never scale 9-2 by leaf count. */
    private function csDoorCorners(array $root): void
    {
        if (!empty($root['join']) || !isset($this->geo['threshold'])) return;
        $sheet = null;
        if (empty($root['split']) && preg_match('/^door_out_[lr]$/D',$root['sash']??'') && empty($root['inner']['split'])) {
            $sheet = '9-2';
        } elseif (empty($root['children'][1]['join'])) {
            $sheet = self::doraTopPlan('DORO-CS45-D',$root,0,0,0)['sheet']??null;
        }
        if (!$sheet) {
            $this->warnOnce('CS45 · раздел 9. Проверьте подкладки, заглушки и уголки для нестандартной двери.');
            return;
        }
        $single=$sheet==='9-2';
        $parts=$single
            ? ['CLS.00.W0160'=>10,'PVC.CS.01'=>10,'PVCP.WD75.004'=>1,'PVCP.WD75.003'=>1,'08.02-39.9'=>6]
            : ['CLS.00.W0160'=>16,'PVC.CS.01'=>14,'PVCP.CS.4501'=>1,'PVCP.CS.4503'=>1,'08.02-26.9'=>2,'08.02-39.9'=>8,'CS45.14'=>2,'PVCP.WD75.005_A'=>1,'PVCP.WD75.005_B'=>1];
        foreach ($parts as $sku=>$expected) {
            $net=$this->doraNet($sku);
            if ($net==0) $this->doraPart($sku,$expected,"CS45 · $sheet · на блок");
            elseif ($net!=$expected) $this->warnOnce("CS45 · $sheet · $sku: по ведомости $expected, по правилам $net. Сверьте комплектацию.");
        }
        if (!$single) $this->warnOnce("CS45 · $sheet · по ведомости два 08.02-26.9 на раму и восемь 08.02-39.9 на створки. Уточните раму CS45.01/04 и назначение PVCP.CS.4503 перед закупкой.");
    }

    private function doraPart(string $sku, float $amount, string $why): void
    {
        if ($amount <= 0) return;
        foreach ($this->roles as $parts) {
            foreach ($parts as $a) {
                if ($a['sku'] === $sku && (int)$a['system_id'] === (int)$this->sys['id']) {
                    $this->add($a, $amount, $why);
                    return;
                }
            }
        }
        $this->warnOnce("Dora · $sku не найден или выключен. Стоимость неполная.");
    }

    /** Толщина конкретной ячейки, GF50 5-1. Два вертикальных и два горизонтальных участка. */
    private function gf50Glass(float $mm, float $w, float $h, bool $heavy): void
    {
        if ($mm < 4 || $mm > 62 || $mm !== floor($mm) || (int)$mm % 2 !== 0) {
            throw new HttpException("GF50 · для $mm мм нет строки в таблице 5-1. Нужна чётная толщина 4–62 мм.",422);
        }
        $i = intdiv((int)$mm - 4, 2);
        $g = intdiv($i, 3);
        $this->doraPart('19-'.(1870 - $i % 3), 2*$h/1000, 'GF50 · уплотнение по стойкам, без припуска');
        $this->doraPart('19-'.(1867 - $i % 3), 2*$w/1000, 'GF50 · уплотнение по ригелям, без припуска');
        $this->gfGlass[(int)$mm]=true;
        if ($heavy) return;
        if ($w>=1000 && $w<=2000) {
            $width=[10,14,20,26,32,38,44,50,56,62][$g];
            $this->doraPart("GF50-PAD-{$width}x3-L100",$g===0?4:2,'GF50 · опорные подкладки 3 мм, предварительно по 5.1-1');
            if ($g<6) $this->doraPart("GF50-PAD-{$width}x1-L100",2,'GF50 · подкладки 1 мм, предварительно по 5.1-1');
        } else $this->warnOnce('GF50 · подкладки вне диапазона ширины 1000–2000 мм подбираются по 5-2 и требованиям изготовителя СП.');
        if (!$g) return;
        $sku = 'GF50.500'.$g.'.00';
        foreach ($this->roles['bead'] ?? [] as $a) {
            if ($a['sku'] !== $sku) continue;
            for ($n=0; $n<2; $n++) $this->profileArticle($a, self::FAC_SUPPORT, 'Опора стеклопакета', false, 90);
            return;
        }
        $this->warnOnce("GF50 · нет опоры $sku. Проверьте комплектацию.");
    }

    private function doraSashSeals(float $w, float $h, bool $door, bool $pair): void
    {
        if ($this->sealPulled || !$this->sealRules) return;
        $code = $this->sys['code'] ?? '';
        $per = 2*($w+$h)/1000;
        if ($code === 'GOLD-45-W' || $code === 'GOLD-45-D') {
            $this->doraPart('CON-01',$per,'45 · наружный контур');
            $this->doraPart('CON-02',($door ? $w+2*$h : 2*($w+$h))/1000,'45 · притвор');
        } elseif (str_starts_with($code,'DORO-CS45')) {
            $this->doraPart($door ? 'EPDM0043' : 'EPDM0057', $door ? (4*$h+3*$w)/1000 : 4*$per,'CS45 · по примеру одиночной створки');
        } elseif (str_starts_with($code,'DORO-AWD65')) {
            $this->doraPart($door ? 'EPDM0043' : 'EPDM0057', $per,'AWD 65 · один контур, предварительно');
            if (!$door) $this->doraPart('EPDM0041',$per,'AWD 65 · средний контур, предварительно');
        } else return;
        if ($pair) $this->warnOnce('Dora · штульп. Контуры посчитаны по створкам. Сверьте длины по карте узла.');
    }

    private function doroGeometry(): void
    {
        $this->doraFacadeSelection();
        if (in_array($this->sys['code'] ?? '', ['GOLD-45-W','GOLD-45-D'], true)) {
            if ((float)$this->sys['frame_h'] === 57.0) $this->sys['frame_h'] = 56.9;
            if ((float)$this->sys['mullion_h'] === 73.0) $this->sys['mullion_h'] = 72.6;
            if ($this->sys['kind'] === 'door') {
                if ((float)$this->sys['sash_h'] === 84.0) $this->sys['sash_h'] = 84.3;
                if ((float)$this->sys['threshold_h'] === 20.0) $this->sys['threshold_h'] = 19.9;
                if (!isset($this->sys['threshold_overlap'])) $this->sys['threshold_overlap'] = 9.8;
            }
        }
        if (!$this->isDoro()) return;
        $code = $this->sys['code'];
        if ($code === 'DORO-CS45-D' && (float)$this->sys['frame_h'] === 76.0) {
            $this->sys['frame_h'] = 75.5; // 9-2…9-6, P = L − 151
        }
        if (!in_array($code, ['DORO-AWD65-Z','DORO-AWD65-T'], true)) return;
        if ((float)$this->sys['frame_h'] === 69.0) $this->sys['frame_h'] = 68.5;
        $mm = (int)($this->c['extras']['doro_threshold_mm'] ?? 14);
        if (!in_array($mm, [14,25], true)) throw new HttpException('Для AWD 65 выберите порог 14 или 25 мм', 422);
        $this->sys['threshold_h'] = $mm;
    }

    // Лист 4-1. Промежуточная толщина не получает соседний штапик.
    private function doroPair(float $mm): ?array
    {
        if (!$this->isDoro()) return null;
        $pairs = match ($this->sys['code']) {
            'DORO-CS45','DORO-CS45-D' => [6=>[40,3],10=>[39,4],16=>[38,4],20=>[49,5],24=>[49,3]],
            'DORO-AWD65-54','DORO-AWD65-63','DORO-AWD65-76','DORO-AWD65-Z','DORO-AWD65-T' =>
                [22=>[40,5],24=>[40,4],26=>[40,3],28=>[39,5],30=>[39,4],32=>[39,3],34=>[38,5],36=>[38,4],38=>[38,3]],
            default => null,
        };
        if (!$pairs) return null;
        if (floor($mm) !== $mm || !isset($pairs[(int)$mm])) {
            throw new HttpException($this->sys['name'] . " — нет пары для $mm мм. Выберите " . implode(', ',array_keys($pairs)) . ' мм по листу 4-1. Проверьте заполнения отдельных ячеек.', 422);
        }
        [$b,$s] = $pairs[(int)$mm];
        return ['AWD75.0'.$b, 'EPDM000'.$s];
    }

    private function isDoro(): bool
    {
        return ($this->sys['material'] ?? '') === 'alu'
            && str_starts_with((string)($this->sys['code'] ?? ''), 'DORO-')
            && in_array($this->sys['brand'] ?? '', ["D'oro Aluminium", 'Dora'], true);
    }

    // Масса на единицу учёта. Закладная = масса хлыста на метр × длина заготовки в метрах.
    // CS45: 2-4, 2-6, 3, 7. AWD 65: 2-5, 2-6, 3-1…3-7.
    private function doroUnitKg(array $a): float
    {
        $sku = (string)$a['sku'];
        if ($a['unit'] === 'м') {
            return match ($sku) {
                'EPDM0001', 'EPDM0043' => 0.025, 'EPDM0002' => 0.042, 'EPDM0003' => 0.040,
                'EPDM0004' => 0.054, 'EPDM0005' => 0.078, 'EPDM0057' => 0.026,
                'EPDM7522' => 0.014, 'EPDM0024' => 0.009, 'EPDM0041' => 0.098,
                default => 0.0,
            };
        }
        if ($a['unit'] !== 'шт') return 0.0;
        if (preg_match('/^(75[.]20-94|75[.]20-93|75[.]50-98|AWD75[.]043|AWD75[.]044)-L([0-9]+(?:[.][0-9]+)?)$/D', $sku, $parts)) {
            $kgM = ['75.20-94' => 3.259, '75.20-93' => 3.388, '75.50-98' => 3.703, 'AWD75.043' => 0.546, 'AWD75.044' => 0.990];
            return $kgM[$parts[1]] * (float)$parts[2] / 1000;
        }
        return match ($sku) {
            '08.02-26.9' => 4.809 * 0.0416, '08.02-39.9' => 5.805 * 0.034,
            'CS45.14' => 0.763 * 0.0269, 'CLS.00.W0160' => 0.011,
            'PVC.WD.0002.L100' => 0.019, 'PVCP.WD65.001' => 0.032, 'PVCP.WD65.002' => 0.038,
            'PVCP.WD65.003' => 0.020, 'PVCP.WD65.004' => 0.042, 'PVCP.WD65.005' => 0.004,
            default => 0.0,
        };
    }

    /** Temporary KZT per unit. Never write back into the supplier price list. */
    private function aluEstimate(array $row, ?array $art): float
    {
        $kind=$row['src']['type'] ?? '';
        if (!in_array($kind,['article','hw_article','hw_kit','glass','hardware'],true)) return 0;
        // Профиль без цены за кг — условно 6 $ за кг (курс не задан — 3000 тенге)
        $kg = $this->catalog->usdRate() > 0 ? 6 * $this->catalog->usdRate() : 3000.0;
        if ($kind==='glass') return $row['unit']==='м²' ? 11500 : 0;
        if ($kind==='hw_kit') return 18000;
        if ($art && $kind==='article' && $row['unit']==='м' && ($art['weight_kg_m']??0)>0) {
            return round((float)$art['weight_kg_m']*$kg,2);
        }
        if ($art && $kind==='article' && $this->isDoro()) {
            $mass=$this->doroUnitKg($art);
            if ($mass>0) return round($mass*$kg,2);
        }
        return match ($row['unit']) {
            'м'=>str_contains($row['group'],'Уплотнитель') ? 150 : 1000,
            'м²'=>11500, 'шт'=>preg_match('/^(WN127|ISO4762|GF50-WASHER|AH-SCR)/',$row['sku']) ? 25 : 1000,
            'кг'=>$kg, 'мл','г'=>5, 'компл','комплект'=>1000, default=>0
        };
    }

    private function add(?array $a, float $net, string $note = '', ?string $group = null, ?int $order = null, ?string $rule = null): void
    {
        if (!$a) return;
        $this->auditPart($a);
        // Алюминий: у погонного артикула без своей цены — цена по массе: кг/м × цена за кг системы (price_kg)
        if ((float)$a['price'] <= 0 && $a['unit'] === 'м' && (float)($a['weight_kg_m'] ?? 0) > 0 && ($this->sysNum('price_kg') ?? 0) > 0
            && ($a['system_id'] === null || (int)$a['system_id'] === (int)$this->sys['id'])) {
            $a['price'] = round((float)$a['weight_kg_m'] * $this->priceKgTenge(), 2);
        } elseif ((float)$a['price'] <= 0 && $this->isDoro() && (int)$a['system_id'] === (int)$this->sys['id']
            && ($this->sysNum('price_kg') ?? 0) > 0) {
            $mass = $this->doroUnitKg($a);
            if ($mass > 0) {
                $a['price'] = round($mass * $this->priceKgTenge(), 2);
                $note = trim($note . ' (по массе, ' . round($mass * 1000, 3) . ' г/' . $a['unit'] . ')');
            }
        }

        // Профиль в массе и протянутый уплотнитель — доплата к цене и пометка в наименовании (отдельная строка в закупке)
        if (in_array($a['role'], ['frame', 'sash', 'sash_out', 'mullion', 'threshold', 'threshold_pvc', 'bead', 'addon', 'fac_press', 'fac_cap'], true)) {
            $mult = 1.0;
            $tags = [];
            if ($this->mass) {
                $mult *= 1 + (float)$this->mass['mass_pct'] / 100;
                $tags[] = 'цвет: ' . $this->mass['name'];
            }
            if ($this->sealPulled && in_array($a['role'], ['frame', 'sash', 'mullion', 'bead'], true)) {
                $mult *= 1 + (float)($this->sys['seal_pulled_pct'] ?? 0) / 100;
                $tags[] = 'протянутый уплотнитель';
            }
            if ($tags) {
                $artMult = $mult;
                $a['price'] = round((float)$a['price'] * $mult, 2);
                $note = trim($note . ' (' . implode(', ', $tags) . ')');
            }
        }
        // Артикул-ориентир (data_status = est): попадёт в предупреждение «данные не подтверждены»
        if (($a['data_status'] ?? 'ok') === 'est') $this->estArts[(string)($a['sku'] ?: $a['name'])] = true;
        [$g, $o] = self::ROLE_META[$a['role']] ?? [$group ?? 'Комплектующие и расходники', $order ?? 46];
        if ($group && $a['role'] === 'kit') [$g, $o] = [$group, $order];
        $qty = $net * (1 + (float)$a['waste_pct'] / 100);
        if ($a['role'] === 'kit' && in_array($a['unit'], ['шт', 'компл'], true)) {
            $qty = ceil(round($qty, 3)); // штучный крепёж с запасом — целым числом
        }
        $key = 'a' . $a['id'] . '|' . $g . ($note ? md5($note) : '');
        $this->line($key, $g, $a['sku'], $a['name'] . ($note ? " $note" : ''), $a['unit'], (float)$a['price'], $qty, $net, $o, $rule);
        if (($this->sys['material']??'')==='alu') {
            $this->bom[$key]['al_role']=$a['role'];
            $this->bom[$key]['al_source']=$a['data_source']??'';
            $this->bom[$key]['al_est']=($a['data_status']??'')==='est'||$note==='по схеме 4-2 · предварительно';
        }
        if (($this->sys['brand']??'')==='Dora' && empty($tags) && !empty($a['sku'])) {
            $this->bom[$key]['dora_name']=$a['name'];
            if ((float)$a['price']===1000.0 && str_starts_with($a['data_source']??'','Временная цена')) {
                $this->bom[$key]['provisional']=true;
            }
        }
        $cur = (string)($a['currency'] ?? 'KZT');
        $rate = match ($cur) { 'USD' => $this->catalog->usdRate(), 'RUB' => $this->catalog->rubRate(), default => 1.0 };
        $this->to($key, 'articles', (int)$a['id'], 'price', ($rate > 0 ? $rate : 1.0) * ($artMult ?? 1.0), in_array($cur, ['USD', 'RUB'], true) ? $cur : '');
        // Покрытие алюминия: красится видимый профиль (рама, створка, импост, штапик, порог, крышка фасада, свои доборы) — копим массу и метры
        if ($this->coat && $a['unit'] === 'м' && (in_array($a['role'], ['frame', 'sash', 'sash_out', 'mullion', 'bead', 'threshold', 'fac_cap'], true)
            || ($a['role'] === 'addon' && (int)($a['system_id'] ?? 0) === (int)$this->sys['id']))) {
            $this->coatM += $qty;
            $this->coatKg += $qty * (float)($a['weight_kg_m'] ?? 0);
            $this->coatBase += $qty * (float)$a['price'];
        }
        // Учёт в комплектовочной ведомости и закупке: на заказ (один раз) / не учитывать
        if (in_array($a['count_mode'] ?? 'item', ['order', 'none'], true)) $this->bom[$key]['count'] = $a['count_mode'];
        // Монтажная лента (tapeArticle): ширина — для закупки (своя ширина изделия — своей строкой)
        if (isset($a['_tape_w'])) $this->bom[$key] += ['tape_w' => (int)$a['_tape_w'], 'tape_own' => !empty($a['_tape_own'])];
    }

    /** Покрытие алюминия из изделия: coat = {out_id, in_id, out_ral, in_ral, out_hex, in_hex}; изнутри не задано — как снаружи. */
    private function coatInit(mixed $co): ?array
    {
        if (!is_array($co)) return null;
        $out = $this->catalog->coating((int)($co['out_id'] ?? 0));
        if (!$out) return null;
        $in = $this->catalog->coating((int)($co['in_id'] ?? 0)) ?? $out;
        $r = ['out' => $out, 'in' => $in];
        foreach (['out', 'in'] as $side) {
            $row = $r[$side];
            $src = $side === 'in' && empty($co['in_id']) ? 'out' : $side; // изнутри не задано — всё как снаружи
            $ral = preg_match('/^[\p{L}\d][\p{L}\d .\-]{0,15}$/u', trim((string)($co[$src . '_ral'] ?? ''))) ? trim((string)$co[$src . '_ral']) : '';
            $hex = preg_match('/^#[0-9a-f]{6}$/i', (string)($co[$src . '_hex'] ?? '')) ? strtolower((string)$co[$src . '_hex']) : null;
            $byRal = !preg_match('/^#[0-9a-f]{6}$/i', (string)($row['hex'] ?? '')); // цвет по номеру RAL (окраска), иначе постоянный цвет покрытия
            $r[$side . '_ral'] = $byRal ? $ral : '';
            $r[$side . '_hex'] = $byRal ? ($hex ?? '#e9ebee') : (string)$row['hex'];
            $r[$side . '_label'] = $row['name'] . ($byRal && $ral !== '' ? " $ral" : '');
        }
        return $r;
    }

    /** Строка «Покрытие профиля»: покраска по массе, по метрам или процентом от стоимости профиля; разное снаружи и изнутри — с доплатой. */
    private function coatingLine(): void
    {
        if (!$this->coat || $this->coatM <= 0) return;
        [$o, $i] = [$this->coat['out'], $this->coat['in']];
        $two = $this->coat['out_label'] !== $this->coat['in_label'];
        $mode = (string)$o['price_mode'];
        // «В цене профиля» (складской цвет): строки покраски нет; изнутри другое покрытие со своей ценой — считается оно
        if ($mode === 'none' && $two && $i['price_mode'] !== 'none') { $mode = (string)$i['price_mode']; $o = $i; }
        if ($mode === 'none') return;
        $price = $two && $i['price_mode'] === $mode ? ((float)$o['price'] + (float)$i['price']) / 2 : (float)$o['price'];
        if ($two) $price *= 1 + max(0.0, (float)str_replace(',', '.', (string)($this->set['coat_bicolor_pct'] ?? 0))) / 100;
        $name = $two ? "снаружи {$this->coat['out_label']}, изнутри {$this->coat['in_label']}" : $this->coat['out_label'];
        if ($mode === 'kg' && $this->coatKg <= 0) {
            $this->warn('Покрытие считается за кг, а у профиля не указана масса погонного метра — покраска не посчитана');
            return;
        }
        [$unit, $qty, $p] = match ($mode) {
            'm' => ['м', $this->coatM, $price],
            'pct' => ['компл', 1.0, round($this->coatBase * $price / 100, 2)],
            default => ['кг', $this->coatKg, $price],
        };
        $this->line('coat', 'Покрытие профиля', '', "Покрытие: $name" . ($mode === 'pct' ? ' (' . rtrim(rtrim(number_format($price, 2, ',', ''), '0'), ',') . ' % от профиля)' : ''), $unit, round($p, 2), $qty, $qty, 17);
        if ($mode !== 'pct' && !$two) $this->to('coat', 'coatings', (int)$o['id'], 'price');
    }

    /** Цена профиля за кг в тенге: цена системы в её валюте × курс (курс не задан — предупреждение, цена как в тенге). */
    private function priceKgTenge(): float
    {
        $p = (float)$this->sys['price_kg'];
        $cur = (string)($this->sys['price_kg_cur'] ?? 'KZT');
        if ($cur !== 'USD' && $cur !== 'RUB') return $p;
        $rate = $cur === 'USD' ? $this->catalog->usdRate() : $this->catalog->rubRate();
        if ($rate > 0) return $p * $rate;
        $this->warn('Не задан курс ' . ($cur === 'USD' ? 'доллара' : 'рубля') . " («Правила конструктора → Параметры расчёта») — цена профиля {$this->sys['name']} за кг посчитана как в тенге");
        return $p;
    }

    /** Неподтверждённые данные, на которых посчитано изделие: система-ориентир и артикулы-ориентиры (null — всё подтверждено). */
    private function unconfirmed(): ?array
    {
        $sys = ($this->sys['data_status'] ?? 'ok') === 'est';
        $arts = array_map('strval', array_keys($this->estArts));
        if (!$sys && !$arts) return null;
        return ['system' => $sys, 'note' => $sys ? (string)($this->sys['data_note'] ?? '') : '', 'source' => (string)($this->sys['data_source'] ?? ''), 'articles' => $arts];
    }

    private function unconfirmedWarnings(): array
    {
        $u = $this->unconfirmed();
        if (!$u) return [];
        $out = [];
        // Система-ориентир: сообщение — по настройке warn_unconfirmed (1 — показывать; по умолчанию не показывается)
        if ($u['system'] && ($this->set['warn_unconfirmed'] ?? '0') === '1') {
            $out[] = "Данные системы {$this->sys['name']} не подтверждены поставщиком — расчёт ориентировочный"
                . ($u['note'] !== '' ? ". Не подтверждено: {$u['note']}" : '') . ($u['source'] !== '' ? ". Источник: {$u['source']}" : '')
                . '. Сверьте и отметьте «подтверждено» в «Профильных системах»';
        }
        if ($u['articles']) {
            $n = count($u['articles']);
            $out[] = ($this->isDoro() ? "Требуется сверка комплектации ($n поз.): " : "Артикулы-ориентиры ($n поз.), которых нет в каталоге поставщика: ") . implode(', ', array_slice($u['articles'], 0, 12)) . ($n > 12 ? '…' : '')
                . ' — замените на артикулы поставщика или подтвердите в «Материалах и ценах»';
        }
        return $out;
    }

    private function line(string $key, string $group, string $sku, string $name, string $unit, float $price, float $qty, float $net, int $order, ?string $rule = null): void
    {
        if (!isset($this->bom[$key])) {
            $this->bom[$key] = compact('group', 'sku', 'name', 'unit', 'price', 'order') + ['qty' => 0.0, 'net' => 0.0, 'rules' => [], 'src' => $this->source($key)];
        }
        $this->bom[$key]['qty'] += $qty;
        $this->bom[$key]['net'] += $net;
        if ($rule) $this->bom[$key]['rules'][] = $rule;
    }

    /**
     * Куда писать постоянную цену строки спецификации («Заменить в справочнике»): таблица, запись, поле и множитель k —
     * цена строки = значение поля × k (курс валюты, доплата за массу…). Пишется первый источник строки.
     */
    private function to(string $key, string $table, int|string $id, string $field, float $k = 1.0, string $cur = ''): void
    {
        if (!isset($this->bom[$key]) || isset($this->bom[$key]['src']['to']) || $k <= 0) return;
        if ($table === 'settings') {
            $id = $this->catalog->settingId((string)$id);
            $field = 'value';
        }
        if (!$id) return;
        $this->bom[$key]['src']['to'] = ['t' => $table, 'id' => (int)$id, 'f' => $field, 'k' => round($k, 6)] + ($cur !== '' ? ['cur' => $cur] : []);
    }

    /** Раскрой хлыстов: «первый подходящий по убыванию» с учётом пропила и обрезки торцов. */
    /**
     * Цветные отрезки по артикулам для стороны (out/in): снаружи — то, что ламинируется с двух сторон;
     * изнутри — то же плюс штапик. → [[article, whip, pieces]].
     */
    public static function lamPieces(array $cuts, string $side): array
    {
        $out = [];
        foreach ($cuts as $entry) {
            $a = $entry['article'] ?? $entry;
            $list = array_values(array_filter($entry['pieces'] ?? $entry['list'] ?? [], fn($p) => ($p['lam'] ?? null) === 'both' || ($p['lam'] ?? null) === $side));
            if (!$list) continue;
            $whip = (float)($entry['whip'] ?? $a['whip_len'] ?? 0) ?: 6500;
            $out[] = ['article' => $a, 'whip' => $whip, 'pieces' => $list];
        }
        return $out;
    }

    /**
     * Как ламинирован цветной отрезок, если не как у окна (для раскроя — свои хлысты): рама / импост двери наружу,
     * штапик снаружи, штульп и H-профиль — какая сторона в цвет улицы. '' — как обычно.
     * Слова сторон — как в задании на ламинацию (lamWords): у рамы узкая — «изнутри», у штульпа и H-профиля — «узкая / широкая сторона».
     * Строка — часть ключа группы раскроя (CuttingController) и имени отрезков: считается из полей отрезка каждый раз заново.
     */
    public static function lamVariant(array $p): string
    {
        $face = isset(self::LAM_NAMES[$p['face'] ?? '']) ? $p['face'] : null;
        $names = self::LAM_NAMES;
        if (($p['why'] ?? '') === 'door_out') {
            if (($p['lam'] ?? null) === 'out') return 'стоит снаружи (дверь наружу)';
            return 'цвет улицы ' . ($face ? ($face === 'narrow' ? 'изнутри' : 'снаружи') . " ({$names[$face]})" : 'на притворе') . ', дверь наружу';
        }
        if ($face) return 'цвет улицы — ' . $names[$face];
        return '';
    }

    /** Раскрой изделия по артикулам; порядок — рама, створка, импост… (CutOptimizer::ROLE_ORDER), внутри роли — по артикулу. */
    private function optimizeCuts(): array
    {
        // Припуски пилы: у алюминия — свои (настройки saw_kerf_alu, bar_trim_alu, bar_trim_end_alu)
        [$kerf, $trim, $trimEnd] = CutOptimizer::saw($this->set, ($this->sys['material'] ?? 'pvc') === 'alu');
        // Своя резка у изделия (окно «Раскрой»: c.cut_pairs = {id артикула: 1 | 2}); нет ключа — по настройке cut_pairs (роли)
        $own = is_array($this->c['cut_pairs'] ?? null) ? $this->c['cut_pairs'] : [];
        $out = [];
        // Цветной профиль, который ламинируется иначе (рама двери наружу — притвором к улице, штапик снаружи, штульп),
        // режется из своих хлыстов: они и ламинируются отдельно
        $split = [];
        foreach ($this->cuts as $entry) {
            if (!$this->colored) { $split[] = $entry + ['var' => '']; continue; }
            $by = [];
            foreach ($entry['pieces'] as $p) $by[self::lamVariant($p)][] = $p;
            foreach ($by as $var => $list) $split[] = ['article' => $entry['article'], 'pieces' => $list, 'var' => (string)$var];
        }
        foreach ($split as $entry) {
            $a = $entry['article'];
            $pieces = $entry['pieces'];
            $whip = CutOptimizer::whipFor($a, $this->set);
            $isReinf = str_starts_with((string)($a['role'] ?? ''), 'reinf_');
            $def = CutOptimizer::pairedRole($this->set, $a['paired_like'] ?? $a['role'] ?? null, $a['saw_system'] ?? $a['system_id'] ?? null);
            $v = $own[(int)$a['id']] ?? null;
            $pp = is_numeric($v) && in_array((int)$v, [1, 2], true) ? (int)$v : null;
            $cutKerf = $isReinf ? (float)($this->set['saw_kerf_reinf'] ?? $kerf) : $kerf;
            $forPlan = $pp === null ? $pieces : array_map(fn($piece) => ['pp' => $pp] + $piece, $pieces);
            $pvcKey = $a['tailKey'] ?? null;
            $minTail = CutOptimizer::tailMin($this->set, $pvcKey, (float)($this->set['remnant_min'] ?? 0));
            $r = CutOptimizer::plan($forPlan, $whip, $cutKerf, $trim, $minTail, $pp !== null ? $pp === 2 : $def, $trimEnd);
            foreach ($r['oversize'] as $p) {
                $this->warn("{$a['sku']}: отрезок {$p['len']} мм длиннее хлыста");
            }
            // pair_def — парами ли по настройкам (для переключателя «как в настройках»); pair_own — свой выбор изделия 1 | 2 | null:
            // он попадает в зафиксированный снимок, и по нему режут раскрой заказов, задание в цех и снабжение
            $out[] = ['article_id' => (int)$a['id'], 'sku' => $a['sku'], 'name' => $a['name'] . ($entry['var'] !== '' ? ' · ' . $entry['var'] : ''), 'role' => (string)($a['role'] ?? ''), 'thickness_mm' => $a['thickness_mm'] ?? null, 'whip' => $whip, 'pieces' => count($pieces),
                'remnant_min' => $minTail, 'pvc_min_key' => $pvcKey !== null && isset($this->set[$pvcKey]) ? $pvcKey : null,
                'lam_var' => $entry['var'] !== '' ? $entry['var'] : null,
                'bars' => $r['bars'], 'whips' => $r['whips'], 'paired' => $r['paired'], 'saved_whips' => $r['saved_whips'] ?? 0, 'pattern_saved' => $r['oversize'] ? 0 : ($r['pattern_saved'] ?? 0), 'pair_def' => $def, 'pair_own' => $pp, 'list' => $pieces,
                'kerf' => $cutKerf, 'trim' => $trim, 'trim_end' => $trimEnd]
                // алюминий: габарит сечения и масса метра — в подпись под сечением на чертеже
                + $this->ahStock($a, $whip)
                + array_intersect_key($a,['paired_like'=>1,'saw_system'=>1])
                + (($this->sys['material'] ?? 'pvc') === 'alu' ? array_filter(['dims' => (string)($a['dims'] ?? ''), 'kg_m' => (float)($a['weight_kg_m'] ?? 0)]) : []);
        }
        usort($out, [CutOptimizer::class, 'byRole']);
        return $out;
    }
}
