<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Auth;
use App\Calc\Catalog;
use App\Calc\GlassSpec;
use App\Calc\SpacerCut;
use App\Database;
use App\Request;

/**
 * Раскрой спейсера (дистанционной рамки) стеклопакетов своего производства и расход материалов по заказам:
 * хлысты по группам спейсера пачками для пилы, рамки для сборки, фигурные рамки, бутил, тиокол, сито, уголки, соединители.
 * Стеклопакеты — те же, что в раскрое стекла (GlassCutController::eachFill), но только своей сборки (SpacerCut::isOwn —
 * «Своя сборка» у стеклопакета в справочнике или в изделии): заказные приходят собранными, в skipped.ordered — их число.
 * Цены и суммы материалов — только тем, кто видит себестоимость.
 */
final class SpacerCutController
{
    /** GET /cutting/spacers?orders=1,2[&pref=plain|butyl][&mode=bundle|economy][&bundle=N][&bar[ключ группы]=длина] */
    public static function show(Request $r): array
    {
        $ids = array_values(array_filter(array_map('intval', explode(',', (string)($r->query['orders'] ?? '')))));
        $q = array_intersect_key($r->query, ['pref' => 1, 'mode' => 1, 'bundle' => 1]);
        $bars = is_array($r->query['bar'] ?? null) ? $r->query['bar'] : [];
        return ['data' => self::build($ids, array_map(fn($v) => is_scalar($v) ? (string)$v : '', $q), $bars, Auth::can('cost'))];
    }

    /** План по заказам — для страницы раскроя и планшета участка «Сборка стеклопакетов» (view igu). */
    public static function build(array $ids, array $q = [], array $bars = [], bool $money = false): array
    {
        $catalog = new Catalog();
        $opt = SpacerCut::options($catalog->settings(), $q);
        if (!$ids) {
            return ['orders' => [], 'order_ids' => [], 'items' => 0, 'settings' => $opt, 'igu_count' => 0, 'skipped' => ['panels' => 0, 'single' => 0, 'shaped' => 0, 'ordered' => 0],
                'groups' => [], 'frames' => [], 'shaped' => [], 'glass_bars' => [], 'glass_bars_sum' => [], 'consumables' => [], 'argon' => 0, 'krypton' => 0, 'warnings' => [], 'date' => date('Y-m-d')];
        }
        $errors = [];
        $igus = [];
        $ownIds = $catalog->iguOwnIds();
        $ordered = 0;
        $src = GlassCutController::eachFill($ids, $catalog, $errors, function (array $g, array $at) use (&$igus, &$ordered, $ownIds) {
            // Только стеклопакеты своей сборки: заказные приходят собранными (их — только сосчитать); панели и одинарное стекло
            // — дальше, как раньше (plan их пропускает и считает в skipped)
            if (GlassSpec::frames((string)($g['formula'] ?? ''), (string)($g['kind'] ?? 'glass')) && !SpacerCut::isOwn($g, $ownIds)) {
                $ordered += count($at['marks']);
                return;
            }
            foreach (SpacerCut::fromFill($g, $at) as $u) $igus[] = $u;
        });
        $plan = SpacerCut::plan($igus, self::articles($catalog), $opt, self::bars($bars), $money, self::suppliers());
        $plan['skipped']['ordered'] = $ordered; // заказных стеклопакетов (штук), в раскрой не вошли
        // Первым — почему раскрой пуст или неполный: заказные стеклопакеты приходят собранными
        $none = match (true) {
            $plan['igu_count'] > 0 => $ordered ? ["Заказные стеклопакеты ($ordered шт.) в раскрой не вошли — приходят собранными"] : [],
            $ordered > 0 => ["Нет стеклопакетов своей сборки: все $ordered шт. — заказные (приходят собранными). Своя сборка отмечается "
                . 'у стеклопакета в «Материалы и цены» → «Заполнения» (галочка «Своя сборка») или в изделии («Армирование» → «Своя сборка стеклопакетов»)'],
            default => ['Нет стеклопакетов своей сборки'],
        };
        $plan['warnings'] = array_values(array_merge($none, array_values($errors), $plan['warnings']));
        return ['orders' => array_values($src['orders']), 'order_ids' => array_keys($src['orders']), 'items' => $src['items'], 'settings' => $opt]
            + $plan + ['date' => date('Y-m-d')];
    }

    /** Включённые материалы стеклопакета (роли SpacerCut::ROLES); цена в рублях — в тенге по курсу. */
    public static function articles(Catalog $catalog): array
    {
        $pdo = Database::pdo();
        $in = implode(',', array_map(fn($r) => $pdo->quote($r), array_keys(SpacerCut::ROLES)));
        $rows = $pdo->query('SELECT * FROM ' . Database::table('articles') . " WHERE active = 1 AND role IN ($in) ORDER BY id")->fetchAll();
        $rate = $catalog->rubRate();
        foreach ($rows as &$a) if (($a['currency'] ?? 'KZT') === 'RUB' && $rate > 0) $a['price'] = round((float)$a['price'] * $rate, 2);
        unset($a);
        return $rows;
    }

    /** Поставщики: id → название. */
    public static function suppliers(): array
    {
        return Database::pdo()->query('SELECT id, name FROM ' . Database::table('suppliers'))->fetchAll(\PDO::FETCH_KEY_PAIR);
    }

    /** Выбор длины хлыста по группам из запроса: bar[16-alu-plain]=6000. */
    private static function bars(array $in): array
    {
        $out = [];
        foreach ($in as $k => $v) {
            if (preg_match('/^\d+(\.\d)?-(alu|warm)-(plain|butyl)$/', (string)$k) && is_numeric($v) && (int)$v >= 500 && (int)$v <= 12000) $out[(string)$k] = (int)$v;
        }
        return $out;
    }
}
