-- 098: фурнитура алюминия комплектами. На алюминиевой системе створка получает один комплект по виду открывания
-- (поворотное, поворотно-откидное, откидное, раздвижное, дверное) — одной строкой с ценой за комплект, без подетального состава.
-- Комплект подбирается по массе створки (kg_to — до скольки кг держат петли/ножницы) или выбирается на створке вручную;
-- цвет фурнитуры — серебро или чёрный (price_black: своя цена чёрного, 0 — как price).
-- ПВХ не затрагивается; таблица пуста/выключена — алюминий считается по наборам фурнитуры, как раньше.
-- Цены условные (50 000 ₸ за комплект), нагрузки — по открытым данным HOPO; строки помечены data_status = 'est'.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `pw_hw_kits` (
  `id`          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name`        VARCHAR(120) NOT NULL,
  `brand`       VARCHAR(40) NULL,
  `sku`         VARCHAR(60) NULL,
  `opening`     VARCHAR(12) NOT NULL DEFAULT 'tilt_turn' COMMENT 'turn, tilt_turn, tilt, slide, door',
  `kg_to`       SMALLINT UNSIGNED NULL COMMENT 'Масса створки, до кг; пусто — без ограничения',
  `price`       DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'Цена комплекта (серебро), ₸',
  `price_black` DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'Цена комплекта в чёрном; 0 — как price',
  `note`        VARCHAR(200) NULL,
  `data_status` VARCHAR(4) NOT NULL DEFAULT 'ok' COMMENT 'ok — подтверждено, est — ориентир',
  `data_source` VARCHAR(160) NULL,
  `active`      TINYINT(1) NOT NULL DEFAULT 1,
  `sort`        INT NOT NULL DEFAULT 100,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `pw_hw_kits` (`name`, `brand`, `opening`, `kg_to`, `price`, `note`, `data_status`, `data_source`, `sort`)
SELECT * FROM (
  SELECT 'Комплект поворотно-откидной, до 100 кг' n, 'HOPO' b, 'tilt_turn' o, 100 k, 50000 p, 'Створка 475–1000 × 595–2600 мм' t, 'est' s, 'hopo.us, открытые данные; цена условная' d, 20 r UNION ALL
  SELECT 'Комплект поворотно-откидной усиленный, до 180 кг', 'HOPO', 'tilt_turn', 180, 50000, 'С дополнительными несущими элементами', 'est', 'hopo.us, открытые данные; цена условная', 30 UNION ALL
  SELECT 'Комплект поворотный, до 100 кг', 'HOPO', 'turn', 100, 50000, NULL, 'est', 'hopo.us, открытые данные; цена условная', 40 UNION ALL
  SELECT 'Комплект поворотный усиленный, до 180 кг', 'HOPO', 'turn', 180, 50000, NULL, 'est', 'hopo.us, открытые данные; цена условная', 50 UNION ALL
  SELECT 'Комплект откидной (фрамуга)', 'HOPO', 'tilt', NULL, 50000, NULL, 'est', 'цена условная; нагрузка не подтверждена', 60 UNION ALL
  SELECT 'Комплект раздвижной на створку', 'HOPO', 'slide', NULL, 50000, 'Ролики, ручка-защёлка, запор', 'est', 'цена условная; состав и нагрузка не подтверждены', 70 UNION ALL
  SELECT 'Комплект дверной: петли, замок, цилиндр, нажимной гарнитур', 'HOPO', 'door', NULL, 50000, NULL, 'est', 'цена условная; состав и нагрузка не подтверждены', 80
) x WHERE NOT EXISTS (SELECT 1 FROM `pw_hw_kits`);
