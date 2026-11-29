-- Версия 16: профильные системы Funke Kunststoffe (Астана) — KS Phoenix 58 и KS Helios 70.
--
-- Источники (открытые данные):
--   okna-kz.com/systems/funkegruppe-phoenix  — 58 мм, 3 камеры, СП до 32 мм, Uf 1,5, 2 контура, европаз 16,2/ось 13, 34 дБ;
--   okna-kz.com/systems/funkegruppe-kshelios — 70 мм, 5 камер, СП до 44 мм, Uf 1,3, 2 контура, европаз 16,2/ось 13, 34 дБ;
--   «Перекрытие света» у обеих: глухое 63 мм, со створкой 112 мм, импост 82 мм, импост + 2 створки 180 мм
--     → рама 63, импост 82, створка видна на 49 мм (112 − 63) → высота створки 57 мм при нахлёсте 8 мм;
--   profland.kz/armirovanie-pvh/funke — армирование Funke: артикулы, сечения, толщины, масса.
--
-- Артикулы самих профилей (рама, створка, импост, штапики) в открытом доступе не опубликованы —
-- здесь условные коды FN-…: замените на коды из прайса поставщика. Цены — ДЕМО, замените на свои.
SET NAMES utf8mb4;

INSERT INTO `pw_suppliers` (`name`,`contact`,`phone`,`email`,`notes`,`active`)
SELECT 'Funke Kunststoffe (Астана)', NULL, NULL, NULL, 'Профиль Funke KS Phoenix / KS Helios, армирование Funke', 1
WHERE NOT EXISTS (SELECT 1 FROM `pw_suppliers` WHERE `name` LIKE 'Funke%');

-- ---------- Системы ----------
INSERT INTO `pw_systems` (`code`,`name`,`kind`,`depth_mm`,`chambers`,`glass_min`,`glass_max`,`frame_h`,`sash_h`,`mullion_h`,`sash_overlap`,`glass_bite`,`glass_gap`,
  `mullion_add`,`mullion_joint`,`threshold_h`,`threshold_add`,`weld_allow`,`reinf_inset`,`max_sash_w`,`max_sash_h`,`max_sash_kg`,`r_value`,`active`,`sort`) VALUES
('FUNKE-PHOENIX','Funke KS Phoenix','window',58,3,4,32,63,57,82,8,14,0,3,'mech',20,0,3,60,1000,2000,80,0.67,1,60),
('FUNKE-HELIOS','Funke KS Helios','window',70,5,12,44,63,57,82,8,14,0,3,'mech',20,0,3,60,1200,2300,110,0.77,1,61);

-- ---------- Профиль и уплотнители (условные артикулы) ----------
INSERT INTO `pw_articles` (`system_id`,`supplier_id`,`role`,`category`,`sku`,`name`,`unit`,`price`,`waste_pct`,`glass_from`,`glass_to`,`thickness_mm`,`weight_kg_m`,`pack_qty`,`whip_len`,`note`,`active`)
SELECT s.id, (SELECT id FROM pw_suppliers WHERE name LIKE 'Funke%' LIMIT 1), x.role, NULL, x.sku, x.name, x.unit, x.price, x.waste, x.gf, x.gt, NULL, x.kg, x.pack, x.whip, x.note, 1
FROM pw_systems s JOIN (
  SELECT 'FUNKE-PHOENIX' sys, 'frame' role, 'FN-58-R' sku, 'Рама Funke KS Phoenix 58×63' name, 'м' unit, 1550 price, 8 waste, NULL gf, NULL gt, 1.15 kg, 6.5 pack, 6500 whip, 'Условный артикул — уточните по прайсу Funke' note UNION ALL
  SELECT 'FUNKE-PHOENIX','sash','FN-58-S','Створка Funke KS Phoenix 58 (видимая 49)','м',1700,8,NULL,NULL,1.2,6.5,6500,'Условный артикул — уточните по прайсу Funke' UNION ALL
  SELECT 'FUNKE-PHOENIX','mullion','FN-58-I','Импост Funke KS Phoenix 58×82','м',1950,8,NULL,NULL,1.35,6.5,6500,'Условный артикул — уточните по прайсу Funke' UNION ALL
  SELECT 'FUNKE-PHOENIX','bead','FN-58-SH24','Штапик Funke 58 (под СП 24)','м',300,10,20,26,0.17,6.5,6500,NULL UNION ALL
  SELECT 'FUNKE-PHOENIX','bead','FN-58-SH32','Штапик Funke 58 (под СП 32)','м',300,10,27,32,0.15,6.5,6500,NULL UNION ALL
  SELECT 'FUNKE-PHOENIX','bead','FN-58-SH4','Штапик Funke 58 (под одинарное стекло 4–6)','м',320,10,4,10,0.2,6.5,6500,NULL UNION ALL
  SELECT 'FUNKE-PHOENIX','seal_contour','FN-UP','Уплотнитель притвора Funke (2 контура, на тон темнее профиля)','м',130,5,NULL,NULL,NULL,300,NULL,NULL UNION ALL
  SELECT 'FUNKE-PHOENIX','seal_glass','FN-UG','Уплотнитель остекления Funke','м',85,5,NULL,NULL,NULL,300,NULL,NULL UNION ALL
  SELECT 'FUNKE-HELIOS','frame','FN-70-R','Рама Funke KS Helios 70×63','м',2150,8,NULL,NULL,1.3,6.5,6500,'Условный артикул — уточните по прайсу Funke' UNION ALL
  SELECT 'FUNKE-HELIOS','sash','FN-70-S','Створка Funke KS Helios 70 (видимая 49)','м',2350,8,NULL,NULL,1.4,6.5,6500,'Условный артикул — уточните по прайсу Funke' UNION ALL
  SELECT 'FUNKE-HELIOS','mullion','FN-70-I','Импост Funke KS Helios 70×82','м',2550,8,NULL,NULL,1.5,6.5,6500,'Условный артикул — уточните по прайсу Funke' UNION ALL
  SELECT 'FUNKE-HELIOS','bead','FN-70-SH24','Штапик Funke 70 (под СП 24)','м',360,10,20,26,0.2,6.5,6500,NULL UNION ALL
  SELECT 'FUNKE-HELIOS','bead','FN-70-SH32','Штапик Funke 70 (под СП 32)','м',360,10,27,34,0.18,6.5,6500,NULL UNION ALL
  SELECT 'FUNKE-HELIOS','bead','FN-70-SH40','Штапик Funke 70 (под СП 36–44)','м',380,10,35,44,0.16,6.5,6500,NULL UNION ALL
  SELECT 'FUNKE-HELIOS','seal_contour','FN-UP','Уплотнитель притвора Funke (2 контура, на тон темнее профиля)','м',130,5,NULL,NULL,NULL,300,NULL,NULL UNION ALL
  SELECT 'FUNKE-HELIOS','seal_glass','FN-UG','Уплотнитель остекления Funke','м',85,5,NULL,NULL,NULL,300,NULL,NULL
) x ON x.sys = s.code;

