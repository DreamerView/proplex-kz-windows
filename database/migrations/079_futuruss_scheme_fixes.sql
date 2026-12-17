-- 079: ФУТУРУСС — схема сборки створки.
--
-- 1. Угловые передачи на замену: с двумя цапфами (XU12, U12, U22), с грибовидной (U2) и с роликовой (U1) — в угол вверху у ручки
--    (поворотно-откидная и улучшенная поворотная) и в угол внизу у ручки (низ «угловая передача»). Строки выключены (active = 0):
--    сами в расчёт не входят — только «Заменить на» и «+ деталь» на схеме сборки. Цена строки 0 — берётся из каталога артикулов.
--    Положение второй цапфы (v:55 на вертикальном плече и h:55 на горизонтальном) — ориентир, уточнить по чертежу каталога.
-- 2. Шпингалет откидной XUSP: опорная цапфа — на нижнем (горизонтальном) плече, 59 мм от угла фальца, плечо 80 мм;
--    откидной зацеп XZSP / ZVO под неё — на нижнем брусе рамы (было: цапфа на вертикальном плече, зацеп — сбоку).
--    Привод ножниц по низу (прижим от шпингалета) — сцепкой к концу нижнего плеча: отступ 20 → 80 мм.
-- Меняется только то, что стоит как было в наборе (фирма не правила). Цены и настройки не меняются.
SET NAMES utf8mb4;
SET @hw  = (SELECT id FROM pw_hardware WHERE name = 'ФУТУРУСС ПВХ' ORDER BY id LIMIT 1);
SET @cat = (SELECT id FROM pw_hw_catalogs WHERE name = 'ФУТУРУСС — фурнитура ПВХ (каталог ноябрь 2026)' ORDER BY id LIMIT 1);

-- 1. Варианты угловых передач. Тип цапф створки (параметр «Цапфы») — условием: к роликовым 11 мм — XU12, U22, U2;
--    к роликовым 8 мм — U12, U22, U2; к грибовидным — U12, U22, U1.
-- Угол вверху у ручки, поворотно-откидная
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, opt, locks, lock_side, mount_on,
  part_len, part_len2, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn', 'corner', 'шт', 1,
  CASE a.sku WHEN 'XU12' THEN 'cam=11' WHEN 'U12' THEN 'cam=8,v' WHEN 'U2' THEN 'cam=11,8' WHEN 'U1' THEN 'cam=v' ELSE NULL END,
  IF(a.sku IN ('XU12', 'U12', 'U22'), 2, 1), 'corner_th', 'sash',
  108, IF(a.sku IN ('XU12', 'U12', 'U22'), 108, 55), IF(a.sku IN ('XU12', 'U12', 'U22'), 'v:55,h:55', 'v:55'), 'item', 0,
  IF(a.sku IN ('XU12', 'U12', 'U22'), 'вариант для замены на схеме сборки (обновление 079); вторая цапфа — уточнить по каталогу',
    'вариант для замены на схеме сборки (обновление 079)'),
  CASE a.sku WHEN 'XU12' THEN 471 WHEN 'U12' THEN 472 WHEN 'U22' THEN 473 WHEN 'U2' THEN 474 ELSE 475 END, 0
FROM pw_hw_articles a
WHERE @hw IS NOT NULL AND a.catalog_id = @cat AND a.sku IN ('XU12', 'U12', 'U22', 'U2', 'U1')
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.slot = 'corner' AND x.sku = a.sku
    AND x.lock_side = 'corner_th' AND x.opening = 'tilt_turn' AND (x.active = 0 OR x.note LIKE '%обновление 079%'));

-- Угол вверху у ручки, поворотная улучшенная (схема 7.10)
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, opt, locks, lock_side, mount_on,
  part_len, part_len2, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'turn', 'corner', 'шт', 1,
  CONCAT_WS(' ', CASE a.sku WHEN 'XU12' THEN 'cam=11' WHEN 'U12' THEN 'cam=8,v' WHEN 'U2' THEN 'cam=11,8' WHEN 'U1' THEN 'cam=v' ELSE NULL END, 'turn=improved'),
  IF(a.sku IN ('XU12', 'U12', 'U22'), 2, 1), 'corner_th', 'sash',
  108, IF(a.sku IN ('XU12', 'U12', 'U22'), 108, 55), IF(a.sku IN ('XU12', 'U12', 'U22'), 'v:55,h:55', 'v:55'), 'item', 0,
  IF(a.sku IN ('XU12', 'U12', 'U22'), 'вариант для замены на схеме сборки (обновление 079); вторая цапфа — уточнить по каталогу',
    'вариант для замены на схеме сборки (обновление 079)'),
  CASE a.sku WHEN 'XU12' THEN 481 WHEN 'U12' THEN 482 WHEN 'U22' THEN 483 WHEN 'U2' THEN 484 ELSE 485 END, 0
