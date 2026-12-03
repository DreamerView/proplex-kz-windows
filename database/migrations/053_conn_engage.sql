-- 053: Геометрия соединителя блоков — полная ширина и заход рамы.
--   conn_width  — ширина соединителя в плоскости окна, мм (вся, вместе с частью, которая уходит в пазы рам);
--   conn_engage — на сколько мм каждая рама заходит в соединитель (в паз H-профиля, на «косточку» скрытого соединителя).
--   Зазор между рамами = conn_width − 2 × conn_engage. Пусто — зазор берётся из «Добавки к габариту» (addon_size), как раньше.
--   Значения заполняются только там, где они дают тот же зазор, что уже стоит, — расчёт существующих изделий не меняется.
SET NAMES utf8mb4;

ALTER TABLE `pw_articles`
  ADD COLUMN `conn_width` DECIMAL(6,1) NULL DEFAULT NULL AFTER `conn_depth_diff`,
  ADD COLUMN `conn_engage` DECIMAL(6,1) NULL DEFAULT NULL AFTER `conn_width`;

-- Скрытый соединительный профиль («лапша»): косточка 26 мм, по 11 мм в паз каждой рамы — зазор 4 мм
UPDATE `pw_articles` SET `conn_width` = 26, `conn_engage` = 11
 WHERE `role` = 'addon' AND `conn_kind` = 'strip' AND `addon_size` = 4 AND `conn_width` IS NULL;
-- H-профиль: полки 50 мм, рамы заходят в пазы по 20 мм — стенка (зазор) 10 мм
UPDATE `pw_articles` SET `conn_width` = 50, `conn_engage` = 20
 WHERE `role` = 'addon' AND `conn_kind` = 'h' AND `addon_size` = 10 AND `conn_width` IS NULL;
-- Труба, эркер, угол: рама прилегает к соединителю (через переходник) — заход 0, ширина = зазору
UPDATE `pw_articles` SET `conn_width` = `addon_size`, `conn_engage` = 0
 WHERE `role` = 'addon' AND `conn_kind` IN ('pipe', 'bay', 'corner') AND `addon_size` > 0 AND `conn_width` IS NULL;
