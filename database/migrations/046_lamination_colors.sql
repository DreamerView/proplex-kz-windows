-- 046: Каталог плёнок ламинации ПВХ-профиля (популярные декоры RENOLIT EXOFOL) и насыщенные оттенки.
--   Коды — по соответствиям REHAU / RENOLIT (буклеты REHAU «Colour inspiration», «Kaleido color»);
--   оттенок (hex) — средний тон образца для отрисовки (производители не публикуют цвет в цифрах), текстура дерева рисуется по нему.
--   Цена за метр — как у имеющихся плёнок того же вида (древесные — как «Орех», гладкие — как «Антрацит»); поправьте под своего поставщика.
--   Свои правки не перезаписываются: оттенок «Золотого дуба» и других меняется, только если он ещё прежний (из поставки программы).
SET NAMES utf8mb4;

-- Насыщенные оттенки имеющихся декоров (были светлее и бледнее образцов)
UPDATE pw_colors SET hex = '#a3652c' WHERE name = 'Золотой дуб' AND hex = '#b5793a';
UPDATE pw_colors SET hex = '#6e4127' WHERE name = 'Орех' AND hex = '#7a4a2a';
UPDATE pw_colors SET hex = '#62271a' WHERE name = 'Махагон' AND hex = '#6b2e1f';

SET @wood = COALESCE((SELECT price_per_m FROM pw_colors WHERE name = 'Орех' LIMIT 1), 950);
SET @plain = COALESCE((SELECT price_per_m FROM pw_colors WHERE name = 'Антрацит' AND mass = 0 LIMIT 1), 650);

INSERT INTO pw_colors (name, code, hex, texture, base, price_per_m, lam_pct, mass, mass_pct, active)
SELECT * FROM (
  SELECT 'Мореный дуб' n, '2052089' c, '#4a2e20' h, 'wood' t, 'brown' b, @wood p, 0 lp, 0 m, 0 mp, 1 a UNION ALL
  SELECT 'Палисандр', '3202001', '#57261b', 'wood', 'brown', @wood, 0, 0, 0, 1 UNION ALL
  SELECT 'Ирландский дуб', '3211005', '#8a5c34', 'wood', 'brown', @wood, 0, 0, 0, 1 UNION ALL
  SELECT 'Винчестер', '49240', '#9c6a3c', 'wood', 'caramel', @wood, 0, 0, 0, 1 UNION ALL
  SELECT 'Шеффилд дуб светлый', '3081001', '#c9ae86', 'wood', 'caramel', @wood, 0, 0, 0, 1 UNION ALL
  SELECT 'Вишня амаретто', '3214009', '#7a3622', 'wood', 'brown', @wood, 0, 0, 0, 1 UNION ALL
  SELECT 'Дугласия', '3152009', '#a76a3e', 'wood', 'caramel', @wood, 0, 0, 0, 1 UNION ALL
  SELECT 'Орегон', '1192001', '#b47c48', 'wood', 'caramel', @wood, 0, 0, 0, 1 UNION ALL
  SELECT 'Тёмно-коричневый (шоколад)', 'RAL 8017', '#45302a', 'plain', 'brown', @plain, 0, 0, 0, 1 UNION ALL
  SELECT 'Кремово-белый', 'RAL 9001', '#ece3cf', 'plain', 'white', @plain, 0, 0, 0, 1 UNION ALL
  SELECT 'Серый агат', 'RAL 7038', '#b1b5ae', 'plain', 'white', @plain, 0, 0, 0, 1 UNION ALL
  SELECT 'Серый базальт', 'RAL 7012', '#4e5754', 'plain', 'white', @plain, 0, 0, 0, 1 UNION ALL
  SELECT 'Чёрно-коричневый', 'RAL 8022', '#2b2523', 'plain', 'brown', @plain, 0, 0, 0, 1 UNION ALL
  SELECT 'Зелёный мох', 'RAL 6005', '#1d4a3c', 'plain', 'white', @plain, 0, 0, 0, 1 UNION ALL
  SELECT 'Тёмно-красный', 'RAL 3011', '#7b231e', 'plain', 'white', @plain, 0, 0, 0, 1 UNION ALL
  SELECT 'Синий сигнальный', 'RAL 5005', '#1d4f85', 'plain', 'white', @plain, 0, 0, 0, 1
) x
WHERE NOT EXISTS (SELECT 1 FROM pw_colors WHERE name = x.n);

