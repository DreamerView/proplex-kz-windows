-- 082: AGB ARTech ПВХ — детали и цапфы по техкаталогу ARTech (листы данных деталей и каталог ПВХ 2026), схема сборки — как на листе.
-- Угловые 30×125 и 125×125: цапфа 65 мм от угла (листы A50302), плечо узкой — 32 мм; у низкой створки (FFH < 470, с. 87 и 95)
-- угловые 30×125 повёрнуты — плечо 125 с цапфой по верху (по низу), 125×125 — от FFH 470. Угловая откидная 185×125: цапфа откидывания
-- 65 мм и запорная 129 мм на нижнем плече, одна противовзломная планка между ними (лист A50320). Приводы GR5–GR6 — цапфы по листу A50111.
-- Ножницы на створке рубятся по месту — от угла петель до плеча угловой у ручки, без зазора (длина без рубки и наименьшая после рубки —
-- лист A50510), у GR4–GR5 цапфа 66 мм от петли работает по ножницам на раме — своей планки у неё нет. Ножницы на раме — длина рычага
-- до шарнира (верхняя петля створки — уголок на них, лист A5191x/A5192x): схема рисует их парой с ножницами на створке.
-- Привод ножниц — вертикальная угловая у петель: плечо 184 мм, цапфа 129 мм от верха (лист A50330), удлинители — сцепкой под ней,
-- цапфа удлинителя 59 мм от нижнего стыка (A51803), конечного — 58,5 мм от свободного конца (A50401). Блокиратор DSS — 95 мм выше
-- оси ручки, его ответная планка — 66,5 мм (лист DSS). Где в каталоге числа нет — оценка остаётся, в примечании строки сказано.
-- Поворотная створка собирается из деталей листа, как в 081 (ножницы на раме — её верхняя петля); в каталоге (с. 51) у поворотной
-- свой набор (запор только поворотный мод. 502, петля створки и рамы) — его артикулов на листе и в прайсе нет.
-- Меняются только строки набора, где ещё стоят значения 081 (свои правки пользователя не трогаются), цены не меняются.
SET NAMES utf8mb4;

SET @cat = (SELECT id FROM pw_hw_catalogs WHERE name = 'AGB ARTech — фурнитура ПВХ (прайс 2026)' ORDER BY id LIMIT 1);
SET @hw = (SELECT id FROM pw_hardware WHERE name = 'AGB ARTech ПВХ' ORDER BY id LIMIT 1);

-- Артикул привода ножниц: длина вертикального плеча 183,5 + 0,5 мм стык (лист A50330)
UPDATE pw_hw_articles SET part_len = 184
WHERE catalog_id = @cat AND sku = 'A503300100' AND part_len = 185;

-- Ножницы на раме: уголок шарнира на них — верхняя петля створки (отдельного артикула нет)
UPDATE pw_hw_articles SET name = REPLACE(name, ' мм (ось 13', ' мм, с верхней петлёй створки (ось 13')
WHERE catalog_id = @cat AND sku IN ('A519213601', 'A519223601', 'A519213602', 'A519223602', 'A519213603', 'A519223603', 'A519213604', 'A519223604')
  AND name LIKE 'Ножницы на раме _ %мм (ось 13, фальц 20)' AND name NOT LIKE '%верхней петлёй%';
UPDATE pw_hw_items SET name = REPLACE(name, ' мм (ось 13', ' мм, с верхней петлёй створки (ось 13')
WHERE hardware_id = @hw AND slot = 'scissors' AND mount_on = 'frame'
  AND sku IN ('A519213601', 'A519223601', 'A519213602', 'A519223602', 'A519213603', 'A519223603', 'A519213604', 'A519223604')
  AND name LIKE 'Ножницы на раме _ %мм (ось 13, фальц 20)' AND name NOT LIKE '%верхней петлёй%';

-- 1.1 угловая 30×125: цапфа на плече 125 — 65 мм от угла, узкое плечо 32 мм (лист A50302.01.01). Каталог (с. 95) ставит её
-- по-разному: у узкой створки (FFB < 362) плечо 30 — по верху (по низу), плечо 125 с цапфой — по стороне ручки (FFB от 277);
-- у низкой (FFH < 470 — с. 87: обе угловые у ручки 30×125) — наоборот: плечо 30 по стороне ручки, плечо 125 с цапфой — по верху
-- (по низу), FFH от 357; ножницы на створке рубятся до плеча 125 — без зазора. Узкая — так, как в наборе (вертикальное плечо 125)
UPDATE pw_hw_items SET cam_pos = 'v:65', part_len2 = 32,
  note = REPLACE(note, '; цапфы ориентировочно — уточните по техкаталогу', '; цапфа 65 мм от угла — лист A50302')
