-- Обновление существующей базы до версии 2: правила конструктора, клиенты, заказы, оплаты, КП.
-- Для новой установки не нужен — schema.sql и seed.sql уже содержат всё.
SET NAMES utf8mb4;

ALTER TABLE `pw_articles`
  ADD COLUMN `glass_from`  TINYINT UNSIGNED NULL COMMENT 'Штапик: СП от, мм' AFTER `waste_pct`,
  ADD COLUMN `glass_to`    TINYINT UNSIGNED NULL COMMENT 'Штапик: СП до, мм' AFTER `glass_from`,
  ADD COLUMN `whip_len`    SMALLINT UNSIGNED NULL COMMENT 'Длина хлыста, мм (пусто — из настроек)' AFTER `glass_to`,
  ADD COLUMN `note`        VARCHAR(255) NULL AFTER `whip_len`;

ALTER TABLE `pw_hardware`
  ADD COLUMN `mid_lock_from` SMALLINT UNSIGNED NOT NULL DEFAULT 1200 COMMENT 'Доп. прижим со стороны длиннее, мм' AFTER `price_mid_lock`,
  ADD COLUMN `mid_lock_step` SMALLINT UNSIGNED NOT NULL DEFAULT 800 COMMENT 'Ещё один прижим каждые, мм' AFTER `mid_lock_from`,
  ADD COLUMN `max_sash_kg`   SMALLINT UNSIGNED NOT NULL DEFAULT 100 COMMENT 'Макс. масса створки для фурнитуры' AFTER `mid_lock_step`;

ALTER TABLE `pw_settings`
  MODIFY `value` TEXT NOT NULL,
  ADD COLUMN `grp`  VARCHAR(20) NOT NULL DEFAULT 'calc' AFTER `label`,
  ADD COLUMN `type` VARCHAR(20) NOT NULL DEFAULT 'number' AFTER `grp`,
  ADD COLUMN `sort` SMALLINT NOT NULL DEFAULT 0 AFTER `type`;

UPDATE `pw_settings` SET `type` = 'text', `grp` = 'company', `sort` = 5 WHERE `skey` = 'currency';
UPDATE `pw_settings` SET `sort` = 10 WHERE `skey` = 'markup_pct';
UPDATE `pw_settings` SET `sort` = 20 WHERE `skey` = 'labor_per_item';
UPDATE `pw_settings` SET `sort` = 21 WHERE `skey` = 'labor_per_sash';
UPDATE `pw_settings` SET `sort` = 22 WHERE `skey` = 'labor_per_m2';
UPDATE `pw_settings` SET `sort` = 23 WHERE `skey` = 'install_per_m2';
UPDATE `pw_settings` SET `sort` = 30, `label` = 'Расходники на изделие (если не заданы правилами комплектации)' WHERE `skey` = 'consumables_per_item';
UPDATE `pw_settings` SET `sort` = 40 WHERE `skey` = 'whip_len';
UPDATE `pw_settings` SET `sort` = 41 WHERE `skey` = 'saw_kerf';
UPDATE `pw_settings` SET `sort` = 42 WHERE `skey` = 'bar_trim';
UPDATE `pw_settings` SET `sort` = 50 WHERE `skey` = 'profile_kg_m';
UPDATE `pw_settings` SET `sort` = 51 WHERE `skey` = 'sill_overhang';
UPDATE `pw_settings` SET `value` = '0' WHERE `skey` = 'consumables_per_item';

-- Ограничения створок по типу открывания (system_id NULL — для всех систем)
CREATE TABLE IF NOT EXISTS `pw_sash_limits` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `system_id`  INT UNSIGNED NULL,
  `sash_type`  VARCHAR(20) NOT NULL,
  `min_w`      SMALLINT UNSIGNED NOT NULL DEFAULT 300,
  `max_w`      SMALLINT UNSIGNED NOT NULL DEFAULT 1100,
  `min_h`      SMALLINT UNSIGNED NOT NULL DEFAULT 300,
  `max_h`      SMALLINT UNSIGNED NOT NULL DEFAULT 2200,
  `max_ratio`  DECIMAL(4,2) NOT NULL DEFAULT 0 COMMENT 'Макс. отношение ширины к высоте (0 — без ограничения)',
  `active`     TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Правила комплектации: «на каждый X добавить N штук артикула» с условием.
CREATE TABLE IF NOT EXISTS `pw_kit_rules` (
  `id`          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name`        VARCHAR(160) NOT NULL,
  `system_id`   INT UNSIGNED NULL,
  `article_id`  INT UNSIGNED NOT NULL,
  `per`         VARCHAR(30) NOT NULL COMMENT 'item, sash, sash_turn, sash_tilt_turn, sash_tilt, fixed, glass, mullion, frame_m, sash_m, area_m2',
  `qty`         DECIMAL(10,3) NOT NULL DEFAULT 1,
  `cond`        VARCHAR(20) NOT NULL DEFAULT 'any' COMMENT 'any, white, colored, install, mosquito',
  `round_up`    TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Округлять количество вверх до целого',
  `active`      TINYINT(1) NOT NULL DEFAULT 1,
  `sort`        SMALLINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_clients` (
  `id`              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `type`            VARCHAR(10) NOT NULL DEFAULT 'person' COMMENT 'person — физлицо, company — юрлицо',
  `name`            VARCHAR(160) NOT NULL,
  `contact_person`  VARCHAR(120) NULL,
  `phone`           VARCHAR(30)  NULL,
  `phone2`          VARCHAR(30)  NULL,
  `email`           VARCHAR(120) NULL,
  `address`         VARCHAR(255) NULL,
  `bin_iin`         VARCHAR(20)  NULL,
  `source`          VARCHAR(60)  NULL COMMENT 'Откуда пришёл клиент',
  `notes`           TEXT NULL,
  `created_at`      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_phone` (`phone`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_orders` (
  `id`              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `number`          VARCHAR(20)  NOT NULL,
  `client_id`       INT UNSIGNED NULL,
  `status`          VARCHAR(20)  NOT NULL DEFAULT 'new',
  `object_address`  VARCHAR(255) NULL,
  `measure_date`    DATE NULL,
  `install_date`    DATE NULL,
  `discount_pct`    DECIMAL(5,2)  NOT NULL DEFAULT 0,
  `extra_price`     DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'Доп. услуги (доставка, демонтаж…)',
  `extra_note`      VARCHAR(160) NULL,
  `manager`         VARCHAR(80)  NULL,
  `notes`           TEXT NULL,
  `created_at`      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_number` (`number`),
  KEY `idx_client` (`client_id`),
  KEY `idx_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_payments` (
  `id`          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id`    INT UNSIGNED NOT NULL,
  `amount`      DECIMAL(14,2) NOT NULL,
  `paid_at`     DATE NOT NULL,
  `method`      VARCHAR(30) NOT NULL DEFAULT 'cash',
  `note`        VARCHAR(160) NULL,
  `created_at`  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_order` (`order_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `pw_calculations`
  ADD COLUMN `order_id`  INT UNSIGNED NULL AFTER `id`,
  ADD COLUMN `position`  SMALLINT UNSIGNED NOT NULL DEFAULT 0 AFTER `order_id`,
  ADD COLUMN `quantity`  SMALLINT UNSIGNED NOT NULL DEFAULT 1 AFTER `client`,
  ADD COLUMN `snapshot`  JSON NULL COMMENT 'Результат расчёта на момент сохранения (для КП)' AFTER `construction`,
  ADD KEY `idx_order` (`order_id`);
