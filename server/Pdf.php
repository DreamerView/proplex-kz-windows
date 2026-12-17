<?php
declare(strict_types=1);

namespace App;

/**
 * Простой PDF без внешних библиотек: страницы A4, текст (шрифт Arimo с кириллицей и казахскими буквами — в файл попадают
 * только нужные буквы), линии, прямоугольники, многоугольники. Координаты — миллиметры от левого верхнего угла,
 * у текста y — базовая линия. Для архива заказов (OrderArchive): документ открывается любым просмотрщиком без программы.
 */
final class Pdf
{
    private const K = 72 / 25.4;
    public const W = 210.0;
    public const H = 297.0;
    /** @var list<string> */
    private array $pages = [];
    private int $page = -1;
    /** @var array<string, Ttf> */
    private array $fonts = [];
    private string $style = 'R';
    private float $size = 10.0;
    private string $title = '';

    public function __construct(string $title = '')
    {
        $dir = BASE_PATH . '/server/fonts/';
        $this->fonts = ['R' => new Ttf($dir . 'Arimo-Regular.ttf'), 'B' => new Ttf($dir . 'Arimo-Bold.ttf')];
        $this->title = $title;
    }

    public function addPage(): int
    {
        $this->pages[] = '';
        return $this->page = count($this->pages) - 1;
    }

    public function pageCount(): int
    {
        return count($this->pages);
    }

    public function setPage(int $i): void
    {
        $this->page = $i;
    }

    private function out(string $s): void
    {
        $this->pages[$this->page] .= $s . "\n";
    }

    private static function n(float $v): string
    {
        $s = number_format($v, 2, '.', '');
        return rtrim(rtrim($s, '0'), '.') ?: '0';
    }

    private static function x(float $mm): string
    {
        return self::n($mm * self::K);
    }

    private static function y(float $mm): string
    {
        return self::n((self::H - $mm) * self::K);
    }

    private static function rgb(array $c, string $op): string
    {
        return self::n($c[0] / 255) . ' ' . self::n($c[1] / 255) . ' ' . self::n($c[2] / 255) . ' ' . $op;
    }

    public function font(string $style = 'R', float $size = 10.0): void
    {
        $this->style = isset($this->fonts[$style]) ? $style : 'R';
        $this->size = $size;
    }

    /** Ширина строки, мм. */
    public function width(string $s, ?string $style = null, ?float $size = null): float
    {
        $f = $this->fonts[$style ?? $this->style];
        return $f->width($s) * ($size ?? $this->size) / 72 * 25.4;
    }

    /** Текст; align L — от x, R — до x, C — по центру x. */
    public function text(float $x, float $y, string $s, string $align = 'L', array $color = [0, 0, 0]): void
    {
        $s = str_replace(["\r", "\n", "\t"], ' ', $s);
        if ($s === '') return;
        if ($align !== 'L') {
            $w = $this->width($s);
            $x -= $align === 'R' ? $w : $w / 2;
        }
        $hex = $this->fonts[$this->style]->encode($s);
        $this->out('BT ' . self::rgb($color, 'rg') . ' /F' . $this->style . ' ' . self::n($this->size) . ' Tf ' . self::x($x) . ' ' . self::y($y) . " Td <$hex> Tj ET");
    }

    /** Разбить текст на строки не шире w мм (по словам; слишком длинное слово — по буквам). */
    public function wrap(string $s, float $w): array
    {
        $out = [];
        foreach (preg_split('/\r?\n/', $s) as $para) {
            $line = '';
            foreach (preg_split('/ +/', trim($para)) as $word) {
                $try = $line === '' ? $word : "$line $word";
                if ($this->width($try) <= $w) { $line = $try; continue; }
                if ($line !== '') $out[] = $line;
                $line = '';
                while ($this->width($word) > $w && mb_strlen($word) > 1) {
                    $n = mb_strlen($word);
                    while ($n > 1 && $this->width(mb_substr($word, 0, $n)) > $w) $n--;
                    $out[] = mb_substr($word, 0, $n);
                    $word = mb_substr($word, $n);
                }
                $line = $word;
            }
            $out[] = $line;
        }
        return $out;
    }

