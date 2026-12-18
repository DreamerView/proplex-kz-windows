-- 116: каталоги фурнитуры алюминия HOPO (каталог 2021) и VITRUV (системы C20, UNPD, WP, MQU, двери).
-- HOPO — товары: ручки, корпуса приводов, запоры, петли и ножницы, ограничители, двери, раздвижные замки, ролики; перевод с китайского.
-- VITRUV — товары из таблиц состава и комплекты на створку (вид «Комплекты фурнитуры алюминия»): размеры створки и нагрузка — в названии
-- и примечании, «до кг» пусто, чтобы автоподбор по массе брал прежние комплекты; новый комплект выбирается на створке вручную.
-- Цен в каталогах нет — 0: впишите цены поставщика. Артикулы и размеры — как напечатаны.
SET NAMES utf8mb4;

INSERT INTO pw_brands (kind, name, country, site, note, sort, active)
SELECT 'hardware', 'HOPO', 'Китай', NULL, 'HOPO: фурнитура для алюминиевых окон и дверей', 72, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_brands WHERE kind = 'hardware' AND name = 'HOPO');
SET @brand = (SELECT id FROM pw_brands WHERE kind = 'hardware' AND name = 'HOPO' ORDER BY id LIMIT 1);
INSERT INTO pw_hw_catalogs (name, brand, brand_id, kind, supplier_id, currency, note, sort, active)
SELECT 'HOPO — фурнитура алюминия (каталог 2021)', 'HOPO', @brand, 'accessory', NULL, 'KZT', 'Каталог HOPO 2021.12.07 (перевод с китайского): цены не указаны — впишите цены поставщика', 45, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_catalogs WHERE name = 'HOPO — фурнитура алюминия (каталог 2021)');
SET @cat = (SELECT id FROM pw_hw_catalogs WHERE name = 'HOPO — фурнитура алюминия (каталог 2021)' ORDER BY id LIMIT 1);
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки без основания', 'handle', 'PH401', 'Ручка без основания PH401 (без фрезеровки) — Штифт: стандартной длины; габариты 142,4×79,4 мм, ширина 34,2 мм', 'шт', 0, 'серебро, тёмная бронза, чёрный', 'стр. 01 каталога HOPO; 免铣无基座执手PH401; С корпусом привода без фрезеровки паза; Порошковая окраска; Строка «产品编号» не напечатана, артикул из названия. PH401 ручка без основания_стандартная длина штифта_цвет; цена не указана', 10, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PH401');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки без основания', 'handle', 'PH312.**.##', 'Ручка без основания PH312 — ** — длина штифта под заказ; длина ручки 145,7 мм', 'шт', 0, 'серебро, тёмная бронза, чёрный', 'стр. 02 каталога HOPO; 无基座执手PH312; Окна, открывающиеся внутрь и наружу; Анодирование / порошковая окраска; PH312 ручка_длина штифта_цвет; цена не указана', 20, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PH312.**.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки без основания', 'handle', 'PH313.**.##L/R', 'Ручка без основания PH313 — ** — длина штифта под заказ; длина ручки 152,3 мм', 'шт', 0, 'серебро, тёмная бронза, чёрный', 'стр. 02 каталога HOPO; 无基座执手PH313; Окна, открывающиеся внутрь и наружу; Анодирование / порошковая окраска; PH313 ручка_длина штифта_цвет, левая/правая; цена не указана', 30, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PH313.**.##L/R');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки на квадратном штифте', 'handle', 'PH916.00.##H5', 'Ручка на квадратном штифте PH916 — Штифт: с квадратным штифтом SP07.12.XX; длина 175,96 мм', 'шт', 0, 'серебро, чёрный', 'стр. 03 каталога HOPO; 方轴执手PH916; Распашные двери и окна; Порошковая окраска; PH915 ручка_длина штифта_цвет (в пояснении так напечатано «PH915»); цена не указана', 40, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PH916.00.##H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки на квадратном штифте', 'handle', 'PH917.00.XXL/R', 'Ручка на квадратном штифте PH917 — Штифт: с квадратным штифтом SP07.12.XX', 'шт', 0, 'серебро, чёрный', 'стр. 04 каталога HOPO; 方轴执手PH917; Окна, открывающиеся наружу; Порошковая окраска; PH917 ручка_без штифта_цвет, левая/правая; цена не указана', 50, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PH917.00.XXL/R');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки на квадратном штифте', 'handle', 'PH922.00.XX', 'Ручка на квадратном штифте PH922 — Штифт: с квадратным штифтом SP07.12.XX; длина 169 мм', 'шт', 0, 'серебро, тёмная бронза, чёрный', 'стр. 05 каталога HOPO; 方轴执手PH922; Распашные окна; Порошковая окраска; PH922 ручка_без штифта_цвет; цена не указана', 60, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PH922.00.XX');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки на квадратном штифте', 'handle', 'PH936.00.XX', 'Ручка на квадратном штифте PH936 (с кнопкой-фиксатором) — Штифт: с квадратным штифтом SP07.12.XX', 'шт', 0, 'серебро, чёрный', 'стр. 05 каталога HOPO; 方轴执手PH936; Распашные двери и окна; Порошковая окраска; PH936 ручка_без штифта_цвет; цена не указана', 70, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PH936.00.XX');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки на квадратном штифте', 'handle', 'PH923.00.XXL/R', 'Ручка на квадратном штифте PH923 — Штифт: с квадратным штифтом SP07.12.XX; длина 172 мм', 'шт', 0, 'серебро, тёмная бронза, чёрный', 'стр. 06 каталога HOPO; 方轴执手PH923; Распашные окна; Порошковая окраска; PH923 ручка_без штифта_цвет, левая/правая; цена не указана', 80, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PH923.00.XXL/R');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки на квадратном штифте', 'handle', 'PH924.00.##H5', 'Ручка на квадратном штифте PH924 — Штифт: с квадратным штифтом SP07.07.XX; длина 175,1 мм, основание 39,2 мм', 'шт', 0, 'серебро, чёрный', 'стр. 06 каталога HOPO; 方轴执手PH924; Окна, открывающиеся наружу; Порошковая окраска; PH924 ручка_длина штифта_цвет; цена не указана', 90, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PH924.00.##H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки на квадратном штифте', 'handle', 'PH177.**.##L/R', 'Ручка на квадратном штифте PH177 (плоская) — Штифт: с квадратным штифтом SP07.07.XX; длина 170,44 мм', 'шт', 0, 'серебро, тёмная бронза', 'стр. 07 каталога HOPO; 方轴执手PH177; Двойные окна, открывающиеся наружу; Анодирование; PH177 плоская ручка_длина штифта_цвет, левая/правая; цена не указана', 100, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PH177.**.##L/R');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки на квадратном штифте', 'handle', 'PH107.XX.##', 'Ручка на квадратном штифте PH107 — Штифт: с квадратным штифтом SP07.00.XX', 'шт', 0, 'серебро, тёмная бронза', 'стр. 08 каталога HOPO; 方轴执手PH107; Распашные двери и окна; Анодирование; PH107 ручка_длина штифта_цвет; цена не указана', 110, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PH107.XX.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки на квадратном штифте', 'handle', 'PH188.00.XX', 'Ручка на квадратном штифте PH188 — Штифт: с квадратным штифтом SP07.07.XX', 'шт', 0, 'серебро, тёмная бронза, чёрный', 'стр. 08 каталога HOPO; 方轴执手PH188; Раздвижные двери; Порошковая окраска; PH188 ручка_длина штифта_цвет; цена не указана', 120, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PH188.00.XX');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки на квадратном штифте', 'handle', 'PH903.00.XX', 'Ручка на квадратном штифте PH903 — Квадратный штифт: с квадратным штифтом SP07.12.XX', 'шт', 0, 'серебро, тёмная бронза, чёрный', 'стр. 10 каталога HOPO; 方轴执手PH903; Распашные окна (ручка для открывания внутрь и наружу); Анодирование / порошковая окраска; PH903 ручка_без штифта_цвет; цена не указана', 130, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PH903.00.XX');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки на квадратном штифте', 'handle', 'PH904.00.##L/R', 'Ручка на квадратном штифте PH904 — Квадратный штифт: с квадратным штифтом SP07.12.XX; длина 175,07 мм', 'шт', 0, 'серебро, тёмная бронза, чёрный', 'стр. 10 каталога HOPO; 方轴执手PH904; Двойные окна; Анодирование / порошковая окраска; PH904 ручка_без штифта_цвет_левая/правая; цена не указана', 140, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PH904.00.##L/R');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки на квадратном штифте', 'handle', 'PH914.**.##H5', 'Ручка на квадратном штифте PH914 — Квадратный штифт: с квадратным штифтом SP07.12.XX', 'шт', 0, 'серебро, тёмная бронза', 'стр. 10 каталога HOPO; 方轴执手PH914; Распашные окна (ручка для открывания внутрь и наружу); Анодирование; PH914 ручка_длина штифта_цвет; цена не указана', 150, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PH914.**.##H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки на квадратном штифте', 'handle', 'PH171.00.##', 'Ручка на квадратном штифте PH171 (плоская) — Квадратный штифт: с квадратным штифтом SP07.07.XX; длина 158,35 мм, ширина 28 мм, межосевое 43 мм, 2 отв. Ø9,5', 'шт', 0, 'серебро, бронза, тёмная бронза, чёрный', 'стр. 11 каталога HOPO; 方轴执手PH171; Складные двери или двойные окна; Анодирование; PH171 плоская ручка_длина штифта_цвет; цена не указана', 160, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PH171.00.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Корпуса приводов (редукторы)', NULL, 'AGC37.10.011H5', 'Многофункциональный корпус привода (редуктор под ручку) AGC37 — Межосевое расстояние 10.5 мм; передача двусторонняя (поворот 90°, двусторонняя шестерёнчатая передача); подходит для ручек с основанием ', 'шт', 0, 'анодированное серебро', 'стр. 13-14 каталога HOPO; 多功能传动壳AGC37; Распашные окна; Анодирование (серебро); Многофункциональный корпус привода_межосевое 10.5 мм_анодированное серебро; цена не указана', 170, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AGC37.10.011H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Корпуса приводов (редукторы)', NULL, 'AGC37.13.011H5', 'Многофункциональный корпус привода (редуктор под ручку) AGC37 — Межосевое расстояние 13 мм; передача двусторонняя (поворот 90°, двусторонняя шестерёнчатая передача); подходит для ручек с основанием и ', 'шт', 0, 'анодированное серебро', 'стр. 13-14 каталога HOPO; 多功能传动壳AGC37; Распашные окна; Анодирование (серебро); Многофункциональный корпус привода_межосевое 13 мм_анодированное серебро; цена не указана', 180, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AGC37.13.011H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Корпуса приводов (редукторы)', NULL, 'AGC37.00.011H5', 'Многофункциональный корпус привода (редуктор под ручку) AGC37 — Межосевое расстояние 0 мм; передача двусторонняя (поворот 90°, двусторонняя шестерёнчатая передача); подходит для ручек с основанием и б', 'шт', 0, 'анодированное серебро', 'стр. 16 каталога HOPO; 多功能传动壳AGC37; Распашные окна; Анодирование (серебро); Многофункциональный корпус привода_межосевое 0 мм_анодированное серебро; цена не указана', 190, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AGC37.00.011H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Корпуса приводов (редукторы)', NULL, 'AGC37.20.011H5', 'Многофункциональный корпус привода (редуктор под ручку) AGC37 — Межосевое расстояние 20 мм; передача двусторонняя (поворот 90°, двусторонняя шестерёнчатая передача); подходит для ручек с основанием и ', 'шт', 0, 'анодированное серебро', 'стр. 16 каталога HOPO; 多功能传动壳AGC37; Распашные окна; Анодирование (серебро); Многофункциональный корпус привода_межосевое 20 мм_анодированное серебро; цена не указана', 200, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AGC37.20.011H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Корпуса приводов (редукторы)', NULL, 'AGC37.23.011H5', 'Многофункциональный корпус привода (редуктор под ручку) AGC37 — Межосевое расстояние 23 мм; передача двусторонняя (поворот 90°, двусторонняя шестерёнчатая передача); подходит для ручек с основанием и ', 'шт', 0, 'анодированное серебро', 'стр. 16 каталога HOPO; 多功能传动壳AGC37; Распашные окна; Анодирование (серебро); Многофункциональный корпус привода_межосевое 23 мм_анодированное серебро; цена не указана', 210, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AGC37.23.011H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Корпуса приводов (редукторы)', NULL, 'AGC37.25.011H5', 'Многофункциональный корпус привода (редуктор под ручку) AGC37 — Межосевое расстояние 25 мм; передача двусторонняя (поворот 90°, двусторонняя шестерёнчатая передача); подходит для ручек с основанием и ', 'шт', 0, 'анодированное серебро', 'стр. 16 каталога HOPO; 多功能传动壳AGC37; Распашные окна; Анодирование (серебро); Многофункциональный корпус привода_межосевое 25 мм_анодированное серебро; цена не указана', 220, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AGC37.25.011H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Корпуса приводов (редукторы)', NULL, 'AGC37.30.011H5', 'Многофункциональный корпус привода (редуктор под ручку) AGC37 — Межосевое расстояние 30 мм; передача двусторонняя (поворот 90°, двусторонняя шестерёнчатая передача); подходит для ручек с основанием и ', 'шт', 0, 'анодированное серебро', 'стр. 16 каталога HOPO; 多功能传动壳AGC37; Распашные окна; Анодирование (серебро); Многофункциональный корпус привода_межосевое 30 мм_анодированное серебро; цена не указана', 230, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AGC37.30.011H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Корпуса приводов (редукторы)', NULL, 'AGC37.35.011H5', 'Многофункциональный корпус привода (редуктор под ручку) AGC37 — Межосевое расстояние 35 мм; передача двусторонняя (поворот 90°, двусторонняя шестерёнчатая передача); подходит для ручек с основанием и ', 'шт', 0, 'анодированное серебро', 'стр. 16 каталога HOPO; 多功能传动壳AGC37; Распашные окна; Анодирование (серебро); Многофункциональный корпус привода_межосевое 35 мм_анодированное серебро; цена не указана', 240, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AGC37.35.011H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Корпуса приводов (редукторы)', NULL, 'AGC32.13.011', 'Корпус привода AGC32 (для москитной створки) — Межосевое расстояние 13 мм; группа «корпуса для москитных створок» (纱扇传动壳)', 'шт', 0, 'анодированное серебро', 'стр. 20 каталога HOPO; 传动壳AGC32; Распашные окна; Анодирование (серебро); Корпус привода_межосевое 13 мм_анодированное серебро; цена не указана', 250, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AGC32.13.011');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Корпуса приводов (редукторы)', NULL, 'AGC31.23.1T011', 'Корпус привода FM18 AGC31 (антивзломный, для москитной створки) — Межосевое расстояние 23 мм; антивзломный корпус (防撬): не отжимается снаружи, крепление гайками-сухарями, защита от перекоса ручки; гру', 'шт', 0, 'анодированное серебро', 'стр. 20 каталога HOPO; FM18传动壳AGC31; Москитные створки, открывающиеся внутрь/наружу; Анодирование (серебро); Корпус привода_межосевое 23 мм_анодированное серебро; цена не указана', 260, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AGC31.23.1T011');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Корпуса приводов (редукторы)', NULL, 'AGC31.30.1T011', 'Корпус привода FM25 AGC31 (антивзломный, для стеклянной створки) — Межосевое расстояние 30 мм; антивзломный корпус; группа «корпуса для стеклянных створок» (玻璃扇传动壳)', 'шт', 0, 'анодированное серебро', 'стр. 20 каталога HOPO; FM25传动壳AGC31; Стеклянные створки, открывающиеся внутрь/наружу; Анодирование (серебро); Корпус привода_межосевое 30 мм_анодированное серебро; цена не указана', 270, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AGC31.30.1T011');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Корпуса приводов (редукторы)', NULL, 'AGC31.35.1T011', 'Корпус привода FM30 AGC31 (антивзломный, для стеклянной створки) — Межосевое расстояние 35 мм; антивзломный корпус; группа «корпуса для стеклянных створок»', 'шт', 0, 'анодированное серебро', 'стр. 20 каталога HOPO; FM30传动壳AGC31; Стеклянные створки, открывающиеся наружу; Анодирование (серебро); Корпус привода_межосевое 35 мм_анодированное серебро; цена не указана', 280, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AGC31.35.1T011');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Корпуса приводов (редукторы)', NULL, 'AGC34.13.011H5', 'Корпус привода AGC34 (смещённый корпус, 偏体传动壳) — Межосевое расстояние 13 мм; смещённый (эксцентричный) корпус', 'шт', 0, 'анодированное серебро', 'стр. 21 каталога HOPO; 传动壳AGC34; Москитные створки, открывающиеся внутрь; Анодирование (серебро); Корпус привода_межосевое 13 мм_анодированное серебро; цена не указана', 290, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AGC34.13.011H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Корпуса приводов (редукторы)', NULL, 'AGC36.20.06H4', 'Корпус привода AGC36 (серия AGC36) — Межосевое расстояние 20 мм', 'шт', 0, 'чёрный', 'стр. 22 каталога HOPO; 传动壳AGC36; Распашные окна, открывающиеся внутрь; Порошковая окраска; Корпус привода_межосевое 20 мм_чёрный; цена не указана', 300, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AGC36.20.06H4');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Корпуса приводов (редукторы)', NULL, 'AGC36.23.06H4', 'Корпус привода AGC36 (серия AGC36) — Межосевое расстояние 23 мм', 'шт', 0, 'чёрный', 'стр. 22 каталога HOPO; 传动壳AGC36; Распашные окна, открывающиеся внутрь; Порошковая окраска; Корпус привода_межосевое 23 мм_чёрный; цена не указана', 310, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AGC36.23.06H4');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Корпуса приводов (редукторы)', NULL, 'AGC36.30.06H4', 'Корпус привода AGC36 (серия AGC36) — Межосевое расстояние 30 мм', 'шт', 0, 'чёрный', 'стр. 22 каталога HOPO; 传动壳AGC36; Стеклянные створки, открывающиеся внутрь/наружу; Порошковая окраска; Корпус привода_межосевое 30 мм_чёрный; цена не указана', 320, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AGC36.30.06H4');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Корпуса приводов (редукторы)', NULL, 'AGC36.35.06H4', 'Корпус привода AGC36 (серия AGC36) — Межосевое расстояние 35 мм', 'шт', 0, 'чёрный', 'стр. 22 каталога HOPO; 传动壳AGC36; Стеклянные створки, открывающиеся наружу; Порошковая окраска; Корпус привода_межосевое 35 мм_чёрный; цена не указана', 330, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AGC36.35.06H4');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки под вилку (拨叉)', 'handle', 'AH25.00.##H5', 'Ручка под вилку AH25 — Вилка/штифт: с квадратным штифтом SP07.07.XX / вилкой AHF35.XX; межосевое 77 мм', 'шт', 0, 'серебро, бронза, тёмная бронза, чёрный, ', 'стр. 25 каталога HOPO; 拨叉执手AH25; Распашные окна; Анодирование; AH25 ручка_без вилки_цвет; цена не указана', 340, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AH25.00.##H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки под вилку (拨叉)', 'handle', 'AH29.00.##H5', 'Ручка под вилку AH29 — Вилка/штифт: с квадратным штифтом SP07.07.XX / вилкой AHF35.XX; межосевое 77 мм, высота 52,61 мм, ширина основания 30 мм', 'шт', 0, 'серебро, бронза, тёмная бронза, чёрный, ', 'стр. 25 каталога HOPO; 拨叉执手AH29; Распашные окна; Анодирование; AH29 ручка под вилку_без вилки_цвет; цена не указана', 350, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AH29.00.##H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки под вилку (拨叉)', 'handle', 'AH402.00.##', 'Ручка под вилку AH402 — Вилка: с вилкой AHF40.XX; длина 170,55 мм', 'шт', 0, 'серебро, бронза, тёмная бронза, чёрный, ', 'стр. 25 каталога HOPO; 拨叉执手AH402; Распашные окна / раздвижные двери; Анодирование; AH402 ручка_без вилки_цвет; цена не указана', 360, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AH402.00.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки под вилку (拨叉)', 'handle', 'AH20.00.##L/RH5', 'Ручка под вилку AH20 — Вилка/штифт: с квадратным штифтом SP07.07.XX / вилкой AHF35.XX; межосевое 77 мм, длина 178,5 мм', 'шт', 0, 'серебро, бронза, тёмная бронза, чёрный, ', 'стр. 26 каталога HOPO; 拨叉执手AH20; Распашные окна; Анодирование; AH20 ручка_без вилки_цвет_левая/правая; цена не указана', 370, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AH20.00.##L/RH5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки под вилку (拨叉)', 'handle', 'AH500.22.##', 'Ручка под вилку AH500 — Длина вилки 22 мм', 'шт', 0, 'серебро, бронза, чёрный, белый', 'стр. 29 каталога HOPO; 拨叉执手AH500; Ручка поворотно-откидного окна; Анодирование / порошковая окраска; AH500 ручка_длина вилки_цвет; цена не указана', 380, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AH500.22.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки под вилку (拨叉)', 'handle', 'AH501.22.##', 'Ручка под вилку AH501 (для поворотно-откидного окна) — Длина вилки 22 мм', 'шт', 0, 'серебро, бронза, тёмная бронза, чёрный, ', 'стр. 29 каталога HOPO; 拨叉执手AH501; Поворотно-откидные окна; Анодирование / порошковая окраска; AH501 ручка под вилку_длина вилки_цвет; цена не указана', 390, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AH501.22.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки под вилку (拨叉)', 'handle', 'AH502.22.##', 'Ручка под вилку AH502 (для поворотно-откидного окна) — Длина вилки 22 мм', 'шт', 0, 'серебро, бронза, тёмная бронза', 'стр. 29 каталога HOPO; 拨叉执手AH502; Поворотно-откидные окна; Анодирование; AH502 ручка под вилку_длина вилки_цвет; цена не указана', 400, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AH502.22.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки под вилку (拨叉)', 'handle', 'AH505.XX.##', 'Ручка под вилку AH505 — Длина вилки: 22/33 мм', 'шт', 0, 'серебро, чёрный', 'стр. 30 каталога HOPO; 拨叉执手AH505; Поворотно-откидные и поворотные (внутрь) системы окон; Порошковая окраска; AH505 ручка под вилку_длина вилки_цвет; цена не указана', 410, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AH505.XX.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки под вилку (拨叉)', 'handle', 'PH175.00.##', 'Плоская ручка с замком (ключом) PH175 (детская защита) — Штифт: с квадратным штифтом SP07.07; длина 174,1 мм, межосевое 43 мм, ширина 24 мм; с ключом — в запертом положении окно открывается на огранич', 'шт', 0, 'серебро, бронза, тёмная бронза, чёрный', 'стр. 33 каталога HOPO; 带锁扁执手PH175; Распашные окна / москитные двери; Анодирование; PH175 ручка_без штифта_цвет; цена не указана', 420, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PH175.00.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки под вилку (拨叉)', 'handle', 'AH408.00.##', 'Ручка защитного ограждения AH408 (ручка безопасности) — Вилка: с вилкой AHF408.XX', 'шт', 0, 'серебро, бронза, тёмная бронза, чёрный, ', 'стр. 33 каталога HOPO; 防护栏执手AH408; Распашные окна, открывающиеся наружу; Порошковая окраска; AH408 ручка_без вилки_цвет; цена не указана', 430, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AH408.00.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки под вилку (拨叉)', 'handle', 'PH705.00.##', 'Ручка с замком (ключом) PH705 — Штифт/вилка: с квадратным штифтом SP07.12.**C / вилкой AHF70.27CX', 'шт', 0, 'серебро, тёмная бронза, чёрный', 'стр. 33 каталога HOPO; 带锁执手PH705; Распашные окна, открывающиеся наружу; Анодирование, порошковая окраска; PH705 ручка_без штифта_цвет; цена не указана', 440, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PH705.00.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки под вилку (拨叉)', 'handle', 'MAL500.021.##', 'Ручка с детской защитой MAL500 — Длина вилки 21,5 мм', 'шт', 0, 'серебро, бронза, тёмная бронза, чёрный', 'стр. 34 каталога HOPO; 儿童防护执手MAL500; Узкие и тонкие профили распашных москитных окон; москитные окна внутрь — прямая/боковая установка; москитные окна наружу — боковая установка; Анодирование; MAL500 ручка_длина вилки_цвет; цена не указана', 450, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'MAL500.021.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки под вилку (拨叉)', 'handle', 'AH409.22.##', 'Ручка под вилку с замком AH409 (скрытая) — Длина вилки 22 мм', 'шт', 0, 'серебро, бронза, тёмная бронза, чёрный', 'стр. 34 каталога HOPO; 带锁拨叉执手AH409; Москитные окна, открывающиеся наружу/внутрь; Порошковая окраска; Ручка под скрытую вилку с замком_длина вилки_цвет; цена не указана', 460, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AH409.22.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Т-образные соединители (T字件)', NULL, 'TTC31.**.069X', 'Т-образный соединитель усиленный TTC31 (для москитной створки, 纱扇T字件) — ** — длина на выбор: 19, 23 мм', 'шт', 0, 'матовый чёрный', 'стр. 35 каталога HOPO; 重型T字件TTC31; Москитные створки, открывающиеся внутрь/наружу; Цинковый сплав, порошковая окраска; Усиленный Т-соединитель_длина Т-детали_матовый чёрный, без маркировки; цена не указана', 470, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'TTC31.**.069X');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Т-образные соединители (T字件)', NULL, 'TTC29.**.069', 'Т-образный соединитель усиленный TTC29 (для москитной створки) — ** — длина на выбор: 19, 23 мм', 'шт', 0, 'матовый чёрный', 'стр. 35 каталога HOPO; 重型T字件TTC29; Москитные створки, открывающиеся внутрь/наружу; Цинковый сплав, порошковая окраска; Усиленный Т-соединитель_длина Т-детали_матовый чёрный; цена не указана', 480, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'TTC29.**.069');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Запорные элементы распашных окон', NULL, 'DR21.**.066H4', 'Тяга привода алюминиевая DR21 (антивзломная бесшумная) — ** — длина на выбор: 150/200/300/400/500/800 мм; антивзломная «грибковая» цапфа, бесшумные вставки на торцах', 'шт', 0, 'чёрный', 'стр. 40 каталога HOPO; 传动铝杆DR21; Распашные окна (с корпусом привода); Алюминиевый сплав; DR21 алюминиевая тяга распашного окна_общая длина_чёрный; цена не указана', 490, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'DR21.**.066H4');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Запорные элементы распашных окон', NULL, 'DR20.**.##.066H4', 'Тяга привода алюминиевая DR20 (антивзломная бесшумная) — ** — длина на выбор: 800, 1000 мм; антивзломная «грибковая» цапфа, бесшумные вставки на торцах', 'шт', 0, 'чёрный', 'стр. 40 каталога HOPO; 传动铝杆DR20; Распашные окна (с Т-образным соединителем); Алюминиевый сплав; DR20 алюминиевая тяга распашного окна_общая длина_чёрный; цена не указана', 500, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'DR20.**.##.066H4');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Запорные элементы распашных окон', NULL, 'ALP33.00.021H4', 'Ответная планка безопасности под C-паз ALP33 — Размеры 43×19,4 мм, межосевое 26 мм', 'шт', 0, 'цветной цинк', 'стр. 40 каталога HOPO; C槽安全锁座ALP33; Распашные окна с C-пазом (европаз); Гальваническое экологичное цветное цинкование; Ответная планка безопасности_стандартная_экологичный цветной цинк, HOPO (блок напечатан дважды); цена не указана', 510, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ALP33.00.021H4');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Запорные элементы распашных окон', NULL, 'ALP34.00.021H4', 'Ответная планка безопасности под K-паз ALP34 — Размеры 43×19,4 мм', 'шт', 0, 'цветной цинк', 'стр. 40 каталога HOPO; K槽安全锁座ALP34; Распашные окна с K-пазом; Гальваническое экологичное цветное цинкование; Ответная планка безопасности_K-паз_экологичный цветной цинк, HOPO (блок напечатан дважды); цена не указана', 520, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ALP34.00.021H4');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Запорные элементы распашных окон', NULL, 'ALR28.00.021H4', 'Запорная планка (цапфа) безопасности ALR28 — Длина 114 мм, межцентровое 100 мм; стрелка направления запирания (LOCKING DIRECTION)', 'шт', 0, 'цветной цинк', 'стр. 41-42 каталога HOPO; 安全锁杆ALR28; Стандартные алюминиевые профили с C-пазом; Гальваническое экологичное цветное цинкование; Запорная планка_стандартная_экологичный цветной цинк, HOPO (на стр. 41–42 показана в паре с ответными планками ALP33/ALP34/ALP23', 530, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ALR28.00.021H4');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Запорные элементы распашных окон', NULL, 'ALP23.00.38H5', 'Ответная планка под C-паз нержавеющая ALP23 — Размеры 40,5×14,5 мм (по чертежу)', 'шт', 0, 'нержавеющая сталь', 'стр. 42-44 каталога HOPO; C槽不锈钢锁座ALP23; Распашные окна с C-пазом; Нержавеющая сталь; Ответная планка_стандартная_нержавеющая сталь, HOPO; цена не указана', 540, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ALP23.00.38H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Запорные элементы распашных окон', NULL, 'ALP17.30.38H5', 'Ответная планка антивзломная под K-паз нержавеющая ALP17 — Размеры ок. 40,5 мм (по чертежу)', 'шт', 0, 'нержавеющая сталь', 'стр. 42-44 каталога HOPO; K槽不锈钢锁座ALP17; Распашные окна и двери с K-пазом; Нержавеющая сталь, виброшлифовка; Антивзломная ответная планка_K-паз_нержавеющая сталь; цена не указана', 550, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ALP17.30.38H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Запорные элементы распашных окон', NULL, 'DR20.**.066H4', 'Тяга привода алюминиевая DR20 — ** — длина на выбор: 800, 1000 мм', 'шт', 0, '—', 'стр. 43-44 каталога HOPO; 传动铝杆DR20; Распашные окна (с Т-соединителем TTC29); Алюминиевый сплав; DR20 алюминиевая тяга_общая длина_цвет (на стр. 40 тот же продукт напечатан как DR20.**.##.066H4); цена не указана', 560, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'DR20.**.066H4');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Запорные элементы распашных окон', NULL, 'ALR28.65.021H4', 'Запорная планка с роликовой цапфой ALR28 — Высота цапфы 6,5 мм; длина 114 мм, межцентровое 100 мм, ролик Ø10 мм, ширина 13,9 мм', 'шт', 0, 'цветной цинк', 'стр. 45-46 каталога HOPO; 锁杆ALR28; Распашные окна; Гальваническое экологичное цветное цинкование; Запорная планка с роликом_высота цапфы 6,5 мм_цвет; цена не указана', 570, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ALR28.65.021H4');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Запорные элементы распашных окон', NULL, 'ALP10.00.021', 'Ответная планка под C-паз ALP10 — Размер 20×20 мм; крепление установочным винтом сверху, без регулировки', 'шт', 0, 'цветной цинк', 'стр. 45 каталога HOPO; C槽锁座ALP10; Стандартные профили с C-пазом; Гальваническое экологичное цветное цинкование; Ответная планка C-паз_стандартная_экологичный цветной цинк, HOPO; цена не указана', 580, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ALP10.00.021');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Запорные элементы распашных окон', NULL, 'ALP30.00.021', 'Ответная планка под K-паз ALP30 — Размер ок. 28,6×37 мм', 'шт', 0, 'цветной цинк', 'стр. 45 каталога HOPO; K槽锁座ALP30; Профили с K-пазом; Гальваническое экологичное цветное цинкование; Ответная планка K-паз_стандартная_экологичный цветной цинк, HOPO; цена не указана', 590, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ALP30.00.021');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Запорные элементы распашных окон', NULL, 'AALP10.021', 'Ответная планка регулируемая под C-паз AALP10 — Размер 35×22 мм; крепление установочным винтом сверху, с регулировкой', 'шт', 0, 'цветной цинк', 'стр. 46 каталога HOPO; C槽可调锁座AALP10; Профили с евро-C-пазом; Гальваническое экологичное цветное цинкование; Регулируемая ответная планка C-паз_экологичный цветной цинк, HOPO; цена не указана', 600, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AALP10.021');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Запорные элементы распашных окон', NULL, 'AALP20.021', 'Ответная планка регулируемая под K-паз AALP20 — Размер ок. 37×25,18 мм; крепление установочным винтом сверху, с регулировкой', 'шт', 0, 'цветной цинк', 'стр. 46 каталога HOPO; K槽可调锁座AALP20; Профили с K-пазом; Гальваническое экологичное цветное цинкование; Регулируемая ответная планка K-паз_экологичный цветной цинк, HOPO; цена не указана', 610, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AALP20.021');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Несущие элементы распашных окон (петли)', NULL, 'CATH21.00.38', 'Петля скрытая облегчённая под C-паз CATH21 (рама и створка в одной плоскости) — Нагрузка 25 кг; крепление защёлкой + гайкой-сухарём, регулировка вверх-вниз и влево-вправо', 'шт', 0, 'нержавеющая сталь', 'стр. 49 каталога HOPO; C槽框扇平齐轻型铰链CATH21; Москитные окна/двери с евро-C-пазом и рамой и створкой в одной плоскости; обычные москитные окна/двери; Нержавеющая сталь 304; Скрытая петля_C-паз_нержавеющая сталь; цена не указана', 620, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'CATH21.00.38');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Несущие элементы распашных окон (петли)', NULL, 'CATH21.30.38', 'Петля скрытая облегчённая под K-паз CATH21 (рама и створка в одной плоскости) — Нагрузка 28 кг', 'шт', 0, 'нержавеющая сталь', 'стр. 49 каталога HOPO; K槽框扇平齐轻型铰链CATH21; Москитные окна/двери с K-пазом и рамой и створкой в одной плоскости; обычные москитные окна/двери; Нержавеющая сталь 304; Скрытая петля_K-паз_нержавеющая сталь; цена не указана', 630, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'CATH21.30.38');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Несущие элементы распашных окон (петли)', NULL, 'CATH22.00.38H5', 'Петля скрытая CATH22 (москитная, открывание 180°) — Нагрузка 15 кг; открывание 180°; эксцентрик ±0,6 мм влево-вправо; универсальная (не делится на левую/правую); крепление гайкой-сухарём (по описанию ', 'шт', 0, 'нержавеющая сталь', 'стр. 50 каталога HOPO; 隐藏式铰链CATH22; Обычные москитные окна/двери; Нержавеющая сталь 304; Скрытая петля_C-паз_нержавеющая сталь; цена не указана', 640, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'CATH22.00.38H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Несущие элементы распашных окон (петли)', NULL, 'CATH24.00.1T38H5', 'Петля москитного окна 180° CATH24.00 (облегчённая, рама и створка в одной плоскости, C-паз) — Нагрузка 15 кг; регулировка эксцентриком ±0,6 мм влево-вправо; высота в сборе (叠高) 16 мм; макс. угол откры', 'шт', 0, 'нержавеющая сталь', 'стр. 53 каталога HOPO; 180°纱窗铰链CATH24.00; Москитные створки, открывающиеся внутрь (в т.ч. профили «рама-створка в одной плоскости»), и защитные ограждения; Нержавеющая сталь 304; Облегчённая петля 180° для рамы и створки в одной плоскости_C-паз_нержавеюща', 650, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'CATH24.00.1T38H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Несущие элементы распашных окон (петли)', NULL, 'CATH24.10.38H5', 'Петля москитного окна 180° CATH24.10 (рама без паза) — Нагрузка 15 кг; регулировка эксцентриком ±0,6 мм влево-вправо; высота в сборе 16 мм; макс. угол открывания 180°; длина 134 мм', 'шт', 0, 'нержавеющая сталь', 'стр. 53 каталога HOPO; 180°纱窗铰链CATH24.10; Москитные створки, открывающиеся внутрь (в т.ч. профили «рама-створка в одной плоскости»), и защитные ограждения; Нержавеющая сталь 304; Облегчённая петля 180° для рамы и створки в одной плоскости_рама без паза_не', 660, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'CATH24.10.38H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Несущие элементы распашных окон (петли)', NULL, 'CATH24.30.38H5', 'Петля москитного окна 180° CATH24.30 (K-паз) — Нагрузка 15 кг; регулировка эксцентриком ±0,6 мм влево-вправо; высота в сборе 16 мм; макс. угол открывания 180°; длина 144,7 мм (140), ширина 30 мм', 'шт', 0, 'нержавеющая сталь', 'стр. 54 каталога HOPO; 180°纱窗铰链CATH24.30; Москитные створки с K-пазом, открывающиеся внутрь (в т.ч. «рама-створка в одной плоскости»), и защитные ограждения; Нержавеющая сталь 304; Облегчённая петля 180° для рамы и створки в одной плоскости_K-паз_нержавею', 670, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'CATH24.30.38H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Несущие элементы распашных окон (петли)', NULL, 'FH06.2316.12C38L/R', 'Ножницы (фрикционные петли) под C-паз FH06 (рама и створка в одной плоскости) — Нагрузка макс. 80 кг; угол открывания 0–85°; ширина створки 350–800 мм, высота створки 400–1700 мм; размер 12" (≈307 мм)', 'шт', 0, 'нержавеющая сталь', 'стр. 57 каталога HOPO; C槽摩擦铰链FH06; Распашные окна с евро-C-пазом; Нержавеющая сталь; FH06 фрикционная петля_ширина основания 23 мм, высота в сборе 16 мм_12 дюймов_нержавеющая сталь_левая/правая; цена не указана', 680, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'FH06.2316.12C38L/R');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Несущие элементы распашных окон (петли)', NULL, 'FH07.3016.12C38L/R', 'Ножницы (фрикционные петли) под K-паз FH07 — Нагрузка макс. 80 кг; угол открывания 0–86°; ширина створки 350–950 мм, высота створки 400–1900 мм', 'шт', 0, 'нержавеющая сталь', 'стр. 58 каталога HOPO; K槽摩擦铰链FH07; Распашные окна с K-пазом; Нержавеющая сталь; FH07 фрикционная петля_ширина основания 30 мм, высота в сборе 16 мм_X 12 дюймов; цена не указана', 690, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'FH07.3016.12C38L/R');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Несущие элементы распашных окон (петли)', NULL, 'FH05.2216.14C38', 'Ножницы (фрикционные петли) под C-паз FH05 — Нагрузка макс. 50 кг; угол открывания 0–86°; ширина створки 350–800 мм, высота створки 400–1700 мм; длина ≈360,9 мм', 'шт', 0, 'нержавеющая сталь', 'стр. 58 каталога HOPO; C槽摩擦铰链FH05; Распашные окна с евро-C-пазом; Нержавеющая сталь; FH05 фрикционная петля_ширина основания 22 мм, высота в сборе 16 мм_14 дюймов_нержавеющая сталь; цена не указана', 700, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'FH05.2216.14C38');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Несущие элементы распашных окон (петли)', NULL, 'FH05.2616.14C38H5', 'Ножницы (фрикционные петли) под K-паз FH05 — Нагрузка макс. 50 кг; угол открывания 0–86°; ширина створки 450–900 мм, высота створки 400–1700 мм', 'шт', 0, 'нержавеющая сталь', 'стр. 58 каталога HOPO; K槽摩擦铰链FH05; Распашные окна с K-пазом; Нержавеющая сталь; FH05 фрикционная петля_ширина основания 22 мм, высота в сборе 16 мм_14 дюймов_нержавеющая сталь (код 2616, а в пояснении «底宽22mm» — так напечатано); цена не указана', 710, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'FH05.2616.14C38H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Петли', NULL, 'CATH21.50.38H5', 'Петля 90° для поворотной внутрь створки CATH21.50 — Материал: нерж. сталь 304; нагрузка 50 кг; регулировка лево/право ±0,75 мм, верх/низ -0,5/+1,5 мм; макс. угол открывания 90°', 'шт', 0, 'Для распашных внутрь стеклянных створок ', 'стр. 60 каталога HOPO; 90°内开平铰链CATH21.50; Облегчённая петля 90° для стеклянной створки, открывание внутрь, паз C, нержавеющая сталь; цена не указана', 720, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'CATH21.50.38H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Петли', NULL, 'CATH55.00.38L/RH5', 'Петля 180° для поворотной внутрь створки CATH55.00 — Нагрузка 100 кг; регулировка лево/право -0,7…+2,3 мм, верх/низ +3,0 мм, общий ход 3,0 мм; макс. угол открывания 180°', 'шт', 0, 'Распашные внутрь окна с пазом C', 'стр. 60 каталога HOPO; 180°内开平铰链CATH55.00; Петля 180° открывание внутрь, паз C, нерж. сталь, левая/правая; цена не указана', 730, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'CATH55.00.38L/RH5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Петли', NULL, 'AMH54.##', 'Петля двухкрылая для москитной створки AMH54 — Нагрузка: 2 шт. — 20 кг, 3 шт. — 25 кг; крепление зажимом без саморезов', 'шт', 0, 'серебро / бронза / тёмная бронза', 'стр. 62 каталога HOPO; 纱窗两翼合页AMH54; Евро-паз C, распашные москитные створки; Анодирование; Петля двухкрылая для москитной створки_цвет; цена не указана', 740, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AMH54.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Петли', NULL, 'AMH51.##', 'Петля средняя для распашного окна AMH51 — Нагрузка: 2 шт. — 70 кг, 3 шт. — 90 кг', 'шт', 0, 'серебро / бронза / тёмная бронза / чёрны', 'стр. 62 каталога HOPO; 平开中铰链AMH51; Евро-паз C, распашные окна; Порошковая окраска / анодирование; Петля средняя распашная_цвет; цена не указана', 750, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AMH51.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Петли', NULL, 'AMH53.##', 'Петля средняя для распашного окна AMH53 — Нагрузка: 2 шт. — 70 кг, 3 шт. — 90 кг', 'шт', 0, 'серебро / бронза / тёмная бронза / чёрны', 'стр. 62 каталога HOPO; 平开中铰链AMH53; Паз K, распашные окна; Порошковая окраска / анодирование; Петля средняя распашная_цвет; цена не указана', 760, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AMH53.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ограничители', NULL, 'AASA20.00.021', 'Ограничитель открывания безопасный для распашного окна AASA20 — Материал: цинк гальванический (экологичный); режимы: ограниченное открывание (защита детей) / полное открывание', 'шт', 0, NULL, 'стр. 63 каталога HOPO; 平开安全限位器AASA20; Евро-паз C, распашные окна; Ограничитель безопасный распашной_стандартный_цвет; цена не указана', 770, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AASA20.00.021');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ограничители', NULL, 'AASA30.00.38H5', 'Ограничитель открывания безопасный для распашного окна AASA30 — Материал: нержавеющая сталь', 'шт', 0, NULL, 'стр. 64 каталога HOPO; 平开安全限位器AASA30.00.38H5; Евро-паз C, распашные окна; Ограничитель распашной_стандартный_цвет; цена не указана', 780, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AASA30.00.38H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ограничители', NULL, 'ADD20.00.31C011X', 'Трос страховочный от падения створки, паз C ADD20.00 — Длина 315 мм; материал: алюминиевый сплав', 'шт', 0, 'серебро', 'стр. 65 каталога HOPO; C槽防坠绳ADD20.00; Евро-паз C, распашные окна, предотвращает падение створки; Страховка от падения_стандарт_серебро; цена не указана', 790, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ADD20.00.31C011X');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ограничители', NULL, 'ADD20.10.011', 'Трос страховочный от падения створки, паз K ADD20.10 — Длина 315 мм; материал: алюминиевый сплав', 'шт', 0, 'серебро', 'стр. 65 каталога HOPO; K槽防坠绳ADD20.10; Паз K, распашные окна, предотвращает падение створки; Страховка от падения_паз K_серебро; цена не указана', 800, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ADD20.10.011');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ограничители', NULL, 'ADD20.20.011', 'Трос страховочный от падения створки, паз K ADD20.20 — Длина 412 мм; материал: алюминиевый сплав', 'шт', 0, 'серебро', 'стр. 66 каталога HOPO; K槽防坠绳ADD20.20; Паз K, распашные окна, предотвращает падение створки; Страховка от падения_паз K_серебро; цена не указана', 810, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ADD20.20.011');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ограничители', NULL, 'ATR80.30.12C38', 'Ограничитель-фиксатор (ветровой упор), паз K ATR80 — Размер: 12" (12 дюймов); материал: нерж. сталь, полировка', 'шт', 0, NULL, 'стр. 66 каталога HOPO; K槽风撑ATR80; Паз K, распашные окна, ограничение угла открывания створки; Ветровой упор паз K_размер_цвет; цена не указана', 820, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ATR80.30.12C38');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ограничители', NULL, 'ATR30.12C38', 'Ограничитель-фиксатор (ветровой упор), паз K ATR30 — Размер: 12" (12 дюймов); материал: нерж. сталь', 'шт', 0, NULL, 'стр. 67 каталога HOPO; K槽风撑ATR30.12C38; Паз K, распашные окна, ограничение угла открывания створки; Ветровой упор паз K_размер_цвет; цена не указана', 830, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ATR30.12C38');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Приводы и угловые передачи', NULL, 'ACT10.00.021', 'Угловая передача ACT10.00 — Высота запорной цапфы 6,5 мм; материал: цинк гальванический (экологичный)', 'шт', 0, NULL, 'стр. 67 каталога HOPO; 角传动器ACT10.00; Распашные окна; Угловая передача_высота цапфы 6,5 мм_цвет; цена не указана', 840, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ACT10.00.021');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Запоры и ответные планки', NULL, 'ALP15.00.021', 'Прижим (средний запор) регулируемый, паз C ALP15.00 — Материал: цинк гальванический (экологичный); габариты 35×20 мм', 'шт', 0, NULL, 'стр. 68 каталога HOPO; C槽可调中间锁ALP15.00; Евро-паз C, распашные окна/двери; Регулируемый средний запор паз C_стандарт_цвет; цена не указана', 850, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ALP15.00.021');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Запоры и ответные планки', NULL, 'ALP16.00.021', 'Прижим (средний запор) регулируемый, паз K ALP16.00 — Материал: цинк гальванический (экологичный); габариты 38×35 мм', 'шт', 0, NULL, 'стр. 68 каталога HOPO; K槽可调中间锁ALP16.00; Паз K, распашные окна/двери; Регулируемый средний запор паз K_стандарт_цвет; цена не указана', 860, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ALP16.00.021');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Запоры и ответные планки', NULL, 'TBL20.00.021', 'Ветровой фиксатор (защёлка от ветра) TBL20.00 — Материал: цинк гальванический (экологичный)', 'шт', 0, NULL, 'стр. 68 каталога HOPO; 防风扣TBL20.00; Евро-паз C, распашные окна; Ветровой фиксатор_стандарт_цвет; цена не указана', 870, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'TBL20.00.021');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Опоры створки / антипросадочные комплект', NULL, 'AAS10.00.01', 'Антипросадочный блок AAS10 — Материал: POM (полиацеталь); габариты 32×21 мм; на с.70 показан в комплекте с ASP20 (паз C) и ASP30 (паз K)', 'шт', 0, NULL, 'стр. 69, 70 каталога HOPO; 防沉块AAS10; Евро-паз C распашные окна; в паре с ASP30 — паз K распашные окна; Антипросадочный блок_стандарт_цвет; цена не указана', 880, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AAS10.00.01');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Опоры створки / антипросадочные комплект', NULL, 'AFS10.00.01', 'Опорный блок на раму AFS10.00 — Материал: POM (полиацеталь); габариты 20×20 мм', 'шт', 0, NULL, 'стр. 69 каталога HOPO; 框支撑块AFS10.00; Евро-паз C, распашные окна; Опорный блок рамы_стандарт_цвет; цена не указана', 890, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AFS10.00.01');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Опоры створки / антипросадочные комплект', NULL, 'ASP20.00.021', 'Опора-подъёмник створки (откидная опора) ASP20.00 — Материал: цинк гальванический (экологичный); с роликом (снижение трения); длина 56 мм', 'шт', 0, NULL, 'стр. 70 каталога HOPO; 翻转支撑座ASP20.00; Евро-паз C, распашные окна; ASP20_стандарт_цвет; цена не указана', 900, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ASP20.00.021');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Опоры створки / антипросадочные комплект', NULL, 'ASP30.00.021', 'Опора-подъёмник створки (откидная опора), паз K ASP30.00 — Материал: цинк гальванический (экологичный); с роликом (снижение трения)', 'шт', 0, NULL, 'стр. 70 каталога HOPO; K槽翻转支撑座ASP30.00; Паз K, распашные окна; Откидная опора паз K_стандарт_цвет; цена не указана', 910, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ASP30.00.021');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Распашные двери: ручки', NULL, 'HSD605.####H5', 'Гарнитур нажимной дверной (ручка-ручка на планках) HSD605 — Поворот ручки 360° (универсальный, не делится на левый/правый); планка с вырезом под цилиндр', 'шт', 0, 'серебро / тёмная бронза / чёрный', 'стр. 74 каталога HOPO; 门执手组件HSD605; Распашные или складные двери; Анодирование / порошковая окраска; Дверной нажимной гарнитур 605_цвет; цена не указана', 920, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'HSD605.####H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Распашные двери: ручки', NULL, 'HSD608.####H5', 'Гарнитур нажимной дверной (ручка-ручка на планках) HSD608 — Поворот ручки 360° (универсальный, не делится на левый/правый); планка с вырезом под цилиндр', 'шт', 0, 'серебро / тёмная бронза / чёрный', 'стр. 74 каталога HOPO; 门执手组件HSD608; Распашные или складные двери; Порошковая окраска; Дверной нажимной гарнитур 608_цвет; цена не указана', 930, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'HSD608.####H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Распашные двери: замки и цилиндры', NULL, 'SDL51.**.22C38', 'Замок врезной однозапорный №22 SDL51 — Межосевое (ручка–цилиндр) на выбор: 27 / 32 мм; лицевая планка 22 мм; материал: нерж. сталь', 'шт', 0, NULL, 'стр. 75 каталога HOPO; 22#单锁体SDL51.32; Профили евро-паз C и паз K; Однозапорный замок №22_**межосевое расстояние_ширина лицевой планки 22 мм; цена не указана', 940, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'SDL51.**.22C38');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Распашные двери: замки и цилиндры', NULL, 'SDLK50.**.22C025H5', 'Замок врезной серии K SDLK50 — Межосевое на выбор: 28 / 33 / 40 мм; лицевая планка 22 мм; материал: нерж. сталь', 'шт', 0, NULL, 'стр. 75 каталога HOPO; K系列锁体SDLK50; Профили евро-паз C и паз K; Замок серии K_**межосевое расстояние_ширина лицевой планки 22 мм; цена не указана', 950, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'SDLK50.**.22C025H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Распашные двери: замки и цилиндры', NULL, 'C98.ABC029', 'Цилиндр (личинка) ключ/ключ, размеры A/B — Размеры A/B: 3030/3050/3055/3060/3065/3070/3075/3535/3545/3570/4040; также есть полуцилиндр (размер A + 10 мм), код не указан', 'шт', 0, NULL, 'стр. 76 каталога HOPO; 规格A/B双边钥匙锁芯; Перламутровый хром / позолота; Размер A/B, цилиндр ключ–ключ; пример C98.3030C029 = A 30 мм, B 30 мм; цена не указана', 960, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'C98.ABC029');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Распашные двери: замки и цилиндры', NULL, 'C99.ABC4T029', 'Цилиндр (личинка) ключ/вертушка, размеры A/B — Размеры A/B: 3030/3050/3055/3060/3535/4040/4545/5030/5530/6030/6035/6530; вертушка Ø25; также есть полуцилиндр с вертушкой (размер A + 10 мм), код не ука', 'шт', 0, NULL, 'стр. 76 каталога HOPO; 规格A/B一边旋钮一边钥匙锁芯; Перламутровый хром / позолота; Размер A/B, с одной стороны вертушка, с другой ключ; пример C99.3030C4T029 = A 30 мм, B 30 мм; цена не указана', 970, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'C99.ABC4T029');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Распашные двери: петли', NULL, 'ABH53.00.##', 'Петля накладная цилиндрическая (барельная) для дверей с рамой и створкой в одной плоскости — Нагрузка: 2 шт. — 120 кг, 3 шт. — 150 кг', 'шт', 0, 'серебро / бронза / тёмная бронза', 'стр. 78 каталога HOPO; 框扇平齐柱式合页; Евро-паз C, распашные двери; Анодирование / порошковая окраска; Цилиндрическая петля_стандарт_цвет; цена не указана', 980, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ABH53.00.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Распашные двери: петли', NULL, 'ABH51.00.##', 'Петля накладная цилиндрическая (барельная) ABH51 — Нагрузка: 2 шт. — 120 кг, 3 шт. — 150 кг; длина 214 мм', 'шт', 0, 'серебро / бронза / тёмная бронза / чёрны', 'стр. 78 каталога HOPO; 柱式合页ABH51; Евро-паз C, распашные двери; Анодирование / порошковая окраска; Цилиндрическая петля_стандарт_цвет; цена не указана', 990, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ABH51.00.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Распашные двери: петли', NULL, 'ABH52.00.##', 'Петля накладная цилиндрическая (барельная) ABH52 — Нагрузка: 2 шт. — 120 кг, 3 шт. — 150 кг; длина 214 мм', 'шт', 0, 'серебро / бронза / тёмная бронза / чёрны', 'стр. 78 каталога HOPO; 柱式合页ABH52; Паз K, распашные двери; Анодирование / порошковая окраска; Цилиндрическая петля_стандарт_цвет; цена не указана', 1000, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ABH52.00.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Распашные двери: петли', NULL, 'CATH50.10.##L/R', 'Петля скрытая CATH50.10 — Материал: нерж. сталь; макс. нагрузка 100 кг', 'шт', 0, NULL, 'стр. 79 каталога HOPO; 隐藏式铰链CATH50.10; Евро-паз C, поворотные внутрь окна и распашные двери; Скрытая петля_стеклянная створка_цвет_левая/правая; цена не указана', 1010, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'CATH50.10.##L/R');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Распашные двери: ответные планки', NULL, 'ALPD50.05.##L/R', 'Ответная планка дверная регулируемая ALPD50.05 — Материал: холоднокатаный лист; длина 243 мм', 'шт', 0, NULL, 'стр. 80 каталога HOPO; 门锁座ALPD50.05; Распашные двери; Регулируемая ответная планка двери_плоский угол, алюминиевый сплав_цвет_левая/правая; цена не указана', 1020, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ALPD50.05.##L/R');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Распашные двери: ответные планки', NULL, 'ALPD50.07.38', 'Ответная планка дверная регулируемая ALPD50.07 — Материал: нерж. сталь; длина 230 мм', 'шт', 0, NULL, 'стр. 80 каталога HOPO; 门锁座ALPD50.07; Евро-паз C, распашные/складные двери; Регулируемая ответная планка двери_универсальная (не делится на левую/правую)_цвет; цена не указана', 1030, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ALPD50.07.38');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Распашные двери: ответные планки', NULL, 'ALPD50.08.38', 'Ответная планка дверная регулируемая ALPD50.08 — Материал: нерж. сталь', 'шт', 0, NULL, 'стр. 80 каталога HOPO; 门锁座ALPD50.08; Паз K, распашные двери; Регулируемая ответная планка двери_универсальная (не делится на левую/правую)_цвет; цена не указана', 1040, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ALPD50.08.38');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Двустворчатые двери (пассивная створка):', NULL, 'HSD615.####H5', 'Гарнитур нажимной дверной (ручка-ручка на планках) HSD615 — Поворот ручки 360° (универсальный); планка с вырезом под цилиндр', 'шт', 0, 'серебро / тёмная бронза / чёрный', 'стр. 82 каталога HOPO; 门执手组件HSD615; Распашные или складные двери; Анодирование / порошковая окраска; Дверной нажимной гарнитур 615_цвет; цена не указана', 1050, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'HSD615.####H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Двустворчатые двери (пассивная створка):', NULL, 'HSD618.####H5', 'Гарнитур нажимной дверной (ручка-ручка на планках) HSD618 — Поворот ручки 360° (универсальный); планка с вырезом под цилиндр', 'шт', 0, 'серебро / тёмная бронза / чёрный', 'стр. 82 каталога HOPO; 门执手组件HSD618; Распашные двери со встроенной москитной створкой; Порошковая окраска; Дверной нажимной гарнитур 618_цвет; цена не указана', 1060, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'HSD618.####H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Двустворчатые двери (пассивная створка):', NULL, 'AGC40.32.021', 'Корпус привода (редуктор) под ручку AGC40.32 — Межосевое 32 мм; материал: цинк гальванический (экологичный)', 'шт', 0, NULL, 'стр. 83 каталога HOPO; 传动壳AGC40.32; Профили евро-паз C, подбирается по профилю; Корпус привода_межосевое 32 мм_цвет; цена не указана', 1070, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'AGC40.32.021');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Двустворчатые двери (пассивная створка):', NULL, 'CGC20.00.012', 'Корпус привода пассивной створки (с рычагом) CGC20 — Управляет верхним и нижним шпингалетом рычагом', 'шт', 0, NULL, 'стр. 83 каталога HOPO; 被动扇传动壳CGC20; Профили евро-паз C, подбирается по профилю; Цинк гальванический (экологичный) / порошковая окраска серебро; Корпус привода пассивной створки_стандарт_цвет; цена не указана', 1080, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'CGC20.00.012');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Двустворчатые двери (пассивная створка):', NULL, 'ASBH20.00.06', 'Рычажок шпингалета, паз C ASBH20 — Материал: POM (полиацеталь)', 'шт', 0, 'чёрный', 'стр. 84 каталога HOPO; C槽插销扣手ASBH20; Пазы 15/20 мм, распашные окна/двери, рычажок шпингалета пассивной створки; Рычажок шпингалета_паз_чёрный; цена не указана', 1090, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ASBH20.00.06');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Двустворчатые двери (пассивная створка):', NULL, 'ASBH20.10.06', 'Рычажок шпингалета, паз 14/18 ASBH20 — Материал: POM (полиацеталь)', 'шт', 0, 'чёрный', 'стр. 84 каталога HOPO; 14/18槽插销扣手ASBH20; Пазы 14/18 мм, распашные окна/двери, рычажок шпингалета пассивной створки; Рычажок шпингалета_паз_чёрный; цена не указана', 1100, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ASBH20.10.06');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Двустворчатые двери (пассивная створка):', NULL, 'ASB20.20.021H4', 'Шпингалет, паз C ASB20 — Материал: цинк гальванический (экологичный)', 'шт', 0, NULL, 'стр. 84 каталога HOPO; C槽插销ASB20; Евро-паз C, распашные окна/двери; Шпингалет паз C_паз_цвет; цена не указана', 1110, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ASB20.20.021H4');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Двустворчатые двери (пассивная створка):', NULL, 'ASB20.10.021', 'Шпингалет, паз 14/18 ASB20 — Для пазов 14/18 мм', 'шт', 0, NULL, 'стр. 84 каталога HOPO; 14/18槽插销ASB20; Распашные окна/двери; Цинк гальванический (экологичный); Шпингалет_паз_цвет; цена не указана', 1120, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ASB20.10.021');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Двустворчатые двери (пассивная створка):', NULL, 'ASLP20.05.021', 'Ответная планка шпингалета регулируемая, паз K ASLP20', 'шт', 0, NULL, 'стр. 84 каталога HOPO; K槽可调插销座ASLP20; Паз K, распашные окна/двери; Цинк гальванический (экологичный); Ответная планка шпингалета паз K_цинк гальванический; цена не указана', 1130, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ASLP20.05.021');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Двустворчатые двери (пассивная створка):', NULL, 'ASLP20.00.021', 'Ответная планка шпингалета ASLP20', 'шт', 0, NULL, 'стр. 84 каталога HOPO; 插销锁座ASLP20; Пазы 14/18 мм, распашные окна/двери; Цинк гальванический (экологичный); Ответная планка шпингалета_стандарт_цинк гальванический; цена не указана', 1140, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ASLP20.00.021');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: замки (MA-замок + ав', NULL, 'MAL425.21.##', 'Замок-ручка раздвижной MA с ключом (защёлка) MAL425 — Длина поводка 21 мм; детский замок (простой шестигранный ключ), пружинная фиксация, вилка и привод объединены', 'шт', 0, 'серебро / тёмная бронза', 'стр. 88 каталога HOPO; MA锁MAL425; Раздвижные двери/окна; Анодирование; Защёлка MA 425_длина поводка (вилки) 21 мм_цвет; цена не указана', 1150, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'MAL425.21.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: замки (MA-замок + ав', NULL, 'LPES43.07.50C069', 'Т-образный запор с защитой от ошибочного действия LPES43.07 — Цапфа Ø7 мм, высота 50 мм; материал: цинковый сплав', 'шт', 0, 'чёрный', 'стр. 88 каталога HOPO; 误操作T字件LPES43.07; Раздвижные двери/окна; Комплект запорной цапфы_диаметр 7 мм_высота 50 мм_чёрный; цена не указана', 1160, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'LPES43.07.50C069');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: замки (MA-замок + ав', NULL, 'SLP47.03.069', 'Ответная планка раздвижной системы усиленная SLP47.03 — Материал: цинковый сплав; длина 75 мм (на с.102 тот же код в блоке «推拉锁杆LPE47.03»)', 'шт', 0, 'чёрный', 'стр. 88, 102 каталога HOPO; 推拉锁座SLP47.03; Раздвижные окна/двери; Усиленная ответная планка_стандарт, полностью скрытая_чёрный; цена не указана', 1170, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'SLP47.03.069');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: замки (MA-замок + ав', NULL, 'MAL432.12.##', 'Замок-ручка раздвижной MA MAL432.12 — Межосевое 12 мм; длина 203 мм', 'шт', 0, 'серебро / бронза / тёмная бронза / чёрны', 'стр. 89 каталога HOPO; MA锁MAL432.12; Раздвижные окна/двери; Анодирование / порошковая окраска; MA-замок 432_межосевое 12_цвет; цена не указана', 1180, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'MAL432.12.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: замки (MA-замок + ав', NULL, 'MAL432.17.##', 'Замок-ручка раздвижной MA MAL432.17 — Межосевое 17 мм', 'шт', 0, 'серебро / бронза / чёрный / белый', 'стр. 89 каталога HOPO; MA锁MAL432.17; Раздвижные окна/двери; Анодирование / порошковая окраска; MA-замок 432_межосевое 17_цвет; цена не указана', 1190, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'MAL432.17.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: замки (MA-замок + ав', NULL, 'MAL428.12.##', 'Замок-ручка раздвижной MA с ключом MAL428 — Межосевое 12,5 мм; с ключевым замком', 'шт', 0, 'серебро / бронза', 'стр. 89 каталога HOPO; MA锁MAL428.12.011; Раздвижные окна/двери; Анодирование; MA-замок 428_межосевое 12,5 мм_цвет (в заголовке указан вариант MAL428.12.011); цена не указана', 1200, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'MAL428.12.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: замки (MA-замок + ав', NULL, 'MAL40.06.01C38X', 'Крючок (зубчатый ригель) MA-замка, короткий изогнутый', 'шт', 0, NULL, 'стр. 90 каталога HOPO; MAL40.06.01C38X（短弯）; Короткий изогнутый; цена не указана', 1210, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'MAL40.06.01C38X');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: замки (MA-замок + ав', NULL, 'MAL41.06.01C38X', 'Крючок (зубчатый ригель) MA-замка, длинный изогнутый', 'шт', 0, NULL, 'стр. 90 каталога HOPO; MAL41.06.01C38X（长弯）; Длинный изогнутый; цена не указана', 1220, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'MAL41.06.01C38X');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: замки (MA-замок + ав', NULL, 'MAL40.06.02C38X', 'Крючок (зубчатый ригель) MA-замка, короткий прямой', 'шт', 0, NULL, 'стр. 90 каталога HOPO; MAL40.06.02C38X（短直）; Короткий прямой; цена не указана', 1230, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'MAL40.06.02C38X');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: замки (MA-замок + ав', NULL, 'MAL41.06.02C38X', 'Крючок (зубчатый ригель) MA-замка, длинный прямой', 'шт', 0, NULL, 'стр. 90 каталога HOPO; MAL41.06.02C38X（长直）; Длинный прямой; цена не указана', 1240, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'MAL41.06.02C38X');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: замки (MA-замок + ав', NULL, 'MALP40.01', 'Ответная планка MA-замка MALP40.01', 'шт', 0, NULL, 'стр. 90 каталога HOPO; MALP40.01; цена не указана', 1250, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'MALP40.01');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: замки (MA-замок + ав', NULL, 'MALP40.02', 'Ответная планка MA-замка MALP40.02', 'шт', 0, NULL, 'стр. 90 каталога HOPO; MALP40.02; цена не указана', 1260, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'MALP40.02');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: замки (MA-замок + ав', NULL, 'SLP41.00.38', 'Ответная планка раздвижной системы SLP41.00.38', 'шт', 0, NULL, 'стр. 90 каталога HOPO; SLP41.00.38; цена не указана', 1270, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'SLP41.00.38');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: лёгкие MA-замки', NULL, 'MAL422.**.##', 'Замок-ручка раздвижной MA облегчённый 422 MAL422 — Длина поводка (вилки) на выбор: 21 / 25 / 30 мм; длина 203 мм; без ключевого цилиндра', 'шт', 0, 'серебро / бронза / тёмная бронза / чёрны', 'стр. 91 каталога HOPO; 422MA锁MAL422.**; Раздвижные двери/окна; Анодирование / порошковая окраска; MA-замок 422_без цилиндра_длина поводка_цвет; цена не указана', 1280, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'MAL422.**.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: лёгкие MA-замки', NULL, 'BH422.10.##', 'Ручка-ракушка (пассивная) 422 BH422.10 — Длина 203 мм; без замка, парная к MA-замку', 'шт', 0, 'серебро / бронза / тёмная бронза / чёрны', 'стр. 91 каталога HOPO; 422扣手BH422.10; Раздвижные двери, в паре с MA-замком; Анодирование; Ручка-ракушка 422_без цилиндра_цвет; цена не указана', 1290, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'BH422.10.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: лёгкие MA-замки', NULL, 'MAL427.21.##', 'Замок-ручка раздвижной MA 427 MAL427 — Длина поводка 21 мм; длина 203 мм', 'шт', 0, 'серебро / бронза / чёрный', 'стр. 92 каталога HOPO; 427MA锁MAL427.21.011; Раздвижные двери/окна; Анодирование; MA-замок 427_поводок 21 мм_цвет (в заголовке вариант MAL427.21.011); цена не указана', 1300, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'MAL427.21.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: лёгкие MA-замки', NULL, 'BH60.37.##', 'Ручка-ракушка (пассивная) тип 7 к MA-замку BH60.37 — Без замка, парная к MA-замку (на с.92 блок повторяется дважды, также на с.94)', 'шт', 0, 'серебро / бронза / чёрный / белый', 'стр. 92, 94 каталога HOPO; 七型MA扣手BH60.37; Раздвижные двери, в паре с MA-замком; Анодирование / порошковая окраска; Ручка-ракушка_тип 7_цвет; цена не указана', 1310, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'BH60.37.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: лёгкие MA-замки', NULL, 'MAL436.**.##', 'Замок-ручка раздвижной MA №4 MAL436 — Длина поводка на выбор: 21 / 25 / 30 мм; длина 203 мм', 'шт', 0, 'серебро / бронза / чёрный / белый', 'стр. 92 каталога HOPO; MA锁MAL436.**; Раздвижные двери/окна; Анодирование / порошковая окраска; MA-замок №4_длина поводка_цвет; цена не указана', 1320, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'MAL436.**.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: лёгкие MA-замки', NULL, 'MAL433.**.##', 'Замок-ручка раздвижной MA 433 MAL433 — Длина поводка на выбор: 25 / 30 мм', 'шт', 0, 'серебро / бронза', 'стр. 93 каталога HOPO; 433MA锁MAL433.**; Раздвижные двери/окна; Анодирование / порошковая окраска; MA-замок 433_длина поводка_цвет; цена не указана', 1330, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'MAL433.**.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: лёгкие MA-замки', NULL, 'BH60.20.##', 'Ручка-ракушка (пассивная) к MA-замку 433 BH60.20 — Без замка, парная к MAL433', 'шт', 0, 'серебро / бронза', 'стр. 93 каталога HOPO; 433MA扣手BH60.20; Раздвижные двери, в паре с MA-замком; Анодирование / порошковая окраска; Ручка-ракушка_к MA-замку 433_цвет; цена не указана', 1340, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'BH60.20.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: лёгкие MA-замки', NULL, 'BH422.**.##', 'Ручка-ракушка (пассивная) 422 BH422', 'шт', 0, 'серебро / бронза / тёмная бронза / чёрны', 'стр. 93 каталога HOPO; 422扣手BH422.10; Раздвижные двери, в паре с MA-замком; Анодирование / порошковая окраска; Ручка-ракушка 422_без цилиндра_цвет (в заголовке BH422.10); цена не указана', 1350, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'BH422.**.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: лёгкие MA-замки', NULL, 'MAL438.**.02C##', 'Замок-ручка раздвижной MA 438 с ключом MAL438 — Длина поводка на выбор: 25 / 30 мм; с ключевым цилиндром', 'шт', 0, 'серебро / бронза / чёрный', 'стр. 94 каталога HOPO; MA锁MAL438.**; Раздвижные двери/окна; Анодирование / порошковая окраска; MA-замок 438_длина поводка_ключи одинаковые (под один ключ)_цвет; цена не указана', 1360, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'MAL438.**.02C##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: усиленные MA-замки', NULL, 'MAL426.**.##', 'Замок-ручка раздвижной MA усиленный 426 MAL426 — Длина поводка на выбор: 30 / 37 мм (на с.96 блок повторяется дважды)', 'шт', 0, 'серебро / бронза / тёмная бронза', 'стр. 96 каталога HOPO; 426MA锁MAL426.**; Раздвижные двери; Анодирование; MA-замок 426_длина поводка_цвет; цена не указана', 1370, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'MAL426.**.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: усиленные MA-замки', NULL, 'BH426.10.##', 'Ручка-ракушка (пассивная) к MA-замку 426 BH426.10 — Без замка, парная к MAL426', 'шт', 0, 'серебро / бронза / тёмная бронза', 'стр. 96 каталога HOPO; 426MA扣手BH426.10; Раздвижные двери, в паре с MA-замком; Анодирование; Ручка-ракушка 426_стандарт_цвет; цена не указана', 1380, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'BH426.10.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: усиленные MA-замки', NULL, 'BH426.20.##', 'Ручка-ракушка к MA-замку 426 с ключевым цилиндром BH426.20 — С ключевым цилиндром', 'шт', 0, 'серебро / бронза / тёмная бронза', 'стр. 96 каталога HOPO; 426MA扣手BH426.20; Раздвижные двери, в паре с MA-замком; Анодирование; Ручка-ракушка 426_с цилиндром_цвет; цена не указана', 1390, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'BH426.20.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные двери: ручки-скобы', NULL, 'BH466.1X.##', 'Ручка-скоба большая (люкс) BH466 — Длина 284,57 мм', 'шт', 0, 'серебро / бронза / тёмная бронза / чёрны', 'стр. 99 каталога HOPO; 豪华大拉手BH466; Раздвижные двери; Анодирование / порошковая окраска; Большая ручка-скоба 466_внутренняя, материал_цвет; цена не указана', 1400, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'BH466.1X.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные двери: ручки-скобы', NULL, 'BH459.11.XX', 'Ручка-скоба большая (люкс) BH459 — Длина 341,4 мм (межосевое 300±0,3 мм)', 'шт', 0, 'серебро / бронза / тёмная бронза / чёрны', 'стр. 99 каталога HOPO; 豪华大拉手BH459; Раздвижные двери; Анодирование; Большая ручка-скоба 459_внутренняя, материал_цвет; цена не указана', 1410, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'BH459.11.XX');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные двери: ручки-скобы', NULL, 'BH470.11.XX', 'Ручка-скоба большая (люкс) BH470 — Длина 600 мм', 'шт', 0, 'серебро / бронза', 'стр. 99 каталога HOPO; 豪华大拉手BH470; Раздвижные двери; Анодирование; Большая ручка-скоба 470_внутренняя, твёрдоанодированный алюминий_цвет; цена не указана', 1420, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'BH470.11.XX');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные двери: ручки-скобы', NULL, 'BH472.11.##', 'Ручка-скоба большая (люкс) BH472 — Длина 600 мм', 'шт', 0, 'серебро / бронза', 'стр. 100 каталога HOPO; 豪华大拉手BH472; Раздвижные двери; Анодирование; Большая ручка-скоба 472_внутренняя, твёрдоанодированный алюминий_цвет; цена не указана', 1430, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'BH472.11.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные двери: ручки-скобы', NULL, 'BH473.XX.##', 'Ручка-скоба большая (люкс) длинная BH473 — Длина 1,5 / 1,8 м (для 1,8 м межосевое крепления 1530 мм); вынос 80 мм', 'шт', 0, 'серебро / бронза', 'стр. 100 каталога HOPO; 豪华大拉手BH473; Раздвижные двери; Порошковая окраска; Большая ручка-скоба 473_длина XX м_цвет; цена не указана', 1440, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'BH473.XX.##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: лёгкие запоры (тяги ', NULL, 'DR40.0807.XXC##', 'Тяга (запорная штанга) DR40 + усиленная Т-деталь TTC29 — Длина тяги 800 мм; цапфа Ø7 мм; материал: алюминиевый сплав; отдельный код для TTC29 не указан', 'шт', 0, 'чёрный', 'стр. 101 каталога HOPO; 传动杆DR40.0807.14C066X+重型T字件TTC29; Раздвижные двери; Тяга DR40_длина 800 мм, цапфа Ø7 мм_высота_чёрный (в заголовке вариант DR40.0807.14C066X); цена не указана', 1450, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'DR40.0807.XXC##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: лёгкие запоры (тяги ', NULL, 'DR42.5007.12CXX', 'Тяга (запорная штанга) DR42 — Длина 500 мм; цапфа Ø7 мм, высота 12 мм; комплектуется с DR41 и Т-деталью TTC31', 'шт', 0, NULL, 'стр. 101 каталога HOPO; 传动杆DR42+DR41+重型T字件TTC31; Тяга DR42_длина 500 мм, цапфа Ø7 мм_высота 12 мм; цена не указана', 1460, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'DR42.5007.12CXX');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: лёгкие запоры (тяги ', NULL, 'DR41.**07.12CXX', 'Тяга-удлинитель (запорная штанга) DR41 — Длина ** мм (на выбор); цапфа Ø7 мм, высота 12 мм', 'шт', 0, NULL, 'стр. 101 каталога HOPO; 传动杆DR42+DR41+重型T字件TTC31; Тяга DR41_длина ** мм, цапфа Ø7 мм_высота 12 мм; цена не указана', 1470, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'DR41.**07.12CXX');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: лёгкие запоры (тяги ', NULL, 'LPE45.07.**C069', 'Запорная цапфа (тяга-запор) раздвижная LPE45.07 — Высота цапфы на выбор: 9,5 / 12 / 14 / 19 мм; материал: цинковый сплав; длина 50 мм', 'шт', 0, NULL, 'стр. 102 каталога HOPO; 推拉锁杆LPE45.07; Раздвижные двери/окна; Усиленная запорная тяга_цапфа Ø7 мм_высота_цвет; цена не указана', 1480, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'LPE45.07.**C069');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: лёгкие запоры (тяги ', NULL, 'LPE46.07.**C38H4', 'Запорная цапфа (тяга-запор) раздвижная LPE46.07 — Высота цапфы на выбор: 9,5 / 12 / 19 мм; материал: нерж. сталь', 'шт', 0, NULL, 'стр. 102 каталога HOPO; 推拉锁杆LPE46.07; Раздвижные двери/окна; Запорная тяга_Ø7 мм_высота 19 мм_цвет; цена не указана', 1490, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'LPE46.07.**C38H4');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: лёгкие запоры (тяги ', NULL, 'SLP47.00.384H4', 'Ответная планка усиленная SLP47.00 — Материал: цинковый сплав / нерж. сталь; длина 79 мм', 'шт', 0, NULL, 'стр. 102 каталога HOPO; 锁座SLP47.00; Раздвижные двери/окна; Усиленная ответная планка_стандарт_цвет; цена не указана', 1500, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'SLP47.00.384H4');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: усиленные запоры (тя', NULL, 'DR40.0895.XXC##', 'Тяга (запорная штанга) DR40 под цапфу 9,5 мм + усиленная Т-деталь TTC29 — Длина тяги 800 мм; цапфа Ø9,5 мм; материал: алюминиевый сплав; отдельный код для TTC29 не указан', 'шт', 0, 'чёрный', 'стр. 103 каталога HOPO; 传动杆DR40.0895.14C066X+重型T字件TTC29; Раздвижные двери; Тяга DR40_длина 800 мм, цапфа Ø9,5 мм_высота_чёрный (в заголовке вариант DR40.0895.14C066X); цена не указана', 1510, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'DR40.0895.XXC##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: усиленные запоры (тя', NULL, 'DR42.5095.12CXX', 'Тяга (запорная штанга) DR42 под цапфу 9,5 мм — Длина 500 мм; цапфа Ø9,5 мм, высота 12 мм; комплектуется с DR41 и TTC31', 'шт', 0, NULL, 'стр. 103 каталога HOPO; 传动杆DR42+DR41+重型T字件TTC31; Тяга DR42_длина 500 мм, цапфа Ø9,5 мм_высота 12 мм; цена не указана', 1520, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'DR42.5095.12CXX');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: усиленные запоры (тя', NULL, 'DR41.**95.12CXX', 'Тяга-удлинитель (запорная штанга) DR41 под цапфу 9,5 мм — Длина ** мм (на выбор); цапфа Ø9,5 мм, высота 12 мм', 'шт', 0, NULL, 'стр. 103 каталога HOPO; 传动杆DR42+DR41+重型T字件TTC31; Тяга DR41_длина ** мм, цапфа Ø9,5 мм_высота 12 мм; цена не указана', 1530, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'DR41.**95.12CXX');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: усиленные запоры (тя', NULL, 'LPE45.95.**C069', 'Запорная цапфа усиленная раздвижная LPE45.95 — Высота цапфы на выбор (**); материал: цинковый сплав; длина 50 мм', 'шт', 0, 'матовый чёрный', 'стр. 104 каталога HOPO; 推拉锁杆LPE45.95; Раздвижные двери; Усиленная запорная тяга_цапфа Ø9,5 мм_высота ** мм_матовый чёрный HOPO; цена не указана', 1540, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'LPE45.95.**C069');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: усиленные запоры (тя', NULL, 'SLP42.01.069', 'Ответная планка усиленная раздвижная SLP42.01 — Материал: цинковый сплав; длина 74 мм', 'шт', 0, 'чёрный', 'стр. 104 каталога HOPO; 推拉锁座SLP42.01; Раздвижные двери; Усиленная ответная планка_новая модель, полускрытая_чёрный; цена не указана', 1550, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'SLP42.01.069');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: усиленные запоры (тя', NULL, 'LPE46.95.**C38H4', 'Запорная цапфа раздвижная LPE46.95 — Высота цапфы на выбор: 12 / 15 / 19 мм; материал: нерж. сталь', 'шт', 0, NULL, 'стр. 104 каталога HOPO; 推拉锁杆LPE46.95; Раздвижные двери; Запорная тяга_Ø9,5 мм_высота_цвет; цена не указана', 1560, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'LPE46.95.**C38H4');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: усиленные запоры (тя', NULL, 'SLP42.02.384H4', 'Ответная планка усиленная SLP42.02 — Материал: нерж. сталь; длина 74 мм', 'шт', 0, NULL, 'стр. 104 каталога HOPO; 重型锁座SLP42.02; Раздвижные двери; Усиленная ответная планка_новая модель_цвет; цена не указана', 1570, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'SLP42.02.384H4');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные двери: замки с двумя крюками', NULL, 'SDT46.28.22C', 'Замок врезной раздвижной двухкрюковый SDT46 — Межосевое 28 мм; лицевая планка 22 мм; два крюка; материал: нерж. сталь', 'шт', 0, NULL, 'стр. 105 каталога HOPO; 推拉锁体SDT46.28.22C; Раздвижные двери; Замок раздвижной без связи с тягами_межосевое 28 мм_лицевая планка 22 мм; цена не указана', 1580, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'SDT46.28.22C');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные двери: замки с двумя крюками', NULL, 'SLP48.03.069', 'Ответная планка двухкрюкового замка SLP48.03 — Материал: цинковый сплав; длина 178 мм', 'шт', 0, NULL, 'стр. 106 каталога HOPO; 双钩锁座SLP48.03; Раздвижные двери; Ответная планка с двумя отверстиями_стандарт_цвет; цена не указана', 1590, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'SLP48.03.069');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные двери: замки с двумя крюками', NULL, 'C99.XXXXC##', 'Цилиндр C99 ключ/вертушка — Материал: латунь; есть полуцилиндр (размер A + 10 мм)', 'шт', 0, NULL, 'стр. 106 каталога HOPO; C99锁芯; Раздвижные/распашные/складные двери; Цилиндр C99 с вертушкой_размер A, размер B_цвет; цена не указана', 1600, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'C99.XXXXC##');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные двери: замки с двумя крюками', NULL, 'CC53.####', 'Накладка на цилиндр (броненакладка) CC53 — Материал: алюминий / нерж. сталь; габариты 82,5×28,4×7,7 мм', 'шт', 0, 'серебро / бронза / чёрный / белый / нерж', 'стр. 106 каталога HOPO; CC53锁芯盖; Раздвижные/распашные двери; Накладка цилиндра CC53_цвет; цена не указана', 1610, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'CC53.####');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: ролики', NULL, 'R03.232305.07H5', 'Ролик (каретка) раздвижной №3 R03 — Ширина 23 мм; мин. высота 23 мм; регулировка 5 мм; материал: нерж. сталь (белые колёса); нагрузка 90 кг; длина 99,6 мм', 'шт', 0, NULL, 'стр. 108 каталога HOPO; 03#滑轮R03; Ролик №3_ширина 23 мм, мин. высота 23 мм, регулировка 5 мм_цвет; цена не указана', 1620, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'R03.232305.07H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: ролики', NULL, 'R08.122207.07H5', 'Ролик (каретка) раздвижной №8 R08 — Ширина 12 мм; мин. высота 22 мм; регулировка 7 мм; материал: нерж. сталь (белые колёса); нагрузка 90 кг; длина 158 мм', 'шт', 0, NULL, 'стр. 108 каталога HOPO; 08#滑轮R08; Ролик №8_ширина 12 мм, мин. высота 22 мм, регулировка 7 мм_цвет; цена не указана', 1630, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'R08.122207.07H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: ролики', NULL, 'R13.163107.07H5', 'Ролик (каретка) раздвижной №13 R13 — Ширина 16 мм; мин. высота 31 мм; регулировка 7 мм; материал: нерж. сталь (белые колёса); нагрузка 200 кг; длина 197 мм', 'шт', 0, NULL, 'стр. 108 каталога HOPO; 13#滑轮R13; Ролик №13_ширина 16 мм, мин. высота 31 мм, регулировка 7 мм; цена не указана', 1640, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'R13.163107.07H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: ролики', NULL, 'R15.122305.07H5', 'Ролик (каретка) раздвижной №15 R15 — Ширина 12 мм; мин. высота 23 мм; регулировка 5 мм; материал: нерж. сталь (белые колёса); нагрузка 150 кг', 'шт', 0, NULL, 'стр. 109 каталога HOPO; 15#滑轮R15; Ролик №15_ширина 12 мм, мин. высота 23 мм, регулировка 5 мм; цена не указана', 1650, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'R15.122305.07H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: ролики', NULL, 'R18.152507.07H5', 'Ролик (каретка) раздвижной №18 R18 — Ширина 15 мм; мин. высота 25 мм; регулировка 7 мм; материал: нерж. сталь (белые колёса); нагрузка 100 кг; длина 159,6 мм', 'шт', 0, NULL, 'стр. 109 каталога HOPO; 18#滑轮R18; Ролик №18_ширина 15 мм, мин. высота 25 мм, регулировка 7 мм_цвет; цена не указана', 1660, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'R18.152507.07H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: ролики', NULL, 'R19.163107.07H5', 'Ролик (каретка) раздвижной №19 R19 — Ширина 16 мм; мин. высота 31 мм; регулировка 7 мм; материал: нерж. сталь (белые колёса); нагрузка 130 кг; длина 201 мм', 'шт', 0, NULL, 'стр. 109 каталога HOPO; 19#滑轮R19; Ролик №19_ширина 16 мм, мин. высота 31 мм, регулировка 7 мм; цена не указана', 1670, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'R19.163107.07H5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: ролики', NULL, 'R21.224415.38', 'Ролик (каретка) раздвижной №21 R21 — Ширина 22 мм; мин. высота 44 мм; регулировка 15,5 мм; материал: нерж. сталь (белые колёса); нагрузка 300 кг; длина 182 мм', 'шт', 0, NULL, 'стр. 110 каталога HOPO; 21#滑轮R21; Ролик №21_ширина 22 мм, мин. высота 44 мм, регулировка 15,5 мм; цена не указана', 1680, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'R21.224415.38');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Раздвижные системы: ролики', NULL, 'R25.152305.07H5', 'Ролик (каретка) раздвижной №25 R25 — Ширина 15 мм; мин. высота 23 мм; регулировка 5 мм; материал: нерж. сталь (белые колёса); нагрузка 90 кг; длина 136 мм', 'шт', 0, NULL, 'стр. 110 каталога HOPO; 25#滑轮R25; Ролик №25_ширина 15 мм, мин. высота 23 мм, регулировка 5 мм_нерж. сталь; цена не указана', 1690, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'R25.152305.07H5');

