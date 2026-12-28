<?php
declare(strict_types=1);

namespace App\Calc;

use App\Database;
use App\HttpException;

/** Доступ к справочникам с кэшем на время запроса. */
final class Catalog
{
    private array $cache = [];

    private function rows(string $table, string $where = 'active = 1', string $order = 'id'): array
    {
        return $this->cache["$table|$where"] ??= (function () use ($table, $where, $order) {
            $rows = Database::pdo()->query('SELECT * FROM ' . Database::table($table) . " WHERE $where ORDER BY $order")->fetchAll();
            if ($table !== 'articles') return $rows;
            foreach ($rows as $i => $row) {
                $rows[$i] = $this->cache['active#'.$row['id']] = $this->money($row);
            }
            return $rows;
        })();
    }

    /** Курс рубля, ₸ за 1 ₽ (0 — не задан). */
    public function rubRate(): float
    {
        return (float)str_replace(',', '.', (string)($this->settings()['rate_rub'] ?? 0));
    }

    /** Курс доллара, ₸ за 1 $ (0 — не задан). */
    public function usdRate(): float
    {
        return (float)str_replace(',', '.', (string)($this->settings()['rate_usd'] ?? 0));
    }

    /** Цена в рублях → в тенге по курсу (price_src и currency остаются для справки). */
    private function money(array $r): array
    {
        // Цена в долларах → в тенге по курсу доллара (как цена профиля за кг в $)
        if (($r['currency'] ?? 'KZT') === 'USD') {
            $r['price_src'] = (float)$r['price'];
            $rate = $this->usdRate();
            if ($rate > 0) $r['price'] = round((float)$r['price'] * $rate, 2);
            else $this->notices['rate_usd'] = 'Не задан курс доллара («Правила конструктора → Параметры расчёта») — цены в долларах посчитаны как тенге';
        }
        if (($r['currency'] ?? 'KZT') === 'RUB') {
            $r['price_src'] = (float)$r['price'];
            $rate = $this->rubRate();
            if ($rate > 0) $r['price'] = round((float)$r['price'] * $rate, 2);
            else $this->notices['rate_rub'] = 'Не задан курс рубля («Правила конструктора → Параметры расчёта») — цены в рублях посчитаны как тенге';
        }
        return $r;
    }

    public function systems(): array
    {
        return \App\Licence::filterSystems($this->rows('systems', 'active = 1', 'sort, id'));
    }

    /** Предупреждения о снятых с продажи (отключённых) записях, использованных в расчёте. */
    public array $notices = [];

    /**
     * Запись по id, в том числе отключённая: сохранённые расчёты, закупка и цех должны пересчитываться,
     * даже если позицию сняли с продажи. Для новых расчётов отключённые записи в конструкторе не предлагаются.
     */
    private function byId(string $table, int $id, string $what): ?array
    {
        $row = $this->cache["$table#$id"] ??= (function () use ($table, $id) {
            $s = Database::pdo()->prepare('SELECT * FROM ' . Database::table($table) . ' WHERE id = ?');
            $s->execute([$id]);
            return $s->fetch() ?: false;
        })();
        if (!$row) return null;
        if ($table === 'articles') $row = $this->money($row);
        if (isset($row['active']) && !(int)$row['active']) {
            $this->notices[$what . $id] = "$what «{$row['name']}» снят(а) с продажи (отключён в справочнике) — проверьте позицию";
        }
        return $row;
    }

    /** Одноразовый экземпляр каталога для контрольного расчёта без записи в БД. */
    public function trial(int $id, array $patch): void
    {
        $this->system($id);
        $this->cache["systems#$id"] = array_replace($this->cache["systems#$id"], $patch);
    }

    public function system(int $id): array
    {
        $s = $this->byId('systems', $id, 'Профиль') ?? throw new HttpException('Профильная система не найдена', 422);
        if (!\App\Licence::allowsSystem($s)) throw new HttpException('Профильная система не входит в лицензию',403);
        return self::withShared($s, $this->settings());
    }

    /** Эти три строки seed.sql используют высоты 58-й серии до сверки с каталогом. */
    public static function needsProfileSource(array $s): bool
    {
        return in_array($s['code'] ?? '', ['COMFORT', 'HIT', 'PREMIUM'], true)
            && (int)$s['depth_mm'] === 70 && (int)$s['frame_h'] === 63
            && (int)$s['sash_h'] === 77 && (int)$s['mullion_h'] === 82
            && trim((string)($s['data_source'] ?? '')) === '';
    }

    /** Общие правила для всех систем (миграция 117): поле системы, которое можно оставить пустым, и встроенное значение, если пусто и общее. */
    public const SHARED = [
        'weld_allow' => 3, 'mullion_add' => 3, 'glass_gap' => 0, 'bead_add' => null, 'bead_butt' => null,
        'reinf_inset' => 60, 'reinf_inset_sash' => null, 'reinf_inset_mullion' => 20, 'reinf_inset_sq' => null,
        'threshold_add' => 0, 'threshold_overlap' => null,
    ];

    /** Пустое поле системы — общее значение для её материала (Настройки: sysdef_pvc_* / sysdef_alu_*), иначе встроенное. Своё значение системы важнее. */
    public static function withShared(array $s, array $set): array
    {
        $mat = ($s['material'] ?? 'pvc') === 'alu' ? 'alu' : 'pvc';
        foreach (self::SHARED as $f => $def) {
            if (array_key_exists($f, $s) && $s[$f] !== null && $s[$f] !== '') continue;
            $v = trim((string)($set["sysdef_{$mat}_{$f}"] ?? ''));
            $s[$f] = $v !== '' && is_numeric($v) ? $v : ($def === null ? null : (string)$def);
        }
        return $s;
    }

    public function glass(int $id): ?array
    {
        return $this->byId('glass', $id, 'Заполнение');
    }

