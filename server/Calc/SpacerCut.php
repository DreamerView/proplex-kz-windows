<?php
declare(strict_types=1);

namespace App\Calc;

/**
 * Раскрой спейсера (дистанционной рамки стеклопакета) и расход материалов стеклопакета — для цеха и закупки.
 * Без базы: на входе стеклопакеты (по экземплярам, fromFill), материалы справочника и параметры (options, группа igu).
 * Только стеклопакеты своей сборки (isOwn: «Своя сборка» у стеклопакета в справочнике или в изделии) — заказные приходят собранными.
 * Их цена в расчёте изделия (Engine): стёкла — за м², рамка, герметики и сито — forIgu() + materials() по тем же формулам, что здесь.
 *
 * Рамка = стеклопакет − 2 × глубина герметика (igu_seal_depth). Сборка:
 *  cut  — 4 отрезка под 90°: 2 × (ширина рамки − 2 × вычет уголка) «верх/низ», 2 × (высота − 2 × вычет) «бок», 4 уголка;
 *  bend — один отрезок 2 × (ширина + высота) − 4 × поправка на угол; длиннее хлыста — несколько почти равных частей,
 *         прямых соединителей столько же, сколько частей (замыкающий стык и сростки).
 * Спейсер группы: ширина камеры + вид (тёплый / алюминиевый) + с бутилом или без — из справочника (роль spacer);
 * нет такого — той же ширины другого вида или с другим бутилом (с предупреждением); нет вовсе — «виртуальный»
 * с длинами хлыстов из настроек. Несколько длин хлыста — раскрой на каждую, берётся с меньшей покупкой (variants).
 * Раскрой bundle — побольше одинаковых хлыстов (пила режет пачку разом), economy — поменьше отходов;
 * одинаковые хлысты собираются в пачки не больше igu_saw_bundle.
 */
final class SpacerCut
{
    /** Роли материалов стеклопакета (pw_articles.role). */
    public const ROLES = ['spacer' => 'Спейсер (хлыст)', 'igu_key' => 'Угловой соединитель рамки', 'igu_joint' => 'Прямой соединитель рамки',
        'igu_butyl' => 'Бутил', 'igu_seal' => 'Тиокол (вторичный герметик)', 'igu_sieve' => 'Молекулярное сито'];
    /** Настройки-выбор группы igu (тип choice): допустимые значения (подписи — в SettingsForm.js). */
    public const CHOICES = ['profile_waste' => ['pct', 'cut'], 'static_wind_zone' => ['manual', 'city', '1', '2', '3', '4', '5', '6'], 'static_city' => ['', 'astana', 'almaty', 'shymkent', 'aktau', 'aktobe', 'atyrau', 'uralsk', 'kostanay', 'petropavlovsk', 'kokshetau', 'pavlodar', 'ekibastuz', 'karaganda', 'balkash', 'zhezkazgan', 'semey', 'ust-kamenogorsk', 'taldykorgan', 'konaev', 'taraz', 'turkestan', 'kyzylorda'], 'static_terrain' => ['0', '1', '2', '3', '4'], 'igu_build_default' => ['cut', 'bend'], 'igu_spacer_pref' => ['plain', 'butyl'], 'igu_cut_mode' => ['bundle', 'economy'],
        'igu_sieve_sides' => ['4', '2'], 'igu_purchase' => ['0', '1'],
        'dealer_install' => ['0', '1']]; // и «Дилеры»: можно ли дилеру заказывать монтаж
    /** Тёплая рамка: в опции стеклопакета или в тексте камеры формулы. */
    private const WARM = '/warm|т[её]пл|tgi|swiss|chromatech|chroma|thermix|super\s*spacer|multitech|nirotec|tps/iu';
    /** Единицы «за метр» у спейсера (иначе цена — за хлыст). */
    private const METRE = ['м', 'м.', 'мп', 'м.п.', 'пм', 'п.м.', 'пог.м', 'пог. м', 'm'];

    /**
     * Параметры раскроя из настроек; $q — переопределения запроса: pref (plain | butyl), mode (bundle | economy), bundle (хлыстов в пачке).
     */
    public static function options(array $set, array $q = []): array
    {
        $num = function ($v, float $def, float $min = 0, float $max = 100000): float {
            $v = str_replace(',', '.', trim((string)$v));
            return is_numeric($v) ? max($min, min($max, (float)$v)) : $def;
        };
        $bars = function ($v, array $def): array {
            $out = [];
            foreach (preg_split('/[^\d]+/', (string)$v) ?: [] as $x) if ((int)$x >= 500 && (int)$x <= 12000) $out[(int)$x] = (int)$x;
            ksort($out);
            return $out ? array_values($out) : $def;
        };
        $pref = self::word((string)($q['pref'] ?? ''), ['butyl' => '/^(butyl|с\s*бут|бутил)/u', 'plain' => '/^(plain|без)/u'])
            ?? self::word((string)($set['igu_spacer_pref'] ?? ''), ['butyl' => '/^(butyl|с\s*бут|бутил)/u', 'plain' => '/^(plain|без)/u']) ?? 'plain';
        $modeRe = ['economy' => '/^(economy|эконом|меньше|отход)/u', 'bundle' => '/^(bundle|пач|одинак)/u'];
        $mode = self::word((string)($q['mode'] ?? ''), $modeRe) ?? self::word((string)($set['igu_cut_mode'] ?? ''), $modeRe) ?? 'bundle';
        $bundle = isset($q['bundle']) && is_numeric($q['bundle']) && (int)$q['bundle'] >= 1 ? (int)$q['bundle'] : (int)$num($set['igu_saw_bundle'] ?? 10, 10, 1, 200);
        return [
            'seal_depth' => $num($set['igu_seal_depth'] ?? 4, 4, 0, 30),
            'build_default' => self::word((string)($set['igu_build_default'] ?? ''), ['bend' => '/^(bend|гиб|гнут)/u', 'cut' => '/^(cut|рез|угол)/u']) ?? 'cut',
            'key_deduct' => $num($set['igu_key_deduct'] ?? 6, 6, 0, 100),
            'bend_deduct' => $num($set['igu_bend_deduct'] ?? 0, 0, -50, 100),
            'pref' => $pref,
            'bars_plain' => $bars($set['igu_bars_plain'] ?? '', [5000, 6000]),
            'bars_butyl' => $bars($set['igu_bars_butyl'] ?? '', [3000]),
            'mode' => $mode,
            'bundle' => min(200, $bundle),
            'kerf' => $num($set['igu_kerf'] ?? 3, 3, 0, 20),
            'trim' => $num($set['igu_trim'] ?? 10, 10, 0, 500),
            'butyl_gm' => $num($set['igu_butyl_gm'] ?? 10, 10, 0, 1000),
            'seal_density' => $num($set['igu_seal_density'] ?? 1.7, 1.7, 0, 10),
            'seal_ratio' => $num($set['igu_seal_ratio'] ?? 10, 10, 0, 100),
            'sieve_gm' => $num($set['igu_sieve_gm'] ?? 2.2, 2.2, 0, 100),
            'sieve_sides' => (int)$num($set['igu_sieve_sides'] ?? 4, 4, 0, 4) === 2 ? 2 : 4,
            'purchase' => in_array(mb_strtolower(trim((string)($set['igu_purchase'] ?? '0'))), ['1', 'да', 'yes', 'on'], true),
            // Своя сборка в цене изделия: запас спейсера на раскрой (метры рамки × (1 + %))
            'spacer_waste_pct' => $num($set['igu_spacer_waste_pct'] ?? 5, 5, 0, 100),
        ];
    }

