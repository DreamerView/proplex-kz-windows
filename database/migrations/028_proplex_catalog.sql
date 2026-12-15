-- Версия 30: армирование и доборы ПРОПЛЕКС по техническому каталогу «Каталог оконных систем ПРОПЛЕКС» (2024, proplex.ru).
--   Армирующий профиль (стр. 19) и комбинации (стр. 22–39):
--     58 мм (Optima, Basis) и 70 мм (Comfort, HIT, Premium): рама и створка — 207 (П 23×31,5×25), импост — 203 (труба 30×20);
--     OUT-DOOR: рама PR 1.071 — 200 (основной) или 201 (второй вариант), створка PR 2.116 / PR 2.096 — 200, импост — 203.
--   Демо-армирование «АР-…» (придумано для первых версий программы) выключается и больше ни к чему не «подходит».
--   Доборы (стр. 14–18): привязаны к бренду и монтажной глубине (fit_brand / fit_depth) — в конструкторе видны только для подходящих систем.
--   Цены доборов не указаны в каталоге — 0, задайте свои закупочные.
SET NAMES utf8mb4;

-- ---------- Армирование: к каким профилям подходит ----------
-- 207 — рамы и створки оконных систем ПРОПЛЕКС
UPDATE pw_reinf_catalog c
JOIN (SELECT GROUP_CONCAT(p.id ORDER BY p.id) ids FROM pw_articles p JOIN pw_systems s ON s.id = p.system_id
      WHERE s.brand = 'ПРОПЛЕКС' AND s.kind = 'window' AND p.role IN ('frame', 'sash')) x
SET c.fit_profiles = TRIM(BOTH ',' FROM CONCAT_WS(',', NULLIF(c.fit_profiles, ''), x.ids))
WHERE c.code = '207';

-- 203 — импосты всех систем ПРОПЛЕКС
UPDATE pw_reinf_catalog c
JOIN (SELECT GROUP_CONCAT(p.id ORDER BY p.id) ids FROM pw_articles p JOIN pw_systems s ON s.id = p.system_id
      WHERE s.brand = 'ПРОПЛЕКС' AND p.role = 'mullion') x
SET c.fit_profiles = TRIM(BOTH ',' FROM CONCAT_WS(',', NULLIF(c.fit_profiles, ''), x.ids))
WHERE c.code = '203';

-- 200 — рама и створка дверей ПРОПЛЕКС OUT-DOOR
UPDATE pw_reinf_catalog c
JOIN (SELECT GROUP_CONCAT(p.id ORDER BY p.id) ids FROM pw_articles p JOIN pw_systems s ON s.id = p.system_id
      WHERE s.brand = 'ПРОПЛЕКС' AND s.kind = 'door' AND p.role IN ('frame', 'sash')) x
SET c.fit_profiles = TRIM(BOTH ',' FROM CONCAT_WS(',', NULLIF(c.fit_profiles, ''), x.ids))
WHERE c.code = '200';

-- 201 — рама дверей ПРОПЛЕКС OUT-DOOR (второй вариант)
UPDATE pw_reinf_catalog c
JOIN (SELECT GROUP_CONCAT(p.id ORDER BY p.id) ids FROM pw_articles p JOIN pw_systems s ON s.id = p.system_id
      WHERE s.brand = 'ПРОПЛЕКС' AND s.kind = 'door' AND p.role = 'frame') x
SET c.fit_profiles = TRIM(BOTH ',' FROM CONCAT_WS(',', NULLIF(c.fit_profiles, ''), x.ids))
WHERE c.code = '201';

