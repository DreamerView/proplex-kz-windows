-- 045: Профильная и фурнитурная базы — всё от системы.
--   pw_brands            — бренды: профильные (ПРОПЛЕКС, REHAU…) и фурнитурные (VHS, Roto…);
--   pw_systems.brand_id  — система принадлежит профильному бренду (текст brand оставлен для совместимости);
--   pw_systems.openings  — разрешённые открывания системы: turn, tilt_turn, tilt, shtulp, slide, door_in, door_out;
--   pw_hardware.brand_id, pw_hw_catalogs.brand_id — наборы и каталоги фурнитуры принадлежат фурнитурному бренду;
--   pw_system_hardware   — какие наборы фурнитуры подключены к системе (и какой по умолчанию);
--   pw_system_off        — снятые галочки системы: стеклопакеты (kind = glass) и цвета (kind = color).
--                          По умолчанию разрешено всё, что подходит (стеклопакеты — по толщине штапиков системы).
-- Перенос: всё, что работало, — разрешено: оконные наборы — всем оконным системам, дверные — дверным.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `pw_brands` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `kind` VARCHAR(10) NOT NULL DEFAULT 'profile' COMMENT 'profile — профильный, hardware — фурнитурный',
  `name` VARCHAR(80) NOT NULL,
  `country` VARCHAR(60) NULL,
  `site` VARCHAR(120) NULL,
  `note` VARCHAR(255) NULL,
  `version` VARCHAR(30) NULL COMMENT 'Версия базы (при загрузке из файла)',
  `sort` INT NOT NULL DEFAULT 0,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_kind_name` (`kind`, `name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO pw_brands (kind, name, sort)
SELECT 'profile', brand, MIN(sort) FROM pw_systems WHERE brand IS NOT NULL AND brand <> '' GROUP BY brand;

-- Фурнитурные бренды: из каталогов и из названий наборов
INSERT IGNORE INTO pw_brands (kind, name) SELECT 'hardware', brand FROM pw_hw_catalogs WHERE brand IS NOT NULL AND brand <> '';
INSERT IGNORE INTO pw_brands (kind, name) VALUES ('hardware', 'Vorne'), ('hardware', 'Roto'), ('hardware', 'MACO'), ('hardware', 'Siegenia'), ('hardware', 'VHS');

CREATE TABLE IF NOT EXISTS `pw_system_hardware` (
  `system_id` INT UNSIGNED NOT NULL,
  `hardware_id` INT UNSIGNED NOT NULL,
  `is_default` TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`system_id`, `hardware_id`),
  KEY `idx_hw` (`hardware_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO pw_system_hardware (system_id, hardware_id, is_default)
SELECT s.id, h.id, h.id = CAST((SELECT value FROM pw_settings WHERE skey = IF(s.kind = 'door', 'default_door_hardware_id', 'default_hardware_id')) AS UNSIGNED)
FROM pw_systems s JOIN pw_hardware h ON (h.kind = 'door') = (s.kind = 'door');

CREATE TABLE IF NOT EXISTS `pw_system_off` (
  `system_id` INT UNSIGNED NOT NULL,
  `kind` VARCHAR(10) NOT NULL COMMENT 'glass, color',
  `item_id` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`system_id`, `kind`, `item_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `pw_hardware` ADD COLUMN `brand_id` INT UNSIGNED NULL COMMENT 'Фурнитурный бренд' AFTER `name`;
UPDATE pw_hardware h JOIN pw_brands b ON b.kind = 'hardware' AND (
  (b.name = 'Vorne' AND h.name LIKE '%Vorne%') OR (b.name = 'Roto' AND h.name LIKE 'Roto%') OR (b.name = 'Roto' AND h.name LIKE '%Roto:%') OR
  (b.name = 'MACO' AND h.name LIKE 'MACO%') OR (b.name = 'Siegenia' AND h.name LIKE 'Siegenia%') OR (b.name = 'VHS' AND h.name LIKE 'VHS%'))
SET h.brand_id = b.id WHERE h.brand_id IS NULL;

ALTER TABLE `pw_hw_catalogs` ADD COLUMN `brand_id` INT UNSIGNED NULL COMMENT 'Фурнитурный бренд' AFTER `brand`;
UPDATE pw_hw_catalogs c JOIN pw_brands b ON b.kind = 'hardware' AND b.name = c.brand SET c.brand_id = b.id;

ALTER TABLE `pw_systems` ADD COLUMN `openings` VARCHAR(160) NOT NULL DEFAULT 'turn,tilt_turn,tilt,shtulp,slide' COMMENT 'Разрешённые открывания' AFTER `kind`;
UPDATE pw_systems SET openings = 'door_in,door_out,shtulp' WHERE kind = 'door';

ALTER TABLE `pw_systems` ADD COLUMN `brand_id` INT UNSIGNED NULL COMMENT 'Профильный бренд' AFTER `brand`;
UPDATE pw_systems s JOIN pw_brands b ON b.kind = 'profile' AND b.name = s.brand SET s.brand_id = b.id;