    public function line(float $x1, float $y1, float $x2, float $y2, float $lw = 0.2, array $color = [0, 0, 0], ?array $dash = null): void
    {
        $this->out('q ' . self::rgb($color, 'RG') . ' ' . self::n($lw * self::K) . ' w' . ($dash ? ' [' . implode(' ', array_map(fn($d) => self::n($d * self::K), $dash)) . '] 0 d' : '')
            . ' ' . self::x($x1) . ' ' . self::y($y1) . ' m ' . self::x($x2) . ' ' . self::y($y2) . ' l S Q');
    }

    public function rect(float $x, float $y, float $w, float $h, ?array $fill = null, ?array $stroke = [0, 0, 0], float $lw = 0.2): void
    {
        $this->poly([[$x, $y], [$x + $w, $y], [$x + $w, $y + $h], [$x, $y + $h]], $fill, $stroke, $lw);
    }

    /** Многоугольник (замкнутый) или ломаная (close = false). */
    public function poly(array $pts, ?array $fill = null, ?array $stroke = [0, 0, 0], float $lw = 0.2, bool $close = true): void
    {
        if (count($pts) < 2 || (!$fill && !$stroke)) return;
        $p = [];
        foreach ($pts as $i => [$x, $y]) $p[] = self::x($x) . ' ' . self::y($y) . ($i ? ' l' : ' m');
        $op = $fill && $stroke ? ($close ? 'b' : 'B') : ($fill ? 'f' : ($close ? 's' : 'S'));
        $this->out('q ' . ($fill ? self::rgb($fill, 'rg') . ' ' : '') . ($stroke ? self::rgb($stroke, 'RG') . ' ' . self::n($lw * self::K) . ' w ' : '')
            . '1 j ' . implode(' ', $p) . " $op Q");
    }

    /** Готовый файл PDF. */
    public function output(): string
    {
        $objs = [];
        $add = function (string $body) use (&$objs): int {
            $objs[] = $body;
            return count($objs);
        };
        $add(''); // 1 — каталог, заполним в конце
        $add(''); // 2 — список страниц
        $fontRefs = [];
        $fontIds = [];
        foreach ($this->fonts as $k => $f) {
            if (!$f->usedAny()) continue;
            $fontIds[$k] = $f->objects($add);
            $fontRefs[] = "/F$k {$fontIds[$k]} 0 R";
        }
        $kids = [];
        foreach ($this->pages as $content) {
            $z = gzcompress($content, 6);
            $cid = $add('<< /Length ' . strlen($z) . " /Filter /FlateDecode >>\nstream\n$z\nendstream");
            $kids[] = $add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' . self::n(self::W * self::K) . ' ' . self::n(self::H * self::K) . '] '
                . '/Resources << /Font << ' . implode(' ', $fontRefs) . " >> >> /Contents $cid 0 R >>");
        }
        $objs[1] = '<< /Type /Pages /Kids [' . implode(' ', array_map(fn($i) => "$i 0 R", $kids)) . '] /Count ' . count($kids) . ' >>';
        $info = $add('<< /Producer (Proplex Windows) /Title ' . self::utf16($this->title) . ' /CreationDate (D:' . date('YmdHis') . ') >>');
        $objs[0] = '<< /Type /Catalog /Pages 2 0 R >>';
        $pdf = "%PDF-1.5\n%\xE2\xE3\xCF\xD3\n";
        $offs = [];
        foreach ($objs as $i => $body) {
            $offs[] = strlen($pdf);
            $pdf .= ($i + 1) . " 0 obj\n$body\nendobj\n";
        }
        $x = strlen($pdf);
        $pdf .= "xref\n0 " . (count($objs) + 1) . "\n0000000000 65535 f \n";
        foreach ($offs as $o) $pdf .= sprintf("%010d 00000 n \n", $o);
        $pdf .= 'trailer << /Size ' . (count($objs) + 1) . " /Root 1 0 R /Info $info 0 R >>\nstartxref\n$x\n%%EOF\n";
        return $pdf;
    }

    /** Строка PDF в UTF-16 (для заголовка документа). */
    private static function utf16(string $s): string
    {
        return '<FEFF' . strtoupper(bin2hex(mb_convert_encoding($s, 'UTF-16BE', 'UTF-8'))) . '>';
    }
}