-- Убрать повторы в списках
UPDATE pw_reinf_catalog c
JOIN (SELECT r.id, GROUP_CONCAT(DISTINCT j.v ORDER BY j.v + 0) ids
      FROM pw_reinf_catalog r
      JOIN (SELECT r0.id, SUBSTRING_INDEX(SUBSTRING_INDEX(r0.fit_profiles, ',', k.n), ',', -1) v FROM pw_reinf_catalog r0 JOIN (SELECT d1.d + 10 * d2.d + 100 * d3.d + 1 n FROM (SELECT 0 d UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9) d1 CROSS JOIN (SELECT 0 d UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9) d2 CROSS JOIN (SELECT 0 d UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9) d3) k
        ON k.n <= 1 + LENGTH(r0.fit_profiles) - LENGTH(REPLACE(r0.fit_profiles, ',', ''))) j ON j.id = r.id
      WHERE r.code IN ('200', '201', '203', '207') AND r.fit_profiles IS NOT NULL
      GROUP BY r.id) x ON x.id = c.id
SET c.fit_profiles = x.ids;

-- ---------- Демо-армирование «АР-…» — выключить ----------
UPDATE pw_reinf_catalog SET fit_profiles = NULL, active = 0 WHERE code LIKE 'АР-%';
UPDATE pw_articles SET active = 0, fit_ids = NULL WHERE role LIKE 'reinf\_%' AND sku LIKE 'АР-%';

-- ---------- Армирование в системах ПРОПЛЕКС: всё подходящее по каталогу, со всеми толщинами ----------
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, waste_pct, thickness_mm, shape, dims,
                         weight_kg_m, whip_len, fit_ids, reinf_cat_id, pack_qty, active)
SELECT p.system_id, c.supplier_id, CONCAT('reinf_', p.role), 'Армирование (металл)', c.sku,
       CONCAT(c.code, ' · ', CASE c.shape WHEN 'U' THEN 'П' WHEN 'box' THEN 'труба' WHEN 'C' THEN 'С' WHEN 'L' THEN 'уголок' ELSE '' END,
              ' ', c.dims, ' · ', REPLACE(FORMAT(c.thickness_mm, 1), '.', ','), ' мм'),
       'м', c.price, 5, c.thickness_mm, c.shape, c.dims, c.weight_kg_m, c.whip_len, c.fit_profiles, c.id, 6, 1
FROM pw_articles p
JOIN pw_systems s ON s.id = p.system_id AND s.brand = 'ПРОПЛЕКС'
JOIN pw_reinf_catalog c ON c.active = 1 AND FIND_IN_SET(p.id, c.fit_profiles)
WHERE p.role IN ('frame', 'sash', 'mullion') AND p.active = 1
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = p.system_id AND a.role = CONCAT('reinf_', p.role) AND a.reinf_cat_id = c.id AND a.active = 1)
ORDER BY p.system_id, p.role, c.code, c.thickness_mm;

-- Повторы одного и того же сечения в системе (остались после перевыбора толщин) — удалить, если не выбраны ни в одном расчёте
DELETE a FROM pw_articles a
JOIN pw_articles b ON b.system_id = a.system_id AND b.role = a.role AND b.reinf_cat_id = a.reinf_cat_id AND b.id < a.id AND b.active = 1
WHERE a.role LIKE 'reinf\_%' AND a.reinf_cat_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM pw_calculations k WHERE JSON_CONTAINS(JSON_EXTRACT(k.construction, '$.reinf.*'), CAST(a.id AS CHAR)));

-- ---------- Доборы: к какому бренду и глубине профиля подходят ----------
ALTER TABLE pw_articles
  ADD COLUMN fit_brand VARCHAR(60) NULL AFTER fit_ids,
  ADD COLUMN fit_depth SMALLINT NULL AFTER fit_brand;

INSERT INTO pw_articles (system_id, role, category, sku, name, unit, price, waste_pct, addon_size, conn_kind, conn_face_in, conn_face_out,
                         conn_depth_diff, fit_brand, fit_depth, pack_qty, whip_len, note, active) VALUES
