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
        $sql = 'UPDATE ' . Database::table('articles') . ' SET sku = ?, name = ?, shape = ?, dims = ?, thickness_mm = ?, weight_kg_m = ?, j_cm4 = ?, price = ?, supplier_id = ?, whip_len = ?, fit_ids = ?'
            . ' WHERE reinf_cat_id = ?' . ($articleId ? ' AND id = ?' : '');
        $args = [$c['sku'], self::label($c), $c['shape'], $c['dims'], $c['thickness_mm'], $c['weight_kg_m'], $c['j_cm4'] ?? null, $c['price'], $c['supplier_id'], $c['whip_len'], $c['fit_profiles'] ?? null, $catId];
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

    /** Сколько артикулов систем использует строку каталога. */
    public static function usage(int $catId): int
    {
        $s = Database::pdo()->prepare('SELECT COUNT(*) FROM ' . Database::table('articles') . ' WHERE reinf_cat_id = ?');
        $s->execute([$catId]);
        return (int)$s->fetchColumn();
    }
}
