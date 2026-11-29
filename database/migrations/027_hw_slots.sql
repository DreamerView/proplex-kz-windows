-- Версия 29: состав фурнитуры — узлы, масса створки, опции; правка деталей в створке.
--   slot  — узел: drive (привод), corner, scissors, mid_lock, v_lock, microlift, hinge_top, hinge_bottom, hinge_mid,
--           cover, striker, handle, extra. По узлу группируется состав и подбирается замена детали в створке.
--   kg_from / kg_to — масса створки, кг (пусто — любая): например, нижняя петля на 130 кг — от 101 кг.
--   opt   — опция створки: «code» — деталь только с этой опцией (карточки «Фурнитура: что умеет створка»),
--           «!code» — только без неё (обычные петли уходят, когда выбраны усиленные).
SET NAMES utf8mb4;

ALTER TABLE `pw_hw_items`
  ADD COLUMN `slot` VARCHAR(20) NULL AFTER `opening`,
  ADD COLUMN `kg_from` SMALLINT UNSIGNED NULL AFTER `h_to`,
  ADD COLUMN `kg_to` SMALLINT UNSIGNED NULL AFTER `kg_from`,
  ADD COLUMN `opt` VARCHAR(30) NULL AFTER `kg_to`;

-- Узлы по артикулам VHS и по названиям деталей других составов
UPDATE pw_hw_items SET slot = CASE
    WHEN sku LIKE 'VGR-%' OR sku LIKE 'VTA-%' OR name LIKE '%запор%привод%' OR name LIKE 'Основной запор%' OR name LIKE 'Запор поворотной%' THEN 'drive'
    WHEN sku LIKE 'VCD-%' OR name LIKE 'Угловой%' THEN 'corner'
    WHEN sku LIKE 'VMK-%' OR sku = 'VVM' OR name LIKE 'Ножниц%' OR name LIKE 'Фрамужн%' THEN 'scissors'
    WHEN sku LIKE 'VOK-%' OR sku = 'VIL' OR name LIKE 'Промежуточн%' OR name LIKE 'Средний запор%' THEN 'mid_lock'
    WHEN sku IN ('VAK', 'VY') OR name LIKE 'Вертикальн%' THEN 'v_lock'
    WHEN sku IN ('VKKE', 'VKEK') OR name LIKE '%икролифт%' THEN 'microlift'
    WHEN sku IN ('VUM', 'VUMF', 'VAM') OR name LIKE 'Петля верхн%' OR name LIKE 'Верхняя петля%' THEN 'hinge_top'
    WHEN sku LIKE 'VKM-%' OR name LIKE 'Петля нижн%' OR name LIKE 'Нижняя петля%' THEN 'hinge_bottom'
    WHEN sku IN ('VGM', 'VGMK') OR name LIKE 'Средн%петл%' OR name LIKE 'Среднеприжим%' THEN 'hinge_mid'
    WHEN sku LIKE 'VKP%' OR name LIKE '%декор%' OR name LIKE 'Накладк%' THEN 'cover'
    WHEN sku = 'VKK' OR name LIKE 'Ответн%' THEN 'striker'
    WHEN sku = 'HANDLE' OR name LIKE 'Ручка%' THEN 'handle'
    ELSE 'extra' END
WHERE slot IS NULL;

-- VHS: тяжёлая створка — нижняя петля рамы VKM-3 (130 кг) вместо VKM-1, автоматически по массе
UPDATE pw_hw_items i JOIN pw_hardware h ON h.id = i.hardware_id
  SET i.kg_to = 100 WHERE h.name LIKE 'VHS%' AND i.sku = 'VKM-1';
UPDATE pw_hw_items i JOIN pw_hardware h ON h.id = i.hardware_id
  SET i.kg_from = 101, i.active = 1, i.note = 'для створок тяжелее 100 кг — вместо VKM-1 автоматически'
  WHERE h.name LIKE 'VHS%' AND i.sku = 'VKM-3';
UPDATE pw_hardware SET max_sash_kg = 130 WHERE name LIKE 'VHS%';
