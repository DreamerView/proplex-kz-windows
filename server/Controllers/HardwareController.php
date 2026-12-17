<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Database;
use App\HttpException;
use App\Request;
use App\Xlsx;

/**
 * Состав фурнитуры: шаблон Excel для поставщика и загрузка заполненного файла.
 * Поставщик заполняет детали комплекта по типу открывания и размерам створки по фальцу:
 * количество, цена, саморезы на деталь, запорные цапфы и сторона, где они стоят.
 */
final class HardwareController
{
    private const OPENING = ['any' => 'любая', 'tilt_turn' => 'поворотно-откидная', 'turn' => 'поворотная', 'tilt' => 'откидная',
        'door' => 'дверь', 'door_passive' => 'дверь пассивная'];
    private const SIDE = ['handle' => 'сторона ручки', 'hinge' => 'сторона петель', 'top' => 'верх', 'bottom' => 'низ',
        'corner_th' => 'угол верх ручка', 'corner_bh' => 'угол низ ручка', 'corner_tp' => 'угол верх петли', 'corner_bp' => 'угол низ петли'];
    private const PER = ['item' => 'шт', 'lock' => 'на цапфу'];
    private const HEAD = [
        'opening' => 'Тип открывания', 'sku' => 'Артикул', 'name' => 'Наименование детали', 'unit' => 'Ед.', 'qty' => 'Кол-во на створку',
        'price' => 'Цена за ед., ₸', 'w_from' => 'Ширина по фальцу от, мм', 'w_to' => 'Ширина до, мм', 'h_from' => 'Высота по фальцу от, мм',
        'h_to' => 'Высота до, мм', 'screws' => 'Саморезов на 1 деталь', 'locks' => 'Запорных цапф на 1 деталь', 'lock_side' => 'Где стоят цапфы', 'note' => 'Примечание',
        'part_len' => 'Длина детали L, мм', 'part_len2' => 'Плечо 2 (угол), мм', 'part_from' => 'Отступ от угла, мм', 'cam_pos' => 'Цапфы на детали, мм', 'per' => 'Считать', 'strike_own' => 'Своя ответная планка', 'active' => 'Вкл',
        'slot' => 'Узел', 'kg_from' => 'Масса створки от, кг', 'kg_to' => 'Масса до, кг', 'opt' => 'Условие (опция, параметр)',
        'mount_on' => 'Крепить', 'color_by' => 'Цвет детали',
    ];

    private static function hw(int $id): array
    {
        $s = Database::pdo()->prepare('SELECT * FROM ' . Database::table('hardware') . ' WHERE id = ?');
        $s->execute([$id]);
        return $s->fetch() ?: throw new HttpException('Фурнитура не найдена', 404);
    }

