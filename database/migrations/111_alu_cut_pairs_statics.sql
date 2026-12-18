-- 111: резка алюминия парами — своя настройка (фирмы режут по-разному; по умолчанию по одному хлысту);
-- статика по умолчанию: высота 30 м, местность «город» (IV) — только если значения ещё не меняли.
SET NAMES utf8mb4;

INSERT INTO `pw_settings` (`skey`,`value`,`label`,`grp`,`type`,`sort`)
SELECT 'cut_pairs_alu', '', 'Алюминий: резать парами (роли через запятую: frame, sash, mullion; пусто — по одному хлысту)', 'calc', 'text', 34
WHERE NOT EXISTS (SELECT 1 FROM `pw_settings` WHERE `skey` = 'cut_pairs_alu');

UPDATE `pw_settings` SET `value` = '30' WHERE `skey` = 'static_height_m' AND `value` = '10';
UPDATE `pw_settings` SET `value` = '4' WHERE `skey` = 'static_terrain' AND `value` = '3';

-- Город для статики и теплозащиты (KzClimate: температура по СП РК 2.04-01-2017, ветровой район — где известен)
INSERT INTO `pw_settings` (`skey`,`value`,`label`,`grp`,`type`,`sort`)
SELECT 'static_city', '', 'Город (Казахстан): расчётная зимняя температура и ветровой район для статики (район «По городу»)', 'calc', 'choice', 48
WHERE NOT EXISTS (SELECT 1 FROM `pw_settings` WHERE `skey` = 'static_city');
UPDATE `pw_settings` SET `sort` = 47 WHERE `skey` = 'static_wind_pa';

-- Карта обработки алюминия: типовые размеры (не из каталога системы — уточнить)
INSERT INTO `pw_settings` (`skey`,`value`,`label`,`grp`,`type`,`sort`)
SELECT * FROM (
  SELECT 'mach_drain_slot' k, '5x25' v, 'Обработка алюминия: дренажный паз, мм (ширина × длина; типовое — уточнить)' l, 'calc' g, 'text' t, 57 s UNION ALL
  SELECT 'mach_drain_edge', '100', 'Обработка алюминия: дренажный паз от края поля, мм (типовое — уточнить)', 'calc', 'number', 58 UNION ALL
  SELECT 'mach_drain_step', '600', 'Обработка алюминия: шаг дренажных пазов не больше, мм (типовое — уточнить)', 'calc', 'number', 59 UNION ALL
  SELECT 'mach_cyl_axis', '85', 'Обработка алюминия: межосевое ручка — цилиндр двери, мм (замки AL HAUSE 85 мм)', 'calc', 'number', 60
) x WHERE NOT EXISTS (SELECT 1 FROM `pw_settings` p WHERE p.`skey` = x.k);