    /**
     * Стеклопакет своей сборки (для раскроя спейсера, участка сборки и закупки): не панель; отметка расчёта (igu_own у заполнения
     * в geometry — «Своя сборка» в справочнике или в изделии на момент расчёта), а у старых расчётов без отметки — по справочнику.
     * @param array<int,true> $ownIds стеклопакеты со «Своей сборкой» в справочнике (Catalog::iguOwnIds)
     */
    public static function isOwn(array $g, array $ownIds): bool
    {
        if (($g['kind'] ?? 'glass') === 'panel') return false;
        if (array_key_exists('igu_own', $g)) return (bool)$g['igu_own'];
        return isset($ownIds[(int)($g['id'] ?? 0)]);
    }

    /** Значение-слово настройки или запроса: английский код или начало русского слова. */
    private static function word(string $v, array $re): ?string
    {
        $v = mb_strtolower(trim($v));
        if ($v === '') return null;
        foreach ($re as $code => $rx) if (preg_match($rx, $v)) return $code;
        return null;
    }

    /** Рамка камеры: тёплая (опция стеклопакета «warm» или тёплая рамка в формуле — TGI, Swisspacer…) или алюминиевая. */
    public static function kindOf(array $opts, string $type): string
    {
        foreach ($opts as $o) if (preg_match(self::WARM, (string)$o)) return 'warm';
        return $type !== '' && preg_match(self::WARM, $type) ? 'warm' : 'alu';
    }

    /**
     * Стеклопакет заполнения (geometry.cells[].parts[].glass) по экземплярам — вход для plan().
     * $at — место заполнения (GlassCutController::fillsOf): order, marks, where, part, parts.
     */
    public static function fromFill(array $g, array $at): array
    {
        $shape = !empty($g['shape']) ? ((string)($g['shape_note'] ?? '') ?: 'фигурный') : null;
        $out = [];
        foreach ($at['marks'] as $m) {
            $out[] = [
                'order' => (string)($at['order'] ?? ''), 'mark' => (string)$m,
                'where' => (string)$at['where'] . ((int)$at['parts'] > 1 ? '.' . $at['part'] : ''),
                'kind' => (string)($g['kind'] ?? 'glass'), 'formula' => (string)($g['formula'] ?? ''), 'w' => (float)($g['w'] ?? 0), 'h' => (float)($g['h'] ?? 0),
                'opts' => array_map('strval', (array)($g['opts'] ?? [])), 'shape' => $shape, 'sides' => $shape ? (array)($g['sides'] ?? []) : [],
                // Раскладка в стеклопакете (не фальш-переплёт — тот клеится на стекло после остекления): ставится при сборке
                'bars' => is_array($g['bars'] ?? null) && ($g['bars']['kind'] ?? '') === 'inside' ? $g['bars'] : null,
            ];
        }
        return $out;
    }