    /**
     * Артикулы системы по ролям. Для одной роли может быть несколько артикулов
     * (например, штапики под разную толщину стеклопакета) — возвращаем списки.
     * @return array<string, list<array>>
     */
    public function articlesForSystem(int $systemId): array
    {
        $out = [];
        foreach ($this->rows('articles', $systemId > 0 ? 'active = 1 AND system_id = '.$systemId : 'active = 1 AND (system_id IS NULL OR system_id = 0)') as $a) {
            if ((int)$a['system_id'] === $systemId) $out[$a['role']][] = $a;
        }
        return $out;
    }

    /** Первый действующий артикул вида conn_kind (пилястра, металл пилястры…): сначала своей системы, затем общий. */
    public function articleByKind(string $kind, int $systemId = 0): ?array
    {
        $general = null;
        $brand = $systemId ? (string)($this->system($systemId)['brand'] ?? '') : '';
        foreach ($this->rows('articles', 'active = 1 AND (system_id IS NULL OR system_id = '.$systemId.')') as $a) {
            if (($a['conn_kind'] ?? '') !== $kind) continue;
            if ($systemId && (int)$a['system_id'] === $systemId) return $a;
            // общий артикул: сначала того же бренда, что и система
            if ($a['system_id'] === null && (!$general || ($brand !== '' && ($a['fit_brand'] ?? '') === $brand && ($general['fit_brand'] ?? '') !== $brand))) $general = $a;
        }
        return $general;
    }

    /** Товар номенклатуры фурнитуры (с каталогом: поставщик, валюта). */
    public function hwArticle(int $id): ?array
    {
        if (!$id) return null;
        $all = $this->cache['hw_articles#enabled'] ??= array_column($this->rows('hw_articles'), null, 'id');
        $a = $all[$id] ?? ($this->rows('hw_articles', 'id = '.$id)[0] ?? null);
        if (!$a) return null;
        $cats = $this->cache['hw_catalogs#all'] ??= array_column($this->rows('hw_catalogs', '1 = 1'), null, 'id');
        return $a + ['catalog' => $cats[(int)$a['catalog_id']] ?? null];
    }

    /** Товары фурнитуры всех каталогов с этим узлом (slot) — замена детали на такую же другой фирмы. */
    public function hwArticlesBySlot(string $slot): array
    {
        if ($slot === '') return [];
        $by = $this->cache['hw_articles#slot'] ??= (function () {
            $cats = $this->cache['hw_catalogs#all'] ??= array_column($this->rows('hw_catalogs', '1 = 1'), null, 'id');
            $out = [];
            foreach ($this->rows('hw_articles', 'active = 1', 'sort, id') as $a) {
                if ((string)$a['slot'] === '' || empty($cats[(int)$a['catalog_id']]['active'])) continue;
                $out[(string)$a['slot']][] = $a + ['catalog' => $cats[(int)$a['catalog_id']]];
            }
            return $out;
        })();
        return $by[$slot] ?? [];
    }

    /** Состав опций фурнитуры: option_id → [[article_id, qty, per]]. */
    public function hwOptionItems(int $optionId): array
    {
        $by = $this->cache['hw_option_items#by'] ??= (function () {
            $out = [];
            foreach ($this->rows('hw_option_items', '1 = 1', 'sort, id') as $r) $out[(int)$r['option_id']][] = $r;
            return $out;
        })();
        return $by[$optionId] ?? [];
    }

    /** Параметры комплектации набора фурнитуры (цапфы, петли, низ створки…) — pw_hw_params. */
    public function hwParams(int $hardwareId): array
    {
        $by = $this->cache['hw_params#by'] ??= (function () {
            $out = [];
            try {
                foreach ($this->rows('hw_params', '1 = 1', 'sort, id') as $r) $out[(int)$r['hardware_id']][] = $r;
            } catch (\Throwable) {
            }
            return $out;
        })();
        return $by[$hardwareId] ?? [];
    }

    // Названия из https://crystallit.com/decors/podokonniki/ . Цвета — экранные приближения.
    public const SILL_DECORS = [
        'Альпийский сланец' => ['#555559','stone'],
        'Антик серый' => ['#c1bcb6','stone'],
        'Антрацит' => ['#393e44','solid'],
        'Белый глянцевый' => ['#f7f8f7','solid'],
        'Белый дуб, глянцевый' => ['#ebe4d5','wood'],
        'Белый дуб, матовый' => ['#ebe4d5','wood'],
        'Белый матовый' => ['#f7f8f7','solid'],
        'Белый сатин' => ['#f3f1ed','solid'],
        'Бристол, глянцевый' => ['#b39d85','stone'],
        'Бристол, матовый' => ['#b39d85','stone'],
        'Венге, глянцевый' => ['#4c3129','wood'],
        'Венге, матовый' => ['#4c3129','wood'],
        'Вилья' => ['#bfb4a9','stone'],
        'Глория' => ['#e0d7ca','stone'],
        'Графит clean touch' => ['#48484a','solid'],
        'Графит глубокий, глянцевый' => ['#36373a','solid'],
        'Золотой дуб, глянцевый' => ['#c48a47','wood'],
        'Золотой дуб, матовый' => ['#c48a47','wood'],
        'Кремовый' => ['#f4e9d2','solid'],
        'Махагон, глянцевый' => ['#783828','wood'],
        'Метелик' => ['#e2dad7','stone'],
        'Мрамор, глянцевый' => ['#dedbd7','stone'],
        'Мрамор, матовый' => ['#dedbd7','stone'],
        'Натуральный дуб, глянцевый' => ['#caa471','wood'],
        'Натуральный дуб, матовый' => ['#caa471','wood'],
        'Оранж' => ['#ed8327','solid'],
        'Орех, глянцевый' => ['#875136','wood'],
        'Орех, матовый' => ['#875136','wood'],
        'Палермо, глянцевый' => ['#c8bcb3','stone'],
        'Черный бархат' => ['#232325','solid'],
    ];

