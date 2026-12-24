-- 206: двери ПРОПЛЕКС — армирование створки 116 мм и порожный уплотнитель.
--   Сверено с бланком «Задание в цех» действующей программы цеха: дверь PROPLEX 880 × 1960, створка PR 2.116.
--   Было: у створки 116 мм армирование 200 (П 14×32,5×30,5), как у рамы. На бланке — 614 (труба 50×40, 2,0 мм).
--   Меняется только там, где у створки осталось одно армирование по умолчанию — 200. Свой выбор фирмы не трогается.
--   Прежний артикул не удаляется: он выключается в этой системе, в каталоге армирования остаётся.
--   Порожный уплотнитель 782: новый артикул без цены и правило комплектации — выключено, фирма включает сама.
--   Створка 96 мм, рама 71 мм, Grain, алюминий и другие бренды не затрагиваются.
SET NAMES utf8mb4;

-- 1. Армирование 614 — в дверную систему со створкой PR 2.116 (метка «Бланк цеха, версия 259» — по ней идут шаги 2–4)
INSERT INTO pw_articles (system_id, supplier_id, role, category, sku, name, unit, price, currency, waste_pct, thickness_mm, shape, dims,
                         weight_kg_m, j_cm4, whip_len, fit_ids, reinf_cat_id, pack_qty, data_source, active)
SELECT p.system_id, c.supplier_id, 'reinf_sash', 'Армирование (металл)', c.sku,
       CONCAT(c.code, ' · труба ', c.dims, ' · ', REPLACE(FORMAT(c.thickness_mm, 1), '.', ','), ' мм'), 'м', c.price, c.currency, 5,
       c.thickness_mm, c.shape, c.dims, c.weight_kg_m, c.j_cm4, c.whip_len, c.fit_profiles, c.id, 6, 'Бланк цеха, версия 259', 1
FROM pw_articles p
JOIN pw_systems s ON s.id = p.system_id AND s.material = 'pvc' AND s.kind = 'door' AND s.brand IN ('ПРОПЛЕКС', 'Proplex')
JOIN pw_reinf_catalog c ON c.sku = '81808614' AND c.active = 1
WHERE p.role = 'sash' AND p.sku = 'PR 2.116' AND p.active = 1
  AND EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = p.system_id AND a.role = 'reinf_sash' AND a.active = 1 AND a.sku = '81805200')
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = p.system_id AND a.role = 'reinf_sash' AND a.active = 1 AND a.sku <> '81805200')
  AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = p.system_id AND a.role = 'reinf_sash' AND a.reinf_cat_id = c.id);

-- 2. «Подходит к профилям» у 614: добавить створку PR 2.116 этих систем
UPDATE pw_reinf_catalog c
JOIN (SELECT GROUP_CONCAT(DISTINCT p.id ORDER BY p.id) ids
      FROM pw_articles n
      JOIN pw_articles p ON p.system_id = n.system_id AND p.role = 'sash' AND p.sku = 'PR 2.116' AND p.active = 1
      JOIN pw_reinf_catalog k ON k.id = n.reinf_cat_id
      WHERE n.role = 'reinf_sash' AND n.sku = '81808614' AND n.data_source = 'Бланк цеха, версия 259'
        AND NOT FIND_IN_SET(p.id, IFNULL(k.fit_profiles, ''))) x
SET c.fit_profiles = TRIM(BOTH ',' FROM CONCAT_WS(',', NULLIF(c.fit_profiles, ''), x.ids))
WHERE c.sku = '81808614' AND x.ids IS NOT NULL;

-- 3. «Подходит к профилям» у 200: убрать эту створку (по одной за команду — на случай двух таких систем)
UPDATE pw_reinf_catalog c
JOIN pw_articles n ON n.role = 'reinf_sash' AND n.sku = '81808614' AND n.data_source = 'Бланк цеха, версия 259'
JOIN pw_articles p ON p.system_id = n.system_id AND p.role = 'sash' AND p.sku = 'PR 2.116'
SET c.fit_profiles = NULLIF(TRIM(BOTH ',' FROM REPLACE(CONCAT(',', c.fit_profiles, ','), CONCAT(',', p.id, ','), ',')), '')
WHERE c.sku = '81805200' AND FIND_IN_SET(p.id, c.fit_profiles);
UPDATE pw_reinf_catalog c
JOIN pw_articles n ON n.role = 'reinf_sash' AND n.sku = '81808614' AND n.data_source = 'Бланк цеха, версия 259'
JOIN pw_articles p ON p.system_id = n.system_id AND p.role = 'sash' AND p.sku = 'PR 2.116'
SET c.fit_profiles = NULLIF(TRIM(BOTH ',' FROM REPLACE(CONCAT(',', c.fit_profiles, ','), CONCAT(',', p.id, ','), ',')), '')
WHERE c.sku = '81805200' AND FIND_IN_SET(p.id, c.fit_profiles);

-- 4. Армирование 200 в створке этих систем — выключить (в раме остаётся)
UPDATE pw_articles a
JOIN pw_articles n ON n.system_id = a.system_id AND n.role = 'reinf_sash' AND n.sku = '81808614' AND n.data_source = 'Бланк цеха, версия 259' AND n.active = 1
SET a.active = 0
WHERE a.role = 'reinf_sash' AND a.sku = '81805200' AND a.active = 1;

-- 5. Списки «подходит» в артикулах систем — из каталога (только эти два сечения)
UPDATE pw_articles a
JOIN pw_reinf_catalog c ON c.id = a.reinf_cat_id AND c.sku IN ('81805200', '81808614')
SET a.fit_ids = c.fit_profiles
WHERE a.role LIKE 'reinf\_%';

-- 6. Порожный уплотнитель двери: артикул без цены (цену фирма вписывает сама)
INSERT INTO pw_articles (system_id, role, category, sku, name, unit, price, waste_pct, note, data_source, active)
SELECT NULL, 'kit', 'Уплотнитель', '782', 'ПРОПЛЕКС Уплотнитель дверной порожный', 'м', 0, 0,
       'Низ дверной створки, длина — по фальцу створки. Цена не задана — впишите свою', 'Бланк цеха, версия 259', 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_articles x WHERE x.sku = '782' AND x.role = 'kit');

-- 7. Правило комплектации дверных систем ПРОПЛЕКС — выключено: расчёт и документы остаются прежними, пока фирма его не включит
INSERT INTO pw_kit_rules (name, system_id, article_id, per, qty, cond, round_up, note, active, sort)
SELECT 'Порожный уплотнитель двери 782', s.id, a.id, 'door_seal_m', 1, 'any', 0,
       'Рама с четырёх сторон: по низу створки, длина по фальцу. Включите правило и впишите цену артикула 782', 0, 60
FROM pw_systems s
JOIN pw_articles a ON a.sku = '782' AND a.role = 'kit' AND a.system_id IS NULL
WHERE s.material = 'pvc' AND s.kind = 'door' AND s.brand IN ('ПРОПЛЕКС', 'Proplex')
  AND NOT EXISTS (SELECT 1 FROM pw_kit_rules r WHERE r.system_id = s.id AND r.per = 'door_seal_m');
