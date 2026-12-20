<?php
declare(strict_types=1);

namespace App\Calc;

use App\Database;

/**
 * «Проверить систему»: всё ли настроено, чтобы система считалась без сюрпризов.
 * Профили и цены, армирование (подходит к профилю, жёсткость для длинных брусков), штапики под все стеклопакеты,
 * уплотнители, ограничения створок, доборы. → список пунктов [level: error|warn|ok, area, text, link].
 */
final class SystemCheck
{
    private const ROLE = ['frame' => 'Рама', 'sash' => 'Створка', 'mullion' => 'Импост', 'threshold' => 'Порог'];

    private array $out = [];

    public static function run(int $id): array
    {
        return (new self())->check($id);
    }

    private function add(string $level, string $area, string $text, string $link = ''): void
    {
        $this->out[] = compact('level', 'area', 'text', 'link');
    }

    private function rows(string $sql, array $args = []): array
    {
        $s = Database::pdo()->prepare($sql);
        $s->execute($args);
        return $s->fetchAll();
    }

    private function check(int $id): array
    {
        $T = fn($n) => Database::table($n);
        $sys = $this->rows("SELECT * FROM {$T('systems')} WHERE id = ?", [$id])[0] ?? null;
        if (!$sys) return ['system' => null, 'items' => [], 'summary' => ['error' => 1, 'warn' => 0, 'ok' => 0]];
        $set = [];
        foreach ($this->rows("SELECT skey, value FROM {$T('settings')}") as $r) $set[$r['skey']] = $r['value'];
        $arts = $this->rows("SELECT * FROM {$T('articles')} WHERE system_id = ? AND active = 1 ORDER BY id", [$id]);
        $by = [];
        foreach ($arts as $a) $by[$a['role']][] = $a;
        $fmt = fn($v) => str_replace('.', ',', rtrim(rtrim(number_format((float)$v, 2, '.', ''), '0'), '.'));

        if (Catalog::needsProfileSource($sys)) {
            $this->add('warn', 'Геометрия', 'Указаны стартовые высоты 63 / 77 / 82 мм. Сверьте с сечением 70 мм и заполните источник данных.');
        }
        // ----- Геометрия -----
        $miss = [];
        foreach (['depth_mm' => 'глубина', 'frame_h' => 'высота рамы', 'sash_h' => 'высота створки', 'mullion_h' => 'высота импоста', 'glass_max' => 'стеклопакет до'] as $k => $n) {
            if ((float)($sys[$k] ?? 0) <= 0) $miss[] = $n;
        }
        $miss ? $this->add('error', 'Геометрия', 'Не заданы: ' . implode(', ', $miss), '/catalog/systems')
              : $this->add('ok', 'Геометрия', "Глубина {$sys['depth_mm']} мм, рама {$sys['frame_h']}, створка {$sys['sash_h']}, импост {$sys['mullion_h']}, стеклопакеты {$sys['glass_min']}–{$sys['glass_max']} мм", '/catalog/systems');

        // ----- Профили -----
        $roles = ['frame', 'sash', 'mullion'];
        if ($sys['kind'] === 'door') $roles[] = 'threshold';
        foreach ($roles as $role) {
            $p = $by[$role][0] ?? null;
            if (!$p) { $this->add('error', 'Профили', self::ROLE[$role] . ': нет профиля в системе', '/catalog/articles'); continue; }
            (float)$p['price'] > 0
                ? $this->add('ok', 'Профили', self::ROLE[$role] . ": {$p['sku']} · {$p['name']}", '/catalog/articles')
                : $this->add('warn', 'Профили', self::ROLE[$role] . ": {$p['sku']} · {$p['name']} — нет цены", '/catalog/articles');
        }

        // ----- Армирование -----
        $edge = (float)($set['reinf_j_len'] ?? 1800);
        $jShort = (float)($set['reinf_j_short'] ?? 0);
        $jLong = (float)($set['reinf_j_long'] ?? 0);
        foreach (['frame', 'sash', 'mullion'] as $role) {
            $p = $by[$role][0] ?? null;
            if (!$p) continue;
            $list = $by['reinf_' . $role] ?? [];
            $name = self::ROLE[$role];
            if (!$list) { $this->add('error', 'Армирование', "$name: в системе нет армирования", '/catalog/reinf'); continue; }
            $ok = array_values(array_filter($list, fn($a) => Section::fits($a, $p)[0]));
            $bad = array_diff(array_column($list, 'name'), array_column($ok, 'name'));
            if ($bad) $this->add('warn', 'Армирование', "$name: не подходит к профилю {$p['sku']} — " . implode(', ', array_unique($bad)), '/catalog/reinf');
            if (!$ok) { $this->add('error', 'Армирование', "$name: нет армирования, подходящего к профилю {$p['sku']}", '/catalog/reinf'); continue; }
            $best = 0.0;
            foreach ($ok as $a) $best = max($best, (float)(Section::stiffness($a) ?? 0));
            $names = implode(', ', array_unique(array_map(fn($a) => $a['name'] . ' (J ' . $fmt(Section::stiffness($a) ?? 0) . ')', $ok)));
            if ($jShort > 0 && $best + 1e-6 < $jShort) {
                $this->add('error', 'Армирование', "$name: самое жёсткое J = {$fmt($best)} см⁴ — меньше нужного {$fmt($jShort)} см⁴ даже для коротких брусков. Есть: $names", '/catalog/reinf');
            } elseif ($jLong > 0 && $best + 1e-6 < $jLong) {
                $this->add('warn', 'Армирование', "$name: бруски длиннее " . round($edge) . " мм — нужно J ≥ {$fmt($jLong)} см⁴, а самое жёсткое {$fmt($best)}. Добавьте стенку 2,0 мм или сечение жёстче. Есть: $names", '/catalog/reinf');
            } else {
                $this->add('ok', 'Армирование', "$name: $names", '/catalog/reinf');
            }
            $noPrice = array_filter($ok, fn($a) => (float)$a['price'] <= 0);
            if ($noPrice) $this->add('warn', 'Армирование', "$name: нет цены — " . implode(', ', array_column($noPrice, 'name')), '/catalog/reinf');
        }

        // ----- Стеклопакеты и штапики -----
        $gMin = (float)$sys['glass_min'];
        $gMax = (float)$sys['glass_max'];
        $glass = $this->rows("SELECT DISTINCT thickness FROM {$T('glass')} WHERE active = 1 AND thickness BETWEEN ? AND ? ORDER BY thickness", [$gMin, $gMax]);
        $th = array_map(fn($r) => (float)$r['thickness'], $glass);
        $th ? $this->add('ok', 'Заполнения', 'Толщин заполнений: ' . count($th) . ' в диапазоне ' . $fmt($gMin) . '–' . $fmt($gMax) . ' мм', '/catalog/glass')
            : $this->add('error', 'Заполнения', 'Нет ни одного заполнения толщиной ' . $fmt($gMin) . '–' . $fmt($gMax) . ' мм', '/catalog/glass');
        $beads = $by['bead'] ?? [];
        if (!$beads) {
            $this->add('error', 'Штапики', 'В системе нет штапика', '/rules/beads');
        } else {
            $uncovered = array_filter($th, function ($t) use ($beads) {
                foreach ($beads as $b) {
                    $from = $b['glass_from'] === null ? -INF : (float)$b['glass_from'];
                    $to = $b['glass_to'] === null ? INF : (float)$b['glass_to'];
                    if ($t >= $from && $t <= $to) return false;
                }
                return true;
            });
            $uncovered ? $this->add('warn', 'Штапики', 'Нет штапика под толщину ' . implode(', ', array_map($fmt, $uncovered)) . ' мм', '/rules/beads')
                       : $this->add('ok', 'Штапики', 'Штапиков: ' . count($beads) . ' — закрывают все толщины заполнений системы', '/rules/beads');
        }

        // ----- Уплотнители -----
        foreach (['seal_contour' => 'Уплотнитель притвора', 'seal_glass' => 'Уплотнитель остекления'] as $role => $n) {
            empty($by[$role]) ? $this->add('warn', 'Уплотнители', "$n: нет в системе", '/catalog/articles')
                              : $this->add('ok', 'Уплотнители', "$n: {$by[$role][0]['sku']}", '/catalog/articles');
        }

        // ----- Ограничения створок -----
        $lim = $this->rows("SELECT COUNT(*) n FROM {$T('sash_limits')} WHERE active = 1 AND (system_id = ? OR system_id IS NULL)", [$id])[0]['n'] ?? 0;
        if ((float)$sys['max_sash_w'] <= 0 || (float)$sys['max_sash_h'] <= 0) $this->add('warn', 'Створки', 'Не заданы максимальные ширина / высота створки', '/catalog/systems');
        elseif (!$lim) $this->add('warn', 'Створки', "Нет ограничений по типам створок — действуют только общие {$sys['max_sash_w']}×{$sys['max_sash_h']} мм", '/rules/limits');
        else $this->add('ok', 'Створки', "До {$sys['max_sash_w']}×{$sys['max_sash_h']} мм, " . ((float)$sys['max_sash_kg'] > 0 ? "до {$sys['max_sash_kg']} кг, " : '') . "$lim правил по типам", '/rules/limits');

        // ----- Доборы -----
        $add = $this->rows("SELECT fit_brand, fit_depth, price FROM {$T('articles')} WHERE role = 'addon' AND active = 1");
        $own = array_filter($add, fn($a) => $a['fit_brand'] !== null && $a['fit_brand'] === $sys['brand'] && ($a['fit_depth'] === null || (int)$a['fit_depth'] === (int)$sys['depth_mm']));
        $gen = array_filter($add, fn($a) => $a['fit_brand'] === null);
        if ($own) {
            $np = count(array_filter($own, fn($a) => (float)$a['price'] <= 0));
            $this->add($np ? 'warn' : 'ok', 'Доборы', count($own) . " своих ({$sys['brand']}) и " . count($gen) . ' общих' . ($np ? " · без цены: $np" : ''), '/catalog/addons');
        } else {
            $this->add('warn', 'Доборы', "Своих доборов {$sys['brand']} нет — только общие (" . count($gen) . ')', '/catalog/addons');
        }

        // ----- Цены остального -----
        $zero = array_filter($arts, fn($a) => (float)$a['price'] <= 0 && !in_array($a['role'], ['frame', 'sash', 'mullion', 'threshold'], true) && !str_starts_with((string)$a['role'], 'reinf_'));
        if ($zero) $this->add('warn', 'Цены', 'Без цены: ' . implode(', ', array_map(fn($a) => $a['sku'] ?: $a['name'], $zero)), '/catalog/articles');

        $sum = ['error' => 0, 'warn' => 0, 'ok' => 0];
        foreach ($this->out as $i) $sum[$i['level']]++;
        return ['system' => ['id' => (int)$sys['id'], 'name' => $sys['name']], 'items' => $this->out, 'summary' => $sum];
    }
}
