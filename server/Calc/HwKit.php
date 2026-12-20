<?php
declare(strict_types=1);

namespace App\Calc;

/**
 * Подбор деталей фурнитуры для одной створки по составу (pw_hw_items) — общий для расчёта, «примерки» и конфигуратора.
 *
 * Деталь входит в комплект, если подходит по типу открывания (any или список через запятую; дверь — door, пассивная створка
 * штульповой двери — door_passive: замок, цилиндр, ручка и доводчик ставятся на неё, только если она указана явно), размеру створки по фальцу
 * (ширина/высота от–до), массе створки (кг от–до) и условию (opt):
 *   «code» — выбрана опция клиента; «!code» — не выбрана;
 *   «param=v» / «param=a,b» / «param!=v» — параметр комплектации набора (pw_hw_params: цапфы, петли, низ, ось паза…);
 *   «hand=L» / «hand=R» — сторона петель створки (L — петли слева, вид изнутри); у двери ещё «dir=in» / «dir=out» — открывание внутрь / наружу;
 *   «closer» — у изделия заказан доводчик (дверь; код есть только у активной створки — доводчик один на изделие);
 *   термы через пробел — все сразу (И), варианты внутри терма через «|» — любой (ИЛИ): «cam=v|burglar hinges!=hidden».
 * Правка конкретной створки (node.hw_edit): remove — убрать детали, swap — заменить деталь другой из состава,
 * add — добавить детали (id, qty).
 */
final class HwKit
{
    /** Узлы фурнитуры — по ним группируется состав и подбирается замена в створке. */
    public const SLOTS = [
        'drive' => 'Привод (запор с ручкой)', 'corner' => 'Угловые передачи', 'bolt' => 'Шпингалет / низ створки', 'scissors' => 'Ножницы',
        'scissors_drive' => 'Привод ножниц (задний прижим)', 'ext' => 'Удлинители', 'aux_drive' => 'Вспомогательный привод',
        'mid_lock' => 'Промежуточное запирание', 'mid_press' => 'Средний прижим (петли)', 'v_lock' => 'Вертикальный замок / штульп',
        'microlift' => 'Микролифт', 'hinge_top' => 'Верхние петли', 'hinge_bottom' => 'Нижние петли', 'hinge_mid' => 'Средняя петля',
        'cover' => 'Накладки петель', 'striker' => 'Зацепы (ответные планки)', 'handle' => 'Ручка', 'extra' => 'Дополнительно',
        // Дверь: замок / многозапорный привод — «drive», гарнитур — «handle», ответные планки — «striker», порог и доборы — «extra»
        'cylinder' => 'Цилиндр (баррель)', 'door_hinge' => 'Дверные петли', 'closer' => 'Доводчик',
    ];

    /** Стороны створки, где стоит деталь / её цапфы (для рисунка и схемы). */
    public const SIDES = [
        'handle' => 'сторона ручки', 'hinge' => 'сторона петель', 'top' => 'верх', 'bottom' => 'низ',
        'corner_th' => 'угол верх — ручка', 'corner_bh' => 'угол низ — ручка', 'corner_tp' => 'угол верх — петли', 'corner_bp' => 'угол низ — петли',
    ];

    public const OPENINGS = ['tilt_turn' => 'поворотно-откидная', 'turn' => 'поворотная', 'tilt' => 'откидная (фрамуга)',
        'door' => 'дверь (активная створка)', 'door_passive' => 'дверь: пассивная створка (штульп)'];

    /** Узлы активной створки двери (замок, цилиндр, гарнитур, доводчик): на пассивную створку штульповой двери — только по правилу,
     *  где она указана явно (не «any»). Так же — fitsOpening в client/js/hwkit/cond.js. */
    public const DOOR_LOCK_SLOTS = ['drive', 'cylinder', 'handle', 'closer'];

    /** Подходит ли деталь к типу открывания: any или список «tilt_turn,turn». */
    public static function openingOk(string $opening, string $kind): bool
    {
        $o = trim($opening);
        if ($o === '' || $o === 'any') return true;
        return in_array($kind, array_map('trim', explode(',', $o)), true);
    }

