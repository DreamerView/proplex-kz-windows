<?php
declare(strict_types=1);
namespace App\Calc;

/**
 * Отлив или нащельник по размерам: полоса металла, согнутая по сторонам A, B, C…
 * Ширина заготовки (развёртка) — сумма наружных размеров сторон, без поправки на радиус гиба и толщину.
 * Угол нужен гибщику и рисунку, на ширину и цену не влияет. То же правило — в client/js/flashing.js.
 */
final class Flashing
{
    public const NAMES = ['drip' => 'Отлив', 'casing' => 'Нащельник'];
    public const SIDES = ['bottom' => 'снизу', 'top' => 'сверху', 'left' => 'слева', 'right' => 'справа'];
    public const MAX_SIDES = 8;
    public const MAX_ITEMS = 20;

    /** Проверенные данные детали или null, если размеров нет или они неверны. */
    public static function read(mixed $x): ?array
    {
        if (!is_array($x) || !is_array($x['sides'] ?? null)) return null;
        $raw = array_values($x['sides']);
        if (!$raw || count($raw) > self::MAX_SIDES) return null;
        $sides = [];
        foreach ($raw as $s) {
            $l = is_array($s) && is_numeric($s['l'] ?? null) ? round((float)$s['l'], 1) : 0.0;
            if ($l <= 0 || $l > 3000) return null;
            $a = is_numeric($s['a'] ?? null) ? round((float)$s['a'], 1) : 90.0;
            if ($a < 0 || $a > 180) return null;
            $sides[] = ['l' => $l, 'a' => $a, 'd' => (int)($s['d'] ?? 1) < 0 ? -1 : 1];
        }
        $num = static fn(string $k, float $min, float $max): float => is_numeric($x[$k] ?? null) ? max($min, min($max, (float)$x[$k])) : 0.0;
        $where = array_values(array_intersect(array_keys(self::SIDES), is_array($x['where'] ?? null) ? $x['where'] : []));
        $len = round($num('len', 0, 20000), 1);
        if (!$where && $len <= 0) return null;
        return [
            'kind' => ($x['kind'] ?? '') === 'drip' ? 'drip' : 'casing',
            'shape' => preg_match('/^[a-z]{1,12}$/', (string)($x['shape'] ?? '')) ? (string)$x['shape'] : 'free',
            'sides' => $sides, 'flat' => round(array_sum(array_column($sides, 'l')), 1),
            'face' => (int)($x['face'] ?? 1) < 0 ? -1 : 1,
            'where' => $where, 'add' => round($num('add', -1000, 1000), 1), 'len' => $len,
            'qty' => (int)max(1, min(999, $num('qty', 1, 999))),
            'unit' => isset($x['unit']) && (string)$x['unit'] !== '' ? (string)$x['unit'] : null,
            'article_id' => (int)($x['article_id'] ?? 0),
            'note' => mb_substr(trim((string)($x['note'] ?? '')), 0, 120),
        ];
    }

    /** «A 20 · B 150 · C 25» */
    public static function text(array $f): string
    {
        $out = [];
        foreach ($f['sides'] as $i => $s) $out[] = chr(65 + $i) . ' ' . self::mm($s['l']);
        return implode(' · ', $out);
    }

    public static function mm(float $v): string
    {
        return str_replace('.', ',', (string)round($v, 1));
    }

    /**
     * Отрезки: свой размер — одной строкой, по сторонам — размер стороны плюс припуск; одинаковые длины вместе.
     * @return list<array{where: list<string>, len: float, qty: int}>
     */
    public static function pieces(array $f, float $w, float $h): array
    {
        if ($f['len'] > 0) return [['where' => $f['where'], 'len' => $f['len'], 'qty' => $f['qty']]];
        $out = [];
        foreach ($f['where'] as $side) {
            $len = round((in_array($side, ['top', 'bottom'], true) ? $w : $h) + $f['add'], 1);
            if ($len <= 0) continue;
            $k = (string)$len;
            $out[$k] ??= ['where' => [], 'len' => $len, 'qty' => 0];
            $out[$k]['where'][] = $side;
            $out[$k]['qty'] += $f['qty'];
        }
        return array_values($out);
    }
}
