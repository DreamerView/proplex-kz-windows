-- Версия 23: доп. расходы, риски и налог в заказе; объектовые заказы — учёт хода работ.
SET NAMES utf8mb4;

-- Доп. расходы заказа: доставка, разгрузка, брак, переделка, риски, налоги…
--   billable = 1 — входит в цену для клиента; 0 — наш расход (уменьшает прибыль).
--   pct — процент от суммы заказа (вместо qty × price), например риски 3 %.
CREATE TABLE IF NOT EXISTS `pw_order_costs` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id` INT UNSIGNED NOT NULL,
  `kind` VARCHAR(20) NOT NULL DEFAULT 'other',
  `name` VARCHAR(160) NOT NULL,
  `qty` DECIMAL(10,3) NOT NULL DEFAULT 1,
  `price` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `pct` DECIMAL(6,3) NULL,
  `billable` TINYINT(1) NOT NULL DEFAULT 0,
  `cost_date` DATE NULL,
  `note` VARCHAR(255) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `order_id` (`order_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Ход объекта: события по изделиям — изготовлено, отгружено, смонтировано, принято, брак, переделано
CREATE TABLE IF NOT EXISTS `pw_order_events` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id` INT UNSIGNED NOT NULL,
  `calc_id` INT UNSIGNED NULL,
  `stage` VARCHAR(12) NOT NULL,
  `qty` DECIMAL(10,2) NOT NULL DEFAULT 1,
  `event_date` DATE NOT NULL,
  `note` VARCHAR(255) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `order_id` (`order_id`),
  KEY `calc_id` (`calc_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `pw_orders`
  ADD COLUMN `is_object` TINYINT(1) NOT NULL DEFAULT 0 AFTER `status`,
  ADD COLUMN `tax_pct` DECIMAL(5,2) NULL AFTER `extra_note`;

INSERT INTO `pw_settings` (`skey`,`value`,`label`,`grp`,`type`,`sort`) VALUES
('tax_pct','0','Налог с выручки по умолчанию, % (ИП/ТОО — свой режим; в заказе можно изменить)','orders','number',40),
('risk_pct','0','Риски по умолчанию, % от суммы заказа (резерв на брак и непредвиденное; 0 — не добавлять)','orders','number',41)
ON DUPLICATE KEY UPDATE `skey` = `skey`;
