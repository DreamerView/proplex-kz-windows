-- 097: покрытие алюминиевого профиля (порошковая окраска по RAL, муар, анодирование, декор под дерево).
-- Новая таблица и настройка; у ПВХ и у алюминия без выбранного покрытия расчёт не меняется.
--   price_mode — как считается покраска: kg (за кг профиля), m (за погонный метр профиля), pct (% от стоимости профиля);
--   hex        — цвет на чертеже для покрытий с постоянным цветом (анодирование, декор); пусто — цвет по номеру RAL;
--   цены поставлены 0 (в расчёте — «не проставлена цена»): расценки на покраску вносит пользователь.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `pw_coatings` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name`       VARCHAR(80) NOT NULL,
  `kind`       VARCHAR(10) NOT NULL DEFAULT 'ral' COMMENT 'ral, muar, anod, wood',
  `hex`        VARCHAR(7) NULL COMMENT 'Цвет на чертеже; пусто — по номеру RAL',
  `price_mode` VARCHAR(4) NOT NULL DEFAULT 'kg' COMMENT 'kg, m, pct',
  `price`      DECIMAL(12,2) NOT NULL DEFAULT 0,
  `note`       VARCHAR(160) NULL,
  `active`     TINYINT(1) NOT NULL DEFAULT 1,
  `sort`       INT NOT NULL DEFAULT 100,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `pw_coatings` (`name`, `kind`, `hex`, `price_mode`, `price`, `sort`)
SELECT * FROM (
  SELECT 'Порошковая окраска RAL, матовая' n, 'ral' k, NULL h, 'kg' m, 0 p, 10 s UNION ALL
  SELECT 'Порошковая окраска RAL, глянцевая', 'ral', NULL, 'kg', 0, 20 UNION ALL
  SELECT 'Порошковая окраска RAL, муар', 'muar', NULL, 'kg', 0, 30 UNION ALL
  SELECT 'Анодирование, серебро', 'anod', '#c9ccd0', 'kg', 0, 40 UNION ALL
  SELECT 'Анодирование, бронза', 'anod', '#7a5c3e', 'kg', 0, 50 UNION ALL
  SELECT 'Анодирование, чёрное', 'anod', '#2b2b2b', 'kg', 0, 60 UNION ALL
  SELECT 'Декор под дерево', 'wood', '#8a5a2b', 'kg', 0, 70
) x WHERE NOT EXISTS (SELECT 1 FROM `pw_coatings`);

INSERT INTO pw_settings (skey, value, label, grp, type, sort) VALUES
('coat_bicolor_pct', '0', 'Алюминий: доплата за разное покрытие снаружи и изнутри, % к покраске', 'calc', 'number', 7)
ON DUPLICATE KEY UPDATE skey = skey;