    public function crystallit(string $decor): array
    {
        if (!isset(self::SILL_DECORS[$decor])) throw new \App\HttpException('Выберите декор Crystallit заново',422);
        [$hex,$pattern]=self::SILL_DECORS[$decor];
        $name='Crystallit '.$decor;
        $matches=[];
        foreach ($this->rows('articles','active = 1 AND system_id IS NULL') as $a) {
            if ($a['role']!=='sill' || $a['system_id']!==null || !in_array($a['unit'],['м²','м2'],true)) continue;
            $label=preg_replace('/^подоконник\s+/iu','',trim($a['name']));
            if (mb_strtolower($label)===mb_strtolower($name)) $matches[]=$a;
        }
        $article=count($matches)===1 && $matches[0]['price']>0 ? $matches[0] : null;
        return compact('name','hex','pattern','article');
    }

    public function generalArticle(string $role): ?array
    {
        foreach ($this->rows('articles', 'active = 1 AND system_id IS NULL') as $a) {
            if ($role==='sill' && preg_match('/\bCrystallit\b/iu',$a['name']??'')) continue;
            if ($a['system_id'] === null && $a['role'] === $role) return $a;
        }
        return null;
    }

    /** Только проверенные аналоги. У 45 и 120 мм нет прямой пары. */
    public static function bridge(array $a,array $s): array
    {
        $w=(float)($a['dims']??0) ?: (float)$s['mullion_h'];
        return ['conn_kind'=>'bridge','addon_size'=>$w,'conn_width'=>$w,'conn_engage'=>0,'conn_face_in'=>$w,'conn_face_out'=>$w,'conn_axis'=>0]+$a;
    }

    public function forSeries(array $a, array $sys): ?array
    {
        if ((!$a['system_id'] || (int)$a['system_id']===(int)$sys['id']) &&
            (!$a['fit_brand'] || $a['fit_brand']===($sys['brand']??'')) &&
            (!$a['fit_depth'] || (int)$a['fit_depth']===(int)$sys['depth_mm'])) return $a;
        if ($a['fit_brand']!=='ПРОПЛЕКС' || ($sys['brand']??'')!=='ПРОПЛЕКС') return null;
        foreach (self::SERIES as $pair) {
            $sku = $pair[(int)$sys['depth_mm']] ?? null;
            if (!$sku || !in_array($a['sku'],$pair,true)) continue;
            foreach ($this->rows('articles') as $b) {
                if ($b['sku']===$sku && $b['role']==='addon' && $b['fit_brand']===$a['fit_brand']
                    && (int)$b['fit_depth']===(int)$sys['depth_mm'] && $b['conn_kind']===$a['conn_kind']
                    && (!$b['system_id'] || (int)$b['system_id']===(int)$sys['id'])) return $b;
            }
        }
        return null;
    }

    private const SERIES = [
        [58=>'PR 5.044',70=>'352'], [58=>'PR 5.021',70=>'PR 5.021.70'],
        [58=>'PR 5.056',70=>'PR 5.068.70'], [58=>'PR 5.022',70=>'PR 5.015.70'],
        [58=>'PR 5.058',70=>'355'], [58=>'PR 5.035',70=>'PR 5.035.70'], [58=>'546',70=>'362'],
    ];

    public static function addonSteelQty(array $a): int
    {
        return ($a['fit_brand'] ?? '') === 'ПРОПЛЕКС' && ($a['sku'] ?? '') === '147' ? 2 : 1;
    }

    /** Армирование при явном включении. Сохранённая привязка предприятия приоритетна. */
    public function addonMetal(array $art): ?array
    {
        if (!empty($art['reinf_id'])) return $this->article((int)$art['reinf_id']);
        if (($art['fit_brand'] ?? '') !== 'ПРОПЛЕКС') return null;
        $sku = match ($art['sku'] ?? '') {
            'PR 5.044', '352' => '81813208',
            'PR 5.056', 'PR 5.068.70' => 'PR-643-32',
            'PR 5.058', '355' => '81812655',
            'PR 5.035', 'PR 5.035.70' => '81803203',
            '545' => 'PR-634',
            '546', '147', '362' => 'PR-219',
            default => null,
        };
        if (!$sku) return null;
        $section = match ($sku) {
            '81813208' => ['208','C','20×13×80×13×20'],
            '81812655' => ['655','box','40×40×40×40'],
            '81803203' => ['203','box','30×20×30×20'],
            default => null,
        };
        $matches = [];
        if ($section) {
            foreach ($this->rows('reinf_catalog') as $r) {
                if ([(string)$r['code'], $r['shape'], $r['dims']] === $section) $matches[(int)$r['id']] = true;
            }
        }
        $fallback = null;
        foreach ($this->rows('articles') as $a) {
            if (!str_starts_with($a['role'], 'reinf_')) continue;
            if ($section && !empty($a['reinf_cat_id']) && !isset($matches[$a['reinf_cat_id']])) continue;
            if ($a['sku'] === $sku) return $a;
            if (isset($matches[$a['reinf_cat_id'] ?? 0])) $fallback ??= $a;
        }
        return $fallback;
    }

    public function article(int $id): ?array
    {
        if ($id <= 0) return null;
        return $this->cache['active#'.$id] ?? ($this->rows('articles','active = 1 AND id = '.$id)[0] ?? null);
    }

    public function glassById(): array
    {
        return array_column($this->rows('glass'), null, 'id');
    }

