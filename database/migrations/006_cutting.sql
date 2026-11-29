-- Версия 6: раскрой и оптимизация заказов — деловой остаток.
SET NAMES utf8mb4;

INSERT INTO `pw_settings` (`skey`,`value`,`label`,`grp`,`type`,`sort`) VALUES
('remnant_min','500','Раскрой: деловой остаток от, мм (короче — в отход)','calc','number',43);
