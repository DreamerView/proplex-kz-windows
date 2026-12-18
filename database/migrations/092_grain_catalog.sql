-- 092: профильная база Grain по «Техническому каталогу 2024» (ООО «Компания «Грайн»).
--   Системы: Grain-Prestige 70 (5 камер: окно, дверь) и Grain-Lider 58 (3 камеры: окно, широкая рама 102, дверь Т — паз 9, дверь Z — паз 13).
--   Геометрия (стр. 16–30, 47–68, 174–176): рама 63 (дверная 72, широкая 73), створка 77 (дверная 107), импост 82;
--     видимая рама 35 (дверь 44, широкая 45) → нахлёст створки 28; фальц остекления 20, зазор до дна 5; вычет до фальца створки 40;
--     створка = рама − 70, стеклопакет в створке = рама − 194, в глухой части = рама − 96, штапик = проём + 2 × 20, импост = рама − 74.
--   Армирование (стр. 81–82, 120–121, 185): рама −106, створка −134, импост −32, рама дверная −124 (стойка на порог −62),
--     створка дверная −188, штульп −15; шаг саморезов 200 мм.
--   Цены — по аналогам ПРОПЛЕКС (Lider ← Basis, Prestige ← HIT, двери ← OUT-DOOR): это ориентир, свои закупочные задайте в справочнике.
--   Только добавление: существующие системы, цены и настройки не меняются. Повторный запуск ничего не дублирует.
SET NAMES utf8mb4;

-- ---------- Бренд и поставщик ----------
INSERT INTO pw_brands (kind, name, country, note, sort, active)
SELECT 'profile', 'Grain', 'Россия', 'ПВХ-профиль Grain: Prestige 70 мм (5 камер), Lider 58 мм (3 камеры). Техкаталог 2024', 140, 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_brands WHERE kind = 'profile' AND name = 'Grain');
SET @brand = (SELECT id FROM pw_brands WHERE kind = 'profile' AND name = 'Grain' ORDER BY id LIMIT 1);

INSERT INTO pw_suppliers (name, notes, active)
SELECT 'Grain (профиль)', 'Профиль Grain-Prestige / Grain-Lider, армирование, доборы', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_suppliers WHERE name = 'Grain (профиль)');
SET @sup = (SELECT id FROM pw_suppliers WHERE name = 'Grain (профиль)' ORDER BY id LIMIT 1);

-- ---------- Системы ----------
INSERT INTO pw_systems (brand, brand_id, code, name, kind, openings, depth_mm, chambers, glass_min, glass_max, frame_h, sash_h, mullion_h, sash_overlap, shtulp_gap, glass_bite, glass_gap, bead_add, hw_axis, door_backset, falz_deduct, bead_table, seal_pulled, seal_pulled_pct, mullion_add, mullion_joint, threshold_h, threshold_add, threshold_overlap, weld_allow, reinf_inset, reinf_inset_mullion, reinf_inset_sash, reinf_inset_sq, screw_step_frame, screw_step_sash, screw_step_mullion, max_sash_w, max_sash_h, max_sash_kg, r_value, active, sort)
SELECT 'Grain', @brand, 'GRAIN-PRESTIGE', 'Grain-Prestige 70', 'window', 'turn,tilt_turn,tilt,shtulp', 70, 5, 24, 42, 63, 77, 82, 28, 8, 20, 5, 20, 13, NULL, 40, 1, 1, 6, 26, 'mech', 20, 0, NULL, 3, 53, 16, 67, NULL, 200, 200, 200, 1200, 2400, 80, 0.8, 1, 140 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_systems WHERE code = 'GRAIN-PRESTIGE');
INSERT INTO pw_systems (brand, brand_id, code, name, kind, openings, depth_mm, chambers, glass_min, glass_max, frame_h, sash_h, mullion_h, sash_overlap, shtulp_gap, glass_bite, glass_gap, bead_add, hw_axis, door_backset, falz_deduct, bead_table, seal_pulled, seal_pulled_pct, mullion_add, mullion_joint, threshold_h, threshold_add, threshold_overlap, weld_allow, reinf_inset, reinf_inset_mullion, reinf_inset_sash, reinf_inset_sq, screw_step_frame, screw_step_sash, screw_step_mullion, max_sash_w, max_sash_h, max_sash_kg, r_value, active, sort)
SELECT 'Grain', @brand, 'GRAIN-LIDER', 'Grain-Lider 58', 'window', 'turn,tilt_turn,tilt,shtulp', 58, 3, 4, 34, 63, 77, 82, 28, 8, 20, 5, 20, 13, NULL, 40, 1, 1, 6, 26, 'mech', 20, 0, NULL, 3, 53, 16, 67, NULL, 200, 200, 200, 1200, 2400, 80, 0.8, 1, 141 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_systems WHERE code = 'GRAIN-LIDER');
INSERT INTO pw_systems (brand, brand_id, code, name, kind, openings, depth_mm, chambers, glass_min, glass_max, frame_h, sash_h, mullion_h, sash_overlap, shtulp_gap, glass_bite, glass_gap, bead_add, hw_axis, door_backset, falz_deduct, bead_table, seal_pulled, seal_pulled_pct, mullion_add, mullion_joint, threshold_h, threshold_add, threshold_overlap, weld_allow, reinf_inset, reinf_inset_mullion, reinf_inset_sash, reinf_inset_sq, screw_step_frame, screw_step_sash, screw_step_mullion, max_sash_w, max_sash_h, max_sash_kg, r_value, active, sort)
SELECT 'Grain', @brand, 'GRAIN-LIDER-WIDE', 'Grain-Lider 58, широкая рама 102', 'window', 'turn,tilt_turn,tilt,shtulp', 102, 5, 4, 34, 73, 77, 82, 28, 8, 20, 5, 20, 13, NULL, 40, 1, 0, 0, 26, 'mech', 20, 0, NULL, 3, 53, 16, 67, NULL, 200, 200, 200, 1200, 2400, 80, 0.8, 1, 142 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_systems WHERE code = 'GRAIN-LIDER-WIDE');
INSERT INTO pw_systems (brand, brand_id, code, name, kind, openings, depth_mm, chambers, glass_min, glass_max, frame_h, sash_h, mullion_h, sash_overlap, shtulp_gap, glass_bite, glass_gap, bead_add, hw_axis, door_backset, falz_deduct, bead_table, seal_pulled, seal_pulled_pct, mullion_add, mullion_joint, threshold_h, threshold_add, threshold_overlap, weld_allow, reinf_inset, reinf_inset_mullion, reinf_inset_sash, reinf_inset_sq, screw_step_frame, screw_step_sash, screw_step_mullion, max_sash_w, max_sash_h, max_sash_kg, r_value, active, sort)
SELECT 'Grain', @brand, 'GRAIN-PRESTIGE-DOOR', 'Grain-Prestige 70, дверь', 'door', 'door_in,door_out,shtulp', 70, 5, 24, 42, 72, 107, 82, 28, 8, 20, 5, 20, 13, 35, 40, 1, 1, 6, 26, 'mech', 20, 0, 8, 3, 62, 16, 94, 0, 200, 200, 200, 1150, 2300, 120, 0.8, 1, 143 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_systems WHERE code = 'GRAIN-PRESTIGE-DOOR');
INSERT INTO pw_systems (brand, brand_id, code, name, kind, openings, depth_mm, chambers, glass_min, glass_max, frame_h, sash_h, mullion_h, sash_overlap, shtulp_gap, glass_bite, glass_gap, bead_add, hw_axis, door_backset, falz_deduct, bead_table, seal_pulled, seal_pulled_pct, mullion_add, mullion_joint, threshold_h, threshold_add, threshold_overlap, weld_allow, reinf_inset, reinf_inset_mullion, reinf_inset_sash, reinf_inset_sq, screw_step_frame, screw_step_sash, screw_step_mullion, max_sash_w, max_sash_h, max_sash_kg, r_value, active, sort)
SELECT 'Grain', @brand, 'GRAIN-LIDER-DOOR', 'Grain-Lider 58, дверь (створка Т, паз 9)', 'door', 'door_in,door_out,shtulp', 58, 4, 4, 34, 72, 107, 82, 28, 8, 20, 5, 20, 9, 35, 40, 1, 1, 6, 26, 'mech', 20, 0, 8, 3, 62, 16, 94, 0, 200, 200, 200, 1150, 2300, 120, 0.8, 1, 144 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_systems WHERE code = 'GRAIN-LIDER-DOOR');
INSERT INTO pw_systems (brand, brand_id, code, name, kind, openings, depth_mm, chambers, glass_min, glass_max, frame_h, sash_h, mullion_h, sash_overlap, shtulp_gap, glass_bite, glass_gap, bead_add, hw_axis, door_backset, falz_deduct, bead_table, seal_pulled, seal_pulled_pct, mullion_add, mullion_joint, threshold_h, threshold_add, threshold_overlap, weld_allow, reinf_inset, reinf_inset_mullion, reinf_inset_sash, reinf_inset_sq, screw_step_frame, screw_step_sash, screw_step_mullion, max_sash_w, max_sash_h, max_sash_kg, r_value, active, sort)
SELECT 'Grain', @brand, 'GRAIN-LIDER-DOOR-Z', 'Grain-Lider 58, дверь (створка Z, паз 13)', 'door', 'door_in,door_out,shtulp', 58, 4, 4, 34, 72, 107, 82, 28, 8, 20, 5, 20, 13, 35, 40, 1, 1, 6, 26, 'mech', 20, 0, 8, 3, 62, 16, 94, 0, 200, 200, 200, 1150, 2300, 120, 0.8, 1, 145 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_systems WHERE code = 'GRAIN-LIDER-DOOR-Z');

-- ---------- Профили, штапики, уплотнители, порог ----------
-- Цена, масса, отход — с первого действующего артикула той же роли у аналога ПРОПЛЕКС (нет аналога — цена 0).