WHERE hardware_id = @hw AND sku = 'A503020101' AND slot = 'corner' AND w_from IS NULL AND w_to = 361
  AND ((lock_side = 'corner_th' AND opening = 'tilt_turn,turn') OR (lock_side = 'corner_bh' AND opening = 'turn'))
  AND cam_pos = 'v:70' AND part_len = 125 AND part_len2 = 30;
-- Низкая (до FFH 469, было до 439) — повёрнута: плечо 32 по стороне ручки, плечо 125 с цапфой 65 мм — по верху (по низу).
-- Низ поворотно-откидной без откидной 185×125 (FFH < 610) — тоже плечом 125 по низу: цапфа на нижнем плече работает
-- как цапфа откидывания. У узкой (FFB < 347) — только до FFH 609: выше привод своей группы до плеча 32 не достаёт
-- (каталог даёт там нерасширяемую 185×125 A50320.02.00 — её нет в прайсе, строка ниже)
UPDATE pw_hw_items SET part_len = 32, part_len2 = 125, cam_pos = 'h:65',
  h_to = IF(h_to = 439, 469, IF(lock_side = 'corner_bh' AND opening = 'tilt_turn' AND w_from IS NULL AND h_to IS NULL, 609, h_to)),
  note = CONCAT(REPLACE(REPLACE(note, '; цапфы ориентировочно — уточните по техкаталогу', ''), 'низкая поворотная створка', 'низкая поворотная створка (FFH < 470)'),
    IF(lock_side = 'corner_bh' AND opening = 'tilt_turn',
      IF(w_to = 346, '; до FFH 609: плечо 125 по низу — цапфа откидывания 65 мм от угла (лист A50302)', '; плечо 125 по низу — цапфа откидывания 65 мм от угла (лист A50302)'),
      '; плечо 32 по стороне ручки, 125 с цапфой 65 мм — по горизонтали (с. 87, 95)'))
WHERE hardware_id = @hw AND sku = 'A503020101' AND slot = 'corner' AND cam_pos = 'v:70' AND part_len = 125 AND part_len2 = 30
  AND ((lock_side = 'corner_th' AND opening = 'tilt_turn,turn' AND w_from = 362 AND h_to = 439)
    OR (lock_side = 'corner_bh' AND opening = 'turn' AND w_from = 362 AND h_to = 439)
    OR (lock_side = 'corner_bh' AND opening = 'tilt_turn' AND w_from = 347 AND h_to = 609)
    OR (lock_side = 'corner_bh' AND opening = 'tilt_turn' AND w_from IS NULL AND w_to = 346));
-- Узкая поворотно-откидная от FFH 610: 30×125 плечом 125 по стороне ручки (как в 081), цапфа 65 мм от угла — привод сцепляется
-- без зазора; откидной цапфы на нижнем брусе у неё нет — по каталогу здесь A50320.02.00 (185×125, FFB от 277), в прайсе её нет
INSERT INTO pw_hw_items (hardware_id, article_id, opening, slot, sku, name, unit, qty, price, w_from, w_to, h_from, h_to, kg_from, kg_to, opt,
  screws, screw_id, locks, lock_side, mount_on, color_by, part_len, part_len2, part_from, cam_pos, per, strike_own, note, sort, active)
SELECT i.hardware_id, i.article_id, i.opening, i.slot, i.sku, i.name, i.unit, i.qty, i.price, i.w_from, i.w_to, 610, NULL, i.kg_from, i.kg_to, i.opt,
  i.screws, i.screw_id, i.locks, i.lock_side, i.mount_on, i.color_by, 125, 32, i.part_from, 'v:65', i.per, i.strike_own,
  'узкая створка от FFH 610: плечо 125 по стороне ручки, цапфа 65 мм от угла (лист A50302); в каталоге — откидная 185×125 A50320.02.00, в прайсе нет',
  i.sort, i.active
