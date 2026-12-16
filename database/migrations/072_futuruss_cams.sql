-- 072: ФУТУРУСС — точные длины деталей и положения цапф по таблицам и чертежам каталога (ноябрь 2026, разделы 8.1–8.7).
-- Раньше цапфы на чертеже створки ставились равномерно по стороне; теперь — где они стоят на детали.
--
-- Формат «Цапфы, мм» (cam_pos) у состава:
--   120,340      — мм от начала детали (как раньше);
--   v:55 / h:55  — у угловой: на вертикальном / горизонтальном плече, мм от угла фальца;
--   g:400        — высота ручки от низа фальца створки (G2 в каталоге) — привод ставится по ней;
--   +118 / -349  — цапфа выше / ниже оси ручки (B, C, D, F в каталоге). Без g: — ручка по середине стороны.
-- Меняются только строки, где цапфы не заданы вручную (пусто или прежние ориентиры h:90 / v:100 / h:40).
SET NAMES utf8mb4;
SET @cat = (SELECT id FROM pw_hw_catalogs WHERE name = 'ФУТУРУСС — фурнитура ПВХ (каталог ноябрь 2026)' ORDER BY id LIMIT 1);

-- Длина детали в каталоге артикулов (A)
UPDATE pw_hw_articles SET part_len = CASE
  WHEN sku = 'PO.740' THEN 525
  WHEN sku IN ('XPO.800-1', 'POM.800-1', 'XPO.800-1.V') THEN 600
  WHEN sku IN ('XPO.1200-1', 'POM.1200-1', 'XPO.1200-1.V') THEN 985
  WHEN sku = 'XPO.1300-1' THEN 1085
  WHEN sku IN ('XPO.1450-1', 'XPO.1450-2') THEN 1235
  WHEN sku IN ('XPO.1600-2', 'POM.1600-2', 'XPO.1600-2.V', 'XPO.1600-2.D25') THEN 1385
  WHEN sku IN ('XPO.2000-2', 'POM.2000-2', 'XPO.2000-2.V') THEN 1785
  WHEN sku IN ('XPO.2400-4', 'POM.2400-4', 'XPO.2400-4.V') THEN 2185
  WHEN sku = 'XPOK.800-1' THEN 782
  WHEN sku = 'XPOK.1200-2' THEN 1182
  WHEN sku IN ('XPP.250-2', 'PP.250-2') THEN 250
  WHEN sku IN ('XPP.400-2', 'PP.400-2') THEN 400
  WHEN sku IN ('XPP.600-2', 'PP.600-2') THEN 600
  WHEN sku IN ('XPP.800-2', 'PP.800-2') THEN 800
  WHEN sku IN ('XPP.1000-3', 'PP.1000-3') THEN 1000
  WHEN sku IN ('XPP.1200-3', 'PP.1200-3') THEN 1200
  WHEN sku IN ('XPP.1400-3', 'PP.1400-3') THEN 1400
  WHEN sku IN ('XPP.1600-4', 'PP.1600-4') THEN 1600
  WHEN sku IN ('XPP.1800-4', 'PP.1800-4') THEN 1800
  WHEN sku IN ('XPP.2000-4', 'PP.2000-4') THEN 2000
  WHEN sku IN ('XU', 'XUU', 'UU', 'U1', 'U2', 'XUSP') THEN 108
  WHEN sku = 'NO.600' THEN 492
  WHEN sku = 'NO.700' THEN 592
  WHEN sku IN ('XNO.800-1', 'XNO.800-1.K', 'NO.800-1', 'NO.800-1.V') THEN 692
  WHEN sku IN ('XNO.1000-1', 'NO.1000-1', 'NO.1000-1.V') THEN 892
  WHEN sku IN ('XNO.1200-1', 'NO.1200-1', 'NO.1200-1.V') THEN 1091
  WHEN sku IN ('XNO.1400-1', 'NO.1400-1', 'NO.1400-1.V') THEN 1292
  WHEN sku IN ('XPNB.400-1', 'XPNB.400-2', 'PNB.400-1', 'PNB.400-2', 'PNB.400-1.V', 'PNB.400-2.V') THEN 448
  WHEN sku IN ('XPNB.600-1', 'XPNB.600-2', 'PNB.600-1', 'PNB.600-2', 'PNB.600-1.V', 'PNB.600-2.V') THEN 648
  WHEN sku IN ('XPNB.800-2', 'PNB.800-2', 'PNB.800-2.V') THEN 848
  WHEN sku IN ('XU.400-1', 'UB.400-1', 'UB.400-1.V', 'XUF.400-1', 'UF.400-1', 'UF.400-1.V') THEN 400
  WHEN sku IN ('XU.600-1', 'UB.600-1', 'UB.600-1.V') THEN 600
  WHEN sku = 'XU.400-1U' THEN 397
  ELSE part_len END