    /** Стеклопакеты со «Своей сборкой» в справочнике (pw_glass.igu_own = 1, и отключённые): id → true. До миграции 085 — пусто. */
    public function iguOwnIds(): array
    {
        return $this->cache['glass#igu_own'] ??= (function () {
            try {
                $ids = Database::pdo()->query('SELECT id FROM ' . Database::table('glass') . ' WHERE igu_own = 1')->fetchAll(\PDO::FETCH_COLUMN);
                return array_fill_keys(array_map('intval', $ids), true);
            } catch (\Throwable) {
                return [];
            }
        })();
    }

    /** Материалы стеклопакетов своей сборки (роли SpacerCut::ROLES): включённые, цена в рублях — уже в тенге. Один раз на запрос. */
    public function iguArticles(): array
    {
        return $this->cache['articles#igu'] ??= array_values(array_filter($this->rows('articles', "active = 1 AND role IN ('".implode("','", array_keys(SpacerCut::ROLES))."')"), fn($a) => array_key_exists((string)$a['role'], SpacerCut::ROLES)));
    }

    // Ограничение ассортимента для оконных комплектов AGB.
    private function withAxis(array $hw): array
    {
        if (($hw['kind'] ?? '') === 'door') return $hw;
        $name = (string)($hw['name'] ?? '');
        if (!empty($hw['brand_id'])) {
            foreach ($this->rows('brands', '1 = 1') as $brand) {
                if ((int)$brand['id'] === (int)$hw['brand_id']) {
                    $name .= ' ' . $brand['name'];
                    break;
                }
            }
        }
        if (preg_match('/\bAGB\b/iu', $name)) $hw['required_axis'] = 13;
        return $hw;
    }

    public function hardware(int $id): array
    {
        $hw = $this->byId('hardware', $id, 'Фурнитура') ?? throw new HttpException('Фурнитура не найдена', 422);
        if (!\App\Licence::allowsHwRow($hw)) throw new HttpException('Фурнитура этого бренда не входит в лицензию', 403);
        return $this->withAxis($hw);
    }

    /** Опции фурнитуры (карточки) — все активные. */
    public function hwOptions(): array
    {
        try { return $this->rows('hw_options', 'active = 1', 'sort, id'); } catch (\Throwable) { return []; }
    }

    /** Раскладка стеклопакета / фальш-переплёт (миграция 118): все включённые; нет таблицы — пусто. */
    public function glassBars(): array
    {
        try { return $this->rows('glass_bars', 'active = 1', 'sort, id'); } catch (\Throwable) { return []; }
    }

    public function glassBar(int $id): ?array
    {
        foreach ($this->glassBars() as $b) if ((int)$b['id'] === $id) return $b;
        return null;
    }

    public function glassOption(int $id): ?array
    {
        try { $list = $this->rows('glass_options', 'active = 1', 'sort, id'); } catch (\Throwable) { return null; }
        foreach ($list as $o) if ((int)$o['id'] === $id) return $o;
        return null;
    }

    /** Москитная система: выбранная или по умолчанию (is_default, иначе первая). Нет систем — null. */
    public function mosqSystem(int $id): ?array
    {
        $list = $this->rows('mosq_systems', 'active = 1', 'sort, id');
        foreach ($list as $s) if ((int)$s['id'] === $id) return $s;
        foreach ($list as $s) if ((int)$s['is_default']) return $s;
        return $list[0] ?? null;
    }

    public function mosqMesh(int $id): ?array
    {
        $list = $this->rows('mosq_meshes', 'active = 1', 'sort, id');
        foreach ($list as $s) if ((int)$s['id'] === $id) return $s;
        foreach ($list as $s) if ((int)$s['is_default']) return $s;
        return $list[0] ?? null;
    }

    /** Дополнительный комплект москитной системы: товар, сколько и на что (на сетку, угол, метр периметра, поперечину). */
    public function mosqKit(int $systemId): array
    {
        return array_values(array_filter($this->rows('mosq_kit', '1 = 1', 'sort, id'), fn($r) => (int)$r['system_id'] === $systemId));
    }

    /** Монтаж: типы стены, слои шва и услуги ($all — и отключённые: для старых расчётов). */
    public function wallTypes(bool $all = false): array
    {
        return $this->safeRows('wall_types', $all ? '1 = 1' : 'active = 1', 'sort, id');
    }

    public function seamLayers(bool $all = false): array
    {
        return $this->safeRows('seam_layers', $all ? '1 = 1' : 'active = 1', 'sort, id');
    }

    public function mountFixings(bool $all = false): array
    {
        return $this->safeRows('mount_fixings', $all ? '1 = 1' : 'active = 1', 'grp, length_mm, sort, id');
    }

    public function installServices(bool $all = false): array
    {
        return $this->safeRows('install_services', $all ? '1 = 1' : 'active = 1', 'sort, id');
    }

    /** Таблица может ещё не появиться (обновление без миграции) — тогда пусто, а не ошибка расчёта. */
    private function safeRows(string $table, string $where, string $order): array
    {
        try {
            return $this->rows($table, $where, $order);
        } catch (\PDOException) {
            return [];
        }
    }

    /** Москитные системы списком ($all — и отключённые: для старых расчётов). */
    public function mosqSystems(bool $all = false): array
    {
        return $this->rows('mosq_systems', $all ? '1 = 1' : 'active = 1', 'sort, id');
    }

    /** Полотна москитных сеток списком ($all — и отключённые). */
    public function mosqMeshes(bool $all = false): array
    {
        return $this->rows('mosq_meshes', $all ? '1 = 1' : 'active = 1', 'sort, id');
    }

    /** Москитная система по id или по названию (и отключённая) — для зафиксированных расчётов, где есть только название. */
    public function mosqSystemFind(?int $id, string $name = ''): ?array
    {
        foreach ($this->mosqSystems(true) as $s) if ($id && (int)$s['id'] === $id) return $s;
        foreach ($this->mosqSystems(true) as $s) if ($name !== '' && $s['name'] === $name) return $s;
        return null;
    }

