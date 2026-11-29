-- 040: Основа для работы командой — пользователи и роли, журнал изменений, фиксация заказа.
--   pw_users       — вход по логину и паролю (хеш), роль: admin, manager, technologist, shop, accountant, measurer, installer;
--   pw_audit       — кто, когда и что изменил (справочники, заказы, оплаты, документы, цех); правку справочника можно отменить;
--   pw_orders.manager_id — ответственный менеджер (пользователь);
--   pw_orders.frozen_at, pw_calculations.frozen(_at) — с договора спецификация заказа зафиксирована: цех, раскрой и закупка
--   берут её, а не пересчитывают по новым ценам и правилам; пересчёт — только кнопкой в заказе.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `pw_users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `login` VARCHAR(60) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `role` VARCHAR(20) NOT NULL DEFAULT 'manager',
  `phone` VARCHAR(30) NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  `failed` TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Неудачных входов подряд',
  `locked_until` DATETIME NULL,
  `last_login_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_login` (`login`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_audit` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NULL,
  `user_name` VARCHAR(120) NULL,
  `entity` VARCHAR(40) NOT NULL COMMENT 'Таблица / объект: articles, orders, payments…',
  `entity_id` INT UNSIGNED NULL,
  `order_id` INT UNSIGNED NULL COMMENT 'К какому заказу относится — для истории заказа',
  `action` VARCHAR(20) NOT NULL COMMENT 'create, update, delete, status, freeze, undo…',
  `summary` VARCHAR(255) NULL,
  `changes` JSON NULL COMMENT '{поле: [было, стало]} или удалённая строка целиком',
  `undone` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_entity` (`entity`, `entity_id`),
  KEY `idx_order` (`order_id`),
  KEY `idx_time` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `pw_orders` ADD COLUMN `manager_id` INT UNSIGNED NULL AFTER `manager`;
ALTER TABLE `pw_orders` ADD COLUMN `frozen_at` DATETIME NULL AFTER `notes`;
ALTER TABLE `pw_calculations` ADD COLUMN `frozen` LONGTEXT NULL AFTER `snapshot`;
ALTER TABLE `pw_calculations` ADD COLUMN `frozen_at` DATETIME NULL AFTER `frozen`;

-- Менеджеры видят только свои заказы (0 — все заказы)
INSERT INTO pw_settings (skey, value, label, grp, type, sort)
SELECT 'managers_own_only', '0', 'Менеджер видит только свои заказы (1 — да, 0 — все)', 'orders', 'number', 20
WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'managers_own_only');
