-- 074: ФУТУРУСС — прижим со стороны петель ниже середины створки и прижим по низу от шпингалета (каталог, раздел 8.6.4).
--
-- 1. Сторона петель поворотно-откидной: привод ножниц и удлинители — по таблице 8.6.4 «Подбор приводов ножниц и удлинителей
--    по высоте створки по фальцу», но так, чтобы нижняя цапфа стояла ниже середины створки — между ручкой и нижней петлёй
--    (до 1450 мм привод берётся на шаг длиннее, чем в таблице: 700–800 — 400-1, 801–1160 — 600-2, 1161–1450 — 800-2).
--    Удлинители теперь цепляются к концу привода ножниц (это делает программа), а не висят на постоянном отступе.
--    Меняется только набор, который фирма не правила: все пять прежних строк стороны петель (по типу цапф) — с прежними
--    диапазонами, других нет. Иначе этот тип цапф не трогаем — README говорит, что проверить.
-- 2. Новый параметр набора «Прижим по низу (от шпингалета)» и строки «привод ножниц по низу» по ширине створки
--    (вторая таблица 8.6.4: подключение к шпингалету XUSP горизонтально). Можно выключить на наборе или на створке.
-- Цены не меняются: строки берут цену артикула каталога.
SET NAMES utf8mb4;
SET @cat = (SELECT id FROM pw_hw_catalogs WHERE name = 'ФУТУРУСС — фурнитура ПВХ (каталог ноябрь 2026)' ORDER BY id LIMIT 1);
SET @hw = (SELECT id FROM pw_hardware WHERE name = 'ФУТУРУСС ПВХ' ORDER BY id LIMIT 1);
SET @mark = 'по таблице 8.6.4 каталога ФУТУРУСС, нижняя цапфа — ниже середины створки (обновление 074)';

-- Набор стороны петель не правился (или это обновление уже начато — есть строки с пометкой 074)
SET @g11 = (SELECT COUNT(*) FROM pw_hw_items WHERE hardware_id = @hw AND opt = 'cam=11' AND note LIKE '%обновление 074%') > 0
  OR ((SELECT COUNT(*) FROM pw_hw_items WHERE hardware_id = @hw AND opening = 'tilt_turn' AND lock_side = 'hinge' AND slot IN ('scissors_drive', 'ext') AND active = 1 AND opt = 'cam=11') = 5
  AND (SELECT COUNT(*) FROM pw_hw_items WHERE hardware_id = @hw AND opening = 'tilt_turn' AND lock_side = 'hinge' AND slot IN ('scissors_drive', 'ext') AND active = 1 AND opt = 'cam=11' AND ((sku = 'XPNB.400-1' AND h_from = 801 AND h_to = 1100) OR (sku = 'XPNB.600-1' AND h_from = 1101 AND h_to = 1400) OR (sku = 'XPNB.800-2' AND h_from = 1401 AND h_to = 2400) OR (sku = 'XU.400-1' AND h_from = 1701 AND h_to = 2000) OR (sku = 'XU.600-1' AND h_from = 2001 AND h_to = 2400))) = 5);
SET @g8 = (SELECT COUNT(*) FROM pw_hw_items WHERE hardware_id = @hw AND opt = 'cam=8' AND note LIKE '%обновление 074%') > 0
  OR ((SELECT COUNT(*) FROM pw_hw_items WHERE hardware_id = @hw AND opening = 'tilt_turn' AND lock_side = 'hinge' AND slot IN ('scissors_drive', 'ext') AND active = 1 AND opt = 'cam=8') = 5
  AND (SELECT COUNT(*) FROM pw_hw_items WHERE hardware_id = @hw AND opening = 'tilt_turn' AND lock_side = 'hinge' AND slot IN ('scissors_drive', 'ext') AND active = 1 AND opt = 'cam=8' AND ((sku = 'PNB.400-1' AND h_from = 801 AND h_to = 1100) OR (sku = 'PNB.600-1' AND h_from = 1101 AND h_to = 1400) OR (sku = 'PNB.800-2' AND h_from = 1401 AND h_to = 2400) OR (sku = 'UB.400-1' AND h_from = 1701 AND h_to = 2000) OR (sku = 'UB.600-1' AND h_from = 2001 AND h_to = 2400))) = 5);