    /** Полотно по id или по названию (и отключённое). */
    public function mosqMeshFind(?int $id, string $name = ''): ?array
    {
        foreach ($this->mosqMeshes(true) as $s) if ($id && (int)$s['id'] === $id) return $s;
        foreach ($this->mosqMeshes(true) as $s) if ($name !== '' && $s['name'] === $name) return $s;
        return null;
    }

    /** Состав оконной фурнитуры (детали от поставщика), пусто — считается по цене комплекта. */
    /** Прилегания заполнений системы (и общие — без системы). */
    public function glazingRules(int $systemId): array
    {
        return $this->cache["glz#$systemId"] ??= (function () use ($systemId) {
            $s = Database::pdo()->prepare('SELECT * FROM ' . Database::table('glazing_rules') . ' WHERE active = 1 AND (system_id = ? OR system_id IS NULL) ORDER BY sort, id');
            $s->execute([$systemId]);
            return $s->fetchAll();
        })();
    }

    /** Таблица «штапик × уплотнитель → толщина заполнения» системы (действующие строки по порядку). */
    public function beadFit(int $systemId): array
    {
        return $this->cache["bfit#$systemId"] ??= (function () use ($systemId) {
            $s = Database::pdo()->prepare('SELECT * FROM ' . Database::table('bead_fit') . ' WHERE active = 1 AND system_id = ? ORDER BY sort, id');
            $s->execute([$systemId]);
            return $s->fetchAll();
        })();
    }

    public function windowSets(): array
    {
        return \App\Licence::filterHardware($this->rows('hardware', "active=1 AND kind='window'"));
    }

    public function hwItems(int $hardwareId): array
    {
        return $this->cache["hw_items#$hardwareId"] ??= (function () use ($hardwareId) {
            // art_cam — вид цапф артикула (11, 8, v): по нему замененной на схеме детали подбираются ответные планки и рисуются цапфы
            $s = Database::pdo()->prepare('SELECT i.*, a.cam AS art_cam, a.ffb_from, a.ffb_to, a.ffh_from, a.ffh_to, a.active AS art_active FROM ' . Database::table('hw_items') . ' i LEFT JOIN ' . Database::table('hw_articles')
                . ' a ON a.id = i.article_id WHERE i.hardware_id = ? ORDER BY i.sort, i.id');
            $s->execute([$hardwareId]);
            return $s->fetchAll();
        })();
    }

    /** Цвета комплектующих по элементу (handle, seal, hinge_cover, sill, drip). */
    public function accColors(): array
    {
        return $this->rows('acc_colors', 'active = 1', 'element, sort, id');
    }

    /** Выбранный цвет элемента или базовый (is_default), иначе первый. */
    public function accColor(string $element, int $id): ?array
    {
        $list = array_values(array_filter($this->accColors(), fn($a) => $a['element'] === $element));
        foreach ($list as $a) {
            if ((int)$a['id'] === $id) return $a;
        }
        foreach ($list as $a) {
            if ($a['is_default']) return $a;
        }
        return $list[0] ?? null;
    }

    /** Дверная фурнитура: выбранная, иначе первая активная дверная. */
    public function doorHardware(int $id): array
    {
        $first = null;
        foreach ($this->rows('hardware') as $h) {
            if ($h['kind'] !== 'door') continue;
            if ((int)$h['id'] === $id) return $h;
            $first ??= $h;
        }
        return $first ?? throw new HttpException('В справочнике нет активной дверной фурнитуры', 422);
    }

    public function color(int $id): array
    {
        return $this->byId('colors', $id, 'Цвет') ?? throw new HttpException('Цвет не найден', 422);
    }

    /** Толщины заполнения, под которые у системы есть штапик: слитые отрезки [[от, до], …]; у штапиков нет диапазонов — пусто. */
    public function glassSpans(int $systemId): array
    {
        $r = [];
        foreach (Engine::beads($this->articlesForSystem($systemId)['bead'] ?? []) as $a) {
            if ((int)$a['system_id'] === $systemId && $a['role'] === 'bead' && $a['glass_from'] !== null && $a['glass_to'] !== null) $r[] = [(int)$a['glass_from'], (int)$a['glass_to']];
        }
        sort($r);
        $out = [];
        foreach ($r as $x) {
            $n = count($out);
            if ($n && $x[0] <= $out[$n - 1][1] + 1) $out[$n - 1][1] = max($out[$n - 1][1], $x[1]); else $out[] = $x;
        }
        return $out;
    }

    /** Комплекты фурнитуры алюминия (таблицы ещё нет — пусто). */
    public function hwKits(): array
    {
        try {
            return \App\Licence::filterHardware($this->rows('hw_kits', 'active = 1', 'sort, id'));
        } catch (\PDOException) {
            return [];
        }
    }

    /** Покрытия алюминиевого профиля (таблицы ещё нет — пусто). */
    public function coatings(): array
    {
        try {
            return $this->rows('coatings', 'active = 1', 'sort, id');
        } catch (\PDOException) {
            return [];
        }
    }

    /** Покрытие по id, в том числе отключённое (сохранённые расчёты); нет — null. */
    public function coating(int $id): ?array
    {
        if ($id <= 0) return null;
        try {
            return $this->byId('coatings', $id, 'Покрытие');
        } catch (\PDOException) {
            return null;
        }
    }

    /** Ограничения створки: сначала правило конкретной системы, затем общее. */
    public function sashLimit(int $systemId, string $kind): ?array
    {
        $general = null;
        foreach ($this->rows('sash_limits') as $l) {
            if ($l['sash_type'] !== $kind) continue;
            if ((int)$l['system_id'] === $systemId) return $l;
            if ($l['system_id'] === null) $general = $l;
        }
        return $general;
    }

