-- 119: соединители по листам завода Kunda «铝材断面» (XJ-65K, XJ-65K-1.4, XJ-75K, XJ-85K, ZJYF-45).
-- Закладной уголок — профиль, нарезанный ломтями: ломоть входит в камеру профиля, длина ломтя — глубина камеры
-- (не ширина полки уголка, как было). У термопрофиля две алюминиевые половины (A и B) — по уголку в каждую.
-- Глубины камер — размеры, напечатанные на чертежах сечений: рама 01 — 20,1 + 14,5; створка внутрь 03 / дверная 23 —
-- 28,1 + 8,5; створка наружу 04 / дверная 24 — 10,4 + 24,1; ZJYF-4501 — 42,6; 4503 — 43,6; 4504 — 42,6.
-- Обновляются только правила, которые не меняли вручную (старое количество). Системы — по коду, не по номеру.
-- Новые профили из листов: импосты XJ-75K22, XJ-75K02-JQ, XJ-85K02-JQ; штульпы и переходные профили 1,6 мм.
SET NAMES utf8mb4;

-- Рама XJ (половины 65K01A/85K01A + 65K01B): 20,1 + 14,5 = 34,6 мм на угол
UPDATE pw_kit_rules r JOIN pw_articles a ON a.id = r.article_id JOIN pw_systems s ON s.id = r.system_id
SET r.qty = 0.0346, r.name = 'Угол рамы: закладной уголок KDJM322 × 2 (в обе половины)',
    r.note = 'Нарезка по глубине камер рамы: 20,1 (половина A) + 14,5 (половина B) = 34,6 мм на угол — лист Kunda «铝材断面»; допуск нарезки уточните у завода'
WHERE s.code IN ('AH-XJ65K14','AH-XJ65K','AH-XJ65K-D','AH-XJPQ75K','AH-XJ75K14','AH-XJ75K','AH-XJ75K-D','AH-XJ85K')
  AND r.per = 'joint_corner_frame' AND a.sku = 'KDJM322' AND r.qty = 0.064;

-- Оконная створка внутрь (половины 65K03A/B): 28,1 + 8,5 = 36,6 мм на угол
UPDATE pw_kit_rules r JOIN pw_articles a ON a.id = r.article_id JOIN pw_systems s ON s.id = r.system_id
SET r.qty = 0.0366, r.name = 'Угол створки: закладной уголок KDJM322 × 2 (в обе половины)',
    r.note = 'Нарезка по глубине камер створки: 28,1 (половина A) + 8,5 (половина B) = 36,6 мм на угол — лист Kunda «铝材断面»; допуск нарезки уточните у завода'
WHERE s.code IN ('AH-XJ65K14','AH-XJ65K','AH-XJPQ75K','AH-XJ75K14','AH-XJ75K','AH-XJ85K')
  AND r.per = 'joint_corner_sash' AND a.sku = 'KDJM322' AND r.qty = 0.064;

-- Дверная створка: внутрь (23) и наружу (24) — разные глубины камер, тот же уголок MCJM045
UPDATE pw_kit_rules r JOIN pw_articles a ON a.id = r.article_id JOIN pw_systems s ON s.id = r.system_id
SET r.per = 'joint_corner_sash_in', r.qty = 0.0366, r.name = 'Угол створки внутрь: закладной уголок MCJM045 × 2',
    r.note = 'Дверная створка внутрь (XJ-65K23 / XJ-75K23): 28,1 + 8,5 = 36,6 мм на угол — лист Kunda «铝材断面»'
WHERE s.code IN ('AH-XJ65K-D','AH-XJPQ75K-D','AH-XJ75K-D','AH-XJ85K-D')
  AND r.per = 'joint_corner_sash' AND a.sku = 'MCJM045' AND r.qty = 0.084;

INSERT INTO pw_kit_rules (name, system_id, article_id, per, qty, step_mm, offset_mm, min_qty, cond, round_up, note, active, sort)
SELECT 'Угол створки наружу: закладной уголок MCJM045 × 2', s.id, a.id, 'joint_corner_sash_out', 0.0345, NULL, 0, 0, 'any', 0,
       'Дверная створка наружу (XJ-65K24 / XJ-75K24): 10,4 + 24,1 = 34,5 мм на угол — лист Kunda «铝材断面»', 1, 11
