-- Версия 21: иерархия профиля «бренд → система» и новые бренды: REHAU, VEKA, Exprof, ARtec.
--
-- Открытые данные (сайты производителей и дилеров): монтажная глубина, число камер, диапазон стеклопакета,
-- сопротивление теплопередаче R₀. Например: REHAU Blitz New — 60 мм, 3 камеры, СП до 32, «рама + створка» 105 мм;
-- VEKA WHS 72 — 72 мм, 5 камер, СП 24–44; ARtec Effectiv — 70 мм, 5 камер, СП до 42, R₀ 0,77; ARtec Extratherm — СП до 40;
-- Exprof Practica 58 — 3 камеры, Profecta 70 — 5 камер, Experta 70 — 6 камер.
--
-- Высоты рамы, створки и импоста в открытом доступе почти не публикуются (каталоги VEKA — в нечитаемых PDF),
-- поэтому геометрия — ОРИЕНТИРОВОЧНАЯ: «рама + створка» 105–120 мм по классу системы, нахлёст 8 мм.
-- Артикулы профилей — условные (бренд-система-роль), цены — ДЕМО. Замените по каталогу и прайсу поставщика.
SET NAMES utf8mb4;

ALTER TABLE `pw_systems` ADD COLUMN `brand` VARCHAR(40) NULL AFTER `code`;
UPDATE `pw_systems` SET `brand` = 'ПРОПЛЕКС' WHERE `brand` IS NULL AND (`code` IN ('OPTIMA','BASIS','COMFORT','HIT','PREMIUM') OR `code` LIKE 'OUTDOOR%');
UPDATE `pw_systems` SET `brand` = 'Funke' WHERE `brand` IS NULL AND `code` LIKE 'FUNKE%';
UPDATE `pw_systems` SET `brand` = 'Прочие' WHERE `brand` IS NULL;

INSERT INTO `pw_suppliers` (`name`,`contact`,`phone`,`email`,`notes`,`active`)
SELECT x.n, NULL, NULL, NULL, x.note, 1 FROM (
  SELECT 'REHAU' n, 'Профиль REHAU (дистрибьютор)' note UNION ALL
  SELECT 'VEKA', 'Профиль VEKA (дистрибьютор)' UNION ALL
  SELECT 'Exprof', 'Профиль Exprof (дистрибьютор)' UNION ALL
  SELECT 'ARtec', 'Профиль ARtec (дистрибьютор)'
) x WHERE NOT EXISTS (SELECT 1 FROM `pw_suppliers` s WHERE s.name = x.n);

-- ---------- Системы ----------
-- frame_h + (sash_h − 8) = «рама + створка»
INSERT INTO `pw_systems` (`code`,`brand`,`name`,`kind`,`depth_mm`,`chambers`,`glass_min`,`glass_max`,`frame_h`,`sash_h`,`mullion_h`,`sash_overlap`,`glass_bite`,`glass_gap`,
  `mullion_add`,`mullion_joint`,`threshold_h`,`threshold_add`,`weld_allow`,`reinf_inset`,`max_sash_w`,`max_sash_h`,`max_sash_kg`,`r_value`,`active`,`sort`) VALUES
