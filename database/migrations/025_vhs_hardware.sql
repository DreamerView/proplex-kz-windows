-- Версия 27: фурнитура VHS (каталог «VHS Hardware Systems») и геометрия деталей состава фурнитуры.
--
-- Новые поля детали состава (pw_hw_items):
--   part_len   — длина детали L, мм (привод, ножницы, промежуточное запирание; у угла — плечо по вертикали);
--   part_len2  — второе плечо углового переключателя (по горизонтали), мм;
--   part_from  — отступ начала детали от угла её стороны, мм; пусто у привода — по центру ручки;
--   cam_pos    — где на детали цапфы, мм от начала детали через запятую; у углов «v:100» (вертикальное плечо),
--                «h:60» (горизонтальное); пусто — цапфы равномерно по длине;
--   per        — item: количество как указано; lock: на каждую цапфу комплекта (ответные планки);
--   strike_own — у цапфы детали своя ответная планка (не считается в «на каждую цапфу»).
-- Стороны: handle — сторона ручки (от низа вверх), hinge — сторона петель (от низа), top — верх (от угла петель к ручке),
--   bottom — низ (от угла ручки к петлям), corner_th / corner_bh — верхний / нижний угол со стороны ручки,
--   corner_tp / corner_bp — углы со стороны петель. У откидной (фрамуги) ручка сверху: top — по центру ручки.
--
-- Из каталога VHS: артикулы, диапазоны размеров по фальцу (FFH — высота, FFB — ширина), длины L, число цапф,
-- плечи углов 155×130 и 155×35. Где на детали стоят цапфы (мм), каталог не даёт — положения ориентировочные по рисункам,
-- число саморезов — типовое; всё правится в «Материалы и цены → Фурнитура → Состав». Цены — 0: впишите свои.
-- Перекрывающиеся диапазоны каталога (VGR-S, VTA) разведены, чтобы на размер подбиралась одна деталь.
SET NAMES utf8mb4;

ALTER TABLE `pw_hw_items`
  ADD COLUMN `part_len` SMALLINT UNSIGNED NULL AFTER `lock_side`,
  ADD COLUMN `part_len2` SMALLINT UNSIGNED NULL AFTER `part_len`,
  ADD COLUMN `part_from` SMALLINT NULL AFTER `part_len2`,
  ADD COLUMN `cam_pos` VARCHAR(120) NULL AFTER `part_from`,
  ADD COLUMN `per` VARCHAR(10) NOT NULL DEFAULT 'item' AFTER `cam_pos`,
  ADD COLUMN `strike_own` TINYINT(1) NOT NULL DEFAULT 0 AFTER `per`;

ALTER TABLE `pw_hardware` ADD COLUMN `falz_deduct` SMALLINT NOT NULL DEFAULT 0 AFTER `max_sash_kg`;

INSERT INTO `pw_suppliers` (`name`,`contact`,`phone`,`email`,`notes`,`active`)
SELECT 'VHS (фурнитура)', NULL, NULL, NULL, 'VHS Hardware Systems — оконная фурнитура', 1
WHERE NOT EXISTS (SELECT 1 FROM `pw_suppliers` WHERE `name` LIKE 'VHS%');

INSERT INTO `pw_hardware` (`name`,`kind`,`supplier_id`,`price_turn`,`price_tilt_turn`,`price_tilt`,`price_handle`,`price_mid_lock`,`price_lock`,`price_cylinder`,`price_hinge`,`price_closer`,
  `hinge_4_from`,`mid_lock_from`,`mid_lock_step`,`max_sash_kg`,`falz_deduct`,`active`)
VALUES ('VHS — стандарт', 'window', (SELECT id FROM pw_suppliers WHERE name LIKE 'VHS%' LIMIT 1), 0,0,0,0,0,0,0,0,0, 2100, 1200, 800, 100, 0, 1);
SET @hw = LAST_INSERT_ID();

INSERT INTO `pw_hw_items` (`hardware_id`,`opening`,`sku`,`name`,`unit`,`qty`,`price`,`w_from`,`w_to`,`h_from`,`h_to`,`screws`,`locks`,`lock_side`,
  `part_len`,`part_len2`,`part_from`,`cam_pos`,`per`,`strike_own`,`note`,`sort`,`active`) VALUES