SET @gv = (SELECT COUNT(*) FROM pw_hw_items WHERE hardware_id = @hw AND opt = 'cam=v' AND note LIKE '%обновление 074%') > 0
  OR ((SELECT COUNT(*) FROM pw_hw_items WHERE hardware_id = @hw AND opening = 'tilt_turn' AND lock_side = 'hinge' AND slot IN ('scissors_drive', 'ext') AND active = 1 AND opt = 'cam=v') = 5
  AND (SELECT COUNT(*) FROM pw_hw_items WHERE hardware_id = @hw AND opening = 'tilt_turn' AND lock_side = 'hinge' AND slot IN ('scissors_drive', 'ext') AND active = 1 AND opt = 'cam=v' AND ((sku = 'PNB.400-1.V' AND h_from = 801 AND h_to = 1100) OR (sku = 'PNB.600-1.V' AND h_from = 1101 AND h_to = 1400) OR (sku = 'PNB.800-2.V' AND h_from = 1401 AND h_to = 2400) OR (sku = 'UB.400-1.V' AND h_from = 1701 AND h_to = 2000) OR (sku = 'UB.600-1.V' AND h_from = 2001 AND h_to = 2400))) = 5);

-- 1. Новые строки стороны петель (привод ножниц и удлинители — цепочкой от верхнего угла петель)
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn', 'scissors_drive', 'шт', 1, NULL, NULL, 801, 1160, NULL, NULL, 'cam=11', 2, 'hinge', 'sash', NULL, a.part_len, NULL, -1, '68,519', 'item', 0, @mark, 1105, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'XPNB.600-2' AND @g11
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'XPNB.600-2' AND x.lock_side = 'hinge' AND x.h_from = 801);
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn', 'scissors_drive', 'шт', 1, NULL, NULL, 1451, 1700, NULL, NULL, 'cam=11', 1, 'hinge', 'sash', NULL, a.part_len, NULL, -1, '68', 'item', 0, @mark, 1101, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'XPNB.400-1' AND @g11
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'XPNB.400-1' AND x.lock_side = 'hinge' AND x.h_from = 1451);
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn', 'scissors_drive', 'шт', 1, NULL, NULL, 1701, 1900, NULL, NULL, 'cam=11', 2, 'hinge', 'sash', NULL, a.part_len, NULL, -1, '68,519', 'item', 0, @mark, 1106, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'XPNB.600-2' AND @g11
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'XPNB.600-2' AND x.lock_side = 'hinge' AND x.h_from = 1701);
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn', 'scissors_drive', 'шт', 1, NULL, NULL, 1901, 2100, NULL, NULL, 'cam=11', 2, 'hinge', 'sash', NULL, a.part_len, NULL, -1, '68,719', 'item', 0, @mark, 1121, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'XPNB.800-2' AND @g11
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'XPNB.800-2' AND x.lock_side = 'hinge' AND x.h_from = 1901);
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn', 'scissors_drive', 'шт', 1, NULL, NULL, 2101, 2400, NULL, NULL, 'cam=11', 2, 'hinge', 'sash', NULL, a.part_len, NULL, -1, '68,519', 'item', 0, @mark, 1107, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'XPNB.600-2' AND @g11
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'XPNB.600-2' AND x.lock_side = 'hinge' AND x.h_from = 2101);
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn', 'ext', 'шт', 2, NULL, NULL, 2301, 2400, NULL, NULL, 'cam=11', 1, 'hinge', 'sash', NULL, a.part_len, NULL, -848, '69', 'item', 0, @mark, 1141, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'XU.600-1' AND @g11
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'XU.600-1' AND x.lock_side = 'hinge' AND x.h_from = 2301);
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn', 'scissors_drive', 'шт', 1, NULL, NULL, 801, 1160, NULL, NULL, 'cam=8', 2, 'hinge', 'sash', NULL, a.part_len, NULL, -1, '68,519', 'item', 0, @mark, 1155, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'PNB.600-2' AND @g8
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'PNB.600-2' AND x.lock_side = 'hinge' AND x.h_from = 801);
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn', 'scissors_drive', 'шт', 1, NULL, NULL, 1451, 1700, NULL, NULL, 'cam=8', 1, 'hinge', 'sash', NULL, a.part_len, NULL, -1, '68', 'item', 0, @mark, 1151, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'PNB.400-1' AND @g8
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'PNB.400-1' AND x.lock_side = 'hinge' AND x.h_from = 1451);
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn', 'scissors_drive', 'шт', 1, NULL, NULL, 1701, 1900, NULL, NULL, 'cam=8', 2, 'hinge', 'sash', NULL, a.part_len, NULL, -1, '68,519', 'item', 0, @mark, 1156, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'PNB.600-2' AND @g8
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'PNB.600-2' AND x.lock_side = 'hinge' AND x.h_from = 1701);
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn', 'scissors_drive', 'шт', 1, NULL, NULL, 1901, 2100, NULL, NULL, 'cam=8', 2, 'hinge', 'sash', NULL, a.part_len, NULL, -1, '68,719', 'item', 0, @mark, 1171, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'PNB.800-2' AND @g8
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'PNB.800-2' AND x.lock_side = 'hinge' AND x.h_from = 1901);
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn', 'scissors_drive', 'шт', 1, NULL, NULL, 2101, 2400, NULL, NULL, 'cam=8', 2, 'hinge', 'sash', NULL, a.part_len, NULL, -1, '68,519', 'item', 0, @mark, 1157, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'PNB.600-2' AND @g8
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'PNB.600-2' AND x.lock_side = 'hinge' AND x.h_from = 2101);
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn', 'ext', 'шт', 2, NULL, NULL, 2301, 2400, NULL, NULL, 'cam=8', 1, 'hinge', 'sash', NULL, a.part_len, NULL, -848, '69', 'item', 0, @mark, 1191, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'UB.600-1' AND @g8
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'UB.600-1' AND x.lock_side = 'hinge' AND x.h_from = 2301);
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn', 'scissors_drive', 'шт', 1, NULL, NULL, 801, 1160, NULL, NULL, 'cam=v', 2, 'hinge', 'sash', NULL, a.part_len, NULL, -1, '69,519', 'item', 0, @mark, 1205, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'PNB.600-2.V' AND @gv
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'PNB.600-2.V' AND x.lock_side = 'hinge' AND x.h_from = 801);
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn', 'scissors_drive', 'шт', 1, NULL, NULL, 1451, 1700, NULL, NULL, 'cam=v', 1, 'hinge', 'sash', NULL, a.part_len, NULL, -1, '69', 'item', 0, @mark, 1201, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'PNB.400-1.V' AND @gv
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'PNB.400-1.V' AND x.lock_side = 'hinge' AND x.h_from = 1451);
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn', 'scissors_drive', 'шт', 1, NULL, NULL, 1701, 1900, NULL, NULL, 'cam=v', 2, 'hinge', 'sash', NULL, a.part_len, NULL, -1, '69,519', 'item', 0, @mark, 1206, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'PNB.600-2.V' AND @gv
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'PNB.600-2.V' AND x.lock_side = 'hinge' AND x.h_from = 1701);
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn', 'scissors_drive', 'шт', 1, NULL, NULL, 1901, 2100, NULL, NULL, 'cam=v', 2, 'hinge', 'sash', NULL, a.part_len, NULL, -1, '69,719', 'item', 0, @mark, 1221, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'PNB.800-2.V' AND @gv
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'PNB.800-2.V' AND x.lock_side = 'hinge' AND x.h_from = 1901);
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn', 'scissors_drive', 'шт', 1, NULL, NULL, 2101, 2400, NULL, NULL, 'cam=v', 2, 'hinge', 'sash', NULL, a.part_len, NULL, -1, '69,519', 'item', 0, @mark, 1207, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'PNB.600-2.V' AND @gv
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'PNB.600-2.V' AND x.lock_side = 'hinge' AND x.h_from = 2101);
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn', 'ext', 'шт', 2, NULL, NULL, 2301, 2400, NULL, NULL, 'cam=v', 1, 'hinge', 'sash', NULL, a.part_len, NULL, -848, '69', 'item', 0, @mark, 1241, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'UB.600-1.V' AND @gv
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'UB.600-1.V' AND x.lock_side = 'hinge' AND x.h_from = 2301);

