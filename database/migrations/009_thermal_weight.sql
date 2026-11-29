-- Версия 9: теплозащита (приведённое сопротивление теплопередаче R₀) и масса изделия.
-- R₀ профиля — с proplex.ru (b2b → профиль и комплектующие). R₀ стеклопакетов — типовые значения из таблиц
-- производителей (ГОСТ 24866): уточните по протоколам вашего поставщика. Массы профиля — оценочные.
SET NAMES utf8mb4;

ALTER TABLE `pw_systems` ADD COLUMN `r_value` DECIMAL(4,2) NOT NULL DEFAULT 0 COMMENT 'R₀ профиля, м²·°С/Вт' AFTER `max_sash_kg`;
ALTER TABLE `pw_glass`   ADD COLUMN `r_value` DECIMAL(4,2) NOT NULL DEFAULT 0 COMMENT 'R₀ заполнения, м²·°С/Вт' AFTER `weight_m2`;

UPDATE `pw_systems` SET `r_value` = 0.70 WHERE `code` IN ('OPTIMA', 'OUTDOOR-116', 'OUTDOOR-96');
UPDATE `pw_systems` SET `r_value` = 0.66 WHERE `code` = 'BASIS';
UPDATE `pw_systems` SET `r_value` = 0.80 WHERE `code` = 'COMFORT';
UPDATE `pw_systems` SET `r_value` = 0.81 WHERE `code` = 'HIT';
UPDATE `pw_systems` SET `r_value` = 0.82 WHERE `code` = 'PREMIUM';

UPDATE `pw_glass` SET `r_value` = 0.35 WHERE `formula` = '4-16-4';
UPDATE `pw_glass` SET `r_value` = 0.59 WHERE `formula` = '4-16-4i';
UPDATE `pw_glass` SET `r_value` = 0.50 WHERE `formula` = '4-10-4-10-4';
UPDATE `pw_glass` SET `r_value` = 0.64 WHERE `formula` = '4-10-4-10-4i';
UPDATE `pw_glass` SET `r_value` = 0.54 WHERE `formula` = '4-14-4-14-4';
UPDATE `pw_glass` SET `r_value` = 0.80 WHERE `formula` = '4-14Ar-4-14Ar-4i';
UPDATE `pw_glass` SET `r_value` = 0.85 WHERE `kind` = 'panel';

-- Масса погонного метра профиля (оценка), кг/м
UPDATE `pw_articles` SET `weight_kg_m` = 1.25 WHERE `role` = 'frame' AND `weight_kg_m` IS NULL;
UPDATE `pw_articles` SET `weight_kg_m` = 1.35 WHERE `role` = 'sash' AND `weight_kg_m` IS NULL;
UPDATE `pw_articles` SET `weight_kg_m` = 1.40 WHERE `role` = 'mullion' AND `weight_kg_m` IS NULL;
UPDATE `pw_articles` SET `weight_kg_m` = 0.18 WHERE `role` = 'bead' AND `weight_kg_m` IS NULL;
UPDATE `pw_articles` SET `weight_kg_m` = 1.10 WHERE `role` = 'threshold' AND `weight_kg_m` IS NULL;
UPDATE `pw_articles` SET `weight_kg_m` = 0.90 WHERE `role` = 'addon' AND `weight_kg_m` IS NULL;

INSERT INTO `pw_settings` (`skey`,`value`,`label`,`grp`,`type`,`sort`) VALUES
('ro_required','0','Требуемое R₀ окон для региона, м²·°С/Вт (по СП РК / СП 50; 0 — не проверять)','calc','number',60),
('hw_kg_window','1.5','Масса фурнитуры на оконную створку, кг','calc','number',61),
('hw_kg_door','5','Масса фурнитуры на дверную створку, кг','calc','number',62);
