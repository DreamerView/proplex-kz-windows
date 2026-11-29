-- 044: Раздвижные створки (окна, балконы, лоджии): створки на полозьях, без импостов, заходят друг на друга.
--   Вертикальное деление, где все части — раздвижные створки (slide_l / slide_r), считается раздвижной группой.
--   Комплектующие — общие артикулы (без системы), вид (conn_kind):
--     slide_rail      — направляющая (полоз) сверху и снизу группы, м;
--     slide_roller    — ролик (каретка) створки, 2 шт на створку;
--     slide_handle    — ручка-защёлка створки, 1 шт;
--     slide_brush     — щёточный уплотнитель по периметру створки, м;
--     slide_interlock — профиль-зацеп на стыке створок (на обе створки стыка), м.
--   Профили рамы и створки — выбранной системы (для раздвижной системы заведите свою профильную систему).
--   ЦЕНЫ — ДЕМО, задайте свои. slide_overlap — нахлёст соседних створок, мм.
SET NAMES utf8mb4;

INSERT INTO pw_articles (system_id, role, category, sku, name, unit, price, waste_pct, conn_kind, whip_len, note, active)
SELECT NULL, 'addon', 'Раздвижные системы', 'РЗ-НАПР', 'Направляющая раздвижной системы (полоз)', 'м', 1800, 5, 'slide_rail', 6000, 'Сверху и снизу раздвижной группы. Цена — демо', 1
WHERE NOT EXISTS (SELECT 1 FROM pw_articles WHERE conn_kind = 'slide_rail');

INSERT INTO pw_articles (system_id, role, category, sku, name, unit, price, waste_pct, conn_kind, whip_len, note, active)
SELECT NULL, 'addon', 'Раздвижные системы', 'РЗ-ЗАЦ', 'Профиль-зацеп раздвижной створки', 'м', 1400, 5, 'slide_interlock', 6000, 'На стыке створок — на каждую створку стыка, по высоте. Цена — демо', 1
WHERE NOT EXISTS (SELECT 1 FROM pw_articles WHERE conn_kind = 'slide_interlock');

INSERT INTO pw_articles (system_id, role, category, sku, name, unit, price, waste_pct, conn_kind, note, active)
SELECT NULL, 'kit', 'Раздвижные системы', 'РЗ-РОЛ', 'Ролик (каретка) раздвижной створки', 'шт', 1900, 0, 'slide_roller', '2 шт на створку. Цена — демо', 1
WHERE NOT EXISTS (SELECT 1 FROM pw_articles WHERE conn_kind = 'slide_roller');

INSERT INTO pw_articles (system_id, role, category, sku, name, unit, price, waste_pct, conn_kind, note, active)
SELECT NULL, 'kit', 'Раздвижные системы', 'РЗ-РУЧ', 'Ручка-защёлка раздвижной створки', 'шт', 2500, 0, 'slide_handle', '1 шт на створку. Цена — демо', 1
WHERE NOT EXISTS (SELECT 1 FROM pw_articles WHERE conn_kind = 'slide_handle');

INSERT INTO pw_articles (system_id, role, category, sku, name, unit, price, waste_pct, conn_kind, note, active)
SELECT NULL, 'kit', 'Раздвижные системы', 'РЗ-ЩЁТ', 'Уплотнитель щёточный (шлегель)', 'м', 120, 5, 'slide_brush', 'По периметру раздвижной створки. Цена — демо', 1
WHERE NOT EXISTS (SELECT 1 FROM pw_articles WHERE conn_kind = 'slide_brush');

INSERT INTO pw_settings (skey, value, label, grp, type, sort)
SELECT 'slide_overlap', '50', 'Раздвижные: нахлёст соседних створок, мм', 'calc', 'number', 96
WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'slide_overlap');
