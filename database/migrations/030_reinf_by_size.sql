-- Версия 32: армирование — одна таблица «сечение (по размеру) × профили».
--   Одинаковые сечения (форма + стороны) разных брендов сливаются в одно: артикул — у первой строки, списки «подходит» объединяются.
--   Армирование в системах дальше заполняется само по галочкам таблицы (ReinfCatalog::syncSystems).
--   Толщина по умолчанию: рама и створка — 1,5 мм, импост — 2,0 мм (в конструкторе можно выбрать другую).
SET NAMES utf8mb4;

-- Ключ размера: форма + стороны без пробелов, запятая вместо точки
DROP TEMPORARY TABLE IF EXISTS t_sz;
CREATE TEMPORARY TABLE t_sz AS
SELECT id, shape, REPLACE(REPLACE(REPLACE(dims, ' ', ''), '.', ','), 'x', '×') dk, thickness_mm, code, fit_profiles, active
FROM pw_reinf_catalog WHERE shape IS NOT NULL AND dims IS NOT NULL AND dims <> '';

-- Главная строка размера (первая) и её артикул
DROP TEMPORARY TABLE IF EXISTS t_head;
CREATE TEMPORARY TABLE t_head AS
SELECT s.shape, s.dk, MIN(s.id) head_id FROM t_sz s GROUP BY s.shape, s.dk;
DROP TEMPORARY TABLE IF EXISTS t_head2;
CREATE TEMPORARY TABLE t_head2 AS SELECT h.shape, h.dk, h.head_id, c.code head_code FROM t_head h JOIN pw_reinf_catalog c ON c.id = h.head_id;

-- Объединённый список «подходит» по размеру
DROP TEMPORARY TABLE IF EXISTS t_fit;
CREATE TEMPORARY TABLE t_fit AS
SELECT j.shape, j.dk, GROUP_CONCAT(DISTINCT j.v ORDER BY j.v + 0) ids
FROM (SELECT s.shape, s.dk, SUBSTRING_INDEX(SUBSTRING_INDEX(s.fit_profiles, ',', k.n), ',', -1) v
      FROM t_sz s JOIN (SELECT d1.d + 10 * d2.d + 100 * d3.d + 1 n FROM (SELECT 0 d UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9) d1 CROSS JOIN (SELECT 0 d UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9) d2 CROSS JOIN (SELECT 0 d UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9) d3) k ON k.n <= 1 + LENGTH(s.fit_profiles) - LENGTH(REPLACE(s.fit_profiles, ',', ''))
      WHERE s.fit_profiles IS NOT NULL AND s.fit_profiles <> '') j
WHERE j.v <> ''
GROUP BY j.shape, j.dk;

-- Одна строка на размер × толщину: оставляем первую, остальные — на неё
DROP TEMPORARY TABLE IF EXISTS t_grp;
CREATE TEMPORARY TABLE t_grp AS SELECT shape, dk, thickness_mm, MIN(id) keep_id FROM t_sz GROUP BY shape, dk, thickness_mm;
DROP TEMPORARY TABLE IF EXISTS t_keep;
CREATE TEMPORARY TABLE t_keep AS
SELECT s.id, k.keep_id FROM t_sz s
JOIN t_grp k ON k.shape = s.shape AND k.dk = s.dk AND k.thickness_mm <=> s.thickness_mm;

UPDATE pw_reinf_catalog c
JOIN (SELECT k.keep_id, MAX(s.active) act FROM t_keep k JOIN t_sz s ON s.id = k.id GROUP BY k.keep_id) a ON a.keep_id = c.id
SET c.active = a.act;
UPDATE pw_articles a JOIN t_keep k ON k.id = a.reinf_cat_id AND k.keep_id <> k.id SET a.reinf_cat_id = k.keep_id;
DELETE c FROM pw_reinf_catalog c JOIN t_keep k ON k.id = c.id AND k.keep_id <> k.id;

-- Общий артикул и список «подходит» для всех толщин размера; стороны — в едином виде
UPDATE pw_reinf_catalog c
JOIN t_head2 h ON h.shape = c.shape AND h.dk = REPLACE(REPLACE(REPLACE(c.dims, ' ', ''), '.', ','), 'x', '×')
LEFT JOIN t_fit f ON f.shape = h.shape AND f.dk = h.dk
SET c.code = h.head_code, c.dims = h.dk, c.fit_profiles = f.ids;

-- Толщина по умолчанию для роли
INSERT INTO pw_settings (skey, value, label, grp, type, sort) VALUES
('reinf_t_frame', '1.5', 'Армирование рамы: толщина стенки по умолчанию, мм', 'calc', 'number', 49),
('reinf_t_sash', '1.5', 'Армирование створки: толщина стенки по умолчанию, мм', 'calc', 'number', 50),
('reinf_t_mullion', '2.0', 'Армирование импоста: толщина стенки по умолчанию, мм', 'calc', 'number', 51)
ON DUPLICATE KEY UPDATE skey = skey;

DROP TEMPORARY TABLE IF EXISTS t_sz, t_head, t_head2, t_fit, t_grp, t_keep;

-- Демо-сечения (придуманы для первых версий) — без «артикула», только размер
UPDATE pw_reinf_catalog
SET code = CONCAT(CASE shape WHEN 'U' THEN 'П' WHEN 'box' THEN 'Тр' WHEN 'C' THEN 'С' WHEN 'L' THEN 'Уг' ELSE shape END, ' ', dims)
WHERE code LIKE 'АР-%' OR code REGEXP '-A[RSI]$';
UPDATE pw_articles a JOIN pw_reinf_catalog c ON c.id = a.reinf_cat_id
SET a.sku = c.sku, a.name = CONCAT(c.code, ' · ', REPLACE(FORMAT(c.thickness_mm, 1), '.', ','), ' мм')
WHERE c.code REGEXP '^(П|Тр|С|Уг) ';
