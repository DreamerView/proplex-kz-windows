-- Версия 33: валюта цены (тенге / рубли) и москитные сетки наружные и внутренние.
--   currency — валюта цены артикула и строки каталога армирования: KZT или RUB. Цены в рублях переводятся в тенге
--   по курсу rate_rub («Настройки конструктора → Параметры расчёта»); 0 — курс не задан (предупреждение в расчёте).
--   Москитная система: placement — снаружи (out, на раму с улицы, Z-крепления) или внутри (in, вставная: изнутри в проём рамы, перед створкой);
--   frame_w — ширина профиля рамки, мм (для рисунка и 3D). Внутренняя система — пример со своими профилем и креплениями,
--   цены — ориентировочные, задайте свои.
SET NAMES utf8mb4;

ALTER TABLE pw_articles ADD COLUMN currency CHAR(3) NOT NULL DEFAULT 'KZT' AFTER price;
ALTER TABLE pw_reinf_catalog ADD COLUMN currency CHAR(3) NOT NULL DEFAULT 'KZT' AFTER price;

INSERT INTO pw_settings (skey, value, label, grp, type, sort) VALUES
('rate_rub', '0', 'Курс рубля: ₸ за 1 ₽ (для цен поставщиков в рублях; 0 — не задан)', 'calc', 'number', 5)
ON DUPLICATE KEY UPDATE skey = skey;

ALTER TABLE pw_mosq_systems
  ADD COLUMN placement VARCHAR(3) NOT NULL DEFAULT 'out' AFTER name,
  ADD COLUMN frame_w SMALLINT NOT NULL DEFAULT 25 AFTER placement;

UPDATE pw_mosq_systems SET placement = 'out', frame_w = 25 WHERE name LIKE 'Рамочная стандарт%';
UPDATE pw_mosq_systems SET placement = 'out', frame_w = 32 WHERE name LIKE 'Рамочная усиленная%';

-- Внутренняя (вставная) сетка: вставляется изнутри в проём рамы при открытой створке, стоит перед створкой и смотрит на улицу; фиксаторы — внутри профиля
INSERT INTO pw_articles (system_id, role, category, sku, name, unit, price, waste_pct, pack_qty, whip_len, note, active) VALUES
(NULL, 'mosq_profile', 'Подоконники, отливы, сетки', 'МП-ВН-20', 'Профиль внутренней москитной рамки 20×20', 'м', 520, 5, 6, 6000, 'Внутренняя сетка. Цена ориентировочная', 1),
(NULL, 'mosq_kit', 'Подоконники, отливы, сетки', 'МУ-ВН-20', 'Уголок внутренней москитной рамки', 'шт', 45, 0, 1, NULL, 'Внутренняя сетка. Цена ориентировочная', 1),
(NULL, 'mosq_kit', 'Подоконники, отливы, сетки', 'МК-ВН-П', 'Фиксатор внутренней сетки пружинный', 'шт', 55, 0, 1, NULL, 'Внутренняя сетка. Цена ориентировочная', 1),
(NULL, 'mosq_kit', 'Подоконники, отливы, сетки', 'МР-ВН', 'Ручка-язычок внутренней сетки', 'шт', 30, 0, 1, NULL, 'Внутренняя сетка. Цена ориентировочная', 1);

INSERT INTO pw_mosq_systems (name, placement, frame_w, profile_id, corner_id, cord_id, mount_id, mount_qty, handle_id, handle_qty, size_add, labor, is_default, active, sort)
SELECT 'Внутренняя (вставная в проём, фиксаторы в профиле)', 'in', 20,
  (SELECT id FROM pw_articles WHERE sku = 'МП-ВН-20' LIMIT 1),
  (SELECT id FROM pw_articles WHERE sku = 'МУ-ВН-20' LIMIT 1),
  (SELECT id FROM pw_articles WHERE sku = 'МШ-5' LIMIT 1),
  (SELECT id FROM pw_articles WHERE sku = 'МК-ВН-П' LIMIT 1), 4,
  (SELECT id FROM pw_articles WHERE sku = 'МР-ВН' LIMIT 1), 1,
  8, 700, 0, 1, 30;
