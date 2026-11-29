-- 039: Ламинация по позициям — у каждого профиля своя цена ламинации одной стороны за метр
-- (рама, створка, импост, штапик, порог, каждый добор и пилястра — разная ширина плёнки).
--   pw_articles.lam_price — ₸ за м одной стороны; пусто — цена плёнки из «Цвета и ламинация» (как раньше);
--   pw_colors.lam_pct     — надбавка плёнки к цене профиля, % (дорогие плёнки: антрацит, металлик…).
-- Начальные цены — по видимой ширине профиля: 15 ₸ за мм ширины за метр, округление до 10 ₸
-- (рама 63 мм → 950 ₸, как прежняя цена плёнки; створка 77 → 1160; импост 82 → 1230; штапик → 300;
--  добор — по ширине «Добавки к габариту», не меньше 300, планки без ширины — 450;
--  пилястра — лицо + две боковины). Правьте в «Материалы и цены → Цвета и ламинация → Ламинация по профилям».
SET NAMES utf8mb4;

ALTER TABLE `pw_articles` ADD COLUMN `lam_price` DECIMAL(10,2) NULL COMMENT 'Ламинация одной стороны, за м' AFTER `price`;
ALTER TABLE `pw_colors` ADD COLUMN `lam_pct` DECIMAL(5,2) NOT NULL DEFAULT 0 COMMENT 'Надбавка плёнки к цене ламинации профиля, %' AFTER `price_per_m`;

UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id
SET a.lam_price = ROUND(CASE a.role WHEN 'frame' THEN s.frame_h WHEN 'sash' THEN s.sash_h WHEN 'mullion' THEN s.mullion_h END * 15 / 10) * 10
WHERE a.role IN ('frame', 'sash', 'mullion') AND a.lam_price IS NULL;
UPDATE pw_articles SET lam_price = 300 WHERE role IN ('bead', 'threshold') AND lam_price IS NULL;
UPDATE pw_articles SET lam_price = ROUND((CAST(SUBSTRING_INDEX(COALESCE(dims, '60x40'), 'x', 1) AS DECIMAL(8,1)) + 2 * GREATEST(addon_size, 0)) * 15 / 10) * 10
WHERE role = 'addon' AND conn_kind = 'pilaster' AND lam_price IS NULL;
UPDATE pw_articles SET lam_price = CASE WHEN addon_size > 0 THEN GREATEST(300, ROUND(addon_size * 15 / 10) * 10) ELSE 450 END
WHERE role = 'addon' AND (conn_kind IS NULL OR conn_kind NOT IN ('pilaster', 'pilaster_metal', 'adapter')) AND lam_price IS NULL;

-- Надбавка плёнки — от прежней цены плёнки к базовой 950 ₸ (антрацит 1100 → +16 %)
UPDATE pw_colors SET lam_pct = ROUND((price_per_m / 950 - 1) * 100) WHERE price_per_m > 950 AND lam_pct = 0;