-- GRAIN-PRESTIGE
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'frame', 'S-570.01', 'Рама 70 Grain-Prestige', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 8), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 16, 21: высота 63, до фальца 43; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'HIT' AND x.role = 'frame' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'frame' AND a.sku = 'S-570.01');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'sash', 'S-570.03', 'Створка 70 Grain-Prestige', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 8), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 16, 23: высота 77, до фальца 57, паз 13; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'HIT' AND x.role = 'sash' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'sash' AND a.sku = 'S-570.03');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'mullion', 'S-570.02', 'Импост 70 Grain-Prestige', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 8), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 16, 22: высота 82; армирование 203.2; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'HIT' AND x.role = 'mullion' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'mullion' AND a.sku = 'S-570.02');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'mullion', 'S-570.02.04', 'Импост 70 Grain-Prestige под армирование 604', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 8), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 16: армирование 604, 604.2, V593. Выключен: включите вместо S-570.02, если ставите усиленный импост; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 0
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'HIT' AND x.role = 'mullion' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'mullion' AND a.sku = 'S-570.02.04');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-570.04', 'Штапик S-570.04 (под СП 24 / 26)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 24, 26, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 24 мм, с 254 — 26 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'HIT' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-570.04');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.06', 'Штапик S-552.06 (под СП 32 / 34)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 32, 34, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 32 мм, с 254 — 34 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'HIT' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.06');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.10', 'Штапик S-552.10 (под СП 32 / 34, фигурный)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 32, 34, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 32 мм, с 254 — 34 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'HIT' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.10');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.05', 'Штапик S-552.05 (под СП 40 / 42)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 40, 42, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 40 мм, с 254 — 42 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'HIT' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.05');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.11', 'Штапик S-552.11 (под СП 40 / 42, фигурный)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 40, 42, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 40 мм, с 254 — 42 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'HIT' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.11');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'seal_contour', '228', 'Уплотнитель притвора 228 (рама + створка)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 5), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 300), NULL, 'Каталог Grain 2024, стр. 83; также Schlegel 6946; протянутый — SV-501 / SE-501; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'HIT' AND x.role = 'seal_contour' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'seal_contour' AND a.sku = '228');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'seal_glass', '255', 'Уплотнитель остекления 255 (4 мм)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 5), NULL, NULL, 4, o.weight_kg_m, COALESCE(o.pack_qty, 300), NULL, 'Каталог Grain 2024, стр. 83; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'HIT' AND x.role = 'seal_glass' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'seal_glass' AND a.sku = '255');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'seal_glass', '254', 'Уплотнитель остекления 254 (2 мм)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 5), NULL, NULL, 2, o.weight_kg_m, COALESCE(o.pack_qty, 300), NULL, 'Каталог Grain 2024, стр. 83; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'HIT' AND x.role = 'seal_glass' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'seal_glass' AND a.sku = '254');

-- GRAIN-LIDER
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'frame', 'S-552.01', 'Рама 58 Grain-Lider', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 8), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 47, 51: высота 63, до фальца 43; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'BASIS' AND x.role = 'frame' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'frame' AND a.sku = 'S-552.01');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'sash', 'S-552.03.13', 'Створка 58 Grain-Lider, паз 13', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 8), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 47, 54: высота 77, до фальца 57; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'BASIS' AND x.role = 'sash' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'sash' AND a.sku = 'S-552.03.13');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'mullion', 'S-552.02', 'Импост 58 Grain-Lider', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 8), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 47, 53: высота 82; армирование 203.2; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'BASIS' AND x.role = 'mullion' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'mullion' AND a.sku = 'S-552.02');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.07', 'Штапик S-552.07 (под стекло 4 / 5)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 4, 5, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 4 мм, с 254 — 5 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'BASIS' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.07');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.06', 'Штапик S-552.06 (под СП 24 / 26)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 24, 26, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 24 мм, с 254 — 26 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'BASIS' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.06');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.10', 'Штапик S-552.10 (под СП 24 / 26, фигурный)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 24, 26, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 24 мм, с 254 — 26 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'BASIS' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.10');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.05', 'Штапик S-552.05 (под СП 32 / 34)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 32, 34, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 32 мм, с 254 — 34 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'BASIS' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.05');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.11', 'Штапик S-552.11 (под СП 32 / 34, фигурный)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 32, 34, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 32 мм, с 254 — 34 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'BASIS' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.11');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'seal_contour', '228', 'Уплотнитель притвора 228 (рама + створка)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 5), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 300), NULL, 'Каталог Grain 2024, стр. 83; также Schlegel 6946; протянутый — SV-501 / SE-501; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'BASIS' AND x.role = 'seal_contour' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'seal_contour' AND a.sku = '228');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'seal_glass', '255', 'Уплотнитель остекления 255 (4 мм)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 5), NULL, NULL, 4, o.weight_kg_m, COALESCE(o.pack_qty, 300), NULL, 'Каталог Grain 2024, стр. 83; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'BASIS' AND x.role = 'seal_glass' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'seal_glass' AND a.sku = '255');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'seal_glass', '254', 'Уплотнитель остекления 254 (2 мм)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 5), NULL, NULL, 2, o.weight_kg_m, COALESCE(o.pack_qty, 300), NULL, 'Каталог Grain 2024, стр. 83; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'BASIS' AND x.role = 'seal_glass' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'seal_glass' AND a.sku = '254');

-- GRAIN-LIDER-WIDE
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'frame', 'S-552.04', 'Рама широкая 102 Grain-Lider', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 8), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 47, 52, 63: высота 73, до фальца 53; без протянутого уплотнителя; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'BASIS' AND x.role = 'frame' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-WIDE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'frame' AND a.sku = 'S-552.04');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'sash', 'S-552.03.13', 'Створка 58 Grain-Lider, паз 13', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 8), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 47, 54: высота 77, до фальца 57; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'BASIS' AND x.role = 'sash' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-WIDE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'sash' AND a.sku = 'S-552.03.13');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'mullion', 'S-552.02', 'Импост 58 Grain-Lider', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 8), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 47, 53: высота 82; армирование 203.2; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'BASIS' AND x.role = 'mullion' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-WIDE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'mullion' AND a.sku = 'S-552.02');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.07', 'Штапик S-552.07 (под стекло 4 / 5)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 4, 5, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 4 мм, с 254 — 5 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'BASIS' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-WIDE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.07');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.06', 'Штапик S-552.06 (под СП 24 / 26)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 24, 26, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 24 мм, с 254 — 26 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'BASIS' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-WIDE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.06');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.10', 'Штапик S-552.10 (под СП 24 / 26, фигурный)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 24, 26, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 24 мм, с 254 — 26 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'BASIS' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-WIDE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.10');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.05', 'Штапик S-552.05 (под СП 32 / 34)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 32, 34, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 32 мм, с 254 — 34 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'BASIS' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-WIDE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.05');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.11', 'Штапик S-552.11 (под СП 32 / 34, фигурный)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 32, 34, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 32 мм, с 254 — 34 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'BASIS' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-WIDE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.11');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'seal_contour', '228', 'Уплотнитель притвора 228 (рама + створка)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 5), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 300), NULL, 'Каталог Grain 2024, стр. 83; также Schlegel 6946; протянутый — SV-501 / SE-501; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'BASIS' AND x.role = 'seal_contour' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-WIDE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'seal_contour' AND a.sku = '228');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'seal_glass', '255', 'Уплотнитель остекления 255 (4 мм)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 5), NULL, NULL, 4, o.weight_kg_m, COALESCE(o.pack_qty, 300), NULL, 'Каталог Grain 2024, стр. 83; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'BASIS' AND x.role = 'seal_glass' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-WIDE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'seal_glass' AND a.sku = '255');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'seal_glass', '254', 'Уплотнитель остекления 254 (2 мм)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 5), NULL, NULL, 2, o.weight_kg_m, COALESCE(o.pack_qty, 300), NULL, 'Каталог Grain 2024, стр. 83; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'BASIS' AND x.role = 'seal_glass' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-WIDE'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'seal_glass' AND a.sku = '254');

-- GRAIN-PRESTIGE-DOOR
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'frame', 'S-570.08', 'Рама дверная 70 Grain-Prestige', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 8), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 16, 30: высота 72, до фальца 52; армирование 337.2; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'frame' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'frame' AND a.sku = 'S-570.08');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'sash', 'S-570.09', 'Створка дверная 70 Grain-Prestige (Т)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 8), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 16, 30: высота 107; армирование 655.2; дорнмасс 35; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'sash' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'sash' AND a.sku = 'S-570.09');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'mullion', 'S-570.02', 'Импост 70 Grain-Prestige', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 8), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 16, 22: высота 82; армирование 203.2; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'mullion' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'mullion' AND a.sku = 'S-570.02');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-570.04', 'Штапик S-570.04 (под СП 24 / 26)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 24, 26, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 24 мм, с 254 — 26 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-570.04');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.06', 'Штапик S-552.06 (под СП 32 / 34)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 32, 34, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 32 мм, с 254 — 34 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.06');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.10', 'Штапик S-552.10 (под СП 32 / 34, фигурный)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 32, 34, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 32 мм, с 254 — 34 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.10');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.05', 'Штапик S-552.05 (под СП 40 / 42)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 40, 42, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 40 мм, с 254 — 42 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.05');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.11', 'Штапик S-552.11 (под СП 40 / 42, фигурный)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 40, 42, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 40 мм, с 254 — 42 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.11');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'seal_contour', '228', 'Уплотнитель притвора 228 (рама + створка)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 5), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 300), NULL, 'Каталог Grain 2024, стр. 83; также Schlegel 6946; протянутый — SV-501 / SE-501; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'seal_contour' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'seal_contour' AND a.sku = '228');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'seal_glass', '255', 'Уплотнитель остекления 255 (4 мм)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 5), NULL, NULL, 4, o.weight_kg_m, COALESCE(o.pack_qty, 300), NULL, 'Каталог Grain 2024, стр. 83; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'seal_glass' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'seal_glass' AND a.sku = '255');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'seal_glass', '254', 'Уплотнитель остекления 254 (2 мм)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 5), NULL, NULL, 2, o.weight_kg_m, COALESCE(o.pack_qty, 300), NULL, 'Каталог Grain 2024, стр. 83; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'seal_glass' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'seal_glass' AND a.sku = '254');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'threshold', 'СПА-3675', 'Порог алюминиевый СПА-3675 (20 мм)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 5), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 60, 66: высота 20, створка над порогом 12. Для системы 70 мм порог уточните у поставщика; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'threshold' AND x.active = 1)
WHERE s.code = 'GRAIN-PRESTIGE-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'threshold' AND a.sku = 'СПА-3675');

