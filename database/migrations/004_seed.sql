-- Данные версии 4. Поставщики, цены и размеры доборов — ДЕМО, замените на свои.
SET NAMES utf8mb4;

INSERT INTO `pw_suppliers` (`id`,`name`,`contact`,`phone`,`notes`) VALUES
(1,'Proplex (профиль, армирование, доборы)','Менеджер дилерского отдела','+7 (700) 000-00-01','Профиль, армирование, уплотнители, доборы'),
(2,'Стекольный завод (стеклопакеты)','Отдел продаж','+7 (700) 000-00-02','Стеклопакеты и сэндвич-панели по размерам'),
(3,'Поставщик фурнитуры','Менеджер','+7 (700) 000-00-03','Оконная и дверная фурнитура, ручки'),
(4,'Крепёж и расходники','Склад','+7 (700) 000-00-04','Саморезы, соединители, пена, герметик'),
(5,'Подоконники и отливы','Менеджер','+7 (700) 000-00-05','Подоконники, отливы, москитные сетки');

-- Привязка к поставщикам по ролям
UPDATE `pw_articles` SET `supplier_id` = 1 WHERE `role` IN ('frame','sash','mullion','bead','threshold','coupler','reinf_frame','reinf_sash','reinf_mullion','seal_contour','seal_glass');
UPDATE `pw_articles` SET `supplier_id` = 4 WHERE `role` = 'kit';
UPDATE `pw_articles` SET `supplier_id` = 5 WHERE `role` IN ('sill','drip','mosquito');
UPDATE `pw_glass` SET `supplier_id` = 2;
UPDATE `pw_hardware` SET `supplier_id` = 3;

-- Кратность закупки: профиль — хлыст 6 м, армирование — 6 м, уплотнитель — бухта 300 м, крепёж — упаковки
UPDATE `pw_articles` SET `pack_qty` = 6 WHERE `role` IN ('frame','sash','mullion','bead','threshold','coupler','reinf_frame','reinf_sash','reinf_mullion');
UPDATE `pw_articles` SET `pack_qty` = 300 WHERE `role` IN ('seal_contour','seal_glass');
UPDATE `pw_articles` SET `pack_qty` = 1000 WHERE `role` = 'kit' AND `sku` LIKE 'СМ-%';
UPDATE `pw_articles` SET `pack_qty` = 500 WHERE `role` = 'kit' AND `sku` = 'ДГ-6×40';
UPDATE `pw_articles` SET `pack_qty` = 100 WHERE `role` = 'kit' AND `sku` IN ('ПСП','ЗД','ДКП');

-- Армирование: толщина и масса для существующих позиций
UPDATE `pw_articles` SET `thickness_mm` = 1.2, `weight_kg_m` = 0.95 WHERE `sku` IN ('АР-58Р','АР-58С');
UPDATE `pw_articles` SET `thickness_mm` = 1.5, `weight_kg_m` = 1.25 WHERE `sku` IN ('АР-58И','АР-70Р','АР-70С','АР-70И','АР-Д96');
UPDATE `pw_articles` SET `thickness_mm` = 2.0, `weight_kg_m` = 1.75 WHERE `sku` IN ('АР-Д71','АР-Д116');

-- Каталог армирования: дополнительные толщины для систем 58 мм (Optima=1, Basis=2) и 70 мм (3,4,5)
INSERT INTO `pw_articles` (`system_id`,`supplier_id`,`role`,`sku`,`name`,`unit`,`price`,`waste_pct`,`thickness_mm`,`weight_kg_m`,`pack_qty`)
SELECT s.id, 1, r.role, r.sku, r.name, 'м', r.price, 5, r.t, r.kg, 6
FROM (SELECT 1 id UNION ALL SELECT 2) s
JOIN (
  SELECT 'reinf_frame' role, 'АР-58Р-15' sku, 'Армирование рамы 58, 1,5 мм' name, 780 price, 1.5 t, 1.20 kg
  UNION ALL SELECT 'reinf_frame', 'АР-58Р-20', 'Армирование рамы 58, 2,0 мм', 1000, 2.0, 1.60
  UNION ALL SELECT 'reinf_sash', 'АР-58С-15', 'Армирование створки 58, 1,5 мм', 780, 1.5, 1.20
  UNION ALL SELECT 'reinf_sash', 'АР-58С-20', 'Армирование створки 58, 2,0 мм', 1000, 2.0, 1.60
  UNION ALL SELECT 'reinf_mullion', 'АР-58И-20', 'Армирование импоста 58, 2,0 мм', 1050, 2.0, 1.70
) r;
INSERT INTO `pw_articles` (`system_id`,`supplier_id`,`role`,`sku`,`name`,`unit`,`price`,`waste_pct`,`thickness_mm`,`weight_kg_m`,`pack_qty`)
SELECT s.id, 1, r.role, r.sku, r.name, 'м', r.price, 5, r.t, r.kg, 6
FROM (SELECT 3 id UNION ALL SELECT 4 UNION ALL SELECT 5) s
JOIN (
  SELECT 'reinf_frame' role, 'АР-70Р-20' sku, 'Армирование рамы 70, 2,0 мм' name, 1050 price, 2.0 t, 1.80 kg
  UNION ALL SELECT 'reinf_sash', 'АР-70С-20', 'Армирование створки 70, 2,0 мм', 1050, 2.0, 1.80
  UNION ALL SELECT 'reinf_mullion', 'АР-70И-20', 'Армирование импоста 70, 2,0 мм', 1150, 2.0, 1.90
) r;