    /**
     * План: группы спейсера с пачками, рамки для сборки, фигурные, расход материалов.
     * @param list<array> $igus стеклопакеты по экземплярам (fromFill)
     * @param list<array> $articles включённые материалы ролей ROLES (цена — уже в тенге)
     * @param array $opt options()
     * @param array<string,int|string> $barPick длина хлыста по ключу группы (выбор на экране; нет такой — лучшая)
     * @param bool $money показывать цены и суммы
     * @param array<int,string> $suppliers поставщики: id → название
     */
    public static function plan(array $igus, array $articles, array $opt, array $barPick = [], bool $money = false, array $suppliers = []): array
    {
        $warn = [];
        $groups = [];
        $resolved = [];
        $shaped = [];
        $seal = 0.0;
        $gas = ['Ar' => 0, 'Kr' => 0];
        $skipped = ['panels' => 0, 'single' => 0, 'shaped' => 0];
        $count = 0;
        $glassBars = [];
        $barsSum = [];
        $spacers = self::spacers($articles);
        $d = $opt['seal_depth'];
        foreach ($igus as $u) {
            if ($u['kind'] === 'panel') { $skipped['panels']++; continue; }
            $frames = GlassSpec::frames($u['formula']);
            if (!$frames) { $skipped['single']++; continue; }
            $count++;
            $W = $u['w'];
            $H = $u['h'];
            if (!empty($u['bars'])) {
                $b = $u['bars'];
                $lens = array_merge($b['v_lens'] ?? array_fill(0, count($b['v_pos'] ?? []), (float)($b['v_len'] ?? 0)),
                    $b['h_lens'] ?? array_fill(0, count($b['h_pos'] ?? []), (float)($b['h_len'] ?? 0)));
                $m = array_sum(array_map('floatval', $lens)) / 1000;
                $glassBars[] = ['mark' => $u['mark'] . ($u['where'] !== '' ? ' ' . $u['where'] : ''), 'formula' => $u['formula'],
                    'igu_w' => (int)round($W), 'igu_h' => (int)round($H), 'name' => (string)($b['name'] ?? ''), 'hex' => (string)($b['hex'] ?? ''),
                    'text' => (string)($b['text'] ?? ''), 'pieces' => count($lens), 'm' => round($m, 2), 'crosses' => (int)($b['crosses'] ?? 0)];
                $bk = (string)($b['name'] ?? '');
                $barsSum[$bk] ??= ['name' => $bk, 'hex' => (string)($b['hex'] ?? ''), 'igus' => 0, 'pieces' => 0, 'm' => 0.0, 'crosses' => 0];
                $barsSum[$bk]['igus']++;
                $barsSum[$bk]['pieces'] += count($lens);
                $barsSum[$bk]['m'] = round($barsSum[$bk]['m'] + $m, 2);
                $barsSum[$bk]['crosses'] += (int)($b['crosses'] ?? 0);
            }
            $isShaped = $u['shape'] !== null;
            if ($isShaped) $skipped['shaped']++;
            $perimIgu = self::iguPerim($W, $H, $isShaped ? $u['sides'] : null);
            $n = count($frames);
            foreach ($frames as $k => $f) {
                $mark = $u['mark'] . ($u['where'] !== '' ? ' ' . $u['where'] : '') . ($n > 1 ? ' к' . ($k + 1) : '');
                if ($f['mm'] <= 0) { $warn['mm:' . $u['formula']] = self::noWidth($u['formula']); continue; }
                // Газ: из формулы (4-16Ar-4) или опцией заполнения «Аргон» / «Криптон» (формула без газа)
                $optGas = !$f['gas'] && preg_match('/(argon|аргон)|(krypton|криптон)/iu', implode(' ', $u['opts']), $gm) ? (!empty($gm[2]) ? 'Kr' : 'Ar') : null;
                if ($f['gas'] || $optGas) $gas[$f['gas'] ?: $optGas]++;
                $kind = self::kindOf($u['opts'], $f['type']);
                $gk = $resolved[$f['mm'] . '|' . $kind] ??= self::resolve($groups, $spacers, $f['mm'], $kind, $opt, $warn);
                $groups[$gk]['orders'][$u['order']] = true;
                [$fw, $fh] = self::frameSize($W, $H, $opt);
                if ($fw <= 0 || $fh <= 0) { $warn['small:' . $u['mark']] = "Стеклопакет {$u['mark']} (" . round($W) . '×' . round($H) . ') меньше рамки — не посчитан'; continue; }
                $seal += self::sealKg($perimIgu, $f['mm'], $opt);
                if ($isShaped) {
                    $pf = self::shapePerim($u['sides'], $d, $perimIgu);
                    $groups[$gk]['shaped'][] = $pf;
                    $shaped[] = ['group' => $gk, 'mark' => $mark, 'formula' => $u['formula'], 'igu_w' => (int)round($W), 'igu_h' => (int)round($H),
                        'note' => $u['shape'], 'igu_perimeter' => (int)round($perimIgu), 'perimeter' => (int)round($pf)];
                    continue;
                }
                $groups[$gk]['frames'][] = ['w' => $fw, 'h' => $fh, 'mark' => $mark];
            }
        }

        // Группы: раскрой на каждую длину хлыста, выбор, пачки
        $outGroups = [];
        $frameRows = [];
        $use = ['key' => [], 'joint' => [], 'butyl_m' => 0.0, 'sieve_g' => 0.0];
        foreach ($groups as $key => $g) {
            $plans = array_map(fn($v) => self::variant($g, $v, $opt), $g['vars']);
            $pick = (int)($barPick[$key] ?? 0);
            $chosen = null;
            foreach ($plans as $p) if ($p['bar'] === $pick) $chosen = $p;
            if (!$chosen) {
                $sorted = $plans;
                // сначала — где все отрезки помещаются в хлыст (короткий хлыст с выброшенными отрезками не «дешевле»)
                usort($sorted, fn($a, $b) => [$a['over'], $a['bought'], $a['bars_n'], -$a['bar']] <=> [$b['over'], $b['bought'], $b['bars_n'], -$b['bar']]);
                $chosen = $sorted[0];
            }
            foreach ($chosen['warn'] as $wk => $wt) $warn[$wk] = $wt;
            $note = null;
            if ($opt['mode'] === 'bundle' && $chosen['pieces']) {
                $eco = count(CutOptimizer::run($chosen['pieces'], $chosen['bar'], $opt['kerf'], $opt['trim'], 0, 0.0)['bars']);
                if ($chosen['bars_n'] > $eco && $chosen['bars_n'] > $eco * 1.05) {
                    $note = "Пачками одинаковых хлыстов — {$chosen['bars_n']} хл., с наименьшими отходами — $eco хл. (на " . ($chosen['bars_n'] - $eco)
                        . ' меньше): можно переключить раскрой на «меньше отходов»';
                }
            }
            $a = $chosen['article'];
            $netM = $chosen['net'] / 1000;
            $boughtM = $chosen['bought'] / 1000;
            $shapedM = array_sum($g['shaped']) / 1000;
            $shapedBars = $g['shaped'] ? self::shapedBars($g['shaped'], $chosen['bar'], $opt) : 0;
            $outGroups[] = [
                'key' => $key, 'w' => $g['w'], 'kind' => $g['kind'], 'butyl' => $g['butyl'], 'build' => $chosen['build'],
                'spacer' => ['sku' => $a['sku'] ?? null, 'name' => $a['name'] ?? $g['name'], 'article_id' => $a ? (int)$a['id'] : null, 'virtual' => !$a],
                'bar' => $chosen['bar'],
                'variants' => array_map(fn($p) => ['bar' => $p['bar'], 'bars' => $p['bars_n'], 'metres' => round($p['bought'] / 1000, 2),
                    'waste_pct' => self::pct($p['bought'] - $p['net'], $p['bought']), 'sku' => $p['article']['sku'] ?? null, 'article_id' => $p['article'] ? (int)$p['article']['id'] : null], $plans),
                'bars_total' => $chosen['bars_n'], 'metres' => round($boughtM, 2), 'net_m' => round($netM, 2),
                'waste_pct' => self::pct($chosen['bought'] - $chosen['net'], $chosen['bought']),
                'frames' => count($g['frames']), 'pieces' => count($chosen['pieces']),
                'shaped_frames' => count($g['shaped']), 'shaped_m' => round($shapedM, 2), 'shaped_bars' => $shapedBars,
                'mode' => $opt['mode'], 'bundles' => self::bundles($chosen['bars'], $opt['bundle']), 'note' => $note,
                'orders' => array_map('strval', array_keys($g['orders'])),
            ];
            // Рамки для сборки: одинаковые (размер, группа, сборка) — вместе, по всем заказам
            foreach ($g['frames'] as $f) {
                $fk = $f['w'] . 'x' . $f['h'] . '|' . $key . '|' . $chosen['build'];
                $frameRows[$fk] ??= ['w' => $f['w'], 'h' => $f['h'], 'group' => $key, 'build' => $chosen['build'], 'qty' => 0, 'marks' => [],
                    'perimeter' => round(2 * ($f['w'] + $f['h']), 1), 'parts' => self::parts($f, $chosen['build'], $chosen['bar'] - $opt['trim'], $opt)['list']];
                $frameRows[$fk]['qty']++;
                $frameRows[$fk]['marks'][] = $f['mark'];
            }
            // Соединители и метры рамки — по ширине
            $wk = self::mm($g['w']);
            $use['key'][$wk] = ($use['key'][$wk] ?? 0) + $chosen['keys'];
            $use['joint'][$wk] = ($use['joint'][$wk] ?? 0) + $chosen['joints'] + self::shapedJoints($g['shaped'], $chosen['bar'], $opt);
            if (!$g['butyl']) $use['butyl_m'] += self::frameMetres($g['frames'], $g['shaped']);
            $use['sieve_g'] += self::sieveGrams($g['frames'], $g['shaped'], $g['w'], $opt);
            $use['spacer'][$key] = ['name' => $outGroups[count($outGroups) - 1]['spacer']['name'], 'w' => $g['w'], 'article' => $a, 'bars' => $chosen['bars_n'] + $shapedBars,
                'bar' => $chosen['bar'], 'net' => $netM + $shapedM];
        }
        usort($outGroups, fn($a, $b) => [$a['w'], $a['kind'], $a['butyl']] <=> [$b['w'], $b['kind'], $b['butyl']]);
        $frameRows = array_values($frameRows);
        usort($frameRows, fn($a, $b) => [$a['group'], -$a['w'], -$a['h']] <=> [$b['group'], -$b['w'], -$b['h']]);

        return [
            'igu_count' => $count, 'skipped' => $skipped,
            'groups' => $outGroups, 'frames' => $frameRows, 'shaped' => $shaped,
            'glass_bars' => $glassBars, 'glass_bars_sum' => array_values($barsSum),
            'consumables' => self::consumables($use, $seal, $articles, $opt, $money, $suppliers, $warn),
            'argon' => $gas['Ar'], 'krypton' => $gas['Kr'],
            'warnings' => array_values($warn),
        ];
    }