/**
 * Шрифт TrueType для PDF: чтение таблиц, коды глифов для текста, ширины и урезанная копия шрифта —
 * глифы, которых нет в тексте, пустые (номера глифов прежние, поэтому составные глифы и CIDToGIDMap /Identity работают как есть).
 */
final class Ttf
{
    private string $d;
    /** @var array<string, array{int, int}> */
    private array $tab = [];
    private int $upm = 1000;
    private int $numGlyphs = 0;
    private int $longLoca = 0;
    /** @var array<int, int> */
    private array $cmap = [];
    /** @var list<int> */
    private array $adv = [];
    /** @var array<int, int> gid → символ (для копирования текста из PDF) */
    private array $used = [];
    public string $name = 'Font';
    private array $metrics = [];

    public function __construct(string $file)
    {
        $d = @file_get_contents($file);
        if ($d === false) throw new \RuntimeException('Нет файла шрифта ' . basename($file));
        $this->d = $d;
        $n = $this->u16(4);
        for ($i = 0; $i < $n; $i++) {
            $o = 12 + $i * 16;
            $this->tab[substr($d, $o, 4)] = [$this->u32($o + 8), $this->u32($o + 12)];
        }
        foreach (['head', 'hhea', 'maxp', 'hmtx', 'loca', 'glyf', 'cmap'] as $t) {
            if (!isset($this->tab[$t])) throw new \RuntimeException("В шрифте нет таблицы $t");
        }
        $h = $this->tab['head'][0];
        $this->upm = $this->u16($h + 18);
        $this->longLoca = $this->i16($h + 50);
        $bbox = [$this->i16($h + 36), $this->i16($h + 38), $this->i16($h + 40), $this->i16($h + 42)];
        $this->numGlyphs = $this->u16($this->tab['maxp'][0] + 4);
        $hh = $this->tab['hhea'][0];
        $nh = $this->u16($hh + 34);
        $m = $this->tab['hmtx'][0];
        for ($g = 0; $g < $this->numGlyphs; $g++) $this->adv[] = $this->u16($m + 4 * min($g, $nh - 1));
        $asc = $this->i16($hh + 4);
        $desc = $this->i16($hh + 6);
        $cap = $asc;
        if (isset($this->tab['OS/2'])) {
            $os = $this->tab['OS/2'][0];
            if ($this->u16($os) >= 2 && $this->tab['OS/2'][1] >= 90) $cap = $this->i16($os + 88);
        }
        $italic = isset($this->tab['post']) ? $this->i16($this->tab['post'][0] + 4) : 0;
        $sc = 1000 / $this->upm;
        $this->metrics = ['ascent' => (int)round($asc * $sc), 'descent' => (int)round($desc * $sc), 'cap' => (int)round($cap * $sc),
            'bbox' => array_map(fn($v) => (int)round($v * $sc), $bbox), 'italic' => $italic];
        $this->name = preg_replace('/[^A-Za-z0-9-]/', '', pathinfo($file, PATHINFO_FILENAME)) ?: 'Font';
        $this->readCmap();
        $this->used[0] = 0;
    }

    private function u16(int $o): int { return unpack('n', $this->d, $o)[1]; }
    private function i16(int $o): int { $v = $this->u16($o); return $v >= 0x8000 ? $v - 0x10000 : $v; }
    private function u32(int $o): int { return unpack('N', $this->d, $o)[1]; }

