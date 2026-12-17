-- 078: Дверная фурнитура по правилам — как оконная («Комплектации фурнитуры»).
-- 1) У профильной системы — дорнмасс замка двери (pw_systems.door_backset, как ось паза в 076): пусто — по набору фурнитуры.
-- 2) У товара номенклатуры фурнитуры — свой поставщик (pw_hw_articles.supplier_id): пусто — поставщик каталога.
--    Петли, ручки, цилиндры одного набора могут идти от разных поставщиков — закупка разносит их по поставщику товара.
-- 3) Набор «ФУТУРУСС — дверь (по правилам)» (дверной, не по умолчанию): варианты «Дорнмасс» (25/30/35), «Межосевое» (85/92),
--    «Ригель», «Цапфы», сердцевина — тип (ключ–ключ, ключ–барашек, односторонняя, барашек–барашек, туалетная), размер и покрытие —
--    выбираются на створке; правила: многозапорные приводы ФУТУРУСС PD / PDR / XPD / XPDR (межосевое 92)
--    по дорнмассу, ригелю, цапфам и высоте створки по фальцу; ответная планка ODRZ. Цилиндр, гарнитур, петли и доводчик —
--    пока по ценам набора (скопированы из дверной фурнитуры по умолчанию): их артикулов в номенклатуре нет — добавьте товары
--    и правила в узлы, и цена набора для этих узлов перестанет считаться. Узел, для которого правила есть, но ни одно не подошло
--    створке (дорнмасс 30, межосевое 85, высота по фальцу больше 2199), считается по цене набора с предупреждением.
--    Сердцевины (цилиндры) — пока по цене набора: добавьте товары и правила узла «Цилиндр» с условием cyl=… cyl_size=… cyl_color=…
-- Ничего существующего не меняется: колонки добавляются, только если их нет; набор, варианты и правила — только если их нет.
SET NAMES utf8mb4;

-- 1. Дорнмасс замка двери у системы
SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_systems' AND column_name = 'door_backset');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_systems ADD COLUMN door_backset TINYINT UNSIGNED NULL COMMENT ''Дорнмасс замка двери, мм (25 / 30 / 35); пусто — по набору фурнитуры'' AFTER hw_axis', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

-- 2. Свой поставщик товара фурнитуры
SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_hw_articles' AND column_name = 'supplier_id');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_hw_articles ADD COLUMN supplier_id INT UNSIGNED NULL COMMENT ''Свой поставщик товара; пусто — поставщик каталога'' AFTER catalog_id', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

-- 3. Набор дверной фурнитуры по правилам
SET @brand = (SELECT id FROM pw_brands WHERE kind = 'hardware' AND name = 'ФУТУРУСС' ORDER BY id LIMIT 1);
SET @cat = (SELECT id FROM pw_hw_catalogs WHERE name = 'ФУТУРУСС — фурнитура ПВХ (каталог ноябрь 2026)' ORDER BY id LIMIT 1);
SET @def = (SELECT CAST(value AS UNSIGNED) FROM pw_settings WHERE skey = 'default_door_hardware_id' LIMIT 1);

-- Цены узлов без правил (цилиндр, гарнитур, петли, доводчик), поставщик, 4 петли от, масса — как у дверной фурнитуры по умолчанию
INSERT INTO pw_hardware (name, brand_id, kind, supplier_id, price_turn, price_tilt_turn, price_tilt, price_handle, price_mid_lock,
  price_lock, price_cylinder, price_hinge, price_closer, hinge_4_from, mid_lock_from, mid_lock_step, max_sash_kg, falz_deduct, note, active)
SELECT 'ФУТУРУСС — дверь (по правилам)', @brand, 'door', d.supplier_id, 0, 0, 0, COALESCE(d.price_handle, 0), 0,
  COALESCE(d.price_lock, 0), COALESCE(d.price_cylinder, 0), COALESCE(d.price_hinge, 0), COALESCE(d.price_closer, 0),
  COALESCE(NULLIF(d.hinge_4_from, 0), 2100), 1200, 800, COALESCE(NULLIF(d.max_sash_kg, 0), 150), 0,
  'Замок — приводы ФУТУРУСС по дорнмассу, межосевому, ригелю и высоте по фальцу. Цилиндр, гарнитур, петли, доводчик — по ценам набора, пока нет их правил', 1
