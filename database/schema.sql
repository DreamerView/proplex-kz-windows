-- Схема БД калькулятора окон. Префикс pw_ = DB_PREFIX в .env (migrate.php подставляет свой).
-- Совместимо с MySQL 5.7+/8.x и MariaDB 10.3+.
SET NAMES utf8mb4;

-- Профильные системы и их геометрия (мм). Значения вычетов — из техкаталога производителя.
CREATE TABLE IF NOT EXISTS `pw_systems` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `code`          VARCHAR(40)  NOT NULL,
  `name`          VARCHAR(120) NOT NULL,
  `depth_mm`      SMALLINT UNSIGNED NOT NULL COMMENT 'Монтажная ширина',
  `chambers`      TINYINT UNSIGNED NOT NULL,
  `glass_min`     TINYINT UNSIGNED NOT NULL COMMENT 'Мин. толщина стеклопакета',
  `glass_max`     TINYINT UNSIGNED NOT NULL COMMENT 'Макс. толщина стеклопакета',
  `frame_h`       SMALLINT UNSIGNED NOT NULL COMMENT 'Высота рамы',
  `sash_h`        SMALLINT UNSIGNED NOT NULL COMMENT 'Высота створки',
  `mullion_h`     SMALLINT UNSIGNED NOT NULL COMMENT 'Высота импоста',
  `sash_overlap`  TINYINT UNSIGNED NOT NULL COMMENT 'Нахлёст створки на раму/импост',
  `glass_bite`    TINYINT UNSIGNED NOT NULL COMMENT 'Заход стеклопакета за световой проём',
  `mullion_add`   TINYINT NOT NULL DEFAULT 3 COMMENT 'Прибавка к длине импоста на сторону',
  `weld_allow`    TINYINT UNSIGNED NOT NULL DEFAULT 3 COMMENT 'Припуск на сварку на торец',
  `reinf_inset`   SMALLINT UNSIGNED NOT NULL DEFAULT 60 COMMENT 'Недолив армирования с торца',
  `max_sash_w`    SMALLINT UNSIGNED NOT NULL DEFAULT 1100,
  `max_sash_h`    SMALLINT UNSIGNED NOT NULL DEFAULT 2200,
  `max_sash_kg`   SMALLINT UNSIGNED NOT NULL DEFAULT 100,
  `active`        TINYINT(1) NOT NULL DEFAULT 1,
  `sort`          SMALLINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Номенклатура. role = роль в конструкции; system_id NULL — общие позиции (подоконник, отлив, сетка).
CREATE TABLE IF NOT EXISTS `pw_articles` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `system_id`  INT UNSIGNED NULL,
  `role`       VARCHAR(30)  NOT NULL,
  `sku`        VARCHAR(40)  NOT NULL,
  `name`       VARCHAR(160) NOT NULL,
  `unit`       VARCHAR(10)  NOT NULL DEFAULT 'м',
  `price`      DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'Себестоимость за единицу',
  `waste_pct`  DECIMAL(5,2)  NOT NULL DEFAULT 0 COMMENT 'Отход, %',
  `active`     TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  KEY `idx_system_role` (`system_id`, `role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_glass` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name`       VARCHAR(120) NOT NULL,
  `formula`    VARCHAR(40)  NOT NULL,
  `thickness`  TINYINT UNSIGNED NOT NULL,
  `chambers`   TINYINT UNSIGNED NOT NULL DEFAULT 1,
  `price_m2`   DECIMAL(12,2) NOT NULL DEFAULT 0,
  `weight_m2`  DECIMAL(6,2)  NOT NULL DEFAULT 20,
  `min_area`   DECIMAL(5,2)  NOT NULL DEFAULT 0.30 COMMENT 'Мин. оплачиваемая площадь, м²',
  `active`     TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Фурнитура: цена комплекта на одну створку по типу открывания.
CREATE TABLE IF NOT EXISTS `pw_hardware` (
  `id`               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name`             VARCHAR(120) NOT NULL,
  `price_turn`       DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'Поворотная',
  `price_tilt_turn`  DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'Поворотно-откидная',
  `price_tilt`       DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'Откидная (фрамуга)',
  `price_handle`     DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'Ручка',
  `price_mid_lock`   DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'Доп. прижим (каждые 800 мм свыше 1200)',
  `active`           TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Цвета/ламинация: стоимость ламинации одной стороны за п.м. профиля.
CREATE TABLE IF NOT EXISTS `pw_colors` (
  `id`           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name`         VARCHAR(80) NOT NULL,
  `code`         VARCHAR(40) NULL,
  `hex`          VARCHAR(7)  NOT NULL DEFAULT '#ffffff',
  `price_per_m`  DECIMAL(12,2) NOT NULL DEFAULT 0,
  `active`       TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_settings` (
  `id`     INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `skey`   VARCHAR(40)  NOT NULL,
  `value`  VARCHAR(255) NOT NULL,
  `label`  VARCHAR(160) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_skey` (`skey`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Сохранённые расчёты: конструкция (JSON) + итоги на момент сохранения.
CREATE TABLE IF NOT EXISTS `pw_calculations` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name`          VARCHAR(160) NOT NULL,
  `client`        VARCHAR(160) NULL,
  `construction`  JSON NOT NULL,
  `total_cost`    DECIMAL(14,2) NOT NULL DEFAULT 0,
  `total_price`   DECIMAL(14,2) NOT NULL DEFAULT 0,
  `created_at`    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
