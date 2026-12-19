-- 132: выравнивающий уголок A-16 (65-1.4) у систем XJ-65K — как в спецификации RasKon ALHAUSE (заказ 4091: 16 шт на 11,744 $,
-- то есть 0,734 $ за штуку). Сколько на угол — по вашему слову: 2 на угол рамы, 1 на угол створки. Угол рамы с порогом
-- (стык порога с рамой) — тоже угол рамы: у двери 4091 так и выходит 16 (2 верхних угла + 2 стыка с порогом по 2, 8 углов створок по 1).
-- Правила, изменённые вручную, не трогаются.
SET NAMES utf8mb4;

INSERT INTO pw_articles (system_id, role, category, sku, name, unit, price, currency, count_mode, waste_pct, note, data_status, data_source, active)
SELECT s.id, 'kit', 'Комплектующие и крепёж', 'A-16', 'Выравнивающий уголок A-16 (65-1.4)', 'шт', 0.734, 'USD', 'item', 0,
       'RasKon ALHAUSE: «Выравнивающий уголок 65-1.4»; 2 на угол рамы (и на стык с порогом), 1 на угол створки', 'ok', 'RasKon ALHAUSE, заказ 4091', 1
FROM pw_systems s
WHERE s.code IN ('AH-XJ65K14', 'AH-XJ65K', 'AH-XJ65K-D', 'AH-XJ65K-D04')
  AND NOT EXISTS (SELECT 1 FROM (SELECT system_id, sku FROM pw_articles) x WHERE x.system_id = s.id AND x.sku = 'A-16');

DROP TEMPORARY TABLE IF EXISTS tmp_a16;
CREATE TEMPORARY TABLE tmp_a16 (per VARCHAR(30), qty DECIMAL(10,3), name VARCHAR(160), sort SMALLINT) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT INTO tmp_a16 VALUES
 ('joint_corner_frame', 2, 'Угол рамы: выравнивающий уголок A-16 × 2', 12),
 ('joint_threshold', 2, 'Стык рамы с порогом: выравнивающий уголок A-16 × 2', 12),
 ('joint_corner_sash', 1, 'Угол створки: выравнивающий уголок A-16', 13);

INSERT INTO pw_kit_rules (name, system_id, article_id, per, qty, cond, round_up, note, active, sort)
SELECT t.name, s.id, a.id, t.per, t.qty, 'any', 1, 'По спецификации RasKon ALHAUSE (заказ 4091)', 1, t.sort
FROM pw_systems s JOIN tmp_a16 t JOIN pw_articles a ON a.system_id = s.id AND a.sku = 'A-16'
WHERE s.code IN ('AH-XJ65K14', 'AH-XJ65K', 'AH-XJ65K-D', 'AH-XJ65K-D04')
  AND NOT EXISTS (SELECT 1 FROM (SELECT system_id, article_id, per FROM pw_kit_rules) x WHERE x.system_id = s.id AND x.article_id = a.id AND x.per = t.per);
