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
            ['Меняйте цену, валюту (₸ или ₽), поставщика, код 1С и учёт. Колонку ID не трогайте — по ней строки находятся при загрузке.'],
            self::HEAD];
        foreach ($rows as $a) {
            $out[] = [(int)$a['id'], (string)($a['sys_name'] ?? 'общий'), (string)$a['role'], (string)$a['sku'], (string)$a['name'], (string)$a['unit'],
                ['v' => (float)$a['price'], 's' => 'money'], ($a['currency'] ?? 'KZT') === 'RUB' ? '₽' : '₸', (string)($a['sup_name'] ?? ''),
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
        $skipped = [];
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
                $priceTxt = str_replace([' ', "\u{00A0}", ','], ['', '', '.'], $get('Цена'));
                $price = $priceTxt === '' ? (float)$a['price'] : max(0, (float)$priceTxt);
                $curTxt = mb_strtolower($get('Валюта'));
                $currency = in_array($curTxt, ['₽', 'rub', 'руб', 'руб.', 'р'], true) ? 'RUB' : (in_array($curTxt, ['₸', 'kzt', 'тг', 'тенге'], true) ? 'KZT' : ($a['currency'] ?? 'KZT'));
                $supName = mb_strtolower($get('Поставщик'));
                $supId = $supName === '' ? ($a['supplier_id'] !== null ? (int)$a['supplier_id'] : null) : ($sup[$supName] ?? ($a['supplier_id'] !== null ? (int)$a['supplier_id'] : null));
                if ($supName !== '' && !isset($sup[$supName])) $skipped[] = "ID $id: поставщик «{$get('Поставщик')}» не найден — оставлен прежний";
                $ext = isset($map['Код 1С']) ? (mb_substr($get('Код 1С'), 0, 60) ?: null) : ($a['ext_code'] ?? null);
                $cm = $count[mb_strtolower($get('Учёт'))] ?? ($a['count_mode'] ?? 'item');
                $upd->execute([$price, $currency, $supId, $ext, $cm, $id]);
                $done++;
            }
            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        return ['data' => ['updated' => $done, 'notes' => array_slice($skipped, 0, 30)]];
    }

    /** POST /articles/supplier {ids: [...], supplier_id} — назначить поставщика отмеченным позициям. */
    public static function assignSupplier(Request $r): array
    {
        $in = $r->json();
        $ids = array_values(array_filter(array_map('intval', (array)($in['ids'] ?? []))));
        if (!$ids) throw new HttpException('Не выбраны позиции', 422);
        $sup = $in['supplier_id'] === null || $in['supplier_id'] === '' ? null : (int)$in['supplier_id'];
        $st = Database::pdo()->prepare('UPDATE ' . self::t('articles') . ' SET supplier_id = ? WHERE id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')');
        $st->execute([$sup, ...$ids]);
        return ['data' => ['updated' => $st->rowCount()]];
    }
}
