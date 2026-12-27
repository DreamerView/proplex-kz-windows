-- 215: комплекты VITRUV и ручки AL HAUSE — условно 18 000 тенге, стекло — 11 500 тенге за м² (решение владельца от 28.12.2026).
-- Это прежние временные цены программы. Меняется только условная цена 500, которую поставила миграция 214. Другие цены остаются.
SET NAMES utf8mb4;

UPDATE `pw_hw_kits` SET `price` = 18000 WHERE `price` = 500 AND `brand` IN ('VITRUV', 'AL HAUSE');

UPDATE `pw_glass` SET `price_m2` = 11500 WHERE `price_m2` = 500 AND `kind` = 'glass' AND COALESCE(`igu_own`, 0) = 0;
