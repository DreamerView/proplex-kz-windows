-- 047: Цвет ручки «Золото (латунь)» — к «Золотому дубу» и тёплым декорам.
SET NAMES utf8mb4;
INSERT INTO pw_acc_colors (element, name, hex, price_add, is_default, sort, active)
SELECT 'handle', 'Золото (латунь)', '#c9a646', COALESCE((SELECT price_add FROM pw_acc_colors a WHERE a.element = 'handle' AND a.name LIKE 'Титан%' LIMIT 1), 1200), 0, 45, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_acc_colors WHERE element = 'handle' AND name LIKE 'Золото%');
