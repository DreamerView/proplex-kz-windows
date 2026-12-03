-- 056: Порог двери на выбор: алюминиевый (как было), ПВХ (пластиковый) или рамный профиль (низ рамы как у окна).
--   Порог ПВХ — общая позиция (для всех дверных систем); можно завести свой по системе с ролью threshold_pvc.
--   Цена не проставлена: задайте её в «Материалы и цены» — до этого расчёт предупредит «нет цены».
SET NAMES utf8mb4;

INSERT INTO `pw_articles` (`system_id`,`role`,`sku`,`name`,`unit`,`price`,`waste_pct`,`category`,`active`)
SELECT NULL, 'threshold_pvc', 'ПОР-ПВХ', 'Порог ПВХ (пластиковый) низкий', 'м', 0, 5, 'Профиль', 1
WHERE NOT EXISTS (SELECT 1 FROM `pw_articles` WHERE `role` = 'threshold_pvc');
