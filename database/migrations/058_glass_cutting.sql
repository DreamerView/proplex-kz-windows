-- 058: Раскрой стекла — форматы листов (шаблоны) и параметры раскроя.
--   pw_glass_sheets — форматы листов стекла, из которых цех режет стёкла для своих стеклопакетов
--                     (шаблоны 1800×2600 и 2550×3200; свой формат можно вписать и на странице раскроя);
--                     «Для стёкол» — каким стёклам подходит лист (например «4, 4i»; пусто — любым).
--   Настройки (группа glass_cut): обрезка кромки листа, зазор на рез, деловой остаток от (меньшая сторона),
--   на сколько стекло меньше стеклопакета с каждой стороны.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `pw_glass_sheets` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(60) NOT NULL COMMENT 'Название формата, например «Лист 2550×3200»',
  `w` SMALLINT UNSIGNED NOT NULL COMMENT 'Ширина листа, мм',
  `h` SMALLINT UNSIGNED NOT NULL COMMENT 'Высота листа, мм',
  `glass` VARCHAR(80) NULL COMMENT 'Для каких стёкол (через запятую: 4, 4i, 6зак); пусто — для любых',
  `note` VARCHAR(200) NULL COMMENT 'Заметка: поставщик, марка стекла',
  `sort` INT NOT NULL DEFAULT 0,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO pw_glass_sheets (name, w, h, sort)
SELECT 'Лист 1800×2600', 1800, 2600, 10 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_glass_sheets WHERE w = 1800 AND h = 2600);
INSERT INTO pw_glass_sheets (name, w, h, sort)
SELECT 'Лист 2550×3200', 2550, 3200, 20 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pw_glass_sheets WHERE w = 2550 AND h = 3200);

INSERT IGNORE INTO pw_settings (skey, value, label, grp, type, sort) VALUES
('glass_cut_trim', '10', 'Обрезка кромки листа с каждой стороны, мм', 'glass_cut', 'number', 10),
('glass_cut_gap', '0', 'Зазор на рез между стёклами, мм (резец стекло не съедает — обычно 0)', 'glass_cut', 'number', 20),
('glass_remnant_min', '300', 'Деловой остаток стекла: меньшая сторона от, мм (уже — в отход)', 'glass_cut', 'number', 30),
('glass_pane_deduct', '0', 'Стекло меньше стеклопакета с каждой стороны, мм (обычно 0 — стекло в размер пакета)', 'glass_cut', 'number', 40),
('glass_temper_one', 'внутреннее', '«Закалка одного стекла»: какое стекло пакета закаляют — наружное или внутреннее', 'glass_cut', 'text', 50);
