<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Database;
use App\HttpException;
use App\Request;
use App\Xlsx;

/**
 * Прайс номенклатуры в Excel: выгрузить (с фильтром из справочника), поменять цены у себя или у поставщика и загрузить обратно.
 * Строки сопоставляются по ID (первая колонка); меняются цена, валюта, поставщик, код 1С и учёт. Армирование — во вкладке «Армирование».
 * Массовое назначение поставщика отмеченным позициям.
 */
final class PriceController
{
    private const HEAD = ['ID', 'Система', 'Роль', 'Артикул', 'Наименование', 'Ед.', 'Цена', 'Валюта', 'Поставщик', 'Код 1С', 'Учёт'];
    private const COUNT = ['item' => 'на изделие', 'order' => 'на заказ', 'none' => 'не учитывать'];

    private static function t(string $n): string { return Database::table($n); }

    public static function rules(Request $r): array
    {
        \App\Auth::need('cost');
        return ['data' => Database::pdo()->query('SELECT * FROM '.self::t('price_rules'))->fetchAll()];
    }

    /** Условные цены: действуют, пока в справочнике стоит то же число и цену не подтвердили. */
    public static function marks(Request $r): array
    {
        \App\Auth::need('cost');
        return ['data' => Database::pdo()->query('SELECT price_key, price FROM '.self::t('price_marks').' WHERE confirmed = 0')->fetchAll()];
    }