-- GRAIN-LIDER-DOOR
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'frame', 'S-552.08', 'Рама дверная 58 Grain-Lider', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 8), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 47, 65: высота 72, до фальца 52; армирование 337; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'frame' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'frame' AND a.sku = 'S-552.08');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'sash', 'S-552.09', 'Створка дверная 58 Grain-Lider (Т, наружу, паз 9)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 8), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 47, 65: высота 107; армирование 655; дорнмасс 35; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'sash' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'sash' AND a.sku = 'S-552.09');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'mullion', 'S-552.02', 'Импост 58 Grain-Lider', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 8), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 47, 53: высота 82; армирование 203.2; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'mullion' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'mullion' AND a.sku = 'S-552.02');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.07', 'Штапик S-552.07 (под стекло 4 / 5)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 4, 5, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 4 мм, с 254 — 5 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.07');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.06', 'Штапик S-552.06 (под СП 24 / 26)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 24, 26, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 24 мм, с 254 — 26 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.06');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.10', 'Штапик S-552.10 (под СП 24 / 26, фигурный)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 24, 26, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 24 мм, с 254 — 26 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.10');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.05', 'Штапик S-552.05 (под СП 32 / 34)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 32, 34, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 32 мм, с 254 — 34 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.05');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.11', 'Штапик S-552.11 (под СП 32 / 34, фигурный)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 32, 34, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 32 мм, с 254 — 34 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.11');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'seal_contour', '228', 'Уплотнитель притвора 228 (рама + створка)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 5), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 300), NULL, 'Каталог Grain 2024, стр. 83; также Schlegel 6946; протянутый — SV-501 / SE-501; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'seal_contour' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'seal_contour' AND a.sku = '228');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'seal_glass', '255', 'Уплотнитель остекления 255 (4 мм)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 5), NULL, NULL, 4, o.weight_kg_m, COALESCE(o.pack_qty, 300), NULL, 'Каталог Grain 2024, стр. 83; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'seal_glass' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'seal_glass' AND a.sku = '255');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'seal_glass', '254', 'Уплотнитель остекления 254 (2 мм)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 5), NULL, NULL, 2, o.weight_kg_m, COALESCE(o.pack_qty, 300), NULL, 'Каталог Grain 2024, стр. 83; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'seal_glass' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'seal_glass' AND a.sku = '254');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'threshold', 'СПА-3675', 'Порог алюминиевый СПА-3675 (20 мм)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 5), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 60, 66: высота 20, створка над порогом 12; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'threshold' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'threshold' AND a.sku = 'СПА-3675');

-- GRAIN-LIDER-DOOR-Z
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'frame', 'S-552.08', 'Рама дверная 58 Grain-Lider', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 8), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 47, 65: высота 72, до фальца 52; армирование 337; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'frame' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR-Z'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'frame' AND a.sku = 'S-552.08');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'sash', 'S-552.09Z', 'Створка дверная 58 Grain-Lider (Z, внутрь, паз 13)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 8), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 47: высота 87 + наплав 20; армирование 655. Геометрия узла принята как у створки Т — проверьте; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'sash' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR-Z'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'sash' AND a.sku = 'S-552.09Z');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'mullion', 'S-552.02', 'Импост 58 Grain-Lider', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 8), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 47, 53: высота 82; армирование 203.2; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'mullion' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR-Z'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'mullion' AND a.sku = 'S-552.02');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.07', 'Штапик S-552.07 (под стекло 4 / 5)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 4, 5, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 4 мм, с 254 — 5 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR-Z'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.07');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.06', 'Штапик S-552.06 (под СП 24 / 26)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 24, 26, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 24 мм, с 254 — 26 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR-Z'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.06');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.10', 'Штапик S-552.10 (под СП 24 / 26, фигурный)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 24, 26, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 24 мм, с 254 — 26 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR-Z'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.10');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.05', 'Штапик S-552.05 (под СП 32 / 34)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 32, 34, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 32 мм, с 254 — 34 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR-Z'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.05');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'bead', 'S-552.11', 'Штапик S-552.11 (под СП 32 / 34, фигурный)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 10), 32, 34, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 35, 68, 83: с уплотнителем 255 — 32 мм, с 254 — 34 мм; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'bead' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR-Z'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'bead' AND a.sku = 'S-552.11');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'seal_contour', '228', 'Уплотнитель притвора 228 (рама + створка)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 5), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 300), NULL, 'Каталог Grain 2024, стр. 83; также Schlegel 6946; протянутый — SV-501 / SE-501; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'seal_contour' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR-Z'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'seal_contour' AND a.sku = '228');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'seal_glass', '255', 'Уплотнитель остекления 255 (4 мм)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 5), NULL, NULL, 4, o.weight_kg_m, COALESCE(o.pack_qty, 300), NULL, 'Каталог Grain 2024, стр. 83; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'seal_glass' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR-Z'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'seal_glass' AND a.sku = '255');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'seal_glass', '254', 'Уплотнитель остекления 254 (2 мм)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 5), NULL, NULL, 2, o.weight_kg_m, COALESCE(o.pack_qty, 300), NULL, 'Каталог Grain 2024, стр. 83; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'seal_glass' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR-Z'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'seal_glass' AND a.sku = '254');
INSERT INTO pw_articles (system_id, supplier_id, role, sku, name, unit, price, currency, waste_pct, glass_from, glass_to, thickness_mm, weight_kg_m, pack_qty, whip_len, note, active)
SELECT s.id, @sup, 'threshold', 'СПА-3675', 'Порог алюминиевый СПА-3675 (20 мм)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), COALESCE(o.waste_pct, 5), NULL, NULL, NULL, o.weight_kg_m, COALESCE(o.pack_qty, 6.5), 6500, 'Каталог Grain 2024, стр. 60, 66: высота 20, створка над порогом 12; цена — ориентир по аналогу ПРОПЛЕКС, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x JOIN pw_systems xs ON xs.id = x.system_id WHERE xs.code = 'OUTDOOR-116' AND x.role = 'threshold' AND x.active = 1)
WHERE s.code = 'GRAIN-LIDER-DOOR-Z'
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.role = 'threshold' AND a.sku = 'СПА-3675');

-- ---------- Штапик × уплотнитель остекления → толщина заполнения (стр. 35, 68, 83) ----------
-- Сначала пары с уплотнителем 255 (4 мм), затем с 254 (2 мм); фигурные штапики S-552.10 / S-552.11 — после прямых.
INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 24, 24, 'Техкаталог Grain 2024', 1, 10
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'S-570.04')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '255')
WHERE s.code IN ('GRAIN-PRESTIGE', 'GRAIN-PRESTIGE-DOOR')
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);
INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 32, 32, 'Техкаталог Grain 2024', 1, 12
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'S-552.06')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '255')
WHERE s.code IN ('GRAIN-PRESTIGE', 'GRAIN-PRESTIGE-DOOR')
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);
INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 40, 40, 'Техкаталог Grain 2024', 1, 14
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'S-552.05')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '255')
WHERE s.code IN ('GRAIN-PRESTIGE', 'GRAIN-PRESTIGE-DOOR')
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);
INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 32, 32, 'Техкаталог Grain 2024', 1, 56
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'S-552.10')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '255')
WHERE s.code IN ('GRAIN-PRESTIGE', 'GRAIN-PRESTIGE-DOOR')
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);
INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 40, 40, 'Техкаталог Grain 2024', 1, 58
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'S-552.11')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '255')
WHERE s.code IN ('GRAIN-PRESTIGE', 'GRAIN-PRESTIGE-DOOR')
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);
INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 26, 26, 'Техкаталог Grain 2024', 1, 30
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'S-570.04')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '254')
WHERE s.code IN ('GRAIN-PRESTIGE', 'GRAIN-PRESTIGE-DOOR')
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);
INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 34, 34, 'Техкаталог Grain 2024', 1, 32
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'S-552.06')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '254')
WHERE s.code IN ('GRAIN-PRESTIGE', 'GRAIN-PRESTIGE-DOOR')
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);
INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 42, 42, 'Техкаталог Grain 2024', 1, 34
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'S-552.05')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '254')
WHERE s.code IN ('GRAIN-PRESTIGE', 'GRAIN-PRESTIGE-DOOR')
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);
INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 34, 34, 'Техкаталог Grain 2024', 1, 76
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'S-552.10')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '254')
WHERE s.code IN ('GRAIN-PRESTIGE', 'GRAIN-PRESTIGE-DOOR')
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);
INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 42, 42, 'Техкаталог Grain 2024', 1, 78
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'S-552.11')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '254')
WHERE s.code IN ('GRAIN-PRESTIGE', 'GRAIN-PRESTIGE-DOOR')
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);
INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 4, 4, 'Техкаталог Grain 2024', 1, 10
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'S-552.07')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '255')
WHERE s.code IN ('GRAIN-LIDER', 'GRAIN-LIDER-WIDE', 'GRAIN-LIDER-DOOR', 'GRAIN-LIDER-DOOR-Z')
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);
INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 24, 24, 'Техкаталог Grain 2024', 1, 12
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'S-552.06')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '255')
WHERE s.code IN ('GRAIN-LIDER', 'GRAIN-LIDER-WIDE', 'GRAIN-LIDER-DOOR', 'GRAIN-LIDER-DOOR-Z')
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);
INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 32, 32, 'Техкаталог Grain 2024', 1, 14
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'S-552.05')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '255')
WHERE s.code IN ('GRAIN-LIDER', 'GRAIN-LIDER-WIDE', 'GRAIN-LIDER-DOOR', 'GRAIN-LIDER-DOOR-Z')
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);
INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 24, 24, 'Техкаталог Grain 2024', 1, 56
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'S-552.10')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '255')
WHERE s.code IN ('GRAIN-LIDER', 'GRAIN-LIDER-WIDE', 'GRAIN-LIDER-DOOR', 'GRAIN-LIDER-DOOR-Z')
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);
INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 32, 32, 'Техкаталог Grain 2024', 1, 58
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'S-552.11')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '255')
WHERE s.code IN ('GRAIN-LIDER', 'GRAIN-LIDER-WIDE', 'GRAIN-LIDER-DOOR', 'GRAIN-LIDER-DOOR-Z')
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);
INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 5, 5, 'Техкаталог Grain 2024', 1, 30
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'S-552.07')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '254')
WHERE s.code IN ('GRAIN-LIDER', 'GRAIN-LIDER-WIDE', 'GRAIN-LIDER-DOOR', 'GRAIN-LIDER-DOOR-Z')
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);
INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 26, 26, 'Техкаталог Grain 2024', 1, 32
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'S-552.06')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '254')
WHERE s.code IN ('GRAIN-LIDER', 'GRAIN-LIDER-WIDE', 'GRAIN-LIDER-DOOR', 'GRAIN-LIDER-DOOR-Z')
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);
INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 34, 34, 'Техкаталог Grain 2024', 1, 34
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'S-552.05')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '254')
WHERE s.code IN ('GRAIN-LIDER', 'GRAIN-LIDER-WIDE', 'GRAIN-LIDER-DOOR', 'GRAIN-LIDER-DOOR-Z')
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);
INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 26, 26, 'Техкаталог Grain 2024', 1, 76
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'S-552.10')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '254')
WHERE s.code IN ('GRAIN-LIDER', 'GRAIN-LIDER-WIDE', 'GRAIN-LIDER-DOOR', 'GRAIN-LIDER-DOOR-Z')
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);
INSERT INTO pw_bead_fit (system_id, bead_id, seal_id, glass_from, glass_to, note, active, sort)
SELECT s.id, b.id, g.id, 34, 34, 'Техкаталог Grain 2024', 1, 78
FROM pw_systems s
JOIN pw_articles b ON b.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'bead' AND x.sku = 'S-552.11')
JOIN pw_articles g ON g.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id = s.id AND x.role = 'seal_glass' AND x.sku = '254')
WHERE s.code IN ('GRAIN-LIDER', 'GRAIN-LIDER-WIDE', 'GRAIN-LIDER-DOOR', 'GRAIN-LIDER-DOOR-Z')
  AND NOT EXISTS (SELECT 1 FROM pw_bead_fit f WHERE f.system_id = s.id AND f.bead_id = b.id AND f.seal_id = g.id);