('REHAU-BLITZ',    'REHAU', 'REHAU Blitz New',        'window', 60, 3,  4, 32, 63, 50, 82, 8, 14, 0, 3, 'mech', 20, 0, 3, 60, 1000, 2000,  80, 0.66, 1, 100),
('REHAU-DELIGHT',  'REHAU', 'REHAU Delight-Design',   'window', 70, 5, 24, 40, 63, 57, 82, 8, 14, 0, 3, 'mech', 20, 0, 3, 60, 1200, 2300, 100, 0.79, 1, 101),
('REHAU-GRAZIO',   'REHAU', 'REHAU Grazio',           'window', 70, 5, 24, 40, 66, 57, 84, 8, 14, 0, 3, 'mech', 20, 0, 3, 60, 1200, 2300, 100, 0.80, 1, 102),
('REHAU-BRILLANT', 'REHAU', 'REHAU Brillant-Design',  'window', 70, 5, 24, 41, 68, 60, 88, 8, 15, 0, 3, 'mech', 20, 0, 3, 60, 1300, 2400, 130, 0.79, 1, 103),
('VEKA-EUROLINE',  'VEKA',  'VEKA Euroline',          'window', 58, 3,  4, 32, 64, 60, 84, 8, 14, 0, 3, 'mech', 20, 0, 3, 60, 1000, 2000,  80, 0.67, 1, 110),
('VEKA-WHS60',     'VEKA',  'VEKA WHS 60',            'window', 60, 4,  4, 32, 64, 60, 84, 8, 14, 0, 3, 'mech', 20, 0, 3, 60, 1100, 2100,  90, 0.69, 1, 111),
('VEKA-SOFTLINE',  'VEKA',  'VEKA Softline 70',       'window', 70, 5, 24, 42, 64, 60, 84, 8, 15, 0, 3, 'mech', 20, 0, 3, 60, 1200, 2300, 110, 0.78, 1, 112),
('VEKA-WHS72',     'VEKA',  'VEKA WHS 72',            'window', 72, 5, 24, 44, 64, 60, 84, 8, 15, 0, 3, 'mech', 20, 0, 3, 60, 1200, 2300, 110, 0.80, 1, 113),
('VEKA-SL82',      'VEKA',  'VEKA Softline 82',       'window', 82, 7, 24, 52, 68, 60, 88, 8, 16, 0, 3, 'mech', 20, 0, 3, 60, 1300, 2400, 130, 1.05, 1, 114),
('EXPROF-PRACTICA','Exprof','Exprof Practica 58',     'window', 58, 3,  4, 32, 63, 57, 82, 8, 14, 0, 3, 'mech', 20, 0, 3, 60, 1000, 2000,  80, 0.64, 1, 120),
('EXPROF-PROFECTA','Exprof','Exprof Profecta 70',     'window', 70, 5, 24, 42, 63, 57, 82, 8, 14, 0, 3, 'mech', 20, 0, 3, 60, 1200, 2300, 100, 0.78, 1, 121),
('EXPROF-EXPERTA', 'Exprof','Exprof Experta 70',      'window', 70, 6, 24, 42, 63, 57, 82, 8, 14, 0, 3, 'mech', 20, 0, 3, 60, 1200, 2300, 110, 0.84, 1, 122),
('ARTEC-CLASSIC',  'ARtec', 'ARtec Classic 60',       'window', 60, 3,  4, 32, 63, 57, 82, 8, 14, 0, 3, 'mech', 20, 0, 3, 60, 1000, 2000,  80, 0.66, 1, 130),
('ARTEC-EVOLUTION','ARtec', 'ARtec Evolution 60',     'window', 60, 3,  4, 32, 63, 57, 82, 8, 14, 0, 3, 'mech', 20, 0, 3, 60, 1100, 2100,  90, 0.68, 1, 131),
('ARTEC-EFFECTIV', 'ARtec', 'ARtec Effectiv 70',      'window', 70, 5, 24, 42, 63, 57, 82, 8, 14, 0, 3, 'mech', 20, 0, 3, 60, 1200, 2300, 100, 0.77, 1, 132),
('ARTEC-EXTRATHERM','ARtec','ARtec Extratherm 70',    'window', 70, 5, 24, 40, 63, 57, 82, 8, 14, 0, 3, 'mech', 20, 0, 3, 60, 1200, 2300, 100, 0.80, 1, 133);