-- Прежние строки: новые диапазоны высоты (только если ещё прежние)
UPDATE pw_hw_items SET h_from = 700, h_to = 800, note = @mark WHERE hardware_id = @hw AND opening = 'tilt_turn' AND lock_side = 'hinge' AND opt = 'cam=11' AND @g11 AND sku = 'XPNB.400-1' AND h_from = 801 AND h_to = 1100;
UPDATE pw_hw_items SET h_from = 1161, h_to = 1450, note = @mark WHERE hardware_id = @hw AND opening = 'tilt_turn' AND lock_side = 'hinge' AND opt = 'cam=11' AND @g11 AND sku = 'XPNB.800-2' AND h_from = 1401 AND h_to = 2400;
UPDATE pw_hw_items SET h_from = 2101, h_to = 2300, note = @mark WHERE hardware_id = @hw AND opening = 'tilt_turn' AND lock_side = 'hinge' AND opt = 'cam=11' AND @g11 AND sku = 'XU.400-1' AND h_from = 1701 AND h_to = 2000;
UPDATE pw_hw_items SET h_from = 1451, h_to = 2300, note = @mark WHERE hardware_id = @hw AND opening = 'tilt_turn' AND lock_side = 'hinge' AND opt = 'cam=11' AND @g11 AND sku = 'XU.600-1' AND h_from = 2001 AND h_to = 2400;
UPDATE pw_hw_items SET active = 0, note = 'Нет в таблице 8.6.4 каталога ФУТУРУСС — вместо него привод 600-2 (обновление 074)' WHERE hardware_id = @hw AND opening = 'tilt_turn' AND lock_side = 'hinge' AND opt = 'cam=11' AND @g11 AND sku = 'XPNB.600-1' AND h_from = 1101 AND h_to = 1400 AND active = 1;
UPDATE pw_hw_items SET h_from = 700, h_to = 800, note = @mark WHERE hardware_id = @hw AND opening = 'tilt_turn' AND lock_side = 'hinge' AND opt = 'cam=8' AND @g8 AND sku = 'PNB.400-1' AND h_from = 801 AND h_to = 1100;
UPDATE pw_hw_items SET h_from = 1161, h_to = 1450, note = @mark WHERE hardware_id = @hw AND opening = 'tilt_turn' AND lock_side = 'hinge' AND opt = 'cam=8' AND @g8 AND sku = 'PNB.800-2' AND h_from = 1401 AND h_to = 2400;
UPDATE pw_hw_items SET h_from = 2101, h_to = 2300, note = @mark WHERE hardware_id = @hw AND opening = 'tilt_turn' AND lock_side = 'hinge' AND opt = 'cam=8' AND @g8 AND sku = 'UB.400-1' AND h_from = 1701 AND h_to = 2000;
UPDATE pw_hw_items SET h_from = 1451, h_to = 2300, note = @mark WHERE hardware_id = @hw AND opening = 'tilt_turn' AND lock_side = 'hinge' AND opt = 'cam=8' AND @g8 AND sku = 'UB.600-1' AND h_from = 2001 AND h_to = 2400;
UPDATE pw_hw_items SET active = 0, note = 'Нет в таблице 8.6.4 каталога ФУТУРУСС — вместо него привод 600-2 (обновление 074)' WHERE hardware_id = @hw AND opening = 'tilt_turn' AND lock_side = 'hinge' AND opt = 'cam=8' AND @g8 AND sku = 'PNB.600-1' AND h_from = 1101 AND h_to = 1400 AND active = 1;
UPDATE pw_hw_items SET h_from = 700, h_to = 800, note = @mark WHERE hardware_id = @hw AND opening = 'tilt_turn' AND lock_side = 'hinge' AND opt = 'cam=v' AND @gv AND sku = 'PNB.400-1.V' AND h_from = 801 AND h_to = 1100;
UPDATE pw_hw_items SET h_from = 1161, h_to = 1450, note = @mark WHERE hardware_id = @hw AND opening = 'tilt_turn' AND lock_side = 'hinge' AND opt = 'cam=v' AND @gv AND sku = 'PNB.800-2.V' AND h_from = 1401 AND h_to = 2400;
UPDATE pw_hw_items SET h_from = 2101, h_to = 2300, note = @mark WHERE hardware_id = @hw AND opening = 'tilt_turn' AND lock_side = 'hinge' AND opt = 'cam=v' AND @gv AND sku = 'UB.400-1.V' AND h_from = 1701 AND h_to = 2000;
UPDATE pw_hw_items SET h_from = 1451, h_to = 2300, note = @mark WHERE hardware_id = @hw AND opening = 'tilt_turn' AND lock_side = 'hinge' AND opt = 'cam=v' AND @gv AND sku = 'UB.600-1.V' AND h_from = 2001 AND h_to = 2400;
UPDATE pw_hw_items SET active = 0, note = 'Нет в таблице 8.6.4 каталога ФУТУРУСС — вместо него привод 600-2 (обновление 074)' WHERE hardware_id = @hw AND opening = 'tilt_turn' AND lock_side = 'hinge' AND opt = 'cam=v' AND @gv AND sku = 'PNB.600-1.V' AND h_from = 1101 AND h_to = 1400 AND active = 1;

