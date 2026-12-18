-- 094: подтверждённость данных профильной системы и артикула (этап 0 плана docs/АЛЮМИНИЙ-ПЛАН.md).
-- Значение по умолчанию «ok» — у существующих систем и артикулов ничего не меняется, расчёт прежний.
--   data_status — ok (данные подтверждены поставщиком / каталогом) или est (ориентир: значения поставлены типовыми,
--                 в расчёте изделия показывается предупреждение);
--   data_source — откуда данные: каталог, редакция, страница;
--   data_note   — у системы: что именно не подтверждено (нахлёсты, вычеты, цены…).
SET NAMES utf8mb4;

ALTER TABLE pw_systems ADD COLUMN data_status VARCHAR(8) NOT NULL DEFAULT 'ok' COMMENT 'Подтверждённость данных: ok, est (ориентир)' AFTER material;
ALTER TABLE pw_systems ADD COLUMN data_source VARCHAR(255) NULL COMMENT 'Источник данных: каталог, редакция' AFTER data_status;
ALTER TABLE pw_systems ADD COLUMN data_note VARCHAR(500) NULL COMMENT 'Что не подтверждено' AFTER data_source;
ALTER TABLE pw_articles ADD COLUMN data_status VARCHAR(8) NOT NULL DEFAULT 'ok' COMMENT 'Подтверждённость данных: ok, est (ориентир)' AFTER note;
ALTER TABLE pw_articles ADD COLUMN data_source VARCHAR(255) NULL COMMENT 'Источник данных: каталог, страница' AFTER data_status;