FROM pw_systems s JOIN pw_articles a ON a.system_id = s.id AND a.sku = 'MCJM045'
WHERE s.code IN ('AH-XJ65K-D','AH-XJPQ75K-D','AH-XJ75K-D','AH-XJ85K-D')
  AND EXISTS (SELECT 1 FROM pw_kit_rules x WHERE x.system_id = s.id AND x.per = 'joint_corner_sash_in' AND x.article_id = a.id)
  AND NOT EXISTS (SELECT 1 FROM pw_kit_rules x WHERE x.system_id = s.id AND x.per = 'joint_corner_sash_out');

-- ZJYF-45 (холодный, одна камера — один уголок на угол)
UPDATE pw_kit_rules r JOIN pw_articles a ON a.id = r.article_id JOIN pw_systems s ON s.id = r.system_id
SET r.qty = 0.0426, r.name = 'Угол рамы: закладной уголок KDJM285 × 1',
    r.note = 'Нарезка по глубине камеры рамы ZJYF-4501: 42,6 мм на угол — лист Kunda «铝材断面»'
WHERE s.code IN ('AH-ZJYF45','AH-ZJYF45-D') AND r.per = 'joint_corner_frame' AND a.sku = 'KDJM285' AND r.qty = 0.029;

UPDATE pw_kit_rules r JOIN pw_articles a ON a.id = r.article_id JOIN pw_systems s ON s.id = r.system_id
SET r.per = 'joint_corner_sash_in', r.qty = 0.0436, r.name = 'Угол створки внутрь: закладной уголок KDJM143 × 1',
    r.note = 'Нарезка по глубине камеры створки ZJYF-4503: 43,6 мм на угол — лист Kunda «铝材断面»'
WHERE s.code IN ('AH-ZJYF45','AH-ZJYF45-D') AND r.per = 'joint_corner_sash' AND a.sku = 'KDJM143' AND r.qty = 0.014;

INSERT INTO pw_kit_rules (name, system_id, article_id, per, qty, step_mm, offset_mm, min_qty, cond, round_up, note, active, sort)
SELECT 'Угол створки наружу: закладной уголок KDJM387 × 1', s.id, a.id, 'joint_corner_sash_out', 0.0426, NULL, 0, 0, 'any', 0,
       'Створка наружу ZJYF-4504: камера 39,2 под уголок 38,7, нарезка по глубине камеры 42,6 мм на угол — лист Kunda «铝材断面»', 1, 11
FROM pw_systems s JOIN pw_articles a ON a.system_id = s.id AND a.sku = 'KDJM387'
WHERE s.code IN ('AH-ZJYF45','AH-ZJYF45-D')
  AND EXISTS (SELECT 1 FROM pw_kit_rules x JOIN pw_articles y ON y.id = x.article_id WHERE x.system_id = s.id AND x.per = 'joint_corner_sash_in' AND y.sku = 'KDJM143')
  AND NOT EXISTS (SELECT 1 FROM pw_kit_rules x WHERE x.system_id = s.id AND x.per = 'joint_corner_sash_out');

-- Соединитель импоста ZJYF-4502LJ: ломоть на внутреннюю ширину трубы импоста ZJYF-4502 (≈ 28 мм по чертежу)
UPDATE pw_kit_rules r JOIN pw_articles a ON a.id = r.article_id JOIN pw_systems s ON s.id = r.system_id
SET r.qty = 0.028, r.note = 'Нарезка по внутренней ширине трубы импоста ZJYF-4502 — около 28 мм (по чертежу листа Kunda; на листе длины нет)'
WHERE s.code IN ('AH-ZJYF45','AH-ZJYF45-D') AND r.per = 'joint_t_mech' AND a.sku = 'ZJYF-4502LJ' AND r.qty = 0.026;
UPDATE pw_kit_rules r JOIN pw_articles a ON a.id = r.article_id JOIN pw_systems s ON s.id = r.system_id
SET r.qty = 0.056, r.note = 'Два соединителя по ≈ 28 мм (внутренняя ширина трубы импоста ZJYF-4502)'
WHERE s.code IN ('AH-ZJYF45','AH-ZJYF45-D') AND r.per = 'joint_cross' AND a.sku = 'ZJYF-4502LJ' AND r.qty = 0.052;

