-- Версия 11: хлысты ПВХ 6,5 м и армирования 6 м, ассортимент заполнений по группам,
-- состав фурнитуры (загрузка от поставщика: детали, размеры створки, саморезы, цапфы).
SET NAMES utf8mb4;

-- ---------- Хлысты ----------
UPDATE `pw_settings` SET `value` = '6500', `label` = 'Длина хлыста ПВХ-профиля по умолчанию, мм' WHERE `skey` = 'whip_len';
INSERT INTO `pw_settings` (`skey`,`value`,`label`,`grp`,`type`,`sort`) VALUES
('whip_len_reinf','6000','Длина хлыста армирования по умолчанию, мм','calc','number',31);
UPDATE `pw_articles` SET `whip_len` = 6500, `pack_qty` = 6.5 WHERE `role` IN ('frame','sash','mullion','bead','threshold','addon') AND (`whip_len` IS NULL OR `whip_len` = 6000);
UPDATE `pw_articles` SET `whip_len` = 6000, `pack_qty` = 6 WHERE `role` LIKE 'reinf\_%' AND (`whip_len` IS NULL OR `whip_len` = 6500);

-- ---------- Заполнения: группы ассортимента ----------
ALTER TABLE `pw_glass`
  ADD COLUMN `category` VARCHAR(40) NOT NULL DEFAULT 'Стандартные' COMMENT 'Группа в каталоге и в конструкторе' AFTER `kind`,
  ADD COLUMN `note` VARCHAR(255) NULL AFTER `min_area`,
  ADD COLUMN `sort` SMALLINT NOT NULL DEFAULT 100 AFTER `note`;

UPDATE `pw_glass` SET `category` = 'Стандартные', `sort` = 10 WHERE `formula` IN ('4-16-4', '4-10-4-10-4', '4-14-4-14-4');
UPDATE `pw_glass` SET `category` = 'Энергосберегающие', `sort` = 20 WHERE `formula` IN ('4-16-4i', '4-10-4-10-4i', '4-14Ar-4-14Ar-4i');
UPDATE `pw_glass` SET `category` = 'Сэндвич-панели', `sort` = 90 WHERE `kind` = 'panel';

INSERT INTO `pw_glass` (`name`,`kind`,`category`,`formula`,`thickness`,`chambers`,`price_m2`,`weight_m2`,`r_value`,`min_area`,`note`,`sort`,`active`) VALUES
('Мультифункциональный 24 мм','glass','Энергосберегающие','4MF-16-4',24,1,11500,20,0.60,0.3,'Солнцезащита летом + энергосбережение зимой',21,1),
('Двухкамерный мультифункц. + аргон 40 мм','glass','Энергосберегающие','4MF-14Ar-4-14Ar-4i',40,2,19500,30,0.85,0.3,NULL,22,1),
('Шумозащитный 26 мм','glass','Шумозащитные','6-16-4',26,1,10500,25,0.36,0.3,'Стёкла разной толщины гасят разные частоты',30,1),
('Шумозащитный двухкамерный 36 мм','glass','Шумозащитные','6-12-4-10-4',36,2,14500,35,0.51,0.3,NULL,31,1),
('Триплекс снаружи 26 мм','glass','Безопасность (триплекс, закалка)','3.3.1-16-4',26,1,16500,26,0.35,0.3,'Ударостойкое: при разбитии осколки держатся на плёнке',40,1),
('Триплекс 6 мм в стеклопакете 32 мм','glass','Безопасность (триплекс, закалка)','3.3.1-10-4-10-4',32,2,20500,36,0.50,0.3,'Для первых этажей, витрин, детских',41,1),
('Закалённый 24 мм','glass','Безопасность (триплекс, закалка)','4зак-16-4зак',24,1,14500,20,0.35,0.3,'Закалка в 4–5 раз прочнее; размеры — только до заказа',42,1),
('Матовый (сатин) 24 мм','glass','Матовые и узорчатые','4сат-16-4',24,1,10500,20,0.35,0.3,'Для ванных и санузлов',50,1),
('Матовый (сатин) двухкамерный 32 мм','glass','Матовые и узорчатые','4сат-10-4-10-4i',32,2,15500,30,0.59,0.3,NULL,51,1),
('Узорчатый «Кризет» 24 мм','glass','Матовые и узорчатые','4узор-16-4',24,1,10000,20,0.35,0.3,NULL,52,1),
('Тонированный бронза 24 мм','glass','Тонированные и зеркальные','4бронза-16-4',24,1,11000,20,0.35,0.3,'Тонировка в массе',60,1),
('Тонированный графит 24 мм','glass','Тонированные и зеркальные','4графит-16-4',24,1,11000,20,0.35,0.3,NULL,61,1),
('Зеркальный (солнцезащитный) 24 мм','glass','Тонированные и зеркальные','4зерк-16-4',24,1,13000,20,0.36,0.3,'Снаружи зеркальный эффект днём',62,1),
('Тонированный бронза двухкамерный 32 мм','glass','Тонированные и зеркальные','4бронза-10-4-10-4i',32,2,15000,30,0.59,0.3,NULL,63,1),
('Стекло 4 мм (холодное остекление)','glass','Одинарное стекло','М1 4',4,0,4500,10,0.17,0.2,'Только для профилей под одинарное стекло; штапик под 4 мм',80,0),
('Триплекс 6 мм (3.3.1)','glass','Одинарное стекло','3.3.1',6,0,9500,16,0.17,0.2,'Ограждения, перегородки; штапик под 6 мм',81,0),
('Стекло матовое 4 мм','glass','Одинарное стекло','4сат',4,0,6500,10,0.17,0.2,NULL,82,0),
('Сэндвич-панель 24 мм цветная (RAL)','panel','Сэндвич-панели','Панель 24 RAL',24,0,9500,8,0.85,0.2,NULL,91,1);

