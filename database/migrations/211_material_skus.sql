-- 211: vendor article numbers, separate from calculation identifiers.
SET NAMES utf8mb4;
CREATE TABLE IF NOT EXISTS `pw_material_skus` (
  `table_name` VARCHAR(32) NOT NULL,
  `row_id` INT UNSIGNED NOT NULL,
  `supplier_sku` VARCHAR(120) NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`table_name`, `row_id`),
  UNIQUE KEY `uq_material_supplier_sku` (`table_name`, `supplier_sku`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