-- ---------- Армирование: новые сечения каталога Grain (стр. 81–82, 185) ----------
-- 207 (П 31,5×25: 1,5 и 2,0 мм), 203 (труба 30×20) уже есть в каталоге армирования — к ним только добавляются профили Grain.
-- Цена новых сечений — ориентир по массе (≈ 700 ₸/кг), проверьте.
INSERT INTO pw_reinf_catalog (code, sku, shape, dims, thickness_mm, weight_kg_m, j_cm4, price, currency, supplier_id, whip_len, note, active)
SELECT '207.2 усил.', '207.2 усил.', 'U', '23×31,5×25', 2.0, 1.35, 2.83, 1010, 'KZT', @sup, 6000, 'П 31,5×25×2 с отгибом 18 мм (усиленный): створки. Каталог Grain 2024, стр. 81–82, 185; цена — ориентир по массе, проверьте', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_reinf_catalog WHERE sku = '207.2 усил.');
INSERT INTO pw_reinf_catalog (code, sku, shape, dims, thickness_mm, weight_kg_m, j_cm4, price, currency, supplier_id, whip_len, note, active)
SELECT 'G570', 'G570', 'U', '23×33,8×23', 2.0, 1.2, 2.2, 890, 'KZT', @sup, 6000, 'П 33,8×23×2. К профилям не привязано — применение уточните. Каталог Grain 2024, стр. 81–82, 185; цена — ориентир по массе, проверьте', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_reinf_catalog WHERE sku = 'G570');
INSERT INTO pw_reinf_catalog (code, sku, shape, dims, thickness_mm, weight_kg_m, j_cm4, price, currency, supplier_id, whip_len, note, active)
SELECT '604 Grain', '604', 'box', '38×20×38×20', 2.0, 1.52, 3.6, 1010, 'KZT', @sup, 6000, 'Труба 38×20×2: импост S-570.02.04, расширитель 60 мм S-570.20. Каталог Grain 2024, стр. 81–82, 185; цена — ориентир по массе, проверьте', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_reinf_catalog WHERE sku = '604');
INSERT INTO pw_reinf_catalog (code, sku, shape, dims, thickness_mm, weight_kg_m, j_cm4, price, currency, supplier_id, whip_len, note, active)
SELECT '604.2 усил.', '604.2', 'box', '38×20×38×20', 2.0, 1.9, 4.19, 1330, 'KZT', @sup, 6000, 'Труба 38×20×2 с двойной стенкой (усиленная): импост S-570.02.04. Каталог Grain 2024, стр. 81–82, 185; цена — ориентир по массе, проверьте', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_reinf_catalog WHERE sku = '604.2');
INSERT INTO pw_reinf_catalog (code, sku, shape, dims, thickness_mm, weight_kg_m, j_cm4, price, currency, supplier_id, whip_len, note, active)
SELECT 'V593', 'V593', 'U', '28,5×37,7×28,5', 2.0, 1.49, 5.8, 1040, 'KZT', @sup, 6000, '37,7×28,5×2: импост S-570.02.04. Каталог Grain 2024, стр. 81–82, 185; цена — ориентир по массе, проверьте', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_reinf_catalog WHERE sku = 'V593');
INSERT INTO pw_reinf_catalog (code, sku, shape, dims, thickness_mm, weight_kg_m, j_cm4, price, currency, supplier_id, whip_len, note, active)
SELECT '337.2', '337.2', 'box', '32×25×32×25', 2.0, 1.66, 3.01, 1160, 'KZT', @sup, 6000, 'Труба 32×25×2 (в Lider — 337, 32,5×25,5): рамы дверные, рама S-570.01. Каталог Grain 2024, стр. 81–82, 185; цена — ориентир по массе, проверьте', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_reinf_catalog WHERE sku = '337.2');
INSERT INTO pw_reinf_catalog (code, sku, shape, dims, thickness_mm, weight_kg_m, j_cm4, price, currency, supplier_id, whip_len, note, active)
SELECT '655.2', '655.2', 'box', '40×40×40×40', 2.0, 2.187, 7.2, 1310, 'KZT', @sup, 6000, 'Труба 40×40×2: створки дверные, угловой соединитель 90°, расширитель 120 мм. Каталог Grain 2024, стр. 81–82, 185; цена — ориентир по массе, проверьте', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_reinf_catalog WHERE sku = '655.2');
INSERT INTO pw_reinf_catalog (code, sku, shape, dims, thickness_mm, weight_kg_m, j_cm4, price, currency, supplier_id, whip_len, note, active)
SELECT '643', '643', NULL, 'Ø33', 2.0, 1.53, 2.96, 1070, 'KZT', @sup, 6000, 'Труба Ø33×2: угловой соединитель с переходником S-570.23 / S-552.23. Каталог Grain 2024, стр. 81–82, 185; цена — ориентир по массе, проверьте', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_reinf_catalog WHERE sku = '643');
INSERT INTO pw_reinf_catalog (code, sku, shape, dims, thickness_mm, weight_kg_m, j_cm4, price, currency, supplier_id, whip_len, note, active)
SELECT '602', '602', 'box', '38×15×38×15', 1.5, 1.18, 2.45, 830, 'KZT', @sup, 6000, 'Труба 38×15×1,5. К профилям не привязано — применение уточните. Каталог Grain 2024, стр. 81–82, 185; цена — ориентир по массе, проверьте', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_reinf_catalog WHERE sku = '602');
INSERT INTO pw_reinf_catalog (code, sku, shape, dims, thickness_mm, weight_kg_m, j_cm4, price, currency, supplier_id, whip_len, note, active)
SELECT '606', '606', 'box', '30×15×30×15', 1.5, 0.99, 1.4, 690, 'KZT', @sup, 6000, 'Труба 30×15×1,5: расширители 30 мм S-570.21 / S-552.21. Каталог Grain 2024, стр. 81–82, 185; цена — ориентир по массе, проверьте', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_reinf_catalog WHERE sku = '606');
INSERT INTO pw_reinf_catalog (code, sku, shape, dims, thickness_mm, weight_kg_m, j_cm4, price, currency, supplier_id, whip_len, note, active)
SELECT '219', '219', 'box', '40×30×40×30', 2.0, 2.07, 4.5, 1450, 'KZT', @sup, 6000, 'Труба 40×30×2: расширитель 60 мм S-552.20. Каталог Grain 2024, стр. 81–82, 185; цена — ориентир по массе, проверьте', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_reinf_catalog WHERE sku = '219');
INSERT INTO pw_reinf_catalog (code, sku, shape, dims, thickness_mm, weight_kg_m, j_cm4, price, currency, supplier_id, whip_len, note, active)
SELECT '208 Grain', '208', 'C', '20×13×80×13×20', 2.0, 1.91, 20.63, 1340, 'KZT', @sup, 6000, 'С 80×13×2: статический соединитель S-570.26 / S-552.26. Каталог Grain 2024, стр. 81–82, 185; цена — ориентир по массе, проверьте', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_reinf_catalog WHERE sku = '208');

-- К каким профилям Grain подходит (список общий для всех толщин артикула; свои привязки фирмы сохраняются — id только добавляются)
UPDATE pw_reinf_catalog c
SET c.fit_profiles = NULLIF(TRIM(BOTH ',' FROM CONCAT_WS(',', NULLIF(c.fit_profiles, ''),
  (SELECT GROUP_CONCAT(p.id ORDER BY p.id) FROM pw_articles p JOIN pw_systems s ON s.id = p.system_id
   WHERE s.brand = 'Grain' AND ((p.role = 'frame' AND p.sku = 'S-570.01') OR (p.role = 'frame' AND p.sku = 'S-552.01') OR (p.role = 'frame' AND p.sku = 'S-552.04') OR (p.role = 'sash' AND p.sku = 'S-570.03') OR (p.role = 'sash' AND p.sku = 'S-552.03.13')) AND NOT FIND_IN_SET(p.id, COALESCE(c.fit_profiles, ''))))), '')