-- 58 мм (Optima, Basis, OUT-DOOR)
(NULL, 'addon', 'Доборные элементы', 'PR 5.021', 'ПРОПЛЕКС Соединительная планка 58', 'м', 0, 5, 0, 'plate', 8, 8, 0, 'ПРОПЛЕКС', 58, 6.5, 6500, 'Каталог ПРОПЛЕКС 2024, стр. 15', 1),
(NULL, 'addon', 'Доборные элементы', 'PR 5.035', 'ПРОПЛЕКС Расширитель 35 мм (58)', 'м', 0, 5, 35, NULL, NULL, NULL, NULL, 'ПРОПЛЕКС', 58, 6.5, 6500, 'Каталог ПРОПЛЕКС 2024, стр. 15', 1),
(NULL, 'addon', 'Доборные элементы', '545', 'ПРОПЛЕКС Расширитель 45 мм (58)', 'м', 0, 5, 45, NULL, NULL, NULL, NULL, 'ПРОПЛЕКС', 58, 6.5, 6500, 'Каталог ПРОПЛЕКС 2024, стр. 14', 1),
(NULL, 'addon', 'Доборные элементы', '546', 'ПРОПЛЕКС Расширитель 60 мм (58)', 'м', 0, 5, 60, NULL, NULL, NULL, NULL, 'ПРОПЛЕКС', 58, 6.5, 6500, 'Каталог ПРОПЛЕКС 2024, стр. 14', 1),
(NULL, 'addon', 'Доборные элементы', '147', 'ПРОПЛЕКС Расширитель 120 мм (58)', 'м', 0, 5, 120, NULL, NULL, NULL, NULL, 'ПРОПЛЕКС', 58, 6.5, 6500, 'Каталог ПРОПЛЕКС 2024, стр. 14', 1),
(NULL, 'addon', 'Доборные элементы', 'PR 5.044', 'ПРОПЛЕКС Н-образный соединительный профиль 58', 'м', 0, 5, 10, 'h', 50, 50, 20, 'ПРОПЛЕКС', 58, 6.5, 6500, 'Каталог ПРОПЛЕКС 2024, стр. 15; армирование 208. Размеры вида — проверьте по чертежу', 1),
(NULL, 'addon', 'Доборные элементы', 'PR 5.056', 'ПРОПЛЕКС Труба эркера переменного угла 56/58', 'м', 0, 5, 56, 'bay', 56, 56, 0, 'ПРОПЛЕКС', 58, 6.5, 6500, 'Каталог ПРОПЛЕКС 2024, стр. 15; армирование 643', 1),
(NULL, 'addon', 'Доборные элементы', 'PR 5.022', 'ПРОПЛЕКС Переходник к трубе эркера 58', 'м', 0, 5, 0, 'adapter', NULL, NULL, NULL, 'ПРОПЛЕКС', 58, 6.5, 6500, 'Каталог ПРОПЛЕКС 2024, стр. 15', 1),
(NULL, 'addon', 'Доборные элементы', 'PR 5.058', 'ПРОПЛЕКС Соединитель угловой 90° 58', 'м', 0, 5, 58, 'corner', 58, 58, 0, 'ПРОПЛЕКС', 58, 6.5, 6500, 'Каталог ПРОПЛЕКС 2024, стр. 15; армирование 655 или 634', 1),
-- 70 мм (Comfort, HIT, Premium)
(NULL, 'addon', 'Доборные элементы', 'PR 5.021.70', 'ПРОПЛЕКС Соединительная планка 70', 'м', 0, 5, 0, 'plate', 8, 8, 0, 'ПРОПЛЕКС', 70, 6.5, 6500, 'Каталог ПРОПЛЕКС 2024, стр. 17', 1),
(NULL, 'addon', 'Доборные элементы', 'PR 5.035.70', 'ПРОПЛЕКС Расширитель 35 мм (70)', 'м', 0, 5, 35, NULL, NULL, NULL, NULL, 'ПРОПЛЕКС', 70, 6.5, 6500, 'Каталог ПРОПЛЕКС 2024, стр. 16', 1),
(NULL, 'addon', 'Доборные элементы', '362', 'ПРОПЛЕКС Расширитель 60 мм (70)', 'м', 0, 5, 60, NULL, NULL, NULL, NULL, 'ПРОПЛЕКС', 70, 6.5, 6500, 'Каталог ПРОПЛЕКС 2024, стр. 16', 1),
(NULL, 'addon', 'Доборные элементы', '352', 'ПРОПЛЕКС Н-образный соединительный профиль 70', 'м', 0, 5, 10, 'h', 50, 50, 20, 'ПРОПЛЕКС', 70, 6.5, 6500, 'Каталог ПРОПЛЕКС 2024, стр. 16; армирование 208. Размеры вида — проверьте по чертежу', 1),
(NULL, 'addon', 'Доборные элементы', '355', 'ПРОПЛЕКС Соединитель угловой 90° 70', 'м', 0, 5, 70, 'corner', 70, 70, 0, 'ПРОПЛЕКС', 70, 6.5, 6500, 'Каталог ПРОПЛЕКС 2024, стр. 16; армирование 655', 1),
(NULL, 'addon', 'Доборные элементы', 'PR 5.068.70', 'ПРОПЛЕКС Труба эркера 70', 'м', 0, 5, 68, 'bay', 68, 68, 0, 'ПРОПЛЕКС', 70, 6.5, 6500, 'Каталог ПРОПЛЕКС 2024, стр. 17; армирование 643', 1),
(NULL, 'addon', 'Доборные элементы', 'PR 5.015.70', 'ПРОПЛЕКС Переходник к трубе эркера 70', 'м', 0, 5, 0, 'adapter', NULL, NULL, NULL, 'ПРОПЛЕКС', 70, 6.5, 6500, 'Каталог ПРОПЛЕКС 2024, стр. 17', 1),
-- Универсальные (58 и 70 мм)
(NULL, 'addon', 'Доборные элементы', 'PR 5.030.2', 'ПРОПЛЕКС Донный (подставочный) профиль 30 мм', 'м', 0, 5, 30, NULL, NULL, NULL, NULL, 'ПРОПЛЕКС', NULL, 6.5, 6500, 'Каталог ПРОПЛЕКС 2024, стр. 18', 1),
(NULL, 'addon', 'Доборные элементы', 'PR 5.343', 'ПРОПЛЕКС Донный профиль PR 5.343', 'м', 0, 5, 0, NULL, NULL, NULL, NULL, 'ПРОПЛЕКС', NULL, 6.5, 6500, 'proplex.ru, система BASIS. Добавку к габариту укажите по чертежу', 1),
(NULL, 'addon', 'Доборные элементы', 'PR 5.656', 'ПРОПЛЕКС Донный профиль с крылом 58/70', 'м', 0, 5, 0, NULL, NULL, NULL, NULL, 'ПРОПЛЕКС', NULL, 6.5, 6500, 'Каталог ПРОПЛЕКС 2024, стр. 18. Добавку к габариту укажите по чертежу', 1),
(NULL, 'addon', 'Доборные элементы', '159', 'ПРОПЛЕКС Профиль соединительный (скрытый соединитель)', 'м', 0, 5, 4, 'strip', 6, 6, 20, 'ПРОПЛЕКС', NULL, 6.5, 6500, 'Каталог ПРОПЛЕКС 2024, стр. 18', 1),
(NULL, 'addon', 'Доборные элементы', '154', 'ПРОПЛЕКС Пилястровый профиль', 'м', 0, 5, 0, NULL, NULL, NULL, NULL, 'ПРОПЛЕКС', NULL, 6.5, 6500, 'Каталог ПРОПЛЕКС 2024, стр. 18. Добавку к габариту укажите по чертежу', 1);

-- Списки «подходит» в артикулах систем — как в каталоге
UPDATE pw_articles a JOIN pw_reinf_catalog c ON c.id = a.reinf_cat_id SET a.fit_ids = c.fit_profiles WHERE a.active = 1;