    /** Правила комплектации для системы (общие + системные). */
    public function kitRules(int $systemId): array
    {
        return array_values(array_filter(
            $this->rows('kit_rules', 'active = 1', 'sort, id'),
            fn($r) => $r['system_id'] === null || (int)$r['system_id'] === $systemId
        ));
    }

    /** id строки настройки по ключу — чтобы записать цену из спецификации («Заменить в справочнике»). */
    public function settingId(string $key): int
    {
        return (int)(array_column($this->rows('settings', '1 = 1'), 'id', 'skey')[$key] ?? 0);
    }

    public function saleFactors(): array
    {
        if (!isset($this->cache['saleFactors'])) {
            $sql='SELECT price_key, COALESCE(factor,group_factor,1) AS multiplier FROM '.Database::table('price_rules').' WHERE factor IS NOT NULL OR group_factor IS NOT NULL';
            $this->cache['saleFactors']=array_column(Database::pdo()->query($sql)->fetchAll(),'multiplier','price_key');
        }
        return $this->cache['saleFactors'];
    }

    public function settings(): array
    {
        return array_column($this->rows('settings', '1 = 1'), 'value', 'skey');
    }

    /** Варианты армирования по системам: {system_id: {frame: [...], sash: [...], mullion: [...]}} — для выбора толщины. */
    private function reinfOptions(): array
    {
        $out = [];
        $rows = $this->rows('articles', 'active = 1', 'thickness_mm, id');
        // Профиль системы по роли (первый) — чтобы пометить армирование, которое к нему не подходит
        $prof = [];
        foreach ($rows as $a) if ($a['system_id'] !== null && in_array($a['role'], ['frame', 'sash', 'mullion'], true)) $prof[$a['system_id']][$a['role']] ??= $a;
        foreach ($rows as $a) {
            if ($a['system_id'] === null || !str_starts_with($a['role'], 'reinf_')) continue;
            $key = substr($a['role'], 6);
            $p = $prof[$a['system_id']][$key] ?? null;
            [$fit, $why] = $p ? Section::fits($a, $p) : [true, ''];
            $out[$a['system_id']][$key][] = [
                'id' => (int)$a['id'], 'sku' => $a['sku'], 'name' => $a['name'], 'code' => explode(' · ', (string)$a['name'])[0],
                'thickness' => $a['thickness_mm'] !== null ? (float)$a['thickness_mm'] : null, 'price' => (float)$a['price'],
                'shape' => $a['shape'] ?? null, 'dims' => $a['dims'] ?? null, 'fit' => $fit, 'why' => $fit ? '' : $why,
            ];
        }
        // По толщине стенки, затем по артикулу
        foreach ($out as &$roles) foreach ($roles as &$list) usort($list, fn($x, $y) => [(float)$x['thickness'], $x['code']] <=> [(float)$y['thickness'], $y['code']]);
        unset($roles, $list);
        return $out;
    }

