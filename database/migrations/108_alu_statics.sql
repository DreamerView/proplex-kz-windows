-- 108: оценка статики импостов алюминия (прогиб от ветра). Это оценка, не расчёт по нормам: момент инерции берётся
-- приближённо — как у коробки по габариту профиля со стенками заданной толщины. Давление 0 — оценка выключена.
SET NAMES utf8mb4;

INSERT INTO `pw_settings` (`skey`, `value`, `label`, `grp`, `type`, `sort`)
SELECT * FROM (
  SELECT 'static_wind_pa' k, '500' v, 'Статика алюминия (оценка): расчётное ветровое давление, Па (0 — не считать)' l, 'calc' g, 'number' t, 47 s UNION ALL
  SELECT 'static_defl_div', '200', 'Статика алюминия: допустимый прогиб импоста — пролёт, делённый на (200 → L/200)', 'calc', 'number', 48 UNION ALL
  SELECT 'static_wall_mm', '1.6', 'Статика алюминия: толщина стенки оконных и дверных профилей, мм', 'calc', 'number', 49 UNION ALL
  SELECT 'static_fac_web_mm', '2', 'Статика алюминия: фасад (стойка, ригель) — боковые стенки, мм', 'calc', 'number', 50 UNION ALL
  SELECT 'static_fac_flange_mm', '2.2', 'Статика алюминия: фасад (стойка, ригель) — передняя и задняя стенки, мм', 'calc', 'number', 51 UNION ALL
  SELECT 'static_warm_k', '0.7', 'Статика алюминия: тёплая серия — доля жёсткости (совместная работа через термомост), 0…1', 'calc', 'number', 52
) x WHERE NOT EXISTS (SELECT 1 FROM `pw_settings` p WHERE p.`skey` = x.k);
