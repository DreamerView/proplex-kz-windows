-- Версия 31: жёсткость армирования (момент инерции J, см⁴) и проверка по длине бруска.
--   J по умолчанию считается по сечению (форма, стороны, стенка); j_cm4 — значение из каталога поставщика, если задано вручную.
--   Требования — «Каталог оконных систем ПРОПЛЕКС» 2024, раздел об усилителях: брусок короче 1,8 м — J не меньше 1,5 см⁴,
--   длиннее — не меньше 2,0 см⁴. Пороги меняются в «Настройках конструктора → Параметры расчёта».
SET NAMES utf8mb4;

ALTER TABLE pw_reinf_catalog ADD COLUMN j_cm4 DECIMAL(7,2) NULL AFTER weight_kg_m;
ALTER TABLE pw_articles ADD COLUMN j_cm4 DECIMAL(7,2) NULL AFTER weight_kg_m;

INSERT INTO pw_settings (skey, value, label, grp, type, sort) VALUES
('reinf_j_len', '1800', 'Армирование: длинный брусок — от, мм (порог жёсткости)', 'calc', 'number', 46),
('reinf_j_short', '1.5', 'Армирование: брусок короче порога — J не меньше, см⁴ (0 — не проверять)', 'calc', 'number', 47),
('reinf_j_long', '2.0', 'Армирование: брусок длиннее порога — J не меньше, см⁴ (0 — не проверять)', 'calc', 'number', 48)
ON DUPLICATE KEY UPDATE skey = skey;
