-- 077: штапики и уплотнители остекления PROPLEX по техкаталогу 2025 (буклет «Системы профилей», таблица «Штапики»).
-- У штапика толщина заполнения зависит от уплотнителя остекления: с арт. 254 (2 мм) пакет на 2 мм толще, чем с арт. 255 (4 мм).
-- 1) Справочник «штапик × уплотнитель → толщина заполнения» по системе (pw_bead_fit).
-- 2) Системам PROPLEX (58 мм: BASIS, OPTIMA, OUT-DOOR; 70 мм: COMFORT, PREMIUM, HIT) — штапики PR_4.0xx и уплотнитель 254,
--    если их ещё нет (цена — как у нынешнего штапика / уплотнителя 255 этой системы; проверьте), и строки таблицы каталога.
-- 3) Выключатель у системы «штапик и уплотнитель — по таблице» (bead_table): по умолчанию выключен — расчёты не меняются,
--    пока его не включат в «Правила конструктора → Штапики» или в «Профильных базах».
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS pw_bead_fit (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  system_id INT UNSIGNED NOT NULL,
  bead_id INT UNSIGNED NOT NULL COMMENT 'Штапик (pw_articles, роль bead)',
  seal_id INT UNSIGNED NOT NULL COMMENT 'Уплотнитель остекления (pw_articles, роль seal_glass)',
  glass_from DECIMAL(5,1) NOT NULL COMMENT 'Толщина заполнения от, мм',
  glass_to DECIMAL(5,1) NOT NULL COMMENT 'Толщина заполнения до, мм',
  note VARCHAR(255) NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  sort SMALLINT NOT NULL DEFAULT 100,
  KEY (system_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE pw_systems ADD COLUMN bead_table TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Штапик и уплотнитель остекления — по таблице pw_bead_fit' AFTER hw_axis;

-- Уплотнители остекления 255 и 254 (если у системы их нет): цена — как у уплотнителя остекления этой системы
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, thickness_mm, note, active)
SELECT s.id, g.supplier_id, 'seal_glass', '255', 'Уплотнитель остекления 4 мм', 'м', COALESCE(g.price, 0), COALESCE(g.currency, 'KZT'), COALESCE(g.waste_pct, 0), 4,
  'Техкаталог PROPLEX 2025 (обновление 077)', 1
FROM pw_systems s
LEFT JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.active = 1)
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm IN (58, 70)
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'seal_glass' AND a.sku = '255');

INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, thickness_mm, note, active)
SELECT s.id, g.supplier_id, 'seal_glass', '254', 'Уплотнитель остекления 2 мм', 'м', COALESCE(g.price, 0), COALESCE(g.currency, 'KZT'), COALESCE(g.waste_pct, 0), 2,
  'Техкаталог PROPLEX 2025 (обновление 077)', 1
FROM pw_systems s
LEFT JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.active = 1)
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm IN (58, 70)
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'seal_glass' AND a.sku = '254');

-- Штапики PR_4.0xx (если у системы их нет): цена и отход — как у нынешнего штапика системы; «СП от–до» — с любым из уплотнителей
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, lam_price, currency, waste_pct, glass_from, glass_to, whip_len, note, active)
SELECT s.id, o.supplier_id, 'bead', 'PR_4.033_U', 'Штапик 33 мм (одинарное стекло)', 'м', COALESCE(o.price, 0), o.lam_price, COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 4, 8, o.whip_len,
  'Техкаталог PROPLEX 2025: с уплотнителем 255 — 4–6 мм, с 254 — 6–8 мм (обновление 077)', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.active = 1 AND x.sku NOT LIKE 'PR\_4.%')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 58
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'PR_4.033_U');

INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, lam_price, currency, waste_pct, glass_from, glass_to, whip_len, note, active)
SELECT s.id, o.supplier_id, 'bead', 'PR_4.033_U', 'Штапик 33 мм (одинарное стекло)', 'м', COALESCE(o.price, 0), o.lam_price, COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 12, 14, o.whip_len,
  'Техкаталог PROPLEX 2025: с уплотнителем 255 — 12 мм, с 254 — 14 мм (обновление 077)', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.active = 1 AND x.sku NOT LIKE 'PR\_4.%')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 70
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'PR_4.033_U');

INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, lam_price, currency, waste_pct, glass_from, glass_to, whip_len, note, active)
SELECT s.id, o.supplier_id, 'bead', 'PR_4.022', 'Штапик 22 мм', 'м', COALESCE(o.price, 0), o.lam_price, COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 16, 18, o.whip_len,
  'Техкаталог PROPLEX 2025: с уплотнителем 255 — 16 мм, с 254 — 18 мм (обновление 077)', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.active = 1 AND x.sku NOT LIKE 'PR\_4.%')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 58
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'PR_4.022');

INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, lam_price, currency, waste_pct, glass_from, glass_to, whip_len, note, active)
SELECT s.id, o.supplier_id, 'bead', 'PR_4.022', 'Штапик 22 мм', 'м', COALESCE(o.price, 0), o.lam_price, COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 24, 26, o.whip_len,
  'Техкаталог PROPLEX 2025: с уплотнителем 255 — 24 мм, с 254 — 26 мм (обновление 077)', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.active = 1 AND x.sku NOT LIKE 'PR\_4.%')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 70
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'PR_4.022');

INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, lam_price, currency, waste_pct, glass_from, glass_to, whip_len, note, active)
SELECT s.id, o.supplier_id, 'bead', 'PR_4.014', 'Штапик 14 мм', 'м', COALESCE(o.price, 0), o.lam_price, COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 24, 26, o.whip_len,
  'Техкаталог PROPLEX 2025: с уплотнителем 255 — 24 мм, с 254 — 26 мм (обновление 077)', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.active = 1 AND x.sku NOT LIKE 'PR\_4.%')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 58
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'PR_4.014');

INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, lam_price, currency, waste_pct, glass_from, glass_to, whip_len, note, active)
SELECT s.id, o.supplier_id, 'bead', 'PR_4.014', 'Штапик 14 мм', 'м', COALESCE(o.price, 0), o.lam_price, COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 32, 34, o.whip_len,
  'Техкаталог PROPLEX 2025: с уплотнителем 255 — 32 мм, с 254 — 34 мм (обновление 077)', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.active = 1 AND x.sku NOT LIKE 'PR\_4.%')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 70
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'PR_4.014');

INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, lam_price, currency, waste_pct, glass_from, glass_to, whip_len, note, active)
SELECT s.id, o.supplier_id, 'bead', 'PR_4.013', 'Штапик 13 мм', 'м', COALESCE(o.price, 0), o.lam_price, COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 24, 26, o.whip_len,
  'Техкаталог PROPLEX 2025: с уплотнителем 255 — 24 мм, с 254 — 26 мм (обновление 077)', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.active = 1 AND x.sku NOT LIKE 'PR\_4.%')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 58
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'PR_4.013');

INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, lam_price, currency, waste_pct, glass_from, glass_to, whip_len, note, active)
SELECT s.id, o.supplier_id, 'bead', 'PR_4.013', 'Штапик 13 мм', 'м', COALESCE(o.price, 0), o.lam_price, COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 32, 34, o.whip_len,
  'Техкаталог PROPLEX 2025: с уплотнителем 255 — 32 мм, с 254 — 34 мм (обновление 077)', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.active = 1 AND x.sku NOT LIKE 'PR\_4.%')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 70
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'PR_4.013');

INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, lam_price, currency, waste_pct, glass_from, glass_to, whip_len, note, active)
SELECT s.id, o.supplier_id, 'bead', 'PR_4.008', 'Штапик 8 мм', 'м', COALESCE(o.price, 0), o.lam_price, COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 30, 32, o.whip_len,
  'Техкаталог PROPLEX 2025: с уплотнителем 255 — 30 мм, с 254 — 32 мм (обновление 077)', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.active = 1 AND x.sku NOT LIKE 'PR\_4.%')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 58
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'PR_4.008');

INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, lam_price, currency, waste_pct, glass_from, glass_to, whip_len, note, active)
SELECT s.id, o.supplier_id, 'bead', 'PR_4.008', 'Штапик 8 мм', 'м', COALESCE(o.price, 0), o.lam_price, COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 38, 40, o.whip_len,
  'Техкаталог PROPLEX 2025: с уплотнителем 255 — 38 мм, с 254 — 40 мм (обновление 077)', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.active = 1 AND x.sku NOT LIKE 'PR\_4.%')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 70
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'PR_4.008');

INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, lam_price, currency, waste_pct, glass_from, glass_to, whip_len, note, active)
SELECT s.id, o.supplier_id, 'bead', 'PR_4.006', 'Штапик 6 мм', 'м', COALESCE(o.price, 0), o.lam_price, COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 32, 34, o.whip_len,
  'Техкаталог PROPLEX 2025: с уплотнителем 255 — 32 мм, с 254 — 34 мм (обновление 077)', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.active = 1 AND x.sku NOT LIKE 'PR\_4.%')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 58
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'PR_4.006');

INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, lam_price, currency, waste_pct, glass_from, glass_to, whip_len, note, active)
SELECT s.id, o.supplier_id, 'bead', 'PR_4.006', 'Штапик 6 мм', 'м', COALESCE(o.price, 0), o.lam_price, COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 40, 42, o.whip_len,
  'Техкаталог PROPLEX 2025: с уплотнителем 255 — 40 мм, с 254 — 42 мм (обновление 077)', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.active = 1 AND x.sku NOT LIKE 'PR\_4.%')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 70
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'PR_4.006');

-- Таблица каталога: сначала пары с уплотнителем 255 (основной), затем с 254 — при равной толщине берётся первая
INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 4, 6, 'Техкаталог PROPLEX 2025, BASIS, OPTIMA, OUT-DOOR', 1, 10
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.033_U')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '255')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 58
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 12, 12, 'Техкаталог PROPLEX 2025, COMFORT, PREMIUM, HIT', 1, 10
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.033_U')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '255')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 70
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 16, 16, 'Техкаталог PROPLEX 2025, BASIS, OPTIMA, OUT-DOOR', 1, 20
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.022')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '255')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 58
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 24, 24, 'Техкаталог PROPLEX 2025, COMFORT, PREMIUM, HIT', 1, 20
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.022')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '255')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 70
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 24, 24, 'Техкаталог PROPLEX 2025, BASIS, OPTIMA, OUT-DOOR', 1, 30
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.014')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '255')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 58
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 32, 32, 'Техкаталог PROPLEX 2025, COMFORT, PREMIUM, HIT', 1, 30
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.014')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '255')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 70
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 24, 24, 'Техкаталог PROPLEX 2025, BASIS, OPTIMA, OUT-DOOR', 1, 40
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.013')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '255')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 58
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 32, 32, 'Техкаталог PROPLEX 2025, COMFORT, PREMIUM, HIT', 1, 40
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.013')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '255')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 70
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 30, 30, 'Техкаталог PROPLEX 2025, BASIS, OPTIMA, OUT-DOOR', 1, 50
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.008')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '255')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 58
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 38, 38, 'Техкаталог PROPLEX 2025, COMFORT, PREMIUM, HIT', 1, 50
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.008')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '255')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 70
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 32, 32, 'Техкаталог PROPLEX 2025, BASIS, OPTIMA, OUT-DOOR', 1, 60
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.006')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '255')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 58
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 40, 40, 'Техкаталог PROPLEX 2025, COMFORT, PREMIUM, HIT', 1, 60
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.006')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '255')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 70
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 6, 8, 'Техкаталог PROPLEX 2025, BASIS, OPTIMA, OUT-DOOR', 1, 110
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.033_U')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '254')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 58
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 14, 14, 'Техкаталог PROPLEX 2025, COMFORT, PREMIUM, HIT', 1, 110
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.033_U')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '254')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 70
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 18, 18, 'Техкаталог PROPLEX 2025, BASIS, OPTIMA, OUT-DOOR', 1, 120
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.022')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '254')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 58
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 26, 26, 'Техкаталог PROPLEX 2025, COMFORT, PREMIUM, HIT', 1, 120
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.022')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '254')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 70
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 26, 26, 'Техкаталог PROPLEX 2025, BASIS, OPTIMA, OUT-DOOR', 1, 130
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.014')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '254')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 58
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 34, 34, 'Техкаталог PROPLEX 2025, COMFORT, PREMIUM, HIT', 1, 130
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.014')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '254')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 70
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 26, 26, 'Техкаталог PROPLEX 2025, BASIS, OPTIMA, OUT-DOOR', 1, 140
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.013')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '254')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 58
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 34, 34, 'Техкаталог PROPLEX 2025, COMFORT, PREMIUM, HIT', 1, 140
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.013')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '254')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 70
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 32, 32, 'Техкаталог PROPLEX 2025, BASIS, OPTIMA, OUT-DOOR', 1, 150
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.008')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '254')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 58
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 40, 40, 'Техкаталог PROPLEX 2025, COMFORT, PREMIUM, HIT', 1, 150
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.008')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '254')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 70
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 34, 34, 'Техкаталог PROPLEX 2025, BASIS, OPTIMA, OUT-DOOR', 1, 160
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.006')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '254')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 58
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 42, 42, 'Техкаталог PROPLEX 2025, COMFORT, PREMIUM, HIT', 1, 160
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'PR_4.006')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '254')
WHERE (UPPER(s.name) LIKE '%ПРОПЛЕКС%' OR UPPER(s.name) LIKE '%PROPLEX%') AND s.depth_mm = 70
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);