    /** Excel-шаблон: лист «Состав» (текущие детали или пример) и лист «Как заполнять». */
    public static function template(Request $r, array $p): never
    {
        if (!Xlsx::available()) throw new HttpException('На сервере нет расширения zip — выгрузка Excel недоступна', 500);
        $hw = self::hw((int)$p['id']);
        $s = Database::pdo()->prepare('SELECT * FROM ' . Database::table('hw_items') . ' WHERE hardware_id = ? ORDER BY sort, id');
        $s->execute([$hw['id']]);
        $items = $s->fetchAll();
        $example = !$items;
        if ($example && $hw['kind'] === 'door') {
            // Дверной набор: замок по дорнмассу / межосевому и высоте по фальцу, цилиндр, гарнитур — на активную створку, петли — на обе
            $ex = fn(string $op, string $slot, string $sku, string $name, $qty, $price, $hFrom, $hTo, int $screws, string $opt, string $note = '') => ['opening' => $op, 'slot' => $slot,
                'sku' => $sku, 'name' => $name, 'unit' => 'шт', 'qty' => $qty, 'price' => $price, 'w_from' => null, 'w_to' => null, 'h_from' => $hFrom, 'h_to' => $hTo,
                'screws' => $screws, 'locks' => 0, 'lock_side' => $slot === 'door_hinge' ? 'hinge' : 'handle', 'opt' => $opt, 'note' => $note];
            $items = [
                $ex('door', 'drive', 'XX-101', 'Замок многозапорный, дорнмасс 35, межосевое 92', 1, 9000, 1800, 2199, 8, 'backset=35 pz=92', 'пример — замените своими данными'),
                $ex('door', 'cylinder', 'XX-102', 'Цилиндр 30/40 с ключами', 1, 2500, null, null, 1, ''),
                $ex('door', 'handle', 'XX-103', 'Гарнитур нажимной, межосевое 92', 1, 3500, null, null, 4, 'pz=92'),
                $ex('door,door_passive', 'door_hinge', 'XX-104', 'Петля дверная', 3, 2200, null, 2099, 8, ''),
                $ex('door,door_passive', 'door_hinge', 'XX-104', 'Петля дверная', 4, 2200, 2100, null, 8, ''),
            ];
        } elseif ($example) {
            $items = [
                ['opening' => 'tilt_turn', 'sku' => 'XX-001', 'name' => 'Основной запор с ручкой (привод)', 'unit' => 'шт', 'qty' => 1, 'price' => 4200, 'w_from' => null, 'w_to' => null, 'h_from' => 400, 'h_to' => 1000, 'screws' => 6, 'locks' => 2, 'lock_side' => 'handle', 'note' => 'пример — замените своими данными'],
                ['opening' => 'tilt_turn', 'sku' => 'XX-002', 'name' => 'Угловой переключатель', 'unit' => 'шт', 'qty' => 2, 'price' => 900, 'w_from' => null, 'w_to' => null, 'h_from' => null, 'h_to' => null, 'screws' => 4, 'locks' => 1, 'lock_side' => 'bottom', 'note' => ''],
                ['opening' => 'tilt_turn', 'sku' => 'XX-003', 'name' => 'Ножницы', 'unit' => 'шт', 'qty' => 1, 'price' => 3600, 'w_from' => 400, 'w_to' => 800, 'h_from' => null, 'h_to' => null, 'screws' => 6, 'locks' => 1, 'lock_side' => 'top', 'note' => ''],
                ['opening' => 'turn', 'sku' => 'XX-010', 'name' => 'Запор поворотной створки', 'unit' => 'шт', 'qty' => 1, 'price' => 3000, 'w_from' => null, 'w_to' => null, 'h_from' => null, 'h_to' => null, 'screws' => 6, 'locks' => 2, 'lock_side' => 'handle', 'note' => ''],
                ['opening' => 'any', 'sku' => 'XX-090', 'name' => 'Ручка оконная', 'unit' => 'шт', 'qty' => 1, 'price' => 1200, 'w_from' => null, 'w_to' => null, 'h_from' => null, 'h_to' => null, 'screws' => 2, 'locks' => 0, 'lock_side' => 'handle', 'note' => ''],
            ];
        }
        $num = fn($v) => $v === null || $v === '' ? '' : 0 + $v;
        $rows = [["Состав фурнитуры: {$hw['name']}" . ($example ? ' (пример заполнения)' : '')],
            ['Заполните по строке на каждую деталь. Размеры — створки по фальцу; пустой диапазон — для любого размера. Не меняйте шапку таблицы.'],
            array_values(self::HEAD)];
        foreach ($items as $it) {
            $rows[] = [implode(', ', array_map(fn($o) => self::OPENING[$o] ?? $o, explode(',', (string)$it['opening']))), (string)$it['sku'], $it['name'], $it['unit'], $num($it['qty']), ['v' => $num($it['price']), 's' => 'money'],
                $num($it['w_from']), $num($it['w_to']), $num($it['h_from']), $num($it['h_to']), (int)$it['screws'], (int)$it['locks'],
                self::SIDE[$it['lock_side']] ?? $it['lock_side'], (string)($it['note'] ?? ''),
                $num($it['part_len'] ?? null), $num($it['part_len2'] ?? null), $num($it['part_from'] ?? null), (string)($it['cam_pos'] ?? ''),
                self::PER[$it['per'] ?? 'item'] ?? 'шт', !empty($it['strike_own']) ? 'да' : '', ($it['active'] ?? 1) ? 'да' : 'нет',
                \App\Calc\HwKit::SLOTS[$it['slot'] ?? ''] ?? (string)($it['slot'] ?? ''), $num($it['kg_from'] ?? null), $num($it['kg_to'] ?? null), (string)($it['opt'] ?? ''),
                ($it['mount_on'] ?? 'sash') === 'frame' ? 'на раму' : 'на створку', ['hinge_cover' => 'как накладки', 'handle' => 'как ручка'][$it['color_by'] ?? ''] ?? ''];
        }
        $help = [
            ['Как заполнять состав фурнитуры'], [''],
            ['Колонка', 'Что указать', 'Допустимые значения'],
            ['Тип открывания', 'Для какой створки деталь; несколько — через запятую', implode(', ', self::OPENING)],
            ['Артикул, Наименование', 'Как в вашем каталоге', ''],
            ['Кол-во на створку', 'Сколько деталей ставится на одну створку', 'число, например 1 или 2'],
            ['Цена за ед.', 'Цена для нас, тенге', 'число'],
            ['Ширина / высота от–до', 'Диапазон размера створки по фальцу, мм, для которого нужна деталь. Пусто — любой размер', 'например 401 и 800'],
            ['Саморезов на 1 деталь', 'Сколько саморезов крепит одну деталь', 'целое число'],
            ['Запорных цапф на 1 деталь', 'Сколько точек прижима (цапф) даёт деталь', 'целое число, 0 — нет'],
            ['Где стоят цапфы', 'На какой стороне створки или в каком углу стоит деталь', implode(', ', self::SIDE)],
            ['Длина детали L', 'Длина привода, ножниц, планки; у угла — плечо по вертикали. Пусто — деталь не рисуется', 'мм'],
            ['Плечо 2 (угол)', 'Угловой переключатель: плечо по горизонтали', 'мм'],
            ['Отступ от угла', 'Начало детали от угла её стороны. Пусто у привода — по центру ручки', 'мм'],
            ['Цапфы на детали', 'Где цапфы — мм от начала детали через запятую; у угла v:100 — на вертикали, h:60 — на горизонтали. Пусто — равномерно', 'например 120,640'],
            ['Считать', 'шт — количество как указано; на цапфу — количество × число цапф комплекта (ответные планки)', implode(', ', self::PER)],
            ['Своя ответная планка', 'да — цапфы детали не считаются в «на цапфу»', 'да или пусто'],
            ['Вкл', 'нет — деталь в составе, но не используется (вариант на замену)', 'да или нет; пусто — да'],
            ['Узел', 'Привод, ножницы, угол, петли… — по нему подбирается замена детали в створке', implode(', ', \App\Calc\HwKit::SLOTS)],
            ['Масса створки от–до', 'Деталь только для створок такой массы, кг; пусто — любая', 'например 101 и пусто'],
            ['Условие (опция, параметр)', 'Код опции створки: деталь только с ней; !код — только без неё; параметр=значение (параметры набора — в «Комплектациях фурнитуры»); hand=L/R — сторона петель. Через пробел — все условия сразу, через | — любое. Пусто — всегда', 'например strong_hinge, !strong_hinge, cam=v hand=L, burglar|cam=v'],
            ['Крепить', 'Куда ставится деталь — цех получает раздельные списки', 'на створку, на раму'],
            ['Цвет детали', 'Декоры, накладки — в цвет накладок петель или ручки изделия', 'как накладки, как ручка или пусто'],
            [''],
            ['Пример: ножницы для створок шириной 401–800 мм — одна строка, для 801–1200 мм — другая строка с другим артикулом.'],
        ];
        Xlsx::download('sostav-furnitury-' . preg_replace('/[^\w-]+/u', '-', mb_strtolower($hw['name'])) . '.xlsx', [
            ['name' => 'Состав', 'cols' => [20, 14, 38, 7, 10, 12, 12, 11, 12, 11, 12, 12, 16, 30, 12, 12, 12, 18, 12, 12, 8, 18, 10, 10, 16, 12, 14], 'rows' => $rows, 'styles' => [0 => 'title', 2 => 'head'], 'freeze' => 3],
            ['name' => 'Как заполнять', 'cols' => [28, 62, 44], 'rows' => $help, 'styles' => [0 => 'title', 2 => 'head']],
        ]);
    }