-- ===== Поворотно-откидная (каталог, стр. 8, 19–23, 27–28) =====
-- 1 · Поворотно-откидной запор (привод, дорнмасс 15) — по высоте по фальцу, на стороне ручки, по центру ручки
(@hw,'tilt_turn','VGR-1','Поворотно-откидной запор VGR-1, L 420','шт',1,0,NULL,NULL,480,730,6,0,'handle',420,NULL,NULL,NULL,'item',0,'FFH 480–730',10,1),
(@hw,'tilt_turn','VGR-2','Поворотно-откидной запор VGR-2, L 870','шт',1,0,NULL,NULL,731,1180,6,1,'handle',870,NULL,NULL,'679','item',0,'FFH 730–1180',11,1),
(@hw,'tilt_turn','VGR-S','Поворотно-откидной запор VGR-S, L 1090','шт',1,0,NULL,NULL,950,1400,6,1,'handle',1090,NULL,NULL,'850','item',0,'FFH 950–1400 — вариант вместо VGR-2/3, включите при необходимости',12,0),
(@hw,'tilt_turn','VGR-3','Поворотно-откидной запор VGR-3, L 1320','шт',1,0,NULL,NULL,1181,1630,8,1,'handle',1320,NULL,NULL,'1030','item',0,'FFH 1180–1630',13,1),
(@hw,'tilt_turn','VGR-4','Поворотно-откидной запор VGR-4, L 1770','шт',1,0,NULL,NULL,1631,2080,8,2,'handle',1770,NULL,NULL,'389,1381','item',0,'FFH 1630–2080',14,1),
(@hw,'tilt_turn','VGR-5','Поворотно-откидной запор VGR-5, L 2040','шт',1,0,NULL,NULL,2081,2350,8,2,'handle',2040,NULL,NULL,'449,1591','item',0,'FFH 1900–2350',15,1),
-- 4 · Угловой переключатель VCD-1, 155 SK1 × 130: верхний угол со стороны ручки, цапфа на вертикальном плече 155
(@hw,'tilt_turn','VCD-1','Угловой переключатель VCD-1, 155 SK1 × 130','шт',1,0,NULL,NULL,NULL,NULL,4,1,'corner_th',155,130,NULL,'v:100','item',0,'FFB 375–1485, FFH 480–2350',20,1),
-- 2 · Ножницы VMK — по ширине по фальцу, на верху от угла петель
(@hw,'tilt_turn','VMK-1','Ножницы VMK-1, L 520','шт',1,0,375,650,NULL,NULL,6,0,'top',520,NULL,0,NULL,'item',0,'FFB 375–650',30,1),
(@hw,'tilt_turn','VMK-2','Ножницы VMK-2, L 710','шт',1,0,651,840,NULL,NULL,6,0,'top',710,NULL,0,NULL,'item',0,'FFB 565–840',31,1),
(@hw,'tilt_turn','VMK-3','Ножницы VMK-3, L 915','шт',1,0,841,1045,NULL,NULL,7,1,'top',915,NULL,0,'825','item',0,'FFB 770–1045',32,1),
(@hw,'tilt_turn','VMK-4','Ножницы VMK-4, L 1135','шт',1,0,1046,1265,NULL,NULL,7,1,'top',1135,NULL,0,'1045','item',0,'FFB 990–1265',33,1),
(@hw,'tilt_turn','VMK-5','Ножницы VMK-5, L 1355','шт',1,0,1266,1485,NULL,NULL,8,2,'top',1355,NULL,0,'678,1265','item',0,'FFB 1210–1485',34,1),
-- 7 · Дополнительный элемент VIL (верх, между углом и ножницами)
(@hw,'tilt_turn','VIL','Дополнительный элемент VIL, L 490','шт',1,0,390,660,NULL,NULL,4,1,'top',490,NULL,NULL,NULL,'item',0,'SK0/SK1, 390–660 мм — применение уточните по схеме, включите при необходимости',35,0),
-- 3 · Промежуточное запирание VOK — угол со стороны ручки снизу (плечо 130) и планка по низу, по ширине
(@hw,'tilt_turn','VOK-0','Промежуточное запирание VOK-0, L 250','шт',1,0,400,850,NULL,NULL,4,1,'corner_bh',130,250,NULL,'h:125','item',0,'FFB 400–850',40,1),
(@hw,'tilt_turn','VOK-1','Промежуточное запирание VOK-1, L 510','шт',1,0,851,1300,NULL,NULL,5,2,'corner_bh',130,510,NULL,'h:128,h:383','item',0,'FFB 850–1300',41,1),
(@hw,'tilt_turn','VOK-2','Промежуточное запирание VOK-2, L 775','шт',1,0,1301,1500,NULL,NULL,6,2,'corner_bh',130,775,NULL,'h:194,h:581','item',0,'FFB 1200–1500',42,1),
(@hw,'tilt_turn','VOK-3','Промежуточное запирание VOK-3, L 1070','шт',1,0,1501,1700,NULL,NULL,7,3,'corner_bh',130,1070,NULL,'h:178,h:535,h:892','item',0,'FFB 1400–1700',43,1),
(@hw,'tilt_turn','VOK-4','Промежуточное запирание VOK-4, L 1350','шт',1,0,1701,2050,NULL,NULL,8,3,'corner_bh',130,1350,NULL,'h:225,h:675,h:1125','item',0,'FFB 1600–2050',44,1),
(@hw,'tilt_turn','VOK-5','Промежуточное запирание VOK-5, L 1750','шт',1,0,2051,2350,NULL,NULL,9,3,'corner_bh',130,1750,NULL,'h:292,h:875,h:1458','item',0,'FFB 2000–2350',45,1),
-- 29 / 30 · Вертикальный замок VAK и вертикальная ответная планка VY — для высоких створок
(@hw,'tilt_turn','VAK','Вертикально-откидной замок VAK','шт',1,0,NULL,NULL,1201,NULL,3,1,'handle',200,NULL,140,'100','item',1,'со своей ответной планкой VY',50,1),
(@hw,'tilt_turn','VY','Вертикальная ответная планка VY (9/13)','шт',1,0,NULL,NULL,1201,NULL,2,0,'handle',NULL,NULL,NULL,NULL,'item',0,'к замку VAK',51,1),
-- 9 / 10 · Микролифт с блокиратором ошибочных действий и его ответная планка
(@hw,'tilt_turn','VKKE','Микролифт и блокиратор ошибочных действий VKKE','шт',1,0,NULL,NULL,NULL,NULL,2,0,'handle',60,NULL,40,NULL,'item',0,NULL,55,1),
(@hw,'tilt_turn','VKEK','Ответная планка микролифта VKEK (9/13)','шт',1,0,NULL,NULL,NULL,NULL,2,0,'handle',NULL,NULL,NULL,NULL,'item',0,NULL,56,1),
-- 11–15 · Петли
(@hw,'tilt_turn','VUM','Верхняя петля створки VUM','шт',1,0,NULL,NULL,NULL,NULL,3,0,'hinge',NULL,NULL,NULL,NULL,'item',0,NULL,60,1),
(@hw,'tilt_turn','VUMF','Верхняя петля рамы VUMF','шт',1,0,NULL,NULL,NULL,NULL,4,0,'hinge',NULL,NULL,NULL,NULL,'item',0,NULL,61,1),
(@hw,'tilt_turn','VKM-1','Нижняя петля рамы VKM-1','шт',1,0,NULL,NULL,NULL,NULL,5,0,'hinge',NULL,NULL,NULL,NULL,'item',0,'до 100 кг',62,1),
(@hw,'tilt_turn','VKM-3','Нижняя петля рамы VKM-3 (130 кг)','шт',1,0,NULL,NULL,NULL,NULL,5,0,'hinge',NULL,NULL,NULL,NULL,'item',0,'для тяжёлых створок — вместо VKM-1',63,0),
(@hw,'tilt_turn','VKM-2','Нижняя петля створки VKM-2','шт',1,0,NULL,NULL,NULL,NULL,4,0,'hinge',NULL,NULL,NULL,NULL,'item',0,NULL,64,1),
(@hw,'tilt_turn','VKP','Комплект петлевых декоров VKP','компл',1,0,NULL,NULL,NULL,NULL,0,0,'hinge',NULL,NULL,NULL,NULL,'item',0,NULL,65,1),

