-- 216: оконные наборы фурнитуры, которые считались одной строкой «Комплект», разбиты на детали (решение владельца от 28.12.2026).
-- Сумма деталей равна прежней цене комплекта: доли — как в составе Roto NT, остаток — в цене запора. Артикулов нет: детали условные,
-- их артикулы и цены уточняют у поставщика. Базовые ставки набора не меняются. Наборы, у которых состав уже есть, не затрагиваются.
-- Саморезы — сколько давало общее правило на створку без состава, записаны у запора.
-- Цапфы у деталей не указаны, поэтому прижимы на чертеже и в расчёте остаются прежними.
SET NAMES utf8mb4;

INSERT INTO `pw_hw_items` (`hardware_id`,`opening`,`slot`,`name`,`unit`,`qty`,`price`,`w_from`,`w_to`,`h_from`,`h_to`,`screws`,`lock_side`,`mount_on`,`color_by`,`note`,`sort`)
SELECT k.id, t.opening, t.slot, t.name, 'шт', t.qty,
  CASE t.code
    WHEN 'hb' THEN k.hb WHEN 'ht' THEN k.ht WHEN 'st' THEN k.st WHEN 'co' THEN k.co WHEN 'sc' THEN k.sc WHEN 'si' THEN k.si
    WHEN 'd_tt' THEN k.tt - k.hb - k.ht - 4 * k.st - 2 * k.co - k.sc
    WHEN 'd_turn' THEN k.turn_p - k.hb - k.ht - 4 * k.st
    WHEN 'd_tilt' THEN k.tilt_p - 2 * k.hb - 2 * k.st - 2 * k.si
    WHEN 'ha' THEN k.handle_p ELSE k.mid_p END,
  IF(t.code = 'mw', k.m_from + (t.qty - 1) * k.m_step + 1, NULL),
  CASE t.code WHEN 'mw' THEN k.m_from + t.qty * k.m_step WHEN 'mh' THEN k.m_from + t.qty * k.m_step ELSE NULL END,
  IF(t.code = 'mh', k.m_from + (t.qty - 1) * k.m_step + 1, NULL),
  CASE t.code WHEN 'mh' THEN k.m_from + t.qty * k.m_step WHEN 'mw' THEN k.m_from + (t.qty - 1) * k.m_step ELSE NULL END,
  CASE t.code WHEN 'd_tt' THEN k.s_tt WHEN 'd_turn' THEN k.s_turn WHEN 'd_tilt' THEN k.s_tilt ELSE 0 END,
  t.side, t.mount, IF(t.code = 'ha', 'handle', NULL), 'Условная деталь: артикул и цену уточните у поставщика', t.sort
