-- 210: фотографии товаров по точной записи справочника; существующие товары, цены и заказы не изменяются.
SET NAMES utf8mb4;
CREATE TABLE IF NOT EXISTS `pw_material_photos` (
  `table_name` VARCHAR(32) NOT NULL,
  `row_id` INT UNSIGNED NOT NULL,
  `mime` VARCHAR(32) NOT NULL,
  `image_data` MEDIUMTEXT NOT NULL,
  `revision` CHAR(32) NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`table_name`, `row_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
