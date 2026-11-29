-- Данные версии 3. ЦЕНЫ — ДЕМО. Геометрию дверных систем сверьте с техкаталогом Proplex.
-- Источник артикулов: proplex.ru — OUT-DOOR: рама PR 1.071 (71 мм), створка PR 2.116 — открывание наружу
-- (замок с дорнмассом 40 мм), PR 2.096 — облегчённая, открывание внутрь (дорнмасс 25 мм).
SET NAMES utf8mb4;

UPDATE `pw_systems` SET `threshold_add` = 0;

INSERT INTO `pw_systems` (`id`,`code`,`name`,`kind`,`depth_mm`,`chambers`,`glass_min`,`glass_max`,`frame_h`,`sash_h`,`mullion_h`,`sash_overlap`,`glass_bite`,`mullion_add`,`mullion_joint`,`threshold_h`,`threshold_add`,`weld_allow`,`reinf_inset`,`max_sash_w`,`max_sash_h`,`max_sash_kg`,`sort`) VALUES
(6,'OUTDOOR-116','ПРОПЛЕКС OUT-DOOR, створка 116 (наружу)','door',58,3,4,34,71,116,82,8,15,3,'mech',20,0,3,60,1100,2400,130,60),
(7,'OUTDOOR-96','ПРОПЛЕКС OUT-DOOR, створка 96 (внутрь)','door',58,3,4,34,71,96,82,8,15,3,'mech',20,0,3,60,1000,2300,100,70);

INSERT INTO `pw_articles` (`system_id`,`role`,`sku`,`name`,`unit`,`price`,`waste_pct`,`glass_from`,`glass_to`) VALUES
(6,'frame','PR 1.071','Рама дверная 71 мм','м',2100,8,NULL,NULL),
(6,'sash','PR 2.116','Створка дверная 116 мм (наружу)','м',2950,8,NULL,NULL),
(6,'mullion','PR 3.082','Импост 82 мм','м',1950,8,NULL,NULL),
(6,'bead','ШТ-58','Штапик 58 (под СП/панель 4–34)','м',380,10,4,34),
(6,'reinf_frame','АР-Д71','Армирование дверной рамы, 2 мм','м',1150,5,NULL,NULL),
(6,'reinf_sash','АР-Д116','Армирование дверной створки, 2 мм','м',1350,5,NULL,NULL),
(6,'reinf_mullion','АР-58И','Армирование импоста 58, 1,5 мм','м',780,5,NULL,NULL),
(6,'seal_contour','УП-58','Уплотнитель притвора (рама + створка)','м',120,5,NULL,NULL),
(6,'seal_glass','255','Уплотнитель остекления 4 мм','м',90,5,NULL,NULL),
(6,'threshold','ПОР-20','Порог алюминиевый низкий 20 мм','м',4500,5,NULL,NULL),
(7,'frame','PR 1.071','Рама дверная 71 мм','м',2100,8,NULL,NULL),
(7,'sash','PR 2.096','Створка дверная 96 мм (внутрь)','м',2550,8,NULL,NULL),
(7,'mullion','PR 3.082','Импост 82 мм','м',1950,8,NULL,NULL),
(7,'bead','ШТ-58','Штапик 58 (под СП/панель 4–34)','м',380,10,4,34),
(7,'reinf_frame','АР-Д71','Армирование дверной рамы, 2 мм','м',1150,5,NULL,NULL),
(7,'reinf_sash','АР-Д96','Армирование дверной створки, 1,5 мм','м',1100,5,NULL,NULL),
(7,'reinf_mullion','АР-58И','Армирование импоста 58, 1,5 мм','м',780,5,NULL,NULL),
(7,'seal_contour','УП-58','Уплотнитель притвора (рама + створка)','м',120,5,NULL,NULL),
(7,'seal_glass','255','Уплотнитель остекления 4 мм','м',90,5,NULL,NULL),
(7,'threshold','ПОР-20','Порог алюминиевый низкий 20 мм','м',4500,5,NULL,NULL),
(NULL,'coupler','СП-60','Соединительный профиль (связка изделий)','м',1200,5,NULL,NULL);