    /**
     * Один стеклопакет своей сборки — для цены изделия (Engine): те же камеры, выбор спейсера (с запасными вариантами), рамки,
     * отрезки (parts), нормы тиокола, бутила и сита, что в plan(), но без раскроя по хлыстам: спейсер — метрами (сумма отрезков
     * рамки, у фигурного — длина рамки по контуру). Хлыст — самый длинный из вариантов группы: от него у гибки зависит число
     * частей и прямых соединителей (раскрой заказа сам выберет хлыст с меньшей покупкой).
     * @param float $w ширина стеклопакета, мм
     * @param float $h высота, мм
     * @param list<string> $opts коды опций стекла (тёплая рамка — warm)
     * @param ?array $sides стороны фигурного стеклопакета (len, corner1, arc, r) — рамка гнётся по контуру; null — прямоугольный
     * @param array $opt options()
     * @param list<array> $articles включённые материалы ролей ROLES (цена — уже в тенге)
     * @return array{use: array, warnings: array<string,string>} use — для mergeUse() и materials()
     */
    public static function forIgu(float $w, float $h, string $formula, array $opts, ?array $sides, array $opt, array $articles): array
    {
        $use = self::emptyUse();
        $warn = [];
        $groups = [];
        $spacers = self::spacers($articles);
        $perimIgu = self::iguPerim($w, $h, $sides);
        $size = round($w) . '×' . round($h);
        foreach (GlassSpec::frames($formula) as $f) {
            if ($f['mm'] <= 0) { $warn['mm:' . $formula] = self::noWidth($formula); continue; }
            $gk = self::resolve($groups, $spacers, $f['mm'], self::kindOf($opts, $f['type']), $opt, $warn);
            $use['seal_kg'] += self::sealKg($perimIgu, $f['mm'], $opt);
            [$fw, $fh] = self::frameSize($w, $h, $opt);
            if ($fw <= 0 || $fh <= 0) { $warn['small:' . $size] = "Стеклопакет $size меньше рамки — рамка не посчитана"; continue; }
            $g = $groups[$gk];
            $v = $g['vars'][count($g['vars']) - 1];
            $frames = $shaped = [];
            if ($sides) {
                $shaped[] = self::shapePerim($sides, $opt['seal_depth'], $perimIgu);
                [$net, $keys, $joints] = [$shaped[0], 0, self::shapedJoints($shaped, $v['bar'], $opt)];
            } else {
                $p = self::parts(['w' => $fw, 'h' => $fh, 'mark' => "стеклопакета $size"], $v['build'], $v['bar'] - $opt['trim'], $opt);
                if ($p['error']) { $warn['part:' . $size] = $p['error']; continue; }
                $frames[] = ['w' => $fw, 'h' => $fh];
                [$net, $keys, $joints] = [array_sum(array_column($p['pieces'], 'len')), $p['keys'], $p['joints']];
            }
            $wk = self::mm($g['w']);
            $use['spacer'][$gk] ??= ['name' => $v['article']['name'] ?? $g['name'], 'w' => $g['w'], 'kind' => $g['kind'], 'article' => $v['article'], 'bar' => $v['bar'], 'net' => 0.0];
            $use['spacer'][$gk]['net'] += $net / 1000;
            if ($keys) $use['key'][$wk] = ($use['key'][$wk] ?? 0) + $keys;
            if ($joints) $use['joint'][$wk] = ($use['joint'][$wk] ?? 0) + $joints;
            if (!$g['butyl']) $use['butyl_m'] += self::frameMetres($frames, $shaped);
            $use['sieve_g'] += self::sieveGrams($frames, $shaped, $g['w'], $opt);
        }
        return ['use' => $use, 'warnings' => $warn];
    }

