-- 075: ФУТУРУСС — ответные планки поворотно-откидной створки по каталогу (схемы 7.1–7.3, раздел 8.12.3).
--
-- 1. Угловая передача вверху у ручки (XU, U1, U2): её цапфа входит в периметральный зацеп — теперь она считается
--    в «зацепы на цапфу», как и рисуется на схеме сборки (было: «в откидной зацеп» — в списке на один зацеп меньше).
-- 2. Откидные зацепы XZSP и ZVO — ответная планка откидного шпингалета: стоят на раме внизу стороны ручки (было: вверху).
-- 3. Зацеп шпингалета Z.USP — только у поворотной створки; у поворотно-откидной шпингалет XUSP входит в откидной зацеп XZSP.
-- Меняется только то, что стоит как было в наборе (фирма не правила). Цены не меняются; число зацепов в расчётах — меняется.
SET NAMES utf8mb4;
SET @hw = (SELECT id FROM pw_hardware WHERE name = 'ФУТУРУСС ПВХ' ORDER BY id LIMIT 1);

UPDATE pw_hw_items SET strike_own = 0, note = 'цапфа — в периметральный зацеп (обновление 075)'
WHERE hardware_id = @hw AND slot = 'corner' AND opening = 'tilt_turn' AND lock_side = 'corner_th' AND sku IN ('XU', 'U1', 'U2') AND strike_own = 1;

UPDATE pw_hw_items SET lock_side = 'corner_bh'
WHERE hardware_id = @hw AND slot = 'striker' AND opening = 'tilt_turn' AND per = 'item' AND lock_side = 'corner_th' AND (sku LIKE 'XZSP.%' OR sku LIKE 'ZVO.%');

UPDATE pw_hw_items SET opening = 'turn'
WHERE hardware_id = @hw AND slot = 'striker' AND sku IN ('Z.USP.13', 'Z.USP.09') AND opening = 'tilt_turn,turn';

UPDATE pw_hw_items SET note = 'поворотно-откидная — в откидной зацеп XZSP, поворотная — в зацеп Z.USP (обновление 075)'
WHERE hardware_id = @hw AND slot = 'bolt' AND sku = 'XUSP' AND note = 'защёлкивается в зацеп Z.USP';
