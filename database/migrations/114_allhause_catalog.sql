-- 114: каталог Allhause (AL HAUSE) — фурнитура и комплектующие: ручки, навесы, замки, доводчики, уплотнители, профили, сетки, герметики, прочее.
-- Источник — «Allhause Каталог — рабочая версия — уточнено по видео» (36 стр.): артикул, название, цвет кружка, размеры — как напечатано.
-- Цен в каталоге нет: цена 0 — впишите в «Каталоги фурнитуры». Артикул, напечатанный дважды у разных товаров, — одной строкой (второе имя — в примечании).
-- Оконные ручки — узлом «Ручка»: предлагаются заменой ручки в «Деталях фурнитуры».
SET NAMES utf8mb4;

INSERT INTO pw_brands (kind, name, country, site, note, sort, active)
SELECT 'hardware', 'AL HAUSE', 'Китай', NULL, 'Allhause: фурнитура и комплектующие для алюминия и ПВХ (каталог, рабочая версия)', 70, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_brands WHERE kind = 'hardware' AND name = 'AL HAUSE');
SET @brand = (SELECT id FROM pw_brands WHERE kind = 'hardware' AND name = 'AL HAUSE' ORDER BY id LIMIT 1);
INSERT INTO pw_hw_catalogs (name, brand, brand_id, kind, supplier_id, currency, note, sort, active)
SELECT 'AL HAUSE (Allhause) — фурнитура и комплектующие', 'AL HAUSE', @brand, 'accessory', NULL, 'KZT',
  'Каталог Allhause, рабочая версия (уточнено по видео): цены не указаны — впишите цены поставщика', 40, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_catalogs WHERE name = 'AL HAUSE (Allhause) — фурнитура и комплектующие');
SET @cat = (SELECT id FROM pw_hw_catalogs WHERE name = 'AL HAUSE (Allhause) — фурнитура и комплектующие' ORDER BY id LIMIT 1);

INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', 'handle', 'YF-S 19980023', 'Ручка оконная с блокиратором Allhause', 'шт', 0, 'белый', 'стр. 2 каталога Allhause (рабочая версия); цена в каталоге не указана', 10, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980023');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', 'handle', 'YF-S 19980024', 'Ручка оконная с блокиратором Allhause', 'шт', 0, 'антрацит', 'стр. 2 каталога Allhause (рабочая версия); цена в каталоге не указана', 20, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980024');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', 'handle', 'YF-S 19980017', 'Ручка оконная Мега', 'шт', 0, 'бронза', 'стр. 2 каталога Allhause (рабочая версия); цена в каталоге не указана', 30, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980017');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', 'handle', 'YF-S 19980019', 'Ручка оконная Мега', 'шт', 0, 'белый', 'стр. 2 каталога Allhause (рабочая версия); цена в каталоге не указана', 40, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980019');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', 'handle', 'YF-S 19980018', 'Ручка оконная Мега', 'шт', 0, 'золотой дуб', 'стр. 2 каталога Allhause (рабочая версия); цена в каталоге не указана; артикул напечатан повторно: стр.2 «Ручка оконная Lara» (золотой дуб); тот же артикул в каталоге и у: Ручка оконная Lara', 50, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980018');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', 'handle', 'YF-S 19980020', 'Ручка оконная Мега', 'шт', 0, 'антрацит', 'стр. 2 каталога Allhause (рабочая версия); цена в каталоге не указана', 60, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980020');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', 'handle', 'YF-S 19980040', 'Ручка оконная одинарная', 'шт', 0, 'белый', 'стр. 2 каталога Allhause (рабочая версия); цена в каталоге не указана', 70, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980040');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', 'handle', 'YF-S 19980041', 'Ручка оконная одинарная', 'шт', 0, 'чёрный', 'стр. 2 каталога Allhause (рабочая версия); цена в каталоге не указана; те же цифры у «YF-19980041» (Ручка дверная с ключом двусторонняя, чёрный), стр.2', 80, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980041');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', NULL, 'YF-19980041', 'Ручка дверная с ключом двусторонняя', 'шт', 0, 'чёрный', 'стр. 2 каталога Allhause (рабочая версия); цена в каталоге не указана; префикс напечатан без буквы: «YF-19980041»; те же цифры, что у YF-S 19980041 («Ручка оконная одинарная», чёрный), стр.2', 90, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-19980041');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', NULL, 'YF-19980042', 'Ручка дверная с ключом двусторонняя', 'шт', 0, 'белый', 'стр. 2 каталога Allhause (рабочая версия); цена в каталоге не указана; префикс напечатан без буквы: «YF-19980042»; те же цифры, что у YF-S 19980042 («Ручка туалетная пластиковая», белый), стр.3', 100, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-19980042');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', 'handle', 'YF-S 19980013', 'Ручка оконная Lara', 'шт', 0, 'белый', 'стр. 2 каталога Allhause (рабочая версия); цена в каталоге не указана', 110, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980013');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', 'handle', 'YF-S 19980015', 'Ручка оконная Lara', 'шт', 0, 'бронза', 'стр. 2 каталога Allhause (рабочая версия); цена в каталоге не указана', 120, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980015');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', 'handle', 'YF-S 19980014', 'Ручка оконная Lara', 'шт', 0, 'антрацит', 'стр. 2 каталога Allhause (рабочая версия); цена в каталоге не указана', 130, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980014');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', 'handle', 'YF-S 19980016', 'Ручка оконная Lara', 'шт', 0, 'чёрный', 'стр. 2 каталога Allhause (рабочая версия); цена в каталоге не указана', 140, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980016');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', 'handle', 'YF-S 19980021', 'Ручка оконная квадратная', 'шт', 0, 'белый', 'стр. 2 каталога Allhause (рабочая версия); цена в каталоге не указана', 150, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980021');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', 'handle', 'YF-S 19980022', 'Ручка оконная квадратная', 'шт', 0, 'антрацит', 'стр. 2 каталога Allhause (рабочая версия); цена в каталоге не указана', 160, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980022');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', NULL, 'YF-S 19980042', 'Ручка туалетная пластиковая', 'шт', 0, 'белый', 'стр. 3 каталога Allhause (рабочая версия); цена в каталоге не указана; те же цифры у «YF-19980042» (Ручка дверная с ключом двусторонняя, белый), стр.2', 170, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980042');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', NULL, 'YF-S 19980043', 'Ручка туалетная пластиковая', 'шт', 0, 'чёрный', 'стр. 3 каталога Allhause (рабочая версия); цена в каталоге не указана', 180, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980043');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', NULL, 'YF-S 19980044', 'Ручка дверная с двуя болтами Allhause', 'шт', 0, 'чёрный', 'стр. 3 каталога Allhause (рабочая версия); цена в каталоге не указана; «двуя» — так напечатано', 190, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980044');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', NULL, 'YF-S 19980045', 'Ручка дверная с тремя болтами Allhause', 'шт', 0, 'чёрный', 'стр. 3 каталога Allhause (рабочая версия); цена в каталоге не указана', 200, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980045');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', NULL, 'YF-S 19980046', 'Ручка дверная с тремя болтами Allhause', 'шт', 0, 'антрацит', 'стр. 3 каталога Allhause (рабочая версия); цена в каталоге не указана', 210, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980046');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', NULL, 'YF-S 19980030', 'Ручка дверная без замка 28 Desa', 'шт', 0, 'белый', 'стр. 3 каталога Allhause (рабочая версия); цена в каталоге не указана', 220, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980030');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', NULL, 'YF-S 19980031', 'Ручка дверная без замка 28 Desa', 'шт', 0, 'антрацит', 'стр. 3 каталога Allhause (рабочая версия); цена в каталоге не указана', 230, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980031');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', NULL, 'YF-S 19980033', 'Ручка дверная без замка 28 Desa', 'шт', 0, 'золотой дуб', 'стр. 3 каталога Allhause (рабочая версия); цена в каталоге не указана', 240, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980033');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', NULL, 'YF-S 19980034', 'Ручка дверная без замка 28 Desa', 'шт', 0, 'чёрный', 'стр. 3 каталога Allhause (рабочая версия); цена в каталоге не указана', 250, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980034');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', NULL, 'YF-S 19980032', 'Ручка дверная без замка 28 Desa', 'шт', 0, 'бордо', 'стр. 3 каталога Allhause (рабочая версия); цена в каталоге не указана', 260, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980032');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', NULL, 'YF-S 19980035', 'Ручка дверная 28 WS Desa', 'шт', 0, 'бронза', 'стр. 3 каталога Allhause (рабочая версия); цена в каталоге не указана; артикул напечатан повторно: стр.3 «Ручка дверная 32 WS Desa» (бронза); тот же артикул в каталоге и у: Ручка дверная 32 WS Desa', 270, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980035');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', NULL, 'YF-S 19980036', 'Ручка дверная 28 WS Desa', 'шт', 0, 'антрацит', 'стр. 3 каталога Allhause (рабочая версия); цена в каталоге не указана; артикул напечатан повторно: стр.3 «Ручка дверная 32 WS Desa» (антрацит); тот же артикул в каталоге и у: Ручка дверная 32 WS Desa', 280, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980036');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', NULL, 'YF-S 19980037', 'Ручка дверная 28 WS Desa', 'шт', 0, 'золотой дуб', 'стр. 3 каталога Allhause (рабочая версия); цена в каталоге не указана; артикул напечатан повторно: стр.3 «Ручка дверная 32 WS Desa» (золотой дуб); тот же артикул в каталоге и у: Ручка дверная 32 WS Desa', 290, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980037');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', NULL, 'YF-S 19980039', 'Ручка дверная 28 WS Desa', 'шт', 0, 'белый', 'стр. 3 каталога Allhause (рабочая версия); цена в каталоге не указана', 300, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980039');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', NULL, 'YF-S 19980038', 'Ручка дверная 32 WS Desa', 'шт', 0, 'белый', 'стр. 3 каталога Allhause (рабочая версия); цена в каталоге не указана', 310, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980038');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', 'handle', 'YF-S 19980005', 'Ручка оконная пластиковая', 'шт', 0, 'бронза', 'стр. 4 каталога Allhause (рабочая версия); цена в каталоге не указана', 320, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980005');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', 'handle', 'YF-S 19980007', 'Ручка оконная пластиковая', 'шт', 0, 'белый', 'стр. 4 каталога Allhause (рабочая версия); цена в каталоге не указана', 330, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980007');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', 'handle', 'YF-S 19980006', 'Ручка оконная пластиковая', 'шт', 0, 'золотой дуб', 'стр. 4 каталога Allhause (рабочая версия); цена в каталоге не указана', 340, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980006');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', 'handle', 'YF-S 19980008', 'Ручка оконная пластиковая', 'шт', 0, 'антрацит', 'стр. 4 каталога Allhause (рабочая версия); цена в каталоге не указана', 350, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980008');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', 'handle', 'YF-S 19980009', 'Ручка оконная квадратная Desa', 'шт', 0, 'белый', 'стр. 4 каталога Allhause (рабочая версия); цена в каталоге не указана', 360, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980009');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', 'handle', 'YF-S 19980010', 'Ручка оконная квадратная Desa', 'шт', 0, 'белый/антрацит', 'стр. 4 каталога Allhause (рабочая версия); цена в каталоге не указана; кружок двухцветный: половина белая, половина антрацит', 370, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980010');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', 'handle', 'YF-S 19980011', 'Ручка оконная квадратная Desa', 'шт', 0, 'бронза', 'стр. 4 каталога Allhause (рабочая версия); цена в каталоге не указана', 380, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980011');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на ПВХ', 'handle', 'YF-S 19980012', 'Ручка оконная квадратная Desa', 'шт', 0, 'золотой дуб', 'стр. 4 каталога Allhause (рабочая версия); цена в каталоге не указана', 390, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980012');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', 'handle', 'YF-L 19980026', 'Ручка оконная для наружнего открывания', 'шт', 0, 'чёрный', 'стр. 5 каталога Allhause (рабочая версия); цена в каталоге не указана; «наружнего» — так напечатано', 400, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980026');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', 'handle', 'YF-L 19980027', 'Ручка оконная для наружнего открывания', 'шт', 0, 'белый', 'стр. 5 каталога Allhause (рабочая версия); цена в каталоге не указана; «наружнего» — так напечатано', 410, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980027');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', NULL, 'YF-L 19980022', 'Ручка-ромб оконная Vitruv', 'шт', 0, 'белый', 'стр. 5 каталога Allhause (рабочая версия); цена в каталоге не указана', 420, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980022');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', NULL, 'YF-L 19980024', 'Ручка-ромб оконная Vitruv', 'шт', 0, 'антрацит', 'стр. 5 каталога Allhause (рабочая версия); цена в каталоге не указана', 430, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980024');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', NULL, 'YF-L 19980023', 'Ручка-ромб оконная Vitruv', 'шт', 0, 'бордо', 'стр. 5 каталога Allhause (рабочая версия); цена в каталоге не указана', 440, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980023');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', NULL, 'YF-L 19980025', 'Ручка-ромб оконная Vitruv', 'шт', 0, 'чёрный', 'стр. 5 каталога Allhause (рабочая версия); цена в каталоге не указана', 450, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980025');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', NULL, 'YF-L 19980015', 'Ручка дверная скала', 'шт', 0, 'белый', 'стр. 5 каталога Allhause (рабочая версия); цена в каталоге не указана', 460, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980015');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', NULL, 'YF-L 19980017', 'Ручка дверная скала', 'шт', 0, 'антрацит', 'стр. 5 каталога Allhause (рабочая версия); цена в каталоге не указана', 470, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980017');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', NULL, 'YF-L 19980016', 'Ручка дверная скала', 'шт', 0, 'чёрный', 'стр. 5 каталога Allhause (рабочая версия); цена в каталоге не указана', 480, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980016');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', 'handle', 'YF-L 19980008', 'Ручка оконная с трещеткой Vitruv', 'шт', 0, 'антрацит', 'стр. 5 каталога Allhause (рабочая версия); цена в каталоге не указана', 490, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980008');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', 'handle', 'YF-L 19980009', 'Ручка оконная с трещеткой Vitruv', 'шт', 0, 'чёрный', 'стр. 5 каталога Allhause (рабочая версия); цена в каталоге не указана', 500, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980009');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', 'handle', 'YF-L 19980001', 'Ручка оконная Vitruv 099', 'шт', 0, 'бронза', 'стр. 5 каталога Allhause (рабочая версия); цена в каталоге не указана', 510, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980001');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', 'handle', 'YF-L 19980002', 'Ручка оконная Vitruv 099', 'шт', 0, 'антрацит', 'стр. 5 каталога Allhause (рабочая версия); цена в каталоге не указана', 520, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980002');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', 'handle', 'YF-L 19980004', 'Ручка оконная Vitruv 099', 'шт', 0, 'чёрный', 'стр. 5 каталога Allhause (рабочая версия); цена в каталоге не указана', 530, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980004');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', 'handle', 'YF-L 19980003', 'Ручка оконная Vitruv 099', 'шт', 0, 'белый', 'стр. 5 каталога Allhause (рабочая версия); цена в каталоге не указана', 540, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980003');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', 'handle', 'YF-L 19980028', 'Ручка оконная на ПВХ', 'шт', 0, 'серебро/хром', 'стр. 5 каталога Allhause (рабочая версия); цена в каталоге не указана; карточка «на ПВХ» в разделе «на алюминий»', 550, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980028');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', 'handle', 'YF-L 19980018', 'Ручка оконная на холод. алюминий', 'шт', 0, 'белый', 'стр. 6 каталога Allhause (рабочая версия); цена в каталоге не указана', 560, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980018');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', 'handle', 'YF-L 19980020', 'Ручка оконная на холод. алюминий', 'шт', 0, 'бронза', 'стр. 6 каталога Allhause (рабочая версия); цена в каталоге не указана', 570, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980020');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', 'handle', 'YF-L 19980019', 'Ручка оконная на холод. алюминий', 'шт', 0, 'чёрный', 'стр. 6 каталога Allhause (рабочая версия); цена в каталоге не указана', 580, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980019');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', 'handle', 'YF-L 19980021', 'Ручка оконная на холод. алюминий', 'шт', 0, 'золотой дуб', 'стр. 6 каталога Allhause (рабочая версия); цена в каталоге не указана', 590, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980021');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', NULL, 'YF-L 19980029', 'Сложный оконный замок Vitruv, комплект — Левый и правый', 'шт', 0, 'белый', 'стр. 6 каталога Allhause (рабочая версия); цена в каталоге не указана', 600, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980029');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', NULL, 'YF-L 19980030', 'Сложный оконный замок Vitruv, комплект — Левый и правый', 'шт', 0, 'золотой дуб', 'стр. 6 каталога Allhause (рабочая версия); цена в каталоге не указана', 610, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980030');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', NULL, 'YF-S 19980001', 'Ручка с оконная блокиратором Vitruv', 'шт', 0, 'белый', 'стр. 6 каталога Allhause (рабочая версия); цена в каталоге не указана; название так напечатано («Ручка с оконная блокиратором»); префикс YF-S в разделе алюминия', 620, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980001');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', NULL, 'YF-S 19980002', 'Ручка с оконная блокиратором Vitruv', 'шт', 0, 'чёрный', 'стр. 6 каталога Allhause (рабочая версия); цена в каталоге не указана; название так напечатано («Ручка с оконная блокиратором»); префикс YF-S в разделе алюминия', 630, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980002');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', NULL, 'YF-S 19980003', 'Ручка с оконная блокиратором Vitruv', 'шт', 0, 'золотой', 'стр. 6 каталога Allhause (рабочая версия); цена в каталоге не указана; название так напечатано («Ручка с оконная блокиратором»); префикс YF-S в разделе алюминия; кружок светло-золотой (глянцевое золото), не «золотой дуб»', 640, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980003');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', NULL, 'YF-S 19980004', 'Ручка с оконная блокиратором Vitruv', 'шт', 0, 'серебро/хром', 'стр. 6 каталога Allhause (рабочая версия); цена в каталоге не указана; название так напечатано («Ручка с оконная блокиратором»); префикс YF-S в разделе алюминия', 650, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-S 19980004');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', NULL, 'YF-L 19980010', 'Ручка дверная Vitruv HD5', 'шт', 0, 'белый', 'стр. 6 каталога Allhause (рабочая версия); цена в каталоге не указана', 660, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980010');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', NULL, 'YF-L 19980011', 'Ручка дверная Vitruv HD5', 'шт', 0, 'чёрный', 'стр. 6 каталога Allhause (рабочая версия); цена в каталоге не указана', 670, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980011');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', NULL, 'YF-L 19980012', 'Ручка дверная Vitruv HD3', 'шт', 0, 'белый', 'стр. 6 каталога Allhause (рабочая версия); цена в каталоге не указана', 680, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980012');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки для окон и дверей на алюминий', NULL, 'YF-L 19980013', 'Ручка дверная Vitruv HD3', 'шт', 0, 'чёрный', 'стр. 6 каталога Allhause (рабочая версия); цена в каталоге не указана', 690, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-L 19980013');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Тяговые ручки для дверей', NULL, 'YF-T 19980001', 'Ручка-труба тяговая — 800; 1200; 1500; 1800 мм', 'шт', 0, 'антрацит', 'стр. 7 каталога Allhause (рабочая версия); цена в каталоге не указана', 700, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-T 19980001');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Тяговые ручки для дверей', NULL, 'YF-T 19980002', 'Ручка-труба тяговая — 800; 1200; 1500; 1800 мм', 'шт', 0, 'чёрный', 'стр. 7 каталога Allhause (рабочая версия); цена в каталоге не указана', 710, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-T 19980002');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Тяговые ручки для дверей', NULL, 'YF-T 19980003', 'Ручка-труба тяговая — 800; 1200; 1500; 1800 мм', 'шт', 0, 'белый', 'стр. 7 каталога Allhause (рабочая версия); цена в каталоге не указана', 720, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-T 19980003');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Тяговые ручки для дверей', NULL, 'YF-T 19980004', 'Ручка тяговая — 1000; 1200; 1500; 1800 мм', 'шт', 0, 'серебро/хром', 'стр. 7 каталога Allhause (рабочая версия); цена в каталоге не указана', 730, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-T 19980004');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Доводчики для дверей', NULL, 'YF-V 19980001', 'Доводчик скользящий Allhause — 60-90 кг', 'шт', 0, 'антрацит', 'стр. 8 каталога Allhause (рабочая версия); цена в каталоге не указана', 740, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-V 19980001');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Доводчики для дверей', NULL, 'YF-V 19980002', 'Доводчик скользящий Allhause — 60-90 кг', 'шт', 0, 'серебро/хром', 'стр. 8 каталога Allhause (рабочая версия); цена в каталоге не указана', 750, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-V 19980002');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Доводчики для дверей', NULL, 'YF-V 19980017', 'Автодоводчик', 'шт', 0, 'серебро/хром', 'стр. 8 каталога Allhause (рабочая версия); цена в каталоге не указана', 760, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-V 19980017');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Доводчики для дверей', NULL, 'YF-V 19980003', 'Комплектующие для автодоводчика', 'шт', 0, 'антрацит', 'стр. 8 каталога Allhause (рабочая версия); цена в каталоге не указана', 770, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-V 19980003');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Доводчики для дверей', NULL, 'YF-V 19980004', 'Доводчик Vitruv — 80-90 кг', 'шт', 0, 'антрацит', 'стр. 8 каталога Allhause (рабочая версия); цена в каталоге не указана', 780, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-V 19980004');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Доводчики для дверей', NULL, 'YF-V 19980005', 'Доводчик Vitruv — 80-90 кг', 'шт', 0, 'чёрный', 'стр. 8 каталога Allhause (рабочая версия); цена в каталоге не указана', 790, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-V 19980005');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Доводчики для дверей', NULL, 'YF-V 19980006', 'Доводчик Vitruv — 80-90 кг', 'шт', 0, 'белый', 'стр. 8 каталога Allhause (рабочая версия); цена в каталоге не указана', 800, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-V 19980006');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Доводчики для дверей', NULL, 'YF-V 19980007', 'Доводчик Vitruv — 80-90 кг', 'шт', 0, 'золотой дуб', 'стр. 8 каталога Allhause (рабочая версия); цена в каталоге не указана', 810, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-V 19980007');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Доводчики для дверей', NULL, 'YF-V 19980008', 'Доводчик Vitruv — 80-90 кг', 'шт', 0, 'бронза', 'стр. 8 каталога Allhause (рабочая версия); цена в каталоге не указана', 820, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-V 19980008');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Доводчики для дверей', NULL, 'YF-V 19980009', 'Доводчик Vitruv — 80-90 кг', 'шт', 0, 'серебро/хром', 'стр. 8 каталога Allhause (рабочая версия); цена в каталоге не указана', 830, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-V 19980009');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Доводчики для дверей', NULL, 'YF-V 19980010', 'Доводчик Yongfa — 60-80 кг', 'шт', 0, 'антрацит', 'стр. 8 каталога Allhause (рабочая версия); цена в каталоге не указана', 840, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-V 19980010');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Доводчики для дверей', NULL, 'YF-V 19980013', 'Доводчик Yongfa — 60-80 кг', 'шт', 0, 'чёрный', 'стр. 8 каталога Allhause (рабочая версия); цена в каталоге не указана', 850, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-V 19980013');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Доводчики для дверей', NULL, 'YF-V 19980016', 'Доводчик Yongfa — 60-80 кг', 'шт', 0, 'белый', 'стр. 8 каталога Allhause (рабочая версия); цена в каталоге не указана', 860, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-V 19980016');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Доводчики для дверей', NULL, 'YF-V 19980014', 'Доводчик Yongfa — 60-80 кг', 'шт', 0, 'золотой дуб', 'стр. 8 каталога Allhause (рабочая версия); цена в каталоге не указана', 870, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-V 19980014');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Доводчики для дверей', NULL, 'YF-V 19980015', 'Доводчик Yongfa — 60-80 кг', 'шт', 0, 'бронза', 'стр. 8 каталога Allhause (рабочая версия); цена в каталоге не указана', 880, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-V 19980015');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Замки для дверей', NULL, 'YF-Z 19980001', 'Сердцевина с барашком Yongfa — 80 мм', 'шт', 0, NULL, 'стр. 9 каталога Allhause (рабочая версия); цена в каталоге не указана; цветового кружка нет', 890, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-Z 19980001');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Замки для дверей', NULL, 'YF-Z 19980002', 'Сердцевина Vitruv — 90; 100 мм', 'шт', 0, NULL, 'стр. 9 каталога Allhause (рабочая версия); цена в каталоге не указана; цветового кружка нет', 900, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-Z 19980002');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Замки для дверей', NULL, 'YF-Z 19980003', 'Сердцевина в белой коробке — 75; 80; 90; 100; 120 мм', 'шт', 0, NULL, 'стр. 9 каталога Allhause (рабочая версия); цена в каталоге не указана; цветового кружка нет; «в белой коробке» напечатано серым мелким шрифтом', 910, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-Z 19980003');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Замки для дверей', NULL, 'YF-Z 19980007', 'Замок многозапорный на теплый алюминий — 85x40; 85x35; 85x29', 'шт', 0, NULL, 'стр. 9 каталога Allhause (рабочая версия); цена в каталоге не указана; цветового кружка нет; в названии перенос «много-запорный»', 920, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-Z 19980007');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Замки для дверей', NULL, 'YF-Z 19980009', 'Сердцевина с барашком в белой коробке — 90; 100; 110; 120 мм', 'шт', 0, NULL, 'стр. 9 каталога Allhause (рабочая версия); цена в каталоге не указана; цветового кружка нет; «в белой коробке» напечатано серым мелким шрифтом', 930, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-Z 19980009');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Замки для дверей', NULL, 'YF-Z 19980004', 'Замок дверной на теп. алюминий — 85x25 (22); 85x30 (22); 85x35 (22)', 'шт', 0, 'антрацит', 'стр. 10 каталога Allhause (рабочая версия); цена в каталоге не указана', 940, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-Z 19980004');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Замки для дверей', NULL, 'YF-Z 19980005', 'Замок дверной на ПВХ — 90x25 (22); 90x30 (22)', 'шт', 0, 'антрацит', 'стр. 10 каталога Allhause (рабочая версия); цена в каталоге не указана', 950, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-Z 19980005');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Замки для дверей', NULL, 'YF-A 19980016', 'Замок-адаптер — 13 см', 'шт', 0, 'чёрный', 'стр. 10 каталога Allhause (рабочая версия); цена в каталоге не указана', 960, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980016');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Замки для дверей', NULL, 'YF-Z 19980008', 'Замок дверной на теп. алюминий — 85*25(22); 85*30(22); 85*35(22)', 'шт', 0, 'антрацит', 'стр. 10 каталога Allhause (рабочая версия); цена в каталоге не указана; второй товар с тем же названием на странице (другой артикул, YF-Z 19980004)', 970, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-Z 19980008');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Замки для дверей', NULL, 'YF-A 19980015', 'Замок-адаптер — 15 см', 'шт', 0, 'чёрный', 'стр. 10 каталога Allhause (рабочая версия); цена в каталоге не указана; второй товар с тем же названием на странице (YF-A 19980016 — 13 см)', 980, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980015');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Замки для дверей', NULL, 'YF-A 19980047', 'Сложный замок на ПВХ — Левый и правый', 'шт', 0, 'антрацит', 'стр. 10 каталога Allhause (рабочая версия); цена в каталоге не указана', 990, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980047');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980042', 'Сложный замок на теп. алюминий Vitruv — Левый и правый', 'шт', 0, 'антрацит', 'стр. 11 каталога Allhause (рабочая версия); цена в каталоге не указана', 1000, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980042');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980051', 'Комплект для ручки', 'шт', 0, 'чёрный', 'стр. 11 каталога Allhause (рабочая версия); цена в каталоге не указана', 1010, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980051');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980030', 'Гребешок', 'шт', 0, 'белый', 'стр. 11 каталога Allhause (рабочая версия); цена в каталоге не указана', 1020, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980030');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980031', 'Гребешок', 'шт', 0, 'бордо', 'стр. 11 каталога Allhause (рабочая версия); цена в каталоге не указана', 1030, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980031');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980032', 'Гребешок', 'шт', 0, 'антрацит', 'стр. 11 каталога Allhause (рабочая версия); цена в каталоге не указана', 1040, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980032');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980033', 'Гребешок', 'шт', 0, 'золотой дуб', 'стр. 11 каталога Allhause (рабочая версия); цена в каталоге не указана', 1050, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980033');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980022', 'Шпингалеты на ПВХ — 300; 400; 600; 800; 1000; 1200; 1400; 1600; 1800 мм', 'шт', 0, 'антрацит', 'стр. 11 каталога Allhause (рабочая версия); цена в каталоге не указана', 1060, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980022');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980052', 'Шпингалет дверной', 'шт', 0, 'чёрный', 'стр. 11 каталога Allhause (рабочая версия); цена в каталоге не указана', 1070, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980052');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980053', 'Ролик', 'шт', 0, 'чёрный', 'стр. 11 каталога Allhause (рабочая версия); цена в каталоге не указана', 1080, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980053');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980013', 'Ответная планка на теп. алюминий', 'шт', 0, 'антрацит', 'стр. 12 каталога Allhause (рабочая версия); цена в каталоге не указана', 1090, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980013');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980014', 'Ответная планка Work pvc', 'шт', 0, 'антрацит', 'стр. 12 каталога Allhause (рабочая версия); цена в каталоге не указана', 1100, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980014');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980048', 'Монтажная пластина', 'шт', 0, 'антрацит', 'стр. 12 каталога Allhause (рабочая версия); цена в каталоге не указана', 1110, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980048');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-D 19980007', 'Ответная планка', 'шт', 0, 'серебро/хром', 'стр. 12 каталога Allhause (рабочая версия); цена в каталоге не указана', 1120, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-D 19980007');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980049', 'Ответная планка железная фигурная', 'шт', 0, 'антрацит', 'стр. 12 каталога Allhause (рабочая версия); цена в каталоге не указана', 1130, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980049');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980050', 'Ответная планка железная язычковая', 'шт', 0, 'антрацит', 'стр. 12 каталога Allhause (рабочая версия); цена в каталоге не указана', 1140, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980050');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980001', 'Ограничитель большой', 'шт', 0, 'белый', 'стр. 13 каталога Allhause (рабочая версия); цена в каталоге не указана', 1150, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980001');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980002', 'Ограничитель большой', 'шт', 0, 'антрацит', 'стр. 13 каталога Allhause (рабочая версия); цена в каталоге не указана', 1160, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980002');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980003', 'Ограничитель большой', 'шт', 0, 'бронза', 'стр. 13 каталога Allhause (рабочая версия); цена в каталоге не указана', 1170, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980003');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980004', 'Ограничитель большой', 'шт', 0, 'золотой дуб', 'стр. 13 каталога Allhause (рабочая версия); цена в каталоге не указана', 1180, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980004');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980005', 'Ограничитель маленький', 'шт', 0, 'белый', 'стр. 13 каталога Allhause (рабочая версия); цена в каталоге не указана', 1190, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980005');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980006', 'Ограничитель маленький', 'шт', 0, 'антрацит', 'стр. 13 каталога Allhause (рабочая версия); цена в каталоге не указана', 1200, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980006');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980007', 'Ограничитель маленький', 'шт', 0, 'бронза', 'стр. 13 каталога Allhause (рабочая версия); цена в каталоге не указана', 1210, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980007');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980008', 'Ограничитель маленький', 'шт', 0, 'золотой дуб', 'стр. 13 каталога Allhause (рабочая версия); цена в каталоге не указана', 1220, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980008');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980034', 'Ограничитель одноступенчатый дешевый', 'шт', 0, 'антрацит', 'стр. 13 каталога Allhause (рабочая версия); цена в каталоге не указана; в названии перенос «односту-пенчатый»', 1230, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980034');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980044', 'Ограничитель-замок', 'шт', 0, 'белый', 'стр. 13 каталога Allhause (рабочая версия); цена в каталоге не указана', 1240, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980044');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980058', 'Ограничитель железный маленький', 'шт', 0, 'антрацит', 'стр. 13 каталога Allhause (рабочая версия); цена в каталоге не указана; два товара с одинаковым названием на странице (YF-A 19980058 и 19980059), разные фото', 1250, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980058');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980059', 'Ограничитель железный маленький', 'шт', 0, 'антрацит', 'стр. 13 каталога Allhause (рабочая версия); цена в каталоге не указана; два товара с одинаковым названием на странице (YF-A 19980058 и 19980059), разные фото', 1260, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980059');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980057', 'Ограничитель железный большой', 'шт', 0, 'чёрный', 'стр. 14 каталога Allhause (рабочая версия); цена в каталоге не указана', 1270, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980057');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-D 19980001', 'Ограничитель чит-чит', 'шт', 0, 'белый', 'стр. 14 каталога Allhause (рабочая версия); цена в каталоге не указана', 1280, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-D 19980001');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-D 19980003', 'Ограничитель чит-чит', 'шт', 0, 'бордо', 'стр. 14 каталога Allhause (рабочая версия); цена в каталоге не указана', 1290, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-D 19980003');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-D 19980002', 'Ограничитель чит-чит', 'шт', 0, 'чёрный', 'стр. 14 каталога Allhause (рабочая версия); цена в каталоге не указана', 1300, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-D 19980002');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980038', 'Зацепы на ПВХ — 9 серия', 'шт', 0, NULL, 'стр. 14 каталога Allhause (рабочая версия); цена в каталоге не указана; цветового кружка нет; 9 СЕРИЯ; артикул напечатан повторно: стр.14 «Зацепы на ПВХ» (без цвета)', 1310, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980038');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980039', 'Ножницы на ПВХ — 20; 25; 30; 35; 40; 45; 50; 55 см', 'шт', 0, 'антрацит', 'стр. 14 каталога Allhause (рабочая версия); цена в каталоге не указана', 1320, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980039');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980065', 'Ограничитель на ПВХ', 'шт', 0, 'антрацит', 'стр. 14 каталога Allhause (рабочая версия); цена в каталоге не указана', 1330, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980065');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980035', 'Фиксатор узкий', 'шт', 0, 'чёрный', 'стр. 15 каталога Allhause (рабочая версия); цена в каталоге не указана', 1340, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980035');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980021', 'Фиксатор на ПВХ — 13; 18 см', 'шт', 0, 'серебро/хром', 'стр. 15 каталога Allhause (рабочая версия); цена в каталоге не указана', 1350, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980021');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980036', 'Фиксатор 6-ступенчатый', 'шт', 0, 'серебро/хром', 'стр. 15 каталога Allhause (рабочая версия); цена в каталоге не указана', 1360, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980036');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980023', 'Фиксатор врезной', 'шт', 0, 'белый', 'стр. 15 каталога Allhause (рабочая версия); цена в каталоге не указана', 1370, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980023');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980025', 'Фиксатор врезной', 'шт', 0, 'бордо', 'стр. 15 каталога Allhause (рабочая версия); цена в каталоге не указана', 1380, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980025');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980024', 'Фиксатор врезной', 'шт', 0, 'антрацит', 'стр. 15 каталога Allhause (рабочая версия); цена в каталоге не указана', 1390, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980024');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980017', 'Фиксатор на теп. алюминий — 40 см', 'шт', 0, 'чёрный', 'стр. 15 каталога Allhause (рабочая версия); цена в каталоге не указана', 1400, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980017');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980026', 'Фиксатор на холод. алюминий — 22; 25 см', 'шт', 0, 'белый', 'стр. 15 каталога Allhause (рабочая версия); цена в каталоге не указана', 1410, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980026');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980027', 'Фиксатор на холод. алюминий — 22; 25 см', 'шт', 0, 'бордо', 'стр. 15 каталога Allhause (рабочая версия); цена в каталоге не указана', 1420, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980027');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980028', 'Фиксатор на холод. алюминий — 22; 25 см', 'шт', 0, 'антрацит', 'стр. 15 каталога Allhause (рабочая версия); цена в каталоге не указана', 1430, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980028');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980029', 'Фиксатор на холод. алюминий — 22; 25 см', 'шт', 0, 'чёрный', 'стр. 15 каталога Allhause (рабочая версия); цена в каталоге не указана', 1440, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980029');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980054', 'Крепление для ручки', 'шт', 0, 'чёрный', 'стр. 16 каталога Allhause (рабочая версия); цена в каталоге не указана', 1450, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980054');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980055', 'Крепление для ручки', 'шт', 0, 'белый', 'стр. 16 каталога Allhause (рабочая версия); цена в каталоге не указана', 1460, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980055');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980056', 'Крепление для ручки', 'шт', 0, 'антрацит', 'стр. 16 каталога Allhause (рабочая версия); цена в каталоге не указана', 1470, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980056');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980009', 'Тахозы угловые — 18; 24; 28; 32; 42 мм', 'шт', 0, 'белый', 'стр. 16 каталога Allhause (рабочая версия); цена в каталоге не указана', 1480, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980009');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-I 199800013', 'Тахозы ломающиеся — 20x100', 'шт', 0, NULL, 'стр. 16 каталога Allhause (рабочая версия); цена в каталоге не указана; цветового кружка нет; артикул напечатан с 9 цифрами («199800013») и префиксом YF-I — так в каталоге; тот же артикул в каталоге и у: Ролик для резины пластиковый', 1490, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800013');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980045', 'Тахозы под створку каблук', 'шт', 0, 'белый', 'стр. 16 каталога Allhause (рабочая версия); цена в каталоге не указана', 1500, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980045');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980046', 'Тахозы с липучкой — 24; 32; 42 мм', 'шт', 0, 'белый', 'стр. 16 каталога Allhause (рабочая версия); цена в каталоге не указана', 1510, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980046');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980043', 'Мувель алюминиевый', 'шт', 0, 'чёрный', 'стр. 16 каталога Allhause (рабочая версия); цена в каталоге не указана', 1520, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980043');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980060', 'Скрытый навес на теп. алюминий 90°', 'шт', 0, 'чёрный', 'стр. 17 каталога Allhause (рабочая версия); цена в каталоге не указана; два товара с одинаковым названием на странице (YF-A 19980060 и 19980040)', 1530, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980060');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980041', 'Скрытый навес 90°', 'шт', 0, 'антрацит', 'стр. 17 каталога Allhause (рабочая версия); цена в каталоге не указана', 1540, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980041');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980040', 'Скрытый навес на теп. алюминий 90°', 'шт', 0, 'антрацит', 'стр. 17 каталога Allhause (рабочая версия); цена в каталоге не указана; два товара с одинаковым названием на странице (YF-A 19980060 и 19980040)', 1550, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980040');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980061', 'Шаблон для 3D навесов', 'шт', 0, 'антрацит', 'стр. 17 каталога Allhause (рабочая версия); цена в каталоге не указана', 1560, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980061');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980062', 'Подкладка под навес', 'шт', 0, 'белый', 'стр. 17 каталога Allhause (рабочая версия); цена в каталоге не указана', 1570, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980062');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980064', 'Подкладка под навес', 'шт', 0, 'антрацит', 'стр. 17 каталога Allhause (рабочая версия); цена в каталоге не указана', 1580, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980064');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-A 19980063', 'Подкладка под навес', 'шт', 0, 'чёрный', 'стр. 17 каталога Allhause (рабочая версия); цена в каталоге не указана', 1590, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-A 19980063');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Скобы окон и дверей', NULL, 'YF-E 19980001', 'Елка сухарь для дверей', 'шт', 0, 'серебро/хром', 'стр. 18 каталога Allhause (рабочая версия); цена в каталоге не указана', 1600, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-E 19980001');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Скобы окон и дверей', NULL, 'YF-E 19980002', 'Елка сухарь для окон', 'шт', 0, 'серебро/хром', 'стр. 18 каталога Allhause (рабочая версия); цена в каталоге не указана', 1610, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-E 19980002');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Скобы окон и дверей', NULL, 'YF-E 19980003', 'Сухарь на раму 45 холод. алюминий', 'шт', 0, 'серебро/хром', 'стр. 18 каталога Allhause (рабочая версия); цена в каталоге не указана', 1620, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-E 19980003');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Скобы окон и дверей', NULL, 'YF-E 19980004', 'Сухарь', 'шт', 0, 'серебро/хром', 'стр. 18 каталога Allhause (рабочая версия); цена в каталоге не указана', 1630, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-E 19980004');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Скобы окон и дверей', NULL, 'YF-E 19980005', 'Скоба алюминий — 36; 33', 'шт', 0, 'серебро/хром', 'стр. 18 каталога Allhause (рабочая версия); цена в каталоге не указана; размеры без единиц', 1640, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-E 19980005');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Скобы окон и дверей', NULL, 'YF-D 19980006', 'Скоба на пластик железная — 24; 34; 32', 'шт', 0, 'серебро/хром', 'стр. 18 каталога Allhause (рабочая версия); цена в каталоге не указана; размеры без единиц', 1650, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-D 19980006');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-D 19980009', 'Скоба на ПВХ', 'шт', 0, 'антрацит', 'стр. 19 каталога Allhause (рабочая версия); цена в каталоге не указана', 1660, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-D 19980009');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-D 19980010', 'Скоба на ПВХ', 'шт', 0, 'белый', 'стр. 19 каталога Allhause (рабочая версия); цена в каталоге не указана', 1670, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-D 19980010');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-D 19980004', 'Скоба металлические на холодную серию', 'шт', 0, 'серебро/хром', 'стр. 19 каталога Allhause (рабочая версия); цена в каталоге не указана', 1680, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-D 19980004');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-D 19980005', 'Крепление на импост уголок 90°', 'шт', 0, 'серебро/хром', 'стр. 19 каталога Allhause (рабочая версия); цена в каталоге не указана', 1690, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-D 19980005');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-D 19980011', 'Скоба железная — 24; 32; 34.', 'шт', 0, 'антрацит', 'стр. 19 каталога Allhause (рабочая версия); цена в каталоге не указана; на фото изделие жёлто-золотистого цвета (оцинковка), образец тёмно-серый', 1700, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-D 19980011');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-D 19980012', 'Крепления для импоста', 'шт', 0, 'антрацит', 'стр. 19 каталога Allhause (рабочая версия); цена в каталоге не указана', 1710, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-D 19980012');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-D 19980008', 'Выравнивающий уголок — 16 А; 14.7 А; 15.3 А.', 'шт', 0, 'серебро/хром', 'стр. 19 каталога Allhause (рабочая версия); цена в каталоге не указана', 1720, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-D 19980008');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-O 19980020', 'Уголок на спейсер — 6mm; 7 mm; 9mm; 10mm; 12mm; 14mm; 16mm; 20mm; 22mm; 24mm.', 'шт', 0, NULL, 'стр. 20 каталога Allhause (рабочая версия); цена в каталоге не указана', 1730, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980020');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-O 19980022', 'Заглушки на штульп', 'шт', 0, NULL, 'стр. 20 каталога Allhause (рабочая версия); цена в каталоге не указана', 1740, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980022');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-O 19980023', 'Защита для оконных углов', 'шт', 0, NULL, 'стр. 20 каталога Allhause (рабочая версия); цена в каталоге не указана', 1750, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980023');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-O 19980021', 'Уголок универсальный — 5,5; 8; 8,5; 10; 11,5; 15,5; 17,5; 19,5; 21,5; 23,5.', 'шт', 0, NULL, 'стр. 20 каталога Allhause (рабочая версия); цена в каталоге не указана', 1760, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980021');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Фурнитура для окон и дверей', NULL, 'YF-O 19980024', 'Монтажная пластина маленькая', 'шт', 0, NULL, 'стр. 20 каталога Allhause (рабочая версия); цена в каталоге не указана', 1770, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980024');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Уплотнители для окон и дверей', NULL, 'YF-O 19980001', 'Контурный уплотнитель 65 серия', 'шт', 0, 'чёрный', 'стр. 21 каталога Allhause (рабочая версия); цена в каталоге не указана; префикс YF-O совпадает с разделом «Фурнитура» (YF-O 19980020…24) — номера не пересекаются', 1780, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980001');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Уплотнители для окон и дверей', NULL, 'YF-O 19980002', 'Уплотнитель на фасад JT005', 'шт', 0, 'чёрный', 'стр. 21 каталога Allhause (рабочая версия); цена в каталоге не указана', 1790, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980002');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Уплотнители для окон и дверей', NULL, 'YF-O 19980004', 'Шнур для москитной сетки 4.9/5.1 — 4.9/5.1 (в названии)', 'шт', 0, 'антрацит', 'стр. 21 каталога Allhause (рабочая версия); цена в каталоге не указана', 1800, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980004');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Уплотнители для окон и дверей', NULL, 'YF-O 19980003', 'Шнур для москитной сетки 4.9/5.1 — 4.9/5.1 (в названии)', 'шт', 0, 'белый', 'стр. 21 каталога Allhause (рабочая версия); цена в каталоге не указана', 1810, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980003');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Уплотнители для окон и дверей', NULL, 'YF-O 19980005', 'Уплотнитель под штапик JT004', 'шт', 0, 'чёрный', 'стр. 21 каталога Allhause (рабочая версия); цена в каталоге не указана', 1820, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980005');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Уплотнители для окон и дверей', NULL, 'YF-O 19980006', 'Уплотнитель под створку JT006', 'шт', 0, 'чёрный', 'стр. 21 каталога Allhause (рабочая версия); цена в каталоге не указана', 1830, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980006');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Уплотнители для окон и дверей', NULL, 'YF-O 19980007', 'Уплотнитель на створку T002', 'шт', 0, 'чёрный', 'стр. 21 каталога Allhause (рабочая версия); цена в каталоге не указана', 1840, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980007');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Уплотнители для окон и дверей', NULL, 'YF-O 19980008', 'Уплотнитель под штапик JT004 A', 'шт', 0, 'чёрный', 'стр. 22 каталога Allhause (рабочая версия); цена в каталоге не указана', 1850, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980008');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Уплотнители для окон и дверей', NULL, 'YF-O 19980010', 'Контурный уплотнитель 75 серия', 'шт', 0, 'чёрный', 'стр. 22 каталога Allhause (рабочая версия); цена в каталоге не указана', 1860, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980010');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Уплотнители для окон и дверей', NULL, 'YF-O 19980012', 'Уплотнитель на 45 холод. серию JT011', 'шт', 0, 'антрацит', 'стр. 22 каталога Allhause (рабочая версия); цена в каталоге не указана', 1870, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980012');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Уплотнители для окон и дверей', NULL, 'YF-O 19980009', 'Уплотнитель на оконную створку JT007', 'шт', 0, 'чёрный', 'стр. 22 каталога Allhause (рабочая версия); цена в каталоге не указана', 1880, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980009');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Уплотнители для окон и дверей', NULL, 'YF-O 19980011', 'Уплотнитель под оконную створку JT001', 'шт', 0, 'чёрный', 'стр. 22 каталога Allhause (рабочая версия); цена в каталоге не указана', 1890, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980011');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Уплотнители для окон и дверей', NULL, 'YF-O 19980013', 'Уплотнитель на дверную створку JT008', 'шт', 0, 'чёрный', 'стр. 22 каталога Allhause (рабочая версия); цена в каталоге не указана', 1900, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980013');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Уплотнители для окон и дверей', NULL, 'YF-O 19980014', 'Уплотнитель под Европласт', 'шт', 0, 'чёрный', 'стр. 23 каталога Allhause (рабочая версия); цена в каталоге не указана', 1910, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980014');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Уплотнители для окон и дверей', NULL, 'YF-O 19980016', 'Термомост — 24; 32.', 'шт', 0, 'антрацит', 'стр. 23 каталога Allhause (рабочая версия); цена в каталоге не указана', 1920, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980016');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Уплотнители для окон и дверей', NULL, 'YF-O 19980018', 'Уплотнитель под стеклопакет JT003', 'шт', 0, 'антрацит', 'стр. 23 каталога Allhause (рабочая версия); цена в каталоге не указана', 1930, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980018');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Уплотнители для окон и дверей', NULL, 'YF-O 19980015', 'Пенная губка', 'шт', 0, 'чёрный', 'стр. 23 каталога Allhause (рабочая версия); цена в каталоге не указана; на фото губка коричневая, образец чёрный', 1940, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980015');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Уплотнители для окон и дверей', NULL, 'YF-O 19980017', 'Уголок на контурный уплотнитель 65 серия', 'шт', 0, 'чёрный', 'стр. 23 каталога Allhause (рабочая версия); цена в каталоге не указана', 1950, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980017');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Уплотнители для окон и дверей', NULL, 'YF-O 19980019', 'Уплотнитель на 45 холод. серию JT012', 'шт', 0, 'чёрный', 'стр. 23 каталога Allhause (рабочая версия); цена в каталоге не указана', 1960, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-O 19980019');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980001', 'Навес оконный на теплый алюминий — 150mm', 'шт', 0, 'белый', 'стр. 24 каталога Allhause (рабочая версия); цена в каталоге не указана', 1970, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980001');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980002', 'Навес оконный на теплый алюминий — 150mm', 'шт', 0, 'антрацит', 'стр. 24 каталога Allhause (рабочая версия); цена в каталоге не указана', 1980, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980002');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980003', 'Навес оконный на теплый алюминий — 150mm', 'шт', 0, 'чёрный', 'стр. 24 каталога Allhause (рабочая версия); цена в каталоге не указана', 1990, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980003');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980004', 'Навес оконный на теплый алюминий — 150mm', 'шт', 0, 'бронза', 'стр. 24 каталога Allhause (рабочая версия); цена в каталоге не указана', 2000, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980004');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980006', 'Навес дверной на теп. алюм. — 150mm', 'шт', 0, 'белый', 'стр. 24 каталога Allhause (рабочая версия); цена в каталоге не указана', 2010, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980006');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980007', 'Навес дверной на теп. алюм. — 150mm', 'шт', 0, 'антрацит', 'стр. 24 каталога Allhause (рабочая версия); цена в каталоге не указана', 2020, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980007');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980008', 'Навес дверной на теп. алюм. — 150mm', 'шт', 0, 'чёрный', 'стр. 24 каталога Allhause (рабочая версия); цена в каталоге не указана', 2030, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980008');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980009', 'Навес дверной на теп. алюм. — 150mm', 'шт', 0, 'бронза', 'стр. 24 каталога Allhause (рабочая версия); цена в каталоге не указана', 2040, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980009');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980010', 'Навес дверной на теп. алюм. — 150mm', 'шт', 0, 'серебро/хром', 'стр. 24 каталога Allhause (рабочая версия); цена в каталоге не указана', 2050, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980010');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980011', 'Навес дверной на холодный алюминий', 'шт', 0, 'белый', 'стр. 24 каталога Allhause (рабочая версия); цена в каталоге не указана', 2060, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980011');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980012', 'Навес дверной на холодный алюминий', 'шт', 0, 'антрацит', 'стр. 24 каталога Allhause (рабочая версия); цена в каталоге не указана', 2070, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980012');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980013', 'Навес дверной на холодный алюминий', 'шт', 0, 'чёрный', 'стр. 24 каталога Allhause (рабочая версия); цена в каталоге не указана', 2080, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980013');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980014', 'Навес оконный на холодный алюминий', 'шт', 0, 'белый', 'стр. 24 каталога Allhause (рабочая версия); цена в каталоге не указана', 2090, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980014');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980015', 'Навес оконный на холодный алюминий', 'шт', 0, 'антрацит', 'стр. 24 каталога Allhause (рабочая версия); цена в каталоге не указана', 2100, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980015');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980016', 'Навес оконный на холодный алюминий', 'шт', 0, 'чёрный', 'стр. 24 каталога Allhause (рабочая версия); цена в каталоге не указана', 2110, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980016');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980017', 'Навес оконный на холодный алюминий', 'шт', 0, 'бронза', 'стр. 24 каталога Allhause (рабочая версия); цена в каталоге не указана', 2120, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980017');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980018', 'Навес оконный на холодный алюминий', 'шт', 0, 'антрацит', 'стр. 24 каталога Allhause (рабочая версия); цена в каталоге не указана; образец с крапчатой/структурной текстурой (антрацит структурный?)', 2130, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980018');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 199800020', 'Навес дверной 2D', 'шт', 0, 'чёрный', 'стр. 25 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 2140, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 199800020');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980026', 'Навес оконный на теп. алюминий — 130mm, левый и правый', 'шт', 0, NULL, 'стр. 25 каталога Allhause (рабочая версия); цена в каталоге не указана; образец тёмно-синий/фиолетовый (RGB 43,40,61) — не из стандартной палитры', 2150, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980026');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980027', 'Навес оконный на теп. алюминий — 130mm, левый и правый', 'шт', 0, 'чёрный', 'стр. 25 каталога Allhause (рабочая версия); цена в каталоге не указана', 2160, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980027');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980028', 'Навес дверной 3D', 'шт', 0, 'белый', 'стр. 25 каталога Allhause (рабочая версия); цена в каталоге не указана', 2170, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980028');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980030', 'Навес дверной 3D', 'шт', 0, 'чёрный', 'стр. 25 каталога Allhause (рабочая версия); цена в каталоге не указана', 2180, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980030');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980029', 'Навес дверной 3D', 'шт', 0, 'антрацит', 'стр. 25 каталога Allhause (рабочая версия); цена в каталоге не указана', 2190, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980029');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980031', 'Навес оконный на теплый алюминий — 100мм', 'шт', 0, 'белый', 'стр. 25 каталога Allhause (рабочая версия); цена в каталоге не указана', 2200, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980031');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980032', 'Навес оконный на теплый алюминий — 100мм', 'шт', 0, 'чёрный', 'стр. 25 каталога Allhause (рабочая версия); цена в каталоге не указана', 2210, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980032');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на алюминий', NULL, 'YF-P 19980033', 'Навес оконный на теплый алюминий — 100мм', 'шт', 0, 'бордо', 'стр. 25 каталога Allhause (рабочая версия); цена в каталоге не указана', 2220, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-P 19980033');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на ПВХ', NULL, 'YF-H 19980001', 'Навес оконный 75 алюминий на ПВХ', 'шт', 0, 'белый', 'стр. 26 каталога Allhause (рабочая версия); цена в каталоге не указана', 2230, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-H 19980001');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на ПВХ', NULL, 'YF-H 19980003', 'Навес оконный 75 алюминий на ПВХ', 'шт', 0, 'антрацит', 'стр. 26 каталога Allhause (рабочая версия); цена в каталоге не указана', 2240, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-H 19980003');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на ПВХ', NULL, 'YF-H 19980002', 'Навес оконный 75 алюминий на ПВХ', 'шт', 0, 'бронза', 'стр. 26 каталога Allhause (рабочая версия); цена в каталоге не указана', 2250, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-H 19980002');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на ПВХ', NULL, 'YF-H 19980004', 'Навес дверной алюминий на ПВХ крафт', 'шт', 0, 'белый', 'стр. 26 каталога Allhause (рабочая версия); цена в каталоге не указана', 2260, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-H 19980004');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на ПВХ', NULL, 'YF-H 19980006', 'Навес дверной алюминий на ПВХ крафт', 'шт', 0, 'антрацит', 'стр. 26 каталога Allhause (рабочая версия); цена в каталоге не указана', 2270, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-H 19980006');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на ПВХ', NULL, 'YF-H 19980005', 'Навес дверной алюминий на ПВХ крафт', 'шт', 0, 'чёрный', 'стр. 26 каталога Allhause (рабочая версия); цена в каталоге не указана', 2280, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-H 19980005');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на ПВХ', NULL, 'YF-H 19980007', 'Навес дверной 95 алюминий на ПВХ', 'шт', 0, 'белый', 'стр. 26 каталога Allhause (рабочая версия); цена в каталоге не указана', 2290, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-H 19980007');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на ПВХ', NULL, 'YF-H 19980010', 'Навес дверной 95 алюминий на ПВХ', 'шт', 0, 'антрацит', 'стр. 26 каталога Allhause (рабочая версия); цена в каталоге не указана', 2300, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-H 19980010');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на ПВХ', NULL, 'YF-H 19980008', 'Навес дверной 95 алюминий на ПВХ', 'шт', 0, 'чёрный', 'стр. 26 каталога Allhause (рабочая версия); цена в каталоге не указана', 2310, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-H 19980008');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на ПВХ', NULL, 'YF-H 19980009', 'Навес дверной металлопласт 95', 'шт', 0, 'белый', 'стр. 26 каталога Allhause (рабочая версия); цена в каталоге не указана', 2320, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-H 19980009');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на ПВХ', NULL, 'YF-H 19980011', 'Навес дверной металлопласт 95', 'шт', 0, 'бронза', 'стр. 26 каталога Allhause (рабочая версия); цена в каталоге не указана', 2330, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-H 19980011');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на ПВХ', NULL, 'YF-H 19980012', 'Навес дверной металлопласт 95', 'шт', 0, 'золотой дуб', 'стр. 26 каталога Allhause (рабочая версия); цена в каталоге не указана', 2340, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-H 19980012');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на ПВХ', NULL, 'YF-H 19980013', 'Навес дверной металлопласт 95', 'шт', 0, 'антрацит', 'стр. 26 каталога Allhause (рабочая версия); цена в каталоге не указана', 2350, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-H 19980013');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Навесы для окон и дверей на ПВХ', NULL, 'YF-H 19980014', 'Навес оконный на ПВХ 75', 'шт', 0, 'белый', 'стр. 26 каталога Allhause (рабочая версия); цена в каталоге не указана', 2360, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-H 19980014');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Профили', NULL, 'YF-R 199800012', 'Импост для москитного профиля', 'шт', 0, 'белый', 'стр. 27 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 2370, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-R 199800012');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Профили', NULL, 'YF-R 199800011', 'Импост для москитного профиля', 'шт', 0, 'бронза', 'стр. 27 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 2380, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-R 199800011');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Профили', NULL, 'YF-R 199800013', 'Импост для москитного профиля', 'шт', 0, 'антрацит', 'стр. 27 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 2390, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-R 199800013');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Профили', NULL, 'YF-R 19980003', 'ПМС внутренний', 'шт', 0, 'бордо', 'стр. 27 каталога Allhause (рабочая версия); цена в каталоге не указана', 2400, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-R 19980003');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Профили', NULL, 'YF-R 19980004', 'ПМС внутренний', 'шт', 0, 'белый', 'стр. 27 каталога Allhause (рабочая версия); цена в каталоге не указана', 2410, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-R 19980004');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Профили', NULL, 'YF-R 19980005', 'ПМС внутренний', 'шт', 0, 'золотой дуб', 'стр. 27 каталога Allhause (рабочая версия); цена в каталоге не указана', 2420, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-R 19980005');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Профили', NULL, 'YF-R 19980006', 'ПМС внутренний', 'шт', 0, 'антрацит', 'стр. 27 каталога Allhause (рабочая версия); цена в каталоге не указана', 2430, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-R 19980006');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Профили', NULL, 'YF-R 199800017', 'Наклейки на плиссе', 'шт', 0, 'антрацит', 'стр. 27 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 2440, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-R 199800017');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Профили', NULL, 'YF-R 19980001', 'Профиль оконный Z 65 серия', 'шт', 0, 'бронза', 'стр. 27 каталога Allhause (рабочая версия); цена в каталоге не указана', 2450, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-R 19980001');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Профили', NULL, 'YF-R 199800015', 'Профиль оконный Z 65 серия', 'шт', 0, 'белый', 'стр. 27 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 2460, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-R 199800015');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Профили', NULL, 'YF-R 199800014', 'Профиль оконный Z 65 серия', 'шт', 0, 'золотой дуб', 'стр. 27 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 2470, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-R 199800014');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Профили', NULL, 'YF-R 199800016', 'Профиль оконный Z 65 серия', 'шт', 0, 'антрацит', 'стр. 27 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 2480, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-R 199800016');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Профили', NULL, 'YF-R 19980002', 'Профиль оконный Z 75 серия', 'шт', 0, 'бронза', 'стр. 27 каталога Allhause (рабочая версия); цена в каталоге не указана', 2490, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-R 19980002');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Профили', NULL, 'YF-R 199800019', 'Профиль оконный Z 75 серия', 'шт', 0, 'белый', 'стр. 27 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 2500, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-R 199800019');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Профили', NULL, 'YF-R 199800018', 'Профиль оконный Z 75 серия', 'шт', 0, 'золотой дуб', 'стр. 27 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 2510, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-R 199800018');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Профили', NULL, 'YF-R 199800020', 'Профиль оконный Z 75 серия', 'шт', 0, 'антрацит', 'стр. 27 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 2520, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-R 199800020');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Профили', NULL, 'YF-R 19980007', 'ПМС дверной наружний', 'шт', 0, 'бордо', 'стр. 27 каталога Allhause (рабочая версия); цена в каталоге не указана', 2530, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-R 19980007');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Профили', NULL, 'YF-R 19980008', 'ПМС дверной наружний', 'шт', 0, 'белый', 'стр. 27 каталога Allhause (рабочая версия); цена в каталоге не указана', 2540, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-R 19980008');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Профили', NULL, 'YF-R 19980009', 'ПМС дверной наружний', 'шт', 0, 'золотой дуб', 'стр. 27 каталога Allhause (рабочая версия); цена в каталоге не указана', 2550, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-R 19980009');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Профили', NULL, 'YF-R 199800010', 'ПМС дверной наружний', 'шт', 0, 'антрацит', 'стр. 27 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 2560, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-R 199800010');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Сетки', NULL, 'YF-N 19980001', 'Наносетка 3-х слойная', 'шт', 0, 'антрацит', 'стр. 28 каталога Allhause (рабочая версия); цена в каталоге не указана', 2570, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-N 19980001');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Сетки', NULL, 'YF-N 19980002', 'Наносетка 1-слойная водонепроницаемая', 'шт', 0, 'чёрный', 'стр. 28 каталога Allhause (рабочая версия); цена в каталоге не указана', 2580, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-N 19980002');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Сетки', NULL, 'YF-N 19980003', 'Москитная сетка антипыль', 'шт', 0, 'антрацит', 'стр. 28 каталога Allhause (рабочая версия); цена в каталоге не указана', 2590, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-N 19980003');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Сетки', NULL, 'YF-N 19980004', 'Москитная сетка антипыль', 'шт', 0, 'чёрный', 'стр. 28 каталога Allhause (рабочая версия); цена в каталоге не указана', 2600, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-N 19980004');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Сетки', NULL, 'YF-N 19980005', 'Москитная сетка на плиссе', 'шт', 0, 'антрацит', 'стр. 28 каталога Allhause (рабочая версия); цена в каталоге не указана; тот же артикул, что у «Нитка для плиссе» на этой странице; тот же артикул в каталоге и у: Нитка для плиссе', 2610, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-N 19980005');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Сетки', NULL, 'YF-N 19980006', 'Москитная сетка штора на дверь', 'шт', 0, 'антрацит', 'стр. 28 каталога Allhause (рабочая версия); цена в каталоге не указана', 2620, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-N 19980006');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Сетки', NULL, 'YF-N 19980007', 'Москитная сетка антимошка', 'шт', 0, 'антрацит', 'стр. 29 каталога Allhause (рабочая версия); цена в каталоге не указана', 2630, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-N 19980007');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Сетки', NULL, 'YF-N 19980008', 'Москитная сетка антимошка', 'шт', 0, 'чёрный', 'стр. 29 каталога Allhause (рабочая версия); цена в каталоге не указана', 2640, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-N 19980008');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Сетки', NULL, 'YF-N 19980009', 'Москиткная сетка железная с квадратными ячейками', 'шт', 0, 'чёрный', 'стр. 29 каталога Allhause (рабочая версия); цена в каталоге не указана; опечатка «Москиткная» в каталоге', 2650, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-N 19980009');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Сетки', NULL, 'YF-N 19980010', 'Москиткная сетка железная с круглыми ячейками', 'шт', 0, 'чёрный', 'стр. 29 каталога Allhause (рабочая версия); цена в каталоге не указана; опечатка «Москиткная» в каталоге', 2660, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-N 19980010');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Сетки', NULL, 'YF-N 19980011', 'КМС на плиссе', 'шт', 0, NULL, 'стр. 29 каталога Allhause (рабочая версия); цена в каталоге не указана', 2670, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-N 19980011');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Сетки', NULL, 'YF-N 19980012', 'КМС внутренний', 'шт', 0, 'бордо', 'стр. 29 каталога Allhause (рабочая версия); цена в каталоге не указана', 2680, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-N 19980012');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Сетки', NULL, 'YF-N 19980013', 'КМС внутренний', 'шт', 0, 'белый', 'стр. 29 каталога Allhause (рабочая версия); цена в каталоге не указана', 2690, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-N 19980013');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Сетки', NULL, 'YF-N 19980014', 'КМС внутренний', 'шт', 0, 'золотой дуб', 'стр. 29 каталога Allhause (рабочая версия); цена в каталоге не указана', 2700, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-N 19980014');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Сетки', NULL, 'YF-N 19980015', 'КМС внутренний', 'шт', 0, 'антрацит', 'стр. 29 каталога Allhause (рабочая версия); цена в каталоге не указана', 2710, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-N 19980015');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Сетки', NULL, 'YF-I 19980026', 'КМС наружний — 10*20; 10*25.', 'шт', 0, 'бордо', 'стр. 29 каталога Allhause (рабочая версия); цена в каталоге не указана; префикс YF-I (не YF-N), так напечатано', 2720, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 19980026');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Сетки', NULL, 'YF-I 19980027', 'КМС наружний — 10*20; 10*25.', 'шт', 0, 'белый', 'стр. 29 каталога Allhause (рабочая версия); цена в каталоге не указана; префикс YF-I (не YF-N), так напечатано', 2730, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 19980027');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Сетки', NULL, 'YF-I 19980028', 'КМС наружний — 10*20; 10*25.', 'шт', 0, 'золотой дуб', 'стр. 29 каталога Allhause (рабочая версия); цена в каталоге не указана; префикс YF-I (не YF-N), так напечатано', 2740, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 19980028');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Сетки', NULL, 'YF-I 19980029', 'КМС наружний — 10*20; 10*25.', 'шт', 0, 'антрацит', 'стр. 29 каталога Allhause (рабочая версия); цена в каталоге не указана; префикс YF-I (не YF-N), так напечатано', 2750, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 19980029');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Герметик и пена', NULL, 'YF-M 19980001', 'Горячий герметик', 'шт', 0, 'чёрный', 'стр. 30 каталога Allhause (рабочая версия); цена в каталоге не указана', 2760, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-M 19980001');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Герметик и пена', NULL, 'YF-M 19980006', 'Горячий герметик', 'шт', 0, 'антрацит', 'стр. 30 каталога Allhause (рабочая версия); цена в каталоге не указана', 2770, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-M 19980006');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Герметик и пена', NULL, 'YF-M 19980005', 'Горячий герметик', 'шт', 0, 'белый', 'стр. 30 каталога Allhause (рабочая версия); цена в каталоге не указана', 2780, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-M 19980005');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Герметик и пена', NULL, 'YF-M 19980002', 'Силикон', 'шт', 0, NULL, 'стр. 30 каталога Allhause (рабочая версия); цена в каталоге не указана', 2790, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-M 19980002');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Герметик и пена', NULL, 'YF-M 19980004', 'Монтажная пена летняя', 'шт', 0, NULL, 'стр. 30 каталога Allhause (рабочая версия); цена в каталоге не указана', 2800, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-M 19980004');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Герметик и пена', NULL, 'YF-M 19980003', 'Монтажная пена летняя', 'шт', 0, NULL, 'стр. 30 каталога Allhause (рабочая версия); цена в каталоге не указана; второй товар с тем же названием (на фото баллон GNS A11)', 2810, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-M 19980003');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Герметик и пена', NULL, 'YF-M 19980007', 'Горячий герметик', 'шт', 0, 'чёрный', 'стр. 30 каталога Allhause (рабочая версия); цена в каталоге не указана; второй товар с тем же названием (на фото туба YONGUAN)', 2820, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-M 19980007');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Герметик и пена', NULL, 'YF-M 19980009', 'Горячий герметик', 'шт', 0, 'антрацит', 'стр. 30 каталога Allhause (рабочая версия); цена в каталоге не указана; второй товар с тем же названием (на фото туба YONGUAN)', 2830, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-M 19980009');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Герметик и пена', NULL, 'YF-M 19980008', 'Горячий герметик', 'шт', 0, 'белый', 'стр. 30 каталога Allhause (рабочая версия); цена в каталоге не указана; второй товар с тем же названием (на фото туба YONGUAN)', 2840, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-M 19980008');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Герметик и пена', NULL, 'YF-M 19980010', 'Клей для сухарей', 'шт', 0, NULL, 'стр. 30 каталога Allhause (рабочая версия); цена в каталоге не указана', 2850, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-M 19980010');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800031', 'Ступор для ручки', 'шт', 0, NULL, 'стр. 31 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 2860, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800031');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 19980002', 'Ступор для двери', 'шт', 0, NULL, 'стр. 31 каталога Allhause (рабочая версия); цена в каталоге не указана', 2870, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 19980002');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 19980003', '«Т» замок', 'шт', 0, 'белый', 'стр. 31 каталога Allhause (рабочая версия); цена в каталоге не указана', 2880, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 19980003');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 19980005', '«Т» замок', 'шт', 0, 'антрацит', 'стр. 31 каталога Allhause (рабочая версия); цена в каталоге не указана', 2890, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 19980005');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 19980004', '«Т» замок', 'шт', 0, 'золотой дуб', 'стр. 31 каталога Allhause (рабочая версия); цена в каталоге не указана', 2900, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 19980004');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 19980006', '«Т» замок', 'шт', 0, 'бордо', 'стр. 31 каталога Allhause (рабочая версия); цена в каталоге не указана', 2910, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 19980006');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 19980007', 'Детская защита PinCata', 'шт', 0, 'белый', 'стр. 31 каталога Allhause (рабочая версия); цена в каталоге не указана; в белой упаковке', 2920, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 19980007');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 19980008', 'Детская защита PinCata', 'шт', 0, 'антрацит', 'стр. 31 каталога Allhause (рабочая версия); цена в каталоге не указана; в белой упаковке', 2930, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 19980008');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 19980009', 'Детская защита PinCata', 'шт', 0, 'чёрный', 'стр. 31 каталога Allhause (рабочая версия); цена в каталоге не указана; в белой упаковке', 2940, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 19980009');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 19980010', 'Детская защита PinCata', 'шт', 0, 'бордо', 'стр. 31 каталога Allhause (рабочая версия); цена в каталоге не указана; в белой упаковке', 2950, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 19980010');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 19980011', 'Детская защита PinCata', 'шт', 0, 'золотой дуб', 'стр. 31 каталога Allhause (рабочая версия); цена в каталоге не указана; в белой упаковке', 2960, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 19980011');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 19980001', 'Детская защита PinCata', 'шт', 0, 'чёрный', 'стр. 31 каталога Allhause (рабочая версия); цена в каталоге не указана; в красной упаковке', 2970, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 19980001');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800032', 'Детская защита PinCata', 'шт', 0, 'чёрный', 'стр. 31 каталога Allhause (рабочая версия); цена в каталоге не указана; в красной упаковке; 9 цифр в номере, так напечатано', 2980, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800032');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800033', 'Детская защита PinCata', 'шт', 0, 'чёрный', 'стр. 31 каталога Allhause (рабочая версия); цена в каталоге не указана; в красной упаковке; 9 цифр в номере, так напечатано', 2990, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800033');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800012', 'Шестигранник — 5; 3; 2,5; 2.', 'шт', 0, NULL, 'стр. 32 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3000, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800012');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800014', 'Лопата для растахозки', 'шт', 0, NULL, 'стр. 32 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3010, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800014');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800036', 'Молоток деревянный', 'шт', 0, NULL, 'стр. 32 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3020, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800036');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800035', 'Молоток резиновый с железной ручкой', 'шт', 0, NULL, 'стр. 32 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3030, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800035');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800034', 'Ролик для резины деревянный', 'шт', 0, NULL, 'стр. 32 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3040, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800034');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800037', 'Сверло — 3,2; 5,2; 6,2; 10; 13.', 'шт', 0, NULL, 'стр. 33 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3050, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800037');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800021', 'Шруп саморез — 16, 19, 25, 32, 40', 'шт', 0, NULL, 'стр. 33 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3060, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800021');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800039', 'Фреза', 'шт', 0, NULL, 'стр. 33 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3070, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800039');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800015', 'Насадки для стеклореза', 'шт', 0, NULL, 'стр. 33 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3080, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800015');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800016', 'Швабра для стеклореза — 1,2 м; 1,5 м; 1,8 м.', 'шт', 0, NULL, 'стр. 33 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3090, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800016');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 19980017', 'Крышка для сердцевины', 'шт', 0, 'бронза', 'стр. 33 каталога Allhause (рабочая версия); цена в каталоге не указана', 3100, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 19980017');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 19980018', 'Крышка для сердцевины', 'шт', 0, 'чёрный', 'стр. 33 каталога Allhause (рабочая версия); цена в каталоге не указана', 3110, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 19980018');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 19980019', 'Крышка для сердцевины', 'шт', 0, 'антрацит', 'стр. 33 каталога Allhause (рабочая версия); цена в каталоге не указана', 3120, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 19980019');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800038', 'Крышка для сердцевины', 'шт', 0, 'белый', 'стр. 33 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3130, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800038');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800040', 'Клей строительный', 'шт', 0, NULL, 'стр. 34 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3140, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800040');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800041', 'Пистолет для клея на сухарь', 'шт', 0, NULL, 'стр. 34 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3150, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800041');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800042', 'Пистолет для пены', 'шт', 0, NULL, 'стр. 34 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3160, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800042');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800043', 'Пистолет двойной для клея', 'шт', 0, NULL, 'стр. 34 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3170, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800043');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800044', 'Пистолет для силикона', 'шт', 0, NULL, 'стр. 34 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3180, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800044');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800045', 'Клиний монтажный', 'шт', 0, NULL, 'стр. 34 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3190, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800045');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800047', 'Шуруповерт', 'шт', 0, NULL, 'стр. 35 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3200, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800047');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800048', 'Присоска тройная', 'шт', 0, NULL, 'стр. 35 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3210, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800048');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800049', 'Монтажная надувная подушка', 'шт', 0, NULL, 'стр. 35 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3220, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800049');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800050', 'Лопата для ручного станка', 'шт', 0, NULL, 'стр. 35 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3230, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800050');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800051', 'Красный паяльный станок', 'шт', 0, NULL, 'стр. 35 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3240, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800051');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800030', 'Тефлон — 1,03 m x 50 m; 125 mm x 10 m.', 'шт', 0, NULL, 'стр. 36 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3250, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800030');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Другое', NULL, 'YF-I 199800046', 'Пленка стретч', 'шт', 0, NULL, 'стр. 36 каталога Allhause (рабочая версия); цена в каталоге не указана; 9 цифр в номере, так напечатано', 3260, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'YF-I 199800046');