-- Крепёж и расходники
INSERT INTO `pw_articles` (`system_id`,`role`,`sku`,`name`,`unit`,`price`,`waste_pct`) VALUES
(NULL,'kit','СМ-4,2×13','Саморез 4,2×13 со сверлом (армирование)','шт',6,3),
(NULL,'kit','СМ-4,2×19','Саморез 4,2×19 со сверлом (соединители)','шт',8,3),
(NULL,'kit','СМ-3,9×25','Саморез 3,9×25 (фурнитура)','шт',7,3),
(NULL,'kit','СМ-4,2×16П','Саморез 4,2×16 с прессшайбой (отлив)','шт',10,3),
(NULL,'kit','СМ-4,8×38','Саморез 4,8×38 (соединительный профиль)','шт',12,3),
(NULL,'kit','ДГ-6×40','Дюбель-гвоздь 6×40 (анкерные пластины)','шт',25,3),
(NULL,'kit','СИК','Соединитель импоста крестовой','шт',600,0),
(NULL,'kit','ПТИ','Прокладка торцевая импоста','шт',40,0),
(NULL,'kit','СПОР','Соединитель порога (комплект на угол)','шт',900,0),
(NULL,'kit','ДКП','Дренажная крышка порога','шт',30,0),
(NULL,'kit','ЗПД','Заглушки подоконника (пара)','компл',300,0),
(NULL,'kit','ГС','Герметик силиконовый, туба 280 мл','шт',1800,0),
(NULL,'kit','БЗ','Защёлка балконная','шт',700,0),
(NULL,'kit','РР','Ручка-ракушка (снаружи балконной двери)','шт',600,0);

INSERT INTO `pw_glass` (`name`,`kind`,`formula`,`thickness`,`chambers`,`price_m2`,`weight_m2`,`min_area`) VALUES
('Сэндвич-панель 24 мм белая','panel','Панель 24',24,0,6500,8,0.30),
('Сэндвич-панель 32 мм белая','panel','Панель 32',32,0,7500,9,0.30),
('Сэндвич-панель 24 мм ламинированная','panel','Панель 24 лам.',24,0,11000,8,0.30);

INSERT INTO `pw_hardware` (`name`,`kind`,`price_turn`,`price_tilt_turn`,`price_tilt`,`price_handle`,`price_mid_lock`,`price_lock`,`price_cylinder`,`price_hinge`,`price_closer`,`hinge_4_from`,`mid_lock_from`,`mid_lock_step`,`max_sash_kg`) VALUES
('Дверная эконом (Vorne): замок + гарнитур','door',0,0,0,3500,0,16000,2500,2200,12000,2100,1200,800,100),
('Дверная Roto: многозапорный замок + гарнитур','door',0,0,0,6000,0,28000,4500,3500,18000,2100,1200,800,150);

INSERT INTO `pw_sash_limits` (`system_id`,`sash_type`,`min_w`,`max_w`,`min_h`,`max_h`,`max_ratio`) VALUES
(NULL,'door',600,1100,1800,2400,0);

-- Стыковки: импост механический — понятные правила вместо «2 соединителя на импост»
UPDATE `pw_kit_rules` SET `name` = 'Т-стык импоста: соединитель', `per` = 'joint_t_mech', `qty` = 1,
  `note` = 'Каждый торец импоста, который упирается в раму или другой импост' WHERE `id` = 1;