FROM pw_hw_items i
WHERE i.hardware_id = @hw AND i.sku = 'A503020101' AND i.slot = 'corner' AND i.lock_side = 'corner_bh' AND i.opening = 'tilt_turn'
  AND i.w_from IS NULL AND i.w_to = 346 AND i.h_from IS NULL AND i.h_to = 609 AND i.cam_pos = 'h:65' AND i.part_len = 32 AND i.part_len2 = 125
  AND NOT EXISTS (SELECT 1 FROM pw_hw_items x WHERE x.hardware_id = i.hardware_id AND x.sku = 'A503020101' AND x.slot = 'corner'
    AND x.lock_side = 'corner_bh' AND x.opening = 'tilt_turn' AND x.w_to = 346 AND x.h_from = 610);

-- Угловые 125×125 у ручки — от FFH 470 (с. 87: ниже — обе 30×125)
UPDATE pw_hw_items SET h_from = 470
WHERE hardware_id = @hw AND sku IN ('A503020102', 'A503020202') AND slot = 'corner' AND lock_side IN ('corner_th', 'corner_bh')
  AND w_from = 362 AND h_from = 440 AND h_to IS NULL;

-- 1.2 угловая 125×125, 1 цапфа (сверху; у поворотной — и снизу): цапфа на горизонтальном плече 65 мм от угла
UPDATE pw_hw_items SET cam_pos = 'h:65',
  note = IF(note = 'цапфы ориентировочно — уточните по техкаталогу', 'цапфа 65 мм от угла — лист A50302.01.02',
    REPLACE(note, '; цапфы ориентировочно — уточните по техкаталогу', '; цапфа 65 мм от угла — лист A50302.01.02'))
WHERE hardware_id = @hw AND sku = 'A503020102' AND slot = 'corner' AND lock_side IN ('corner_th', 'corner_bh')
  AND cam_pos = 'h:70' AND part_len = 125 AND part_len2 = 125;

-- 1.3 угловая 125×125, 2 цапфы (противовзлом): по цапфе на каждом плече, 65 мм от угла
UPDATE pw_hw_items SET cam_pos = 'h:65,v:65', note = IF(note = 'цапфы ориентировочно — уточните по техкаталогу', 'цапфы 65 мм от угла на обоих плечах — лист A50302.02.02', note)
WHERE hardware_id = @hw AND sku = 'A503020202' AND slot = 'corner' AND lock_side = 'corner_th'
  AND cam_pos = 'h:70,v:70' AND part_len = 125 AND part_len2 = 125;

-- 1.4 угловая откидная 185×125: цапфа откидывания 65 мм и запорная 129 мм на нижнем плече; «~» — у запорной своей планки нет,
-- одна противовзломная планка на обе — между ними (лист A50320, число цапф в составе — 1, как было)
UPDATE pw_hw_items SET cam_pos = 'h:65,h:129~',
  note = IF(note = 'цапфа откидывания 64 мм и запорная — одна противовзломная планка между ними',
    'цапфа откидывания 65 мм и запорная 129 мм от угла на нижнем плече — одна противовзломная планка между ними (лист A50320)', note)
WHERE hardware_id = @hw AND sku = 'A503200201' AND slot = 'corner' AND lock_side = 'corner_bh'
  AND cam_pos = 'h:95' AND part_len = 125 AND part_len2 = 185;

-- 2.1 приводы GR5 и GR6: цапфы от оси ручки по листу A50111 (cremonesi, с. 66–67)
UPDATE pw_hw_items SET cam_pos = 'g:1005,-300,+300', note = IF(note = 'цапфы ориентировочно — уточните по техкаталогу', 'цапфы 300 мм ниже и выше оси ручки — лист A50111', note)
WHERE hardware_id = @hw AND sku = 'A501111515' AND slot = 'drive' AND cam_pos = 'g:1005,-115,+300';
UPDATE pw_hw_items SET cam_pos = 'g:1255,-660,-300,+300,+660', note = IF(note = 'цапфы ориентировочно — уточните по техкаталогу', 'цапфы 660 и 300 мм ниже и выше оси ручки — лист A50111', note)
WHERE hardware_id = @hw AND sku = 'A501111516' AND slot = 'drive' AND cam_pos = 'g:1255,-115,+300,-600,+750';

