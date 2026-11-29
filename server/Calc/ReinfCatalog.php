<?php
declare(strict_types=1);

namespace App\Calc;

use App\Database;

/**
 * Каталог армирования: сечение (артикул) × толщина. Артикулы армирования в системах ссылаются на строку каталога
 * (reinf_cat_id) — форма, стороны, толщина, масса, цена, поставщик и наименование копируются из каталога.
 */
final class ReinfCatalog
{
    private const SHAPE = ['U' => 'П', 'box' => 'труба', 'C' => 'С', 'L' => 'уголок', 'hat' => 'омега', 'strip' => 'штрипс'];

    /** Наименование по артикулу и сечению: «207 · П 23×31,5×25 · 2,0 мм». */
    public static function label(array $c): string
    {
        $v = (float)($c['thickness_mm'] ?? 0);
        $t = $c['thickness_mm'] !== null && $c['thickness_mm'] !== '' ? number_format($v, abs($v * 10 - round($v * 10)) < 1e-6 ? 1 : 2, ',', '') . ' мм' : '';
        $sec = trim((self::SHAPE[$c['shape'] ?? ''] ?? '') . ' ' . ($c['dims'] ?? ''));
        // Сечение без артикула (код = размер) — не повторять размер дважды
        if (($c['dims'] ?? '') !== '' && str_contains((string)$c['code'], (string)$c['dims'])) $sec = '';
        return implode(' · ', array_filter([$c['code'], $sec, $t], fn($v) => $v !== ''));
    }

    /** Переписать артикулы систем из строки каталога (все привязанные или один артикул). */
    public static function sync(int $catId, ?int $articleId = null): void
    {
        $pdo = Database::pdo();
        $s = $pdo->prepare('SELECT * FROM ' . Database::table('reinf_catalog') . ' WHERE id = ?');
        $s->execute([$catId]);
        $c = $s->fetch();
        if (!$c) return;
        $sql = 'UPDATE ' . Database::table('articles') . ' SET sku = ?, name = ?, shape = ?, dims = ?, thickness_mm = ?, weight_kg_m = ?, j_cm4 = ?, price = ?, currency = ?, supplier_id = ?, whip_len = ?, fit_ids = ?'
            . ' WHERE reinf_cat_id = ?' . ($articleId ? ' AND id = ?' : '');
        $args = [$c['sku'], self::label($c), $c['shape'], $c['dims'], $c['thickness_mm'], $c['weight_kg_m'], $c['j_cm4'] ?? null, $c['price'], $c['currency'] ?? 'KZT', $c['supplier_id'], $c['whip_len'], $c['fit_profiles'] ?? null, $catId];
        if ($articleId) $args[] = $articleId;
        $pdo->prepare($sql)->execute($args);
    }

    /** Список «подходит к профилям» — общий для всех толщин артикула: записать всем строкам и обновить системы. */
    public static function setFit(int $catId, ?string $ids): void
    {
        $pdo = Database::pdo();
        $t = Database::table('reinf_catalog');
        $code = $pdo->prepare("SELECT code FROM $t WHERE id = ?");
        $code->execute([$catId]);
        $c = $code->fetchColumn();
        if ($c === false) return;
        $clean = implode(',', array_unique(array_filter(array_map('intval', explode(',', (string)$ids))))) ?: null;
        $pdo->prepare("UPDATE $t SET fit_profiles = ? WHERE code = ?")->execute([$clean, $c]);
        $ids = $pdo->prepare("SELECT id FROM $t WHERE code = ?");
        $ids->execute([$c]);
        foreach ($ids->fetchAll(\PDO::FETCH_COLUMN) as $id) self::sync((int)$id);
    }

