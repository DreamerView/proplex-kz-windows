-- 355: отливы и нащельники по размерам. Металл считается по площади заготовки (сумма сторон × длина).
-- Цена 500 тенге за м² условная (решение владельца от 28.12.2026: где цены нет, ставить 500) и помечена как условная. Отход 0 — впишите свой.
SET NAMES utf8mb4;

INSERT INTO `pw_articles` (`system_id`,`role`,`sku`,`name`,`unit`,`price`,`waste_pct`,`category`,`active`)
SELECT NULL, 'flashing', 'МЕТ-ПП', 'Металл с полимерным покрытием', 'м²', 500, 0, 'Подоконники, отливы, сетки', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `pw_articles` WHERE `role` = 'flashing');

INSERT IGNORE INTO `pw_price_marks` (`price_key`, `price`)
SELECT CONCAT('articles:', `id`, ':price'), `price` FROM `pw_articles` WHERE `role` = 'flashing' AND `sku` = 'МЕТ-ПП' AND `price` = 500;

-- Ноль — работа отдельно не считается
INSERT IGNORE INTO `pw_settings` (`skey`,`value`,`label`,`grp`,`type`,`sort`) VALUES
('flashing_bend_m','0','Гибка отливов и нащельников по размерам: за метр линии гиба','labor','number',101),
('install_casing_m','0','Монтаж нащельников по размерам: за погонный метр','labor','number',102);
