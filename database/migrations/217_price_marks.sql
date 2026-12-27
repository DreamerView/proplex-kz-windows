-- 217: пометка «условная цена» в прайсе. Ключ — как в едином прайсе (таблица:строка:поле), price — условное значение.
-- Цена считается условной, пока в справочнике стоит ровно это число и её не подтвердили (confirmed = 1). Сами цены не меняются.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `pw_price_marks` (
  `price_key` varchar(100) NOT NULL,
  `price` decimal(14,3) NOT NULL,
  `confirmed` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`price_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 500 тенге из обновления 214. Пять позиций с настоящей ценой 500 не помечаются
INSERT IGNORE INTO `pw_price_marks` (`price_key`, `price`)
SELECT CONCAT('articles:', `id`, ':price'), `price` FROM `pw_articles`
WHERE `price` = 500 AND `currency` = 'KZT' AND `reinf_cat_id` IS NULL AND `sku` NOT IN ('FN-58-SH24', 'VEKAWHS72-SH40', 'VEKASOFTLINE-SH40');
INSERT IGNORE INTO `pw_price_marks` (`price_key`, `price`)
SELECT CONCAT('hw_articles:', `id`, ':price'), `price` FROM `pw_hw_articles` WHERE `price` = 500 AND `sku` NOT IN ('VUM', 'US.200');
INSERT IGNORE INTO `pw_price_marks` (`price_key`, `price`)
SELECT CONCAT('reinf_catalog:', `id`, ':price'), `price` FROM `pw_reinf_catalog` WHERE `price` = 500;
INSERT IGNORE INTO `pw_price_marks` (`price_key`, `price`)
SELECT CONCAT('glass:', `id`, ':price_m2'), `price_m2` FROM `pw_glass`
WHERE `price_m2` = 500 OR (`category` = 'Ламбри' AND `price_m2` = 5000) OR (`price_m2` = 11500 AND `formula` IN ('4-12-4', '4-18-4-18-4', '6зак', '8зак', '4.4.1'));
INSERT IGNORE INTO `pw_price_marks` (`price_key`, `price`)
SELECT CONCAT('glass_bars:', `id`, ':price_m'), `price_m` FROM `pw_glass_bars` WHERE `price_m` = 500;
INSERT IGNORE INTO `pw_price_marks` (`price_key`, `price`)
SELECT CONCAT('mosq_meshes:', `id`, ':price_m2'), `price_m2` FROM `pw_mosq_meshes` WHERE `price_m2` = 500;
INSERT IGNORE INTO `pw_price_marks` (`price_key`, `price`)
SELECT CONCAT('coatings:', `id`, ':price'), `price` FROM `pw_coatings` WHERE `price` = 500 AND `price_mode` IN ('kg', 'm');
INSERT IGNORE INTO `pw_price_marks` (`price_key`, `price`)
SELECT CONCAT('hardware:', h.`id`, ':', f.`f`), 500 FROM `pw_hardware` h
JOIN (SELECT 'price_turn' f UNION ALL SELECT 'price_tilt_turn' UNION ALL SELECT 'price_tilt' UNION ALL SELECT 'price_handle' UNION ALL SELECT 'price_mid_lock'
  UNION ALL SELECT 'price_lock' UNION ALL SELECT 'price_cylinder' UNION ALL SELECT 'price_hinge' UNION ALL SELECT 'price_closer') f
WHERE CASE f.`f` WHEN 'price_turn' THEN h.`price_turn` WHEN 'price_tilt_turn' THEN h.`price_tilt_turn` WHEN 'price_tilt' THEN h.`price_tilt`
  WHEN 'price_handle' THEN h.`price_handle` WHEN 'price_mid_lock' THEN h.`price_mid_lock` WHEN 'price_lock' THEN h.`price_lock`
  WHEN 'price_cylinder' THEN h.`price_cylinder` WHEN 'price_hinge' THEN h.`price_hinge` ELSE h.`price_closer` END = 500;

-- Алюминий без цены: 6 $ за кг; предварительные системы Dora: 3000 тенге за кг
INSERT IGNORE INTO `pw_price_marks` (`price_key`, `price`)
SELECT CONCAT('systems:', `id`, ':price_kg'), `price_kg` FROM `pw_systems` WHERE `material` = 'alu'
  AND ((`price_kg` = 6 AND `price_kg_cur` = 'USD') OR (`price_kg` = 3000 AND `price_kg_cur` = 'KZT' AND `data_status` = 'est'));

-- Каталоги фурнитуры, у которых записано «Цены ориентировочные»
INSERT IGNORE INTO `pw_price_marks` (`price_key`, `price`)
SELECT CONCAT('hw_articles:', a.`id`, ':price'), a.`price` FROM `pw_hw_articles` a JOIN `pw_hw_catalogs` c ON c.`id` = a.`catalog_id`
WHERE a.`price` > 0 AND c.`note` LIKE '%Цены ориентировочные%';

-- Комплекты и ручки AL: 500, 18 000 и позиции, у которых условная цена записана в источнике
INSERT IGNORE INTO `pw_price_marks` (`price_key`, `price`)
SELECT CONCAT('hw_kits:', `id`, ':price'), `price` FROM `pw_hw_kits`
WHERE `price` = 500 OR (`price` = 18000 AND `brand` IN ('VITRUV', 'AL HAUSE'))
   OR (`price` IN (6000, 10000, 50000) AND (`data_source` LIKE '%цена условная%' OR `data_source` LIKE 'Условная цена%'));

-- Временная цена 1000 у профиля Dora и внутренняя сетка с ориентировочной ценой
INSERT IGNORE INTO `pw_price_marks` (`price_key`, `price`)
SELECT CONCAT('articles:', `id`, ':price'), `price` FROM `pw_articles` WHERE `price` > 0 AND `reinf_cat_id` IS NULL
  AND ((`price` = 1000 AND `data_source` LIKE 'Временная цена%') OR `note` LIKE '%Цена ориентировочная%');

-- Петли, замок и цилиндры в опциях (обновления 212 и 213) и опции по 500
INSERT IGNORE INTO `pw_price_marks` (`price_key`, `price`)
SELECT CONCAT('hw_options:', `id`, ':price'), `price` FROM `pw_hw_options`
WHERE `price` = 500
   OR (`grp` = 'Петли' AND `name` = 'Усиленные петли' AND `price` = 6100) OR (`grp` = 'Петли' AND `name` = 'Скрытые петли' AND `price` = 12100)
   OR (`grp` = 'Замок' AND `name` = 'Замок многозапорный' AND `price` = 30000)
   OR (`grp` = 'Сердцевина' AND `name` = 'Цилиндр ключ–барашек' AND `price` = 4300) OR (`grp` = 'Сердцевина' AND `name` = 'Цилиндр с защитой от взлома' AND `price` = 9000)
   OR (`grp` = 'Петли двери' AND `name` = 'Петли усиленные' AND `price` = 12600) OR (`grp` = 'Петли двери' AND `name` = 'Петли скрытые 3D' AND `price` = 28600);

-- Детали наборов без артикула (обновления 214 и 216)
INSERT IGNORE INTO `pw_price_marks` (`price_key`, `price`)
SELECT CONCAT('hw_items:', `id`, ':price'), `price` FROM `pw_hw_items`
WHERE `article_id` IS NULL AND `price` > 0 AND (`price` = 500 OR `note` = 'Условная деталь: артикул и цену уточните у поставщика');