FROM (
  SELECT h.id, h.price_tilt_turn tt, h.price_turn turn_p, h.price_tilt tilt_p, h.price_handle handle_p, h.price_mid_lock mid_p,
    GREATEST(1, h.mid_lock_from) m_from, GREATEST(1, h.mid_lock_step) m_step,
    ROUND(h.price_tilt_turn * 0.117, -1) hb, ROUND(h.price_tilt_turn * 0.086, -1) ht, ROUND(h.price_tilt_turn * 0.0117, -1) st,
    ROUND(h.price_tilt_turn * 0.07, -1) co, ROUND(h.price_tilt_turn * 0.281, -1) sc, ROUND(h.price_tilt * 0.15, -1) si,
    (SELECT COALESCE(ROUND(SUM(r.qty)), 0) FROM `pw_kit_rules` r WHERE r.per = 'sash_tilt_turn' AND r.cond = 'hw_plain' AND r.active = 1 AND r.system_id IS NULL) s_tt,
    (SELECT COALESCE(ROUND(SUM(r.qty)), 0) FROM `pw_kit_rules` r WHERE r.per = 'sash_turn' AND r.cond = 'hw_plain' AND r.active = 1 AND r.system_id IS NULL) s_turn,
    (SELECT COALESCE(ROUND(SUM(r.qty)), 0) FROM `pw_kit_rules` r WHERE r.per = 'sash_tilt' AND r.cond = 'hw_plain' AND r.active = 1 AND r.system_id IS NULL) s_tilt
  FROM `pw_hardware` h
  WHERE h.kind = 'window' AND h.price_tilt_turn >= 3000 AND NOT EXISTS (SELECT 1 FROM `pw_hw_items` x WHERE x.hardware_id = h.id)
) k
CROSS JOIN (
  SELECT 'd_tt' code, 'tilt_turn' opening, 'drive' slot, 'Основной запор (привод), поворотно-откидная' name, 1 qty, 'handle' side, 'sash' mount, 10 sort
  UNION ALL SELECT 'd_turn', 'turn', 'drive', 'Основной запор (привод), поворотная', 1, 'handle', 'sash', 11
  UNION ALL SELECT 'd_tilt', 'tilt', 'drive', 'Основной запор (привод), фрамуга', 1, 'top', 'sash', 12
  UNION ALL SELECT 'co', 'tilt_turn', 'corner', 'Угловой переключатель', 2, 'bottom', 'sash', 30
  UNION ALL SELECT 'sc', 'tilt_turn', 'scissors', 'Ножницы', 1, 'top', 'sash', 40
  UNION ALL SELECT 'si', 'tilt', 'scissors', 'Ножницы фрамуги боковые', 2, 'top', 'sash', 41
  UNION ALL SELECT 'hb', 'turn,tilt_turn', 'hinge_bottom', 'Петля нижняя', 1, 'hinge', 'sash', 60
  UNION ALL SELECT 'hb', 'tilt', 'hinge_bottom', 'Петля фрамуги', 2, 'bottom', 'sash', 61
  UNION ALL SELECT 'ht', 'turn,tilt_turn', 'hinge_top', 'Петля верхняя', 1, 'hinge', 'sash', 70
  UNION ALL SELECT 'st', 'turn,tilt_turn', 'striker', 'Ответная планка запора', 4, 'handle', 'frame', 80
  UNION ALL SELECT 'st', 'tilt', 'striker', 'Ответная планка запора, фрамуга', 2, 'top', 'frame', 81
  UNION ALL SELECT 'mh', 'turn,tilt_turn,tilt', 'mid_lock', 'Средний запор вертикальный', 1, 'hinge', 'sash', 90
  UNION ALL SELECT 'mh', 'turn,tilt_turn,tilt', 'mid_lock', 'Средний запор вертикальный', 2, 'hinge', 'sash', 91
  UNION ALL SELECT 'mh', 'turn,tilt_turn,tilt', 'mid_lock', 'Средний запор вертикальный', 3, 'hinge', 'sash', 92
  UNION ALL SELECT 'mw', 'turn,tilt_turn,tilt', 'mid_lock', 'Средний запор горизонтальный', 1, 'top', 'sash', 93
  UNION ALL SELECT 'mw', 'turn,tilt_turn,tilt', 'mid_lock', 'Средний запор горизонтальный', 2, 'top', 'sash', 94
  UNION ALL SELECT 'mw', 'turn,tilt_turn,tilt', 'mid_lock', 'Средний запор горизонтальный', 3, 'top', 'sash', 95
  UNION ALL SELECT 'ha', 'turn,tilt_turn,tilt', 'handle', 'Ручка оконная', 1, 'handle', 'sash', 100
) t
WHERE k.turn_p > k.hb + k.ht + 4 * k.st AND k.tilt_p > 2 * k.hb + 2 * k.st + 2 * k.si;

-- Roto NT: состав был только у поворотно-откидной створки. Поворотная и откидная — те же петли и планки, остаток в цене запора и ножниц.
-- Саморезы петель и планок уже записаны у их артикулов, у запора — только недостающие до общего правила.
INSERT INTO `pw_hw_items` (`hardware_id`,`article_id`,`opening`,`slot`,`sku`,`name`,`unit`,`qty`,`price`,`w_from`,`w_to`,`h_from`,`h_to`,`screws`,`lock_side`,`mount_on`,`color_by`,`note`,`sort`)
SELECT k.id, IF(t.code IN ('hb','ht','st'), CASE t.code WHEN 'hb' THEN k.hb_a WHEN 'ht' THEN k.ht_a ELSE k.st_a END, NULL), t.opening, t.slot,
  CASE t.code WHEN 'hb' THEN k.hb_s WHEN 'ht' THEN k.ht_s WHEN 'st' THEN k.st_s ELSE NULL END,
  CASE t.code WHEN 'hb' THEN k.hb_n WHEN 'ht' THEN k.ht_n WHEN 'st' THEN k.st_n ELSE t.name END, 'шт', t.qty,
  CASE t.code WHEN 'hb' THEN k.hb WHEN 'ht' THEN k.ht WHEN 'st' THEN k.st WHEN 'si' THEN k.si
    WHEN 'd_turn' THEN k.turn_p - k.hb - k.ht - 4 * k.st
    WHEN 'd_tilt' THEN k.tilt_p - 2 * k.hb - 2 * k.st - 2 * k.si
    WHEN 'ha' THEN k.handle_p ELSE k.mid_p END,
  IF(t.code = 'mw', k.m_from + (t.qty - 1) * k.m_step + 1, NULL),
  CASE t.code WHEN 'mw' THEN k.m_from + t.qty * k.m_step WHEN 'mh' THEN k.m_from + t.qty * k.m_step ELSE NULL END,
  IF(t.code = 'mh', k.m_from + (t.qty - 1) * k.m_step + 1, NULL),
  CASE t.code WHEN 'mh' THEN k.m_from + t.qty * k.m_step WHEN 'mw' THEN k.m_from + (t.qty - 1) * k.m_step ELSE NULL END,
  CASE t.code WHEN 'd_turn' THEN GREATEST(0, k.s_turn - k.hb_w - k.ht_w - 4 * k.st_w) WHEN 'd_tilt' THEN GREATEST(0, k.s_tilt - 2 * k.hb_w - 2 * k.st_w) ELSE 0 END,
  t.side, t.mount, IF(t.code = 'ha', 'handle', NULL),
  IF(t.code IN ('hb','ht','st'), NULL, 'Условная деталь: артикул и цену уточните у поставщика'), t.sort