-- ===== Поворотная (стр. 10, 26) =====
-- 26 · Поворотный запор VTA — по высоте по фальцу, на стороне ручки; цапфы равномерно (в стороне от ручки)
(@hw,'turn','VTA-1','Поворотный запор VTA-1, L 400','шт',1,0,NULL,NULL,300,550,6,2,'handle',400,NULL,NULL,NULL,'item',0,'FFH 300–600',110,1),
(@hw,'turn','VTA-2','Поворотный запор VTA-2, L 600','шт',1,0,NULL,NULL,551,750,6,2,'handle',600,NULL,NULL,NULL,'item',0,'FFH 500–800',111,1),
(@hw,'turn','VTA-3','Поворотный запор VTA-3, L 800','шт',1,0,NULL,NULL,751,950,6,2,'handle',800,NULL,NULL,NULL,'item',0,'FFH 700–1000',112,1),
(@hw,'turn','VTA-4','Поворотный запор VTA-4, L 1000','шт',1,0,NULL,NULL,951,1150,8,3,'handle',1000,NULL,NULL,NULL,'item',0,'FFH 900–1200',113,1),
(@hw,'turn','VTA-5','Поворотный запор VTA-5, L 1200','шт',1,0,NULL,NULL,1151,1350,8,3,'handle',1200,NULL,NULL,NULL,'item',0,'FFH 1100–1400',114,1),
(@hw,'turn','VTA-6','Поворотный запор VTA-6, L 1400','шт',1,0,NULL,NULL,1351,1550,8,3,'handle',1400,NULL,NULL,NULL,'item',0,'FFH 1300–1600',115,1),
(@hw,'turn','VTA-7','Поворотный запор VTA-7, L 1600','шт',1,0,NULL,NULL,1551,1750,8,3,'handle',1600,NULL,NULL,NULL,'item',0,'FFH 1500–1800',116,1),
(@hw,'turn','VTA-8','Поворотный запор VTA-8, L 1800','шт',1,0,NULL,NULL,1751,1950,10,4,'handle',1800,NULL,NULL,NULL,'item',0,'FFH 1700–2000',117,1),
(@hw,'turn','VTA-9','Поворотный запор VTA-9, L 2000','шт',1,0,NULL,NULL,1951,2150,10,4,'handle',2000,NULL,NULL,NULL,'item',0,'FFH 1900–2200',118,1),
(@hw,'turn','VTA-10','Поворотный запор VTA-10, L 2200','шт',1,0,NULL,NULL,2151,2400,10,4,'handle',2200,NULL,NULL,NULL,'item',0,'FFH 2100–2400',119,1),
-- Углы для запирания по верху и низу (по схеме — по желанию)
(@hw,'turn','VCD-3','Угловой переключатель VCD-3, 155 × 130 SK1 (верх)','шт',1,0,NULL,NULL,NULL,NULL,4,1,'corner_th',155,130,NULL,'h:90','item',0,'запирание по верху — включите при необходимости',120,0),
(@hw,'turn','VCD-3','Угловой переключатель VCD-3, 155 × 130 SK1 (низ)','шт',1,0,NULL,NULL,NULL,NULL,4,1,'corner_bh',155,130,NULL,'h:90','item',0,'запирание по низу — включите при необходимости',121,0),
-- 18, 12–15, 32–33 · Петли
(@hw,'turn','VAM','Регулируемая верхняя петля створки VAM','шт',1,0,NULL,NULL,NULL,NULL,3,0,'hinge',NULL,NULL,NULL,NULL,'item',0,NULL,130,1),
(@hw,'turn','VUMF','Верхняя петля рамы VUMF','шт',1,0,NULL,NULL,NULL,NULL,4,0,'hinge',NULL,NULL,NULL,NULL,'item',0,NULL,131,1),
(@hw,'turn','VKM-1','Нижняя петля рамы VKM-1','шт',1,0,NULL,NULL,NULL,NULL,5,0,'hinge',NULL,NULL,NULL,NULL,'item',0,NULL,132,1),
(@hw,'turn','VKM-2','Нижняя петля створки VKM-2','шт',1,0,NULL,NULL,NULL,NULL,4,0,'hinge',NULL,NULL,NULL,NULL,'item',0,NULL,133,1),
(@hw,'turn','VKP','Комплект петлевых декоров VKP','компл',1,0,NULL,NULL,NULL,NULL,0,0,'hinge',NULL,NULL,NULL,NULL,'item',0,NULL,134,1),
(@hw,'turn','VGM','Среднеприжимная петля VGM','шт',1,0,NULL,NULL,1600,NULL,4,0,'hinge',NULL,NULL,NULL,NULL,'item',0,'для высоких створок',135,1),
(@hw,'turn','VGMK','Ответная планка среднеприжимной петли VGMK (9/13)','шт',1,0,NULL,NULL,1600,NULL,3,0,'hinge',NULL,NULL,NULL,NULL,'item',0,NULL,136,1),

