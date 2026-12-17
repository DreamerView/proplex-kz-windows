-- 073: «Эркер» в справочнике называем «трубой с адаптером», соединитель угловой — «угловым квадратом 90°».
--   Меняется только название, и только если оно ещё прежнее, по умолчанию (фирма своё название не потеряет).
--   Цены, размеры и артикулы те же; в сохранённых заказах остаются прежние названия.
SET NAMES utf8mb4;

UPDATE `pw_articles` SET `name` = 'ПРОПЛЕКС Труба переменного угла 56/58'
 WHERE `role` = 'addon' AND `sku` = 'PR 5.056' AND `name` = 'ПРОПЛЕКС Труба эркера переменного угла 56/58';
UPDATE `pw_articles` SET `name` = 'ПРОПЛЕКС Адаптер к трубе 58'
 WHERE `role` = 'addon' AND `sku` = 'PR 5.022' AND `name` = 'ПРОПЛЕКС Переходник к трубе эркера 58';
UPDATE `pw_articles` SET `name` = 'ПРОПЛЕКС Труба переменного угла 70'
 WHERE `role` = 'addon' AND `sku` = 'PR 5.068.70' AND `name` = 'ПРОПЛЕКС Труба эркера 70';
UPDATE `pw_articles` SET `name` = 'ПРОПЛЕКС Адаптер к трубе 70'
 WHERE `role` = 'addon' AND `sku` = 'PR 5.015.70' AND `name` = 'ПРОПЛЕКС Переходник к трубе эркера 70';
UPDATE `pw_articles` SET `name` = 'ПРОПЛЕКС Соединитель угловой квадрат 90° 58'
 WHERE `role` = 'addon' AND `sku` = 'PR 5.058' AND `name` = 'ПРОПЛЕКС Соединитель угловой 90° 58';
UPDATE `pw_articles` SET `name` = 'ПРОПЛЕКС Соединитель угловой квадрат 90° 70'
 WHERE `role` = 'addon' AND `sku` = '355' AND `conn_kind` = 'corner' AND `name` = 'ПРОПЛЕКС Соединитель угловой 90° 70';

-- Общие (без бренда)
UPDATE `pw_articles` SET `name` = 'Труба с адаптером 135°'
 WHERE `role` = 'addon' AND `sku` = 'ЭРК-135' AND `name` = 'Эркерный соединитель 135°';
UPDATE `pw_articles` SET `name` = 'Поворотная труба с адаптером (90–180°)'
 WHERE `role` = 'addon' AND `sku` = 'ЭРК-ПОВ' AND `name` = 'Поворотный эркерный соединитель (90–180°)';
UPDATE `pw_articles` SET `name` = 'Соединитель угловой квадрат 90°'
 WHERE `role` = 'addon' AND `sku` = 'ЭРК-90' AND `name` = 'Эркерный соединитель 90° (угловой)';
UPDATE `pw_articles` SET `name` = 'Адаптер трубы'
 WHERE `role` = 'addon' AND `sku` = 'АД-ЭРК' AND `name` = 'Адаптер эркерного соединителя';
UPDATE `pw_articles` SET `note` = 'Ставится с двух сторон трубы в паз рамы'
 WHERE `role` = 'addon' AND `sku` = 'АД-ЭРК' AND `note` = 'Ставится с двух сторон эркера/угла в паз рамы';
