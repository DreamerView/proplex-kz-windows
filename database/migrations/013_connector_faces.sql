-- Версия 13: геометрия соединителей блоков для чертежа — видимая ширина лица изнутри и снаружи
-- (на сколько профиль «одевается» на рамы с каждой стороны). 0 — с этой стороны не виден, только шов.
SET NAMES utf8mb4;

ALTER TABLE `pw_articles`
  ADD COLUMN `conn_face_in`  SMALLINT UNSIGNED NULL COMMENT 'Соединитель: видимая ширина изнутри, мм' AFTER `conn_kind`,
  ADD COLUMN `conn_face_out` SMALLINT UNSIGNED NULL COMMENT 'Соединитель: видимая ширина снаружи, мм' AFTER `conn_face_in`;

-- Соединительный профиль 60: вставка между рамами, лицо = ширине
UPDATE `pw_articles` SET `conn_face_in` = 60, `conn_face_out` = 60 WHERE `sku` = 'СП-60';
-- H-профиль: полки заходят на обе рамы с двух сторон
UPDATE `pw_articles` SET `conn_face_in` = 50, `conn_face_out` = 50 WHERE `sku` = 'СП-Н';
-- Накладная планка: рамы стыкуются вплотную, тонкая планка сверху (по умолчанию — снаружи и изнутри)
UPDATE `pw_articles` SET `conn_face_in` = 40, `conn_face_out` = 40 WHERE `sku` = 'ПЛ-СОЕД';
-- Труба, эркеры, угол — по ширине
UPDATE `pw_articles` SET `conn_face_in` = `addon_size`, `conn_face_out` = `addon_size` WHERE `conn_kind` IN ('pipe', 'bay', 'corner') AND `conn_face_in` IS NULL;

-- Отдельные виды: H-профиль (массивный, полки на обе рамы) и накладная планка (тонкая)
UPDATE `pw_articles` SET `conn_kind` = 'h' WHERE `sku` = 'СП-Н';
UPDATE `pw_articles` SET `conn_kind` = 'plate' WHERE `sku` = 'ПЛ-СОЕД';

-- Отлив: базовый цвет один (белый), остальные — с выбором
UPDATE `pw_acc_colors` SET `is_default` = 0 WHERE `element` = 'drip' AND `name` <> 'Белый';