    /** Пустой расход стеклопакетов: spacer [группа → name, w, kind, article, bar, net (м)], key / joint [ширина → шт], бутил (м рамки), сито (г), тиокол (кг). */
    public static function emptyUse(): array
    {
        return ['spacer' => [], 'key' => [], 'joint' => [], 'butyl_m' => 0.0, 'sieve_g' => 0.0, 'seal_kg' => 0.0];
    }

    /** Сложить расход стеклопакетов (forIgu) — например, всех стеклопакетов изделия. */
    public static function mergeUse(?array $to, array $add): array
    {
        $to ??= self::emptyUse();
        foreach ($add['spacer'] as $k => $s) {
            if (isset($to['spacer'][$k])) $to['spacer'][$k]['net'] += $s['net'];
            else $to['spacer'][$k] = $s;
        }
        foreach (['key', 'joint'] as $c) foreach ($add[$c] as $w => $n) $to[$c][$w] = ($to[$c][$w] ?? 0) + $n;
        foreach (['butyl_m', 'sieve_g', 'seal_kg'] as $c) $to[$c] += $add[$c];
        return $to;
    }

    /**
     * Строки расхода стеклопакетов своей сборки для цены изделия (use — сумма forIgu по изделию): спейсер — метрами с запасом
     * на раскрой (spacer_waste_pct), цена за метр (у спейсера «за хлыст» — цена ÷ длина хлыста); уголки, прямые соединители,
     * бутил, тиокол, сито — как в consumables() (отход материала, граммы, целые штуки; основа и отвердитель тиокола не нужны).
     * Нет материала в справочнике — строка с article_id null и ценой 0. $warn — замечания (единица бутила, тиокола, сита не кг и не г).
     * @return list<array{code: string, name: string, w: ?float, qty: float, unit: string, net: float, sku: ?string, article_id: ?int, price: float}>
     */
    public static function materials(array $use, array $articles, array $opt, array &$warn = []): array
    {
        $out = [];
        $sp = $use['spacer'];
        uasort($sp, fn($a, $b) => $a['w'] <=> $b['w']);
        foreach ($sp as $gk => $s) {
            $a = $s['article'];
            $perM = $a && in_array(mb_strtolower(trim((string)$a['unit'])), self::METRE, true);
            $out[] = ['code' => 'spacer', 'group' => (string)$gk, 'kind' => $s['kind'], 'name' => $s['name'], 'w' => $s['w'],
                'qty' => round($s['net'] * (1 + $opt['spacer_waste_pct'] / 100), 3), 'unit' => 'м', 'net' => round($s['net'], 3),
                'sku' => $a['sku'] ?? null, 'article_id' => $a ? (int)$a['id'] : null,
                'price' => $a ? round($perM ? (float)$a['price'] : (float)$a['price'] / max(0.5, $s['bar'] / 1000), 2) : 0.0];
        }
        foreach (self::consumables(['spacer' => []] + $use, $use['seal_kg'], $articles, $opt, true, [], $warn) as $c) {
            if ($c['code'] === 'seal_a' || $c['code'] === 'seal_b') continue;
            $c['price'] ??= 0.0;
            $out[] = $c;
        }
        return $out;
    }

    /** Спейсеры справочника (роль spacer с шириной рамки) — по id. */
    private static function spacers(array $articles): array
    {
        $list = array_values(array_filter($articles, fn($a) => ($a['role'] ?? '') === 'spacer' && (float)($a['spacer_w'] ?? 0) > 0));
        usort($list, fn($a, $b) => (int)$a['id'] <=> (int)$b['id']);
        return $list;
    }

    /** Периметр стеклопакета, мм: фигурный — по сторонам контура, прямоугольный — 2 × (ширина + высота). */
    private static function iguPerim(float $w, float $h, ?array $sides): float
    {
        return $sides ? (float)array_sum(array_column($sides, 'len')) : 2 * ($w + $h);
    }

    /** Наружный размер рамки: стеклопакет − 2 × глубина герметика. */
    private static function frameSize(float $w, float $h, array $opt): array
    {
        return [round($w - 2 * $opt['seal_depth'], 1), round($h - 2 * $opt['seal_depth'], 1)];
    }

    /** Тиокол одной камеры, кг — по периметру стеклопакета: сечение шва = ширина рамки × глубина герметика. */
    private static function sealKg(float $perimIgu, float $mm, array $opt): float
    {
        return $perimIgu / 1000 * $mm * $opt['seal_depth'] * $opt['seal_density'] / 1000;
    }

    /** Метры рамок (прямоугольные — по периметру, фигурные — длина рамки) — для бутила. */
    private static function frameMetres(array $frames, array $shaped): float
    {
        return (array_sum(array_map(fn($f) => 2 * ($f['w'] + $f['h']), $frames)) + array_sum($shaped)) / 1000;
    }

    /** Молекулярное сито, г: по всем сторонам рамки или по двум длинным (igu_sieve_sides), × норма × ширина рамки. */
    private static function sieveGrams(array $frames, array $shaped, float $w, array $opt): float
    {
        $m = $opt['sieve_sides'] === 2 ? (array_sum(array_map(fn($f) => 2 * max($f['w'], $f['h']), $frames)) + array_sum($shaped) / 2) / 1000 : self::frameMetres($frames, $shaped);
        return $m * $opt['sieve_gm'] * $w;
    }

    /** Прямые соединители фигурных рамок: по одному на каждую часть (рамка длиннее хлыста — несколько частей). */
    private static function shapedJoints(array $shaped, int $bar, array $opt): int
    {
        return (int)array_sum(array_map(fn($pf) => max(1, (int)ceil($pf / max(1, $bar - $opt['trim']) - 1e-9)), $shaped));
    }

    private static function noWidth(string $formula): string
    {
        return "Формула «{$formula}»: у камеры не указана ширина рамки — рамка не посчитана";
    }

