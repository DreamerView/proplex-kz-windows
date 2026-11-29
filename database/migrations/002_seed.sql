-- Данные версии 2: комплектующие, правила комплектации, ограничения створок, настройки компании и КП.
-- ЦЕНЫ — ДЕМО, замените на свои в разделе «Материалы и цены».
SET NAMES utf8mb4;

-- Штапики: диапазон толщины стеклопакета (подбор штапика по СП)
UPDATE `pw_articles` SET `glass_from` = 4,  `glass_to` = 34 WHERE `role` = 'bead' AND `sku` = 'ШТ-58';
UPDATE `pw_articles` SET `glass_from` = 33, `glass_to` = 42, `name` = 'Штапик 70 (под СП 33–42)' WHERE `role` = 'bead' AND `sku` = 'ШТ-70';
INSERT INTO `pw_articles` (`system_id`,`role`,`sku`,`name`,`unit`,`price`,`waste_pct`,`glass_from`,`glass_to`) VALUES
(3,'bead','ШТ-70/32','Штапик 70 (под СП 12–32)','м',430,10,12,32),
(4,'bead','ШТ-70/32','Штапик 70 (под СП 12–32)','м',430,10,12,32),
(5,'bead','ШТ-70/32','Штапик 70 (под СП 12–32)','м',450,10,12,32);

-- Комплектующие для правил комплектации (общие, без системы)
INSERT INTO `pw_articles` (`system_id`,`role`,`sku`,`name`,`unit`,`price`,`waste_pct`) VALUES
(NULL,'kit','СИ','Соединитель импоста','шт',250,0),
(NULL,'kit','ПСП','Подкладка под стеклопакет','шт',25,0),
(NULL,'kit','ЗД','Заглушка дренажного отверстия','шт',15,0),
(NULL,'kit','НП','Декоративные накладки на петли, компл.','компл',450,0),
(NULL,'kit','ПМ','Пена монтажная, баллон','шт',2800,0),
(NULL,'kit','ПСУЛ','Лента ПСУЛ / пароизоляционная','м',350,5),
(NULL,'kit','АП','Анкерная пластина','шт',120,0);

INSERT INTO `pw_kit_rules` (`name`,`article_id`,`per`,`qty`,`cond`,`sort`)
SELECT 'Соединители импоста: 2 на импост', id, 'mullion', 2, 'any', 10 FROM `pw_articles` WHERE sku = 'СИ' AND role = 'kit';
INSERT INTO `pw_kit_rules` (`name`,`article_id`,`per`,`qty`,`cond`,`sort`)
SELECT 'Подкладки: 8 на стеклопакет', id, 'glass', 8, 'any', 20 FROM `pw_articles` WHERE sku = 'ПСП' AND role = 'kit';
INSERT INTO `pw_kit_rules` (`name`,`article_id`,`per`,`qty`,`cond`,`sort`)
SELECT 'Заглушки дренажа: 2 на стеклопакет', id, 'glass', 2, 'any', 30 FROM `pw_articles` WHERE sku = 'ЗД' AND role = 'kit';
INSERT INTO `pw_kit_rules` (`name`,`article_id`,`per`,`qty`,`cond`,`sort`)
SELECT 'Накладки на петли: 1 на открывающуюся створку', id, 'sash', 1, 'any', 40 FROM `pw_articles` WHERE sku = 'НП' AND role = 'kit';
INSERT INTO `pw_kit_rules` (`name`,`article_id`,`per`,`qty`,`cond`,`sort`)
SELECT 'Монтаж: пена 0,5 баллона на м²', id, 'area_m2', 0.5, 'install', 50 FROM `pw_articles` WHERE sku = 'ПМ' AND role = 'kit';
INSERT INTO `pw_kit_rules` (`name`,`article_id`,`per`,`qty`,`cond`,`sort`)
SELECT 'Монтаж: лента ПСУЛ по периметру рамы', id, 'frame_m', 1, 'install', 60 FROM `pw_articles` WHERE sku = 'ПСУЛ' AND role = 'kit';
INSERT INTO `pw_kit_rules` (`name`,`article_id`,`per`,`qty`,`cond`,`sort`)
SELECT 'Монтаж: анкерные пластины ≈ каждые 0,7 м', id, 'frame_m', 1.45, 'install', 70 FROM `pw_articles` WHERE sku = 'АП' AND role = 'kit';

-- Ограничения створок по типу (для всех систем; можно добавить строки под конкретную систему)
INSERT INTO `pw_sash_limits` (`system_id`,`sash_type`,`min_w`,`max_w`,`min_h`,`max_h`,`max_ratio`) VALUES
(NULL,'turn',       350,1100,400,2300,0),
(NULL,'tilt_turn',  400,1100,500,2200,1.5),
(NULL,'tilt',       400,1600,300,1000,0);

UPDATE `pw_hardware` SET `max_sash_kg` = 80  WHERE `name` LIKE 'Эконом%';
UPDATE `pw_hardware` SET `max_sash_kg` = 130 WHERE `name` NOT LIKE 'Эконом%';

INSERT INTO `pw_settings` (`skey`,`value`,`label`,`grp`,`type`,`sort`) VALUES
('reinf_white_min_len','0','Белый профиль: армировать бруски от, мм (0 — армировать всё)','calc','number',45),
('default_system_id','1','Профильная система по умолчанию','defaults','system',10),
('default_glass_id','1','Стеклопакет по умолчанию','defaults','glass',20),
('default_hardware_id','1','Фурнитура по умолчанию','defaults','hardware',30),
('default_color_id','1','Цвет по умолчанию','defaults','color',40),
('company_name','ТОО «Ваша компания»','Название компании','company','text',10),
('company_bin','','БИН / ИИН','company','text',20),
('company_address','г. Алматы','Адрес','company','text',30),
('company_phone','+7 (700) 000-00-00','Телефон','company','text',40),
('company_email','','E-mail','company','text',50),
('company_site','','Сайт','company','text',60),
('company_bank','','Банковские реквизиты (ИИК, банк, БИК)','company','textarea',70),
('kp_validity_days','14','Срок действия КП, дней','kp','number',10),
('kp_lead_time','10–14 рабочих дней с момента предоплаты','Срок изготовления','kp','text',20),
('kp_payment_terms','Предоплата 70% при заключении договора, остаток 30% — после монтажа.','Условия оплаты','kp','textarea',30),
('kp_warranty','Профиль и стеклопакеты — 5 лет, фурнитура — 2 года, монтажные работы — 3 года.','Гарантия','kp','textarea',40),
('kp_footer','Спасибо за обращение! Бесплатный замер и консультация — по телефону компании.','Текст внизу КП','kp','textarea',50),
('kp_show_unit_price','1','Показывать цену за единицу в КП (1 — да, 0 — нет)','kp','number',60);
UPDATE pw_kit_rules SET round_up = 0 WHERE per = 'area_m2';