-- Соединители импоста XJ-65K02-LJ1 / LJ2: по одному в каждую половину рамы (A — LJ1, B — LJ2), ломоть ≈ 30 мм — камера импоста 30,8
UPDATE pw_kit_rules r JOIN pw_articles a ON a.id = r.article_id
SET r.note = 'По одному в каждую половину профиля (LJ1 — половина A, LJ2 — B), ломоть ≈ 30 мм под камеру импоста 30,8 — лист Kunda «铝材断面»'
WHERE r.per = 'joint_t_mech' AND a.sku IN ('XJ-65K02-LJ1','XJ-65K02-LJ2') AND r.qty = 0.030;

-- Описания уголков в справочнике
UPDATE pw_articles SET note = REPLACE(note, 'нарезка 32,2 мм в камеру 32,5 — по 2 на угол', 'полка 32,2 в камеру 32,5, по уголку в каждую половину профиля (A и B), ломоть — на глубину камеры')
WHERE sku = 'KDJM322' AND note LIKE '%нарезка 32,2 мм в камеру 32,5%';
UPDATE pw_articles SET note = REPLACE(note, 'нарезка 32,2 мм — по 2 на угол', 'полка 32,2, по уголку в каждую половину профиля, ломоть — на глубину камеры')
WHERE sku = 'KDJM322' AND note LIKE '%нарезка 32,2 мм — по 2%';
UPDATE pw_articles SET note = REPLACE(note, 'нарезка 42,2 мм в камеру 42,5 — по 2 на угол', 'полка 42,2 в камеру 42,5, по уголку в каждую половину профиля (A и B), ломоть — на глубину камеры')
WHERE sku = 'MCJM045' AND note LIKE '%нарезка 42,2 мм в камеру 42,5%';
UPDATE pw_articles SET note = REPLACE(note, 'нарезка 42,2 мм', 'полка 42,2, ломоть — на глубину камеры')
WHERE sku = 'MCJM045' AND note LIKE '%нарезка 42,2 мм ·%';
UPDATE pw_articles SET note = REPLACE(note, 'нарезка 14,1 мм', 'полка 14,1 в камеру 14,4 переходного профиля (половины A и B по 14,7 в глубину)')
WHERE sku = 'KDJM141' AND note LIKE '%нарезка 14,1 мм%';
UPDATE pw_articles SET note = REPLACE(note, 'нарезка 28,5 мм в камеру 28,8', 'полка 28,5 в камеру 28,8, ломоть — на глубину камеры 42,6')
WHERE sku = 'KDJM285' AND note LIKE '%нарезка 28,5 мм%';
UPDATE pw_articles SET note = REPLACE(note, 'нарезка 14,3 мм в камеру 14,6', 'полка 14,3 в камеру 14,6, ломоть — на глубину камеры 43,6')
WHERE sku = 'KDJM143' AND note LIKE '%нарезка 14,3 мм%';
UPDATE pw_articles SET note = REPLACE(note, 'нарезка 38,7 мм в камеру 39,2 (правило — вручную, если створки наружу)', 'полка 38,7 в камеру 39,2, ломоть — на глубину камеры 42,6 (правило «на угол створки наружу»)')
WHERE sku = 'KDJM387' AND note LIKE '%нарезка 38,7 мм%';