INSERT INTO `pw_kit_rules` (`name`,`article_id`,`per`,`qty`,`step_mm`,`offset_mm`,`min_qty`,`cond`,`round_up`,`note`,`sort`)
SELECT x.name, a.id, x.per, x.qty, x.step_mm, x.offset_mm, x.min_qty, x.cond, x.round_up, x.note, x.sort
FROM (
  SELECT 'Армирование рамы: саморезы' name, 'СМ-4,2×13' sku, 'bar_frame' per, 1 qty, 300 step_mm, 50 offset_mm, 3 min_qty, 'any' cond, 1 round_up, 'Шаг 300 мм, отступ 50 мм от торца, не меньше 3 на брус' note, 100 sort
  UNION ALL SELECT 'Армирование створки: саморезы', 'СМ-4,2×13', 'bar_sash', 1, 300, 50, 3, 'any', 1, 'Шаг 300 мм, отступ 50 мм от торца, не меньше 3 на брус', 110
  UNION ALL SELECT 'Армирование импоста: саморезы', 'СМ-4,2×13', 'bar_mullion', 1, 300, 50, 2, 'any', 1, 'Шаг 300 мм, отступ 50 мм, не меньше 2', 120
  UNION ALL SELECT 'Т-стык импоста: саморезы', 'СМ-4,2×19', 'joint_t_mech', 2, NULL, 0, 0, 'any', 1, 'Крепят соединитель к раме/импосту', 130
  UNION ALL SELECT 'Т-стык импоста: торцевая прокладка', 'ПТИ', 'joint_t_mech', 1, NULL, 0, 0, 'any', 1, 'Герметизирует стык импоста', 140
  UNION ALL SELECT 'Крестовой стык импостов: соединитель', 'СИК', 'joint_cross', 1, NULL, 0, 0, 'any', 1, 'Когда вертикальный и горизонтальный импост пересекаются', 150
  UNION ALL SELECT 'Крестовой стык: саморезы', 'СМ-4,2×19', 'joint_cross', 4, NULL, 0, 0, 'any', 1, NULL, 160
  UNION ALL SELECT 'Импост в створке: соединитель', 'СИ', 'joint_sash_mullion', 1, NULL, 0, 0, 'any', 1, 'Импост внутри створки (балконная дверь, дверь со вставкой)', 170
  UNION ALL SELECT 'Импост в створке: саморезы', 'СМ-4,2×19', 'joint_sash_mullion', 2, NULL, 0, 0, 'any', 1, NULL, 180
  UNION ALL SELECT 'Порог: соединитель с рамой', 'СПОР', 'joint_threshold', 1, NULL, 0, 0, 'any', 1, 'Механическое соединение порога со стойкой рамы', 190
  UNION ALL SELECT 'Порог: саморезы', 'СМ-4,2×19', 'joint_threshold', 3, NULL, 0, 0, 'any', 1, NULL, 200
  UNION ALL SELECT 'Порог: дренажные крышки', 'ДКП', 'door_leaf', 2, NULL, 0, 0, 'any', 1, NULL, 210
  UNION ALL SELECT 'Фурнитура: саморезы на пов.-откидную створку', 'СМ-3,9×25', 'sash_tilt_turn', 24, NULL, 0, 0, 'any', 1, NULL, 300
  UNION ALL SELECT 'Фурнитура: саморезы на поворотную створку', 'СМ-3,9×25', 'sash_turn', 18, NULL, 0, 0, 'any', 1, NULL, 310
  UNION ALL SELECT 'Фурнитура: саморезы на откидную створку', 'СМ-3,9×25', 'sash_tilt', 12, NULL, 0, 0, 'any', 1, NULL, 320
  UNION ALL SELECT 'Фурнитура: саморезы на дверную створку', 'СМ-3,9×25', 'door_leaf', 36, NULL, 0, 0, 'any', 1, 'Замок, петли, ответные планки', 330
  UNION ALL SELECT 'Балконная дверь: защёлка', 'БЗ', 'balcony_door', 1, NULL, 0, 0, 'any', 1, NULL, 340
  UNION ALL SELECT 'Балконная дверь: ручка-ракушка', 'РР', 'balcony_door', 1, NULL, 0, 0, 'any', 1, NULL, 350
  UNION ALL SELECT 'Подоконник: торцевые заглушки', 'ЗПД', 'sill', 1, NULL, 0, 0, 'any', 1, NULL, 400
  UNION ALL SELECT 'Отлив: саморезы с прессшайбой', 'СМ-4,2×16П', 'drip_m', 3.4, NULL, 0, 0, 'any', 1, '≈ каждые 300 мм', 410
  UNION ALL SELECT 'Связка изделий: саморезы', 'СМ-4,8×38', 'bar_coupler', 1, 300, 100, 3, 'any', 1, 'Шаг 300 мм, отступ 100 мм', 420
  UNION ALL SELECT 'Монтаж: дюбели для анкерных пластин', 'ДГ-6×40', 'frame_m', 2.9, NULL, 0, 0, 'install', 1, '2 на пластину', 500
  UNION ALL SELECT 'Монтаж: герметик (отлив, наружный шов)', 'ГС', 'frame_m', 0.17, NULL, 0, 0, 'install', 1, '≈ 1 туба на 6 м периметра', 510
) x JOIN `pw_articles` a ON a.sku = x.sku AND a.system_id IS NULL;

UPDATE `pw_kit_rules` SET `sort` = 135 WHERE `id` = 1;
UPDATE `pw_kit_rules` SET `sort` = 220 WHERE `id` IN (2, 3);
UPDATE `pw_kit_rules` SET `sort` = 360 WHERE `id` = 4;
UPDATE `pw_kit_rules` SET `sort` = 520 WHERE `id` IN (5, 6, 7);
UPDATE `pw_kit_rules` SET `note` = 'Под каждый стеклопакет/панель' WHERE `id` = 2;
UPDATE `pw_kit_rules` SET `note` = '≈ одна пластина на 0,7 м периметра' WHERE `id` = 7;

INSERT INTO `pw_settings` (`skey`,`value`,`label`,`grp`,`type`,`sort`) VALUES
('default_door_system_id','6','Дверная система по умолчанию','defaults','system',15),
('default_door_hardware_id','5','Дверная фурнитура по умолчанию','defaults','hardware',35),
('default_panel_id','7','Сэндвич-панель по умолчанию (для нижней части двери)','defaults','glass',25);
UPDATE `pw_kit_rules` SET `per` = 'sash_window', `name` = 'Накладки на петли: на оконную створку' WHERE `id` = 4;