    /** Правило подходит створке: по открыванию; замок, цилиндр, ручка и доводчик на пассивную дверную — только если она в списке открываний. */
    private static function fitsOpening(array $it, string $kind): bool
    {
        if (!self::openingOk((string)$it['opening'], $kind)) return false;
        if ($kind !== 'door_passive' || !in_array((string)($it['slot'] ?? ''), self::DOOR_LOCK_SLOTS, true)) return true;
        return in_array('door_passive', array_map('trim', explode(',', (string)$it['opening'])), true);
    }

    /**
     * Условие правила. $codes — коды опций клиента; $params — значения параметров (+ hand).
     * Пустое условие — всегда. Неизвестный параметр — значение «» (условие «p=…» не выполнится, «p!=…» — выполнится).
     */
    public static function cond(string $expr, array $codes, array $params): bool
    {
        $expr = trim($expr);
        if ($expr === '') return true;
        foreach (preg_split('/\s+/', $expr) as $term) {
            $any = false;
            foreach (explode('|', $term) as $alt) {
                if ($alt !== '' && self::atom($alt, $codes, $params)) { $any = true; break; }
            }
            if (!$any) return false;
        }
        return true;
    }

    private static function atom(string $a, array $codes, array $params): bool
    {
        if (preg_match('/^([A-Za-z_][\w]*)(!?=)(.*)$/', $a, $m)) {
            $val = (string)($params[$m[1]] ?? '');
            $in = in_array($val, array_map('trim', explode(',', $m[3])), true);
            return $m[2] === '=' ? $in : !$in;
        }
        return str_starts_with($a, '!') ? !in_array(substr($a, 1), $codes, true) : in_array($a, $codes, true);
    }

    /** Коды опций, которые упоминаются в условиях набора или в связях параметров (их детали считает сам набор). */
    public static function coveredCodes(array $items, array $params): array
    {
        $out = [];
        foreach ($items as $it) {
            foreach (preg_split('/[\s|]+/', trim((string)($it['opt'] ?? ''))) as $a) {
                $a = ltrim($a, '!');
                if ($a !== '' && !str_contains($a, '=')) $out[$a] = true;
            }
        }
        foreach ($params as $p) {
            foreach (preg_split('/\s+/', trim((string)($p['from_opt'] ?? ''))) as $t) {
                if (preg_match('/^([\w]+)=/', $t, $m)) $out[$m[1]] = true;
            }
        }
        return array_keys($out);
    }

    /** «v=Грибовидная|11=Ролик 11 мм» → ['v' => 'Грибовидная', '11' => 'Ролик 11 мм']. */
    public static function vals(string $s): array
    {
        $out = [];
        foreach (explode('|', $s) as $pair) {
            $pair = trim($pair);
            if ($pair === '') continue;
            [$k, $v] = array_pad(explode('=', $pair, 2), 2, null);
            $out[trim($k)] = trim((string)($v ?? $k));
        }
        return $out;
    }

    /**
     * Значения параметров створки: выбор на створке → выбор на изделии → связь с опцией клиента / цветом накладок → по умолчанию.
     * $chosen — [code => value] (створка поверх изделия), $codes — опции клиента, $coverColor — название цвета накладок петель.
     */
    public static function resolve(array $params, array $chosen, array $codes, ?string $coverColor = null): array
    {
        $out = [];
        foreach ($params as $p) {
            $code = (string)$p['code'];
            $vals = self::vals((string)$p['vals']);
            $v = isset($chosen[$code]) && $chosen[$code] !== '' && isset($vals[(string)$chosen[$code]]) ? (string)$chosen[$code] : null;
            if ($v === null) {
                foreach (preg_split('/\s+/', trim((string)($p['from_opt'] ?? ''))) as $t) {
                    if (preg_match('/^([\w]+)=(.+)$/', $t, $m) && in_array($m[1], $codes, true) && isset($vals[$m[2]])) { $v = $m[2]; break; }
                    if ($t === '@hinge_cover' && $coverColor) {
                        $norm = fn(string $s) => str_replace('ё', 'е', mb_strtolower(trim($s)));
                        $c = mb_substr($norm($coverColor), 0, 4);
                        foreach ($vals as $k => $label) if (mb_strlen($c) >= 3 && str_contains($norm($label), $c)) { $v = (string)$k; break 2; }
                    }
                }
            }
            $out[$code] = $v ?? (string)($p['def'] ?? array_key_first($vals) ?? '');
        }
        return $out;
    }

