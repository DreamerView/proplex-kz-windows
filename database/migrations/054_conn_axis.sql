-- 054: Геометрия соединителей по каталогу PROPLEX 2024 (раздел «Соединения»).
--   Эркерная труба и соединительный угол стоят «на оси»: рамы примыкают к ним под углом, и зазор между рамами
--   по развёртке зависит от угла и того, как снят размер (по наружному или внутреннему контуру).
--   conn_axis     — расстояние от оси соединителя до торца рамы (a), мм (вместе с переходником);
--   conn_axis_out — от оси до наружной (уличной) плоскости рам (q), мм;
--   conn_axis_in  — от оси до внутренней (комнатной) плоскости рам (p), мм.
--   Зазор по наружному контуру = 2·(a + q·ctg(Z/2)), по внутреннему = 2·(a − p·ctg(Z/2)), по оси = 2·a;
--   Z — угол между блоками внутри помещения (90° — угол, 180° — прямо).
--   Проверено по таблицам каталога (размеры X/Y эркеров 58 и 70) — расхождение не больше 0,1 мм.
SET NAMES utf8mb4;

ALTER TABLE `pw_articles`
  ADD COLUMN `conn_axis` DECIMAL(6,1) NULL DEFAULT NULL AFTER `conn_engage`,
  ADD COLUMN `conn_axis_out` DECIMAL(6,1) NULL DEFAULT NULL AFTER `conn_axis`,
  ADD COLUMN `conn_axis_in` DECIMAL(6,1) NULL DEFAULT NULL AFTER `conn_axis_out`;

-- Труба эркера 58 (PR 5.056 + переходник PR 5.022): a = 36, q = 30, p = 28
UPDATE `pw_articles` SET `conn_axis` = 36, `conn_axis_out` = 30, `conn_axis_in` = 28
 WHERE `role` = 'addon' AND `sku` = 'PR 5.056' AND `conn_axis` IS NULL;
-- Труба эркера 70 (PR 5.068.70 + переходник PR 5.015.70): a = 39, q = 37, p = 33
UPDATE `pw_articles` SET `conn_axis` = 39, `conn_axis_out` = 37, `conn_axis_in` = 33
 WHERE `role` = 'addon' AND `sku` = 'PR 5.068.70' AND `conn_axis` IS NULL;
-- Соединитель угловой 90° 58 (PR 5.058): квадрат 58 — a = q = p = 29
UPDATE `pw_articles` SET `conn_axis` = 29, `conn_axis_out` = 29, `conn_axis_in` = 29
 WHERE `role` = 'addon' AND `sku` = 'PR 5.058' AND `conn_axis` IS NULL;
-- Соединитель угловой 90° 70 (355): квадрат 70 — a = q = p = 35
UPDATE `pw_articles` SET `conn_axis` = 35, `conn_axis_out` = 35, `conn_axis_in` = 35
 WHERE `role` = 'addon' AND `sku` = '355' AND `conn_kind` = 'corner' AND `conn_axis` IS NULL;

-- Н-образный соединитель 58 (PR 5.044): полки 45 мм, рамы заходят по 13,5 мм — между рамами 18 мм
UPDATE `pw_articles` SET `conn_width` = 45, `conn_engage` = 13.5
 WHERE `role` = 'addon' AND `sku` = 'PR 5.044' AND (`conn_width` IS NULL OR (`conn_width` = 50 AND `conn_engage` = 20));
UPDATE `pw_articles` SET `conn_face_in` = 45, `conn_face_out` = 45
 WHERE `role` = 'addon' AND `sku` = 'PR 5.044' AND `conn_face_in` = 50 AND `conn_face_out` = 50;
-- Н-образный соединитель 70 (352): полки 48 мм, заход 14 мм — между рамами 20 мм
UPDATE `pw_articles` SET `conn_width` = 48, `conn_engage` = 14
 WHERE `role` = 'addon' AND `sku` = '352' AND `conn_kind` = 'h' AND (`conn_width` IS NULL OR (`conn_width` = 50 AND `conn_engage` = 20));
UPDATE `pw_articles` SET `conn_face_in` = 48, `conn_face_out` = 48
 WHERE `role` = 'addon' AND `sku` = '352' AND `conn_kind` = 'h' AND `conn_face_in` = 50 AND `conn_face_out` = 50;
-- Соединительная планка 58 (PR 5.021): 21 мм, заход 6 мм — между рамами 9 мм, губки закрывают стык на 21 мм
UPDATE `pw_articles` SET `conn_width` = 21, `conn_engage` = 6
 WHERE `role` = 'addon' AND `sku` = 'PR 5.021' AND `conn_width` IS NULL;
UPDATE `pw_articles` SET `conn_face_in` = 21, `conn_face_out` = 21
 WHERE `role` = 'addon' AND `sku` = 'PR 5.021' AND `conn_face_in` = 8 AND `conn_face_out` = 8;
-- Соединительная планка 70 (PR 5.021.70): 21 мм, заход 8 мм — между рамами 5 мм
UPDATE `pw_articles` SET `conn_width` = 21, `conn_engage` = 8
 WHERE `role` = 'addon' AND `sku` = 'PR 5.021.70' AND `conn_width` IS NULL;
UPDATE `pw_articles` SET `conn_face_in` = 21, `conn_face_out` = 21
 WHERE `role` = 'addon' AND `sku` = 'PR 5.021.70' AND `conn_face_in` = 8 AND `conn_face_out` = 8;
-- Скрытый соединитель (159): косточка 16 мм, по 7 мм в паз каждой рамы — рамы почти встык, 2 мм
UPDATE `pw_articles` SET `conn_width` = 16, `conn_engage` = 7
 WHERE `role` = 'addon' AND `sku` = '159' AND `conn_kind` = 'strip' AND (`conn_width` IS NULL OR (`conn_width` = 26 AND `conn_engage` = 11));
