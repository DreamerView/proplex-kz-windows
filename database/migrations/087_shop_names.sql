-- 087: Названия в спецификации — как говорят в цеху (версия 112).
-- 1) Настройка tape_width_mm (группа «Монтаж»): ширина монтажных лент по умолчанию, мм — пишется в наименовании
--    («Лента диффузионная 100 мм»). В расчёте ширину можно сменить в окне «Монтаж». Цены лент не меняются:
--    без своей ширины у изделия считается тот же товар, что и раньше.
-- 2) Варианты дверных наборов фурнитуры (выбираются на створке, как дорнмасс и сердцевина) — только у наборов, где их ещё нет
--    и где ни одно правило состава не упоминает этот код (подбор деталей и цены не меняются):
--    «Петли» — регулируемые / нерегулируемые (по умолчанию регулируемые),
--    «Гарнитур» — обычный / узкий (без «по умолчанию»: до дорнмасса 30 мм — узкий, иначе обычный),
--    «Межосевое», «Ригель», «Размер сердцевины», «Покрытие сердцевины» — у наборов без них, по умолчанию «не выбрано»
--    (в названии строки тогда нет этого признака, у барреля — «размер не выбран»).
-- Ничего существующего не меняется: настройка и варианты добавляются, только если их нет.
SET NAMES utf8mb4;

-- 1. Ширина монтажных лент по умолчанию
INSERT INTO pw_settings (skey, value, label, grp, type, sort) VALUES
('tape_width_mm', '100', 'Монтажные ленты: ширина по умолчанию, мм (пишется в наименовании; в расчёте можно сменить в окне «Монтаж»)', 'mount', 'number', 10)
ON DUPLICATE KEY UPDATE skey = skey;

-- 2. Варианты дверных наборов
INSERT INTO pw_hw_params (hardware_id, code, name, vals, def, from_opt, per_sash, note, sort)
SELECT h.id, 'hinge_adj', 'Петли', 'adj=Регулируемые|fixed=Нерегулируемые', 'adj', NULL, 1,
  'Петли двери: регулируемые или нерегулируемые — в названии строки спецификации', 80
FROM pw_hardware h
WHERE h.kind = 'door'
  AND NOT EXISTS (SELECT 1 FROM pw_hw_params p WHERE p.hardware_id = h.id AND p.code = 'hinge_adj')
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items i WHERE i.hardware_id = h.id AND i.opt LIKE '%hinge_adj%');

INSERT INTO pw_hw_params (hardware_id, code, name, vals, def, from_opt, per_sash, note, sort)
SELECT h.id, 'grip', 'Гарнитур', 'std=Обычный|narrow=Узкий (для узкого профиля)', NULL, NULL, 1,
  'Гарнитур нажимной: обычный или узкий. «Авто» — по дорнмассу: до 30 мм узкий, иначе обычный', 90
FROM pw_hardware h
WHERE h.kind = 'door'
  AND NOT EXISTS (SELECT 1 FROM pw_hw_params p WHERE p.hardware_id = h.id AND p.code = 'grip')
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items i WHERE i.hardware_id = h.id AND i.opt LIKE '%grip%');

INSERT INTO pw_hw_params (hardware_id, code, name, vals, def, from_opt, per_sash, note, sort)
SELECT h.id, 'pz', 'Межосевое, мм', 'none=Не выбрано|85=85 мм|92=92 мм', 'none', NULL, 1,
  'Между осью ручки и осью цилиндра — в названии замка и гарнитура', 20
FROM pw_hardware h
WHERE h.kind = 'door'
  AND NOT EXISTS (SELECT 1 FROM pw_hw_params p WHERE p.hardware_id = h.id AND p.code = 'pz')
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items i WHERE i.hardware_id = h.id AND i.opt LIKE '%pz%');

INSERT INTO pw_hw_params (hardware_id, code, name, vals, def, from_opt, per_sash, note, sort)
SELECT h.id, 'bolt', 'Ригель', 'none=Не выбрано|no=Без ригеля|yes=С ригелем', 'none', NULL, 1,
  'Замок с ригелем или без — в названии замка', 30
FROM pw_hardware h
WHERE h.kind = 'door'
  AND NOT EXISTS (SELECT 1 FROM pw_hw_params p WHERE p.hardware_id = h.id AND p.code = 'bolt')
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items i WHERE i.hardware_id = h.id AND i.opt LIKE '%bolt%');

INSERT INTO pw_hw_params (hardware_id, code, name, vals, def, from_opt, per_sash, note, sort)
SELECT h.id, 'cyl_size', 'Размер сердцевины, мм',
  'none=Не выбран|30_30=30/30|30_35=30/35|35_35=35/35|30_40=30/40|35_40=35/40|35_45=35/45|40_40=40/40|40_45=40/45|45_45=45/45|40_50=40/50|45_55=45/55|50_50=50/50',
  'none', NULL, 1, 'Снаружи / внутри, от оси крепёжного винта — в названии барреля', 60
FROM pw_hardware h
WHERE h.kind = 'door'
  AND NOT EXISTS (SELECT 1 FROM pw_hw_params p WHERE p.hardware_id = h.id AND p.code = 'cyl_size')
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items i WHERE i.hardware_id = h.id AND i.opt LIKE '%cyl_size%');

INSERT INTO pw_hw_params (hardware_id, code, name, vals, def, from_opt, per_sash, note, sort)
SELECT h.id, 'cyl_color', 'Покрытие сердцевины', 'none=Не выбрано|ni=Никель|br=Латунь|cr=Хром', 'none', NULL, 1,
  'Цвет корпуса цилиндра — в названии барреля', 70
FROM pw_hardware h
WHERE h.kind = 'door'
  AND NOT EXISTS (SELECT 1 FROM pw_hw_params p WHERE p.hardware_id = h.id AND p.code = 'cyl_color')
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items i WHERE i.hardware_id = h.id AND i.opt LIKE '%cyl_color%');
