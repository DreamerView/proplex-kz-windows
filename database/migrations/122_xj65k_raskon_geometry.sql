-- 122: геометрия AL HAUSE XJ-65K по раскрою RasKon (ALHAUSE, Алматы, заказ 4091: дверь 1280×2200, две створки XJ-65K04 на штульпе,
-- порог XJ-65K09, импост XJ-65K22 в каждой створке, стеклопакет 32 мм). Все длины их раскроя сходятся при таких значениях:
--   створка 338 / 858 × 2146 — нахлёст створки 25, зазор на штульпе 6, нахлёст на порог 5;
--   порог 1202 = 1280 − 2 × 64 + 2 × 25 — прибавка порога 25;
--   стеклопакет 197 × 787 = проём створки + 2 × 14,5 — заход 19,5, зазор 5;
--   штапик 207 / 727 гор. = проём + 2 × 19,5, верт. — по проёму (758, 1134) — прибавка и вычет штапика 19,5;
--   импост в створке 217 / 737 = проём + 2 × 24,5 — новая «прибавка импоста в створке» (у импоста в раме — прежняя);
--   штульп 2119 = высота створки 2146 − 27 — новая «прибавка штульпа» −13,5 с каждого торца.
-- Полмиллиметра нужны — поля захода, зазора и штапика становятся дробными (целые значения не меняются).
-- Значения меняются только там, где они ещё прежние (не правлены вручную).
SET NAMES utf8mb4;

ALTER TABLE pw_systems
  MODIFY glass_bite DECIMAL(4,1) UNSIGNED NOT NULL,
  MODIFY glass_gap DECIMAL(4,1) UNSIGNED NULL DEFAULT 0,
  MODIFY bead_add DECIMAL(5,1) UNSIGNED NULL,
  MODIFY bead_butt DECIMAL(5,1) UNSIGNED NULL,
  ADD COLUMN sash_mullion_add DECIMAL(4,1) NULL COMMENT 'Импост в створке длиннее проёма створки на столько мм с каждого торца; пусто — как импост в раме (mullion_add)' AFTER mullion_add,
  ADD COLUMN shtulp_add DECIMAL(5,1) NULL COMMENT 'Штульп = высота створки + 2 × прибавка (минус — короче); пусто — по высоте створки' AFTER shtulp_gap;

UPDATE pw_systems SET sash_overlap = 25 WHERE code IN ('AH-XJ65K14', 'AH-XJ65K', 'AH-XJ65K-D') AND sash_overlap = 28;
UPDATE pw_systems SET shtulp_gap = 6 WHERE code IN ('AH-XJ65K14', 'AH-XJ65K', 'AH-XJ65K-D') AND shtulp_gap = 4;
UPDATE pw_systems SET glass_bite = 19.5 WHERE code IN ('AH-XJ65K14', 'AH-XJ65K', 'AH-XJ65K-D') AND glass_bite = 20;
UPDATE pw_systems SET bead_add = 19.5 WHERE code IN ('AH-XJ65K14', 'AH-XJ65K', 'AH-XJ65K-D') AND bead_add = 20;
UPDATE pw_systems SET bead_butt = 19.5 WHERE code IN ('AH-XJ65K14', 'AH-XJ65K', 'AH-XJ65K-D') AND bead_butt = 20;
UPDATE pw_systems SET sash_mullion_add = 24.5 WHERE code IN ('AH-XJ65K14', 'AH-XJ65K', 'AH-XJ65K-D') AND sash_mullion_add IS NULL;
UPDATE pw_systems SET shtulp_add = -13.5 WHERE code IN ('AH-XJ65K14', 'AH-XJ65K', 'AH-XJ65K-D') AND shtulp_add IS NULL;
UPDATE pw_systems SET threshold_add = 25 WHERE code = 'AH-XJ65K-D' AND (threshold_add IS NULL OR threshold_add = 0);
UPDATE pw_systems SET threshold_overlap = 5 WHERE code = 'AH-XJ65K-D' AND threshold_overlap = 8;
UPDATE pw_systems SET data_source = LEFT(CONCAT(COALESCE(data_source, ''), '; геометрия — по раскрою RasKon ALHAUSE'), 255)
WHERE code IN ('AH-XJ65K14', 'AH-XJ65K', 'AH-XJ65K-D') AND COALESCE(data_source, '') NOT LIKE '%RasKon%';

-- Штульп: в XJ-65K и XJ-65K дверь — XJ-65K08 (как в раскрое), вариант -1.4 остаётся у XJ-65K/1,4
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.active = 0
WHERE s.code IN ('AH-XJ65K', 'AH-XJ65K-D') AND a.sku = 'XJ-65K08-1.4' AND a.conn_kind = 'shtulp'
  AND EXISTS (SELECT 1 FROM (SELECT system_id FROM pw_articles WHERE sku = 'XJ-65K08' AND conn_kind = 'shtulp' AND active = 1) b WHERE b.system_id = a.system_id);

-- Импост XJ-65K22 (на винтах) — и в двери XJ-65K: в раскрое RasKon он стоит в створках
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, lam_price, currency, count_mode, ext_code, waste_pct, glass_from, glass_to,
  thickness_mm, shape, dims, chamber_w, chamber_h, fit_ids, fit_brand, fit_depth, reinf_cat_id, reinf_id, reinf_off, weight_kg_m, j_cm4, addon_size, conn_kind,
  conn_face_in, conn_face_out, conn_depth_diff, conn_width, conn_engage, conn_axis, conn_axis_out, conn_axis_in, pack_qty, whip_len, spacer_w, spacer_kind,
  spacer_butyl, spacer_build, note, data_status, data_source, active, dealer_sale, dealer_price)
SELECT d.id, a.supplier_id, a.role, a.category, a.sku, a.name, a.unit, a.price, a.lam_price, a.currency, a.count_mode, a.ext_code, a.waste_pct, a.glass_from, a.glass_to,
  a.thickness_mm, a.shape, a.dims, a.chamber_w, a.chamber_h, a.fit_ids, a.fit_brand, a.fit_depth, a.reinf_cat_id, a.reinf_id, a.reinf_off, a.weight_kg_m, a.j_cm4, a.addon_size, a.conn_kind,
  a.conn_face_in, a.conn_face_out, a.conn_depth_diff, a.conn_width, a.conn_engage, a.conn_axis, a.conn_axis_out, a.conn_axis_in, a.pack_qty, a.whip_len, a.spacer_w, a.spacer_kind,
  a.spacer_butyl, a.spacer_build, a.note, a.data_status, a.data_source, a.active, a.dealer_sale, a.dealer_price
FROM pw_articles a
JOIN pw_systems s ON s.id = a.system_id AND s.code = 'AH-XJ65K'
JOIN pw_systems d ON d.code = 'AH-XJ65K-D'
WHERE a.sku = 'XJ-65K22' AND a.role = 'mullion' AND a.active = 1
  AND NOT EXISTS (SELECT 1 FROM (SELECT system_id FROM pw_articles WHERE sku = 'XJ-65K22') x WHERE x.system_id = d.id)
LIMIT 1;
