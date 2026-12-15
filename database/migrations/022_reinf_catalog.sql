-- Версия 24: каталог армирования. Одна строка = сечение (артикул) × толщина стенки.
-- В системе армирование выбирается из каталога по наименованию — форма, стороны, толщина, масса, цена, поставщик
-- подтягиваются в артикул системы автоматически и обновляются при правке каталога.
-- code — короткий артикул сечения (у Funke — последние три цифры: 81804207 → 207), sku — полный код поставщика.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `pw_reinf_catalog` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(30) NOT NULL,
  `sku` VARCHAR(40) NOT NULL,
  `shape` VARCHAR(10) NULL,
  `dims` VARCHAR(40) NULL,
  `thickness_mm` DECIMAL(4,2) NULL,
  `weight_kg_m` DECIMAL(6,3) NULL,
  `price` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `supplier_id` INT UNSIGNED NULL,
  `whip_len` INT UNSIGNED NULL,
  `note` VARCHAR(255) NULL,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `sku` (`sku`),
  KEY `code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `pw_articles` ADD COLUMN `reinf_cat_id` INT UNSIGNED NULL AFTER `fit_ids`;

-- Каталог — из армирования, которое уже есть в системах (по полному коду, без повторов).
-- ORDER BY a.id — номера каталога в порядке артикулов (как MySQL 8 делал и без него): миграция 030 оставляет
-- «первую» строку размера (MIN(id)), а MariaDB 11 без порядка вставляла по артикулу — и оставалась другая цена
INSERT INTO `pw_reinf_catalog` (`code`,`sku`,`shape`,`dims`,`thickness_mm`,`weight_kg_m`,`price`,`supplier_id`,`whip_len`,`active`)
SELECT CASE WHEN a.sku REGEXP '^[0-9]{8}$' THEN RIGHT(a.sku, 3) ELSE REGEXP_REPLACE(a.sku, '-(12|15|20)$', '') END,
       a.sku, a.shape, a.dims, a.thickness_mm, a.weight_kg_m, a.price, a.supplier_id, a.whip_len, 1
FROM pw_articles a
JOIN (SELECT MIN(id) id FROM pw_articles WHERE role LIKE 'reinf\_%' GROUP BY sku) f ON f.id = a.id
WHERE NOT EXISTS (SELECT 1 FROM pw_reinf_catalog c WHERE c.sku = a.sku)
ORDER BY a.id;

-- Привязка артикулов систем к каталогу
UPDATE pw_articles a JOIN pw_reinf_catalog c ON c.sku = a.sku SET a.reinf_cat_id = c.id WHERE a.role LIKE 'reinf\_%';

-- Наименование — по артикулу и сечению: «207 · П 23×31,5×25 · 2,0 мм»
UPDATE pw_articles a JOIN pw_reinf_catalog c ON c.id = a.reinf_cat_id
SET a.name = CONCAT(c.code, ' · ',
  CASE c.shape WHEN 'U' THEN 'П ' WHEN 'box' THEN 'труба ' WHEN 'C' THEN 'С ' WHEN 'L' THEN 'уголок ' WHEN 'hat' THEN 'омега ' WHEN 'strip' THEN 'штрипс ' ELSE '' END,
  COALESCE(c.dims, ''), ' · ', REPLACE(TRIM(TRAILING '.' FROM TRIM(TRAILING '0' FROM CAST(c.thickness_mm AS CHAR))), '.', ','), ' мм');
