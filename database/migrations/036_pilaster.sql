-- 036: Пилястровый профиль на импост (усиление снаружи) с металлом внутри.
-- conn_kind = 'pilaster' — пилястра (dims: лицо × вынос, мм), fit_ids — id металла;
-- conn_kind = 'pilaster_metal' — металл пилястры (труба). Хлыст пилястры 6,5 м. ЦЕНЫ — ДЕМО, задайте свои.

INSERT INTO pw_articles (system_id, role, category, sku, name, unit, price, waste_pct, dims, addon_size, conn_kind, whip_len, note, active)
SELECT NULL, 'addon', 'Доборные элементы', 'ПЛ-М 40×50', 'Металл пилястры 40×50 (труба)', 'м', 0, 3, '40x50', 0, 'pilaster_metal', 6000,
       'Вставляется в пилястровый профиль на всю длину (минус 20 мм с каждого торца)', 1
WHERE NOT EXISTS (SELECT 1 FROM pw_articles WHERE conn_kind = 'pilaster_metal');

SET @metal = (SELECT id FROM pw_articles WHERE conn_kind = 'pilaster_metal' ORDER BY id LIMIT 1);

UPDATE pw_articles SET name = 'ПРОПЛЕКС Пилястровый профиль 40×60', dims = '60x40', addon_size = 40, conn_kind = 'pilaster',
       fit_ids = @metal, whip_len = 6500,
       note = 'Каталог ПРОПЛЕКС 2024, стр. 18. Ставится снаружи на импост, металл 40×50 внутри. Размеры — лицо × вынос, мм'
WHERE sku = '154' AND role = 'addon';

UPDATE pw_articles SET dims = '60x40', addon_size = 40, conn_kind = 'pilaster', fit_ids = @metal
WHERE sku = 'ПЛ-60' AND role = 'addon';

-- Импост длиннее этого значения без пилястры — подсказка «рекомендуется пилястра» (0 — не подсказывать)
INSERT INTO pw_settings (skey, value, label, grp, type, sort)
SELECT 'pilaster_from', '2500', 'Импост длиннее, мм — рекомендовать пилястру (0 — не подсказывать)', 'calc', 'number', 46
WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'pilaster_from');
