<?php
declare(strict_types=1);

namespace App\Calc;

/**
 * Расшифровка формулы стеклопакета для стекольщика: «4бронза-16Ar-4i» →
 * «4 мм тонированное бронза + рамка 16 мм, аргон + 4 мм энергосберегающее (i)». Порядок — снаружи внутрь.
 */
final class GlassSpec
{
    private const KIND = [
        'mf' => 'мультифункциональное', 'сат' => 'матовое (сатин)', 'мат' => 'матовое', 'зак' => 'закалённое',
        'бронза' => 'тонированное бронза', 'графит' => 'тонированное графит', 'голуб' => 'тонированное голубое', 'зел' => 'тонированное зелёное',
        'зерк' => 'зеркальное', 'узор' => 'узорчатое',
        'кризет' => 'узорчатое «Кризет»', 'шиншилла' => 'узорчатое «Шиншилла»', 'флора' => 'узорчатое «Флора»',
        'дельта' => 'узорчатое «Дельта»', 'маруша' => 'узорчатое «Маруша»',
    ];

    /**
     * Формула по частям «стекло-рамка-стекло…». Дефис между буквами — часть названия стекла («Low-E», «Top-N»), не граница камеры;
     * после газа в рамке («16Ar-», «14Аргон-») — граница. Одинаково для описания, стёкол и рамок.
     */
    private static function tokens(string $f): array
    {
        return preg_split('/(?<=\d(?:ar|kr|xe|ар|кр))-|(?<=\d(?:argon|аргон))-|(?<!\p{L})-|-(?!\p{L})/iu', $f) ?: [$f];
    }

    public static function decode(string $formula, string $kind = 'glass', string $name = ''): string
    {
        if ($kind === 'panel') return $name ?: $formula;
        $f = trim($formula);
        if (preg_match('/^М1\s*(\d+)/u', $f, $m)) return "стекло {$m[1]} мм прозрачное М1, одинарное";
        $parts = self::tokens($f);
        $out = [];
        foreach ($parts as $i => $t) {
            $t = trim($t);
            if ($i % 2 === 1) {
                // дистанционная рамка (камера)
                if (preg_match('/^(\d+)\s*(Ar|Kr)?$/iu', $t, $m)) {
                    $out[] = "рамка {$m[1]} мм" . (!empty($m[2]) ? (strcasecmp($m[2], 'Ar') === 0 ? ', аргон' : ', криптон') : '');
                } else {
                    $out[] = "рамка $t";
                }
                continue;
            }
            $out[] = self::pane($t);
        }
        return implode(' + ', $out) . (count($parts) === 1 ? ', одинарное' : '');
    }

    /**
     * Стёкла стеклопакета по формуле — для раскроя листов: снаружи внутрь, у каждого — код (группа раскроя:
     * «4», «4i», «4бронза», «3.3.1»), подпись, толщина и признаки. Панель — пустой список.
     * @return list<array{code:string,label:string,mm:float,triplex:bool,pattern:bool,tempered:bool}>
     */
    public static function panes(string $formula, string $kind = 'glass'): array
    {
        if ($kind === 'panel') return [];
        $f = trim($formula);
        if ($f === '') return [];
        $out = [];
        foreach (self::tokens($f) as $i => $t) {
            if ($i % 2 === 1) continue; // рамка
            // Марка М1 в код не входит: «М1 4», «М14», «м1 4зак», латинская M — стекло 4 (как в decode)
            $t = trim((string)preg_replace('/^[МMмm]1\s*(?=\d)/u', '', trim($t)));
            $code = mb_strtolower(preg_replace('/\s+/u', '', str_replace(',', '.', $t)));
            // Толщина — первое число в стекле («4», «4i», «3.3.1», «SGG4»); без числа — стекло неизвестной толщины (0)
            if ($code === '') continue;
            if (!preg_match('/(\d+(?:\.\d+)*)/', $code, $m)) $m = [1 => '0'];
            $nums = array_map('floatval', explode('.', $m[1]));
            $triplex = count($nums) === 3;
            $out[] = [
                'code' => $code,
                'label' => self::pane($t),
                'mm' => $triplex ? $nums[0] + $nums[1] : (float)$m[1],
                'triplex' => $triplex,
                'pattern' => (bool)preg_match('/узор|рифл|кризет|шинш|флора|дельт|маруш/u', $code),
                'tempered' => str_contains($code, 'зак'),
            ];
        }
        return $out;
    }