WHERE c.code = '207';
UPDATE pw_reinf_catalog c
SET c.fit_profiles = NULLIF(TRIM(BOTH ',' FROM CONCAT_WS(',', NULLIF(c.fit_profiles, ''),
  (SELECT GROUP_CONCAT(p.id ORDER BY p.id) FROM pw_articles p JOIN pw_systems s ON s.id = p.system_id
   WHERE s.brand = 'Grain' AND ((p.role = 'sash' AND p.sku = 'S-570.03') OR (p.role = 'sash' AND p.sku = 'S-552.03.13')) AND NOT FIND_IN_SET(p.id, COALESCE(c.fit_profiles, ''))))), '')
WHERE c.code = '207.2 усил.';
UPDATE pw_reinf_catalog c
SET c.fit_profiles = NULLIF(TRIM(BOTH ',' FROM CONCAT_WS(',', NULLIF(c.fit_profiles, ''),
  (SELECT GROUP_CONCAT(p.id ORDER BY p.id) FROM pw_articles p JOIN pw_systems s ON s.id = p.system_id
   WHERE s.brand = 'Grain' AND ((p.role = 'mullion' AND p.sku = 'S-570.02') OR (p.role = 'mullion' AND p.sku = 'S-552.02')) AND NOT FIND_IN_SET(p.id, COALESCE(c.fit_profiles, ''))))), '')
WHERE c.code = '203';
UPDATE pw_reinf_catalog c
SET c.fit_profiles = NULLIF(TRIM(BOTH ',' FROM CONCAT_WS(',', NULLIF(c.fit_profiles, ''),
  (SELECT GROUP_CONCAT(p.id ORDER BY p.id) FROM pw_articles p JOIN pw_systems s ON s.id = p.system_id
   WHERE s.brand = 'Grain' AND ((p.role = 'mullion' AND p.sku = 'S-570.02.04')) AND NOT FIND_IN_SET(p.id, COALESCE(c.fit_profiles, ''))))), '')
WHERE c.code = '604 Grain';
UPDATE pw_reinf_catalog c
SET c.fit_profiles = NULLIF(TRIM(BOTH ',' FROM CONCAT_WS(',', NULLIF(c.fit_profiles, ''),
  (SELECT GROUP_CONCAT(p.id ORDER BY p.id) FROM pw_articles p JOIN pw_systems s ON s.id = p.system_id
   WHERE s.brand = 'Grain' AND ((p.role = 'mullion' AND p.sku = 'S-570.02.04')) AND NOT FIND_IN_SET(p.id, COALESCE(c.fit_profiles, ''))))), '')
WHERE c.code = '604.2 усил.';
UPDATE pw_reinf_catalog c
SET c.fit_profiles = NULLIF(TRIM(BOTH ',' FROM CONCAT_WS(',', NULLIF(c.fit_profiles, ''),
  (SELECT GROUP_CONCAT(p.id ORDER BY p.id) FROM pw_articles p JOIN pw_systems s ON s.id = p.system_id
   WHERE s.brand = 'Grain' AND ((p.role = 'mullion' AND p.sku = 'S-570.02.04')) AND NOT FIND_IN_SET(p.id, COALESCE(c.fit_profiles, ''))))), '')
WHERE c.code = 'V593';
UPDATE pw_reinf_catalog c
SET c.fit_profiles = NULLIF(TRIM(BOTH ',' FROM CONCAT_WS(',', NULLIF(c.fit_profiles, ''),
  (SELECT GROUP_CONCAT(p.id ORDER BY p.id) FROM pw_articles p JOIN pw_systems s ON s.id = p.system_id
   WHERE s.brand = 'Grain' AND ((p.role = 'frame' AND p.sku = 'S-570.08') OR (p.role = 'frame' AND p.sku = 'S-552.08') OR (p.role = 'frame' AND p.sku = 'S-570.01')) AND NOT FIND_IN_SET(p.id, COALESCE(c.fit_profiles, ''))))), '')
WHERE c.code = '337.2';
UPDATE pw_reinf_catalog c
SET c.fit_profiles = NULLIF(TRIM(BOTH ',' FROM CONCAT_WS(',', NULLIF(c.fit_profiles, ''),
  (SELECT GROUP_CONCAT(p.id ORDER BY p.id) FROM pw_articles p JOIN pw_systems s ON s.id = p.system_id
   WHERE s.brand = 'Grain' AND ((p.role = 'sash' AND p.sku = 'S-570.09') OR (p.role = 'sash' AND p.sku = 'S-552.09') OR (p.role = 'sash' AND p.sku = 'S-552.09Z')) AND NOT FIND_IN_SET(p.id, COALESCE(c.fit_profiles, ''))))), '')
WHERE c.code = '655.2';

-- Армирование в системах Grain: все действующие толщины подходящих сечений (как делает программа при правке каталога армирования)
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, thickness_mm, shape, dims,
                         weight_kg_m, j_cm4, whip_len, fit_ids, reinf_cat_id, pack_qty, active)
SELECT p.system_id, c.supplier_id, CONCAT('reinf_', p.role), 'Армирование (металл)', c.sku,
       CONCAT(c.code, ' · ', CASE c.shape WHEN 'U' THEN 'П' WHEN 'box' THEN 'труба' WHEN 'C' THEN 'С' WHEN 'L' THEN 'уголок' ELSE '' END,
              ' ', c.dims, ' · ', REPLACE(FORMAT(c.thickness_mm, 1), '.', ','), ' мм'),
       'м', c.price, c.currency, 5, c.thickness_mm, c.shape, c.dims, c.weight_kg_m, c.j_cm4, c.whip_len, c.fit_profiles, c.id, 6, 1
FROM pw_articles p
JOIN pw_systems s ON s.id = p.system_id AND s.brand = 'Grain'
JOIN pw_reinf_catalog c ON c.active = 1 AND FIND_IN_SET(p.id, c.fit_profiles)
WHERE p.role IN ('frame', 'sash', 'mullion') AND p.active = 1
  AND p.id = (SELECT MIN(f.id) FROM pw_articles f WHERE f.system_id = p.system_id AND f.role = p.role AND f.active = 1)
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = p.system_id AND a.role = CONCAT('reinf_', p.role) AND a.reinf_cat_id = c.id)
ORDER BY p.system_id, p.role, c.thickness_mm, c.id;

-- ---------- Штульп (стр. 32, 67, 71): свой у каждой системы, армирование 203.2 (30×20×2), металл короче на 15 мм ----------
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, dims, fit_brand, reinf_id, reinf_off, conn_kind, whip_len, note, active)
SELECT s.id, @sup, 'addon', 'Доборные элементы', 'S-570.28', 'Штульп 70 Grain-Prestige', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), 5, '64x30', 'Grain',
       (SELECT MIN(r.id) FROM pw_articles r JOIN pw_reinf_catalog rc ON rc.id = r.reinf_cat_id WHERE r.system_id = s.id AND r.role = 'reinf_mullion' AND rc.code = '203' AND r.thickness_mm = 2.00 AND r.active = 1),
       8, 'shtulp', 6500, 'Каталог Grain 2024, стр. 32: лицо 64 мм, зазор между створками 8 мм, армирование 203.2; цена — ориентир, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id IS NULL AND x.conn_kind = 'shtulp' AND x.active = 1)
WHERE s.code IN ('GRAIN-PRESTIGE', 'GRAIN-PRESTIGE-DOOR')
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.conn_kind = 'shtulp' AND a.sku = 'S-570.28');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, dims, fit_brand, reinf_id, reinf_off, conn_kind, whip_len, note, active)
SELECT s.id, @sup, 'addon', 'Доборные элементы', 'S-552.28', 'Штульп 58 Grain-Lider, паз 13', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), 5, '65x30', 'Grain',
       (SELECT MIN(r.id) FROM pw_articles r JOIN pw_reinf_catalog rc ON rc.id = r.reinf_cat_id WHERE r.system_id = s.id AND r.role = 'reinf_mullion' AND rc.code = '203' AND r.thickness_mm = 2.00 AND r.active = 1),
       8, 'shtulp', 6500, 'Каталог Grain 2024, стр. 67, 71: лицо 65 мм, зазор между створками 8 мм, армирование 203.2; цена — ориентир, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id IS NULL AND x.conn_kind = 'shtulp' AND x.active = 1)
WHERE s.code IN ('GRAIN-LIDER', 'GRAIN-LIDER-WIDE', 'GRAIN-LIDER-DOOR-Z')
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.conn_kind = 'shtulp' AND a.sku = 'S-552.28');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, dims, fit_brand, reinf_id, reinf_off, conn_kind, whip_len, note, active)
SELECT s.id, @sup, 'addon', 'Доборные элементы', 'S-552.25', 'Штульп 58 Grain-Lider, паз 9', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), 5, '65x30', 'Grain',
       (SELECT MIN(r.id) FROM pw_articles r JOIN pw_reinf_catalog rc ON rc.id = r.reinf_cat_id WHERE r.system_id = s.id AND r.role = 'reinf_mullion' AND rc.code = '203' AND r.thickness_mm = 2.00 AND r.active = 1),
       8, 'shtulp', 6500, 'Каталог Grain 2024, стр. 67, 71: лицо 65 мм, зазор между створками 8 мм, армирование 203.2; цена — ориентир, проверьте', 1
FROM pw_systems s
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id IS NULL AND x.conn_kind = 'shtulp' AND x.active = 1)
WHERE s.code IN ('GRAIN-LIDER-DOOR')
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.conn_kind = 'shtulp' AND a.sku = 'S-552.25');

-- ---------- Доборы и соединители Grain (стр. 17–18, 36–39, 48–49, 72–74) ----------
-- Общие артикулы с привязкой к бренду и глубине (в конструкторе видны только у систем Grain этой глубины).
-- Цена — с общего добора того же вида (ориентир). Размеры лица соединителей — как у аналогов ПРОПЛЕКС, проверьте по каталогу.
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, fit_brand, fit_depth, reinf_id, reinf_off, addon_size, conn_kind,
                         conn_face_in, conn_face_out, conn_depth_diff, conn_width, conn_engage, conn_axis, pack_qty, whip_len, note, active)