FROM (SELECT 1 AS one) x LEFT JOIN pw_hardware d ON d.id = @def AND d.kind = 'door'
WHERE NOT EXISTS (SELECT 1 FROM pw_hardware WHERE name = 'ФУТУРУСС — дверь (по правилам)');
SET @hw = (SELECT id FROM pw_hardware WHERE name = 'ФУТУРУСС — дверь (по правилам)' ORDER BY id LIMIT 1);
SET @fresh = (SELECT COUNT(*) = 0 FROM pw_hw_items WHERE hardware_id = @hw);

-- Варианты, выбираемые на створке (межосевое 85 и дорнмасс 30 — для своих замков: добавьте товары и правила; пока правила нет,
-- замок такой створки считается по цене набора — с предупреждением в расчёте)
INSERT INTO pw_hw_params (hardware_id, code, name, vals, def, from_opt, per_sash, note, sort)
SELECT @hw, 'backset', 'Дорнмасс, мм', '25=25 мм|30=30 мм|35=35 мм', '35', NULL, 1,
  'От лицевой планки замка до оси цилиндра — по профилю створки; у системы можно задать свой («Профильные базы»)', 10
WHERE @hw IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_params WHERE hardware_id = @hw AND code = 'backset');
INSERT INTO pw_hw_params (hardware_id, code, name, vals, def, from_opt, per_sash, note, sort)
SELECT @hw, 'pz', 'Межосевое, мм', '85=85 мм|92=92 мм', '92', NULL, 1, 'Между осью ручки и осью цилиндра', 20
WHERE @hw IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_params WHERE hardware_id = @hw AND code = 'pz');
INSERT INTO pw_hw_params (hardware_id, code, name, vals, def, from_opt, per_sash, note, sort)
SELECT @hw, 'bolt', 'Ригель', 'no=Без ригеля|yes=С ригелем', 'no', NULL, 1, 'Привод с ригелем (PDR, XPDR) или без него (PD, XPD)', 30
WHERE @hw IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_params WHERE hardware_id = @hw AND code = 'bolt');
INSERT INTO pw_hw_params (hardware_id, code, name, vals, def, from_opt, per_sash, note, sort)
SELECT @hw, 'cam', 'Цапфы', '11=Роликовые 11 мм (XPD)|8=Роликовые 8 мм (PD)|v=Грибовидные — противовзломные (PD…V)', '11', NULL, 1, 'Серия привода', 40
WHERE @hw IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_params WHERE hardware_id = @hw AND code = 'cam');
-- Сердцевина (цилиндр): тип, размер по сторонам (снаружи / внутри) и покрытие — у каждого варианта свой товар, цена и поставщик
INSERT INTO pw_hw_params (hardware_id, code, name, vals, def, from_opt, per_sash, note, sort)
SELECT @hw, 'cyl', 'Сердцевина',
  'kt=Ключ — барашек|kk=Ключ — ключ|half=Односторонняя (полуцилиндр)|tt=Барашек — барашек (двусторонний)|wc=Туалетная (барашек и аварийное открытие)',
  'kt', NULL, 1, 'Тип цилиндра замка; товары — в узле «Цилиндр» с условием cyl=…', 50
WHERE @hw IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_params WHERE hardware_id = @hw AND code = 'cyl');
INSERT INTO pw_hw_params (hardware_id, code, name, vals, def, from_opt, per_sash, note, sort)
SELECT @hw, 'cyl_size', 'Размер сердцевины, мм',
  '30_30=30/30|30_35=30/35|35_35=35/35|30_40=30/40|35_40=35/40|35_45=35/45|40_40=40/40|40_45=40/45|45_45=45/45|40_50=40/50|45_55=45/55|50_50=50/50',
  '30_35', NULL, 1, 'Снаружи / внутри, от оси крепёжного винта — по толщине створки и накладок', 60