-- Доборные элементы (общие): addon_size — на сколько мм элемент увеличивает габарит с этой стороны.
-- Соединительные профили (труба, эркер) стоят между изделиями: половина размера относится к каждому изделию.
INSERT INTO `pw_articles` (`system_id`,`supplier_id`,`role`,`sku`,`name`,`unit`,`price`,`waste_pct`,`addon_size`,`pack_qty`) VALUES
(NULL,1,'addon','ПСТ-30','Подставочный профиль 30 мм','м',900,5,30,6),
(NULL,1,'addon','РШ-20','Расширитель 20 мм','м',700,5,20,6),
(NULL,1,'addon','РШ-40','Расширитель 40 мм','м',1100,5,40,6),
(NULL,1,'addon','РШ-60','Расширитель 60 мм','м',1500,5,60,6),
(NULL,1,'addon','РШ-100','Расширитель 100 мм','м',2300,5,100,6),
(NULL,1,'addon','СТ-40','Соединительная труба 40 мм (с армированием)','м',2600,5,40,6),
(NULL,1,'addon','ЭРК-90','Эркерный соединитель 90° (угловой)','м',3200,5,60,6),
(NULL,1,'addon','ЭРК-135','Эркерный соединитель 135°','м',3200,5,60,6),
(NULL,1,'addon','ЭРК-ПОВ','Поворотный эркерный соединитель (90–180°)','м',4800,5,60,6),
(NULL,1,'addon','НЩ-60','Нащельник 60 мм','м',350,5,0,6);
UPDATE `pw_articles` SET `supplier_id` = 1, `addon_size` = 60, `role` = 'addon' WHERE `role` = 'coupler';

INSERT INTO `pw_kit_rules` (`name`,`article_id`,`per`,`qty`,`step_mm`,`offset_mm`,`min_qty`,`cond`,`round_up`,`note`,`sort`)
SELECT 'Доборы: саморезы крепления', id, 'bar_addon', 1, 300, 100, 3, 'any', 1, 'Шаг 300 мм, отступ 100 мм, не меньше 3 на брус добора', 430
FROM `pw_articles` WHERE `sku` = 'СМ-4,8×38' AND `system_id` IS NULL;
UPDATE `pw_kit_rules` SET `per` = 'bar_addon', `name` = 'Доборы и связка: саморезы' WHERE `per` = 'bar_coupler';
DELETE r1 FROM `pw_kit_rules` r1 JOIN `pw_kit_rules` r2 ON r1.per = 'bar_addon' AND r2.per = 'bar_addon' AND r1.id > r2.id;

INSERT INTO `pw_settings` (`skey`,`value`,`label`,`grp`,`type`,`sort`) VALUES
('glass_round_mm','1','Стеклопакет: округлять размер вниз до, мм (1, 2, 5)','glass','number',10),
('glass_min_side','150','Стеклопакет: минимальная сторона, мм','glass','number',20),
('glass_max_ratio','8','Стеклопакет: макс. соотношение сторон','glass','number',30),
('mount_gap_side','20','Проём: монтажный зазор слева и справа, мм (каждый)','opening','number',10),
('mount_gap_top','20','Проём: монтажный зазор сверху, мм','opening','number',20),
('mount_gap_bottom','30','Проём: монтажный зазор снизу, мм (без подставочного профиля)','opening','number',30),
('mount_gap_door_bottom','10','Проём: зазор снизу для двери, мм','opening','number',40);
