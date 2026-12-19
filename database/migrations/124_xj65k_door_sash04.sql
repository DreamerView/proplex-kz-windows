-- 124: система «AL HAUSE XJ-65K дверь (створка 04)» — дверь, как её собирает RasKon у ALHAUSE (заказ 4091):
-- створка — оконная наружного открывания XJ-65K04 (85 мм) вместо дверной XJ-65K24, импост по умолчанию — XJ-65K22 (на винтах,
-- в створке и в раме), порог XJ-65K09, штульп XJ-65K08, угол створки — сухари 24 + 9 мм (0,50 $ за кусок).
-- Копия системы «XJ-65K дверь»: параметры (зазоры по RasKon — миграции 122–123), товары и правила комплекта.
-- Открывания — дверь наружу и штульп. Создаётся один раз (если системы с таким кодом ещё нет).
SET NAMES utf8mb4;

SET @src = (SELECT id FROM pw_systems WHERE code = 'AH-XJ65K-D' LIMIT 1);
SET @win = (SELECT id FROM pw_systems WHERE code = 'AH-XJ65K' LIMIT 1);
SET @fresh = (SELECT COUNT(*) = 0 FROM pw_systems WHERE code = 'AH-XJ65K-D04');

INSERT INTO pw_systems (code, brand, brand_id, name, kind, material, data_status, data_source, data_note, price_kg, price_kg_cur, openings, depth_mm, chambers,
  glass_min, glass_max, frame_h, sash_h, mullion_h, sash_overlap, shtulp_gap, shtulp_add, glass_bite, glass_gap, bead_add, bead_butt, hw_axis, door_backset,
  falz_deduct, bead_table, seal_pulled, seal_pulled_pct, seal_rules, mullion_add, sash_mullion_add, mullion_joint, threshold_h, threshold_add, threshold_overlap,
  weld_allow, reinf_inset, reinf_inset_mullion, reinf_inset_sash, reinf_inset_sq, screw_step_frame, screw_step_sash, screw_step_mullion, max_sash_w, max_sash_h,
  max_sash_kg, r_value, active, sort, thermal)
SELECT 'AH-XJ65K-D04', brand, brand_id, 'AL HAUSE XJ-65K дверь (створка 04)', kind, material, data_status,
  'Как в RasKon ALHAUSE (заказ 4091): дверь на оконной створке XJ-65K04', data_note, price_kg, price_kg_cur, 'door_out,shtulp', depth_mm, chambers,
  glass_min, glass_max, frame_h, 85, mullion_h, sash_overlap, shtulp_gap, shtulp_add, glass_bite, glass_gap, bead_add, bead_butt, hw_axis, door_backset,
  falz_deduct, bead_table, seal_pulled, seal_pulled_pct, seal_rules, mullion_add, sash_mullion_add, mullion_joint, threshold_h, threshold_add, threshold_overlap,
  weld_allow, reinf_inset, reinf_inset_mullion, reinf_inset_sash, reinf_inset_sq, screw_step_frame, screw_step_sash, screw_step_mullion, max_sash_w, max_sash_h,
  max_sash_kg, r_value, active, sort + 1, thermal
FROM pw_systems WHERE id = @src AND @fresh;

SET @new = (SELECT id FROM pw_systems WHERE code = 'AH-XJ65K-D04' LIMIT 1);

-- Товары: сначала импост XJ-65K22 (первый импост — профиль по умолчанию) и створка XJ-65K04 с сухарями — из «XJ-65K»,
-- потом всё из «XJ-65K дверь», кроме дверных створок XJ-65K23 / XJ-65K24 и импоста XJ-65K22 (уже есть)
DROP TEMPORARY TABLE IF EXISTS tmp_d04;
CREATE TEMPORARY TABLE tmp_d04 (n INT AUTO_INCREMENT PRIMARY KEY, src_id INT) ENGINE=MEMORY;
INSERT INTO tmp_d04 (src_id) SELECT id FROM pw_articles WHERE system_id = @win AND sku = 'XJ-65K22' AND role = 'mullion' AND @fresh ORDER BY id LIMIT 1;
INSERT INTO tmp_d04 (src_id) SELECT id FROM pw_articles WHERE system_id = @win AND sku = 'XJ-65K04' AND role = 'sash_out' AND @fresh ORDER BY id LIMIT 1;
INSERT INTO tmp_d04 (src_id) SELECT id FROM pw_articles WHERE system_id = @win AND sku IN ('KDMJM322-24', 'KDMJM322-9') AND @fresh ORDER BY id;
INSERT INTO tmp_d04 (src_id) SELECT id FROM pw_articles WHERE system_id = @src AND sku NOT IN ('XJ-65K23', 'XJ-65K24', 'XJ-65K22') AND @fresh ORDER BY id;

INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, lam_price, currency, count_mode, ext_code, waste_pct, glass_from, glass_to,
  thickness_mm, shape, dims, chamber_w, chamber_h, fit_ids, fit_brand, fit_depth, reinf_cat_id, reinf_id, reinf_off, weight_kg_m, j_cm4, addon_size, conn_kind,
  conn_face_in, conn_face_out, conn_depth_diff, conn_width, conn_engage, conn_axis, conn_axis_out, conn_axis_in, pack_qty, whip_len, spacer_w, spacer_kind,
  spacer_butyl, spacer_build, note, data_status, data_source, active, dealer_sale, dealer_price)
SELECT @new, a.supplier_id, a.role, a.category, a.sku, a.name, a.unit, a.price, a.lam_price, a.currency, a.count_mode, a.ext_code, a.waste_pct, a.glass_from, a.glass_to,
  a.thickness_mm, a.shape, a.dims, a.chamber_w, a.chamber_h, a.fit_ids, a.fit_brand, a.fit_depth, a.reinf_cat_id, a.reinf_id, a.reinf_off, a.weight_kg_m, a.j_cm4, a.addon_size, a.conn_kind,
  a.conn_face_in, a.conn_face_out, a.conn_depth_diff, a.conn_width, a.conn_engage, a.conn_axis, a.conn_axis_out, a.conn_axis_in, a.pack_qty, a.whip_len, a.spacer_w, a.spacer_kind,
  a.spacer_butyl, a.spacer_build, a.note, a.data_status, a.data_source, a.active, a.dealer_sale, a.dealer_price
FROM tmp_d04 t JOIN pw_articles a ON a.id = t.src_id
WHERE @new IS NOT NULL
ORDER BY t.n;

-- Правила комплекта «XJ-65K дверь» — на товары новой системы (по артикулу и роли), общие товары (клей, саморезы) — те же;
-- уголок дверной створки MCJM045 не нужен
INSERT INTO pw_kit_rules (name, system_id, article_id, per, qty, step_mm, offset_mm, min_qty, cond, round_up, note, active, sort)
SELECT r.name, @new, COALESCE(n.id, o.id), r.per, r.qty, r.step_mm, r.offset_mm, r.min_qty, r.cond, r.round_up, r.note, r.active, r.sort
FROM pw_kit_rules r
JOIN pw_articles o ON o.id = r.article_id
LEFT JOIN pw_articles n ON n.system_id = @new AND n.sku = o.sku AND n.role = o.role
WHERE r.system_id = @src AND @fresh AND (n.id IS NOT NULL OR o.system_id IS NULL) AND NOT (o.sku = 'MCJM045' AND r.per IN ('joint_corner_sash', 'joint_corner_sash_in', 'joint_corner_sash_out'));

-- Угол створки XJ-65K04 — сухари 24 + 9 мм, как в «XJ-65K»
INSERT INTO pw_kit_rules (name, system_id, article_id, per, qty, step_mm, offset_mm, min_qty, cond, round_up, note, active, sort)
SELECT r.name, @new, n.id, r.per, r.qty, r.step_mm, r.offset_mm, r.min_qty, r.cond, r.round_up, r.note, r.active, r.sort
FROM pw_kit_rules r
JOIN pw_articles o ON o.id = r.article_id
JOIN pw_articles n ON n.system_id = @new AND n.sku = o.sku AND n.role = o.role
WHERE r.system_id = @win AND @fresh AND o.sku IN ('KDMJM322-24', 'KDMJM322-9');

-- Ограничения створок, доступ к фурнитуре и снятые галочки — как у «XJ-65K дверь» (если есть)
INSERT INTO pw_sash_limits (system_id, sash_type, min_w, max_w, min_h, max_h, max_ratio, active)
SELECT @new, sash_type, min_w, max_w, min_h, max_h, max_ratio, active FROM pw_sash_limits WHERE system_id = @src AND @fresh;
INSERT INTO pw_system_hardware (system_id, hardware_id, is_default) SELECT @new, hardware_id, is_default FROM pw_system_hardware WHERE system_id = @src AND @fresh;
INSERT INTO pw_system_off (system_id, kind, item_id) SELECT @new, kind, item_id FROM pw_system_off WHERE system_id = @src AND @fresh;

DROP TEMPORARY TABLE IF EXISTS tmp_d04;