    /** Примерка состава: какие детали подберутся на створку заданного типа, размера по фальцу, массы и опций. */
    public static function preview(Request $r, array $p): array
    {
        $hw = self::hw((int)$p['id']);
        $in = $r->json();
        $door = $hw['kind'] === 'door';
        $kind = isset(\App\Calc\HwKit::OPENINGS[$in['opening'] ?? '']) && str_starts_with((string)$in['opening'], 'door') === $door ? $in['opening'] : ($door ? 'door' : 'tilt_turn');
        $s = Database::pdo()->prepare('SELECT * FROM ' . Database::table('hw_items') . ' WHERE hardware_id = ? ORDER BY sort, id');
        $s->execute([$hw['id']]);
        $codes = array_values(array_filter(array_map('strval', (array)($in['codes'] ?? []))));
        $ps = Database::pdo()->prepare('SELECT * FROM ' . Database::table('hw_params') . ' WHERE hardware_id = ? ORDER BY sort, id');
        $ps->execute([$hw['id']]);
        $params = \App\Calc\HwKit::resolve($ps->fetchAll(), array_map('strval', array_filter((array)($in['params'] ?? []), 'is_scalar')), $codes)
            + ['hand' => in_array($in['hand'] ?? '', ['L', 'R'], true) ? $in['hand'] : 'L'];
        $res = \App\Calc\HwKit::match($s->fetchAll(), $kind, (float)($in['w'] ?? 0), (float)($in['h'] ?? 0), (float)($in['kg'] ?? 0), $codes, [], $params);
        return ['data' => [
            'items' => array_map(fn($x) => ['id' => (int)$x['item']['id'], 'sku' => (string)$x['item']['sku'], 'name' => $x['item']['name'], 'qty' => $x['qty'], 'slot' => $x['item']['slot'] ?? ''], $res['items']),
            'cams' => $res['cams'],
        ]];
    }