INSERT INTO pw_brands (kind, name, country, site, note, sort, active)
SELECT 'hardware', 'VITRUV', 'Китай', NULL, 'VITRUV: системы фурнитуры для алюминиевых окон и дверей (C20, UNPD, WP, MQU)', 74, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_brands WHERE kind = 'hardware' AND name = 'VITRUV');
SET @brand = (SELECT id FROM pw_brands WHERE kind = 'hardware' AND name = 'VITRUV' ORDER BY id LIMIT 1);
INSERT INTO pw_hw_catalogs (name, brand, brand_id, kind, supplier_id, currency, note, sort, active)
SELECT 'VITRUV — фурнитура алюминия (системы C20)', 'VITRUV', @brand, 'window', NULL, 'KZT', 'Каталог VITRUV Constructional Hardware Systems: товары из таблиц состава; цены не указаны', 45, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_catalogs WHERE name = 'VITRUV — фурнитура алюминия (системы C20)');
SET @cat = (SELECT id FROM pw_hw_catalogs WHERE name = 'VITRUV — фурнитура алюминия (системы C20)' ORDER BY id LIMIT 1);
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS844391N', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPD-500; цена не указана', 10, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS844391N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'KNPV-01Z', 'Тяга (приводная) (Transmission Rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPD-500; цена не указана', 20, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'KNPV-01Z');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'ZJ02-10Z', 'Соединитель (Connector)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPD-500; цена не указана', 30, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'ZJ02-10Z');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-ZJ900002N', 'Угловой переключатель (Corner Device)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPD-500; цена не указана', 40, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZJ900002N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK180502J', 'Ответная планка (Locking Plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPD-500, C20-KNPB006, C20-KNP004, C20-KNPB005, C20-KWP400; цена не указана', 50, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK180502J');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-XLG684803K', 'Ножницы (откидная тяга) (Skew Connector Rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPD-500, Featured parts (feature/marketing pages, no tables); цена не указана', 60, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-XLG684803K');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL904501N', 'Верхняя петля (Upper Pivot Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPD-500, C20-NPD-400, C20-NPD-600; цена не указана', 70, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL904501N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL1147002N', 'Нижняя петля (Bottom Pivot Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPD-500; цена не указана', 80, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL1147002N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-FCX152202K', 'Фиксатор откидывания (штифт) (Overturned Socket)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPD-500; цена не указана', 90, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-FCX152202K');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-FSK332101N', 'Ответная планка откидывания (Overturned Hasp)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPD-500, C20-NPD-400, C20-NPD-600; цена не указана', 100, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-FSK332101N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-ZSK301403', 'Микролифт (Lifting block)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPD-500, C20-NPD-400, C20-NPD-600, C20-KNPB006, C20-KNPV, C20-NPS, C20-KWP400, C20-BYC; цена не указана', 110, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZSK301403');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-LJG531104K', 'Соединительная тяга (single connecting bar)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPD-500; цена не указана', 120, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-LJG531104K');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-FSK862704K', 'Ответная планка откидывания (Overturned Hasp)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPD-500; цена не указана', 130, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-FSK862704K');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-YZJ901901K', 'Удлинённый угловой переключатель (Extended Corner)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPD-500; цена не указана', 140, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-YZJ901901K');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDG531104B', 'Боковая тяга (Side Transmission Rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPD-500, C20-NPBS, C-groove Hopper (ND), C20-WP400, C20-BYC, MQU100; цена не указана', 150, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDG531104B');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'KC20', 'Алюминиевый паз для тяги (Transmission Aluminum Groove)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPD-500; цена не указана', 160, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'KC20');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'C20', 'Алюминиевый паз для тяги (Transmission Aluminum Groove)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPD-500, C20-NP, MQU100; цена не указана', 170, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'C20');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS844391D', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPD-500, C20-NPD-400, C20-NPD-600, C20-KNPB006, Featured parts (feature/marketing pages, no tables), Handle Series; цена не указана', 180, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS844391D');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS188489N', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPD-500, C20-NPD-400, C20-NPD-600, C20-KNPB006, C20-KNPV, C20-KNPV003, C20-NP, Featured parts (feature/marketing pages, no tables); цена не указана', 190, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS188489N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS188490N', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPD-500, C20-NPD-400, C20-NPD-600, C20-KNPB006, C20-KNPV, C20-KNPV003, C20-NP, Handle Series; цена не указана', 200, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS188490N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS180084N', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPD-500, C20-NPD-400, C20-NPD-600, MQU100, MQU500, Handle Series; цена не указана', 210, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS180084N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS180070N', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. 13-14; серии: C20-NPD-400, C20-NPD-600, C20-KNPV, C20-NP, C-groove Hopper (ND), C20-BYC, Handle Series; цена не указана', 220, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS180070N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDG170001N', 'Тяга с блокиратором ошибочного открывания (Misuse Preventer)', 'шт', 0, NULL, 'каталог VITRUV, стр. 13-14; серии: C20-NPD-400; цена не указана', 230, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDG170001N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-ZJ900001N', 'Угловой переключатель (Corner Device)', 'шт', 0, NULL, 'каталог VITRUV, стр. 13-14; серии: C20-NPD-400, C20-NPD-600; цена не указана', 240, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZJ900001N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-XLG600001', 'Малая тяга (ножницы) (Small Transmission Rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. 13-14; серии: C20-NPD-400, C20-NPD-600; цена не указана', 250, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-XLG600001');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL114702N', 'Нижняя петля (Bottom Pivot Hinger)', 'шт', 0, NULL, 'каталог VITRUV, стр. 13-14; серии: C20-NPD-400, C20-NPD-600; цена не указана', 260, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL114702N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-FCX152201N', 'Фиксатор откидывания (Overturn Bolt)', 'шт', 0, NULL, 'каталог VITRUV, стр. 13-14; серии: C20-NPD-400, C20-NPD-600; цена не указана', 270, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-FCX152201N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK200501', 'Ответная планка (Locking Plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. 13-14; серии: C20-NPD-400, C20-NPD-600; цена не указана', 280, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK200501');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-NMK401401', 'Фрикционный блок (Drag Block)', 'шт', 0, NULL, 'каталог VITRUV, стр. 13-14; серии: C20-NPD-400, C20-NPD-600; цена не указана', 290, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-NMK401401');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDG552006', 'Основная тяга (Main Transmission Rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. 13-14; серии: C20-NPD-400, C20-NPD-600, C20-NP, C-groove Hopper (ND), C20-BYC; цена не указана', 300, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDG552006');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDG170002N', 'Тяга с блокиратором ошибочного открывания (Misuse Preventer)', 'шт', 0, NULL, 'каталог VITRUV, стр. 15-16; серии: C20-NPD-600; цена не указана', 310, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDG170002N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDG881609K', 'Боковая тяга (Side Transmission Rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPB006; цена не указана', 320, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDG881609K');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDG922007Z', 'Тяга (приводная) (Transmission Rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPB006, C20-KNPV003, C20-KNP004, C20-KNPB005; цена не указана', 330, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDG922007Z');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-MCK401403', 'Фрикционный блок (Friction Block)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPB006, C20-KNPV, C20-KWP400; цена не указана', 340, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-MCK401403');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL955057A', 'Петля (Pivot Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPB006, C20-KNPV003, C20-KNP004, C20-KNPB005, Pivot Hinge Series; цена не указана', 350, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL955057A');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL391804D', 'Средняя ответная планка (Middle Locking Plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPB006, C20-KNPV, C20-KNPV003, C20-KNP004, C20-KNPB005, C20-NPS; цена не указана', 360, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL391804D');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-FC300010N', 'Ответная планка микропроветривания (Slightly ventilative Locking Hasp)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPB006, C20-KNPV003, C20-KNP004, C20-KNPB005, C20-NPS, C20-NP, C20-NPBS; цена не указана', 370, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-FC300010N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-LG161820V', 'Тяга микропроветривания (Slightly ventilative Connector Rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPB006; цена не указана', 380, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-LG161820V');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDG721508B', 'Боковая тяга (Side Transmission Rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPB006, C20-KNPB005; цена не указана', 390, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDG721508B');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS180068N', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPB006, C20-KNPV, C20-KNPV003, C20-NP; цена не указана', 400, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS180068N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS841818N', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. 05-06; серии: C20-KNPB006, C20-KNPV, C20-KNPV003, C20-NP; цена не указана', 410, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS841818N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDG201501K', 'Тяга (одностворчатая) (Single Leaf Bolt)', 'шт', 0, NULL, 'каталог VITRUV, стр. 21-22; серии: C20-KNPV, Featured parts (feature/marketing pages, no tables); цена не указана', 420, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDG201501K');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK641401V', 'Ответная планка микропроветривания (регулируемая) (Adjustable keeper)', 'шт', 0, NULL, 'каталог VITRUV, стр. 21-22; серии: C20-KNPV, C20-KNPV003; цена не указана', 430, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK641401V');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL302731N', 'Петля (Pivot Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. 21-22; серии: C20-KNPV, C20-NP, C20-DK, C-groove Hopper (ND); цена не указана', 440, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL302731N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-LJG531101K', 'Соединительная тяга (Single connecting bar)', 'шт', 0, NULL, 'каталог VITRUV, стр. (no number printed); серии: C20-KNPV003; цена не указана', 450, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-LJG531101K');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-MCK401401', 'Фрикционный блок (Friction Block)', 'шт', 0, NULL, 'каталог VITRUV, стр. (no number printed); серии: C20-KNPV003, C20-KNP004, C20-KNPB005, C20-NP, C20-NPBS, C20-WP400; цена не указана', 460, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-MCK401401');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-ZSK301401', 'Микролифт (Lifting Block)', 'шт', 0, NULL, 'каталог VITRUV, стр. (no number printed); серии: C20-KNPV003, C20-KNPB005, C20-NP, C20-NPBS, C20-WP400; цена не указана', 470, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZSK301401');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS983444S', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. 23-24; серии: C20-KNP004, C20-KNPB005, Handle Series; цена не указана', 480, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS983444S');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CX152003L', 'Штанга-засов (Socket)', 'шт', 0, NULL, 'каталог VITRUV, стр. 23-24; серии: C20-KNP004; цена не указана', 490, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CX152003L');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDG201502K', 'Алюминиевая тяга (Aluminium Rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. 23-24; серии: C20-KNP004, C20-KNPB005; цена не указана', 500, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDG201502K');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CXK301401', 'Ответная планка засова (Socket Block)', 'шт', 0, NULL, 'каталог VITRUV, стр. 23-24; серии: C20-KNP004; цена не указана', 510, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CXK301401');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS900053aN', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. 31-32; серии: C20-NPS, C20-NPBS, C20-DK; цена не указана', 520, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS900053aN');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-ZCDG621502S', 'Двусторонняя тяга (привод) (Two-way Transmission Rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. 31-32; серии: C20-NPS; цена не указана', 530, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZCDG621502S');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-FSK152201N', 'Фиксатор-засов (Overturned bolt)', 'шт', 0, NULL, 'каталог VITRUV, стр. 31-32; серии: C20-NPS; цена не указана', 540, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-FSK152201N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK200501N', 'Ответная планка (Locking Plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. 31-32; серии: C20-NPS, C20-NP; цена не указана', 550, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK200501N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL104768N', 'Петля (Pivot Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. 31-32; серии: C20-NPS, Pivot Hinge Series; цена не указана', 560, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL104768N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDG105201S', 'Двусторонняя тяга (Two-way Transmission Rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. 31-32; серии: C20-NPS, C20-NPBS, C20-DK; цена не указана', 570, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDG105201S');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK391804D', 'Средняя ответная планка (Middle Locking Plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. 27-28; серии: C20-NP; цена не указана', 580, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK391804D');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDG621502S', 'Двусторонняя тяга (привод) (Two-way Transmission Rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. 31-32; серии: C20-NPBS, C20-DK; цена не указана', 590, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDG621502S');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK200502Z', 'Ответная планка (Locking Plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. 31-32; серии: C20-NPBS; цена не указана', 600, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK200502Z');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL763335N', 'Петля (Pivot Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. 31-32; серии: C20-NPBS; цена не указана', 610, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL763335N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL391801D', 'Средняя ответная планка (Middle Locking Plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. 31-32; серии: C20-NPBS, C20-DK, C-groove Hopper (ND), Featured parts (feature/marketing pages, no tables); цена не указана', 620, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL391801D');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CX020101N', 'Шпингалет (одиночный засов) (Single Socket Blot)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??6 (placeholder printed; TOC says 35); серии: C20-DK; цена не указана', 630, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CX020101N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK562007', 'Ответная планка шпингалета (Socket Locking Plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??6 (placeholder printed; TOC says 35); серии: C20-DK, C20-DM, UDK, Lock plates / keepers (锁块、锁扣系列); цена не указана', 640, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK562007');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CX200801S', 'Засов (Socket)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??6 (placeholder printed; TOC says 35); серии: C20-DK, DM, UDK; цена не указана', 650, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CX200801S');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CX300002S', 'Засов (Socket)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??6 (placeholder printed; TOC says 35); серии: C20-DK; цена не указана', 660, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CX300002S');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK200502N', 'Ответная планка (Locking Plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??0 (placeholder printed; TOC says 39); серии: C-groove Hopper (ND), C20-WP400; цена не указана', 670, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK200502N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-HC213901U', 'Фрикционные ножницы (стойка) (Friction Stay)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??0 (placeholder printed; TOC says 39); серии: C-groove Hopper (ND); цена не указана', 680, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-HC213901U');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS180063N', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??0 (placeholder printed; TOC says 39); серии: C-groove Hopper (ND); цена не указана', 690, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS180063N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS180053N', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??0 (placeholder printed; TOC says 39); серии: C-groove Hopper (ND), Handle Series; цена не указана', 700, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS180053N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS180045N', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??0 (placeholder printed; TOC says 39); серии: C-groove Hopper (ND); цена не указана', 710, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS180045N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS180073W', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??4 (placeholder printed; TOC says 43); серии: C20-WP400, C20-BYC; цена не указана', 720, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS180073W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDG402001C', 'Тяга (привод) (Transmission Rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??4 (placeholder printed; TOC says 43); серии: C20-WP400; цена не указана', 730, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDG402001C');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'PHC221812-4', 'Фрикционные ножницы (петли-скольжения) (Friction Stay)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??4 (placeholder printed; TOC says 43); серии: C20-WP400, C20-KWP400; цена не указана', 740, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PHC221812-4');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS901856W', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??4 (placeholder printed; TOC says 43); серии: C20-WP400, Handle Series; цена не указана', 750, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS901856W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JT201522W', 'Наружный соединитель (для открывания наружу) (Outer Joint)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??4 (placeholder printed; TOC says 43); серии: C20-WP400; цена не указана', 760, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JT201522W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS507051W', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??4 (placeholder printed; TOC says 43); серии: C20-WP400, C20-KWP400, WP400, C20-BYC, Handle Series; цена не указана', 770, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS507051W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS900073W', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??4 (placeholder printed; TOC says 43); серии: C20-WP400, C20-KWP400, WP400, MQU100, MQU500, Handle Series; цена не указана', 780, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS900073W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS180071W', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??4 (placeholder printed; TOC says 43); серии: C20-WP400, C20-KWP400, WP400, MQU100, MQU500, Featured parts (feature/marketing pages, no tables), Handle Series; цена не указана', 790, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS180071W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS844391W', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??4 (placeholder printed; TOC says 43); серии: C20-WP400, C20-KWP400, WP400; цена не указана', 800, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS844391W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDG201508K', 'Тяга (привод) (Transmission Rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??6 (placeholder printed; TOC says 45); серии: C20-KWP400; цена не указана', 810, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDG201508K');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZK180073W', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??0 (placeholder printed; TOC says 49); серии: WP400; цена не указана', 820, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZK180073W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDG401605', 'Тяга (привод) (Transmission Rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??0 (placeholder printed; TOC says 49); серии: WP400, WP300; цена не указана', 830, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDG401605');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK402601', 'Ответная планка (Locking Plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??0 (placeholder printed; TOC says 49); серии: WP400, WP300, MQU100, MQU500, Lock plates / keepers (锁块、锁扣系列); цена не указана', 840, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK402601');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-HC221618P', 'Фрикционные ножницы (Friction Stay)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??0 (placeholder printed; TOC says 49); серии: WP400; цена не указана', 850, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-HC221618P');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS180020W', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 51); серии: WP300; цена не указана', 860, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS180020W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ101801D', 'Привод (редуктор) (Transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 51); серии: WP300, Featured parts (feature/marketing pages, no tables); цена не указана', 870, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ101801D');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-HC181620P', 'Фрикционные ножницы (Friction Stay)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 51); серии: WP300; цена не указана', 880, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-HC181620P');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS384304FG', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 51); серии: WP300, UWP, UWU, Handle Series; цена не указана', 890, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS384304FG');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS431792W', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 51); серии: WP300, UWP, UWU, Handle Series; цена не указана', 900, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS431792W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS431792W-R', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 51); серии: WP300, UWP, UWU; цена не указана', 910, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS431792W-R');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS431792W-L', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 51); серии: WP300, UWP, UWU; цена не указана', 920, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS431792W-L');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK002Z', 'Ответная планка (Locking Plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??4 (placeholder printed; TOC says 53); серии: C20-BYC; цена не указана', 930, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK002Z');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'NDT01P', 'Противовыпадающий блок (Anti-drop Piece)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??4 (placeholder printed; TOC says 53); серии: C20-BYC; цена не указана', 940, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'NDT01P');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-BYC-L01', 'Левая защитная крышка (Left Protection Cover)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??4 (placeholder printed; TOC says 53); серии: C20-BYC; цена не указана', 950, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-BYC-L01');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-BYC-R02', 'Правая защитная крышка (Right Protetion Cover)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??4 (placeholder printed; TOC says 53); серии: C20-BYC; цена не указана', 960, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-BYC-R02');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-BYC-L', 'Левый держатель ламелей (Left Leaf Clamping Device)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??4 (placeholder printed; TOC says 53); серии: C20-BYC; цена не указана', 970, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-BYC-L');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-BYC-R', 'Правый держатель ламелей (Right Leaf Clamping Device)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??4 (placeholder printed; TOC says 53); серии: C20-BYC; цена не указана', 980, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-BYC-R');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-BYC-00', 'Рычаг поворота ламелей (Swing Rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??4 (placeholder printed; TOC says 53); серии: C20-BYC; цена не указана', 990, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-BYC-00');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS180072N', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??4 (placeholder printed; TOC says 53); серии: C20-BYC, Handle Series; цена не указана', 1000, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS180072N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS900074U', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??8 (placeholder printed; TOC says 57); серии: MQU100, MQU500, Handle Series; цена не указана', 1010, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS900074U');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDG162001', 'Основная тяга (привод) (Main Transmission Rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??8 (placeholder printed; TOC says 57); серии: MQU100; цена не указана', 1020, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDG162001');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-ZJ900001', 'Угловой переключатель (Corner Device)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??8 (placeholder printed; TOC says 57); серии: MQU100; цена не указана', 1030, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZJ900001');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-HC181620W', 'Фрикционные ножницы (Friction Stay)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??8 (placeholder printed; TOC says 57); серии: MQU100; цена не указана', 1040, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-HC181620W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL391804C', 'Средняя ответная планка (Middle Lock Plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??8 (placeholder printed; TOC says 57); серии: MQU100, MQU500, UDK; цена не указана', 1050, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL391804C');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS900075U', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??8 (placeholder printed; TOC says 57); серии: MQU100, MQU500; цена не указана', 1060, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS900075U');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDG401617W', 'Тяга (привод) (Transmission Rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??0 (placeholder printed; TOC says 59); серии: MQU500; цена не указана', 1070, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDG401617W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-HC002221M', 'Фрикционные ножницы (Friction Stay)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??0 (placeholder printed; TOC says 59); серии: MQU500; цена не указана', 1080, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-HC002221M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS853004M', 'Дверная ручка (гарнитур) (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 61); серии: PM; цена не указана', 1090, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS853004M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-MS000002M', 'Дверной замок (Door Lock)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 61); серии: PM, DM; цена не указана', 1100, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-MS000002M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-MB000002', 'Ответная планка на раму (Frame Plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 61); серии: PM, DM; цена не указана', 1110, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-MB000002');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL945070M', 'Дверная петля (Pivot Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 61); серии: PM; цена не указана', 1120, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL945070M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS853003M', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 61); серии: PM, DM, C20-DM, Door Handle Series; цена не указана', 1130, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS853003M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS106304M', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 61); серии: PM, DM, C20-DM, Door Handle Series; цена не указана', 1140, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS106304M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS923206M', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 61); серии: PM, DM, C20-DM, Door Handle Series; цена не указана', 1150, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS923206M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS923207M', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 61); серии: PM, DM, C20-DM; цена не указана', 1160, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS923207M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-ZTSK301403', 'Ответный блок шпингалета (Overturn Elevate Block)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??4 (placeholder printed; TOC says 63); серии: DM; цена не указана', 1170, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZTSK301403');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VVJL945070M', 'Дверная петля (Pivot Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??4 (placeholder printed; TOC says 63); серии: DM; цена не указана', 1180, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VVJL945070M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-MS852801M', 'Дверной замок (многозапорный) (Door Lock)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??6 (placeholder printed; TOC says 65); серии: C20-DM; цена не указана', 1190, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-MS852801M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-KMB160201', 'Ответная планка на раму (Frame Plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??6 (placeholder printed; TOC says 65); серии: C20-DM; цена не указана', 1200, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-KMB160201');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CD531104B', 'Боковая тяга (Side Transmission Rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??6 (placeholder printed; TOC says 65); серии: C20-DM; цена не указана', 1210, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CD531104B');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL505001M', 'Дверная петля (Pivot Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??6 (placeholder printed; TOC says 65); серии: C20-DM, Pivot Hinge Series, Pivot Hinge Series (door); цена не указана', 1220, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL505001M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CX193001M', 'Шпингалет (засов) (Socket)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??6 (placeholder printed; TOC says 65); серии: C20-DM, Inserted Pin Series (flush bolts); цена не указана', 1230, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CX193001M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS180050FG', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 69); серии: UNPD-350-600, UNPD-600-800, UNPD (Al-wood), UNP, UNPV02, UDK, UTL, Handle Series; цена не указана', 1240, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS180050FG');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-LJG175501N', 'Опора откидывания (соединительная тяга) (Overturned Support)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 69); серии: UNPD-350-600, UNPD-600-800, UNPD (Al-wood); цена не указана', 1250, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-LJG175501N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-ZJ901501N', 'Угловой переключатель (Corner Device)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 69); серии: UNPD-350-600, UNPD-600-800, UNPD (Al-wood), UDK; цена не указана', 1260, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZJ901501N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ124301N', 'Привод (редуктор) (Transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 69); серии: UNPD-350-600, UNPD-600-800, UNPD (Al-wood), UDK; цена не указана', 1270, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ124301N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK451301N', 'Ответная планка (Locking Plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 69); серии: UNPD-350-600, UNPD-600-800, UDK, UWP, UWU; цена не указана', 1280, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK451301N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-XLG608501N', 'Ножницы (откидная тяга) (Skew Connector Rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 69); серии: UNPD-350-600, UNPD-600-800, UNPD (Al-wood); цена не указана', 1290, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-XLG608501N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK781701N', 'Ответная планка откидывания (Detent Locking Plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 69); серии: UNPD-350-600, UNPD-600-800, UNPD (Al-wood), UTL; цена не указана', 1300, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK781701N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-FWK010102', 'Блокиратор ошибочного открывания (Anti-misoperation Block)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 69); серии: UNPD-350-600, UNPD-600-800, UNPD (Al-wood); цена не указана', 1310, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-FWK010102');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-TQQ010103', 'Микролифт (lifting device)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 69); серии: UNPD-350-600, UNPD-600-800, UNPD (Al-wood), UDK; цена не указана', 1320, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-TQQ010103');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL851401N', 'Верхняя петля (Upper Pivot Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 69); серии: UNPD-350-600, UNPD-600-800, UNPD (Al-wood), UDK; цена не указана', 1330, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL851401N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL132801N', 'Нижняя петля (Bottom Pivot Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 69); серии: UNPD-350-600, UNPD-600-800, UNPD (Al-wood), UDK; цена не указана', 1340, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL132801N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS180019FG', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 69); серии: UNPD-350-600, UNPD-600-800, UNPD (Al-wood), UDK, UWP; цена не указана', 1350, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS180019FG');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-ZS431502N', 'Привод (редуктор) (Transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 69); серии: UNPD-350-600, UNPD-600-800, UNPD (Al-wood); цена не указана', 1360, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS431502N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-YZJ105101', 'Удлинённый угловой переключатель (Extended Corner)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 69); серии: UNPD-350-600, UNPD-600-800, UNPD (Al-wood), UDK; цена не указана', 1370, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-YZJ105101');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS433066FG', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 69); серии: UNPD-350-600, UNPD-600-800, UNPD (Al-wood), UNP, UNPV02, UDK, UTL, Handle Series; цена не указана', 1380, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS433066FG');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS184388N', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 69); серии: UNPD-350-600, UNPD-600-800, UNPD (Al-wood), UNP, UNPV02, UDK, UTL; цена не указана', 1390, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS184388N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS432862FG', 'Ручка (Handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 69); серии: UNPD-350-600, UNPD-600-800, UNPD (Al-wood), UNP, UNPV02, UDK, UTL; цена не указана', 1400, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS432862FG');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK561702N', 'Ответная планка (Locking Plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. ??2 (placeholder printed; TOC says 81); серии: UNPD (Al-wood); цена не указана', 1410, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK561702N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK130902D', 'Средняя ответная планка (регулируемая) (Middle Lock Plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. 03-04, 19-20, ??8 (pdf 19), ??2 (pdf 21); серии: Featured parts (feature/marketing pages, no tables), UNPV02; цена не указана', 1420, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK130902D');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-YJL151420D', 'Скрытая петля (Concealed hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-37; серии: Concealed hinge (aluminium Euro-groove and PVC), split-type frame/sash installation; цена не указана', 1430, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-YJL151420D');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL131665T', 'Верхняя петля (Upper hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-39; серии: Corner pivot hinges (adjustment diagram); цена не указана', 1440, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL131665T');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL131666D', 'Средняя петля (Middle hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-39; серии: Corner pivot hinges (adjustment diagram); цена не указана', 1450, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL131666D');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL131665B', 'Нижняя петля (Lower hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-39; серии: Corner pivot hinges (adjustment diagram); цена не указана', 1460, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL131665B');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ756023N', 'Привод (редуктор) (Transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-40; серии: UNP, Transmitter Series (single transmitter); цена не указана', 1470, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ756023N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK130903J', 'Регулируемая ответная планка (Adjustable Locking Hasp)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-40; серии: UNP, UNPV02; цена не указана', 1480, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK130903J');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-ZSK352401', 'Подъёмник створки (микролифт) (Lifting Block)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-40; серии: UNP, UNPV02, UWP, UPM; цена не указана', 1490, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZSK352401');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL091665T', 'Верхняя петля (Upper Pivot Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-40; серии: UNP, UNPV02; цена не указана', 1500, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL091665T');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL091665B', 'Нижняя петля (Bottom Pivot Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-40; серии: UNP, UNPV02; цена не указана', 1510, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL091665B');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL165166D', 'Средняя петля (Middle Pivot Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-40; серии: UNP, UNPV02; цена не указана', 1520, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL165166D');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-FC161812P', 'Ограничитель открывания (Pegstay)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-40; серии: UNP; цена не указана', 1530, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-FC161812P');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ156022N', 'Привод (редуктор) (Transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-40; серии: UNP, Transmitter Series (single transmitter); цена не указана', 1540, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ156022N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ751028V', 'Привод (редуктор) (Transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-41; серии: UNPV02; цена не указана', 1550, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ751028V');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-ZJ901502N', 'Угловой переключатель (Corner device)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-42-43; серии: UDK; цена не указана', 1560, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZJ901502N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-FSK000001', 'Поворотный запорный блок ((flip lock block, CN only: 翻转锁块))', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-42-43; серии: UDK; цена не указана', 1570, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-FSK000001');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-XLG608500', 'Ножница (наклонная тяга) (Skew Transmission Rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-42-43; серии: UDK; цена не указана', 1580, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-XLG608500');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-LJG000001N', 'Соединительная тяга (Connecting rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-42-43; серии: UDK; цена не указана', 1590, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-LJG000001N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-ZSK351802', 'Подъёмник створки (микролифт) (Bottom Pivot Hinge (CN: 助升块 lifting block))', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-42-43; серии: UDK; цена не указана', 1600, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZSK351802');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK383209', 'Ответная планка (Lock plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-42-43; серии: UDK; цена не указана', 1610, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK383209');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL092001U', 'Верхняя петля (Upper pivot hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-42-43; серии: UDK; цена не указана', 1620, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL092001U');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL092002U', 'Нижняя петля (Bottom Pivot Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-42-43; серии: UDK; цена не указана', 1630, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL092002U');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ431505N', 'Привод (редуктор) (Transmission device)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-42-43; серии: UDK; цена не указана', 1640, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ431505N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ124302N', 'Привод (редуктор) (Transmission device)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-44-45; серии: UDK; цена не указана', 1650, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ124302N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ432208', 'Привод (редуктор) (Transmission device)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-46; серии: UWP; цена не указана', 1660, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ432208');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-HC181612W', 'Фрикционный ножничный механизм (Pulley stay)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-46; серии: UWP, UWU; цена не указана', 1670, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-HC181612W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ151025V', 'Привод двусторонний (Luxurious Two-way transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-47; серии: UWP, Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 1680, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ151025V');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK451237W', 'Ответная планка (lock plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-47; серии: UWP; цена не указана', 1690, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK451237W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS180019N', 'Ручка (handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-48; серии: UWU; цена не указана', 1700, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS180019N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ432208W', 'Привод (редуктор) (transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-48; серии: UWU; цена не указана', 1710, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ432208W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-FC203802', 'Ограничитель открывания (Pegstay)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-48; серии: UWU; цена не указана', 1720, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-FC203802');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-VDQ421505N', 'Привод (редуктор) (Transmission device)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-49; серии: UTL; цена не указана', 1730, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-VDQ421505N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK451310N', 'Ответная планка (lock plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-49; серии: UTL; цена не указана', 1740, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK451310N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-HL803001T', 'Ролик (pulley roller)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-49; серии: UTL; цена не указана', 1750, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-HL803001T');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-HL167001T', 'Ролик (pulley roller)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-49; серии: UTL; цена не указана', 1760, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-HL167001T');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-FZK010201', 'Противоударный блок (отбойник) (anti-strike block)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-49; серии: UTL; цена не указана', 1770, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-FZK010201');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-TS2570005', 'Основание замка (Lock base)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-49; серии: UTL; цена не указана', 1780, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-TS2570005');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK221309', 'Ответная планка замка (lock hasp)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-49; серии: UTL; цена не указана', 1790, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK221309');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-YYS481909T', 'Серповидный замок (полумесяц) (crescent lock)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-49; серии: UTL; цена не указана', 1800, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-YYS481909T');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS450001M', 'Дверная ручка (Handle (door handle))', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-50; серии: UPM; цена не указана', 1810, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS450001M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-MS000001M', 'Замок (корпус) (Lock)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-50; серии: UPM; цена не указана', 1820, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-MS000001M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-MB180201M', 'Накладная планка (лицевая панель) (Panel frame)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-50; серии: UPM; цена не указана', 1830, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-MB180201M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL302150J', 'Петля (Pivot hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-50; серии: UPM; цена не указана', 1840, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL302150J');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL222949J', 'Петля (Pivot hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-50; серии: UPM; цена не указана', 1850, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL222949J');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'MHC221814-4', 'Фрикционные ножницы (Friction stay)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-52; серии: MHC001 curtain-wall friction stay series; цена не указана', 1860, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'MHC221814-4');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'MHC221818-5', 'Фрикционные ножницы (Friction stay)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-52; серии: MHC001 curtain-wall friction stay series; цена не указана', 1870, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'MHC221818-5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'MHC221822-6', 'Фрикционные ножницы (Friction stay)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-52; серии: MHC001 curtain-wall friction stay series; цена не указана', 1880, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'MHC221822-6');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'MHC221826-6', 'Фрикционные ножницы (Friction stay)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-52; серии: MHC001 curtain-wall friction stay series; цена не указана', 1890, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'MHC221826-6');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'PMHC221812-4', 'Фрикционные ножницы (Friction stay)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-53; серии: PHC001 casement friction stay series; цена не указана', 1900, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PMHC221812-4');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'PMHC221814-4', 'Фрикционные ножницы (Friction stay)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-53; серии: PHC001 casement friction stay series; цена не указана', 1910, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PMHC221814-4');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'PMHC221816-4', 'Фрикционные ножницы (Friction stay)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-53; серии: PHC001 casement friction stay series; цена не указана', 1920, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PMHC221816-4');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'PMHC221818-5', 'Фрикционные ножницы (Friction stay)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-53; серии: PHC001 casement friction stay series; цена не указана', 1930, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'PMHC221818-5');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-HC161808P', 'Ограничитель открывания (Restrictor (pegstay))', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-53; серии: Restrictor (pegstay / wind brace) Branch Series; цена не указана', 1940, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-HC161808P');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-HC161810P', 'Ограничитель открывания (Restrictor (pegstay))', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-53; серии: Restrictor (pegstay / wind brace) Branch Series; цена не указана', 1950, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-HC161810P');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-HC161812P', 'Ограничитель открывания (Restrictor (pegstay))', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-53; серии: Restrictor (pegstay / wind brace) Branch Series; цена не указана', 1960, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-HC161812P');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-HC161814P', 'Ограничитель открывания (Restrictor (pegstay))', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-53; серии: Restrictor (pegstay / wind brace) Branch Series; цена не указана', 1970, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-HC161814P');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-HC161816P', 'Ограничитель открывания (Restrictor (pegstay))', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-53; серии: Restrictor (pegstay / wind brace) Branch Series; цена не указана', 1980, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-HC161816P');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-HC161818P', 'Ограничитель открывания (Restrictor (pegstay))', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-53; серии: Restrictor (pegstay / wind brace) Branch Series; цена не указана', 1990, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-HC161818P');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-FC202310', 'Ограничитель открывания (евро) (European restrictor)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-54; серии: Restrictor (European pegstay) Branch Series; цена не указана', 2000, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-FC202310');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-FC131410', 'Ограничитель открывания (Restrictor)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-54; серии: Restrictor (pegstay) Branch Series; цена не указана', 2010, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-FC131410');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-FC131412', 'Ограничитель открывания (Restrictor)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-54; серии: Restrictor (pegstay) Branch Series; цена не указана', 2020, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-FC131412');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SSC481910', 'Телескопический ограничитель (многопозиционный) (Multi-position telescopic stay)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-55; серии: Multi-position telescopic stay (restrictor) Branch Series; цена не указана', 2030, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SSC481910');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SSC481912', 'Телескопический ограничитель (многопозиционный) (Multi-position telescopic stay)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-55; серии: Multi-position telescopic stay (restrictor) Branch Series; цена не указана', 2040, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SSC481912');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SSC481914', 'Телескопический ограничитель (многопозиционный) (Multi-position telescopic stay)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-55; серии: Multi-position telescopic stay (restrictor) Branch Series; цена не указана', 2050, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SSC481914');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS900075M', 'Оконная ручка (Window handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-56; серии: Handle Series; цена не указана', 2060, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS900075M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS900076W', 'Оконная ручка (Window handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-56; серии: Handle Series; цена не указана', 2070, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS900076W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS146077WL', 'Оконная ручка (Window handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-56; серии: Handle Series; цена не указана', 2080, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS146077WL');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS146078WL', 'Оконная ручка (Window handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-57; серии: Handle Series; цена не указана', 2090, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS146078WL');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS432879T', 'Оконная ручка (Window handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-57; серии: Handle Series; цена не указана', 2100, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS432879T');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS311980WU', 'Оконная ручка (Window handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-57; серии: Handle Series; цена не указана', 2110, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS311980WU');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS354381WU', 'Оконная ручка (Window handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-57; серии: Handle Series; цена не указана', 2120, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS354381WU');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS180082N', 'Оконная ручка (Window handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-57; серии: Handle Series; цена не указана', 2130, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS180082N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS180083N', 'Оконная ручка (Window handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-57; серии: Handle Series; цена не указана', 2140, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS180083N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS841815N', 'Оконная ручка (Window handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-58; серии: Handle Series; цена не указана', 2150, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS841815N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS900053aS', 'Оконная ручка (Window handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-58; серии: Handle Series; цена не указана', 2160, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS900053aS');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS902852N', 'Оконная ручка (Window handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-58; серии: Handle Series; цена не указана', 2170, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS902852N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS507057W', 'Оконная ручка (Window handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-59; серии: Handle Series; цена не указана', 2180, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS507057W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS902561N', 'Оконная ручка (Window handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-59; серии: Handle Series; цена не указана', 2190, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS902561N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS902563N', 'Оконная ручка (Window handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-59; серии: Handle Series; цена не указана', 2200, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS902563N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS904465M', 'Оконная ручка (Window handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-60; серии: Handle Series; цена не указана', 2210, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS904465M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS645307W', 'Оконная ручка (Window handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-60; серии: Handle Series; цена не указана', 2220, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS645307W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS902408S', 'Оконная ручка (Window handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-60; серии: Handle Series; цена не указана', 2230, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS902408S');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-ZS435810M', 'Гарнитур ручек двусторонний (Handle set (two-sided, through-bolts))', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-60; серии: Handle Series; цена не указана', 2240, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS435810M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-ZS435842M', 'Гарнитур ручек двусторонний с ключом (Handle set (two-sided) with key lock)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-60; серии: Handle Series; цена не указана', 2250, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS435842M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS184688N', 'Оконная ручка (Window handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-60; серии: Handle Series; цена не указана', 2260, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS184688N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS432920FG', 'Оконная ручка (Window handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-61; серии: Handle Series; цена не указана', 2270, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS432920FG');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Ручки', 'handle', 'VV-ZS432937FG', 'Оконная ручка (Window handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-61; серии: Handle Series; цена не указана', 2280, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS432937FG');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-ZS309205M', 'Дверной нажимной гарнитур (Door handle set)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-62; серии: Door Handle Series; цена не указана', 2290, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS309205M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-ZS963207M', 'Дверной нажимной гарнитур (Door handle set)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-62; серии: Door Handle Series; цена не указана', 2300, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-ZS963207M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL505002M', 'Дверная петля (Door hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-63; серии: Pivot Hinge Series (exploded/adjustment view), Pivot Hinge Series; цена не указана', 2310, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL505002M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL402403M', 'Дверная петля (Door hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-64; серии: Pivot Hinge Series; цена не указана', 2320, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL402403M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL656558M', 'Дверная петля (Door hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-64; серии: Pivot Hinge Series, Pivot Hinge Series (door); цена не указана', 2330, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL656558M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL955057H', 'Петля (Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-64; серии: Pivot Hinge Series; цена не указана', 2340, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL955057H');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL157057M', 'Петля (Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-64; серии: Pivot Hinge Series; цена не указана', 2350, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL157057M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL505059N', 'Петля (Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-64; серии: Pivot Hinge Series; цена не указана', 2360, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL505059N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL444531N', 'Петля (Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-65; серии: Pivot Hinge Series; цена не указана', 2370, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL444531N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL100535N', 'Петля (Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-65; серии: Pivot Hinge Series; цена не указана', 2380, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL100535N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL505045N', 'Петля (Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-65; серии: Pivot Hinge Series; цена не указана', 2390, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL505045N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL838325U', 'Петля (Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-65; серии: Pivot Hinge Series; цена не указана', 2400, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL838325U');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL838325aU', 'Петля (Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-65; серии: Pivot Hinge Series; цена не указана', 2410, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL838325aU');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL787620U', 'Петля (Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-65; серии: Pivot Hinge Series; цена не указана', 2420, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL787620U');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL375767N', 'Петля (Hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-65; серии: Pivot Hinge Series; цена не указана', 2430, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL375767N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL507849M', 'Петля 3D регулируемая (3D adjustable hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-66; серии: Pivot Hinge Series (door); цена не указана', 2440, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL507849M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-JL429350M', 'Петля 3D регулируемая (3D adjustable hinge)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-66; серии: Pivot Hinge Series (door); цена не указана', 2450, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-JL429350M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CX461514', 'Шпингалет (Flush bolt)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-66; серии: Inserted Pin Series (flush bolts); цена не указана', 2460, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CX461514');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CX461512', 'Шпингалет (Flush bolt)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-66; серии: Inserted Pin Series (flush bolts); цена не указана', 2470, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CX461512');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CX461510', 'Шпингалет (Flush bolt)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-66; серии: Inserted Pin Series (flush bolts); цена не указана', 2480, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CX461510');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CX461508', 'Шпингалет (Flush bolt)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-66; серии: Inserted Pin Series (flush bolts); цена не указана', 2490, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CX461508');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CX193003M', 'Шпингалет (Flush bolt)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-67; серии: Inserted Pin Series (flush bolts); цена не указана', 2500, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CX193003M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ436314W', 'Привод для наружного открывания (Outward-opening transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-67; серии: Transmitter Series (outward-opening multipoint); цена не указана', 2510, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ436314W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ436315W', 'Привод для наружного открывания (Outward-opening transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-67; серии: Transmitter Series (outward-opening multipoint); цена не указана', 2520, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ436315W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ430805N', 'Привод (Transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-68; серии: Transmitter Series; цена не указана', 2530, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ430805N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ432007D', 'Привод (Transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-68; серии: Transmitter Series; цена не указана', 2540, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ432007D');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ430809T', 'Привод (Transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-68; серии: Transmitter Series; цена не указана', 2550, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ430809T');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ432210W', 'Привод (Transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-68; серии: Transmitter Series; цена не указана', 2560, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ432210W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ156020NF', 'Привод с блокиратором ошибочного положения (Window transmitter with anti-misoperation device)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-69; серии: Transmitter Series (NF). Code: VV-CDQ 75 60 21 NF = VITRUV, transmitter, center distance 7.5mm, rod length 596mm, series 21, N inward, F anti-misoperation; one-piece and split types; цена не указана', 2570, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ156020NF');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ159020NF', 'Привод с блокиратором ошибочного положения (Window transmitter with anti-misoperation device)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-69; серии: Transmitter Series (NF). Code: VV-CDQ 75 60 21 NF = VITRUV, transmitter, center distance 7.5mm, rod length 596mm, series 21, N inward, F anti-misoperation; one-piece and split types; цена не указана', 2580, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ159020NF');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ154020NF', 'Привод с блокиратором ошибочного положения (Window transmitter with anti-misoperation device)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-69; серии: Transmitter Series (NF). Code: VV-CDQ 75 60 21 NF = VITRUV, transmitter, center distance 7.5mm, rod length 596mm, series 21, N inward, F anti-misoperation; one-piece and split types; цена не указана', 2590, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ154020NF');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ756021NF', 'Привод с блокиратором ошибочного положения (Window transmitter with anti-misoperation device)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-69; серии: Transmitter Series (NF). Code: VV-CDQ 75 60 21 NF = VITRUV, transmitter, center distance 7.5mm, rod length 596mm, series 21, N inward, F anti-misoperation; one-piece and split types; цена не указана', 2600, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ756021NF');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ759021NF', 'Привод с блокиратором ошибочного положения (Window transmitter with anti-misoperation device)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-69; серии: Transmitter Series (NF). Code: VV-CDQ 75 60 21 NF = VITRUV, transmitter, center distance 7.5mm, rod length 596mm, series 21, N inward, F anti-misoperation; one-piece and split types; цена не указана', 2610, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ759021NF');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ754021NF', 'Привод с блокиратором ошибочного положения (Window transmitter with anti-misoperation device)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-69; серии: Transmitter Series (NF). Code: VV-CDQ 75 60 21 NF = VITRUV, transmitter, center distance 7.5mm, rod length 596mm, series 21, N inward, F anti-misoperation; one-piece and split types; цена не указана', 2620, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ754021NF');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ154022N', 'Привод одиночный (Single transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-69; серии: Transmitter Series (single transmitter); цена не указана', 2630, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ154022N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ158022N', 'Привод одиночный (Single transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-69; серии: Transmitter Series (single transmitter); цена не указана', 2640, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ158022N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ151022N', 'Привод одиночный (Single transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-69; серии: Transmitter Series (single transmitter); цена не указана', 2650, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ151022N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ151222N', 'Привод одиночный (Single transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-69; серии: Transmitter Series (single transmitter); цена не указана', 2660, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ151222N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ151422N', 'Привод одиночный (Single transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-69; серии: Transmitter Series (single transmitter); цена не указана', 2670, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ151422N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ754023N', 'Привод одиночный (Single transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-69; серии: Transmitter Series (single transmitter); цена не указана', 2680, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ754023N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ758023N', 'Привод одиночный (Single transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-69; серии: Transmitter Series (single transmitter); цена не указана', 2690, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ758023N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ751023N', 'Привод одиночный (Single transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-69; серии: Transmitter Series (single transmitter); цена не указана', 2700, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ751023N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ751223N', 'Привод одиночный (Single transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-69; серии: Transmitter Series (single transmitter); цена не указана', 2710, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ751223N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ751423N', 'Привод одиночный (Single transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-69; серии: Transmitter Series (single transmitter); цена не указана', 2720, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ751423N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ156903N', 'Привод двусторонний (Two-way transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-70; серии: Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 2730, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ156903N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ156003N', 'Привод двусторонний (Two-way transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-70; серии: Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 2740, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ156003N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ158003N', 'Привод двусторонний (Two-way transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-70; серии: Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 2750, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ158003N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ151003N', 'Привод двусторонний (Two-way transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-70; серии: Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 2760, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ151003N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ151203N', 'Привод двусторонний (Two-way transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-70; серии: Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 2770, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ151203N');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-LJG266910D', 'Соединительная тяга (к шпингалету) (Linking rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-70; серии: Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 2780, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-LJG266910D');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-LJG336110D', 'Соединительная тяга (к шпингалету) (Linking rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-70; серии: Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 2790, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-LJG336110D');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-LJG481410D', 'Соединительная тяга (к шпингалету) (Linking rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-70; серии: Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 2800, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-LJG481410D');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-LJG631810D', 'Соединительная тяга (к шпингалету) (Linking rod)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-70; серии: Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 2810, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-LJG631810D');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ151125V', 'Привод с микропроветриванием (Micro-ventilation transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-70; серии: Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 2820, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ151125V');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ151225V', 'Привод с микропроветриванием (Micro-ventilation transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-70; серии: Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 2830, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ151225V');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ151325V', 'Привод с микропроветриванием (Micro-ventilation transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-70; серии: Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 2840, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ151325V');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ151425V', 'Привод с микропроветриванием (Micro-ventilation transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-70; серии: Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 2850, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ151425V');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ151525V', 'Привод с микропроветриванием (Micro-ventilation transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-70; серии: Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 2860, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ151525V');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ151625V', 'Привод с микропроветриванием (Micro-ventilation transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-70; серии: Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 2870, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ151625V');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ202507W', 'Привод двусторонний люкс (Luxury two-way transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-70; серии: Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 2880, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ202507W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ203507W', 'Привод двусторонний люкс (Luxury two-way transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-70; серии: Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 2890, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ203507W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ205507W', 'Привод двусторонний люкс (Luxury two-way transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-70; серии: Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 2900, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ205507W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ207507W', 'Привод двусторонний люкс (Luxury two-way transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-70; серии: Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 2910, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ207507W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ209007W', 'Привод двусторонний люкс (Luxury two-way transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-70; серии: Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 2920, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ209007W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ201007W', 'Привод двусторонний люкс (Luxury two-way transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-70; серии: Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 2930, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ201007W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-CDQ201207W', 'Привод двусторонний люкс (Luxury two-way transmitter)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-70; серии: Transmitter Series (two-way, linking rods, micro-vent, 20/22mm); цена не указана', 2940, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-CDQ201207W');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-TLS197001T', 'Замок раздвижного окна (Sliding window lock)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-71; серии: Sliding window locks (推拉窗条锁系列); цена не указана', 2950, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-TLS197001T');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-TLS139002M', 'Замок раздвижного окна с ключом (Sliding window lock with key / pull handle)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-71; серии: Sliding window locks (推拉窗条锁系列); цена не указана', 2960, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-TLS139002M');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-TLS261004T', 'Замок раздвижного окна врезной (Sliding window flush lock)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-71; серии: Sliding window locks (推拉窗条锁系列); цена не указана', 2970, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-TLS261004T');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-TLS241006T', 'Замок раздвижного окна врезной (чёрный) (Sliding window flush lock (black))', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-71; серии: Sliding window locks (推拉窗条锁系列); цена не указана', 2980, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-TLS241006T');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK402502', 'Ответная планка (Lock plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-71; серии: Lock plates / keepers (锁块、锁扣系列); цена не указана', 2990, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK402502');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK453004', 'Ответная планка (Lock plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-71; серии: Lock plates / keepers (锁块、锁扣系列); цена не указана', 3000, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK453004');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK4', 'Ответная планка (Lock plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-71; серии: Lock plates / keepers (锁块、锁扣系列); цена не указана', 3010, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK4');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK501305', 'Ответная планка (Lock plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-71; серии: Lock plates / keepers (锁块、锁扣系列); цена не указана', 3020, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK501305');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK453003', 'Ответная планка (Lock plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-72; серии: Lock plate series (锁块系列); цена не указана', 3030, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK453003');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK564308', 'Ответная планка (Lock plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-72; серии: Lock plate series (锁块系列); цена не указана', 3040, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK564308');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK381401', 'Ответная планка (Lock plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-72; серии: Lock plate series (锁块系列); цена не указана', 3050, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK381401');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK551802', 'Ответная планка (Lock plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-72; серии: Lock plate series (锁块系列); цена не указана', 3060, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK551802');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK581603', 'Ответная планка (Lock plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-72; серии: Lock plate series (锁块系列); цена не указана', 3070, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK581603');
INSERT INTO pw_hw_articles (catalog_id, grp, slot, sku, name, unit, price, color, note, sort, active)
SELECT @cat, 'Состав комплектов VITRUV', NULL, 'VV-SK851204', 'Ответная планка (Lock plate)', 'шт', 0, NULL, 'каталог VITRUV, стр. pdf-72; серии: Lock plate series (锁块系列); цена не указана', 3080, 1
FROM DUAL WHERE @cat IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles x WHERE x.catalog_id = @cat AND x.sku = 'VV-SK851204');

INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'C20-KNPD-500 — Поворотно-откидное окно, быстрый монтаж, многоточечный замок по нескольким сторонам, до 90 кг', 'VITRUV', 'C20-KNPD-500', 'tilt_turn', NULL, NULL, NULL, 0, 0, 'по китайскому тексту каталога, высота створки 600–1800, ширина 500–800 мм; по каталогу VITRUV, стр. 05-06; состав: Ручка VV-ZS844391N×1, Тяга (приводная) KNPV-01Z×1, Соединитель ZJ02-10Z×4, Угловой пе', 'ok', 'Каталог VITRUV', 601, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'C20-KNPD-500' AND opening = 'tilt_turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'C20-NPD-400 — Поворотно-откидное окно, многоточечный замок по двум сторонам, до 90 кг', 'VITRUV', 'C20-NPD-400', 'tilt_turn', NULL, NULL, NULL, 0, 0, 'по китайскому тексту каталога, высота створки 600–1800, ширина 450–600 мм; по каталогу VITRUV, стр. 13-14; состав: Ручка VV-ZS180070N×1, Тяга с блокиратором ошибочного открывания VV-CDG170001N×1, Угло', 'ok', 'Каталог VITRUV', 602, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'C20-NPD-400' AND opening = 'tilt_turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'C20-NPD-600 — Поворотно-откидное окно, многоточечный замок по двум сторонам, до 90 кг', 'VITRUV', 'C20-NPD-600', 'tilt_turn', NULL, NULL, NULL, 0, 0, 'по китайскому тексту каталога, высота створки 600–1800, ширина 450–600 мм; по каталогу VITRUV, стр. 15-16; состав: Ручка VV-ZS180070N×1, Тяга с блокиратором ошибочного открывания VV-CDG170002N×1, Угло', 'ok', 'Каталог VITRUV', 603, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'C20-NPD-600' AND opening = 'tilt_turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'C20-KNPB006 — Поворотное (внутрь) окно с микропроветриванием, быстрый монтаж, двухточечный замок с одной стороны, до 90 ', 'VITRUV', 'C20-KNPB006', 'turn', NULL, NULL, NULL, 0, 0, 'по китайскому тексту каталога, высота створки 600–1800, ширина 450–600 мм; по каталогу VITRUV, стр. 05-06; состав: Ручка VV-ZS844391D×1, Боковая тяга VV-CDG881609K×2, Регулируемая ответная планка VV-S', 'ok', 'Каталог VITRUV', 604, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'C20-KNPB006' AND opening = 'turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'C20-KNPV — Поворотное (внутрь) окно с микропроветриванием, быстрый монтаж, 2 точки запирания с одной стороны, до 90 кг', 'VITRUV', 'C20-KNPV', 'turn', NULL, NULL, NULL, 0, 0, 'по китайскому тексту каталога, высота створки 600–1800, ширина 450–600 мм; по каталогу VITRUV, стр. 21-22; состав: Ручка VV-ZS180070N×1, Тяга (одностворчатая) VV-CDG201501K×1, Ответная планка микропро', 'ok', 'Каталог VITRUV', 605, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'C20-KNPV' AND opening = 'turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'C20-KNPV003 — Поворотное (внутрь) окно с микропроветриванием, быстрый монтаж, 2 точки запирания с одной стороны, до 90 к', 'VITRUV', 'C20-KNPV003', 'turn', NULL, NULL, NULL, 0, 0, 'по китайскому тексту каталога, высота створки 600–1800, ширина 450–600 мм; по каталогу VITRUV, стр. (no number printed); состав: Ручка VV-ZS188489N×1, Соединительная тяга VV-LJG531101K×2, Ответная пла', 'ok', 'Каталог VITRUV', 606, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'C20-KNPV003' AND opening = 'turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'C20-KNP004 — Поворотное (внутрь) окно, быстрый монтаж, двусторонний замок верх-низ, до 90 кг', 'VITRUV', 'C20-KNP004', 'turn', NULL, NULL, NULL, 0, 0, 'по китайскому тексту каталога, высота створки 600–1800, ширина 450–600 мм; по каталогу VITRUV, стр. 23-24; состав: Ручка VV-ZS983444S×1, Штанга-засов VV-CX152003L×2, Регулируемая ответная планка VV-SK', 'ok', 'Каталог VITRUV', 607, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'C20-KNP004' AND opening = 'turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'C20-KNPB005 — Поворотное (внутрь) окно, быстрый монтаж, двусторонняя тяга, до 90 кг', 'VITRUV', 'C20-KNPB005', 'turn', NULL, NULL, NULL, 0, 0, 'по китайскому тексту каталога, высота створки 600–1800, ширина 450–600 мм; по каталогу VITRUV, стр. 25-26; состав: Ручка VV-ZS983444S×1, Боковая тяга VV-CDG721508B×2, Регулируемая ответная планка VV-S', 'ok', 'Каталог VITRUV', 608, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'C20-KNPB005' AND opening = 'turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'C20-NPS — Поворотное (внутрь) окно, двусторонняя тяга, 2 точки запирания с одной стороны', 'VITRUV', 'C20-NPS', 'turn', NULL, NULL, NULL, 0, 0, 'по каталогу VITRUV, стр. 31-32; состав: Ручка VV-ZS900053aN×1, Двусторонняя тяга (привод) VV-ZCDG621502S×1, Фиксатор-засов VV-FSK152201N×1, Ответная планка VV-SK200501N×2, Микролифт VV-ZSK301403×1, Пе', 'ok', 'Каталог VITRUV', 609, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'C20-NPS' AND opening = 'turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'C20-NP — Поворотное (внутрь) окно, 2 точки запирания с одной стороны', 'VITRUV', 'C20-NP', 'turn', NULL, NULL, NULL, 0, 0, 'по каталогу VITRUV, стр. 27-28; состав: Ручка VV-ZS180070N×1, Основная тяга (привод) VV-CDG552006×1, Алюминиевая тяга с цапфой C20×2, Ответная планка VV-SK200501N×2, Петля VV-JL302731N×2, Фрикционный ', 'ok', 'Каталог VITRUV', 610, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'C20-NP' AND opening = 'turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'C20-NPBS — Поворотное (внутрь) окно, двусторонняя тяга, 2 точки запирания с одной стороны', 'VITRUV', 'C20-NPBS', 'turn', NULL, NULL, NULL, 0, 0, 'по каталогу VITRUV, стр. 31-32; состав: Ручка VV-ZS900053aN×1, Двусторонняя тяга (привод) VV-CDG621502S×1, Боковая тяга VV-CDG531104B×2, Ответная планка VV-SK200502Z×2, Петля VV-JL763335N×2, Фрикционн', 'ok', 'Каталог VITRUV', 611, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'C20-NPBS' AND opening = 'turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'C20-DK — Двустворчатое поворотное окно с ложным импостом (штульп)', 'VITRUV', 'C20-DK', 'turn', NULL, NULL, NULL, 0, 0, 'по каталогу VITRUV, стр. ??6 (placeholder printed; TOC says 35); состав: Ручка VV-ZS900053aN×1, Двусторонняя тяга (привод) VV-CDG621502S×1, Шпингалет (одиночный засов) VV-CX020101N×2, Ответная планка ', 'ok', 'Каталог VITRUV', 612, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'C20-DK' AND opening = 'turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'C-groove Hopper (ND) — Откидное внутрь (фрамуга) окно под C-паз, до 50 кг', 'VITRUV', 'C-groove Hopper (ND)', 'tilt', NULL, NULL, NULL, 0, 0, 'по каталогу VITRUV, стр. ??0 (placeholder printed; TOC says 39); состав: Ручка VV-ZS180070N×1, Основная тяга (привод) VV-CDG552006×1, Боковая тяга VV-CDG531104B×2, Ответная планка VV-SK200502N×2, Фрик', 'ok', 'Каталог VITRUV', 613, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'C-groove Hopper (ND)' AND opening = 'tilt');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'C20-WP400 — Створчатое окно наружу, 2 точки запирания с одной стороны', 'VITRUV', 'C20-WP400', 'turn', NULL, NULL, NULL, 0, 0, 'по каталогу VITRUV, стр. ??4 (placeholder printed; TOC says 43); состав: Ручка VV-ZS180073W×1, Тяга (привод) VV-CDG402001C×1, Ответная планка VV-SK200502N×2, Фрикционный блок VV-MCK401401×1, Микролифт', 'ok', 'Каталог VITRUV', 614, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'C20-WP400' AND opening = 'turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'C20-KWP400 — Створчатое окно наружу, быстрый монтаж, 2 точки запирания с одной стороны', 'VITRUV', 'C20-KWP400', 'turn', NULL, NULL, NULL, 0, 0, 'по каталогу VITRUV, стр. ??6 (placeholder printed; TOC says 45); состав: Ручка VV-ZS180071W×1, Тяга (привод) VV-CDG201508K×1, Регулируемая ответная планка VV-SK180502J×2, Фрикционный блок VV-MCK401403', 'ok', 'Каталог VITRUV', 615, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'C20-KWP400' AND opening = 'turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'WP400 — Створчатое окно наружу, профиль без паза (беспазовая фурнитура)', 'VITRUV', 'WP400', 'turn', NULL, NULL, NULL, 0, 0, 'по каталогу VITRUV, стр. ??0 (placeholder printed; TOC says 49); состав: Ручка VV-ZK180073W×1, Тяга (привод) VV-CDG401605×1, Ответная планка VV-SK402601×2, Фрикционные ножницы VV-HC221618P×2', 'ok', 'Каталог VITRUV', 616, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'WP400' AND opening = 'turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'WP300 — Створчатое окно наружу, профиль без паза', 'VITRUV', 'WP300', 'turn', NULL, NULL, NULL, 0, 0, 'по каталогу VITRUV, стр. ??2 (placeholder printed; TOC says 51); состав: Ручка VV-ZS180020W×1, Привод (редуктор) VV-CDQ101801D×1, Ответная планка VV-SK402601×2, Беспазовая тяга VV-CDG401605×2, Фрикцио', 'ok', 'Каталог VITRUV', 617, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'WP300' AND opening = 'turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'PM — Одностворчатая распашная дверь (обычный профиль 50/55)', 'VITRUV', 'PM', 'door', NULL, NULL, NULL, 0, 0, 'по каталогу VITRUV, стр. ??2 (placeholder printed; TOC says 61); состав: Дверная ручка (гарнитур) VV-ZS853004M×1, Дверной замок VV-MS000002M×1, Ответная планка на раму VV-MB000002×1, Дверная петля VV-', 'ok', 'Каталог VITRUV', 618, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'PM' AND opening = 'door');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'DM — Двустворчатая распашная дверь (обычный профиль 50/55)', 'VITRUV', 'DM', 'door', NULL, NULL, NULL, 0, 0, 'по каталогу VITRUV, стр. ??4 (placeholder printed; TOC says 63); состав: Дверная ручка (гарнитур) VV-ZS106304M×1, Дверной замок VV-MS000002M×1, Шпингалет (засов) пассивной створки VV-CX200801S×2, Отве', 'ok', 'Каталог VITRUV', 619, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'DM' AND opening = 'door');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'C20-DM — Двустворчатая распашная дверь со штульпом и шпингалетами', 'VITRUV', 'C20-DM', 'door', NULL, NULL, NULL, 0, 0, 'по каталогу VITRUV, стр. ??6 (placeholder printed; TOC says 65); состав: Дверная ручка (гарнитур) VV-ZS106304M×1, Дверной замок (многозапорный) VV-MS852801M×1, Ответная планка на раму VV-KMB160201×1, ', 'ok', 'Каталог VITRUV', 620, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'C20-DM' AND opening = 'door');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'UNPD-350-600 — Поворотно-откидное окно (U-паз, ПВХ), многоточечный замок по нескольким сторонам, вариант 01, до 130 кг', 'VITRUV', 'UNPD-350-600', 'tilt_turn', NULL, NULL, NULL, 0, 0, 'высота створки 650–1500, ширина 375–1000 мм; по каталогу VITRUV, стр. ??2 (placeholder printed; TOC says 69); состав: Ручка VV-ZS180050FG×1, Опора откидывания (соединительная тяга) VV-LJG175501N×1, Уг', 'ok', 'Каталог VITRUV', 621, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'UNPD-350-600' AND opening = 'tilt_turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'UNPD-600-800 — Поворотно-откидное окно (U-паз, ПВХ), многоточечный замок по нескольким сторонам, до 130 кг', 'VITRUV', 'UNPD-600-800', 'tilt_turn', NULL, NULL, NULL, 0, 0, 'высота створки 650–1500, ширина 375–1000 мм; по каталогу VITRUV, стр. ??2 (placeholder printed; TOC says 75); состав: Ручка VV-ZS180050FG×1, Опора откидывания (соединительная тяга) VV-LJG175501N×1, Уг', 'ok', 'Каталог VITRUV', 622, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'UNPD-600-800' AND opening = 'tilt_turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'UNPD (Al-wood) — Поворотно-откидное окно алюминий-дерево (U-паз), многоточечный замок по нескольким сторонам, до 130 кг', 'VITRUV', 'UNPD (Al-wood)', 'tilt_turn', NULL, NULL, NULL, 0, 0, 'высота створки 650–1500, ширина 375–1000 мм; по каталогу VITRUV, стр. ??2 (placeholder printed; TOC says 81); состав: Ручка VV-ZS180050FG×1, Опора откидывания (соединительная тяга) VV-LJG175501N×1, Уг', 'ok', 'Каталог VITRUV', 623, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'UNPD (Al-wood)' AND opening = 'tilt_turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'UNP — Поворотное внутрь окно, односторонний 2-точечный запор, до 130 кг', 'VITRUV', 'UNP', 'turn', NULL, NULL, NULL, 0, 0, 'высота створки 400–1600, ширина 400–900 мм; по каталогу VITRUV, стр. pdf-40; состав: Ручка VV-ZS184388N×1, Привод (редуктор) VV-CDQ756023N×1, Регулируемая ответная планка VV-SK130903J×2, Подъёмник ств', 'ok', 'Каталог VITRUV', 624, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'UNP' AND opening = 'turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'UNPV02 — Поворотное внутрь окно с щелевым микропроветриванием, 2-точечный запор, до 130 кг', 'VITRUV', 'UNPV02', 'turn', NULL, NULL, NULL, 0, 0, 'высота створки 650–2400, ширина 375–1700, одна и та же надпись на всех страницах серий U — не пределы этой серии, уточните мм; по каталогу VITRUV, стр. pdf-41; состав: Ручка VV-ZS184388N×1, Привод (ре', 'ok', 'Каталог VITRUV', 625, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'UNPV02' AND opening = 'turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'UDK — Двустворчатое окно со штульпом, поворотно-откидное, до 130 кг', 'VITRUV', 'UDK', 'tilt_turn', NULL, NULL, NULL, 0, 0, 'высота створки 650–2400, ширина 375–1700, одна и та же надпись на всех страницах серий U — не пределы этой серии, уточните мм; по каталогу VITRUV, стр. pdf-42-43; состав: Ручка VV-ZS180050FG×1, Привод', 'ok', 'Каталог VITRUV', 626, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'UDK' AND opening = 'tilt_turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'UDK — Двустворчатое окно со штульпом, две ручки, поворотное внутрь, до 130 кг', 'VITRUV', 'UDK', 'turn', NULL, NULL, NULL, 0, 0, 'высота створки 650–2400, ширина 375–1700, одна и та же надпись на всех страницах серий U — не пределы этой серии, уточните мм; по каталогу VITRUV, стр. pdf-44-45; состав: Ручка VV-ZS180050FG×1, Привод', 'ok', 'Каталог VITRUV', 627, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'UDK' AND opening = 'turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'UWP — Створка наружу, 2-точечный запор (вариант 1), до 130 кг', 'VITRUV', 'UWP', 'turn', NULL, NULL, NULL, 0, 0, 'высота створки 650–2400, ширина 375–1700, одна и та же надпись на всех страницах серий U — не пределы этой серии, уточните мм; по каталогу VITRUV, стр. pdf-46; состав: Ручка VV-ZS180019FG×1, Привод (р', 'ok', 'Каталог VITRUV', 628, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'UWP' AND opening = 'turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'UWP — Створка наружу, 2-точечный запор (вариант 2, двусторонний привод), до 130 кг', 'VITRUV', 'UWP', 'turn', NULL, NULL, NULL, 0, 0, 'высота створки 650–2400, ширина 375–1700, одна и та же надпись на всех страницах серий U — не пределы этой серии, уточните мм; по каталогу VITRUV, стр. pdf-47; состав: Ручка VV-ZS431792W×1, Привод дву', 'ok', 'Каталог VITRUV', 629, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'UWP' AND opening = 'turn');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'UTL — Раздвижное окно, до 50 кг', 'VITRUV', 'UTL', 'slide', NULL, NULL, NULL, 0, 0, 'по каталогу VITRUV, стр. pdf-49; состав: Ручка VV-ZS433066FG×1, Привод (редуктор) VV-VDQ421505N×1, Ответная планка VV-SK451310N×2, Ролик VV-HL803001T×4, Ролик VV-HL167001T×4, Противоударный блок (отбо', 'ok', 'Каталог VITRUV', 630, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'UTL' AND opening = 'slide');
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'UPM — Распашная дверь, 2-точечный замок, до 130 кг', 'VITRUV', 'UPM', 'door', NULL, NULL, NULL, 0, 0, 'высота створки 650–2400, ширина 375–1700, одна и та же надпись на всех страницах серий U — не пределы этой серии, уточните мм; по каталогу VITRUV, стр. pdf-50; состав: Дверная ручка VV-ZS450001M×1, За', 'ok', 'Каталог VITRUV', 631, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE brand = 'VITRUV' AND sku = 'UPM' AND opening = 'door');