    private function readCmap(): void
    {
        $c = $this->tab['cmap'][0];
        $n = $this->u16($c + 2);
        $best = null;
        for ($i = 0; $i < $n; $i++) {
            $pid = $this->u16($c + 4 + $i * 8);
            $eid = $this->u16($c + 6 + $i * 8);
            $off = $c + $this->u32($c + 8 + $i * 8);
            $fmt = $this->u16($off);
            if ($pid === 3 && $eid === 10 && $fmt === 12) { $best = [$off, 12]; break; }
            if ($pid === 3 && $eid === 1 && $fmt === 4) $best = [$off, 4];
            elseif ($pid === 0 && $fmt === 4 && !$best) $best = [$off, 4];
        }
        if (!$best) throw new \RuntimeException('В шрифте нет таблицы символов Unicode');
        [$o, $fmt] = $best;
        if ($fmt === 12) {
            $groups = $this->u32($o + 12);
            for ($i = 0; $i < $groups; $i++) {
                $g = $o + 16 + $i * 12;
                [$s, $e, $gid] = [$this->u32($g), $this->u32($g + 4), $this->u32($g + 8)];
                for ($cp = $s; $cp <= $e && $cp <= 0x2FFFF; $cp++) $this->cmap[$cp] = $gid + $cp - $s;
            }
            return;
        }
        $seg = $this->u16($o + 6) / 2;
        $ends = $o + 14;
        $starts = $ends + $seg * 2 + 2;
        $deltas = $starts + $seg * 2;
        $ranges = $deltas + $seg * 2;
        for ($i = 0; $i < $seg; $i++) {
            $e = $this->u16($ends + $i * 2);
            $s = $this->u16($starts + $i * 2);
            $delta = $this->i16($deltas + $i * 2);
            $ro = $this->u16($ranges + $i * 2);
            for ($cp = $s; $cp <= $e && $cp < 0xFFFF; $cp++) {
                if ($ro === 0) $gid = ($cp + $delta) & 0xFFFF;
                else {
                    $p = $ranges + $i * 2 + $ro + ($cp - $s) * 2;
                    $gid = $this->u16($p);
                    if ($gid) $gid = ($gid + $delta) & 0xFFFF;
                }
                if ($gid) $this->cmap[$cp] = $gid;
            }
        }
    }

    public function has(int $cp): bool
    {
        return isset($this->cmap[$cp]);
    }

    /** Ширина строки в долях кегля (1 — кегль). */
    public function width(string $s): float
    {
        $w = 0;
        foreach (mb_str_split($s) as $ch) $w += $this->adv[$this->cmap[mb_ord($ch)] ?? 0] ?? 0;
        return $w / $this->upm;
    }

    /** Текст → коды глифов (hex для Tj); глифы запоминаются для урезанного шрифта. Нет буквы в шрифте — «?». */
    public function encode(string $s): string
    {
        $out = '';
        foreach (mb_str_split($s) as $ch) {
            $cp = mb_ord($ch);
            $g = $this->cmap[$cp] ?? ($this->cmap[63] ?? 0);
            if (!isset($this->cmap[$cp])) $cp = 63;
            $this->used[$g] = $cp;
            $out .= sprintf('%04X', $g);
        }
        return $out;
    }

    public function usedAny(): bool
    {
        return count($this->used) > 1;
    }

    /** Объекты PDF шрифта (Type0 + CIDFontType2 + описание + файл + ToUnicode) → номер объекта Type0. */
    public function objects(callable $add): int
    {
        $tag = '';
        $h = crc32(implode(',', array_keys($this->used)) . $this->name);
        for ($i = 0; $i < 6; $i++) { $tag .= chr(65 + $h % 26); $h = intdiv($h, 26); }
        $base = "$tag+{$this->name}";
        $font = $this->subset();
        $z = gzcompress($font, 9);
        $ff = $add('<< /Length ' . strlen($z) . ' /Length1 ' . strlen($font) . " /Filter /FlateDecode >>\nstream\n$z\nendstream");
        $m = $this->metrics;
        $fd = $add("<< /Type /FontDescriptor /FontName /$base /Flags 32 /FontBBox [" . implode(' ', $m['bbox']) . '] /ItalicAngle ' . $m['italic']
            . " /Ascent {$m['ascent']} /Descent {$m['descent']} /CapHeight {$m['cap']} /StemV 80 /FontFile2 $ff 0 R >>");
        ksort($this->used);
        $w = [];
        foreach ($this->used as $g => $_) $w[] = "$g [" . (int)round($this->adv[$g] * 1000 / $this->upm) . ']';
        $cid = $add("<< /Type /Font /Subtype /CIDFontType2 /BaseFont /$base /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> "
            . "/FontDescriptor $fd 0 R /CIDToGIDMap /Identity /DW 500 /W [" . implode(' ', $w) . '] >>');
        $map = [];
        foreach ($this->used as $g => $cp) {
            if ($g === 0) continue;
            $u = mb_convert_encoding(mb_chr($cp), 'UTF-16BE', 'UTF-8');
            $map[] = sprintf('<%04X> <%s>', $g, strtoupper(bin2hex($u)));
        }
        $cm = "/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n"
            . "/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n";
        foreach (array_chunk($map, 100) as $ch) $cm .= count($ch) . " beginbfchar\n" . implode("\n", $ch) . "\nendbfchar\n";
        $cm .= "endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend";
        $tu = $add('<< /Length ' . strlen($cm) . " >>\nstream\n$cm\nendstream");
        return $add("<< /Type /Font /Subtype /Type0 /BaseFont /$base /Encoding /Identity-H /DescendantFonts [$cid 0 R] /ToUnicode $tu 0 R >>");
    }

