-- 205: параметры раскроя ПВХ — створка считается по наружной кромке, вместе с наплавом 20 мм (как у Grain, миграция 092).
--   Сверено с бланками «Задание в цех» действующей программы: окно PROPLEX-Optima 3300 × 1320 и дверь PROPLEX 880 × 1960.
--   Было: нахлёст створки 8 мм от видимой кромки рамы — створка, её армирование и штапик выходили короче; импост +3 мм с торца.
--   Стало: нахлёст 28 (фальц 20 + перекрытие 8), импост +22,5, штапик +20 (по дну фальца), вычет до фальца створки 40,
--     нахлёст на порог 8, армирование створки = створка − 2 × (высота створки − 10).
--   PROPLEX: высота створки в справочнике уже с наплавом (77, 96, 116). Армирование рамы = рама − 2 × (высота рамы − 10), импоста — 2 × 16.
--   Funke, REHAU, VEKA, Exprof, ARtec (окна): высота створки была записана без наплава (50–60) — к ней прибавляется 20.
--     Стеклопакет в створке у них не меняется: створка шире на 40 мм, видимая часть створки больше на 2 × 20 мм.
--   Меняются только значения, которые остались прежними (нахлёст 8, прибавка 3, отступы 60 и 20, пустые поля). Изменённое вручную не трогается.
--   Grain, алюминий и системы других брендов не затрагиваются.
SET NAMES utf8mb4;

-- Прибавка импоста с шагом 0,5 мм (было целое число)
ALTER TABLE pw_systems MODIFY mullion_add DECIMAL(4,1) NULL DEFAULT 3 COMMENT 'Прибавка к длине импоста на сторону, мм';

-- 1. Высота створки без наплава → с наплавом (только там, где створка ещё считается от видимой кромки рамы)
UPDATE pw_systems SET sash_h = sash_h + 20
WHERE material = 'pvc' AND kind = 'window' AND brand IN ('Funke', 'REHAU', 'VEKA', 'Exprof', 'ARtec')
  AND sash_overlap = 8 AND sash_h BETWEEN 50 AND 65;

-- 2. Импост: длиннее расстояния между видимыми кромками рамы на 22,5 мм с торца
UPDATE pw_systems SET mullion_add = 22.5
WHERE material = 'pvc' AND sash_overlap = 8 AND sash_h >= 70 AND mullion_add = 3
  AND (brand IN ('ПРОПЛЕКС', 'Proplex') OR (kind = 'window' AND brand IN ('Funke', 'REHAU', 'VEKA', 'Exprof', 'ARtec')));

-- 3. Штапик — по дну фальца: длиннее светового проёма на 20 мм с торца
UPDATE pw_systems SET bead_add = 20
WHERE material = 'pvc' AND sash_overlap = 8 AND sash_h >= 70 AND bead_add IS NULL
  AND (brand IN ('ПРОПЛЕКС', 'Proplex') OR (kind = 'window' AND brand IN ('Funke', 'REHAU', 'VEKA', 'Exprof', 'ARtec')));

-- 4. Размер по фальцу для фурнитуры = створка − 40 (два наплава по 20)
UPDATE pw_systems SET falz_deduct = 40
WHERE material = 'pvc' AND sash_overlap = 8 AND sash_h >= 70 AND falz_deduct IS NULL
  AND (brand IN ('ПРОПЛЕКС', 'Proplex') OR (kind = 'window' AND brand IN ('Funke', 'REHAU', 'VEKA', 'Exprof', 'ARtec')));

-- 5. На порог створка заходит по-прежнему на 8 мм (у порога фальца рамы нет)
UPDATE pw_systems SET threshold_overlap = 8
WHERE material = 'pvc' AND sash_overlap = 8 AND sash_h >= 70 AND threshold_overlap IS NULL
  AND (brand IN ('ПРОПЛЕКС', 'Proplex') OR (kind = 'window' AND brand IN ('Funke', 'REHAU', 'VEKA', 'Exprof', 'ARtec')));

-- 6. Армирование створки: отступ от торца = высота створки − 10
UPDATE pw_systems SET reinf_inset_sash = sash_h - 10
WHERE material = 'pvc' AND sash_overlap = 8 AND sash_h >= 70 AND reinf_inset_sash IS NULL
  AND (brand IN ('ПРОПЛЕКС', 'Proplex') OR (kind = 'window' AND brand IN ('Funke', 'REHAU', 'VEKA', 'Exprof', 'ARtec')));

-- 7. PROPLEX: армирование рамы и импоста — по бланкам (рама 63 → 53, дверная 71 → 61, импост 16)
UPDATE pw_systems SET reinf_inset = frame_h - 10
WHERE material = 'pvc' AND sash_overlap = 8 AND sash_h >= 70 AND reinf_inset = 60 AND frame_h BETWEEN 40 AND 120
  AND brand IN ('ПРОПЛЕКС', 'Proplex');
UPDATE pw_systems SET reinf_inset_mullion = 16
WHERE material = 'pvc' AND sash_overlap = 8 AND sash_h >= 70 AND reinf_inset_mullion = 20
  AND brand IN ('ПРОПЛЕКС', 'Proplex');

-- 8. Нахлёст створки — от видимой кромки рамы и импоста (последним: по нему отбираются строки выше)
UPDATE pw_systems SET sash_overlap = 28
WHERE material = 'pvc' AND sash_overlap = 8 AND sash_h >= 70
  AND (brand IN ('ПРОПЛЕКС', 'Proplex') OR (kind = 'window' AND brand IN ('Funke', 'REHAU', 'VEKA', 'Exprof', 'ARtec')));