    /** Группа спейсера для камеры: из справочника (с запасными вариантами) или виртуальная. Возвращает ключ группы. */
    private static function resolve(array &$groups, array $spacers, float $mm, string $kind, array $opt, array &$warn): string
    {
        $wantB = $opt['pref'] === 'butyl';
        $other = $kind === 'warm' ? 'alu' : 'warm';
        $wl = self::mm($mm);
        $kindName = ['warm' => 'тёплой рамки', 'alu' => 'алюминиевой рамки'];
        foreach ([[$kind, $wantB], [$other, $wantB], [$kind, !$wantB], [$other, !$wantB]] as $i => [$k, $b]) {
            $list = array_values(array_filter($spacers, fn($a) => abs((float)$a['spacer_w'] - $mm) < 0.05
                && (($a['spacer_kind'] ?? '') === 'warm' ? 'warm' : 'alu') === $k && (bool)(int)($a['spacer_butyl'] ?? 0) === $b));
            if (!$list) continue;
            $key = self::key($mm, $k, $b);
            if ($i > 0) {
                // fbk — взят спейсер другого вида (тёплый ↔ алюминиевый): в расчёте изделия тоже предупреждение; fb — только с бутилом ↔ без
                $warn[($i % 2 ? 'fbk' : 'fb') . ":$wl|$kind"] = 'Спейсера ' . $wl . ' мм ' . ($i !== 2 ? '(' . $kindName[$kind] . ') ' : '') . ($i >= 2 ? ($wantB ? 'с бутилом ' : 'без бутила ') : '')
                    . 'нет в справочнике — взят «' . $list[0]['name'] . '»';
            }
            $groups[$key] ??= self::group($key, $mm, $k, $b, $list, $opt);
            return $key;
        }
        $key = self::key($mm, $kind, $wantB);
        $warn["none:$wl"] ??= "Спейсера $wl мм нет в справочнике («Номенклатура», роль «Стеклопакет: спейсер») — длины хлыстов из настроек: "
            . implode(', ', $wantB ? $opt['bars_butyl'] : $opt['bars_plain']) . ' мм';
        $groups[$key] ??= self::group($key, $mm, $kind, $wantB, [], $opt);
        return $key;
    }

    /** Новая группа: варианты длины хлыста (у артикула своя длина; нет — из настроек), сборка рамки. */
    private static function group(string $key, float $mm, string $kind, bool $butyl, array $list, array $opt): array
    {
        $def = $butyl ? $opt['bars_butyl'] : $opt['bars_plain'];
        $vars = [];
        foreach ($list as $a) {
            $build = in_array($a['spacer_build'] ?? null, ['cut', 'bend'], true) ? $a['spacer_build'] : $opt['build_default'];
            foreach ((int)($a['whip_len'] ?? 0) >= 500 ? [(int)$a['whip_len']] : $def as $len) $vars[$len] ??= ['bar' => $len, 'article' => $a, 'build' => $build];
        }
        if (!$list) foreach ($def as $len) $vars[$len] = ['bar' => $len, 'article' => null, 'build' => $opt['build_default']];
        ksort($vars);
        return ['key' => $key, 'w' => $mm, 'kind' => $kind, 'butyl' => $butyl, 'vars' => array_values($vars),
            'name' => 'Спейсер ' . self::mm($mm) . ' мм' . ($kind === 'warm' ? ' тёплый' : '') . ($butyl ? ' с бутилом' : ' без бутила'),
            'frames' => [], 'shaped' => [], 'orders' => []];
    }

    /** Раскрой группы на одну длину хлыста. */
    private static function variant(array $g, array $v, array $opt): array
    {
        $usable = $v['bar'] - $opt['trim'];
        $pieces = [];
        $keys = $joints = 0;
        $warn = [];
        foreach ($g['frames'] as $f) {
            $p = self::parts($f, $v['build'], $usable, $opt);
            if ($p['error']) { $warn['part:' . $f['mark']] = $p['error']; continue; }
            foreach ($p['pieces'] as $x) $pieces[] = $x;
            $keys += $p['keys'];
            $joints += $p['joints'];
        }
        $over = array_values(array_filter($pieces, fn($p) => $p['len'] > $usable + 1e-6));
        foreach ($over as $p) $warn['over:' . $p['mark']] = "Рамка {$p['mark']}: отрезок " . self::mm($p['len']) . " мм длиннее хлыста {$v['bar']} мм — в раскрой не вошёл";
        $fit = array_values(array_filter($pieces, fn($p) => $p['len'] <= $usable + 1e-6));
        $bars = $opt['mode'] === 'economy' ? CutOptimizer::run($fit, $v['bar'], $opt['kerf'], $opt['trim'], 0, 0.0)['bars'] : self::bundlePack($fit, $usable, $opt['kerf']);
        return ['bar' => $v['bar'], 'article' => $v['article'], 'build' => $v['build'], 'pieces' => $fit, 'bars' => $bars, 'bars_n' => count($bars),
            'bought' => count($bars) * $v['bar'], 'net' => array_sum(array_column($fit, 'len')), 'keys' => $keys, 'joints' => $joints, 'warn' => $warn, 'over' => count($over)];
    }

    /**
     * Отрезки одной рамки: pieces — для раскроя (len, label, mark), list — для сборки (len, n, label), keys / joints — соединители.
     */
    private static function parts(array $f, string $build, float $usable, array $opt): array
    {
        $res = ['pieces' => [], 'list' => [], 'keys' => 0, 'joints' => 0, 'error' => null];
        if ($build === 'bend') {
            $L = 2 * ($f['w'] + $f['h']) - 4 * $opt['bend_deduct'];
            if ($L <= 0) return ['error' => "Рамка {$f['mark']}: длина гибки меньше нуля — проверьте поправку на угол"] + $res;
            // Длиннее хлыста — почти равными частями (последняя добирает остаток)
            $n = max(1, (int)ceil($L / max(1, $usable) - 1e-9));
            do {
                $base = round($L / $n, 1);
                $last = round($L - $base * ($n - 1), 1);
            } while (max($base, $last) > $usable + 1e-6 && ++$n < 50);
            for ($i = 1; $i <= $n; $i++) {
                $len = $i < $n ? $base : $last;
                $label = $n === 1 ? 'рамка (гнуть)' : "рамка, часть $i из $n";
                $res['pieces'][] = ['len' => $len, 'label' => $label, 'mark' => $f['mark']];
                $res['list'][] = ['len' => $len, 'n' => 1, 'label' => $label];
            }
            $res['joints'] = $n;
            return $res;
        }
        $a = round($f['w'] - 2 * $opt['key_deduct'], 1);
        $b = round($f['h'] - 2 * $opt['key_deduct'], 1);
        if ($a <= 0 || $b <= 0) return ['error' => "Рамка {$f['mark']}: после вычета уголков отрезок меньше нуля — проверьте вычет"] + $res;
        foreach ([[$a, 'верх/низ'], [$a, 'верх/низ'], [$b, 'бок'], [$b, 'бок']] as [$len, $label]) $res['pieces'][] = ['len' => $len, 'label' => $label, 'mark' => $f['mark']];
        $res['list'] = [['len' => $a, 'n' => 2, 'label' => 'верх/низ'], ['len' => $b, 'n' => 2, 'label' => 'бок']];
        $res['keys'] = 4;
        return $res;
    }