SELECT NULL, @sup, 'addon', 'Доборные элементы', 'S-570.16', 'Grain Соединитель 70', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), 5, 'Grain', 70, NULL, NULL, 4, 'strip',
       6, 6, 20, 26, 11, NULL, 6.5, 6500, 'Каталог Grain 2024, стр. 17, 36: соединитель 70×4 мм; цена — ориентир, проверьте', 1
FROM (SELECT 1 AS one) d
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id IS NULL AND x.role = 'addon' AND x.sku = 'СП-60')
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'addon' AND a.fit_brand = 'Grain' AND a.sku = 'S-570.16');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, fit_brand, fit_depth, reinf_id, reinf_off, addon_size, conn_kind,
                         conn_face_in, conn_face_out, conn_depth_diff, conn_width, conn_engage, conn_axis, pack_qty, whip_len, note, active)
SELECT NULL, @sup, 'addon', 'Доборные элементы', 'S-570.26', 'Grain Соединитель статический 70', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), 5, 'Grain', 70, NULL, NULL, 20, 'h',
       48, 48, 20, 48, 14, NULL, 6.5, 6500, 'Каталог Grain 2024, стр. 17, 37: ширина 20 мм; армирование 208 (С 80×13×2) — в каталоге армирования; цена — ориентир, проверьте', 1
FROM (SELECT 1 AS one) d
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id IS NULL AND x.role = 'addon' AND x.sku = 'СП-Н')
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'addon' AND a.fit_brand = 'Grain' AND a.sku = 'S-570.26');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, fit_brand, fit_depth, reinf_id, reinf_off, addon_size, conn_kind,
                         conn_face_in, conn_face_out, conn_depth_diff, conn_width, conn_engage, conn_axis, pack_qty, whip_len, note, active)
SELECT NULL, @sup, 'addon', 'Доборные элементы', 'S-570.23', 'Grain Соединитель угловой с переходником 70 (90–210°)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), 5, 'Grain', 70, NULL, NULL, 68, 'bay',
       68, 68, 0, 68, 0, 39, 6.5, 6500, 'Каталог Grain 2024, стр. 17, 38: труба Ø68, угол 90–210°; ставится с адаптером S-570.24; армирование 643 (Ø33×2) — в каталоге армирования; цена — ориентир, проверьте', 1
FROM (SELECT 1 AS one) d
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id IS NULL AND x.role = 'addon' AND x.sku = 'ЭРК-ПОВ')
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'addon' AND a.fit_brand = 'Grain' AND a.sku = 'S-570.23');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, fit_brand, fit_depth, reinf_id, reinf_off, addon_size, conn_kind,
                         conn_face_in, conn_face_out, conn_depth_diff, conn_width, conn_engage, conn_axis, pack_qty, whip_len, note, active)
SELECT NULL, @sup, 'addon', 'Доборные элементы', 'S-570.24', 'Grain Адаптер углового соединителя 70', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), 5, 'Grain', 70, NULL, NULL, 0, 'adapter',
       NULL, NULL, NULL, NULL, NULL, NULL, 6.5, 6500, 'Каталог Grain 2024, стр. 17, 38: к соединителю S-570.23, с двух сторон; цена — ориентир, проверьте', 1
FROM (SELECT 1 AS one) d
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id IS NULL AND x.role = 'addon' AND x.sku = 'АД-ЭРК')
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'addon' AND a.fit_brand = 'Grain' AND a.sku = 'S-570.24');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, fit_brand, fit_depth, reinf_id, reinf_off, addon_size, conn_kind,
                         conn_face_in, conn_face_out, conn_depth_diff, conn_width, conn_engage, conn_axis, pack_qty, whip_len, note, active)
SELECT NULL, @sup, 'addon', 'Доборные элементы', 'S-570.22', 'Grain Соединитель угловой 90° 70', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), 5, 'Grain', 70, (SELECT MIN(r.id) FROM pw_articles r JOIN pw_reinf_catalog rc ON rc.id = r.reinf_cat_id JOIN pw_systems rs ON rs.id = r.system_id WHERE rs.code = 'GRAIN-PRESTIGE-DOOR' AND r.role = 'reinf_sash' AND rc.code = '655.2' AND r.active = 1), 20, 85, 'corner',
       85, 85, 0, 85, 0, 42.5, 6.5, 6500, 'Каталог Grain 2024, стр. 17, 39: сторона 85 мм; армирование 655 (40×40×2); цена — ориентир, проверьте', 1
FROM (SELECT 1 AS one) d
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id IS NULL AND x.role = 'addon' AND x.sku = 'ЭРК-90')
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'addon' AND a.fit_brand = 'Grain' AND a.sku = 'S-570.22');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, fit_brand, fit_depth, reinf_id, reinf_off, addon_size, conn_kind,
                         conn_face_in, conn_face_out, conn_depth_diff, conn_width, conn_engage, conn_axis, pack_qty, whip_len, note, active)
SELECT NULL, @sup, 'addon', 'Доборные элементы', 'S-570.21', 'Grain Расширитель 30 мм (70)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), 5, 'Grain', 70, NULL, NULL, 30, NULL,
       NULL, NULL, NULL, NULL, NULL, NULL, 6.5, 6500, 'Каталог Grain 2024, стр. 18: армирование 606 (30×15×1,5) — в каталоге армирования; цена — ориентир, проверьте', 1
FROM (SELECT 1 AS one) d
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id IS NULL AND x.role = 'addon' AND x.sku = 'РШ-40')
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'addon' AND a.fit_brand = 'Grain' AND a.sku = 'S-570.21');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, fit_brand, fit_depth, reinf_id, reinf_off, addon_size, conn_kind,
                         conn_face_in, conn_face_out, conn_depth_diff, conn_width, conn_engage, conn_axis, pack_qty, whip_len, note, active)
SELECT NULL, @sup, 'addon', 'Доборные элементы', 'S-570.20', 'Grain Расширитель 60 мм (70)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), 5, 'Grain', 70, NULL, NULL, 60, NULL,
       NULL, NULL, NULL, NULL, NULL, NULL, 6.5, 6500, 'Каталог Grain 2024, стр. 18: армирование 604 (38×20×2) — в каталоге армирования; цена — ориентир, проверьте', 1
FROM (SELECT 1 AS one) d
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id IS NULL AND x.role = 'addon' AND x.sku = 'РШ-60')
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'addon' AND a.fit_brand = 'Grain' AND a.sku = 'S-570.20');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, fit_brand, fit_depth, reinf_id, reinf_off, addon_size, conn_kind,
                         conn_face_in, conn_face_out, conn_depth_diff, conn_width, conn_engage, conn_axis, pack_qty, whip_len, note, active)
SELECT NULL, @sup, 'addon', 'Доборные элементы', 'KBE 363', 'Grain Расширитель 120 мм (70, KBE 363)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), 5, 'Grain', 70, (SELECT MIN(r.id) FROM pw_articles r JOIN pw_reinf_catalog rc ON rc.id = r.reinf_cat_id JOIN pw_systems rs ON rs.id = r.system_id WHERE rs.code = 'GRAIN-PRESTIGE-DOOR' AND r.role = 'reinf_sash' AND rc.code = '655.2' AND r.active = 1), 20, 120, NULL,
       NULL, NULL, NULL, NULL, NULL, NULL, 6.5, 6500, 'Каталог Grain 2024, стр. 18: армирование 655 (40×40×2); цена — ориентир, проверьте', 1
FROM (SELECT 1 AS one) d
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id IS NULL AND x.role = 'addon' AND x.sku = 'РШ-100')
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'addon' AND a.fit_brand = 'Grain' AND a.sku = 'KBE 363');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, fit_brand, fit_depth, reinf_id, reinf_off, addon_size, conn_kind,
                         conn_face_in, conn_face_out, conn_depth_diff, conn_width, conn_engage, conn_axis, pack_qty, whip_len, note, active)
SELECT NULL, @sup, 'addon', 'Доборные элементы', 'S-570.19', 'Grain Подставочный профиль 30 мм (70)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), 5, 'Grain', 70, NULL, NULL, 30, NULL,
       NULL, NULL, NULL, NULL, NULL, NULL, 6.5, 6500, 'Каталог Grain 2024, стр. 18; цена — ориентир, проверьте', 1
FROM (SELECT 1 AS one) d
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id IS NULL AND x.role = 'addon' AND x.sku = 'ПСТ-30')
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'addon' AND a.fit_brand = 'Grain' AND a.sku = 'S-570.19');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, fit_brand, fit_depth, reinf_id, reinf_off, addon_size, conn_kind,
                         conn_face_in, conn_face_out, conn_depth_diff, conn_width, conn_engage, conn_axis, pack_qty, whip_len, note, active)
SELECT NULL, @sup, 'addon', 'Доборные элементы', 'S-552.16', 'Grain Соединитель 58', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), 5, 'Grain', 58, NULL, NULL, 4, 'strip',
       6, 6, 20, 26, 11, NULL, 6.5, 6500, 'Каталог Grain 2024, стр. 48, 72: соединитель; цена — ориентир, проверьте', 1
FROM (SELECT 1 AS one) d
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id IS NULL AND x.role = 'addon' AND x.sku = 'СП-60')
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'addon' AND a.fit_brand = 'Grain' AND a.sku = 'S-552.16');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, fit_brand, fit_depth, reinf_id, reinf_off, addon_size, conn_kind,
                         conn_face_in, conn_face_out, conn_depth_diff, conn_width, conn_engage, conn_axis, pack_qty, whip_len, note, active)
SELECT NULL, @sup, 'addon', 'Доборные элементы', 'S-552.26', 'Grain Соединитель статический 58', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), 5, 'Grain', 58, NULL, NULL, 20, 'h',
       45, 45, 20, 45, 13.5, NULL, 6.5, 6500, 'Каталог Grain 2024, стр. 48, 72: армирование 208 (С 80×13×2) — в каталоге армирования; цена — ориентир, проверьте', 1
FROM (SELECT 1 AS one) d
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id IS NULL AND x.role = 'addon' AND x.sku = 'СП-Н')
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'addon' AND a.fit_brand = 'Grain' AND a.sku = 'S-552.26');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, fit_brand, fit_depth, reinf_id, reinf_off, addon_size, conn_kind,
                         conn_face_in, conn_face_out, conn_depth_diff, conn_width, conn_engage, conn_axis, pack_qty, whip_len, note, active)