WHERE catalog_id = @cat;

-- Правила состава: длина, плечи, отступ и цапфы
-- Поворотно-откидные приводы — по высоте ручки G2, цапфы от оси ручки
UPDATE pw_hw_items i JOIN pw_hw_articles a ON a.id = i.article_id AND a.catalog_id = @cat
SET i.part_len = a.part_len, i.cam_pos = CASE
    WHEN a.sku = 'PO.740' THEN 'g:370'
    WHEN a.sku IN ('XPO.800-1', 'POM.800-1', 'XPO.800-1.V', 'XPOK.800-1') THEN 'g:400,+118'
    WHEN a.sku IN ('XPO.1200-1', 'POM.1200-1', 'XPO.1200-1.V') THEN 'g:600,+118'
    WHEN a.sku = 'XPO.1300-1' THEN 'g:650,+118'
    WHEN a.sku = 'XPO.1450-1' THEN 'g:725,+118'
    WHEN a.sku = 'XPO.1450-2' THEN 'g:725,+118,-349'
    WHEN a.sku IN ('XPO.1600-2', 'POM.1600-2') THEN 'g:800,+118,-349'
    WHEN a.sku IN ('XPO.1600-2.V', 'XPO.1600-2.D25') THEN 'g:725,+118,-350'
    WHEN a.sku IN ('XPO.2000-2', 'POM.2000-2', 'XPO.2000-2.V') THEN 'g:1000,+321,-350'
    WHEN a.sku IN ('XPO.2400-4', 'POM.2400-4', 'XPO.2400-4.V') THEN 'g:1200,+321,-350,+750,-750'
    WHEN a.sku = 'XPOK.1200-2' THEN 'g:600,+118,-350'
    ELSE i.cam_pos END
WHERE i.slot = 'drive' AND i.lock_side = 'handle' AND (i.cam_pos IS NULL OR i.cam_pos = '')
  AND a.sku IN ('PO.740', 'XPO.800-1', 'POM.800-1', 'XPO.800-1.V', 'XPOK.800-1', 'XPO.1200-1', 'POM.1200-1', 'XPO.1200-1.V', 'XPO.1300-1',
    'XPO.1450-1', 'XPO.1450-2', 'XPO.1600-2', 'POM.1600-2', 'XPO.1600-2.V', 'XPO.1600-2.D25', 'XPO.2000-2', 'POM.2000-2', 'XPO.2000-2.V',
    'XPO.2400-4', 'POM.2400-4', 'XPO.2400-4.V', 'XPOK.1200-2');

