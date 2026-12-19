-- 118: раскладка стеклопакетов и фальш-переплёт. Справочник «Раскладка»: вид (в стеклопакете / фальш-переплёт на стекло),
-- ширина, цвет (золото, серебро, бронза…), цена за метр и за крестовину. В изделии — узор на стекле (крест, сетка, рамка…),
-- выравнивание по всему изделию; в задании цеху — положение и длины шпросов по каждому стеклопакету.
-- Цены 0 — впишите свои. Длина шпроса в стеклопакете считается от настроек ниже (типовые — уточните по своему спейсеру и держателям).
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS pw_glass_bars (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  kind VARCHAR(8) NOT NULL DEFAULT 'inside' COMMENT 'inside — в стеклопакете; glued — фальш-переплёт, клеится на стекло',
  sku VARCHAR(60) NULL,
  width_mm DECIMAL(5,1) NOT NULL DEFAULT 18,
  color VARCHAR(60) NULL,
  hex CHAR(7) NOT NULL DEFAULT '#e8e8e8',
  sides TINYINT UNSIGNED NOT NULL DEFAULT 2 COMMENT 'фальш-переплёт: с одной стороны (1) или с двух (2)',
  price_m DECIMAL(10,2) NOT NULL DEFAULT 0,
  cross_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  note VARCHAR(255) NULL,
  sort SMALLINT NOT NULL DEFAULT 100,
  active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO pw_glass_bars (name, kind, width_mm, color, hex, sides, sort)
SELECT * FROM (
  SELECT 'Раскладка 18 мм, белая' n, 'inside' k, 18 w, 'белая' c, '#f4f4f2' h, 2 s, 10 o UNION ALL
  SELECT 'Раскладка 18 мм, золото', 'inside', 18, 'золото', '#c9a54a', 2, 20 UNION ALL
  SELECT 'Раскладка 18 мм, серебро', 'inside', 18, 'серебро', '#c3c7cc', 2, 30 UNION ALL
  SELECT 'Раскладка 18 мм, бронза', 'inside', 18, 'бронза', '#9a7146', 2, 40 UNION ALL
  SELECT 'Раскладка 18 мм, тёмная бронза', 'inside', 18, 'тёмная бронза', '#5e4632', 2, 50 UNION ALL
  SELECT 'Раскладка 26 мм, белая', 'inside', 26, 'белая', '#f4f4f2', 2, 60 UNION ALL
  SELECT 'Раскладка 26 мм, золото', 'inside', 26, 'золото', '#c9a54a', 2, 70 UNION ALL
  SELECT 'Раскладка 26 мм, бронза', 'inside', 26, 'бронза', '#9a7146', 2, 80 UNION ALL
  SELECT 'Раскладка 8 мм (витражная), золото', 'inside', 8, 'золото', '#c9a54a', 2, 90 UNION ALL
  SELECT 'Раскладка 8 мм (витражная), серебро', 'inside', 8, 'серебро', '#c3c7cc', 2, 95 UNION ALL
  SELECT 'Фальш-переплёт 26 мм, белый, с двух сторон', 'glued', 26, 'белый', '#f4f4f2', 2, 110 UNION ALL
  SELECT 'Фальш-переплёт 45 мм, белый, с двух сторон', 'glued', 45, 'белый', '#f4f4f2', 2, 120
) x WHERE NOT EXISTS (SELECT 1 FROM pw_glass_bars);

INSERT INTO pw_settings (skey, value, label, grp, type, sort)
SELECT 'bars_spacer_h', '7', 'Раскладка в стеклопакете: высота профиля рамки (спейсера), мм — типовое, уточните', 'igu', 'number', 200 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'bars_spacer_h');
INSERT INTO pw_settings (skey, value, label, grp, type, sort)
SELECT 'bars_end_gap', '1', 'Раскладка в стеклопакете: зазор у каждого торца шпроса (держатель), мм — типовое, уточните', 'igu', 'number', 210 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'bars_end_gap');
INSERT INTO pw_settings (skey, value, label, grp, type, sort)
SELECT 'bars_min_edge', '40', 'Раскладка: не ближе к краю светового проёма, мм (ближе — шпрос не ставится)', 'igu', 'number', 220 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'bars_min_edge');