    /** Загрузка заполненного файла (.xlsx или .csv) — заменяет состав этой фурнитуры. */
    public static function import(Request $r, array $p): array
    {
        $hw = self::hw((int)$p['id']);
        $in = $r->json();
        $data = base64_decode((string)($in['file'] ?? ''), true);
        if (!$data) throw new HttpException('Выберите файл', 422);
        if (strlen($data) > 5 * 1024 * 1024) throw new HttpException('Файл больше 5 МБ', 422);
        $tmp = tempnam(sys_get_temp_dir(), 'hwi');
        file_put_contents($tmp, $data);
        try {
            $rows = str_starts_with($data, "PK") ? Xlsx::read($tmp) : self::csvRows($data);
        } finally {
            @unlink($tmp);
        }

        // Шапка: строка, где есть «Наименование»
        $map = null;
        $start = 0;
        foreach ($rows as $i => $row) {
            $norm = array_map(fn($v) => mb_strtolower(trim((string)$v)), $row);
            if (in_array(mb_strtolower(self::HEAD['name']), $norm, true)) {
                $map = [];
                foreach (self::HEAD as $key => $title) {
                    $idx = array_search(mb_strtolower($title), $norm, true);
                    if ($idx !== false) $map[$key] = $idx;
                }
                $start = $i + 1;
                break;
            }
        }
        if (!$map) throw new HttpException('Не найдена шапка таблицы (колонка «' . self::HEAD['name'] . '»). Используйте шаблон из программы.', 422);

        $opening = array_flip(self::OPENING) + array_combine(array_keys(self::OPENING), array_keys(self::OPENING));
        $side = array_flip(self::SIDE) + array_combine(array_keys(self::SIDE), array_keys(self::SIDE));
        $numOrNull = fn($v) => trim((string)$v) === '' ? null : (float)str_replace([',', ' ', "\u{00A0}"], ['.', '', ''], (string)$v);
        $items = [];
        $errors = [];
        foreach (array_slice($rows, $start) as $k => $row) {
            $line = $start + $k + 1;
            $get = fn($key) => isset($map[$key]) ? trim((string)($row[$map[$key]] ?? '')) : '';
            $name = $get('name');
            if ($name === '') continue;
            // Открывание: одно или несколько через запятую («поворотно-откидная, поворотная»)
            $ops = array_map(fn($o) => $opening[mb_strtolower(trim($o))] ?? null, array_filter(explode(',', $get('opening')), fn($o) => trim($o) !== ''));
            $op = !$ops ? 'any' : (in_array(null, $ops, true) ? null : (in_array('any', $ops, true) ? 'any' : implode(',', array_unique($ops))));
            $ls = $side[mb_strtolower($get('lock_side'))] ?? ($get('lock_side') === '' ? 'handle' : null);
            if ($op === null) { $errors[] = "Строка $line: тип открывания «{$get('opening')}» — укажите: " . implode(', ', self::OPENING); continue; }
            if ($ls === null) { $errors[] = "Строка $line: «{$get('lock_side')}» — укажите: " . implode(', ', self::SIDE); continue; }
            $qty = $numOrNull($get('qty')) ?? 1;
            if ($qty <= 0) { $errors[] = "Строка $line: количество должно быть больше 0"; continue; }
            $dim = fn($key) => ($v = $numOrNull($get($key))) === null || $v <= 0 ? null : (int)round($v);
            $items[] = [
                'opening' => $op, 'sku' => mb_substr($get('sku'), 0, 60) ?: null, 'name' => mb_substr($name, 0, 160), 'unit' => mb_substr($get('unit') ?: 'шт', 0, 10),
                'qty' => $qty, 'price' => max(0, $numOrNull($get('price')) ?? 0),
                'w_from' => $dim('w_from'), 'w_to' => $dim('w_to'), 'h_from' => $dim('h_from'), 'h_to' => $dim('h_to'),
                'screws' => max(0, (int)($numOrNull($get('screws')) ?? 0)), 'locks' => max(0, (int)($numOrNull($get('locks')) ?? 0)),
                'lock_side' => $ls, 'note' => mb_substr($get('note'), 0, 255) ?: null,
                'part_len' => $dim('part_len'), 'part_len2' => $dim('part_len2'),
                'part_from' => ($v = $numOrNull($get('part_from'))) === null ? null : (int)round($v),
                'cam_pos' => mb_substr(preg_replace('/\s+/', '', $get('cam_pos')), 0, 120) ?: null,
                'per' => array_search(mb_strtolower($get('per')), array_map('mb_strtolower', self::PER), true) ?: (isset(self::PER[$get('per')]) ? $get('per') : 'item'),
                'strike_own' => in_array(mb_strtolower($get('strike_own')), ['да', '1', 'yes', '+'], true) ? 1 : 0,
                'active' => in_array(mb_strtolower($get('active')), ['нет', '0', 'no', '-'], true) ? 0 : 1,
                'slot' => ($sl = array_search($get('slot'), \App\Calc\HwKit::SLOTS, true)) !== false ? $sl : (isset(\App\Calc\HwKit::SLOTS[$get('slot')]) ? $get('slot') : null),
                'kg_from' => $dim('kg_from'), 'kg_to' => $dim('kg_to'), 'opt' => mb_substr(preg_replace('/\s+/', ' ', $get('opt')), 0, 200) ?: null,
                'mount_on' => str_contains(mb_strtolower($get('mount_on')), 'рам') ? 'frame' : 'sash',
                'color_by' => ['как накладки' => 'hinge_cover', 'накладки' => 'hinge_cover', 'как ручка' => 'handle', 'ручка' => 'handle'][mb_strtolower($get('color_by'))] ?? null,
            ];
        }
        if ($errors) throw new HttpException('В файле есть ошибки — исправьте и загрузите снова', 422, ['rows' => implode("\n", array_slice($errors, 0, 20))]);
        if (!$items) throw new HttpException('В файле нет строк с деталями', 422);

        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $pdo->prepare('DELETE FROM ' . Database::table('hw_items') . ' WHERE hardware_id = ?')->execute([$hw['id']]);
            $ins = $pdo->prepare('INSERT INTO ' . Database::table('hw_items') . ' (hardware_id, opening, sku, name, unit, qty, price, w_from, w_to, h_from, h_to, screws, locks, lock_side, note, sort, part_len, part_len2, part_from, cam_pos, per, strike_own, active, slot, kg_from, kg_to, opt, mount_on, color_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
            foreach ($items as $i => $it) {
                $ins->execute([$hw['id'], $it['opening'], $it['sku'], $it['name'], $it['unit'], $it['qty'], $it['price'], $it['w_from'], $it['w_to'],
                    $it['h_from'], $it['h_to'], $it['screws'], $it['locks'], $it['lock_side'], $it['note'], ($i + 1) * 10,
                    $it['part_len'], $it['part_len2'], $it['part_from'], $it['cam_pos'], $it['per'], $it['strike_own'], $it['active'], $it['slot'], $it['kg_from'], $it['kg_to'], $it['opt'], $it['mount_on'], $it['color_by']]);
            }
            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        return ['data' => ['imported' => count($items), 'hardware' => $hw['name']]];
    }

    /** CSV из Excel: «;» или «,», UTF-8 (с BOM) или Windows-1251. */
    private static function csvRows(string $data): array
    {
        if (str_starts_with($data, "\xEF\xBB\xBF")) $data = substr($data, 3);
        elseif (!mb_check_encoding($data, 'UTF-8')) $data = mb_convert_encoding($data, 'UTF-8', 'Windows-1251');
        $first = strtok($data, "\n");
        $sep = substr_count((string)$first, ';') >= substr_count((string)$first, ',') ? ';' : ',';
        $rows = [];
        $h = fopen('php://memory', 'r+');
        fwrite($h, $data);
        rewind($h);
        while (($row = fgetcsv($h, 0, $sep, '"', '')) !== false) $rows[] = $row;
        fclose($h);
        return $rows;
    }
}
