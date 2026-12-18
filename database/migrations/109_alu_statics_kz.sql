-- 109: оценка статики — ветер по районам Казахстана (НТП РК 01-01-3.1 (4.1)-2017 к СП РК EN 1991-1-4): ветровой район,
-- тип местности и высота установки дают пиковое давление; «вручную» (как было) — давление из static_wind_pa.
SET NAMES utf8mb4;

UPDATE `pw_settings` SET `label` = 'Статика алюминия (оценка): давление ветра вручную, Па (0 — не считать; работает, если район «Вручную»)' WHERE `skey` = 'static_wind_pa';

INSERT INTO `pw_settings` (`skey`, `value`, `label`, `grp`, `type`, `sort`)
SELECT * FROM (
  SELECT 'static_wind_zone' k, 'manual' v, 'Статика алюминия: ветровой район Казахстана (по карте НТП РК 01-01-3.1 (4.1)-2017)' l, 'calc' g, 'choice' t, 48 s UNION ALL
  SELECT 'static_terrain', '3', 'Статика алюминия: тип местности вокруг здания', 'calc', 'choice', 49 UNION ALL
  SELECT 'static_height_m', '10', 'Статика алюминия: высота установки изделия над землёй, м (этаж × 3 м)', 'calc', 'number', 50 UNION ALL
  SELECT 'static_cp', '1', 'Статика алюминия: аэродинамический коэффициент (1 — середина стены; у углов здания до 1,4)', 'calc', 'number', 51
) x WHERE NOT EXISTS (SELECT 1 FROM `pw_settings` p WHERE p.`skey` = x.k);

-- Порядок строк статики в «Настройки → Расчёт»: давление, район, местность, высота, коэффициент, допуск, стенки
UPDATE `pw_settings` SET `sort` = CASE `skey`
  WHEN 'static_wind_pa' THEN 47 WHEN 'static_wind_zone' THEN 48 WHEN 'static_terrain' THEN 49 WHEN 'static_height_m' THEN 50 WHEN 'static_cp' THEN 51
  WHEN 'static_defl_div' THEN 52 WHEN 'static_wall_mm' THEN 53 WHEN 'static_fac_web_mm' THEN 54 WHEN 'static_fac_flange_mm' THEN 55 WHEN 'static_warm_k' THEN 56 ELSE `sort` END
WHERE `skey` LIKE 'static\_%';
