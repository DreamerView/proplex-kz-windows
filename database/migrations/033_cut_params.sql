-- Версия 35: раскрой — кант в конце хлыста отдельно от начала, пропил болгарки для армирования.
SET NAMES utf8mb4;
INSERT INTO pw_settings (skey, value, label, grp, type, sort)
SELECT * FROM (SELECT 'bar_trim_end' k, s.value v, 'Кант (обрезка) в конце хлыста, мм' l, 'calc' g, 'number' t, 36 o FROM pw_settings s WHERE s.skey = 'bar_trim') x
ON DUPLICATE KEY UPDATE value = pw_settings.value;
INSERT INTO pw_settings (skey, value, label, grp, type, sort) VALUES
('saw_kerf_reinf', '3', 'Пропил армирования (болгарка), мм', 'calc', 'number', 37)
ON DUPLICATE KEY UPDATE value = pw_settings.value;
UPDATE pw_settings SET label = 'Кант (обрезка) в начале хлыста, мм' WHERE skey = 'bar_trim';
UPDATE pw_settings SET label = 'Пропил профиля (толщина пилы), мм' WHERE skey = 'saw_kerf';
