-- 112: карта обработки алюминия — типовые размеры (не из каталога системы — уточнить).
SET NAMES utf8mb4;

INSERT INTO `pw_settings` (`skey`,`value`,`label`,`grp`,`type`,`sort`)
SELECT * FROM (
  SELECT 'mach_drain_slot' k, '5x25' v, 'Обработка алюминия: дренажный паз, мм (ширина × длина; типовое — уточнить)' l, 'calc' g, 'text' t, 57 s UNION ALL
  SELECT 'mach_drain_edge', '100', 'Обработка алюминия: дренажный паз от края поля, мм (типовое — уточнить)', 'calc', 'number', 58 UNION ALL
  SELECT 'mach_drain_step', '600', 'Обработка алюминия: шаг дренажных пазов не больше, мм (типовое — уточнить)', 'calc', 'number', 59 UNION ALL
  SELECT 'mach_cyl_axis', '85', 'Обработка алюминия: межосевое ручка — цилиндр двери, мм (замки AL HAUSE 85 мм)', 'calc', 'number', 60
) x WHERE NOT EXISTS (SELECT 1 FROM `pw_settings` p WHERE p.`skey` = x.k);
