-- Версия 4: поставщики и заказы поставщикам, каталог армирования (толщины), доборные элементы,
-- зазоры стеклопакета, расчёт от размера проёма (монтажные зазоры).
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `pw_suppliers` (
  `id`        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name`      VARCHAR(160) NOT NULL,
  `contact`   VARCHAR(120) NULL,
  `phone`     VARCHAR(40)  NULL,
  `email`     VARCHAR(120) NULL,
  `notes`     VARCHAR(255) NULL,
  `active`    TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `pw_articles`
  ADD COLUMN `supplier_id`  INT UNSIGNED NULL AFTER `system_id`,
  ADD COLUMN `category`     VARCHAR(30) NULL COMMENT 'Группа закупки; пусто — по роли' AFTER `role`,
  ADD COLUMN `thickness_mm` DECIMAL(4,2) NULL COMMENT 'Армирование: толщина металла, мм' AFTER `glass_to`,
  ADD COLUMN `weight_kg_m`  DECIMAL(6,3) NULL COMMENT 'Масса п.м., кг' AFTER `thickness_mm`,
  ADD COLUMN `addon_size`   SMALLINT NULL COMMENT 'Добор: на сколько мм увеличивает габарит' AFTER `weight_kg_m`,
  ADD COLUMN `pack_qty`     DECIMAL(10,3) NULL COMMENT 'Кратность закупки (упаковка, хлыст в м)' AFTER `addon_size`;

ALTER TABLE `pw_glass`    ADD COLUMN `supplier_id` INT UNSIGNED NULL AFTER `kind`;
ALTER TABLE `pw_hardware` ADD COLUMN `supplier_id` INT UNSIGNED NULL AFTER `kind`;

ALTER TABLE `pw_systems`
  ADD COLUMN `glass_gap` TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Зазор между кромкой заполнения и дном фальца, мм' AFTER `glass_bite`;