-- ===== Откидная — фрамуга (стр. 18) =====
-- Поворотный запор VTA по ширине — по верху, по центру ручки
(@hw,'tilt','VTA-1','Поворотный запор VTA-1, L 400 (фрамуга)','шт',1,0,300,550,NULL,NULL,6,2,'top',400,NULL,NULL,NULL,'item',0,'по ширине по фальцу',210,1),
(@hw,'tilt','VTA-2','Поворотный запор VTA-2, L 600 (фрамуга)','шт',1,0,551,750,NULL,NULL,6,2,'top',600,NULL,NULL,NULL,'item',0,NULL,211,1),
(@hw,'tilt','VTA-3','Поворотный запор VTA-3, L 800 (фрамуга)','шт',1,0,751,950,NULL,NULL,6,2,'top',800,NULL,NULL,NULL,'item',0,NULL,212,1),
(@hw,'tilt','VTA-4','Поворотный запор VTA-4, L 1000 (фрамуга)','шт',1,0,951,1150,NULL,NULL,8,3,'top',1000,NULL,NULL,NULL,'item',0,NULL,213,1),
(@hw,'tilt','VTA-5','Поворотный запор VTA-5, L 1200 (фрамуга)','шт',1,0,1151,1350,NULL,NULL,8,3,'top',1200,NULL,NULL,NULL,'item',0,NULL,214,1),
(@hw,'tilt','VTA-6','Поворотный запор VTA-6, L 1400 (фрамуга)','шт',1,0,1351,1550,NULL,NULL,8,3,'top',1400,NULL,NULL,NULL,'item',0,NULL,215,1),
(@hw,'tilt','VTA-7','Поворотный запор VTA-7, L 1600 (фрамуга)','шт',1,0,1551,1750,NULL,NULL,8,3,'top',1600,NULL,NULL,NULL,'item',0,NULL,216,1),
(@hw,'tilt','VTA-8','Поворотный запор VTA-8, L 1800 (фрамуга)','шт',1,0,1751,1950,NULL,NULL,10,4,'top',1800,NULL,NULL,NULL,'item',0,NULL,217,1),
(@hw,'tilt','VTA-9','Поворотный запор VTA-9, L 2000 (фрамуга)','шт',1,0,1951,2150,NULL,NULL,10,4,'top',2000,NULL,NULL,NULL,'item',0,NULL,218,1),
(@hw,'tilt','VTA-10','Поворотный запор VTA-10, L 2200 (фрамуга)','шт',1,0,2151,2400,NULL,NULL,10,4,'top',2200,NULL,NULL,NULL,'item',0,NULL,219,1),
-- 4 · Углы по верху (два), цапфы на вертикальных плечах
(@hw,'tilt','VCD-1','Угловой переключатель VCD-1, 155 SK1 × 130','шт',2,0,NULL,NULL,NULL,NULL,4,1,'corner_th',155,130,NULL,'v:100','item',0,'по обоим верхним углам',220,1),
-- 34 · Фрамужные ножницы (по бокам), 11 / 12 — петли по низу
(@hw,'tilt','VVM','Фрамужная ножница VVM','шт',2,0,NULL,NULL,NULL,NULL,4,0,'hinge',NULL,NULL,NULL,NULL,'item',0,'по одной с каждой стороны',230,1),
(@hw,'tilt','VUM','Петля створки VUM (низ фрамуги)','шт',2,0,NULL,NULL,NULL,NULL,3,0,'bottom',NULL,NULL,NULL,NULL,'item',0,NULL,231,1),
(@hw,'tilt','VUMF','Петля рамы VUMF (низ фрамуги)','шт',2,0,NULL,NULL,NULL,NULL,4,0,'bottom',NULL,NULL,NULL,NULL,'item',0,NULL,232,1),

-- ===== Общее =====
-- 35 · Ответные планки — по одной на каждую цапфу (кроме деталей со своей планкой)
(@hw,'any','VKK','Ответная планка VKK (9/13)','шт',1,0,NULL,NULL,NULL,NULL,2,0,'handle',NULL,NULL,NULL,NULL,'lock',0,'по одной на цапфу',300,1),
(@hw,'any','HANDLE','Ручка оконная (в каталоге VHS нет — укажите свою)','шт',1,0,NULL,NULL,NULL,NULL,0,0,'handle',NULL,NULL,NULL,NULL,'item',0,'винты ручки в комплекте ручки',310,1);
