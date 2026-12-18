-- 091: параметры геометрии профильной системы — для систем, у которых створка задана по наружной кромке (техкаталог Grain 2024).
-- Все колонки пустые: расчёт существующих систем не меняется. Заполняются в «Профильных базах → Параметры».
--   reinf_inset_sash  — отступ армирования створки от торца (пусто — общий reinf_inset, как у рамы);
--   reinf_inset_sq    — отступ армирования у торца 90° стойки дверной рамы на пороге (пусто — как у реза 45°);
--   falz_deduct       — вычет до фальца створки: размер по фальцу для фурнитуры = створка − вычет (пусто — вычет набора фурнитуры);
--   threshold_overlap — нахлёст дверной створки на порог (пусто — общий нахлёст створки);
--   shtulp_gap        — зазор между створками на штульпе (пусто — общая настройка);
--   bead_add          — прибавка к длине штапика с каждого торца (пусто — штапик по световому проёму).
SET NAMES utf8mb4;

ALTER TABLE pw_systems ADD COLUMN shtulp_gap SMALLINT UNSIGNED NULL COMMENT 'Зазор между створками на штульпе, мм; пусто — общая настройка' AFTER sash_overlap;
ALTER TABLE pw_systems ADD COLUMN bead_add SMALLINT UNSIGNED NULL COMMENT 'Прибавка к длине штапика с каждого торца, мм; пусто — по световому проёму' AFTER glass_gap;
ALTER TABLE pw_systems ADD COLUMN falz_deduct SMALLINT UNSIGNED NULL COMMENT 'Вычет до фальца створки, мм (створка − вычет = размер по фальцу); пусто — вычет набора фурнитуры' AFTER door_backset;
ALTER TABLE pw_systems ADD COLUMN threshold_overlap SMALLINT UNSIGNED NULL COMMENT 'Нахлёст дверной створки на порог, мм; пусто — общий нахлёст створки' AFTER threshold_add;
ALTER TABLE pw_systems ADD COLUMN reinf_inset_sash SMALLINT UNSIGNED NULL COMMENT 'Отступ армирования створки от торца, мм; пусто — как у рамы' AFTER reinf_inset_mullion;
ALTER TABLE pw_systems ADD COLUMN reinf_inset_sq SMALLINT UNSIGNED NULL COMMENT 'Отступ армирования у торца 90° стойки дверной рамы на пороге, мм; пусто — как у реза 45°' AFTER reinf_inset_sash;
