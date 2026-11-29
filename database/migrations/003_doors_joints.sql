-- Версия 3: дверные системы, порог, заполнение панелями, стыковки профилей,
-- правила комплектации с шагом крепежа (саморезы армирования и т.п.).
SET NAMES utf8mb4;

ALTER TABLE `pw_systems`
  ADD COLUMN `kind`          VARCHAR(10) NOT NULL DEFAULT 'window' COMMENT 'window — оконная, door — дверная' AFTER `name`,
  ADD COLUMN `mullion_joint` VARCHAR(10) NOT NULL DEFAULT 'mech' COMMENT 'Стыковка импоста: mech — соединитель, weld — сварка' AFTER `mullion_add`,
  ADD COLUMN `threshold_h`   SMALLINT UNSIGNED NOT NULL DEFAULT 20 COMMENT 'Видимая высота порога, мм' AFTER `mullion_joint`,
  ADD COLUMN `threshold_add` TINYINT NOT NULL DEFAULT 0 COMMENT 'Прибавка к длине порога на сторону, мм' AFTER `threshold_h`;

ALTER TABLE `pw_glass`
  ADD COLUMN `kind` VARCHAR(10) NOT NULL DEFAULT 'glass' COMMENT 'glass — стеклопакет, panel — сэндвич-панель' AFTER `name`;

ALTER TABLE `pw_hardware`
  ADD COLUMN `kind`           VARCHAR(10) NOT NULL DEFAULT 'window' COMMENT 'window — оконная, door — дверная' AFTER `name`,
  ADD COLUMN `price_lock`     DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'Дверь: замок многозапорный' AFTER `price_mid_lock`,
  ADD COLUMN `price_cylinder` DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'Дверь: цилиндр' AFTER `price_lock`,
  ADD COLUMN `price_hinge`    DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'Дверь: петля' AFTER `price_cylinder`,
  ADD COLUMN `price_closer`   DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'Дверь: доводчик' AFTER `price_hinge`,
  ADD COLUMN `hinge_4_from`   SMALLINT UNSIGNED NOT NULL DEFAULT 2100 COMMENT 'Дверь: 4 петли при высоте створки от, мм' AFTER `price_closer`;

ALTER TABLE `pw_kit_rules`
  ADD COLUMN `step_mm`   SMALLINT UNSIGNED NULL COMMENT 'Для «на брус»: шаг, мм' AFTER `qty`,
  ADD COLUMN `offset_mm` SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Для «на брус»: отступ от торца, мм' AFTER `step_mm`,
  ADD COLUMN `min_qty`   SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Для «на брус»: не меньше, шт' AFTER `offset_mm`,
  ADD COLUMN `note`      VARCHAR(255) NULL COMMENT 'Пояснение для пользователя' AFTER `round_up`;
