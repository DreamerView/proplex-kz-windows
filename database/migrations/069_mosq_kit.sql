-- 069: Москитные сетки — прямой рез под уголки, поперечина и свой комплект у системы.
--   pw_mosq_systems.cross_from    — с какой высоты рамки ставится поперечина (импост сетки), мм; пусто или 0 — без поперечины.
--   pw_mosq_systems.cross_deduct  — вычет на соединитель с каждого конца поперечины, мм: отрезок = ширина рамки − 2 × вычет.
--   pw_mosq_systems.cross_conn_id — соединитель поперечины (2 шт на поперечину).
--   pw_mosq_kit — дополнительный комплект системы: товар и сколько на сетку, на угол, на метр периметра или на поперечину
--                 (фиксаторы, плунжеры, щётка, ручки-язычки и т. п.).
--   Новые системы по умолчанию режутся прямо (90°, под уголки); у существующих рез и вычет не меняются.
--   Цены, настройки и заказы не меняются.
SET NAMES utf8mb4;

ALTER TABLE pw_mosq_systems ADD COLUMN cross_from SMALLINT UNSIGNED NULL COMMENT 'Поперечина с высоты рамки, мм (пусто — без поперечины)' AFTER corner_deduct;
ALTER TABLE pw_mosq_systems ADD COLUMN cross_deduct SMALLINT UNSIGNED NULL COMMENT 'Вычет на соединитель поперечины с каждого конца, мм' AFTER cross_from;
ALTER TABLE pw_mosq_systems ADD COLUMN cross_conn_id INT UNSIGNED NULL COMMENT 'Соединитель поперечины, 2 шт на поперечину' AFTER cross_deduct;
ALTER TABLE pw_mosq_systems ALTER COLUMN cut_angle SET DEFAULT 90;

CREATE TABLE IF NOT EXISTS pw_mosq_kit (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `system_id`  INT UNSIGNED NOT NULL,
  `article_id` INT UNSIGNED NOT NULL,
  `per`        VARCHAR(10) NOT NULL DEFAULT 'net' COMMENT 'net — на сетку, corner — на угол, perim — на метр периметра, cross — на поперечину',
  `qty`        DECIMAL(10,3) NOT NULL DEFAULT 1,
  `note`       VARCHAR(160) NULL,
  `sort`       INT NOT NULL DEFAULT 100,
  PRIMARY KEY (`id`),
  KEY `mosq_kit_system` (`system_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