FROM (
  SELECT h.id, h.price_turn turn_p, h.price_tilt tilt_p, h.price_handle handle_p, h.price_mid_lock mid_p,
    GREATEST(1, h.mid_lock_from) m_from, GREATEST(1, h.mid_lock_step) m_step, ROUND(h.price_tilt * 0.15, -1) si,
    b.article_id hb_a, b.sku hb_s, b.name hb_n, b.price hb, CAST(b.screws AS SIGNED) hb_w, u.article_id ht_a, u.sku ht_s, u.name ht_n, u.price ht, CAST(u.screws AS SIGNED) ht_w, p.article_id st_a, p.sku st_s, p.name st_n, p.price st, CAST(p.screws AS SIGNED) st_w,
    (SELECT COALESCE(ROUND(SUM(r.qty)), 0) FROM `pw_kit_rules` r WHERE r.per = 'sash_turn' AND r.cond = 'hw_plain' AND r.active = 1 AND r.system_id IS NULL) s_turn,
    (SELECT COALESCE(ROUND(SUM(r.qty)), 0) FROM `pw_kit_rules` r WHERE r.per = 'sash_tilt' AND r.cond = 'hw_plain' AND r.active = 1 AND r.system_id IS NULL) s_tilt
  FROM `pw_hardware` h
  JOIN `pw_hw_items` b ON b.hardware_id = h.id AND b.slot = 'hinge_bottom' AND b.sku = 'RN-HB' AND b.opening = 'tilt_turn'
  JOIN `pw_hw_items` u ON u.hardware_id = h.id AND u.slot = 'hinge_top' AND u.sku = 'RN-HT' AND u.opening = 'tilt_turn'
  JOIN `pw_hw_items` p ON p.hardware_id = h.id AND p.slot = 'striker' AND p.sku = 'RN-ST' AND p.opening = 'tilt_turn'
  WHERE h.kind = 'window' AND h.name = 'Roto NT' AND b.price > 0 AND u.price > 0 AND p.price > 0
    AND NOT EXISTS (SELECT 1 FROM `pw_hw_items` x WHERE x.hardware_id = h.id AND x.opening <> 'tilt_turn')
) k
CROSS JOIN (
  SELECT 'd_turn' code, 'turn' opening, 'drive' slot, 'Основной запор (привод), поворотная' name, 1 qty, 'handle' side, 'sash' mount, 111 sort
  UNION ALL SELECT 'd_tilt', 'tilt', 'drive', 'Основной запор (привод), фрамуга', 1, 'top', 'sash', 112
  UNION ALL SELECT 'si', 'tilt', 'scissors', 'Ножницы фрамуги боковые', 2, 'top', 'sash', 141
  UNION ALL SELECT 'hb', 'turn', 'hinge_bottom', '', 1, 'hinge', 'sash', 160
  UNION ALL SELECT 'hb', 'tilt', 'hinge_bottom', '', 2, 'bottom', 'sash', 161
  UNION ALL SELECT 'ht', 'turn', 'hinge_top', '', 1, 'hinge', 'sash', 170
  UNION ALL SELECT 'st', 'turn', 'striker', '', 4, 'handle', 'frame', 180
  UNION ALL SELECT 'st', 'tilt', 'striker', '', 2, 'top', 'frame', 181
  UNION ALL SELECT 'mh', 'turn,tilt', 'mid_lock', 'Средний запор вертикальный', 1, 'hinge', 'sash', 190
  UNION ALL SELECT 'mh', 'turn,tilt', 'mid_lock', 'Средний запор вертикальный', 2, 'hinge', 'sash', 191
  UNION ALL SELECT 'mh', 'turn,tilt', 'mid_lock', 'Средний запор вертикальный', 3, 'hinge', 'sash', 192
  UNION ALL SELECT 'mw', 'turn,tilt', 'mid_lock', 'Средний запор горизонтальный', 1, 'top', 'sash', 193
  UNION ALL SELECT 'mw', 'turn,tilt', 'mid_lock', 'Средний запор горизонтальный', 2, 'top', 'sash', 194
  UNION ALL SELECT 'mw', 'turn,tilt', 'mid_lock', 'Средний запор горизонтальный', 3, 'top', 'sash', 195
  UNION ALL SELECT 'ha', 'turn,tilt', 'handle', 'Ручка оконная', 1, 'handle', 'sash', 200
) t
WHERE k.turn_p > k.hb + k.ht + 4 * k.st AND k.tilt_p > 2 * k.hb + 2 * k.st + 2 * k.si;