-- ---------- Состав фурнитуры ----------
-- Детали комплекта по типу открывания и диапазону размера створки (по фальцу).
-- Количество саморезов и запорных цапф задаётся на деталь — так программа считает крепёж и рисует точки прижима.
CREATE TABLE IF NOT EXISTS `pw_hw_items` (
  `id`           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `hardware_id`  INT UNSIGNED NOT NULL,
  `opening`      VARCHAR(20)  NOT NULL DEFAULT 'any' COMMENT 'any, turn, tilt_turn, tilt',
  `sku`          VARCHAR(60)  NULL,
  `name`         VARCHAR(160) NOT NULL,
  `unit`         VARCHAR(10)  NOT NULL DEFAULT 'шт',
  `qty`          DECIMAL(8,2) NOT NULL DEFAULT 1,
  `price`        DECIMAL(12,2) NOT NULL DEFAULT 0,
  `w_from`       SMALLINT UNSIGNED NULL COMMENT 'Ширина створки по фальцу от, мм',
  `w_to`         SMALLINT UNSIGNED NULL,
  `h_from`       SMALLINT UNSIGNED NULL COMMENT 'Высота створки по фальцу от, мм',
  `h_to`         SMALLINT UNSIGNED NULL,
  `screws`       SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Саморезов на 1 деталь',
  `locks`        TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Запорных цапф на 1 деталь',
  `lock_side`    VARCHAR(10)  NOT NULL DEFAULT 'handle' COMMENT 'handle, hinge, top, bottom — где стоят цапфы',
  `note`         VARCHAR(255) NULL,
  `sort`         SMALLINT NOT NULL DEFAULT 0,
  `active`       TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  KEY `idx_hw` (`hardware_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Пример состава (демо, Roto NT): основной комплект поворотно-откидной створки
INSERT INTO `pw_hw_items` (`hardware_id`,`opening`,`sku`,`name`,`qty`,`price`,`w_from`,`w_to`,`h_from`,`h_to`,`screws`,`locks`,`lock_side`,`sort`)
SELECT h.id, x.opening, x.sku, x.name, x.qty, x.price, x.w_from, x.w_to, x.h_from, x.h_to, x.screws, x.locks, x.lock_side, x.sort
FROM `pw_hardware` h JOIN (
  SELECT 'tilt_turn' opening, 'RN-GS-1' sku, 'Основной запор с ручкой (привод)' name, 1 qty, 4200 price, NULL w_from, NULL w_to, 400 h_from, 1000 h_to, 6 screws, 2 locks, 'handle' lock_side, 10 sort UNION ALL
  SELECT 'tilt_turn', 'RN-GS-2', 'Основной запор с ручкой (привод), большой', 1, 4900, NULL, NULL, 1001, 2400, 8, 3, 'handle', 11 UNION ALL
  SELECT 'tilt_turn', 'RN-EV', 'Угловой переключатель', 2, 900, NULL, NULL, NULL, NULL, 4, 1, 'bottom', 20 UNION ALL
  SELECT 'tilt_turn', 'RN-SC-S', 'Ножницы', 1, 3600, 400, 800, NULL, NULL, 6, 1, 'top', 30 UNION ALL
  SELECT 'tilt_turn', 'RN-SC-L', 'Ножницы длинные + средний запор', 1, 4400, 801, 1600, NULL, NULL, 8, 2, 'top', 31 UNION ALL
  SELECT 'tilt_turn', 'RN-HB', 'Петля нижняя с опорой', 1, 1500, NULL, NULL, NULL, NULL, 6, 0, 'hinge', 40 UNION ALL
  SELECT 'tilt_turn', 'RN-HT', 'Петля верхняя (на раму)', 1, 1100, NULL, NULL, NULL, NULL, 4, 0, 'hinge', 41 UNION ALL
  SELECT 'tilt_turn', 'RN-ST', 'Ответная планка запора', 4, 150, NULL, NULL, NULL, NULL, 2, 0, 'handle', 50 UNION ALL
  SELECT 'tilt_turn', 'RN-MV', 'Средний запор вертикальный', 1, 1300, NULL, NULL, 1201, 2400, 4, 1, 'hinge', 60 UNION ALL
  SELECT 'tilt_turn', 'RN-HND', 'Ручка оконная', 1, 1200, NULL, NULL, NULL, NULL, 2, 0, 'handle', 90
) x
WHERE h.name LIKE 'Roto NT%' LIMIT 100;

-- Саморезы фурнитуры: если у фурнитуры загружен состав, крепёж считается по нему, а правила «на створку» отключаются
UPDATE `pw_kit_rules` SET `cond` = 'hw_plain', `note` = CONCAT_WS(' ', `note`, 'Не считается, если у фурнитуры загружен состав.') WHERE `article_id` = (SELECT id FROM (SELECT id FROM `pw_articles` WHERE `sku` = 'СМ-3,9×25' LIMIT 1) a) AND `per` IN ('sash_tilt_turn','sash_turn','sash_tilt');
INSERT INTO `pw_kit_rules` (`name`,`system_id`,`article_id`,`per`,`qty`,`cond`,`round_up`,`note`,`active`,`sort`)
SELECT 'Фурнитура: саморезы по составу комплекта', NULL, id, 'hw_screw', 1, 'any', 1, 'Количество — из состава фурнитуры (столбец «Саморезов»)', 1, 25 FROM `pw_articles` WHERE `sku` = 'СМ-3,9×25' LIMIT 1;