    /**
     * Раскрой «пачками»: сначала хлысты из одинаковых отрезков (сколько их влезает в хлыст), остаток хлыста такой
     * пачки добирается одинаково во всех её хлыстах более короткими отрезками (если их хватает на все хлысты пачки);
     * что осталось — обычным раскроем (FFD / BFD). Отрезки из одного хлыста не теряются и не длиннее хлыста.
     */
    private static function bundlePack(array $pieces, float $usable, float $kerf): array
    {
        $by = [];
        foreach ($pieces as $p) $by[sprintf('%.1f', $p['len'])][] = $p;
        uksort($by, fn($a, $b) => (float)$b <=> (float)$a);
        $lens = array_keys($by);
        $bars = [];
        foreach ($lens as $L) {
            $len = (float)$L;
            $k = (int)floor(($usable + $kerf + 1e-6) / ($len + $kerf));
            $f = $k >= 2 ? intdiv(count($by[$L]), $k) : 0;
            if ($f < 1) continue;
            $stack = [];
            for ($i = 0; $i < $f; $i++) $stack[] = array_splice($by[$L], 0, $k);
            $free = $usable - $k * ($len + $kerf);
            // Добор: тот же набор коротких отрезков в каждый хлыст пачки
            foreach ($lens as $L2) {
                $len2 = (float)$L2;
                if ($len2 >= $len || count($by[$L2]) < $f) continue;
                $m = 0;
                while ($free + 1e-6 >= $len2 && ($m + 1) * $f <= count($by[$L2])) { $free -= $len2 + $kerf; $m++; }
                if ($m) foreach ($stack as $i => $_) array_push($stack[$i], ...array_splice($by[$L2], 0, $m));
            }
            foreach ($stack as $s) $bars[] = ['pieces' => $s, 'free' => round(max(0, $free)), 'used' => round(array_sum(array_column($s, 'len')), 1), 'remnant' => false];
        }
        $left = [];
        foreach ($by as $list) foreach ($list as $p) $left[] = $p;
        foreach (CutOptimizer::run($left, $usable, $kerf, 0, 0, 0.0)['bars'] as $b) $bars[] = $b;
        return $bars;
    }

    /** Одинаковые хлысты → рисунки (по убыванию числа хлыстов) → пачки не больше $size хлыстов. */
    private static function bundles(array $bars, int $size): array
    {
        $pat = [];
        foreach ($bars as $b) {
            $ps = $b['pieces'];
            usort($ps, fn($x, $y) => [$y['len'], $x['label']] <=> [$x['len'], $y['label']]);
            $key = implode('|', array_map(fn($p) => sprintf('%.1f', $p['len']), $ps));
            $pat[$key] ??= ['bars' => [], 'free' => (int)round($b['free'])];
            $pat[$key]['bars'][] = $ps;
        }
        $list = array_values($pat);
        usort($list, fn($a, $b) => [count($b['bars']), $a['free']] <=> [count($a['bars']), $b['free']]);
        $out = [];
        $n = 0;
        foreach ($list as $p) {
            foreach (array_chunk($p['bars'], max(1, $size)) as $chunk) {
                $pieces = [];
                foreach ($chunk[0] as $i => $p0) {
                    $pieces[] = ['len' => round((float)$p0['len'], 1), 'label' => implode(', ', array_values(array_unique(array_map(fn($bar) => $bar[$i]['label'], $chunk)))),
                        'marks' => array_map(fn($bar) => $bar[$i]['mark'], $chunk)];
                }
                $out[] = ['n' => ++$n, 'count' => count($chunk), 'pieces' => $pieces, 'text' => self::text($pieces), 'free' => $p['free']];
            }
        }
        return $out;
    }

    /** «4 × 1188 + 1 × 500» — отрезки хлыста подряд по длинам. */
    private static function text(array $pieces): string
    {
        $c = [];
        foreach ($pieces as $p) { $k = self::mm($p['len']); $c[$k] = ($c[$k] ?? 0) + 1; }
        return implode(' + ', array_map(fn($k, $n) => "$n × $k", array_keys($c), $c));
    }

    /** Хлыстов на фигурные рамки (гнутся по месту целыми кусками не длиннее хлыста). */
    private static function shapedBars(array $perims, int $bar, array $opt): int
    {
        $usable = $bar - $opt['trim'];
        $pieces = [];
        foreach ($perims as $pf) {
            $n = max(1, (int)ceil($pf / max(1, $usable) - 1e-9));
            for ($i = 0; $i < $n; $i++) $pieces[] = ['len' => $pf / $n];
        }
        return count(CutOptimizer::run($pieces, $bar, $opt['kerf'], $opt['trim'], 0, 0.0)['bars']);
    }

    /**
     * Периметр рамки фигурного стеклопакета (≈): контур стеклопакета, сдвинутый внутрь на глубину герметика —
     * в каждом углу α минус 2·d·ctg(α/2), у дуги минус d × угол дуги.
     */
    private static function shapePerim(array $sides, float $d, float $perim): float
    {
        $p = $perim;
        foreach ($sides as $s) {
            $a = max(10.0, min(179.0, (float)($s['corner1'] ?? 90)));
            $p -= 2 * $d / tan(deg2rad($a / 2));
            if (!empty($s['arc']) && (float)($s['r'] ?? 0) > 0) $p -= $d * (float)$s['len'] / (float)$s['r'];
        }
        return $p > 0 ? $p : max(0.0, $perim - 8 * $d);
    }