-- 3.1 ножницы на створке: длина без рубки (L) и наименьшая после рубки («Плечо 2» — деталь рубится по месту, лист A50510:
-- рубка со стороны угловой до 128 мм у GR1–2 и до 210 мм у GR3–5)
UPDATE pw_hw_items SET part_len = 365, part_len2 = 237
WHERE hardware_id = @hw AND sku = 'A505100001' AND slot = 'scissors' AND mount_on = 'sash' AND part_len = 150 AND part_len2 IS NULL AND part_from = 0;
UPDATE pw_hw_items SET part_len = 479, part_len2 = 351
WHERE hardware_id = @hw AND sku = 'A505100002' AND slot = 'scissors' AND mount_on = 'sash' AND part_len = 331 AND part_len2 IS NULL AND part_from = 0;
UPDATE pw_hw_items SET part_len = 679, part_len2 = 469
WHERE hardware_id = @hw AND sku = 'A505100003' AND slot = 'scissors' AND mount_on = 'sash' AND part_len = 449 AND part_len2 IS NULL AND part_from = 0;
-- GR4–GR5: цапфа 66 мм от петли прижимает по ножницам на раме (лист A5191x, регулировка прижима) — «*»: своей ответной планки нет
UPDATE pw_hw_items SET part_len = 879, part_len2 = 669, cam_pos = '66*', strike_own = 1,
  note = IF(note = 'цапфы ориентировочно — уточните по техкаталогу', 'цапфа 66 мм от петли — по ножницам на раме, своей ответной планки нет (листы A50510, A5191x)', note)
WHERE hardware_id = @hw AND sku = 'A505100004' AND slot = 'scissors' AND mount_on = 'sash' AND part_len = 649 AND part_len2 IS NULL AND part_from = 0
  AND cam_pos = '580' AND strike_own = 0;
UPDATE pw_hw_items SET part_len = 1079, part_len2 = 869, cam_pos = '66*', strike_own = 1,
  note = IF(note = 'цапфы ориентировочно — уточните по техкаталогу', 'цапфа 66 мм от петли — по ножницам на раме, своей ответной планки нет (листы A50510, A5191x)', note)
WHERE hardware_id = @hw AND sku = 'A505100005' AND slot = 'scissors' AND mount_on = 'sash' AND part_len = 849 AND part_len2 IS NULL AND part_from = 0
  AND cam_pos = '730' AND strike_own = 0;

-- 3.2 ножницы на раме: длина рычага до шарнира — схема ставит их парой к ножницам на створке (лист A5191x: 209 / 272,5 / 370 / 446;
-- для ПВХ A5192x геометрия принята такой же)
UPDATE pw_hw_items SET part_len = 209, note = IF(note IS NULL, 'рычаг 209 мм до шарнира (лист A5191x — для ПВХ принят таким же)', note)
WHERE hardware_id = @hw AND sku IN ('A519213601', 'A519223601') AND slot = 'scissors' AND mount_on = 'frame' AND part_len IS NULL;
UPDATE pw_hw_items SET part_len = 273, note = IF(note IS NULL, 'рычаг 272,5 мм до шарнира (лист A5191x — для ПВХ принят таким же)', note)
WHERE hardware_id = @hw AND sku IN ('A519213602', 'A519223602') AND slot = 'scissors' AND mount_on = 'frame' AND part_len IS NULL;
UPDATE pw_hw_items SET part_len = 370, note = IF(note IS NULL, 'рычаг 370 мм до шарнира (лист A5191x — для ПВХ принят таким же)', note)
WHERE hardware_id = @hw AND sku IN ('A519213603', 'A519223603') AND slot = 'scissors' AND mount_on = 'frame' AND part_len IS NULL;
UPDATE pw_hw_items SET part_len = 446, note = IF(note IS NULL, 'рычаг 446 мм до шарнира (лист A5191x — для ПВХ принят таким же)', note)
WHERE hardware_id = @hw AND sku IN ('A519213604', 'A519223604') AND slot = 'scissors' AND mount_on = 'frame' AND part_len IS NULL;

-- 4.1 привод ножниц — вертикальная угловая у петель: короткое плечо под ножницами (≈105 мм — оценка по чертежу, в листе размера нет),
-- вертикальное 184 мм, цапфа 129 мм от верха (лист A50330)
UPDATE pw_hw_items SET lock_side = 'corner_tp', part_len = 184, part_len2 = 105, part_from = NULL, cam_pos = 'v:129',
  note = IF(note = 'цапфы ориентировочно — уточните по техкаталогу', 'плечо 184 мм и цапфа 129 мм от верха — лист A50330; плечо под ножницами ≈105 мм — оценка по чертежу', note)
