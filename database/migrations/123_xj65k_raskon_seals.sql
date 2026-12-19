-- 123: XJ-65K — масса, уплотнители и сухари по спецификации RasKon (ALHAUSE, заказ 4091). Цены — в долларах, как у них.
--   Масса метра профилей XJ-65K01, 04, 08, 09, 22, 37 — по их спецификации (кг на хлыст 6 м / 12 м).
--   Уплотнители — пять позиций вместо двух общих: JT-001 наружный (рама + створки), JT-002 внутренний и средний
--   (по периметру створок), JT-003 под стеклопакет и JT-004 под штапик (периметр стеклопакетов × 1,014 — так у них:
--   11,62 м при периметре 11,458). У систем «уплотнители — по правилам комплекта»: общие уплотнители не считаются.
--   Сухари — по 2 куска на угол, 0,50 $ за кусок: рама 13 + 19 мм, створка наружу (XJ-65K04) 24 + 9 мм. Створка внутрь
--   (XJ-65K03) и дверная XJ-65K24 — уголок по листам Kunda, как было (в раскрое RasKon их нет).
-- Цена профиля за кг не меняется. Правила, изменённые вручную, не трогаются.
SET NAMES utf8mb4;

ALTER TABLE pw_systems ADD COLUMN seal_rules TINYINT(1) NOT NULL DEFAULT 0
  COMMENT 'Уплотнители считаются только правилами комплекта (общие уплотнители притвора и остекления — нет)' AFTER seal_pulled_pct;

-- Масса метра (было — по листам Kunda)
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.weight_kg_m = 1.602
WHERE s.code IN ('AH-XJ65K', 'AH-XJ65K-D') AND a.sku = 'XJ-65K01' AND a.weight_kg_m = 1.472;
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.weight_kg_m = 1.988
WHERE s.code IN ('AH-XJ65K', 'AH-XJ65K-D') AND a.sku = 'XJ-65K04' AND a.weight_kg_m = 1.821;
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.weight_kg_m = 1.440
WHERE s.code IN ('AH-XJ65K', 'AH-XJ65K-D') AND a.sku = 'XJ-65K08' AND a.weight_kg_m = 1.318;
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.weight_kg_m = 1.337
WHERE s.code IN ('AH-XJ65K', 'AH-XJ65K-D') AND a.sku = 'XJ-65K09' AND a.weight_kg_m = 1.223;
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.weight_kg_m = 1.825
WHERE s.code IN ('AH-XJ65K', 'AH-XJ65K-D') AND a.sku = 'XJ-65K22' AND a.weight_kg_m = 1.713;
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.weight_kg_m = 0.242
WHERE s.code IN ('AH-XJ65K', 'AH-XJ65K-D') AND a.sku = 'XJ-65K37' AND a.weight_kg_m = 0.221;

-- Новые товары у каждой системы XJ-65K
DROP TEMPORARY TABLE IF EXISTS tmp_rk;
CREATE TEMPORARY TABLE tmp_rk (sku VARCHAR(60), name VARCHAR(160), category VARCHAR(60), unit VARCHAR(10), price DECIMAL(12,2), kg DECIMAL(8,3), note VARCHAR(255)) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT INTO tmp_rk VALUES
 ('JT-001', 'Уплотнитель наружный JT-001', 'Уплотнитель', 'м', 0.45, 0.100, 'RasKon ALHAUSE: по раме и по створкам'),
 ('JT-002', 'Уплотнитель внутренний JT-002', 'Уплотнитель', 'м', 0.45, 0.100, 'RasKon ALHAUSE: по периметру створок'),
 ('JT-003', 'Уплотнитель под стеклопакет JT-003', 'Уплотнитель', 'м', 0.36, 0.080, 'RasKon ALHAUSE: по периметру стеклопакетов'),
 ('JT-004', 'Уплотнитель под штапик JT-004', 'Уплотнитель', 'м', 0.32, 0.070, 'RasKon ALHAUSE: по периметру стеклопакетов'),
 ('AH-SEAL-MID', 'Уплотнитель средний', 'Уплотнитель', 'м', 3.00, 0.666, 'RasKon ALHAUSE: «Уплотнительная резина (средняя)», артикула нет; по периметру створок'),
 ('KDMJM322-13', 'Сухарь рамы KDMJM322, 13 мм', 'Комплектующие и крепёж', 'шт', 0.50, NULL, 'RasKon ALHAUSE: «Сухарь рама (13мм) 32.2-1.4», 1 на угол рамы'),
 ('KDMJM322-19', 'Сухарь рамы KDMJM322, 19 мм', 'Комплектующие и крепёж', 'шт', 0.50, NULL, 'RasKon ALHAUSE: «Сухарь рама (19мм) 32.2-1.4», 1 на угол рамы'),
 ('KDMJM322-24', 'Сухарь створки Т KDMJM322, 24 мм', 'Комплектующие и крепёж', 'шт', 0.50, NULL, 'RasKon ALHAUSE: «Сухарь створка Т (24мм) 32,2», 1 на угол створки XJ-65K04'),
 ('KDMJM322-9', 'Сухарь створки Т KDMJM322, 9 мм', 'Комплектующие и крепёж', 'шт', 0.50, NULL, 'RasKon ALHAUSE: «Сухарь створка Т (9мм) 32,2», 1 на угол створки XJ-65K04');