    /** Расход материалов: спейсер, уголки, прямые соединители, бутил, тиокол (с делением на основу и отвердитель), сито. */
    private static function consumables(array $use, float $sealKg, array $articles, array $opt, bool $money, array $suppliers, array &$warn): array
    {
        $byRole = function (string $role, ?float $w = null) use ($articles): ?array {
            $list = array_values(array_filter($articles, fn($a) => ($a['role'] ?? '') === $role));
            usort($list, fn($a, $b) => (int)$a['id'] <=> (int)$b['id']);
            if ($w === null) return $list[0] ?? null;
            foreach ($list as $a) if ((float)($a['spacer_w'] ?? 0) > 0 && abs((float)$a['spacer_w'] - $w) < 0.05) return $a;
            foreach ($list as $a) if ((float)($a['spacer_w'] ?? 0) <= 0) return $a; // без ширины — подходит к любой
            return null;
        };
        $row = function (string $code, string $name, ?float $w, float $qty, string $unit, ?array $a, bool $kg = false, bool $pcs = false) use ($money, $suppliers, &$warn): array {
            $net = $qty;
            $waste = $a ? (float)($a['waste_pct'] ?? 0) : 0.0;
            if ($waste > 0) $qty *= 1 + $waste / 100;
            $u = $a ? mb_strtolower(trim((string)$a['unit'])) : '';
            if ($kg && $a) {
                if (in_array($u, ['г', 'гр', 'гр.', 'g'], true)) { $qty *= 1000; $net *= 1000; $unit = (string)$a['unit']; }
                elseif (!in_array($u, ['кг', 'kg', 'кг.'], true)) $warn['unit:' . $a['id']] = "У материала «{$a['name']}» единица «{$a['unit']}» — расход посчитан в кг";
            }
            $qty = $pcs ? (float)ceil(round($qty, 6)) : round($qty, 3);
            $price = $a && $money ? (float)$a['price'] : null;
            return ['code' => $code, 'name' => $a['name'] ?? $name, 'w' => $w, 'qty' => $qty, 'unit' => $unit, 'net' => $pcs ? (int)ceil(round($net, 6)) : round($net, 3),
                'waste_pct' => $waste, 'sku' => $a['sku'] ?? null, 'article_id' => $a ? (int)$a['id'] : null,
                'supplier_id' => $a && $a['supplier_id'] !== null ? (int)$a['supplier_id'] : null,
                'supplier' => $a && $a['supplier_id'] !== null ? ($suppliers[(int)$a['supplier_id']] ?? null) : null,
                'price' => $price, 'cost' => $price !== null ? round($qty * $price, 2) : null];
        };
        $out = [];
        $sp = $use['spacer'] ?? [];
        uasort($sp, fn($a, $b) => $a['w'] <=> $b['w']);
        foreach ($sp as $gk => $s) {
            $a = $s['article'];
            $perM = $a && in_array(mb_strtolower(trim((string)$a['unit'])), self::METRE, true);
            $m = $s['bars'] * $s['bar'] / 1000;
            $price = $a && $money ? (float)$a['price'] : null;
            $out[] = ['code' => 'spacer', 'group' => (string)$gk, 'name' => $s['name'], 'w' => $s['w'], 'qty' => $s['bars'], 'unit' => 'хлыст', 'bar' => $s['bar'], 'metres' => round($m, 2),
                'net' => round($s['net'], 2), 'waste_pct' => 0.0, 'sku' => $a['sku'] ?? null, 'article_id' => $a ? (int)$a['id'] : null,
                'supplier_id' => $a && $a['supplier_id'] !== null ? (int)$a['supplier_id'] : null,
                'supplier' => $a && $a['supplier_id'] !== null ? ($suppliers[(int)$a['supplier_id']] ?? null) : null,
                'price' => $price, 'price_per' => $a ? ($perM ? 'м' : 'хлыст') : null, 'cost' => $price !== null ? round(($perM ? $m : $s['bars']) * $price, 2) : null];
        }
        foreach (['key' => ['igu_key', 'Угловой соединитель рамки'], 'joint' => ['igu_joint', 'Прямой соединитель рамки']] as $code => [$role, $name]) {
            ksort($use[$code], SORT_NUMERIC);
            foreach ($use[$code] as $w => $n) if ($n > 0) $out[] = $row($code, "$name $w мм", (float)$w, (float)$n, 'шт', $byRole($role, (float)$w), false, true);
        }
        if ($use['butyl_m'] > 0 && $opt['butyl_gm'] > 0) $out[] = $row('butyl', 'Бутил', null, $use['butyl_m'] * $opt['butyl_gm'] / 1000, 'кг', $byRole('igu_butyl'), true);
        if ($sealKg > 0) {
            $s = $row('seal', 'Тиокол (вторичный герметик)', null, $sealKg, 'кг', $byRole('igu_seal'), true);
            $out[] = $s;
            $r = $opt['seal_ratio'];
            if ($r > 0) {
                $out[] = ['code' => 'seal_a', 'name' => 'Тиокол: основа (A)', 'w' => null, 'qty' => round($s['qty'] * $r / ($r + 1), 3), 'unit' => $s['unit'], 'net' => round($s['net'] * $r / ($r + 1), 3),
                    'waste_pct' => $s['waste_pct'], 'sku' => null, 'article_id' => null, 'supplier_id' => null, 'supplier' => null, 'price' => null, 'cost' => null];
                $out[] = ['code' => 'seal_b', 'name' => 'Тиокол: отвердитель (B)', 'w' => null, 'qty' => round($s['qty'] / ($r + 1), 3), 'unit' => $s['unit'], 'net' => round($s['net'] / ($r + 1), 3),
                    'waste_pct' => $s['waste_pct'], 'sku' => null, 'article_id' => null, 'supplier_id' => null, 'supplier' => null, 'price' => null, 'cost' => null];
            }
        }
        if ($use['sieve_g'] > 0) $out[] = $row('sieve', 'Молекулярное сито', null, $use['sieve_g'] / 1000, 'кг', $byRole('igu_sieve'), true);
        return $out;
    }

    private static function key(float $mm, string $kind, bool $butyl): string
    {
        return self::mm($mm) . '-' . $kind . '-' . ($butyl ? 'butyl' : 'plain');
    }

    /** Число без лишних нулей: 16, 15.5. */
    public static function mm(float $v): string
    {
        return rtrim(rtrim(number_format($v, 1, '.', ''), '0'), '.');
    }

    private static function pct(float $part, float $all): float
    {
        return $all > 0 ? round($part / $all * 100, 1) : 0.0;
    }
}