SELECT NULL, @sup, 'addon', 'Доборные элементы', 'S-552.23', 'Grain Соединитель угловой с переходником 58 (90–260°)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), 5, 'Grain', 58, NULL, NULL, 56, 'bay',
       56, 56, 0, 56, 0, 36, 6.5, 6500, 'Каталог Grain 2024, стр. 48, 73: угол 90–260°; ставится с адаптером S-552.24; армирование 643 (Ø33×2) — в каталоге армирования; цена — ориентир, проверьте', 1
FROM (SELECT 1 AS one) d
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id IS NULL AND x.role = 'addon' AND x.sku = 'ЭРК-ПОВ')
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'addon' AND a.fit_brand = 'Grain' AND a.sku = 'S-552.23');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, fit_brand, fit_depth, reinf_id, reinf_off, addon_size, conn_kind,
                         conn_face_in, conn_face_out, conn_depth_diff, conn_width, conn_engage, conn_axis, pack_qty, whip_len, note, active)
SELECT NULL, @sup, 'addon', 'Доборные элементы', 'S-552.24', 'Grain Адаптер углового соединителя 58', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), 5, 'Grain', 58, NULL, NULL, 0, 'adapter',
       NULL, NULL, NULL, NULL, NULL, NULL, 6.5, 6500, 'Каталог Grain 2024, стр. 48, 73: к соединителю S-552.23, с двух сторон; цена — ориентир, проверьте', 1
FROM (SELECT 1 AS one) d
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id IS NULL AND x.role = 'addon' AND x.sku = 'АД-ЭРК')
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'addon' AND a.fit_brand = 'Grain' AND a.sku = 'S-552.24');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, fit_brand, fit_depth, reinf_id, reinf_off, addon_size, conn_kind,
                         conn_face_in, conn_face_out, conn_depth_diff, conn_width, conn_engage, conn_axis, pack_qty, whip_len, note, active)
SELECT NULL, @sup, 'addon', 'Доборные элементы', 'S-552.22', 'Grain Соединитель угловой 90° 58', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), 5, 'Grain', 58, (SELECT MIN(r.id) FROM pw_articles r JOIN pw_reinf_catalog rc ON rc.id = r.reinf_cat_id JOIN pw_systems rs ON rs.id = r.system_id WHERE rs.code = 'GRAIN-LIDER-DOOR' AND r.role = 'reinf_sash' AND rc.code = '655.2' AND r.active = 1), 20, 58, 'corner',
       58, 58, 0, 58, 0, 29, 6.5, 6500, 'Каталог Grain 2024, стр. 48, 74: сторона 58 мм; армирование 655 (40×40×2); цена — ориентир, проверьте', 1
FROM (SELECT 1 AS one) d
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id IS NULL AND x.role = 'addon' AND x.sku = 'ЭРК-90')
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'addon' AND a.fit_brand = 'Grain' AND a.sku = 'S-552.22');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, fit_brand, fit_depth, reinf_id, reinf_off, addon_size, conn_kind,
                         conn_face_in, conn_face_out, conn_depth_diff, conn_width, conn_engage, conn_axis, pack_qty, whip_len, note, active)
SELECT NULL, @sup, 'addon', 'Доборные элементы', 'S-552.21', 'Grain Расширитель 30 мм (58)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), 5, 'Grain', 58, NULL, NULL, 30, NULL,
       NULL, NULL, NULL, NULL, NULL, NULL, 6.5, 6500, 'Каталог Grain 2024, стр. 49: армирование 606 (30×15×1,5) — в каталоге армирования; цена — ориентир, проверьте', 1
FROM (SELECT 1 AS one) d
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id IS NULL AND x.role = 'addon' AND x.sku = 'РШ-40')
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'addon' AND a.fit_brand = 'Grain' AND a.sku = 'S-552.21');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, fit_brand, fit_depth, reinf_id, reinf_off, addon_size, conn_kind,
                         conn_face_in, conn_face_out, conn_depth_diff, conn_width, conn_engage, conn_axis, pack_qty, whip_len, note, active)
SELECT NULL, @sup, 'addon', 'Доборные элементы', 'S-552.20', 'Grain Расширитель 60 мм (58)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), 5, 'Grain', 58, NULL, NULL, 60, NULL,
       NULL, NULL, NULL, NULL, NULL, NULL, 6.5, 6500, 'Каталог Grain 2024, стр. 49: армирование 219 (40×30×2) — в каталоге армирования; цена — ориентир, проверьте', 1
FROM (SELECT 1 AS one) d
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id IS NULL AND x.role = 'addon' AND x.sku = 'РШ-60')
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'addon' AND a.fit_brand = 'Grain' AND a.sku = 'S-552.20');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, fit_brand, fit_depth, reinf_id, reinf_off, addon_size, conn_kind,
                         conn_face_in, conn_face_out, conn_depth_diff, conn_width, conn_engage, conn_axis, pack_qty, whip_len, note, active)
SELECT NULL, @sup, 'addon', 'Доборные элементы', 'S-552.18', 'Grain Подставочный профиль 18 мм (58)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), 5, 'Grain', 58, NULL, NULL, 18, NULL,
       NULL, NULL, NULL, NULL, NULL, NULL, 6.5, 6500, 'Каталог Grain 2024, стр. 49; цена — ориентир, проверьте', 1
FROM (SELECT 1 AS one) d
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id IS NULL AND x.role = 'addon' AND x.sku = 'ПСТ-30')
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'addon' AND a.fit_brand = 'Grain' AND a.sku = 'S-552.18');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, fit_brand, fit_depth, reinf_id, reinf_off, addon_size, conn_kind,
                         conn_face_in, conn_face_out, conn_depth_diff, conn_width, conn_engage, conn_axis, pack_qty, whip_len, note, active)
SELECT NULL, @sup, 'addon', 'Доборные элементы', 'S-552.19', 'Grain Подставочный профиль 28 мм (58 / 70)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), 5, 'Grain', NULL, NULL, NULL, 28, NULL,
       NULL, NULL, NULL, NULL, NULL, NULL, 6.5, 6500, 'Каталог Grain 2024, стр. 18, 49; цена — ориентир, проверьте', 1
FROM (SELECT 1 AS one) d
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id IS NULL AND x.role = 'addon' AND x.sku = 'ПСТ-30')
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'addon' AND a.fit_brand = 'Grain' AND a.sku = 'S-552.19');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, fit_brand, fit_depth, reinf_id, reinf_off, addon_size, conn_kind,
                         conn_face_in, conn_face_out, conn_depth_diff, conn_width, conn_engage, conn_axis, pack_qty, whip_len, note, active)
SELECT NULL, @sup, 'addon', 'Доборные элементы', 'S-552.27', 'Grain Подставочный профиль 30 мм (58 / 70)', 'м', COALESCE(o.price, 0), COALESCE(o.currency, 'KZT'), 5, 'Grain', NULL, NULL, NULL, 30, NULL,
       NULL, NULL, NULL, NULL, NULL, NULL, 6.5, 6500, 'Каталог Grain 2024, стр. 18, 49; цена — ориентир, проверьте', 1
FROM (SELECT 1 AS one) d
LEFT JOIN pw_articles o ON o.id = (SELECT MIN(x.id) FROM pw_articles x WHERE x.system_id IS NULL AND x.role = 'addon' AND x.sku = 'ПСТ-30')
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'addon' AND a.fit_brand = 'Grain' AND a.sku = 'S-552.27');

