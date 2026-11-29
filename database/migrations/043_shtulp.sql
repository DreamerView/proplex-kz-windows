-- 043: Штульп — две створки без импоста (окна и двери).
--   conn_kind = 'shtulp'      — штульповый профиль (на пассивную створку, по высоте створки; dims — лицо × глубина, мм);
--   conn_kind = 'shtulp_lock' — штульповая задвижка (шпингалет) пассивной створки: 2 шт (верх + низ).
--   Общие артикулы (без системы) — подходят любой системе; свой профиль системы можно завести с тем же видом.
--   ЦЕНЫ — ДЕМО, задайте свои (Материалы и цены → Доборы и соединители / Номенклатура).
--   shtulp_gap — зазор между створками на штульпе, мм.
SET NAMES utf8mb4;

INSERT INTO pw_articles (system_id, role, category, sku, name, unit, price, waste_pct, dims, conn_kind, whip_len, note, active)
SELECT NULL, 'addon', 'Доборные элементы', 'ШТ-ФЛ', 'Штульп флажковый (профиль на пассивную створку)', 'м', 2200, 5, '64x30', 'shtulp', 6000,
       'Крепится к пассивной створке по всей высоте; в расчёте — длина = высота створки. Цена — демо', 1
WHERE NOT EXISTS (SELECT 1 FROM pw_articles WHERE conn_kind = 'shtulp');

INSERT INTO pw_articles (system_id, role, category, sku, name, unit, price, waste_pct, conn_kind, note, active)
SELECT NULL, 'kit', 'Фурнитура', 'ШТ-ЗД', 'Задвижка штульповая (шпингалет торцевой)', 'шт', 2800, 0, 'shtulp_lock',
       'Пассивная створка штульпа: 2 шт — вверху и внизу. Цена — демо', 1
WHERE NOT EXISTS (SELECT 1 FROM pw_articles WHERE conn_kind = 'shtulp_lock');

INSERT INTO pw_settings (skey, value, label, grp, type, sort)
SELECT 'shtulp_gap', '4', 'Штульп: зазор между створками, мм', 'calc', 'number', 95
WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'shtulp_gap');
