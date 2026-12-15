-- 068: Шаг саморезов армирования у системы (рама, створка, импост) — заменяет шаг общих правил «на брус».
-- Пусто — по правилу комплектации («Правила конструктора → Крепёж»).
SET NAMES utf8mb4;
ALTER TABLE pw_systems ADD COLUMN screw_step_frame SMALLINT UNSIGNED NULL COMMENT 'Шаг саморезов армирования рамы, мм; пусто — по правилу' AFTER reinf_inset_mullion;
ALTER TABLE pw_systems ADD COLUMN screw_step_sash SMALLINT UNSIGNED NULL COMMENT 'Шаг саморезов армирования створки, мм; пусто — по правилу' AFTER screw_step_frame;
ALTER TABLE pw_systems ADD COLUMN screw_step_mullion SMALLINT UNSIGNED NULL COMMENT 'Шаг саморезов армирования импоста, мм; пусто — по правилу' AFTER screw_step_sash;