-- ---------- Армирование Funke (реальные артикулы и массы — profland.kz) ----------
-- Первое по толщине — стандартное; в конструкторе можно выбрать другое для рамы, створки и импоста.
INSERT INTO `pw_articles` (`system_id`,`supplier_id`,`role`,`category`,`sku`,`name`,`unit`,`price`,`waste_pct`,`thickness_mm`,`weight_kg_m`,`pack_qty`,`whip_len`,`note`,`active`)
SELECT s.id, (SELECT id FROM pw_suppliers WHERE name LIKE 'Funke%' LIMIT 1), x.role, 'Армирование (металл)', x.sku, x.name, 'м', x.price, 5, x.th, x.kg, 6, 6000, x.note, 1
FROM pw_systems s JOIN (
  SELECT 'FUNKE-PHOENIX' sys, 'reinf_frame' role, '81803604' sku, 'Армирование Funke 38×20×38×20, 1,5 мм (рама 58)' name, 760 price, 1.5 th, 1.14 kg, 'Серия 58/70' note UNION ALL
  SELECT 'FUNKE-PHOENIX','reinf_sash','81803203','Армирование Funke 30×20×30×20, 1,5 мм (створка 58)',680,1.5,0.96,'Серия 58/70' UNION ALL
  SELECT 'FUNKE-PHOENIX','reinf_mullion','81803604','Армирование Funke 38×20×38×20, 1,5 мм (импост 58)',760,1.5,1.14,'Серия 58/70' UNION ALL
  SELECT 'FUNKE-HELIOS','reinf_frame','81812655','Армирование Funke 40×40×40×40, 1,5 мм (рама 70)',980,1.5,1.64,'Серия 70' UNION ALL
  SELECT 'FUNKE-HELIOS','reinf_frame','81802201','Армирование Funke 32×31×32×31, 2,0 мм (рама 70, усиленное)',1050,2.0,1.71,'Серия 70' UNION ALL
  SELECT 'FUNKE-HELIOS','reinf_sash','81804207','Армирование Funke 23×31,5×25, 2,0 мм (створка 70)',820,2.0,1.10,'Серия 70' UNION ALL
  SELECT 'FUNKE-HELIOS','reinf_sash','81805200','Армирование Funke 14×32,5×30,5, 2,0 мм (створка 70, вариант)',840,2.0,1.13,'Серия 70' UNION ALL
  SELECT 'FUNKE-HELIOS','reinf_mullion','81813208','Армирование Funke 20×13×80×13×20, 1,5 мм (импост 70)',1100,1.5,1.43,'Серия 70' UNION ALL
  SELECT 'FUNKE-HELIOS','reinf_mullion','81808614','Армирование Funke 50×40×50×40, 2,0 мм (импост 70, усиленное)',1500,2.0,2.54,'Серия 70'
) x ON x.sys = s.code;