-- Поворотные приводы (ручка по середине стороны): B и D — в одну сторону от ручки, C и F — в другую
UPDATE pw_hw_items i JOIN pw_hw_articles a ON a.id = i.article_id AND a.catalog_id = @cat
SET i.part_len = a.part_len, i.cam_pos = CASE
    WHEN a.sku IN ('XPP.250-2', 'PP.250-2') THEN '+66,-84'
    WHEN a.sku IN ('XPP.400-2', 'PP.400-2') THEN '+134,-166'
    WHEN a.sku IN ('XPP.600-2', 'PP.600-2') THEN '+242,-258'
    WHEN a.sku IN ('XPP.800-2', 'PP.800-2') THEN '+342,-358'
    WHEN a.sku IN ('XPP.1000-3', 'PP.1000-3') THEN '+442,-458,+137'
    WHEN a.sku IN ('XPP.1200-3', 'PP.1200-3') THEN '+542,-558,+137'
    WHEN a.sku IN ('XPP.1400-3', 'PP.1400-3') THEN '+642,-658,+92'
    WHEN a.sku IN ('XPP.1600-4', 'PP.1600-4') THEN '+742,-758,+187,-203'
    WHEN a.sku IN ('XPP.1800-4', 'PP.1800-4') THEN '+842,-858,+267,-283'
    WHEN a.sku IN ('XPP.2000-4', 'PP.2000-4') THEN '+942,-958,+267,-283'
    ELSE i.cam_pos END
WHERE i.slot = 'drive' AND (i.cam_pos IS NULL OR i.cam_pos = '') AND a.sku LIKE '%PP.%';

-- Угловые передачи: плечи 108,5 мм, цапфа в 55 мм от угла (вверху — на вертикальном плече, внизу — на горизонтальном, схема 7.1)
UPDATE pw_hw_items i JOIN pw_hw_articles a ON a.id = i.article_id AND a.catalog_id = @cat
SET i.part_len = 108, i.part_len2 = CASE WHEN a.sku IN ('XUU', 'UU') THEN 20 WHEN a.sku IN ('U1', 'U2') THEN 55 ELSE 108 END,
    i.cam_pos = CASE WHEN i.lock_side IN ('corner_th', 'corner_tp') THEN 'v:55' ELSE 'h:55' END,
    i.locks = GREATEST(i.locks, 1)
WHERE i.slot = 'corner' AND a.sku IN ('XU', 'XUU', 'UU', 'U1', 'U2') AND (i.cam_pos IS NULL OR i.cam_pos IN ('', 'h:90', 'v:100'));

-- Шпингалет откидной XUSP: вертикаль 108,5 мм, цапфа в 59 мм от низа фальца
UPDATE pw_hw_items i JOIN pw_hw_articles a ON a.id = i.article_id AND a.catalog_id = @cat
SET i.part_len = 108, i.part_len2 = 20, i.cam_pos = 'v:59'
WHERE a.sku = 'XUSP' AND (i.cam_pos IS NULL OR i.cam_pos IN ('', 'h:40'));

-- Ножницы: от угла петель по верху, цапфа — B мм от стороны петель
UPDATE pw_hw_items i JOIN pw_hw_articles a ON a.id = i.article_id AND a.catalog_id = @cat
SET i.part_len = a.part_len, i.part_from = 0, i.cam_pos = CASE
    WHEN a.sku IN ('XNO.800-1', 'NO.800-1.V') THEN '421'
    WHEN a.sku IN ('XNO.800-1.K', 'NO.800-1') THEN '321'
    WHEN a.sku IN ('XNO.1000-1', 'NO.1000-1', 'NO.1000-1.V') THEN '580'
    WHEN a.sku IN ('XNO.1200-1', 'NO.1200-1', 'NO.1200-1.V') THEN '730'
    WHEN a.sku IN ('XNO.1400-1', 'NO.1400-1') THEN '731'
    WHEN a.sku = 'NO.1400-1.V' THEN '730'
    ELSE i.cam_pos END
WHERE i.slot = 'scissors' AND (i.cam_pos IS NULL OR i.cam_pos = '')
  AND a.sku IN ('NO.600', 'NO.700', 'XNO.800-1', 'XNO.800-1.K', 'NO.800-1', 'NO.800-1.V', 'XNO.1000-1', 'NO.1000-1', 'NO.1000-1.V',
    'XNO.1200-1', 'NO.1200-1', 'NO.1200-1.V', 'XNO.1400-1', 'NO.1400-1', 'NO.1400-1.V');