    /**
     * → ['items' => [['item', 'qty', 'edited', 'from', 'kcam' — вид цапф детали для ответных планок, 'cams' — у планки «на цапфу»: для каких видов], …],
     *    'cams' => всего цапф, 'camsStrike' => цапф под ответные планки «на цапфу"]
     * $codes — опции клиента; $params — значения параметров (+ hand => L|R); $edit: ['remove' => [id…], 'swap' => [fromId => toId], 'add' => [['id' => , 'qty' => ], …]]
     * $explain — для конфигуратора: по каждому правилу причина, почему оно не вошло.
     */
    public static function match(array $items, string $kind, float $w, float $h, float $kg, array $codes, array $edit = [], array $params = [], ?array &$explain = null): array
    {
        $in = fn($v, $a, $b) => ($a === null || $a === '' || $v >= (float)$a) && ($b === null || $b === '' || (float)$b == 0 || $v <= (float)$b);
        $params += ['opening' => $kind];
        $byId = [];
        foreach ($items as $it) $byId[(int)$it['id']] = $it;
        $remove = array_map('intval', (array)($edit['remove'] ?? []));
        $swap = [];
        foreach ((array)($edit['swap'] ?? []) as $from => $to) $swap[(int)$from] = (int)$to;

        // A saved manual swap must still fit after resizing or changing the bottom kit.
        if (isset($params['vhcorner'])) {
            foreach ($swap as $id => $to) {
                if (!isset($byId[$id],$byId[$to]) || !in_array($to,array_column(self::alternatives($items,$byId[$id],$kind,$params,[$w,$h,$kg]),'id'),true)) unset($swap[$id]);
            }
        }
        $chosen = [];
        $why = [];
        foreach ($items as $it) {
            $id = (int)$it['id'];
            $reason = match (true) {
                empty($it['active']) => 'off',
                !self::fitsOpening($it, $kind) => 'opening',
                !$in($w, $it['w_from'], $it['w_to']) => 'w',
                !$in($h, $it['h_from'], $it['h_to']) => 'h',
                !$in($kg, $it['kg_from'] ?? null, $it['kg_to'] ?? null) => 'kg',
                !self::cond((string)($it['opt'] ?? ''), $codes, $params) => 'cond',
                in_array($id, $remove, true) => 'removed',
                default => '',
            };
            $why[$id] = $reason;
            if ($reason !== '') continue;
            if (isset($swap[$id]) && isset($byId[$swap[$id]])) {
                $chosen[] = [$byId[$swap[$id]], (float)$byId[$swap[$id]]['qty'], 'swap', $id];
                continue;
            }
            $chosen[] = [$it, (float)$it['qty'], '', null];
        }
        foreach ((array)($edit['add'] ?? []) as $a) {
            $it = $byId[(int)($a['id'] ?? 0)] ?? null;
            if (!$it) continue;
            if (isset($params['vhcorner'])) {
                // Catalog assemblies are changed as sets. Manual placement is only for loose accessories.
                if (empty($it['active']) || !in_array($it['slot'],['extra','handle'],true) || !self::fitsOpening($it,$kind)
                    || !self::cond((string)$it['opt'],$codes,$params) || self::misfit($it,[$w,$h,$kg])!==''
                    || array_filter($chosen,fn($r)=>$r[0]['sku']===$it['sku'])) continue;
            }
            // Добавлена на схеме сборки — на выбранную сторону (угол) створки
            $side = (string)($a['side'] ?? '');
            if ($side !== '' && isset(self::SIDES[$side])) $it['lock_side'] = $side;
            $chosen[] = [$it, (float)($a['qty'] ?? $it['qty']), 'add', null];
        }
        // Цапфы: всего и под ответные планки «на цапфу» (без деталей со своей планкой).
        // У поворотно-откидной с откидным зацепом и у поворотной с зацепом откидного шпингалета (улучшенный низ, схема 7.10)
        // в него входит одна цапфа детали нижнего угла стороны ручки — как на чертеже (Engine::keeperFor);
        // вторая цапфа угловой передачи с двумя цапфами — в периметральный зацеп.
        $isTilt = fn(array $it) => ($it['slot'] ?? '') === 'striker' && ($it['per'] ?? 'item') !== 'lock'
            && preg_match('/зацеп\s+откидн/ui', (string)($it['name'] ?? ''));
        $tiltKeeper = in_array($kind, ['tilt_turn', 'turn'], true) && (bool)array_filter($chosen, fn($c) => $isTilt($c[0]));
        // Вид цапф под ответные планки — по параметру «Цапфы» створки; грибовидные цапфы детали, замененной или добавленной на схеме
        // в роликовую створку, — в противовзломные зацепы (keeperCam)
        $sashCam = (string)($params['cam'] ?? '');
        $cams = 0; $camsStrike = 0; $byCam = [];
        $tiltCams = []; // виды цапф, которые входят в откидной зацеп
        foreach ($chosen as [$it, $q, $how]) {
            if (($it['per'] ?? 'item') === 'lock') continue;
            $n = (int)$it['locks'] * (int)ceil($q);
            $cams += $n;
            $k = self::keeperCam($it, $how, $sashCam);
            $bh = $tiltKeeper && ($it['lock_side'] ?? '') === 'corner_bh' && $n > 0;
            if ($bh) $tiltCams[$k] = $k;
            if (!empty($it['strike_own'])) continue;
            if ($bh) $n -= 1;
            $camsStrike += $n;
            $byCam[$k] = ($byCam[$k] ?? 0) + $n;
        }
        $out = [];
        foreach ($chosen as [$it, $q, $how, $from]) {
            $perLock = ($it['per'] ?? 'item') === 'lock';
            $qty = $perLock ? $q * ($byCam[$sashCam] ?? 0) : $q;
            if ($qty <= 0) continue;
            $out[] = ['item' => $it, 'qty' => $qty, 'edited' => $how, 'from' => $from,
                'kcam' => $perLock ? '' : self::keeperCam($it, $how, $sashCam), 'cams' => $perLock ? [$sashCam] : []];
        }
        // Строка состава подходит створке при другом виде цапф: включена, не убрана, по открыванию, размеру, массе и условию
        $fitsRow = fn(array $it, array $p) => !empty($it['active']) && !in_array((int)$it['id'], $remove, true) && self::fitsOpening($it, $kind)
            && $in($w, $it['w_from'], $it['w_to']) && $in($h, $it['h_from'], $it['h_to']) && $in($kg, $it['kg_from'] ?? null, $it['kg_to'] ?? null)
            && self::cond((string)($it['opt'] ?? ''), $codes, $p);
        // В состав — с заменой на схеме (swap: строка → другая), количество — кол-во строки × $n; строка уже в составе — к ней
        // вид цапф (и количество — у планок «на цапфу», $sum; откидной зацеп — один на створку)
        $put = function (array $it, float $n, string $cam, bool $sum) use (&$out, $swap, $byId) {
            $from = null; $how = '';
            if (isset($swap[(int)$it['id']]) && isset($byId[$swap[(int)$it['id']]])) {
                $from = (int)$it['id'];
                $it = $byId[$swap[$from]];
                $how = 'swap';
            }
            $qty = (float)$it['qty'] * $n;
            foreach ($out as $i => $o) {
                if ((int)$o['item']['id'] !== (int)$it['id']) continue;
                if ($sum) $out[$i]['qty'] += $qty;
                if (!in_array($cam, $out[$i]['cams'], true)) $out[$i]['cams'][] = $cam;
                return;
            }
            $out[] = ['item' => $it, 'qty' => $qty, 'edited' => $how, 'from' => $from, 'kcam' => '', 'cams' => [$cam]];
        };
        // Цапфы другого вида (деталь заменена на схеме): ответные планки «на цапфу» — строки, подходящие этому виду цапф
        foreach ($byCam as $cam => $n) {
            $cam = (string)$cam;
            if ($cam === $sashCam || $n <= 0) continue;
            foreach ($items as $it) {
                if (($it['per'] ?? 'item') !== 'lock' || !$fitsRow($it, ['cam' => $cam] + $params)) continue;
                $put($it, (float)$n, $cam, true);
            }
        }
        // Откидной зацеп — по виду цапфы, которая в него входит: грибовидная цапфа детали, замененной или добавленной на схеме
        // в роликовую створку (угловая передача U2, U22…), — противовзломный откидной зацеп (ZVO) вместо роликового (XZSP).
        // Зацепу — виды цапф, к которым он подходит по условию (Engine::keeperFor выбирает по ним).
        $tiltCams = array_values(array_map('strval', $tiltCams));
        if (array_diff($tiltCams, [$sashCam])) {
            $camsOf = function (array $it) use ($codes, $params, $tiltCams, $sashCam): array {
                $c = [];
                foreach (array_unique([$sashCam, ...$tiltCams]) as $cam) if (self::cond((string)($it['opt'] ?? ''), $codes, ['cam' => $cam] + $params)) $c[] = $cam;
                return $c;
            };
            foreach ($out as $i => $o) if ($isTilt($o['item'])) $out[$i]['cams'] = $camsOf($o['item']);
            // В составе есть откидной зацеп под этот вид цапф (без видов — правленый на схеме: любой)
            $has = fn(array $rows, string $cam) => (bool)array_filter($rows, fn($o) => $isTilt($o['item']) && (!$o['cams'] || in_array($cam, $o['cams'], true)));
            foreach (array_diff($tiltCams, [$sashCam]) as $cam) {
                if ($has($out, $cam)) continue;
                foreach ($items as $it) if ($isTilt($it) && $fitsRow($it, ['cam' => $cam] + $params)) $put($it, 1.0, $cam, false);
            }
            // Ни одна цапфа вида створки в откидной зацеп не входит, а у каждого вида есть свой зацеп — зацеп створки не нужен
            $rows = $out;
            if (!in_array($sashCam, $tiltCams, true) && count(array_filter($tiltCams, fn($c) => $has($rows, $c))) === count($tiltCams)) {
                $out = array_values(array_filter($out, fn($o) => !($isTilt($o['item']) && $o['edited'] === '' && $o['cams']
                    && !array_intersect($o['cams'], $tiltCams))));
            }
        }
        $explain = $why;
        return ['items' => $out, 'cams' => $cams, 'camsStrike' => $camsStrike];
    }