    /**
     * Выбрали армирование в системе — значит, оно подходит к профилю этой системы и роли:
     * профиль добавляется в «Подходит к» артикула каталога (для всех толщин).
     */
    public static function linkProfile(int $catId, int $articleId): void
    {
        $pdo = Database::pdo();
        $t = Database::table('articles');
        $s = $pdo->prepare("SELECT system_id, role FROM $t WHERE id = ?");
        $s->execute([$articleId]);
        $a = $s->fetch();
        if (!$a || $a['system_id'] === null || !str_starts_with((string)$a['role'], 'reinf_')) return;
        $p = $pdo->prepare("SELECT id FROM $t WHERE system_id = ? AND role = ? ORDER BY id LIMIT 1");
        $p->execute([$a['system_id'], substr($a['role'], 6)]);
        $pid = (int)$p->fetchColumn();
        if (!$pid) return;
        $c = $pdo->prepare('SELECT fit_profiles FROM ' . Database::table('reinf_catalog') . ' WHERE id = ?');
        $c->execute([$catId]);
        $ids = array_filter(array_map('intval', explode(',', (string)$c->fetchColumn())));
        if (in_array($pid, $ids, true)) { self::sync($catId, $articleId); return; }
        $ids[] = $pid;
        self::setFit($catId, implode(',', $ids));
    }

    /**
     * Армирование в системах — по таблице «сечение × профили»: для профиля рамы / створки / импоста каждой системы
     * в систему ставятся все включённые толщины отмеченных сечений; снятые галочки и выключенные толщины — выключаются.
     * Артикулы, выбранные в сохранённых расчётах, не удаляются (только выключаются).
     */
    public static function syncSystems(): void
    {
        $pdo = Database::pdo();
        $A = Database::table('articles');
        $C = Database::table('reinf_catalog');
        $cat = $pdo->query("SELECT * FROM $C")->fetchAll();
        $prof = [];
        foreach ($pdo->query("SELECT id, system_id, role FROM $A WHERE system_id IS NOT NULL AND active = 1 AND role IN ('frame','sash','mullion') ORDER BY id")->fetchAll() as $p) {
            $prof[$p['system_id']][$p['role']] ??= (int)$p['id'];
        }
        $have = [];
        foreach ($pdo->query("SELECT id, system_id, role, reinf_cat_id, active FROM $A WHERE system_id IS NOT NULL AND role LIKE 'reinf\_%' AND reinf_cat_id IS NOT NULL")->fetchAll() as $a) {
            $have[$a['system_id'] . '|' . $a['role'] . '|' . $a['reinf_cat_id']] = $a;
        }
        $want = [];
        foreach ($prof as $sysId => $roles) {
            foreach ($roles as $role => $pid) {
                foreach ($cat as $c) {
                    if ((int)$c['active'] !== 1) continue;
                    $ids = array_map('intval', explode(',', (string)$c['fit_profiles']));
                    if (in_array($pid, $ids, true)) $want[$sysId . '|reinf_' . $role . '|' . $c['id']] = [$sysId, 'reinf_' . $role, $c];
                }
            }
        }
        $ins = $pdo->prepare("INSERT INTO $A (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, thickness_mm, shape, dims, weight_kg_m, j_cm4, whip_len, fit_ids, reinf_cat_id, pack_qty, active)
            VALUES (?, ?, ?, 'Армирование (металл)', ?, ?, 'м', ?, ?, 5, ?, ?, ?, ?, ?, ?, ?, ?, 6, 1)");
        $on = $pdo->prepare("UPDATE $A SET active = ? WHERE id = ?");
        foreach ($want as $k => [$sysId, $role, $c]) {
            if (isset($have[$k])) {
                if ((int)$have[$k]['active'] !== 1) $on->execute([1, $have[$k]['id']]);
                continue;
            }
            $ins->execute([$sysId, $c['supplier_id'], $role, $c['sku'], self::label($c), $c['price'], $c['currency'] ?? 'KZT', $c['thickness_mm'], $c['shape'], $c['dims'],
                $c['weight_kg_m'], $c['j_cm4'] ?? null, $c['whip_len'], $c['fit_profiles'], $c['id']]);
        }
        foreach ($have as $k => $a) {
            if (!isset($want[$k]) && (int)$a['active'] === 1) $on->execute([0, $a['id']]);
        }
        // Данные артикулов — из каталога
        foreach ($cat as $c) self::sync((int)$c['id']);
    }

    /** Сколько артикулов систем использует строку каталога. */
    public static function usage(int $catId): int
    {
        $s = Database::pdo()->prepare('SELECT COUNT(*) FROM ' . Database::table('articles') . ' WHERE reinf_cat_id = ?');
        $s->execute([$catId]);
        return (int)$s->fetchColumn();
    }
}
