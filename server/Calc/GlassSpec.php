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

    public static function decode(string $formula, string $kind = 'glass', string $name = ''): string
    {
        if ($kind === 'panel') return $name ?: $formula;
        $f = trim($formula);
        if (preg_match('/^М1\s*(\d+)/u', $f, $m)) return "стекло {$m[1]} мм прозрачное М1, одинарное";
        $parts = explode('-', $f);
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