    /**
     * Вид цапф детали для ответных планок — как у створки (параметр «Цапфы»). Деталь с грибовидными цапфами, замененная или добавленная
     * в створку с роликовыми, — «v»: её цапфам нужны противовзломные зацепы. Роликовые цапфы в противовзломной створке
     * идут в её зацепы (как XPP в наборе), поэтому вид створки не меняют.
     */
    private static function keeperCam(array $it, string $how, string $sashCam): string
    {
        return $how !== '' && (string)($it['art_cam'] ?? '') === 'v' && $sashCam !== '' && $sashCam !== 'v' ? 'v' : $sashCam;
    }

    /** Почему строка состава не подходит створке $dims = [ширина, высота, масса] по своим пределам; '' — подходит. */
    public static function misfit(array $x, array $dims): string
    {
        $in = fn($v, $a, $b) => ($a === null || $a === '' || $v >= (float)$a) && ($b === null || $b === '' || (float)$b == 0 || $v <= (float)$b);
        $rng = fn($a, $b) => ($a !== null && $a !== '' ? 'от ' . (float)$a : '') . ($b !== null && $b !== '' && (float)$b != 0 ? ($a !== null && $a !== '' ? ' ' : '') . 'до ' . (float)$b : '');
        [$w, $h, $kg] = $dims;
        // The kit's ranges partition automatic selection. The actual SKU ranges overlap.
        if (preg_match('/^(VOK|VMK|VGR|VTA)-/',(string)($x['sku']??''),$m)) {
            $width = $m[1]==='VMK' || ($m[1]==='VOK' && ($x['lock_side']??'')==='corner_bh') || ($m[1]==='VTA' && ($x['lock_side']??'')==='top');
            $dim = $width?'w':'h';
            $field = $m[1]==='VMK'?'ffb':'ffh';
            $ext = str_contains((string)($x['opt']??''),'vhext=') ? 500 : 0;
            foreach(['from','to'] as $k) if (!empty($x[$field.'_'.$k])) $x[$dim.'_'.$k]=(float)$x[$field.'_'.$k]+$ext;
        }
        if (!$in($w, $x['w_from'] ?? null, $x['w_to'] ?? null)) return 'ширина створки ' . round($w) . ' мм, деталь — ' . $rng($x['w_from'] ?? null, $x['w_to'] ?? null) . ' мм';
        if (!$in($h, $x['h_from'] ?? null, $x['h_to'] ?? null)) return 'высота створки ' . round($h) . ' мм, деталь — ' . $rng($x['h_from'] ?? null, $x['h_to'] ?? null) . ' мм';
        if (!$in($kg, $x['kg_from'] ?? null, $x['kg_to'] ?? null)) return 'масса створки ' . round($kg) . ' кг, деталь — ' . $rng($x['kg_from'] ?? null, $x['kg_to'] ?? null) . ' кг';
        return '';
    }

