<?php
declare(strict_types=1);

namespace App;

/**
 * Минимальная работа с Excel (.xlsx) без библиотек: запись нескольких листов со стилями
 * (заголовок, шапка таблицы, числа, итог) и чтение первого листа. Нужен ZipArchive (есть на PS.kz).
 *
 * Лист: ['name' => 'Профиль', 'cols' => [ширины], 'rows' => [[ячейки]...], 'styles' => [№ строки => 'title'|'head'|'total'|'group']]
 * Ячейка: строка, число или ['v' => значение, 's' => 'money'|'num'|'bold'].
 */
final class Xlsx
{
    private const STYLE = ['' => 0, 'title' => 1, 'head' => 2, 'num' => 3, 'money' => 4, 'total' => 5, 'group' => 6, 'bold' => 7, 'totalmoney' => 8, 'wrap' => 9, 'entry' => 10];

    public static function available(): bool
    {
        return class_exists(\ZipArchive::class);
    }

    /** Отдать файл браузеру и завершить запрос. */
    public static function download(string $filename, array $sheets): never
    {
        $tmp = tempnam(sys_get_temp_dir(), 'xlsx');
        self::write($tmp, $sheets);
        header('Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        header('Content-Disposition: attachment; filename="' . $filename . '"; filename*=UTF-8\'\'' . rawurlencode($filename));
        header('Content-Length: ' . filesize($tmp));
        header('Cache-Control: no-store');
        readfile($tmp);
        @unlink($tmp);
        exit;
    }