WHERE @hw IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_params WHERE hardware_id = @hw AND code = 'cyl_size');
INSERT INTO pw_hw_params (hardware_id, code, name, vals, def, from_opt, per_sash, note, sort)
SELECT @hw, 'cyl_color', 'Покрытие сердцевины', 'ni=Никель|br=Латунь|cr=Хром', 'ni', NULL, 1, 'Цвет корпуса цилиндра', 70
WHERE @hw IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_params WHERE hardware_id = @hw AND code = 'cyl_color');

-- Замок: многозапорные приводы ФУТУРУСС (межосевое 92) — серия по ригелю и цапфам, дорнмасс из артикула (D25 / D35),
-- длина по высоте створки по фальцу: .16 — до 1799, .18 — 1800–1999, .20 — 2000–2199 (самый короткий привод, который её закрывает)
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'door', 'drive', 'шт', 1, NULL, NULL,
  CASE SUBSTRING_INDEX(SUBSTRING_INDEX(a.sku, '.', 2), '.', -1) WHEN '16' THEN 1400 WHEN '18' THEN 1800 ELSE 2000 END,
  CASE SUBSTRING_INDEX(SUBSTRING_INDEX(a.sku, '.', 2), '.', -1) WHEN '16' THEN 1799 WHEN '18' THEN 1999 ELSE 2199 END,
  NULL, NULL,
  CONCAT('backset=', SUBSTRING(SUBSTRING_INDEX(SUBSTRING_INDEX(a.sku, '.', 3), '.', -1), 2), ' pz=92 bolt=',
    IF(SUBSTRING_INDEX(a.sku, '.', 1) IN ('PDR', 'XPDR'), 'yes', 'no'), ' cam=', a.cam),
  0, 'handle', 'sash', NULL, NULL, NULL, NULL, NULL, 'item', 0, 'длина привода — по высоте створки по фальцу', a.sort, 1
FROM pw_hw_articles a
WHERE @hw IS NOT NULL AND @fresh AND a.catalog_id = @cat AND a.slot = 'drive' AND a.grp = 'Дверные многозапорные приводы'
  AND SUBSTRING_INDEX(a.sku, '.', 1) IN ('PD', 'PDR', 'XPD', 'XPDR') AND a.cam IN ('8', '11', 'v')
  AND SUBSTRING_INDEX(SUBSTRING_INDEX(a.sku, '.', 2), '.', -1) IN ('16', '18', '20')
  AND SUBSTRING_INDEX(SUBSTRING_INDEX(a.sku, '.', 3), '.', -1) IN ('D25', 'D35');

-- Ответные планки на раму: ригель-защёлка — одна на активную створку; малые — по числу запорных точек привода
-- (их нет в каталоге у привода: правило выключено — включите и укажите количество)
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'door', 'striker', 'шт', 1, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 'handle', 'frame', NULL, NULL, NULL, NULL, NULL, 'item', 0,
  'под защёлку и ригель замка', 9000, 1
FROM pw_hw_articles a WHERE @hw IS NOT NULL AND @fresh AND a.catalog_id = @cat AND a.sku = 'ODRZ';
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, w_from, w_to, h_from, h_to, kg_from, kg_to, opt, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'door', 'striker', 'шт', 2, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 'handle', 'frame', NULL, NULL, NULL, NULL, NULL, 'item', 0,
  'включите и укажите количество — по числу запорных точек привода (стр. 47 каталога)', 9010, 0
FROM pw_hw_articles a WHERE @hw IS NOT NULL AND @fresh AND a.catalog_id = @cat AND a.sku = 'ODZ';

-- Доступ: дверные системы, где уже подключены дверные наборы, получают и этот (не по умолчанию)
INSERT INTO pw_system_hardware (system_id, hardware_id, is_default)
SELECT DISTINCT sh.system_id, @hw, 0 FROM pw_system_hardware sh JOIN pw_hardware h ON h.id = sh.hardware_id AND h.kind = 'door'
WHERE @hw IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_system_hardware x WHERE x.system_id = sh.system_id AND x.hardware_id = @hw);