    /**
     * Замены для детали: другие детали того же узла и типа открывания (для выбора в створке).
     * С параметрами створки — только подходящие ей: та же сторона (у зацепов — тот же вид: на цапфу / свой),
     * тот же тип цапф, ось паза, профиль и сторона петель; другой артикул — по одной строке.
     */
    public static function alternatives(array $items, array $it, string $kind, ?array $params = null, ?array $dims = null): array
    {
        // $dims = [ширина, высота, масса створки]: замена, чьи пределы створке не подходят, помечается bad (причина) —
        // на экране её выбрать нельзя
        $badOf = fn(array $x): string => $dims ? self::misfit($x, $dims) : '';
        $slot = (string)($it['slot'] ?? '');
        if ($slot === '') return [];
        $tilt = fn($x) => (bool)preg_match('/зацеп\s+откидн/ui', (string)($x['name'] ?? ''));
        // заглушка / накладка винтов ответной планки — не ответная планка: друг друга не заменяют (иначе планки пропадут)
        $cap = fn($x) => (bool)preg_match('/заглушк|накладк/ui', (string)($x['name'] ?? ''));
        $out = [];
        foreach ($items as $x) {
            if ((int)$x['id'] === (int)$it['id'] || ($x['slot'] ?? '') !== $slot) continue;
            if (!self::fitsOpening($x, $kind)) continue;
            if (isset($params['vhcorner'])) {
                if (empty($x['active']) || !($x['art_active']??1) || str_starts_with($x['sku'],'VIG-')) continue;
                if (!in_array($slot,['drive','scissors','mid_lock','corner','handle','extra'],true)) continue;
                if ($slot==='drive' && str_starts_with($it['sku'],'VTA-')!==str_starts_with($x['sku'],'VTA-')) continue;
                if (($it['lock_side']??'')==='corner_bh') continue;
                if (!self::condOn((string)$x['opt'],$params,['vhext','vhturn','vhbottom','vhstay'])) continue;
            }
            if ($dims && self::misfit($x,$dims)!=='') continue;
            if ($params !== null) {
                if ((string)$x['sku'] === (string)$it['sku']) continue;
                if ($slot === 'striker') {
                    if (($x['per'] ?? 'item') !== ($it['per'] ?? 'item') || $tilt($x) !== $tilt($it) || $cap($x) !== $cap($it)) continue;
                } elseif ((string)($x['lock_side'] ?? '') !== (string)($it['lock_side'] ?? '') || ($x['mount_on'] ?? 'sash') !== ($it['mount_on'] ?? 'sash')) continue;
                if (!self::condOn((string)($x['opt'] ?? ''), $params, ['hand', 'axis', 'prof', 'cam'])) continue;
            }
            $out[] = ['id' => (int)$x['id'], 'sku' => (string)$x['sku'], 'name' => $x['name'], 'active' => (int)$x['active'],
                'locks' => (int)($x['locks'] ?? 0), 'part_len2' => (float)($x['part_len2']??0), 'part_len' => $x['part_len'] !== null ? (int)$x['part_len'] : null,
                'cam' => (string)($x['art_cam'] ?? '')] + (($bad = $badOf($x)) !== '' ? ['bad' => $bad] : []);
        }
        if ($params === null) return $out;
        // Один артикул — одна строка (подходящая по размерам раньше неподходящей, рабочая раньше варианта)
        usort($out, fn($a, $b) => [isset($a['bad']), $b['active']] <=> [isset($b['bad']), $a['active']]);
        $seen = [];
        $out = array_values(array_filter($out, function ($a) use (&$seen) {
            if (isset($seen[$a['sku']])) return false;
            return $seen[$a['sku']] = true;
        }));
        usort($out, fn($a, $b) => strnatcmp($a['sku'], $b['sku']));
        return $out;
    }