    /**
     * Камеры стеклопакета (дистанционные рамки) по формуле — для раскроя спейсера: снаружи внутрь, у каждой —
     * ширина рамки (первое число), газ (Ar / Kr) и остаток текста — тип рамки: «16Ar» → 16, Ar; «16TGI» → 16, тип «TGI»;
     * «14 Ar Swisspacer» → 14, Ar, «Swisspacer». Камера без числа — mm = 0. Одинарное стекло и панель — пустой список.
     * @return list<array{mm: float, gas: ?string, type: string}>
     */
    public static function frames(string $formula, string $kind = 'glass'): array
    {
        if ($kind === 'panel') return [];
        $out = [];
        foreach (self::tokens(trim($formula)) as $i => $t) {
            if ($i % 2 === 0) continue; // стекло
            $t = trim($t);
            $mm = 0.0;
            if (preg_match('/^(\d+(?:[.,]\d+)?)\s*(.*)$/u', $t, $m)) { $mm = (float)str_replace(',', '.', $m[1]); $t = trim($m[2]); }
            $gas = null;
            // Газ — сразу после числа («16Ar», «16ArTGI») или отдельным словом («16 TGI Ar», «аргон»)
            // (после «Ar» не строчная буква: «ArTGI» — аргон и TGI, «Armaflex» — не газ)
            if (preg_match('/^([Aa][Rr]|[Kk][Rr])(?![a-zа-яё])/u', $t, $g)) {
                $gas = strcasecmp($g[1], 'kr') === 0 ? 'Kr' : 'Ar';
                $t = trim(substr($t, 2));
            } elseif (preg_match('/(?<![\p{L}])(ar|kr|argon|krypton|аргон|криптон)(?![\p{L}])/iu', $t, $g)) {
                $gas = in_array(mb_strtolower($g[1]), ['kr', 'krypton', 'криптон'], true) ? 'Kr' : 'Ar';
                $t = trim((string)preg_replace('/(?<![\p{L}])' . preg_quote($g[1], '/') . '(?![\p{L}])/u', '', $t, 1));
            }
            $out[] = ['mm' => $mm, 'gas' => $gas, 'type' => trim($t, " \t,;+/")];
        }
        return $out;
    }

    /** Одно стекло: толщина + вид. 3.3.1 — триплекс (два стекла по 3 мм и плёнка). */
    private static function pane(string $t): string
    {
        if (!preg_match('/^(\d+(?:[.,]\d+)*)(.*)$/u', $t, $m)) return $t;
        $th = $m[1];
        $suf = mb_strtolower(trim($m[2]));
        $low = false;
        if ($suf !== '' && str_ends_with($suf, 'i')) { $low = true; $suf = rtrim(mb_substr($suf, 0, -1)); }
        if (preg_match('/^(\d+)\.(\d+)\.(\d+)$/', $th, $tp)) {
            $base = "триплекс {$th} (стекло {$tp[1]} + плёнка + стекло {$tp[2]} мм)";
        } else {
            $base = "$th мм";
        }
        $kinds = [];
        if ($suf !== '') {
            $found = false;
            foreach (self::KIND as $k => $label) {
                if (str_contains($suf, $k)) { $kinds[] = $label; $found = true; $suf = str_replace($k, '', $suf); }
            }
            if (!$found || trim($suf) !== '') $kinds[] = trim($suf) !== '' ? '«' . trim($suf) . '»' : '';
        }
        if ($low) $kinds[] = 'энергосберегающее (i)';
        $kinds = array_values(array_filter($kinds));
        if (!$kinds && !str_starts_with($base, 'триплекс')) $kinds[] = 'прозрачное М1';
        return trim($base . ' ' . implode(', ', $kinds));
    }
}