WHERE hardware_id = @hw AND sku = 'A503300100' AND slot = 'scissors_drive'
  AND lock_side = 'hinge' AND part_len = 185 AND part_len2 IS NULL AND part_from = -1 AND cam_pos = '65';

-- 5.2 удлинители у петель (висят сцепкой под приводом ножниц): цапфа 59 мм от нижнего стыка (лист A51803);
-- диапазоны высот — оценка (таблиц применения удлинителей AGB нет)
UPDATE pw_hw_items SET cam_pos = '59', note = IF(note = 'цапфы ориентировочно — уточните по техкаталогу', 'цапфа 59 мм от нижнего стыка — лист A51803; диапазон высот — оценка', note)
WHERE hardware_id = @hw AND sku = 'A518030003' AND slot = 'ext' AND lock_side = 'hinge' AND part_len = 600 AND part_from = -1 AND cam_pos = '300';
UPDATE pw_hw_items SET cam_pos = '59', note = IF(note = 'цапфы ориентировочно — уточните по техкаталогу', 'цапфа 59 мм от нижнего стыка — лист A51803; диапазон высот — оценка', note)
WHERE hardware_id = @hw AND sku = 'A518030002' AND slot = 'ext' AND lock_side = 'hinge' AND part_len = 400 AND part_from = -1 AND cam_pos = '200';
-- 5.3 конечный с рубкой: место цапфы в каталоге не указано — как у конечного, 58,5 мм от свободного конца (оценка по фото)
UPDATE pw_hw_items SET cam_pos = '58.5',
  note = IF(note = 'рубится до 200 мм со свободного конца; цапфы ориентировочно — уточните по техкаталогу',
    'рубится до 200 мм; цапфа ≈58,5 мм от свободного конца — оценка по фото каталога (размера нет)', note)
WHERE hardware_id = @hw AND sku = 'A504110002' AND slot = 'ext' AND lock_side = 'hinge' AND part_len = 400 AND part_from = -1 AND cam_pos = '300';
-- 5.1 конечные у петель: цапфа 58,5 мм от свободного (нижнего) конца (лист A50401)
UPDATE pw_hw_items SET cam_pos = '58.5', note = IF(note = 'цапфы ориентировочно — уточните по техкаталогу', 'цапфа 58,5 мм от свободного конца — лист A50401; диапазон высот — оценка', note)
WHERE hardware_id = @hw AND sku IN ('A504010002', 'A504010003') AND slot = 'ext' AND lock_side = 'hinge' AND part_from = -1 AND cam_pos = '100';
-- 5.1 конечные по низу (от плеча угловой у ручки): цапфа у свободного конца — 399,5 − 58,5 и 599,5 − 58,5 мм от стыка
UPDATE pw_hw_items SET cam_pos = '341', note = IF(note = 'цапфы ориентировочно — уточните по техкаталогу', 'цапфа 58,5 мм от свободного конца — лист A50401; диапазон ширин — оценка', note)
WHERE hardware_id = @hw AND sku = 'A504010002' AND slot = 'ext' AND lock_side = 'bottom' AND part_len = 400 AND cam_pos = '300';
UPDATE pw_hw_items SET cam_pos = '541', note = IF(note = 'цапфы ориентировочно — уточните по техкаталогу', 'цапфа 58,5 мм от свободного конца — лист A50401; диапазон ширин — оценка', note)
WHERE hardware_id = @hw AND sku = 'A504010003' AND slot = 'ext' AND lock_side = 'bottom' AND part_len = 600 AND cam_pos = '450';

-- 7.1 блокиратор DSS — 95 мм выше оси ручки, 7.3 его ответная планка на раме — 66,5 мм (лист DSS); схема ставит их по стороне ручки
UPDATE pw_hw_items SET cam_pos = '+95',
  note = IF(note = 'на стороне ручки ≈150 мм выше оси ручки (лист ARTech)', 'на стороне ручки, 95 мм выше оси ручки — лист DSS A50190', note)
WHERE hardware_id = @hw AND sku = 'A501900000' AND slot = 'microlift' AND mount_on = 'sash' AND cam_pos = '+150';
UPDATE pw_hw_items SET cam_pos = '+66.5', note = IF(note IS NULL, 'на раме у ручки, 66,5 мм выше оси ручки — лист DSS', note)
WHERE hardware_id = @hw AND sku = 'A52300BF03' AND slot = 'microlift' AND mount_on = 'frame' AND cam_pos IS NULL;
