-- Версия 36: фигурные окна (трапеция, треугольник, арка) и пределы стеклопакета для крупных изделий.
SET NAMES utf8mb4;
INSERT INTO pw_settings (skey, value, label, grp, type, sort) VALUES
('arch_bend_m', '0', 'Фигурные окна: гибка арки (рама и штапик), ₸ за м', 'calc', 'number', 60),
('shape_labor', '0', 'Фигурные окна: сборка трапеции / треугольника, ₸ за окно (доплата)', 'calc', 'number', 61),
('glass_max_side', '3200', 'Стеклопакет: наибольшая сторона, мм (больше — предупреждение; 0 — не проверять)', 'calc', 'number', 62),
('glass_max_area', '6', 'Стеклопакет: наибольшая площадь, м² (0 — не проверять)', 'calc', 'number', 63),
('glass_max_kg', '150', 'Стеклопакет: наибольшая масса, кг (0 — не проверять)', 'calc', 'number', 64)
ON DUPLICATE KEY UPDATE value = pw_settings.value;