-- Профили из листов завода, которых не было в справочнике (по умолчанию остаются прежние — новые идут в выбор)
INSERT INTO pw_articles (system_id, role, category, sku, name, unit, price, currency, count_mode, waste_pct, thickness_mm, dims, weight_kg_m, conn_kind, whip_len, note, data_status, data_source, active)
SELECT s.id, v.role, v.cat, v.sku, v.name, 'м', 0, 'KZT', 'item', 5, 1.60, v.dims, v.kg, v.ck, 6500, v.note, 'ok', v.src, 1
FROM pw_systems s JOIN (
  SELECT 'AH-XJ65K,AH-XJ65K-D' codes, 'addon' role, 'Доборные элементы' cat, 'XJ-65K05' sku, 'Переходный профиль XJ-65K05' name, '45.6x64.8' dims, 1.106 kg, NULL ck,
         'переходный профиль (рамка-адаптер) под створку наружу, уголок KDJM141 · лист Kunda, серия XJ-65K; стенка 1.6 мм' note, 'Лист Kunda «铝材断面», серия XJ-65K' src UNION ALL
  SELECT 'AH-XJ65K,AH-XJ65K-D', 'addon', 'Доборные элементы', 'XJ-65K08', 'Штульп XJ-65K08', '56x68.8', 1.318, 'shtulp',
         'штульп (假中梃): на пассивную створку по высоте, половины LJG7008A + XJ-65K08B · лист Kunda, серия XJ-65K; стенка 1.6 мм', 'Лист Kunda «铝材断面», серия XJ-65K' UNION ALL
  SELECT 'AH-XJ75K,AH-XJ75K-D', 'addon', 'Доборные элементы', 'XJ-75K05', 'Переходный профиль XJ-75K05', '45.6x74.8', 1.214, NULL,
         'переходный профиль (рамка-адаптер) под створку наружу, уголок KDJM141 · лист Kunda, серия XJ-75K; стенка 1.6 мм', 'Лист Kunda «铝材断面», серия XJ-75K' UNION ALL
  SELECT 'AH-XJ75K,AH-XJ75K-D,AH-XJ85K,AH-XJ85K-D', 'addon', 'Доборные элементы', 'XJ-75K08', 'Штульп XJ-75K08', '56x78.8', 1.426, 'shtulp',
         'штульп (假中梃): на пассивную створку по высоте · лист Kunda, серии XJ-75K и XJ-85K; стенка 1.6 мм', 'Лист Kunda «铝材断面», серии XJ-75K, XJ-85K' UNION ALL
  SELECT 'AH-XJ75K,AH-XJ75K-D', 'mullion', NULL, 'XJ-75K22', 'Импост усиленный XJ-75K22 (с креплением винтами)', '83x74.8', 1.878, NULL,
         'усиленный импост (加强中梃), винтовые каналы в обеих камерах · лист Kunda, серия XJ-75K; стенка 1.6 мм', 'Лист Kunda «铝材断面», серия XJ-75K' UNION ALL
  SELECT 'AH-XJ75K,AH-XJ75K-D', 'mullion', NULL, 'XJ-75K02-JQ', 'Импост усиленный XJ-75K02-JQ (с трубой 50×34)', '83x124.8', 2.308, NULL,
         'усиленный импост: XJ-65K02A + труба XJ-65K02B-JQ 50×34, глубина 124,8 (труба выступает на 50 мм) · лист Kunda, серия XJ-75K; стенка 1.6 мм', 'Лист Kunda «铝材断面», серия XJ-75K' UNION ALL
  SELECT 'AH-XJ85K,AH-XJ85K-D', 'mullion', NULL, 'XJ-85K02-JQ', 'Импост усиленный XJ-85K02-JQ (с трубой 50×34)', '83x134.8', 2.449, NULL,
         'усиленный импост: XJ-85K02A + труба XJ-65K02B-JQ 50×34, глубина 134,8 (труба выступает на 50 мм) · лист Kunda, серия XJ-85K; стенка 1.6 мм', 'Лист Kunda «铝材断面», серия XJ-85K'
) v ON FIND_IN_SET(s.code, v.codes)
WHERE NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id = s.id AND a.sku = v.sku);

-- Моменты инерции фасадных стоек MQ-MK50 (стенка 2,0) по данным Allhause: Jx — поперёк фасада, для оценки прогиба от ветра.
-- Только если J ещё не вписан. Стойки 1,7 мм — без J (прикидка по габариту), пока нет данных.
UPDATE pw_articles SET j_cm4 = 61.6 WHERE sku = 'MQ-MK5080' AND (j_cm4 IS NULL OR j_cm4 = 0);
UPDATE pw_articles SET j_cm4 = 105.87 WHERE sku = 'MQ-MK50100' AND (j_cm4 IS NULL OR j_cm4 = 0);
UPDATE pw_articles SET j_cm4 = 165.5 WHERE sku = 'MQ-MK50120' AND (j_cm4 IS NULL OR j_cm4 = 0);