-- 2. Прижим по низу: параметр набора и привод ножниц горизонтально от шпингалета XUSP (по ширине створки по фальцу)
INSERT INTO pw_hw_params (hardware_id, code, name, vals, def, from_opt, per_sash, note, sort)
SELECT @hw, 'bp', 'Прижим по низу (от шпингалета)', 'drive=Привод ножниц по низу от шпингалета XUSP (ширина от 600 мм)|no=Без прижима по низу', 'drive', NULL, 1,
  'Схема 7.1 и таблица 8.6.4 каталога: привод ножниц горизонтально, сцепкой к шпингалету XUSP — чтобы не продувало по низу', 35
FROM DUAL WHERE @hw IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_params WHERE hardware_id = @hw AND code = 'bp');
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn,turn', 'aux_drive', 'шт', 1, 600, 1000, NULL, NULL, NULL, NULL, 'bp=drive bottom=latch cam=11 opening=tilt_turn|turn=improved', 1, 'bottom', 'sash', NULL, a.part_len, NULL, 20, '381', 'item', 0, 'Прижим по низу: привод ножниц горизонтально, сцепкой к шпингалету XUSP (схема 7.1, таблица 8.6.4 каталога)', 521, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'XPNB.400-1' AND @hw IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'XPNB.400-1' AND x.slot = 'aux_drive' AND x.lock_side = 'bottom');
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn,turn', 'aux_drive', 'шт', 1, 1001, 1300, NULL, NULL, NULL, NULL, 'bp=drive bottom=latch cam=11 opening=tilt_turn|turn=improved', 1, 'bottom', 'sash', NULL, a.part_len, NULL, 20, '581', 'item', 0, 'Прижим по низу: привод ножниц горизонтально, сцепкой к шпингалету XUSP (схема 7.1, таблица 8.6.4 каталога)', 522, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'XPNB.600-1' AND @hw IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'XPNB.600-1' AND x.slot = 'aux_drive' AND x.lock_side = 'bottom');
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn,turn', 'aux_drive', 'шт', 1, 1301, 1400, NULL, NULL, NULL, NULL, 'bp=drive bottom=latch cam=11 opening=tilt_turn|turn=improved', 2, 'bottom', 'sash', NULL, a.part_len, NULL, 20, '130,781', 'item', 0, 'Прижим по низу: привод ножниц горизонтально, сцепкой к шпингалету XUSP (схема 7.1, таблица 8.6.4 каталога)', 523, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'XPNB.800-2' AND @hw IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'XPNB.800-2' AND x.slot = 'aux_drive' AND x.lock_side = 'bottom');
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn,turn', 'aux_drive', 'шт', 1, 600, 1000, NULL, NULL, NULL, NULL, 'bp=drive bottom=latch cam=8 opening=tilt_turn|turn=improved', 1, 'bottom', 'sash', NULL, a.part_len, NULL, 20, '381', 'item', 0, 'Прижим по низу: привод ножниц горизонтально, сцепкой к шпингалету XUSP (схема 7.1, таблица 8.6.4 каталога)', 524, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'PNB.400-1' AND @hw IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'PNB.400-1' AND x.slot = 'aux_drive' AND x.lock_side = 'bottom');
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn,turn', 'aux_drive', 'шт', 1, 1001, 1300, NULL, NULL, NULL, NULL, 'bp=drive bottom=latch cam=8 opening=tilt_turn|turn=improved', 1, 'bottom', 'sash', NULL, a.part_len, NULL, 20, '581', 'item', 0, 'Прижим по низу: привод ножниц горизонтально, сцепкой к шпингалету XUSP (схема 7.1, таблица 8.6.4 каталога)', 525, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'PNB.600-1' AND @hw IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'PNB.600-1' AND x.slot = 'aux_drive' AND x.lock_side = 'bottom');
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn,turn', 'aux_drive', 'шт', 1, 1301, 1400, NULL, NULL, NULL, NULL, 'bp=drive bottom=latch cam=8 opening=tilt_turn|turn=improved', 2, 'bottom', 'sash', NULL, a.part_len, NULL, 20, '130,781', 'item', 0, 'Прижим по низу: привод ножниц горизонтально, сцепкой к шпингалету XUSP (схема 7.1, таблица 8.6.4 каталога)', 526, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'PNB.800-2' AND @hw IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'PNB.800-2' AND x.slot = 'aux_drive' AND x.lock_side = 'bottom');
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn,turn', 'aux_drive', 'шт', 1, 600, 1000, NULL, NULL, NULL, NULL, 'bp=drive bottom=latch cam=v opening=tilt_turn|turn=improved', 1, 'bottom', 'sash', NULL, a.part_len, NULL, 20, '380', 'item', 0, 'Прижим по низу: привод ножниц горизонтально, сцепкой к шпингалету XUSP (схема 7.1, таблица 8.6.4 каталога)', 527, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'PNB.400-1.V' AND @hw IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'PNB.400-1.V' AND x.slot = 'aux_drive' AND x.lock_side = 'bottom');
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn,turn', 'aux_drive', 'шт', 1, 1001, 1300, NULL, NULL, NULL, NULL, 'bp=drive bottom=latch cam=v opening=tilt_turn|turn=improved', 1, 'bottom', 'sash', NULL, a.part_len, NULL, 20, '580', 'item', 0, 'Прижим по низу: привод ножниц горизонтально, сцепкой к шпингалету XUSP (схема 7.1, таблица 8.6.4 каталога)', 528, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'PNB.600-1.V' AND @hw IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'PNB.600-1.V' AND x.slot = 'aux_drive' AND x.lock_side = 'bottom');
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn,turn', 'aux_drive', 'шт', 1, 1301, 1400, NULL, NULL, NULL, NULL, 'bp=drive bottom=latch cam=v opening=tilt_turn|turn=improved', 2, 'bottom', 'sash', NULL, a.part_len, NULL, 20, '130,780', 'item', 0, 'Прижим по низу: привод ножниц горизонтально, сцепкой к шпингалету XUSP (схема 7.1, таблица 8.6.4 каталога)', 529, 1
FROM pw_hw_articles a WHERE a.catalog_id = @cat AND a.sku = 'PNB.800-2.V' AND @hw IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.sku = 'PNB.800-2.V' AND x.slot = 'aux_drive' AND x.lock_side = 'bottom');
