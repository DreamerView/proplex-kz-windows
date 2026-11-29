-- Версия 5: работы по квадратуре (остекление, сборка, монтаж — отдельно), монтажные ленты,
-- пилястровый профиль в каталоге доборов. ЦЕНЫ — ДЕМО.
SET NAMES utf8mb4;

-- Работы: группа «labor» в настройках, понятные подписи
UPDATE `pw_settings` SET `grp` = 'labor', `sort` = 10, `label` = 'Сборка: за каждое изделие (фиксированно)' WHERE `skey` = 'labor_per_item';
UPDATE `pw_settings` SET `grp` = 'labor', `sort` = 30, `label` = 'Сборка: за каждую створку' WHERE `skey` = 'labor_per_sash';
UPDATE `pw_settings` SET `grp` = 'labor', `sort` = 40, `label` = 'Остекление: за м² стеклопакетов и панелей' WHERE `skey` = 'labor_per_m2';
UPDATE `pw_settings` SET `grp` = 'labor', `sort` = 50, `label` = 'Монтаж окна: за м² изделия' WHERE `skey` = 'install_per_m2';
UPDATE `pw_settings` SET `value` = '0' WHERE `skey` = 'labor_per_item';

INSERT INTO `pw_settings` (`skey`,`value`,`label`,`grp`,`type`,`sort`) VALUES
('labor_assembly_m2','1500','Сборка: за м² изделия','labor','number',20),
('install_door_per_m2','6000','Монтаж двери: за м² изделия','labor','number',60),
('install_min','6000','Монтаж: минимум за одно изделие','labor','number',70),
('install_addon_m','400','Монтаж доборов: за погонный метр','labor','number',80),
('install_sill_m','1500','Монтаж подоконника: за погонный метр','labor','number',90),
('install_drip_m','800','Монтаж отлива: за погонный метр','labor','number',100);

-- Монтажные ленты (ГОСТ 30971: наружный, центральный и внутренний слой шва)
INSERT INTO `pw_articles` (`system_id`,`supplier_id`,`role`,`sku`,`name`,`unit`,`price`,`waste_pct`,`pack_qty`) VALUES
(NULL,4,'kit','ЛПИ','Лента пароизоляционная (внутренний слой шва)','м',450,10,25),
(NULL,4,'kit','ЛДИ','Лента диффузионная / гидроизоляционная (наружный слой шва)','м',520,10,25),
(NULL,4,'kit','ЛБ','Лента бутиловая (под отлив и подоконник)','м',300,10,10);

INSERT INTO `pw_kit_rules` (`name`,`article_id`,`per`,`qty`,`cond`,`round_up`,`note`,`sort`)
SELECT x.name, a.id, x.per, x.qty, 'install', x.round_up, x.note, x.sort FROM (
  SELECT 'Монтаж: пароизоляционная лента по периметру' name, 'ЛПИ' sku, 'frame_m' per, 1 qty, 0 round_up, 'Внутренний слой монтажного шва' note, 530 sort
  UNION ALL SELECT 'Монтаж: диффузионная лента по периметру', 'ЛДИ', 'frame_m', 1, 0, 'Наружный слой шва (вместо ПСУЛ сверху и по бокам)', 540
  UNION ALL SELECT 'Монтаж: бутиловая лента под отлив', 'ЛБ', 'drip_m', 1, 0, NULL, 550
) x JOIN `pw_articles` a ON a.sku = x.sku AND a.system_id IS NULL;

-- Пилястровый профиль и прочие доборы каталога профилей
INSERT INTO `pw_articles` (`system_id`,`supplier_id`,`role`,`sku`,`name`,`unit`,`price`,`waste_pct`,`addon_size`,`pack_qty`) VALUES
(NULL,1,'addon','ПЛ-60','Пилястровый профиль 60 мм','м',1800,5,60,6),
(NULL,1,'addon','ПЛ-90','Пилястровый профиль угловой 90°','м',2600,5,60,6),
(NULL,1,'addon','СП-Н','Соединительный профиль H (стык двух изделий)','м',900,5,10,6);

UPDATE `pw_kit_rules` SET `active` = 0, `note` = 'Отключено: наружный слой — диффузионная лента. Включите, если используете ПСУЛ' WHERE `id` = 6;