    /** «Цена верна»: пометка снимается, сама цена не меняется. confirmed = false возвращает пометку. */
    public static function confirmMarks(Request $r): array
    {
        \App\Auth::need('cost');
        $in = $r->json();
        $keys = $in['keys'] ?? null;
        if (!is_array($keys) || !$keys || count($keys)>20000) throw new HttpException('Проверьте выбор позиций',422);
        foreach ($keys as $key) if (!is_string($key) || strlen($key)>100) throw new HttpException('Неизвестная строка прайса',422);
        $on = ($in['confirmed'] ?? true) === true ? 1 : 0;
        $keys = array_values(array_unique($keys));
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $n = 0;
            foreach (array_chunk($keys,500) as $chunk) {
                $q = $pdo->prepare('UPDATE '.self::t('price_marks').' SET confirmed = ? WHERE confirmed <> ? AND price_key IN ('.implode(',',array_fill(0,count($chunk),'?')).')');
                $q->execute([$on,$on,...$chunk]);
                $n += $q->rowCount();
            }
            if ($n) \App\Audit::log('price_marks',null,'update',($on?'Условные цены подтверждены — ':'Пометка «условная цена» возвращена — ').$n,['keys'=>$keys,'confirmed'=>$on]);
            $pdo->commit();
        } catch (\Throwable $ex) { $pdo->rollBack(); throw $ex; }
        return ['data' => ['updated' => $n]];
    }

    /** A folder operation affects the displayed selection at the moment of saving. */
    public static function setRules(Request $r): array
    {
        \App\Auth::need('cost');
        $in = $r->json();
        $keys = $in['keys'] ?? [];
        if (!is_array($keys) || !$keys || count($keys)>20000) throw new HttpException('Проверьте выбор позиций',422);
        foreach ($keys as $key) {
            if (!is_string($key) || !preg_match('/^(articles|hw_articles|reinf_catalog|glass|hw_kits|hw_options|colors|acc_colors|coatings|mosq_meshes|install_services|glass_bars|glass_options|hardware|hw_items):[1-9][0-9]{0,9}:(?:price[a-z_]*|cross_price)$/D',$key) || strlen($key)>100)
                throw new HttpException('Неизвестная строка прайса',422);
        }
        $group = !empty($in['group']);
        if (!$group && count($keys)!==1) throw new HttpException('Выберите одну позицию',422);
        $col = $group ? 'group_factor' : 'factor';
        if (!array_key_exists('factor',$in)) throw new HttpException('Нет коэффициента',422);
        $v = $in['factor'];
        if ($v!==null && (!is_numeric($v) || $v<1 || $v>9999 || round((float)$v,4)!=(float)$v))
            throw new HttpException('Коэффициент от 1 до 9999, до четырёх знаков после запятой',422);
        $folder = $in['folder'] ?? null;
        if ($folder!==null && (!is_string($folder) || mb_strlen($folder)>500 || trim($folder)==='')) throw new HttpException('Проверьте название группы',422);
        $pdo=Database::pdo();
        $pdo->beginTransaction();
        try {
            $table=self::t('price_rules');
            $q=$pdo->prepare("INSERT INTO $table (price_key,$col,folder) VALUES (?,?,?) ON DUPLICATE KEY UPDATE $col=VALUES($col)" .
                ($group?'':', group_factor=IF(folder <=> VALUES(folder),group_factor,NULL),folder=VALUES(folder)'));
            sort($keys);
            foreach ($keys as $key) $q->execute([$key,$v,$group?null:$folder]);
            \App\Audit::log('price_rules',null,'update','Прайс · '.count($keys).' поз. · '.($v===null?'по умолчанию':'×'.$v),['keys'=>$keys,$col=>$v,'folder'=>$folder]);
            $pdo->commit();
        } catch (\Throwable $ex) {
            $pdo->rollBack();
            throw $ex;
        }
        return ['ok'=>true];
    }

    /** GET /prices/export?ids=1,2,3 — выгрузить прайс (без ids — вся номенклатура, кроме армирования). */
    public static function export(Request $r): never
    {
        if (!Xlsx::available()) throw new HttpException('На сервере нет расширения zip — выгрузка Excel недоступна', 500);
        $pdo = Database::pdo();
        $ids = array_filter(array_map('intval', explode(',', (string)($r->query['ids'] ?? ''))));
        $where = "a.role NOT LIKE 'reinf\\_%'" . ($ids ? ' AND a.id IN (' . implode(',', $ids) . ')' : '');
        $rows = $pdo->query('SELECT a.*, s.name sys_name, p.name sup_name FROM ' . self::t('articles') . ' a
            LEFT JOIN ' . self::t('systems') . ' s ON s.id = a.system_id LEFT JOIN ' . self::t('suppliers') . ' p ON p.id = a.supplier_id
            WHERE ' . $where . ' ORDER BY a.system_id IS NULL, s.sort, a.system_id, a.role, a.id')->fetchAll();
        $out = [['Прайс номенклатуры · ' . date('d.m.Y')],
            ['Меняйте цену, валюту (₸, ₽ или $; цену из долларов в тенге переводит «тг»), поставщика, код 1С и учёт. Колонку ID не трогайте — по ней строки находятся при загрузке.'],
            self::HEAD];
        foreach ($rows as $a) {
            $out[] = [(int)$a['id'], (string)($a['sys_name'] ?? 'общий'), (string)$a['role'], (string)$a['sku'], (string)$a['name'], (string)$a['unit'],
                ['v' => (float)$a['price'], 's' => 'money'], match ($a['currency'] ?? 'KZT') { 'RUB' => '₽', 'USD' => '$', default => '₸' }, (string)($a['sup_name'] ?? ''),
                (string)($a['ext_code'] ?? ''), self::COUNT[$a['count_mode'] ?? 'item'] ?? 'на изделие'];
        }
        Xlsx::download('prais-' . date('Y-m-d') . '.xlsx', [
            ['name' => 'Прайс', 'cols' => [8, 22, 14, 16, 46, 7, 12, 8, 26, 14, 14], 'rows' => $out, 'styles' => [0 => 'title', 2 => 'head'], 'freeze' => 3],
        ]);
    }

    /** POST /prices/import {file: base64} — обновить цены по ID. */
    public static function import(Request $r): array
    {
        $in = $r->json();
        $data = base64_decode((string)($in['file'] ?? ''), true);
        if (!$data) throw new HttpException('Выберите файл', 422);
        if (strlen($data) > 5 * 1024 * 1024) throw new HttpException('Файл больше 5 МБ', 422);
        if (!str_starts_with($data, 'PK')) throw new HttpException('Нужен файл Excel (.xlsx), выгруженный из программы', 422);
        $tmp = tempnam(sys_get_temp_dir(), 'prc');
        file_put_contents($tmp, $data);
        try { $rows = Xlsx::read($tmp); } finally { @unlink($tmp); }
        $map = null;
        $start = 0;
        foreach ($rows as $i => $row) {
            $norm = array_map(fn($v) => mb_strtolower(trim((string)$v)), $row);
            if (in_array('id', $norm, true) && in_array('цена', $norm, true)) {
                $map = [];
                foreach (self::HEAD as $title) {
                    $idx = array_search(mb_strtolower($title), $norm, true);
                    if ($idx !== false) $map[$title] = $idx;
                }
                $start = $i + 1;
                break;
            }
        }
        if (!$map) throw new HttpException('Не найдена шапка (колонки «ID» и «Цена»). Используйте файл, выгруженный из программы.', 422);
        $pdo = Database::pdo();
        $sup = [];
        foreach ($pdo->query('SELECT id, name FROM ' . self::t('suppliers'))->fetchAll() as $s) $sup[mb_strtolower(trim($s['name']))] = (int)$s['id'];
        $exists = array_flip($pdo->query('SELECT id FROM ' . self::t('articles'))->fetchAll(\PDO::FETCH_COLUMN));
        $count = array_flip(self::COUNT);
        $upd = $pdo->prepare('UPDATE ' . self::t('articles') . ' SET price = ?, currency = ?, supplier_id = ?, ext_code = ?, count_mode = ? WHERE id = ?');
        $done = 0;
        $skipped = $log = [];
        $pdo->beginTransaction();
        try {
            foreach (array_slice($rows, $start) as $k => $row) {
                $get = fn($t) => isset($map[$t]) ? trim((string)($row[$map[$t]] ?? '')) : '';
                $id = (int)$get('ID');
                if (!$id) continue;
                if (!isset($exists[$id])) { $skipped[] = 'строка ' . ($start + $k + 1) . ': ID ' . $id . ' не найден'; continue; }
                $cur = $pdo->prepare('SELECT * FROM ' . self::t('articles') . ' WHERE id = ?');
                $cur->execute([$id]);
                $a = $cur->fetch();
                // Не число («договорная») — цена остаётся прежней, а не 0
                $priceTxt = $get('Цена');
                $price = $priceTxt === '' ? (float)$a['price'] : self::num($priceTxt);
                if ($price === null || $price < 0) { $skipped[] = "ID $id: цена «{$priceTxt}» не число — оставлена прежняя"; $price = (float)$a['price']; }
                $curTxt = mb_strtolower($get('Валюта'));
                // Цена в долларах остаётся в долларах: «₸» у такой строки значит, что валюту в файле не трогали (старые файлы писали «₸» всем, кроме рублей)
                $usd = ($a['currency'] ?? 'KZT') === 'USD';
                $currency = in_array($curTxt, ['₽', 'rub', 'руб', 'руб.', 'р'], true) ? 'RUB' : (in_array($curTxt, ['$', 'usd', 'долл', 'долл.', 'доллар', 'у.е.'], true) ? 'USD'
                    : (in_array($curTxt, ['kzt', 'тг', 'тенге'], true) || ($curTxt === '₸' && !$usd) ? 'KZT' : ($a['currency'] ?? 'KZT')));
                $supName = mb_strtolower($get('Поставщик'));
                $supId = $supName === '' ? ($a['supplier_id'] !== null ? (int)$a['supplier_id'] : null) : ($sup[$supName] ?? ($a['supplier_id'] !== null ? (int)$a['supplier_id'] : null));
                if ($supName !== '' && !isset($sup[$supName])) $skipped[] = "ID $id: поставщик «{$get('Поставщик')}» не найден — оставлен прежний";
                $ext = isset($map['Код 1С']) ? (mb_substr($get('Код 1С'), 0, 60) ?: null) : ($a['ext_code'] ?? null);
                $cm = $count[mb_strtolower($get('Учёт'))] ?? ($a['count_mode'] ?? 'item');
                $upd->execute([$price, $currency, $supId, $ext, $cm, $id]);
                $done++;
                $ch = (abs((float)$a['price'] - $price) >= 0.005 ? ['price' => [(float)$a['price'], $price]] : [])
                    + (($a['currency'] ?? 'KZT') !== $currency ? ['currency' => [$a['currency'] ?? 'KZT', $currency]] : []);
                if ($ch) $log[$id] = $ch;
            }
            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        // Прежние цены — в журнал: загрузку можно отменить, как у прайса поставщика
        if ($log) \App\Audit::log('articles', null, 'import', 'Прайс из Excel: обновлено цен — ' . count($log), ['articles' => $log]);
        return ['data' => ['updated' => $done, 'notes' => array_slice($skipped, 0, 30)]];
    }

    // ================= Прайс поставщика: любой Excel / CSV =================

    /** POST /prices/parse {file: base64, name} — прочитать прайс поставщика (xlsx или csv) → строки и угаданные колонки. */
    public static function parse(Request $r): array
    {
        $in = $r->json();
        $data = base64_decode((string)($in['file'] ?? ''), true);
        if (!$data) throw new HttpException('Выберите файл', 422);
        if (strlen($data) > 10 * 1024 * 1024) throw new HttpException('Файл больше 10 МБ', 422);
        $name = mb_strtolower((string)($in['name'] ?? ''));
        if (str_starts_with($data, "\xD0\xCF\x11\xE0")) throw new HttpException('Старый формат Excel (.xls) не читается — откройте файл в Excel и сохраните как .xlsx или CSV', 422);
        if (str_starts_with($data, 'PK')) {
            if (!Xlsx::available()) throw new HttpException('На сервере нет расширения zip — Excel недоступен, загрузите CSV', 500);
            $tmp = tempnam(sys_get_temp_dir(), 'sup');
            file_put_contents($tmp, $data);
            try { $rows = Xlsx::read($tmp); } finally { @unlink($tmp); }
        } else {
            $rows = self::csv($data);
        }
        $rows = array_values(array_filter(array_map(fn($row) => array_map(fn($v) => trim((string)$v), array_slice($row, 0, 30)), $rows),
            fn($row) => implode('', $row) !== ''));
        if (!$rows) throw new HttpException('В файле нет данных', 422);
        if (count($rows) > 20000) $rows = array_slice($rows, 0, 20000);
        return ['data' => ['rows' => $rows] + self::guess($rows), 'name' => $name];
    }

    /** CSV: кодировка UTF-8 или Windows-1251, разделитель ; , или табуляция. */
    private static function csv(string $data): array
    {
        if (str_starts_with($data, "\xEF\xBB\xBF")) $data = substr($data, 3);
        if (!mb_check_encoding($data, 'UTF-8')) $data = mb_convert_encoding($data, 'UTF-8', 'Windows-1251');
        $first = strtok($data, "\n") ?: '';
        $cnt = ['ATTR_SEMI' => substr_count($first, ';'), 'ATTR_TAB' => substr_count($first, "\t"), 'ATTR_COMMA' => substr_count($first, ',')];
        arsort($cnt);
        $sep = ['ATTR_SEMI' => ';', 'ATTR_TAB' => "\t", 'ATTR_COMMA' => ','][array_key_first($cnt)];
        $f = fopen('php://temp', 'r+');
        fwrite($f, $data);
        rewind($f);
        $rows = [];
        while (($row = fgetcsv($f, 0, $sep, '"', '')) !== false) $rows[] = $row;
        fclose($f);
        return $rows;
    }

    /** Угадать строку шапки и колонки: артикул, наименование, цена, валюта. */
    private static function guess(array $rows): array
    {
        $want = [
            'sku' => ['артикул', 'арт', 'код товара', 'код', 'sku', 'article', 'art', 'каталожный номер', 'номер'],
            'name' => ['наименование', 'название', 'товар', 'номенклатура', 'описание', 'name'],
            'price' => ['цена', 'цена, тг', 'цена тг', 'цена с ндс', 'стоимость', 'прайс', 'опт', 'price', 'цена опт', 'дилер'],
            'currency' => ['валюта', 'вал', 'currency'],
        ];
        $best = ['header' => -1, 'cols' => [], 'score' => 0];
        foreach (array_slice($rows, 0, 30) as $i => $row) {
            $cols = [];
            foreach ($row as $j => $v) {
                $t = mb_strtolower(trim(preg_replace('/\s+/u', ' ', (string)$v)));
                if ($t === '' || mb_strlen($t) > 40) continue;
                foreach ($want as $k => $words) {
                    if (isset($cols[$k])) continue;
                    foreach ($words as $w) if ($t === $w || str_starts_with($t, $w . ' ') || str_starts_with($t, $w . ',') || str_starts_with($t, $w . '.')) { $cols[$k] = $j; break 2; }
                }
            }
            $score = isset($cols['sku']) + isset($cols['price']) * 2 + isset($cols['name']);
            if ($score > $best['score']) $best = ['header' => $i, 'cols' => $cols, 'score' => $score];
        }
        return ['header' => $best['header'], 'cols' => (object)$best['cols']];
    }

    /** Артикул для сравнения: регистр, пробелы, похожие латиница/кириллица. */
    private static function normSku(string $s, bool $loose = false): string
    {
        $s = mb_strtoupper(trim(preg_replace('/\s+/u', ' ', $s)));
        $s = strtr($s, ['А' => 'A', 'В' => 'B', 'Е' => 'E', 'К' => 'K', 'М' => 'M', 'Н' => 'H', 'О' => 'O', 'Р' => 'P', 'С' => 'C', 'Т' => 'T', 'Х' => 'X']);
        return $loose ? preg_replace('/[^0-9A-ZА-ЯЁ]/u', '', $s) : $s;
    }

    private static function num(string $s): ?float
    {
        $s = str_replace([' ', "\u{00A0}", "\u{202F}", '₸', '₽', 'тг', 'руб', 'р.'], '', mb_strtolower($s));
        if (preg_match('/^\d{1,3}(\.\d{3})+,\d+$/', $s)) $s = str_replace('.', '', $s);
        $s = str_replace(',', '.', $s);
        return is_numeric($s) ? (float)$s : null;
    }

    /**
     * POST /prices/supplier — сопоставить строки прайса с номенклатурой и фурнитурой по артикулу.
     * {lines: [{sku, price, name?, currency?}], where: all|articles|hw, supplier_id?, factor, round, apply}
     * apply=false — предпросмотр (что изменится); apply=true — записать (одной транзакцией, с отменой в журнале).
     */
    public static function supplier(Request $r): array
    {
        $in = $r->json();
        $lines = array_slice((array)($in['lines'] ?? []), 0, 20000);
        if (!$lines) throw new HttpException('Нет строк с артикулом и ценой', 422);
        $where = in_array($in['where'] ?? 'all', ['all', 'articles', 'hw'], true) ? ($in['where'] ?? 'all') : 'all';
        $sup = isset($in['supplier_id']) && $in['supplier_id'] !== '' && $in['supplier_id'] !== null ? (int)$in['supplier_id'] : null;
        $factor = (float)($in['factor'] ?? 1) ?: 1.0;
        if ($factor <= 0 || $factor > 1000) throw new HttpException('Коэффициент — от 0 до 1000', 422);
        $round = max(0, min(1000, (int)($in['round'] ?? 0)));
        $pdo = Database::pdo();

        // Кандидаты: номенклатура (без армирования) и товары каталогов фурнитуры
        $cand = [];
        if ($where !== 'hw') {
            $q = 'SELECT a.id, a.sku, a.name, a.price, a.currency, a.unit, s.name sys FROM ' . self::t('articles') . ' a LEFT JOIN ' . self::t('systems')
                . " s ON s.id = a.system_id WHERE a.sku <> '' AND a.role NOT LIKE 'reinf\\_%'" . ($sup ? ' AND a.supplier_id = ' . $sup : '');
            foreach ($pdo->query($q)->fetchAll() as $a) $cand[] = ['table' => 'articles', 'kind' => 'Номенклатура · ' . ($a['sys'] ?? 'общая')] + $a;
        }
        if ($where !== 'articles') {
            $q = 'SELECT a.id, a.sku, a.name, a.price, c.currency, a.unit, c.name catalog FROM ' . self::t('hw_articles') . ' a JOIN ' . self::t('hw_catalogs') . " c ON c.id = a.catalog_id WHERE a.sku <> ''" . ($sup ? ' AND COALESCE(a.supplier_id, c.supplier_id) = ' . $sup : '');
            foreach ($pdo->query($q)->fetchAll() as $a) $cand[] = ['table' => 'hw_articles', 'kind' => 'Фурнитура: ' . $a['catalog']] + $a;
        }
        $exact = $loose = [];
        foreach ($cand as $k => $c) {
            $exact[self::normSku((string)$c['sku'])][] = $k;
            $loose[self::normSku((string)$c['sku'], true)][] = $k;
        }

        $changes = $same = $missing = $bad = [];
        $seen = [];
        foreach ($lines as $n => $l) {
            $sku = trim((string)($l['sku'] ?? ''));
            if ($sku === '') continue;
            $price = self::num((string)($l['price'] ?? ''));
            if ($price === null || $price < 0) { $bad[] = ['row' => $l['row'] ?? $n + 1, 'sku' => $sku, 'price' => (string)($l['price'] ?? '')]; continue; }
            $new = $price * $factor;
            $new = $round > 0 ? round($new / $round) * $round : round($new, 2);
            $cur = strtoupper(trim((string)($l['currency'] ?? '')));
            $cur = in_array(mb_strtolower($cur), ['₽', 'rub', 'руб', 'руб.', 'р'], true) ? 'RUB' : (in_array(mb_strtolower($cur), ['₸', 'kzt', 'тг', 'тенге'], true) ? 'KZT' : null);
            $how = 'exact';
            $hits = $exact[self::normSku($sku)] ?? null;
            if (!$hits) { $hits = $loose[self::normSku($sku, true)] ?? null; $how = 'loose'; }
            if (!$hits) { $missing[] = ['row' => $l['row'] ?? $n + 1, 'sku' => $sku, 'name' => (string)($l['name'] ?? ''), 'price' => $new]; continue; }
            foreach ($hits as $k) {
                $c = $cand[$k];
                $key = $c['table'] . ':' . $c['id'];
                if (isset($seen[$key])) continue;   // одна позиция — одна (первая) строка прайса
                $seen[$key] = true;
                $item = ['table' => $c['table'], 'id' => (int)$c['id'], 'kind' => $c['kind'], 'sku' => $c['sku'], 'name' => $c['name'], 'unit' => $c['unit'],
                    'old' => (float)$c['price'], 'new' => $new, 'currency' => $c['table'] === 'articles' && $cur ? $cur : ($c['currency'] ?? 'KZT'),
                    'old_currency' => $c['currency'] ?? 'KZT', 'match' => $how, 'src_sku' => $sku, 'src_name' => (string)($l['name'] ?? ''), 'row' => $l['row'] ?? $n + 1];
                if (abs($item['old'] - $new) < 0.005 && $item['currency'] === $item['old_currency']) $same[] = $item; else $changes[] = $item;
            }
        }
        $res = ['changes' => $changes, 'same' => count($same), 'missing' => array_slice($missing, 0, 500), 'missing_total' => count($missing),
            'bad' => array_slice($bad, 0, 100), 'candidates' => count($cand)];
        if (empty($in['apply'])) return ['data' => $res];

        // Запись: только отмеченные (ids «table:id»), если переданы
        $only = isset($in['only']) ? array_flip((array)$in['only']) : null;
        $log = [];
        $pdo->beginTransaction();
        try {
            $ua = $pdo->prepare('UPDATE ' . self::t('articles') . ' SET price = ?, currency = ? WHERE id = ?');
            $uh = $pdo->prepare('UPDATE ' . self::t('hw_articles') . ' SET price = ? WHERE id = ?');
            foreach ($changes as $c) {
                if ($only !== null && !isset($only[$c['table'] . ':' . $c['id']])) continue;
                if ($c['table'] === 'articles') $ua->execute([$c['new'], $c['currency'], $c['id']]);
                else $uh->execute([$c['new'], $c['id']]);
                $log[$c['table']][$c['id']] = ['price' => [$c['old'], $c['new']]] + ($c['table'] === 'articles' && $c['currency'] !== $c['old_currency'] ? ['currency' => [$c['old_currency'], $c['currency']]] : []);
            }
            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        $n = array_sum(array_map('count', $log));
        $file = mb_substr(trim((string)($in['file'] ?? '')), 0, 80);
        $aid = $n ? \App\Audit::log('articles', null, 'import', "Прайс поставщика" . ($file ? " «{$file}»" : '') . ": обновлено цен — $n", $log) : 0;
        return ['data' => ['updated' => $n, 'audit_id' => $aid]];
    }

    /** Таблицы, где у строки есть свой поставщик: таблица → [поле артикула, поле названия] для журнала. */
    private const SUPPLIER_TABLES = ['articles' => ['sku', 'name'], 'glass' => ['formula', 'name'], 'reinf_catalog' => ['code', 'dims'],
        'hw_articles' => ['sku', 'name'], 'hw_catalogs' => ['brand', 'name'], 'hardware' => [null, 'name']];

    /**
     * POST /articles/supplier — назначить поставщика отмеченным позициям.
     * {ids: [...], supplier_id} — номенклатура; {items: {таблица: [id…]}, supplier_id} — любые таблицы с поставщиком (единый прайс, снабжение).
     */
    public static function assignSupplier(Request $r): array
    {
        $in = $r->json();
        $items = is_array($in['items'] ?? null) ? $in['items'] : ['articles' => (array)($in['ids'] ?? [])];
        $sets = [];
        $total = 0;
        foreach ($items as $table => $list) {
            if (!isset(self::SUPPLIER_TABLES[$table]) || !is_array($list)) throw new HttpException('У этих позиций поставщик не задаётся', 422);
            $ids = array_values(array_unique(array_filter(array_map('intval', $list))));
            if ($ids) { $sets[$table] = $ids; $total += count($ids); }
        }
        if (!$sets) throw new HttpException('Не выбраны позиции', 422);
        if ($total > 20000) throw new HttpException('Слишком много позиций за один раз — выберите папку поменьше', 422);
        $sup = ($in['supplier_id'] ?? null) === null || $in['supplier_id'] === '' ? null : (int)$in['supplier_id'];
        $pdo = Database::pdo();
        $supName = null;
        if ($sup !== null) {
            $q = $pdo->prepare('SELECT name FROM ' . self::t('suppliers') . ' WHERE id = ?');
            $q->execute([$sup]);
            $supName = $q->fetchColumn();
            if ($supName === false) throw new HttpException('Поставщик не найден', 422);
        }
        $updated = 0;
        foreach ($sets as $table => $all) {
            [$skuCol, $nameCol] = self::SUPPLIER_TABLES[$table];
            foreach (array_chunk($all, 500) as $ids) {
                $marks = implode(',', array_fill(0, count($ids), '?'));
                $old = $pdo->prepare('SELECT id, ' . ($skuCol ? "$skuCol sku" : "'' sku") . ", $nameCol name, supplier_id FROM " . self::t($table) . " WHERE id IN ($marks)");
                $old->execute($ids);
                $old = $old->fetchAll();
                $st = $pdo->prepare('UPDATE ' . self::t($table) . " SET supplier_id = ? WHERE id IN ($marks)");
                $st->execute([$sup, ...$ids]);
                $updated += $st->rowCount();
                // В журнал — по позиции (можно отменить в «Истории изменений»)
                foreach ($old as $a) {
                    if (($a['supplier_id'] === null ? null : (int)$a['supplier_id']) === $sup) continue;
                    \App\Audit::log($table, (int)$a['id'], 'update', 'Поставщик «' . trim($a['sku'] . ' ' . $a['name']) . '» → ' . ($supName ?: 'не указан'),
                        ['supplier_id' => [$a['supplier_id'] === null ? null : (int)$a['supplier_id'], $sup]]);
                }
            }
        }
        return ['data' => ['updated' => $updated]];
    }
}