-- ---------- Профиль, штапики, уплотнители, армирование (условные артикулы, демо-цены) ----------
-- Цена = базовая цена роли × коэффициент класса системы (по глубине и бренду)
INSERT INTO `pw_articles` (`system_id`,`supplier_id`,`role`,`category`,`sku`,`name`,`unit`,`price`,`waste_pct`,`glass_from`,`glass_to`,`thickness_mm`,`weight_kg_m`,`pack_qty`,`whip_len`,`note`,`active`)
SELECT s.id, (SELECT id FROM pw_suppliers WHERE name = s.brand LIMIT 1), r.role, r.cat,
  CONCAT(REPLACE(s.code, '-', ''), '-', r.suf), CONCAT(r.title, ' ', s.name, r.tail), 'м',
  ROUND(r.price * (CASE WHEN s.depth_mm >= 80 THEN 1.55 WHEN s.depth_mm >= 70 THEN 1.3 ELSE 1 END)
    * (CASE s.brand WHEN 'REHAU' THEN 1.25 WHEN 'VEKA' THEN 1.2 WHEN 'ARtec' THEN 1.05 ELSE 1 END), -1),
  r.waste, r.gf, r.gt, r.th, r.kg, r.pack, r.whip,
  CASE WHEN r.cat IS NULL THEN 'Условный артикул — замените по каталогу производителя' ELSE 'Условный артикул армирования' END, 1
FROM pw_systems s
JOIN (
  SELECT 'frame' role, NULL cat, 'R' suf, 'Рама' title, '' tail, 1500 price, 8 waste, NULL gf, NULL gt, NULL th, 1.2 kg, 6.5 pack, 6500 whip UNION ALL
  SELECT 'sash', NULL, 'S', 'Створка', '', 1650, 8, NULL, NULL, NULL, 1.25, 6.5, 6500 UNION ALL
  SELECT 'mullion', NULL, 'I', 'Импост', '', 1900, 8, NULL, NULL, NULL, 1.4, 6.5, 6500 UNION ALL
  SELECT 'bead', NULL, 'SH4', 'Штапик', ' (одинарное стекло 4–10)', 300, 10, 4, 10, NULL, 0.2, 6.5, 6500 UNION ALL
  SELECT 'bead', NULL, 'SH24', 'Штапик', ' (СП 24)', 300, 10, 20, 26, NULL, 0.17, 6.5, 6500 UNION ALL
  SELECT 'bead', NULL, 'SH32', 'Штапик', ' (СП 32)', 300, 10, 27, 34, NULL, 0.15, 6.5, 6500 UNION ALL
  SELECT 'bead', NULL, 'SH40', 'Штапик', ' (СП 36–44)', 320, 10, 35, 44, NULL, 0.14, 6.5, 6500 UNION ALL
  SELECT 'bead', NULL, 'SH52', 'Штапик', ' (СП 46–52)', 340, 10, 45, 52, NULL, 0.13, 6.5, 6500 UNION ALL
  SELECT 'seal_contour', NULL, 'UP', 'Уплотнитель притвора', '', 130, 5, NULL, NULL, NULL, NULL, 300, NULL UNION ALL
  SELECT 'seal_glass', NULL, 'UG', 'Уплотнитель остекления', '', 85, 5, NULL, NULL, NULL, NULL, 300, NULL UNION ALL
  SELECT 'reinf_frame', 'Армирование (металл)', 'AR', 'Армирование рамы', ', 1,5 мм', 720, 5, NULL, NULL, 1.5, 1.15, 6, 6000 UNION ALL
  SELECT 'reinf_sash', 'Армирование (металл)', 'AS', 'Армирование створки', ', 1,5 мм', 650, 5, NULL, NULL, 1.5, 0.95, 6, 6000 UNION ALL
  SELECT 'reinf_mullion', 'Армирование (металл)', 'AI', 'Армирование импоста', ', 1,5 мм', 760, 5, NULL, NULL, 1.5, 1.2, 6, 6000
) r ON (r.gf IS NULL OR (r.gf <= s.glass_max AND r.gt >= s.glass_min))
WHERE s.brand IN ('REHAU','VEKA','Exprof','ARtec')
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id);