-- ---------- Комплектующие Grain (стр. 17–18, 48–49): в справочник, без цены и без правил комплектации ----------
-- Общие правила комплектации (соединитель импоста, заглушки, подкладки) действуют и для Grain. Чтобы считать эти артикулы —
-- задайте цену и добавьте их в правила системы («Правила → Комплектация»).
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, waste_pct, fit_brand, fit_depth, note, active)
SELECT NULL, @sup, 'kit', 'Комплектующие Grain', 'V570.02 PA', 'Grain Соединитель импоста 70 (полиамид)', 'шт', 0, 0, 'Grain', 70, 'Каталог Grain 2024, стр. 17–18, 48–49: импост S-570.02. Цена не задана, в правила комплектации не включён', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'kit' AND a.fit_brand = 'Grain' AND a.sku = 'V570.02 PA');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, waste_pct, fit_brand, fit_depth, note, active)
SELECT NULL, @sup, 'kit', 'Комплектующие Grain', 'S-570', 'Grain Соединитель импоста 70', 'шт', 0, 0, 'Grain', 70, 'Каталог Grain 2024, стр. 17–18, 48–49: импост S-570.02. Цена не задана, в правила комплектации не включён', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'kit' AND a.fit_brand = 'Grain' AND a.sku = 'S-570');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, waste_pct, fit_brand, fit_depth, note, active)
SELECT NULL, @sup, 'kit', 'Комплектующие Grain', '3370', 'Grain Соединитель импоста 70 (металл)', 'шт', 0, 0, 'Grain', 70, 'Каталог Grain 2024, стр. 17–18, 48–49: импост S-570.02 / S-570.02.04. Цена не задана, в правила комплектации не включён', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'kit' AND a.fit_brand = 'Grain' AND a.sku = '3370');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, waste_pct, fit_brand, fit_depth, note, active)
SELECT NULL, @sup, 'kit', 'Комплектующие Grain', 'V-380-N', 'Grain Соединитель импоста 70 (V-380-N)', 'шт', 0, 0, 'Grain', 70, 'Каталог Grain 2024, стр. 17–18, 48–49: импост 70. Цена не задана, в правила комплектации не включён', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'kit' AND a.fit_brand = 'Grain' AND a.sku = 'V-380-N');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, waste_pct, fit_brand, fit_depth, note, active)
SELECT NULL, @sup, 'kit', 'Комплектующие Grain', 'V552.02', 'Grain Соединитель импоста 58', 'шт', 0, 0, 'Grain', 58, 'Каталог Grain 2024, стр. 17–18, 48–49: импост S-552.02. Цена не задана, в правила комплектации не включён', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'kit' AND a.fit_brand = 'Grain' AND a.sku = 'V552.02');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, waste_pct, fit_brand, fit_depth, note, active)
SELECT NULL, @sup, 'kit', 'Комплектующие Grain', 'V552.02 PA', 'Grain Соединитель импоста 58 (полиамид)', 'шт', 0, 0, 'Grain', 58, 'Каталог Grain 2024, стр. 17–18, 48–49: импост S-552.02. Цена не задана, в правила комплектации не включён', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'kit' AND a.fit_brand = 'Grain' AND a.sku = 'V552.02 PA');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, waste_pct, fit_brand, fit_depth, note, active)
SELECT NULL, @sup, 'kit', 'Комплектующие Grain', 'V-132-N', 'Grain Соединитель импоста 58 (V-132-N)', 'шт', 0, 0, 'Grain', 58, 'Каталог Grain 2024, стр. 17–18, 48–49: импост 58. Цена не задана, в правила комплектации не включён', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'kit' AND a.fit_brand = 'Grain' AND a.sku = 'V-132-N');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, waste_pct, fit_brand, fit_depth, note, active)
SELECT NULL, @sup, 'kit', 'Комплектующие Grain', 'УП-132-ТЭП', 'Grain Уплотнитель (прокладка) торца импоста 58', 'шт', 0, 0, 'Grain', 58, 'Каталог Grain 2024, стр. 17–18, 48–49: под соединитель импоста. Цена не задана, в правила комплектации не включён', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'kit' AND a.fit_brand = 'Grain' AND a.sku = 'УП-132-ТЭП');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, waste_pct, fit_brand, fit_depth, note, active)
SELECT NULL, @sup, 'kit', 'Комплектующие Grain', 'К385', 'Grain Крышка штульпа 70', 'шт', 0, 0, 'Grain', 70, 'Каталог Grain 2024, стр. 17–18, 48–49: штульп S-570.28, по 2 шт на штульп. Цена не задана, в правила комплектации не включён', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'kit' AND a.fit_brand = 'Grain' AND a.sku = 'К385');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, waste_pct, fit_brand, fit_depth, note, active)
SELECT NULL, @sup, 'kit', 'Комплектующие Grain', 'К-58', 'Grain Крышка штульпа 58, паз 9', 'шт', 0, 0, 'Grain', 58, 'Каталог Grain 2024, стр. 17–18, 48–49: штульп S-552.25, по 2 шт на штульп. Цена не задана, в правила комплектации не включён', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'kit' AND a.fit_brand = 'Grain' AND a.sku = 'К-58');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, waste_pct, fit_brand, fit_depth, note, active)
SELECT NULL, @sup, 'kit', 'Комплектующие Grain', 'К-58.13', 'Grain Крышка штульпа 58, паз 13', 'шт', 0, 0, 'Grain', 58, 'Каталог Grain 2024, стр. 17–18, 48–49: штульп S-552.28, по 2 шт на штульп. Цена не задана, в правила комплектации не включён', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'kit' AND a.fit_brand = 'Grain' AND a.sku = 'К-58.13');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, waste_pct, fit_brand, fit_depth, note, active)
SELECT NULL, @sup, 'kit', 'Комплектующие Grain', 'СПР-К-58-72', 'Grain Соединитель порога СПА-3675 с рамой', 'шт', 0, 0, 'Grain', NULL, 'Каталог Grain 2024, стр. 17–18, 48–49: по 2 шт на порог. Цена не задана, в правила комплектации не включён', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'kit' AND a.fit_brand = 'Grain' AND a.sku = 'СПР-К-58-72');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, waste_pct, fit_brand, fit_depth, note, active)
SELECT NULL, @sup, 'kit', 'Комплектующие Grain', 'УС-10', 'Grain Усилитель угла дверной створки (свариваемый)', 'шт', 0, 0, 'Grain', NULL, 'Каталог Grain 2024, стр. 17–18, 48–49: по 4 шт на дверную створку. Цена не задана, в правила комплектации не включён', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'kit' AND a.fit_brand = 'Grain' AND a.sku = 'УС-10');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, waste_pct, fit_brand, fit_depth, note, active)
SELECT NULL, @sup, 'kit', 'Комплектующие Grain', 'СТН-1622', 'Grain Вкладыш фальцевый 70', 'шт', 0, 0, 'Grain', 70, 'Каталог Grain 2024, стр. 17–18, 48–49: под стеклопакет в фальце. Цена не задана, в правила комплектации не включён', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'kit' AND a.fit_brand = 'Grain' AND a.sku = 'СТН-1622');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, waste_pct, fit_brand, fit_depth, note, active)
SELECT NULL, @sup, 'kit', 'Комплектующие Grain', 'СТН-0323', 'Grain Вкладыш фальцевый 58', 'шт', 0, 0, 'Grain', 58, 'Каталог Grain 2024, стр. 17–18, 48–49: под стеклопакет в фальце. Цена не задана, в правила комплектации не включён', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'kit' AND a.fit_brand = 'Grain' AND a.sku = 'СТН-0323');
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, waste_pct, fit_brand, fit_depth, note, active)
SELECT NULL, @sup, 'kit', 'Комплектующие Grain', 'ТП.001', 'Grain Подкладка транспортная', 'шт', 0, 0, 'Grain', NULL, 'Каталог Grain 2024, стр. 17–18, 48–49: створка 400–650 мм — 1 шт, шире — 2 шт. Цена не задана, в правила комплектации не включён', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id IS NULL AND a.role = 'kit' AND a.fit_brand = 'Grain' AND a.sku = 'ТП.001');

-- ---------- Наборы фурнитуры: те же, что у аналогов ПРОПЛЕКС (окна — Basis / HIT, двери — OUT-DOOR), с тем же набором по умолчанию ----------
INSERT INTO pw_system_hardware (system_id, hardware_id, is_default)
SELECT g.id, sh.hardware_id, sh.is_default
FROM pw_systems g JOIN pw_systems p ON p.code = 'BASIS' JOIN pw_system_hardware sh ON sh.system_id = p.id
WHERE g.code IN ('GRAIN-LIDER', 'GRAIN-LIDER-WIDE')
  AND NOT EXISTS (SELECT 1 FROM pw_system_hardware x WHERE x.system_id = g.id AND x.hardware_id = sh.hardware_id);
INSERT INTO pw_system_hardware (system_id, hardware_id, is_default)
SELECT g.id, sh.hardware_id, sh.is_default
FROM pw_systems g JOIN pw_systems p ON p.code = 'HIT' JOIN pw_system_hardware sh ON sh.system_id = p.id
WHERE g.code IN ('GRAIN-PRESTIGE')
  AND NOT EXISTS (SELECT 1 FROM pw_system_hardware x WHERE x.system_id = g.id AND x.hardware_id = sh.hardware_id);
INSERT INTO pw_system_hardware (system_id, hardware_id, is_default)
SELECT g.id, sh.hardware_id, sh.is_default
FROM pw_systems g JOIN pw_systems p ON p.code = 'OUTDOOR-116' JOIN pw_system_hardware sh ON sh.system_id = p.id
WHERE g.code IN ('GRAIN-PRESTIGE-DOOR', 'GRAIN-LIDER-DOOR', 'GRAIN-LIDER-DOOR-Z')
  AND NOT EXISTS (SELECT 1 FROM pw_system_hardware x WHERE x.system_id = g.id AND x.hardware_id = sh.hardware_id);

-- ---------- Ограничения створок (стр. 94–96): ширина створки не больше высоты × 1,25; дверь — до 1150 × 2300 ----------
-- Размеры от и до — как в общих правилах программы (нет общего правила — значения по умолчанию).
INSERT INTO pw_sash_limits (system_id, sash_type, min_w, max_w, min_h, max_h, max_ratio, active)
SELECT s.id, 'turn', COALESCE(l.min_w, 350), COALESCE(l.max_w, 1100), COALESCE(l.min_h, 400), COALESCE(l.max_h, 2300), 1.25, 1
FROM pw_systems s
LEFT JOIN pw_sash_limits l ON l.id = (SELECT MIN(x.id) FROM pw_sash_limits x WHERE x.system_id IS NULL AND x.sash_type = 'turn' AND x.active = 1)
WHERE s.code IN ('GRAIN-PRESTIGE', 'GRAIN-LIDER', 'GRAIN-LIDER-WIDE')
  AND NOT EXISTS (SELECT 1 FROM pw_sash_limits y WHERE y.system_id = s.id AND y.sash_type = 'turn');
INSERT INTO pw_sash_limits (system_id, sash_type, min_w, max_w, min_h, max_h, max_ratio, active)
SELECT s.id, 'tilt_turn', COALESCE(l.min_w, 400), COALESCE(l.max_w, 1100), COALESCE(l.min_h, 500), COALESCE(l.max_h, 2200), 1.25, 1
FROM pw_systems s
LEFT JOIN pw_sash_limits l ON l.id = (SELECT MIN(x.id) FROM pw_sash_limits x WHERE x.system_id IS NULL AND x.sash_type = 'tilt_turn' AND x.active = 1)
WHERE s.code IN ('GRAIN-PRESTIGE', 'GRAIN-LIDER', 'GRAIN-LIDER-WIDE')
  AND NOT EXISTS (SELECT 1 FROM pw_sash_limits y WHERE y.system_id = s.id AND y.sash_type = 'tilt_turn');
INSERT INTO pw_sash_limits (system_id, sash_type, min_w, max_w, min_h, max_h, max_ratio, active)
SELECT s.id, 'door', COALESCE(l.min_w, 600), 1150, COALESCE(l.min_h, 1800), 2300, 0, 1
FROM pw_systems s
LEFT JOIN pw_sash_limits l ON l.id = (SELECT MIN(x.id) FROM pw_sash_limits x WHERE x.system_id IS NULL AND x.sash_type = 'door' AND x.active = 1)
WHERE s.code IN ('GRAIN-PRESTIGE-DOOR', 'GRAIN-LIDER-DOOR', 'GRAIN-LIDER-DOOR-Z')
  AND NOT EXISTS (SELECT 1 FROM pw_sash_limits y WHERE y.system_id = s.id AND y.sash_type = 'door');