INSERT INTO pw_articles (system_id, role, category, sku, name, unit, price, currency, count_mode, waste_pct, weight_kg_m, note, data_status, data_source, active)
SELECT s.id, 'kit', t.category, t.sku, t.name, t.unit, t.price, 'USD', 'item', 0, t.kg, t.note, 'ok', 'RasKon ALHAUSE, заказ 4091', 1
FROM pw_systems s JOIN tmp_rk t
WHERE s.code IN ('AH-XJ65K14', 'AH-XJ65K', 'AH-XJ65K-D')
  AND NOT (s.code = 'AH-XJ65K-D' AND t.sku IN ('KDMJM322-24', 'KDMJM322-9'))
  AND NOT EXISTS (SELECT 1 FROM (SELECT system_id, sku FROM pw_articles) x WHERE x.system_id = s.id AND x.sku = t.sku);

-- Правила комплекта
DROP TEMPORARY TABLE IF EXISTS tmp_rr;
CREATE TEMPORARY TABLE tmp_rr (sku VARCHAR(60), per VARCHAR(30), qty DECIMAL(10,3), round_up TINYINT, name VARCHAR(160), sort SMALLINT, door_ok TINYINT) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT INTO tmp_rr VALUES
 ('JT-001', 'frame_m', 1, 0, 'Уплотнитель наружный JT-001: по периметру рамы', 40, 1),
 ('JT-001', 'sash_m', 1, 0, 'Уплотнитель наружный JT-001: по периметру створок', 41, 1),
 ('JT-002', 'sash_m', 1, 0, 'Уплотнитель внутренний JT-002: по периметру створок', 42, 1),
 ('AH-SEAL-MID', 'sash_m', 1, 0, 'Уплотнитель средний: по периметру створок', 43, 1),
 ('JT-003', 'glass_m', 1.014, 0, 'Уплотнитель под стеклопакет JT-003: периметр стеклопакетов + 1,4 %', 44, 1),
 ('JT-004', 'glass_m', 1.014, 0, 'Уплотнитель под штапик JT-004: периметр стеклопакетов + 1,4 %', 45, 1),
 ('KDMJM322-13', 'joint_corner_frame', 1, 1, 'Угол рамы: сухарь 13 мм', 10, 1),
 ('KDMJM322-19', 'joint_corner_frame', 1, 1, 'Угол рамы: сухарь 19 мм', 10, 1),
 ('KDMJM322-24', 'joint_corner_sash_out', 1, 1, 'Угол створки наружу: сухарь 24 мм', 11, 0),
 ('KDMJM322-9', 'joint_corner_sash_out', 1, 1, 'Угол створки наружу: сухарь 9 мм', 11, 0);

INSERT INTO pw_kit_rules (name, system_id, article_id, per, qty, cond, round_up, note, active, sort)
SELECT t.name, s.id, a.id, t.per, t.qty, 'any', t.round_up, 'По спецификации RasKon ALHAUSE (заказ 4091)', 1, t.sort
FROM pw_systems s JOIN tmp_rr t JOIN pw_articles a ON a.system_id = s.id AND a.sku = t.sku
WHERE s.code IN ('AH-XJ65K14', 'AH-XJ65K', 'AH-XJ65K-D') AND (t.door_ok = 1 OR s.code <> 'AH-XJ65K-D')
  AND NOT EXISTS (SELECT 1 FROM (SELECT system_id, article_id, per FROM pw_kit_rules) x WHERE x.system_id = s.id AND x.article_id = a.id AND x.per = t.per);

-- Уголок KDJM322 метрами: в раме — заменён сухарями; в створке — остаётся только для створки внутрь (XJ-65K03)
UPDATE pw_kit_rules r JOIN pw_articles a ON a.id = r.article_id JOIN pw_systems s ON s.id = r.system_id
SET r.active = 0, r.note = CONCAT(COALESCE(r.note, ''), ' · отключено: сухари по RasKon')
WHERE s.code IN ('AH-XJ65K14', 'AH-XJ65K', 'AH-XJ65K-D') AND a.sku = 'KDJM322' AND r.per = 'joint_corner_frame' AND r.qty IN (0.035, 0.0346) AND r.active = 1;
UPDATE pw_kit_rules r JOIN pw_articles a ON a.id = r.article_id JOIN pw_systems s ON s.id = r.system_id
SET r.per = 'joint_corner_sash_in', r.name = 'Угол створки внутрь: закладной уголок KDJM322 × 2 (в обе половины)'
WHERE s.code IN ('AH-XJ65K14', 'AH-XJ65K') AND a.sku = 'KDJM322' AND r.per = 'joint_corner_sash' AND r.qty IN (0.037, 0.0366);

UPDATE pw_systems SET seal_rules = 1 WHERE code IN ('AH-XJ65K14', 'AH-XJ65K', 'AH-XJ65K-D');

DROP TEMPORARY TABLE IF EXISTS tmp_rk;
DROP TEMPORARY TABLE IF EXISTS tmp_rr;