FROM pw_hw_articles a
WHERE @hw IS NOT NULL AND a.catalog_id = @cat AND a.sku IN ('XU12', 'U12', 'U22', 'U2', 'U1')
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.slot = 'corner' AND x.sku = a.sku
    AND x.lock_side = 'corner_th' AND x.opening = 'turn' AND (x.active = 0 OR x.note LIKE '%обновление 079%'));

-- Угол внизу у ручки (низ «угловая передача», схема 7.3): одна цапфа — в откидной зацеп, вторая — в периметральный
INSERT INTO pw_hw_items (hardware_id, article_id, sku, name, opening, slot, unit, qty, opt, locks, lock_side, mount_on,
  part_len, part_len2, cam_pos, per, strike_own, note, sort, active)
SELECT @hw, a.id, a.sku, a.name, 'tilt_turn,turn', 'corner', 'шт', 1,
  CONCAT_WS(' ', 'bottom=corner', CASE a.sku WHEN 'XU12' THEN 'cam=11' WHEN 'U12' THEN 'cam=8,v' WHEN 'U2' THEN 'cam=11,8' WHEN 'U1' THEN 'cam=v' ELSE NULL END,
    'opening=tilt_turn|turn=improved'),
  IF(a.sku IN ('XU12', 'U12', 'U22'), 2, 1), 'corner_bh', 'sash',
  108, IF(a.sku IN ('XU12', 'U12', 'U22'), 108, 55), IF(a.sku IN ('XU12', 'U12', 'U22'), 'v:55,h:55', 'h:55'), 'item', 0,
  IF(a.sku IN ('XU12', 'U12', 'U22'), 'вариант для замены на схеме сборки (обновление 079); вторая цапфа — уточнить по каталогу',
    'вариант для замены на схеме сборки (обновление 079)'),
  CASE a.sku WHEN 'XU12' THEN 511 WHEN 'U12' THEN 512 WHEN 'U22' THEN 513 WHEN 'U2' THEN 514 ELSE 515 END, 0
FROM pw_hw_articles a
WHERE @hw IS NOT NULL AND a.catalog_id = @cat AND a.sku IN ('XU12', 'U12', 'U22', 'U2', 'U1')
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = @hw AND x.slot = 'corner' AND x.sku = a.sku
    AND x.lock_side = 'corner_bh' AND x.opening = 'tilt_turn,turn' AND (x.active = 0 OR x.note LIKE '%обновление 079%'));

-- 2. Шпингалет XUSP: цапфа — на нижнем плече (было v:59, плечо 20 мм)
UPDATE pw_hw_items SET part_len2 = 80, cam_pos = 'h:59'
WHERE hardware_id = @hw AND slot = 'bolt' AND sku = 'XUSP' AND lock_side = 'corner_bh'
  AND part_len = 108 AND part_len2 = 20 AND cam_pos = 'v:59';

-- Привод ножниц по низу — от конца нижнего плеча XUSP (только если шпингалет теперь с плечом 80 мм)
SET @xusp80 = (SELECT COUNT(*) FROM pw_hw_items WHERE hardware_id = @hw AND slot = 'bolt' AND sku = 'XUSP' AND lock_side = 'corner_bh'
  AND part_len2 = 80 AND cam_pos = 'h:59');
UPDATE pw_hw_items SET part_from = 80
WHERE hardware_id = @hw AND @xusp80 > 0 AND slot = 'aux_drive' AND lock_side = 'bottom' AND part_from = 20 AND opt LIKE '%bottom=latch%'
  AND sku IN ('XPNB.400-1', 'XPNB.600-1', 'XPNB.800-2', 'PNB.400-1', 'PNB.600-1', 'PNB.800-2', 'PNB.400-1.V', 'PNB.600-1.V', 'PNB.800-2.V');
