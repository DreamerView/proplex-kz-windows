-- 037: Номенклатура фурнитуры — каталоги (по бренду / отделу) и товары с ценами, саморезами, цапфами, диапазонами.
--   pw_hw_catalogs  — каталог: VHS, Roto NT, «Ручки», «Прочая фурнитура и аксессуары»… (свой поставщик и валюта);
--   pw_hw_articles  — товар каталога: артикул, наименование, тип, узел, цена, упаковка, саморезы (кол-во + артикул самореза),
--                     цапфы, ось 9/13, диапазоны FFB/FFH (по фальцу), длина детали, масса створки до, крепление (створка/рама), цвет;
--   pw_hw_items.article_id      — строка состава набора ссылается на товар (артикул, наименование, цена, саморезы — из каталога);
--   pw_hw_option_items          — состав опции («прочая фурнитура»): какие товары ставятся и сколько (на створку / цапфу / петлю);
--   pw_hw_options: правила установки — где ставится (place), размеры створки по фальцу (w_from…h_to).
-- Существующий состав VHS и Roto переносится в каталоги; цены опций — в цены товаров (итоги расчётов не меняются).
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `pw_hw_catalogs` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `brand` VARCHAR(60) NULL,
  `kind` VARCHAR(12) NOT NULL DEFAULT 'window' COMMENT 'window, door, handles, accessory, fasteners, other',
  `supplier_id` INT UNSIGNED NULL,
  `currency` CHAR(3) NOT NULL DEFAULT 'KZT',
  `note` VARCHAR(255) NULL,
  `sort` SMALLINT NOT NULL DEFAULT 100,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_hw_articles` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `catalog_id` INT UNSIGNED NOT NULL,
  `grp` VARCHAR(40) NOT NULL DEFAULT 'Прочее' COMMENT 'Тип товара: Запоры, Ножницы, Петли, Ответные планки…',
  `slot` VARCHAR(20) NULL COMMENT 'Узел фурнитуры (drive, corner, scissors…) — для подбора замены',
  `sku` VARCHAR(60) NOT NULL,
  `name` VARCHAR(200) NOT NULL,
  `unit` VARCHAR(10) NOT NULL DEFAULT 'шт',
  `price` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `pack_qty` DECIMAL(10,3) NULL COMMENT 'Штук в упаковке',
  `screws` SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Саморезов на 1 шт',
  `screw_id` INT UNSIGNED NULL COMMENT 'Артикул самореза (Номенклатура и цены, крепёж)',
  `locks` TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Запорных цапф на 1 шт',
  `axis` VARCHAR(10) NULL COMMENT 'Ось / паз: 9, 13, 9/13',
  `ffb_from` SMALLINT UNSIGNED NULL, `ffb_to` SMALLINT UNSIGNED NULL,
  `ffh_from` SMALLINT UNSIGNED NULL, `ffh_to` SMALLINT UNSIGNED NULL,
  `part_len` SMALLINT UNSIGNED NULL COMMENT 'Длина детали L, мм',
  `max_kg` SMALLINT UNSIGNED NULL COMMENT 'Масса створки до, кг',
  `mount_on` VARCHAR(5) NOT NULL DEFAULT 'sash',
  `color` VARCHAR(40) NULL,
  `note` VARCHAR(255) NULL,
  `sort` SMALLINT NOT NULL DEFAULT 100,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_cat_sku` (`catalog_id`, `sku`),
  KEY `idx_cat` (`catalog_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_hw_option_items` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `option_id` INT UNSIGNED NOT NULL,
  `article_id` INT UNSIGNED NOT NULL,
  `qty` DECIMAL(8,2) NOT NULL DEFAULT 1,
  `per` VARCHAR(10) NOT NULL DEFAULT 'sash' COMMENT 'sash — на створку, lock — на каждую цапфу, hinge — на каждую петлю',
  `note` VARCHAR(255) NULL,
  `sort` SMALLINT NOT NULL DEFAULT 100,
  PRIMARY KEY (`id`),
  KEY `idx_opt` (`option_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `pw_hw_items` ADD COLUMN `article_id` INT UNSIGNED NULL AFTER `hardware_id`;
ALTER TABLE `pw_hw_options`
  ADD COLUMN `place` VARCHAR(10) NOT NULL DEFAULT 'any' COMMENT 'Где ставится: handle, hinge, top, bottom, frame, any' AFTER `per`,
  ADD COLUMN `w_from` SMALLINT UNSIGNED NULL AFTER `place`, ADD COLUMN `w_to` SMALLINT UNSIGNED NULL AFTER `w_from`,
  ADD COLUMN `h_from` SMALLINT UNSIGNED NULL AFTER `w_to`, ADD COLUMN `h_to` SMALLINT UNSIGNED NULL AFTER `h_from`;

-- ===== Каталоги из загруженных составов фурнитуры (VHS, Roto NT…) =====
INSERT INTO pw_hw_catalogs (name, brand, kind, supplier_id, note, sort)
SELECT CONCAT(h.name, ' — номенклатура'), TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(h.name, ' — ', 1), ' ', 2)), h.kind, h.supplier_id,
       NULL, 10 + h.id
FROM pw_hardware h WHERE EXISTS (SELECT 1 FROM pw_hw_items i WHERE i.hardware_id = h.id);
UPDATE pw_hw_catalogs c JOIN pw_hardware h ON c.name = CONCAT(h.name, ' — номенклатура')
SET c.note = CONCAT('Перенесено из состава «', h.name, '». Цены, саморезы, упаковку правьте здесь — состав набора берёт их из каталога');
UPDATE pw_hw_catalogs SET name = 'VHS — оконная фурнитура', brand = 'VHS', sort = 10 WHERE name = 'VHS — стандарт — номенклатура';
UPDATE pw_hw_catalogs SET name = 'Roto NT', brand = 'Roto' WHERE name = 'Roto NT — номенклатура';

-- Товары: по одному на артикул (имя без пометок «(фрамуга)», «(верх)»…), тип — по узлу
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, screws, screw_id, locks, axis, ffb_from, ffb_to, ffh_from, ffh_to, part_len, max_kg, mount_on, sort)
SELECT c.id,
  CASE i.slot WHEN 'drive' THEN 'Запоры (приводы)' WHEN 'corner' THEN 'Угловые переключатели' WHEN 'scissors' THEN 'Ножницы' WHEN 'mid_lock' THEN 'Средние запоры'
    WHEN 'v_lock' THEN 'Вертикальные запоры' WHEN 'microlift' THEN 'Микролифт' WHEN 'hinge_top' THEN 'Петли' WHEN 'hinge_bottom' THEN 'Петли' WHEN 'hinge_mid' THEN 'Петли'
    WHEN 'cover' THEN 'Декоративные накладки' WHEN 'striker' THEN 'Ответные планки' WHEN 'handle' THEN 'Ручки' ELSE 'Прочее' END,
  i.slot, i.sku,
  REGEXP_REPLACE(i.name, ' \\((фрамуга|верх|низ|низ фрамуги)\\)$', ''),
  i.unit, i.price, i.screws, i.screw_id, i.locks,
  CASE WHEN i.name LIKE '%9/13%' THEN '9/13' ELSE NULL END,
  CASE WHEN i.opening = 'tilt' OR i.slot IN ('scissors', 'mid_lock') THEN i.w_from END, CASE WHEN i.opening = 'tilt' OR i.slot IN ('scissors', 'mid_lock') THEN i.w_to END,
  CASE WHEN i.opening <> 'tilt' AND i.slot NOT IN ('scissors', 'mid_lock') THEN i.h_from END, CASE WHEN i.opening <> 'tilt' AND i.slot NOT IN ('scissors', 'mid_lock') THEN i.h_to END,
  i.part_len, CASE WHEN i.name LIKE '%130 кг%' THEN 130 END, i.mount_on, i.sort
FROM pw_hw_items i
JOIN pw_hardware h ON h.id = i.hardware_id
JOIN pw_hw_catalogs c ON c.note LIKE CONCAT('%«', h.name, '»%')
WHERE i.sku IS NOT NULL AND i.sku <> '' AND i.id = (SELECT MIN(j.id) FROM pw_hw_items j WHERE j.hardware_id = i.hardware_id AND j.sku = i.sku);

-- Состав набора → товары каталога
UPDATE pw_hw_items i
JOIN pw_hardware h ON h.id = i.hardware_id
JOIN pw_hw_catalogs c ON c.note LIKE CONCAT('%«', h.name, '»%')
JOIN pw_hw_articles a ON a.catalog_id = c.id AND a.sku = i.sku
SET i.article_id = a.id;

-- ===== Прочая фурнитура и аксессуары: товары для опций (цены — из прежних цен опций) =====
INSERT INTO pw_hw_catalogs (name, brand, kind, note, sort)
SELECT 'Прочая фурнитура и аксессуары', NULL, 'accessory',
       'Защёлки, ограничители, микропроветривание, детские замки, подъёмники, фрамужные приводы, противовзломные элементы — подставляются в опции створки', 50
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_catalogs WHERE kind = 'accessory');
SET @acc = (SELECT id FROM pw_hw_catalogs WHERE kind = 'accessory' ORDER BY id LIMIT 1);

INSERT INTO pw_hw_articles (catalog_id, grp, sku, name, unit, price, screws, mount_on, note, sort) VALUES
(@acc, 'Защёлки', 'ACC-LATCH', 'Защёлка балконная (с ответной планкой)', 'шт', (SELECT price FROM pw_hw_options WHERE code = 'latch' AND applies NOT LIKE 'door%' ORDER BY id LIMIT 1), 4, 'sash', 'На сторону ручки, ответная — на раму', 10),
(@acc, 'Ограничители', 'ACC-LIMIT', 'Ограничитель открывания', 'шт', (SELECT price FROM pw_hw_options WHERE code = 'limiter' ORDER BY id LIMIT 1), 4, 'sash', 'Верх створки / рама', 20),
(@acc, 'Микропроветривание', 'ACC-MICRO', 'Микропроветривание (щелевое, гребёнка)', 'шт', (SELECT price FROM pw_hw_options WHERE code = 'micro' ORDER BY id LIMIT 1), 2, 'frame', 'На раму со стороны ручки', 30),
(@acc, 'Детские замки', 'ACC-CHILD', 'Детский замок (блокиратор открывания)', 'шт', (SELECT price FROM pw_hw_options WHERE code = 'child_lock' ORDER BY id LIMIT 1), 4, 'sash', 'Низ створки / рама', 40),
(@acc, 'Ручки', 'ACC-SHELL', 'Ручка-ракушка (снаружи)', 'шт', (SELECT price FROM pw_hw_options WHERE code = 'shell' ORDER BY id LIMIT 1), 2, 'sash', 'Наружная сторона створки, у ручки', 50),
(@acc, 'Подъёмники', 'ACC-LIFT', 'Подъёмник створки (микролифт накладной)', 'шт', (SELECT price FROM pw_hw_options WHERE name LIKE 'Подъёмник%' ORDER BY id LIMIT 1), 2, 'frame', 'Сторона ручки внизу', 60),
(@acc, 'Фрамужные приводы', 'ACC-TRANSOM', 'Фрамужный привод (рычажный) с тягой', 'компл', (SELECT price FROM pw_hw_options WHERE code = 'transom_drive' ORDER BY id LIMIT 1), 8, 'frame', 'Для высоко расположенных фрамуг', 70),
(@acc, 'Противовзлом', 'ACC-BURGLAR', 'Цапфа противовзломная (грибковая) с планкой', 'шт', (SELECT price FROM pw_hw_options WHERE code = 'burglar' AND applies = 'window' ORDER BY id LIMIT 1), 2, 'sash', 'Вместо обычной цапфы — на каждую точку прижима', 80),
(@acc, 'Противовзлом', 'ACC-ECC', 'Эксцентрик регулируемый', 'шт', (SELECT price FROM pw_hw_options WHERE code = 'hidden_lock' ORDER BY id LIMIT 1), 0, 'sash', 'На каждую точку прижима', 90);

-- Опции → состав из товаров; прежняя цена опции стала ценой товара
INSERT INTO pw_hw_option_items (option_id, article_id, qty, per)
SELECT o.id, a.id, 1, o.per FROM pw_hw_options o JOIN pw_hw_articles a ON a.catalog_id = @acc AND a.sku = CASE
  WHEN o.code = 'latch' AND o.applies NOT LIKE 'door%' THEN 'ACC-LATCH' WHEN o.code = 'limiter' THEN 'ACC-LIMIT' WHEN o.code = 'micro' THEN 'ACC-MICRO'
  WHEN o.code = 'child_lock' THEN 'ACC-CHILD' WHEN o.code = 'shell' THEN 'ACC-SHELL' WHEN o.name LIKE 'Подъёмник%' THEN 'ACC-LIFT'
  WHEN o.code = 'transom_drive' THEN 'ACC-TRANSOM' WHEN o.code = 'burglar' AND o.applies = 'window' THEN 'ACC-BURGLAR' WHEN o.code = 'hidden_lock' THEN 'ACC-ECC' END;
UPDATE pw_hw_options o SET o.price = 0 WHERE EXISTS (SELECT 1 FROM pw_hw_option_items x WHERE x.option_id = o.id);
UPDATE pw_hw_articles SET price = 0 WHERE price IS NULL;

-- Правила установки опций (где ставится)
UPDATE pw_hw_options SET place = 'handle' WHERE code IN ('latch', 'child_lock', 'shell', 'micro') AND applies NOT LIKE 'door%';
UPDATE pw_hw_options SET place = 'top' WHERE code IN ('limiter', 'transom_drive');
UPDATE pw_hw_options SET place = 'handle' WHERE name LIKE 'Подъёмник%';

-- ===== Ориентировочные цены VHS, ₸ за шт (рынок 2026, розница дилера; уточните у поставщика) =====
SET @vhs = (SELECT id FROM pw_hw_catalogs WHERE brand = 'VHS' ORDER BY id LIMIT 1);
UPDATE pw_hw_articles a JOIN (
  SELECT 'VGR-1' s, 1400 p UNION ALL SELECT 'VGR-2', 1700 UNION ALL SELECT 'VGR-S', 1900 UNION ALL SELECT 'VGR-3', 2100 UNION ALL SELECT 'VGR-4', 2500 UNION ALL SELECT 'VGR-5', 2800
  UNION ALL SELECT 'VTA-1', 1200 UNION ALL SELECT 'VTA-2', 1400 UNION ALL SELECT 'VTA-3', 1600 UNION ALL SELECT 'VTA-4', 1800 UNION ALL SELECT 'VTA-5', 2000
  UNION ALL SELECT 'VTA-6', 2200 UNION ALL SELECT 'VTA-7', 2400 UNION ALL SELECT 'VTA-8', 2600 UNION ALL SELECT 'VTA-9', 2800 UNION ALL SELECT 'VTA-10', 3000
  UNION ALL SELECT 'VCD-1', 550 UNION ALL SELECT 'VCD-3', 600
  UNION ALL SELECT 'VMK-1', 1500 UNION ALL SELECT 'VMK-2', 1700 UNION ALL SELECT 'VMK-3', 1900 UNION ALL SELECT 'VMK-4', 2200 UNION ALL SELECT 'VMK-5', 2500 UNION ALL SELECT 'VVM', 1800
  UNION ALL SELECT 'VIL', 600 UNION ALL SELECT 'VOK-0', 700 UNION ALL SELECT 'VOK-1', 900 UNION ALL SELECT 'VOK-2', 1100 UNION ALL SELECT 'VOK-3', 1300 UNION ALL SELECT 'VOK-4', 1500 UNION ALL SELECT 'VOK-5', 1800
  UNION ALL SELECT 'VAK', 1200 UNION ALL SELECT 'VY', 250 UNION ALL SELECT 'VKKE', 450 UNION ALL SELECT 'VKEK', 150
  UNION ALL SELECT 'VUM', 500 UNION ALL SELECT 'VUMF', 450 UNION ALL SELECT 'VKM-1', 650 UNION ALL SELECT 'VKM-3', 900 UNION ALL SELECT 'VKM-2', 450
  UNION ALL SELECT 'VAM', 650 UNION ALL SELECT 'VGM', 1200 UNION ALL SELECT 'VGMK', 250 UNION ALL SELECT 'VKP', 400 UNION ALL SELECT 'VKK', 120 UNION ALL SELECT 'HANDLE', 1500
) p ON p.s = a.sku
SET a.price = p.p, a.note = CONCAT_WS(' · ', a.note, 'цена ориентировочная — уточните у поставщика')
WHERE a.catalog_id = @vhs AND a.price = 0;
-- Цена в строке состава 0 → берётся из каталога
UPDATE pw_hw_items i JOIN pw_hw_articles a ON a.id = i.article_id SET i.price = 0 WHERE a.catalog_id = @vhs;
