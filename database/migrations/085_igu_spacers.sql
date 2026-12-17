-- 085: Стеклопакеты своего производства — раскрой спейсера (дистанционной рамки) и расход материалов стеклопакета.
--   pw_articles: у спейсера (роль «spacer») — ширина рамки (камеры), вид (алюминиевый / тёплый), бутил уже нанесён,
--     как собирать рамку (резка с уголками / гибка; пусто — из настроек). Длина хлыста — прежнее поле whip_len (3000/5000/6000).
--     Новые роли материалов (без новых строк справочника — цены и артикулы заводит фирма): spacer — спейсер (хлыст),
--     igu_key — угловой соединитель рамки, igu_joint — прямой соединитель, igu_butyl — бутил, igu_seal — тиокол
--     (вторичный герметик), igu_sieve — молекулярное сито. Соединители подбираются по ширине рамки (spacer_w).
--   Настройки (группа igu — «Сборка стеклопакетов»): глубина герметика, вычеты, длины хлыстов, пачка пилы, пропил,
--     нормы бутила, тиокола и сита; в закупку — выключено (список закупки остаётся прежним).
--   Участок цеха «Сборка стеклопакетов (рамки)» (view igu) — выключен, без этапа доски: «Готов» у заданий считается как раньше.
--   pw_glass.igu_own — «Своя сборка» у стеклопакета: 1 — собираем сами («Цена м²» — только стёкла, спейсер с запасом на раскрой
--     igu_spacer_waste_pct, бутил, тиокол, сито, уголки и соединители — строками в цене изделия; стеклопакет идёт в раскрой спейсера,
--     на участок сборки и в закупку материалов), 0 — заказной (цена м² — готовый стеклопакет). По умолчанию 0 у всех: цены всех
--     расчётов прежние, раскрой спейсера пуст, пока фирма не отметит свои стеклопакеты. Заказы, цены и настройки фирмы не трогаются.
SET NAMES utf8mb4;

-- 1. Спейсер у материала (пусто — не спейсер; добавляются, только если колонок ещё нет)
SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_articles' AND column_name = 'spacer_w');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_articles ADD COLUMN spacer_w DECIMAL(4,1) NULL COMMENT ''Спейсер и его соединители: ширина рамки (камеры), мм'' AFTER whip_len', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_articles' AND column_name = 'spacer_kind');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_articles ADD COLUMN spacer_kind VARCHAR(8) NULL COMMENT ''Спейсер: alu — алюминиевый, warm — тёплый (пусто — алюминиевый)'' AFTER spacer_w', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_articles' AND column_name = 'spacer_butyl');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_articles ADD COLUMN spacer_butyl TINYINT(1) NOT NULL DEFAULT 0 COMMENT ''Спейсер: 1 — бутил уже нанесён'' AFTER spacer_kind', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_articles' AND column_name = 'spacer_build');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_articles ADD COLUMN spacer_build VARCHAR(8) NULL COMMENT ''Спейсер: cut — 4 отрезка с уголками, bend — гибка из одного, пусто — из настроек'' AFTER spacer_butyl', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

-- Стеклопакет своей сборки (по умолчанию 0 — заказной, как раньше; у панелей и одинарного стекла не действует)
SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_glass' AND column_name = 'igu_own');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_glass ADD COLUMN igu_own TINYINT(1) NOT NULL DEFAULT 0 COMMENT ''Своя сборка: 1 — собираем сами (цена м² — только стёкла, рамка и герметики — по расчёту), 0 — заказной'' AFTER price_m2', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

-- 2. Настройки «Сборка стеклопакетов» (только если их нет; значения фирмы не трогаются)
INSERT INTO pw_settings (skey, value, label, grp, type, sort) VALUES
('igu_seal_depth', '4', 'Рамка от края стекла (глубина вторичного герметика), мм', 'igu', 'number', 10),
('igu_build_default', 'cut', 'Как собирать рамку, если у спейсера не задано', 'igu', 'choice', 20),
('igu_key_deduct', '6', 'Резка с уголками: укоротить отрезок с каждого конца, мм (проверьте по своим уголкам)', 'igu', 'number', 30),
('igu_bend_deduct', '0', 'Гибка: поправка длины рамки на один угол, мм', 'igu', 'number', 40),
('igu_spacer_pref', 'plain', 'Какой спейсер резать по умолчанию', 'igu', 'choice', 50),
('igu_bars_plain', '5000,6000', 'Хлысты спейсера без бутила, мм через запятую (если спейсера нет в справочнике)', 'igu', 'text', 60),
('igu_bars_butyl', '3000', 'Хлысты спейсера с бутилом, мм через запятую (если спейсера нет в справочнике)', 'igu', 'text', 70),
('igu_cut_mode', 'bundle', 'Раскрой спейсера', 'igu', 'choice', 80),
('igu_saw_bundle', '10', 'Пила режет за раз, хлыстов (размер пачки)', 'igu', 'number', 90),
('igu_kerf', '3', 'Пропил пилы спейсера, мм', 'igu', 'number', 100),
('igu_trim', '10', 'Обрезка начала хлыста спейсера, мм', 'igu', 'number', 110),
('igu_butyl_gm', '10', 'Бутил: грамм на 1 м рамки, обе стороны (только для спейсера без бутила)', 'igu', 'number', 120),
('igu_seal_density', '1.7', 'Тиокол (вторичный герметик): плотность, г/см³', 'igu', 'number', 130),
('igu_seal_ratio', '10', 'Тиокол: основа к отвердителю по весу — N к 1 (0 — не делить)', 'igu', 'number', 140),
('igu_sieve_gm', '2.2', 'Молекулярное сито: грамм на 1 м рамки на каждый мм её ширины', 'igu', 'number', 150),
('igu_sieve_sides', '4', 'Молекулярное сито засыпать', 'igu', 'choice', 160),
('igu_purchase', '0', 'Спейсер, герметики и соединители — в список закупки («Снабжение»)', 'igu', 'choice', 170),
('igu_spacer_waste_pct', '5', 'Своя сборка: запас спейсера на раскрой в цене, %', 'igu', 'number', 180)
ON DUPLICATE KEY UPDATE skey = skey;

-- 3. Участок цеха «Сборка стеклопакетов (рамки)»: выключен (включает фирма, которая собирает стеклопакеты сама), без этапа доски
INSERT IGNORE INTO pw_shop_stations (code, name, icon, view, stage, sort, active) VALUES
('igu', 'Сборка стеклопакетов (рамки)', '▤', 'igu', NULL, 67, 0);
