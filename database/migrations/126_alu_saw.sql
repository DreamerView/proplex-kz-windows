-- 126: припуски пилы для алюминия — свои, как у ALHAUSE в RasKon (заказ 4091: остатки хлыстов = 6000 − 40 − отрезки − 5 на каждый рез).
-- Пропил 5 мм, кант 20 мм в начале и 20 мм в конце хлыста. ПВХ — прежние настройки saw_kerf, bar_trim, bar_trim_end.
-- Пустое значение — как у ПВХ. Добавляются, только если таких настроек ещё нет.
SET NAMES utf8mb4;

INSERT INTO pw_settings (skey, value, label, grp, type, sort)
SELECT * FROM (
    SELECT 'saw_kerf_alu' AS skey, '5' AS value, 'Алюминий: пропил профиля (толщина пилы), мм (пусто — как ПВХ)' AS label, 'calc' AS grp, 'number' AS type, 44 AS sort
    UNION ALL SELECT 'bar_trim_alu', '20', 'Алюминий: кант (обрезка) в начале хлыста, мм (пусто — как ПВХ)', 'calc', 'number', 45
    UNION ALL SELECT 'bar_trim_end_alu', '20', 'Алюминий: кант (обрезка) в конце хлыста, мм (пусто — как в начале)', 'calc', 'number', 46
) n
WHERE NOT EXISTS (SELECT 1 FROM pw_settings s WHERE s.skey = n.skey);