    /** Смещение и длина глифа в таблице glyf. */
    private function glyph(int $g): array
    {
        $l = $this->tab['loca'][0];
        [$a, $b] = $this->longLoca ? [$this->u32($l + $g * 4), $this->u32($l + $g * 4 + 4)] : [$this->u16($l + $g * 2) * 2, $this->u16($l + $g * 2 + 2) * 2];
        return [$this->tab['glyf'][0] + $a, $b - $a];
    }

    /** Урезанный шрифт: все таблицы как есть, в glyf — только нужные глифы (и части составных). */
    private function subset(): string
    {
        $need = array_fill_keys(array_keys($this->used), true);
        $queue = array_keys($need);
        while ($queue) {
            $g = array_pop($queue);
            [$o, $len] = $this->glyph($g);
            if ($len <= 0 || $this->i16($o) >= 0) continue;
            $p = $o + 10;
            do {
                $flags = $this->u16($p);
                $sub = $this->u16($p + 2);
                if (!isset($need[$sub])) { $need[$sub] = true; $queue[] = $sub; }
                $p += 4 + (($flags & 1) ? 4 : 2) + (($flags & 8) ? 2 : (($flags & 0x40) ? 4 : (($flags & 0x80) ? 8 : 0)));
            } while ($flags & 0x20);
        }
        $glyf = '';
        $loca = '';
        for ($g = 0; $g < $this->numGlyphs; $g++) {
            $loca .= pack('N', strlen($glyf));
            if (!isset($need[$g])) continue;
            [$o, $len] = $this->glyph($g);
            if ($len > 0) $glyf .= substr($this->d, $o, $len) . str_repeat("\0", (4 - $len % 4) % 4);
        }
        $loca .= pack('N', strlen($glyf));
        $tables = [];
        foreach (['cmap', 'cvt ', 'fpgm', 'glyf', 'head', 'hhea', 'hmtx', 'loca', 'maxp', 'name', 'OS/2', 'post', 'prep'] as $t) {
            if ($t === 'glyf') { $tables[$t] = $glyf; continue; }
            if ($t === 'loca') { $tables[$t] = $loca; continue; }
            if (!isset($this->tab[$t])) continue;
            [$o, $len] = $this->tab[$t];
            $data = substr($this->d, $o, $len);
            if ($t === 'head') $data = substr_replace(substr_replace($data, "\0\0\0\0", 8, 4), pack('n', 1), 50, 2);
            if ($t === 'post') $data = pack('N', 0x00030000) . substr($data, 4, 28); // без имён глифов
            $tables[$t] = $data;
        }
        $n = count($tables);
        $p2 = 1;
        $e = 0;
        while ($p2 * 2 <= $n) { $p2 *= 2; $e++; }
        $out = pack('Nnnnn', 0x00010000, $n, $p2 * 16, $e, $n * 16 - $p2 * 16);
        $off = 12 + $n * 16;
        $dir = '';
        $body = '';
        $headAt = 0;
        foreach ($tables as $t => $data) {
            if ($t === 'head') $headAt = $off + strlen($body);
            $dir .= $t . pack('NNN', self::sum($data), $off + strlen($body), strlen($data));
            $body .= $data . str_repeat("\0", (4 - strlen($data) % 4) % 4);
        }
        $font = $out . $dir . $body;
        $adj = (0xB1B0AFBA - self::sum($font)) & 0xFFFFFFFF;
        return substr_replace($font, pack('N', $adj), $headAt + 8, 4);
    }

    private static function sum(string $d): int
    {
        $d .= str_repeat("\0", (4 - strlen($d) % 4) % 4);
        $s = 0;
        foreach (unpack('N*', $d) as $v) $s = ($s + $v) & 0xFFFFFFFF;
        return $s;
    }
}