    public static function write(string $path, array $sheets): void
    {
        $zip = new \ZipArchive();
        if ($zip->open($path, \ZipArchive::CREATE | \ZipArchive::OVERWRITE) !== true) throw new HttpException('Не удалось создать файл Excel', 500);
        $strings = [];
        $sheetXml = [];
        foreach (array_values($sheets) as $i => $sh) $sheetXml[$i] = self::sheet($sh, $strings);

        $n = count($sheetXml);
        $ct = '';
        $wbSheets = '';
        $rels = '';
        foreach ($sheetXml as $i => $xml) {
            $k = $i + 1;
            $zip->addFromString("xl/worksheets/sheet$k.xml", $xml);
            $ct .= "<Override PartName=\"/xl/worksheets/sheet$k.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/>";
            $name = self::esc(mb_substr(preg_replace('/[\\\\\/?*\[\]:]/u', ' ', (string)($sheets[array_keys($sheets)[$i]]['name'] ?? "Лист$k")), 0, 31));
            $wbSheets .= "<sheet name=\"$name\" sheetId=\"$k\" r:id=\"rId$k\"/>";
            $rels .= "<Relationship Id=\"rId$k\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet$k.xml\"/>";
        }
        $rels .= '<Relationship Id="rId' . ($n + 1) . '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
            . '<Relationship Id="rId' . ($n + 2) . '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>';

        $zip->addFromString('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            . '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
            . '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            . '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
            . '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>'
            . $ct . '</Types>');
        $zip->addFromString('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            . '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
        $zip->addFromString('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            . "<sheets>$wbSheets</sheets></workbook>");
        $zip->addFromString('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">$rels</Relationships>");
        $zip->addFromString('xl/styles.xml', self::styles());
        $ss = '';
        foreach (array_keys($strings) as $s) $ss .= '<si><t xml:space="preserve">' . self::esc((string)$s) . '</t></si>';
        $zip->addFromString('xl/sharedStrings.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="' . count($strings) . '" uniqueCount="' . count($strings) . "\">$ss</sst>");
        $zip->close();
    }

    private static function sheet(array $sh, array &$strings): string
    {
        $cols = '';
        foreach ($sh['cols'] ?? [] as $i => $w) $cols .= '<col min="' . ($i + 1) . '" max="' . ($i + 1) . '" width="' . (float)$w . '" customWidth="1"/>';
        $rowsXml = '';
        $merge = '';
        foreach (array_values($sh['rows'] ?? []) as $r => $row) {
            $rn = $r + 1;
            $rowStyle = $sh['styles'][$r] ?? '';
            $cells = '';
            foreach (array_values($row) as $c => $cell) {
                $ref = self::col($c) . $rn;
                $v = is_array($cell) ? ($cell['v'] ?? null) : $cell;
                $st = is_array($cell) ? ($cell['s'] ?? '') : '';
                if ($rowStyle === 'total') $st = $st === 'money' ? 'totalmoney' : 'total';
                elseif ($rowStyle !== '' && $st === '') $st = $rowStyle;
                $s = self::STYLE[$st] ?? 0;
                if ($v === null || $v === '') {
                    if ($s) $cells .= "<c r=\"$ref\" s=\"$s\"/>";
                } elseif (is_int($v) || is_float($v)) {
                    $cells .= "<c r=\"$ref\" s=\"" . ($s ?: self::STYLE['num']) . "\"><v>" . (0 + $v) . '</v></c>';
                } else {
                    $v = (string)$v;
                    // Защита от формул при открытии (CSV-инъекция не грозит: значение — строка, но оставим как текст)
                    if (!isset($strings[$v])) $strings[$v] = count($strings);
                    $cells .= "<c r=\"$ref\" t=\"s\" s=\"$s\"><v>{$strings[$v]}</v></c>";
                }
            }
            $ht = $rowStyle === 'title' ? ' ht="22" customHeight="1"' : '';
            $rowsXml .= "<row r=\"$rn\"$ht>$cells</row>";
            if ($rowStyle === 'title' && !empty($sh['cols'])) $merge .= '<mergeCell ref="A' . $rn . ':' . self::col(count($sh['cols']) - 1) . $rn . '"/>';
        }
        $freeze = isset($sh['freeze']) ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="' . (int)$sh['freeze'] . '" topLeftCell="A' . ((int)$sh['freeze'] + 1) . '" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' : '';
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            . $freeze . ($cols ? "<cols>$cols</cols>" : '') . "<sheetData>$rowsXml</sheetData>"
            . (isset($sh['filter']) && !empty($sh['cols']) ? '<autoFilter ref="A'.(int)$sh['filter'].':'.self::col(count($sh['cols'])-1).count($sh['rows']).'"/>' : '')
            . ($merge ? "<mergeCells>$merge</mergeCells>" : '')
            . '<pageMargins left="0.5" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>';
    }

    private static function styles(): string
    {
        $b = '<border><left style="thin"><color rgb="FFB7C0CC"/></left><right style="thin"><color rgb="FFB7C0CC"/></right><top style="thin"><color rgb="FFB7C0CC"/></top><bottom style="thin"><color rgb="FFB7C0CC"/></bottom><diagonal/></border>';
        $xf = fn($num, $font, $fill, $border, $align = '') => "<xf numFmtId=\"$num\" fontId=\"$font\" fillId=\"$fill\" borderId=\"$border\" applyNumberFormat=\"1\" applyFont=\"1\" applyFill=\"1\" applyBorder=\"1\"" . ($align ? " applyAlignment=\"1\">$align</xf>" : '/>');
        $center = '<alignment horizontal="center" vertical="center" wrapText="1"/>';
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            . '<numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0.###"/><numFmt numFmtId="165" formatCode="#,##0.00"/><numFmt numFmtId="166" formatCode="#,##0.######"/></numFmts>'
            . '<fonts count="4"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="13"/><name val="Arial"/></font>'
            . '<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font></fonts>'
            . '<fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
            . '<fill><patternFill patternType="solid"><fgColor rgb="FF1F6FEB"/></patternFill></fill>'
            . '<fill><patternFill patternType="solid"><fgColor rgb="FFEAF1FD"/></patternFill></fill>'
            . '<fill><patternFill patternType="solid"><fgColor rgb="FFF3F5F8"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF2BD"/></patternFill></fill></fills>'
            . "<borders count=\"2\"><border><left/><right/><top/><bottom/><diagonal/></border>$b</borders>"
            . '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
            . '<cellXfs count="11">'
            . $xf(0, 0, 0, 1)                      // 0 обычный
            . $xf(0, 1, 0, 0)                      // 1 заголовок
            . $xf(0, 2, 2, 1, $center)             // 2 шапка
            . $xf(164, 0, 0, 1)                    // 3 число
            . $xf(165, 0, 0, 1)                    // 4 деньги
            . $xf(0, 3, 4, 1)                      // 5 итог
            . $xf(0, 3, 3, 1)                      // 6 группа
            . $xf(0, 3, 0, 1)                      // 7 жирный
            . $xf(165, 3, 4, 1)                    // 8 итог-деньги
            . $xf(0, 0, 0, 1, '<alignment vertical="top" wrapText="1"/>') // 9 перенос
            . $xf(166, 0, 5, 1)                    // 10 price entry (yellow)
            . '</cellXfs></styleSheet>';
    }

    private static function col(int $i): string
    {
        $s = '';
        for ($i++; $i > 0; $i = intdiv($i - 1, 26)) $s = chr(65 + ($i - 1) % 26) . $s;
        return $s;
    }

    private static function esc(string $s): string
    {
        return htmlspecialchars(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', '', $s), ENT_XML1 | ENT_QUOTES, 'UTF-8');
    }

    /** Прочитать первый лист .xlsx как массив строк (значения — строки). */
    public static function read(string $path, ?int $maxRows=null, ?int $maxCols=null): array
    {
        $zip = new \ZipArchive();
        if ($zip->open($path) !== true) throw new HttpException('Файл не похож на Excel (.xlsx)', 422);
        $shared = [];
        if (($x = $zip->getFromName('xl/sharedStrings.xml')) !== false) {
            $sx = simplexml_load_string($x, \SimpleXMLElement::class, LIBXML_NONET);
            foreach ($sx->si as $si) {
                $t = isset($si->t) ? (string)$si->t : '';
                foreach ($si->r ?? [] as $run) $t .= (string)$run->t;
                $shared[] = $t;
            }
        }
        // Первый лист по workbook (имя файла может отличаться)
        $sheetPath = 'xl/worksheets/sheet1.xml';
        if (($rels = $zip->getFromName('xl/_rels/workbook.xml.rels')) !== false && ($wb = $zip->getFromName('xl/workbook.xml')) !== false) {
            $w = simplexml_load_string($wb, \SimpleXMLElement::class, LIBXML_NONET);
            $first = $w->sheets->sheet[0] ?? null;
            if ($first) {
                $rid = (string)$first->attributes('http://schemas.openxmlformats.org/officeDocument/2006/relationships')['id'];
                $rx = simplexml_load_string($rels, \SimpleXMLElement::class, LIBXML_NONET);
                foreach ($rx->Relationship as $rel) {
                    if ((string)$rel['Id'] === $rid) $sheetPath = 'xl/' . ltrim(preg_replace('#^/?xl/#', '', (string)$rel['Target']), '/');
                }
            }
        }
        $xml = $zip->getFromName($sheetPath);
        $zip->close();
        if ($xml === false) throw new HttpException('В файле нет листа с данными', 422);
        $sx = simplexml_load_string($xml, \SimpleXMLElement::class, LIBXML_NONET);
        $rows = [];
        foreach ($sx->sheetData->row as $row) {
            if ($maxRows!==null && count($rows)>=$maxRows) throw new HttpException('Слишком много строк в Excel',422);
            $line = [];
            foreach ($row->c as $c) {
                preg_match('/^([A-Z]+)/', (string)$c['r'], $m);
                $idx = 0;
                foreach (str_split($m[1] ?? 'A') as $ch) $idx = $idx * 26 + (ord($ch) - 64);
                if ($maxCols!==null && ($idx<1 || $idx>$maxCols)) throw new HttpException('Слишком много колонок в Excel',422);
                $t = (string)$c['t'];
                $v = $t === 's' ? ($shared[(int)$c->v] ?? '') : ($t === 'inlineStr' ? (string)$c->is->t : (string)$c->v);
                $line[$idx - 1] = $v;
            }
            if ($line) {
                $max = max(array_keys($line));
                $full = [];
                for ($i = 0; $i <= $max; $i++) $full[] = $line[$i] ?? '';
                $rows[] = $full;
            }
        }
        return $rows;
    }
}