-- Приводы ножниц: висят от верхнего угла петель (A от фальца), цапфы B и C мм от верха → от низа детали A−B+1 и A−C+1
-- (отступ −1 — «от верхнего конца стороны», деталь на 1 мм ниже угла; +1 возвращает цапфу точно на B и C от верха)
UPDATE pw_hw_items i JOIN pw_hw_articles a ON a.id = i.article_id AND a.catalog_id = @cat
SET i.part_len = a.part_len, i.part_from = -1, i.cam_pos = CASE
    WHEN a.sku IN ('XPNB.400-1', 'PNB.400-1', 'XPNB.600-1', 'PNB.600-1') THEN '68'
    WHEN a.sku IN ('PNB.400-1.V', 'PNB.600-1.V') THEN '69'
    WHEN a.sku IN ('XPNB.400-2', 'PNB.400-2') THEN '68,319'
    WHEN a.sku = 'PNB.400-2.V' THEN '69,319'
    WHEN a.sku IN ('XPNB.600-2', 'PNB.600-2') THEN '68,519'
    WHEN a.sku = 'PNB.600-2.V' THEN '69,519'
    WHEN a.sku IN ('XPNB.800-2', 'PNB.800-2') THEN '68,719'
    WHEN a.sku = 'PNB.800-2.V' THEN '69,719'
    ELSE i.cam_pos END
WHERE i.slot = 'scissors_drive' AND (i.cam_pos IS NULL OR i.cam_pos = '') AND a.sku LIKE '%PNB.%';

-- Удлинители привода ножниц: под приводом ножниц 800 (верх удлинителя — в 848 мм от верха), цапфа в 69 мм от свободного (нижнего) конца
UPDATE pw_hw_items i JOIN pw_hw_articles a ON a.id = i.article_id AND a.catalog_id = @cat
SET i.part_len = a.part_len, i.part_from = -848, i.cam_pos = '69'
WHERE i.slot = 'ext' AND i.lock_side = 'hinge' AND (i.cam_pos IS NULL OR i.cam_pos = '')
  AND a.sku IN ('XU.400-1', 'UB.400-1', 'UB.400-1.V', 'XU.600-1', 'UB.600-1', 'UB.600-1.V');

-- Удлинитель с рубкой XU.400-1U: цапфа в 55 мм от сцепки (B = 342 от рубленого конца)
UPDATE pw_hw_items i JOIN pw_hw_articles a ON a.id = i.article_id AND a.catalog_id = @cat
SET i.part_len = 397, i.cam_pos = '55'
WHERE a.sku = 'XU.400-1U' AND (i.cam_pos IS NULL OR i.cam_pos = '');

-- Удлинитель продляемый XUF/UF 400 (низ и верх): сцепкой к угловой передаче (плечо 108,5), цапфа в 55 мм от сцепки (B = 345 от свободного конца)
UPDATE pw_hw_items i JOIN pw_hw_articles a ON a.id = i.article_id AND a.catalog_id = @cat
SET i.part_len = 400, i.part_from = 108, i.cam_pos = '55'
WHERE i.slot = 'ext' AND i.lock_side = 'bottom' AND (i.cam_pos IS NULL OR i.cam_pos = '') AND a.sku IN ('XUF.400-1', 'UF.400-1', 'UF.400-1.V');
UPDATE pw_hw_items i JOIN pw_hw_articles a ON a.id = i.article_id AND a.catalog_id = @cat
SET i.part_len = 400, i.part_from = -108, i.cam_pos = '345'
WHERE i.slot = 'ext' AND i.lock_side = 'top' AND (i.cam_pos IS NULL OR i.cam_pos = '') AND a.sku IN ('XUF.400-1', 'UF.400-1', 'UF.400-1.V');