    /** Всё, что нужно конструктору на клиенте. */
    public function forClient(): array
    {
        $pick = fn(array $rows, array $keys) => array_map(fn($r) => array_intersect_key($r, array_flip($keys)), $rows);
        $set = $this->settings();
        $addons = [];
        $aluWindows=[]; $outWindows=[]; $bridgeParts=[];
        foreach ($this->systems() as $s) if (($s['material']??'')==='alu' && $s['kind']==='window') $aluWindows[$s['id']]=$s;
        foreach ($this->rows('articles') as $a) {
            $sid=(int)$a['system_id'];
            if (isset($aluWindows[$sid]) && !empty($a['active'])) {
                if ($a['role']==='sash_out') $outWindows[$sid]=true;
                if ($a['role']==='kit') $bridgeParts[]=['system_id'=>$sid,'id'=>$a['id'],'sku'=>$a['sku'],'name'=>$a['name'],'unit'=>$a['unit']];
                if ($a['role']==='mullion') $addons[]=self::bridge($a,$aluWindows[$sid]);
            }
            if ($a['role'] !== 'addon') continue;
            $metal = $this->addonMetal($a);
            if ($metal) $a['metal'] = ['qty'=>self::addonSteelQty($a), 'name'=>$metal['name'], 'sku'=>$metal['sku'], 'priced'=>(float)$metal['price']>0, 'default'=>!empty($a['reinf_id'])];
            $addons[] = $a;
        }
        $catalog = [
            // glass_spans — у алюминия: под какие толщины есть штапик (карманы идут с разрывами: 18–22, 23–26, 30–34…)
            'bridge_parts'=>$bridgeParts,
            'systems' => array_map(fn($s) => $s + ['awning'=>isset($outWindows[$s['id']]),'glass_spans' => ($s['code']==='GF50-STD' ? array_map(static fn($mm)=>[$mm,$mm],range(4,62,2)) : $this->glassSpans((int)$s['id']))],
                $pick($this->systems(), ['id', 'code', 'brand', 'name', 'kind', 'depth_mm', 'chambers', 'glass_min', 'glass_max', 'seal_pulled', 'seal_pulled_pct', 'seal_rules', 'bead_table', 'hw_axis', 'door_backset', 'material', 'thermal'])),
            'hw_kits' => $pick($this->hwKits(), ['id', 'sku', 'name', 'brand', 'opening', 'kg_to', 'kg_2', 'price', 'price_black', 'shape', 'size_mm', 'note', 'data_status']),
            'coatings' => $pick($this->coatings(), ['id', 'name', 'kind', 'hex', 'price_mode', 'price']),
            // Таблица «штапик × уплотнитель → толщина» (окно «Уплотнитель»: какой штапик встанет с каким уплотнителем)
            'bead_fit' => array_map(fn($r) => ['system_id' => (int)$r['system_id'], 'bead_id' => (int)$r['bead_id'], 'seal_id' => (int)$r['seal_id'],
                'from' => (float)$r['glass_from'], 'to' => (float)$r['glass_to'], 'bead' => $this->article((int)$r['bead_id'])['sku'] ?? null],
                array_values(array_filter($this->rows('bead_fit', 'active = 1', 'sort, id'), fn($r) => $this->article((int)$r['bead_id']) && $this->article((int)$r['seal_id'])))),
            'glass' => $pick($this->rows('glass', 'active = 1', 'sort, id'), ['id', 'name', 'kind', 'category', 'subgroup', 'tint', 'formula', 'thickness', 'chambers', 'price_m2', 'note', 'igu_own']),
            // country — страна бренда набора: флажок рядом с фурнитурой в конструкторе (AGB — Италия)
            'hardware' => (function () use ($pick) {
                $country = [];
                try { foreach ($this->rows('brands', '1 = 1') as $b) $country[(int)$b['id']] = (string)($b['country'] ?? ''); } catch (\Throwable) {}
                return $pick(array_map(fn($h) => $this->withAxis($h) + ['country' => $country[(int)($h['brand_id'] ?? 0)] ?? ''], \App\Licence::filterHardware($this->rows('hardware'))), ['id', 'name', 'kind', 'country', 'required_axis', 'max_sash_kg']);
            })(),
            'colors' => $pick(array_values(array_filter($this->rows('colors'), fn($c) => empty($c['mass']))), ['id', 'name', 'code', 'hex', 'texture', 'price_per_m']),
            'mass_colors' => $pick(array_values(array_filter($this->rows('colors'), fn($c) => !empty($c['mass']))), ['id', 'name', 'code', 'hex', 'mass_pct']),
            'acc_colors' => $pick($this->accColors(), ['id', 'element', 'name', 'hex', 'price_add', 'is_default', 'material']),
            'hw_options' => $pick($this->hwOptions(), ['id', 'grp', 'choice', 'code', 'name', 'descr', 'icon', 'applies', 'per', 'price', 'is_default']),
            // Параметры комплектации наборов (оконных и дверных: дорнмасс, межосевое…), выбираемые на створке: hardware_id → [{code, name, vals: {код: название}, def}]
            'hw_params' => (function () {
                $out = [];
                foreach ($this->rows('hardware') as $h) {
                    foreach ($this->hwParams((int)$h['id']) as $p) {
                        if (!(int)$p['per_sash']) continue;
                        $out[(int)$h['id']][] = ['code' => $p['code'], 'name' => $p['name'], 'vals' => HwKit::vals((string)$p['vals']), 'def' => $p['def'], 'from_opt' => $p['from_opt'], 'raw' => (string)$p['vals']];
                    }
                }
                return (object)$out;
            })(),
            'glass_options' => $pick($this->rows('glass_options', 'active = 1', 'sort, id'), ['id', 'code', 'name', 'descr', 'icon', 'price_m2', 'price_pcs', 'panel']),
            'glass_bars' => $pick($this->glassBars(), ['id', 'name', 'kind', 'width_mm', 'color', 'hex', 'sides', 'price_m', 'cross_price']),
            'mosq_systems' => $pick($this->rows('mosq_systems', 'active = 1', 'sort, id'), ['id', 'name', 'size_add', 'is_default']),
            'mosq_meshes' => $pick($this->rows('mosq_meshes', 'active = 1', 'sort, id'), ['id', 'name', 'price_m2', 'is_default']),
            // Монтаж: окно «Монтаж» в конструкторе
            'wall_types' => $pick($this->wallTypes(), ['id', 'name', 'rate_pct', 'fix_grp', 'embed_mm', 'note', 'is_default']),
            'seam_layers' => $pick($this->seamLayers(), ['id', 'layer', 'name', 'is_default']),
            'mount_fixings' => $pick($this->mountFixings(), ['id', 'grp', 'kind', 'length_mm']),
            'install_services' => $pick($this->installServices(), ['id', 'name', 'unit', 'price', 'per', 'qty', 'note']),
            // Откосы: виды панелей (сэндвич, ПВХ…) — выбор в конструкторе
            'sill_decors' => self::SILL_DECORS,
            'slopes' => $pick(array_values(array_filter($this->rows('articles'), fn($a) => $a['role'] === 'slope' && $a['system_id'] === null && (int)$a['active'] === 1)), ['id', 'sku', 'name', 'price']),
            // Металл для отливов и нащельников по размерам
            'flashings' => $pick(array_values(array_filter($this->rows('articles'), fn($a) => $a['role'] === 'flashing' && $a['system_id'] === null && (int)$a['active'] === 1)), ['id', 'sku', 'name']),
            'addon_series' => self::SERIES,
            'addons' => $pick($addons, ['metal', 'id', 'sku', 'name', 'addon_size', 'conn_kind', 'conn_face_in', 'conn_face_out', 'conn_depth_diff', 'conn_width', 'conn_engage', 'conn_axis', 'conn_axis_out', 'conn_axis_in', 'fit_brand', 'fit_depth', 'system_id']),
            // Профили рамы и импоста алюминиевых систем, где их больше одного: точечная замена у элемента (правая кнопка в конструкторе)
            'profile_alts' => (function () {
                $alu = [];
                foreach ($this->rows('systems') as $s) if (($s['material'] ?? '') === 'alu') $alu[(int)$s['id']] = true;
                $out = [];
                foreach ($this->rows('articles') as $a) {
                    if ($a['system_id'] === null || !isset($alu[(int)$a['system_id']]) || (int)$a['active'] !== 1 || !in_array($a['role'], ['frame', 'mullion'], true)) continue;
                    $out[(int)$a['system_id']][$a['role']][] = ['id' => (int)$a['id'], 'sku' => $a['sku'], 'name' => $a['name'], 'dims' => $a['dims'] ?? '', 'note' => $a['note'] ?? ''];
                }
                foreach ($out as $sid => $roles) foreach ($roles as $r => $list) if (count($list) < 2) unset($out[$sid][$r]);
                return (object)array_filter($out);
            })(),
            // Уплотнители (притвор и остекление) — окно «Уплотнитель» в конструкторе: свои системы и общие
            'seals' => array_map(fn($a) => [
                'id' => (int)$a['id'], 'system_id' => $a['system_id'] !== null ? (int)$a['system_id'] : null, 'role' => $a['role'], 'sku' => $a['sku'], 'name' => $a['name'],
                'dims' => $a['dims'] ?? null, 'glass_from' => $a['glass_from'] !== null ? (int)$a['glass_from'] : null, 'glass_to' => $a['glass_to'] !== null ? (int)$a['glass_to'] : null,
                'price' => (float)$a['price'], 'unit' => $a['unit'],
            ], array_values(array_filter($this->rows('articles'), fn($a) => in_array($a['role'], ['seal_contour', 'seal_glass'], true) && (int)$a['active'] === 1))),
            'reinf' => $this->reinfOptions(),
            // Профильные базы: что разрешено каждой системе (фурнитура, открывания, снятые заполнения и цвета)
            'access' => \App\Controllers\ProfileBaseController::accessMap(),
            'mount' => array_map('floatval', array_intersect_key($set, array_flip(['mount_gap_side', 'mount_gap_top', 'mount_gap_bottom', 'mount_gap_door_bottom']))),
            'settings' => [
                'currency' => $set['currency'] ?? '₸',
                'markup_pct' => (float)($set['markup_pct'] ?? 0),
                // Наценка разделов по умолчанию; null — как общая
                'markups' => array_map(fn($k) => is_numeric($set['markup_' . $k . '_pct'] ?? null) ? (float)$set['markup_' . $k . '_pct'] : null,
                    ['glass' => 'glass', 'assembly' => 'assembly', 'install' => 'install']),
                'pilaster_from' => (float)($set['pilaster_from'] ?? 2500),
                'default_system_id' => (int)($set['default_system_id'] ?? 0),
                'default_glass_id' => (int)($set['default_glass_id'] ?? 0),
                'default_hardware_id' => (int)($set['default_hardware_id'] ?? 0),
                'default_color_id' => (int)($set['default_color_id'] ?? 0),
                'default_door_system_id' => (int)($set['default_door_system_id'] ?? 0),
                'default_door_hardware_id' => (int)($set['default_door_hardware_id'] ?? 0),
                'default_panel_id' => (int)($set['default_panel_id'] ?? 0),
                'show_weight' => ($set['show_weight'] ?? '0') === '1',
                'show_thermal' => ($set['show_thermal'] ?? '0') === '1',
                // Раскрой в конструкторе: пропил пилы и обрезка торца хлыста, мм
                'saw_kerf' => (float)($set['saw_kerf'] ?? 4),
                'bar_trim' => (float)($set['bar_trim'] ?? 0),
                'bar_trim_end' => (float)($set['bar_trim_end'] ?? $set['bar_trim'] ?? 0),
                'saw_kerf_reinf' => (float)($set['saw_kerf_reinf'] ?? $set['saw_kerf'] ?? 4),
                'remnant_min' => (float)($set['remnant_min'] ?? 0),
                // Алюминий — свои припуски пилы (пусто в настройках — как у ПВХ)
                ...array_combine(['saw_kerf_alu', 'bar_trim_alu', 'bar_trim_end_alu'], CutOptimizer::saw($set, true)),
            ],
        ];
        if (\App\Licence::restricted()) {
            $catalog['restricted_profiles'] = true;
            $ids = array_fill_keys(array_column($catalog['systems'], 'id'), true);
            foreach (['profile_alts','access','reinf'] as $k) {
                $map = array_intersect_key((array)$catalog[$k], $ids);
                $catalog[$k] = is_object($catalog[$k]) ? (object)$map : $map;
            }
            foreach (['bridge_parts','bead_fit','addons','seals'] as $k) {
                $catalog[$k] = array_values(array_filter($catalog[$k], static fn($a) =>
                    empty($a['system_id']) || isset($ids[$a['system_id']])));
            }
            foreach (['default_system_id'=>'window','default_door_system_id'=>'door'] as $k=>$kind) {
                if (isset($ids[$catalog['settings'][$k]])) continue;
                $catalog['settings'][$k] = 0;
                foreach ($catalog['systems'] as $sys) if ($sys['kind'] === $kind) {
                    $catalog['settings'][$k] = (int)$sys['id'];
                    break;
                }
            }
        }
        // Бренды фурнитуры по лицензии: снятые наборы убираются и из доступов систем, и из набора по умолчанию
        if (\App\Licence::hwRestricted()) {
            $catalog['restricted_hardware'] = true;
            $kinds = array_column($catalog['hardware'], 'kind', 'id');
            $access = [];
            foreach ((array)$catalog['access'] as $sid => $a) {
                $a = (array)$a;
                $a['hardware'] = array_values(array_filter((array)($a['hardware'] ?? []), static fn($id) => isset($kinds[(int)$id])));
                if (!isset($kinds[(int)($a['default_hw'] ?? 0)])) $a['default_hw'] = null;
                $access[$sid] = $a;
            }
            $catalog['access'] = is_object($catalog['access']) ? (object)$access : $access;
            foreach (['default_hardware_id' => 'window', 'default_door_hardware_id' => 'door'] as $k => $kind) {
                if (isset($kinds[$catalog['settings'][$k]])) continue;
                $catalog['settings'][$k] = (int)(array_search($kind, $kinds, true) ?: 0);
            }
        }
        return $catalog;
    }
}