    /** Условие правила — только по параметрам $keys (остальные части условия не проверяются). */
    private static function condOn(string $expr, array $params, array $keys): bool
    {
        foreach (preg_split('/\s+/', trim($expr)) as $term) {
            if ($term === '') continue;
            $atoms = explode('|', $term);
            $on = true;
            foreach ($atoms as $a) {
                if (!preg_match('/^([A-Za-z_]\w*)!?=/', $a, $m) || !in_array($m[1], $keys, true) || !isset($params[$m[1]]) || $params[$m[1]] === '') { $on = false; break; }
            }
            if ($on && !self::cond($term, [], $params)) return false;
        }
        return true;
    }

    /**
     * Проверка покрытия: по сетке размеров (по фальцу) для открывания и набора параметров — сколько деталей узла подбирается.
     * Узлы, где деталь обязательна (привод; ножницы у поворотно-откидной), — 0 = «дыра», 2+ одинакового узла = «пересечение».
     * → ['ws' => [...], 'hs' => [...], 'cells' => [[w, h, ok|gap|overlap, текст], …], 'gaps' => n, 'overlaps' => n]
     */
    public static function coverage(array $items, string $kind, array $codes, array $params, array $ws, array $hs, float $kg = 30): array
    {
        // Пассивная створка двери — без замка: обязательных узлов нет
        $need = match ($kind) { 'tilt_turn' => ['drive', 'scissors'], 'door_passive' => [], default => ['drive'] };
        $cells = [];
        $gaps = 0; $over = 0;
        foreach ($hs as $h) {
            foreach ($ws as $w) {
                $res = self::match($items, $kind, (float)$w, (float)$h, $kg, $codes, [], $params);
                $by = [];
                // Считаются детали створки: рамная часть узла (ножницы на раме AGB) — ответная, не вторая деталь
                foreach ($res['items'] as $r) {
                    if (($r['item']['mount_on'] ?? 'sash') === 'frame') continue;
                    $by[(string)($r['item']['slot'] ?? '')][] = (string)($r['item']['sku'] ?: $r['item']['name']);
                }
                $state = 'ok';
                $msg = [];
                foreach ($need as $slot) {
                    $n = count($by[$slot] ?? []);
                    if ($n === 0) { $state = 'gap'; $msg[] = 'нет: ' . self::SLOTS[$slot]; }
                    elseif ($n > 1 && $state !== 'gap') { $state = 'overlap'; $msg[] = self::SLOTS[$slot] . ': ' . implode(' + ', $by[$slot]); }
                }
                if ($state === 'gap') $gaps++;
                if ($state === 'overlap') $over++;
                $cells[] = [$w, $h, $state, $msg ? implode('; ', $msg) : implode(', ', array_merge($by['drive'] ?? [], $by['scissors'] ?? [], $by['door_hinge'] ?? [])) . ' · цапф ' . $res['cams']];
            }
        }
        return ['ws' => $ws, 'hs' => $hs, 'cells' => $cells, 'gaps' => $gaps, 'overlaps' => $over];
    }
}
