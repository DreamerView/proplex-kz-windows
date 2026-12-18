-- 104: вид дверной позиции на чертеже. У петли — двух-, трёхсекционная или накладная, у ручки — нажимной гарнитур,
-- ручка-скоба прямая или дугой и её длина. Пусто — рисуется как раньше. Добавлены ручки-скобы дугой (ориентир, 10 000 ₸).
SET NAMES utf8mb4;

ALTER TABLE `pw_hw_kits`
  ADD COLUMN `shape` VARCHAR(16) NULL COMMENT 'Вид на чертеже: hinge2, hinge3, hinge_s, lever, pull, pull_arc' AFTER `kg_to`,
  ADD COLUMN `size_mm` SMALLINT UNSIGNED NULL COMMENT 'Длина ручки-скобы, мм' AFTER `shape`;

UPDATE `pw_hw_kits` SET `shape` = 'hinge2' WHERE `opening` = 'door_hinge' AND `name` LIKE '%двухсекц%';
UPDATE `pw_hw_kits` SET `shape` = 'hinge3' WHERE `opening` = 'door_hinge' AND `name` LIKE '%трёхсекц%';
UPDATE `pw_hw_kits` SET `shape` = 'hinge_s' WHERE `opening` = 'door_hinge' AND `name` LIKE '%накладн%';
UPDATE `pw_hw_kits` SET `shape` = 'lever' WHERE `opening` = 'door_handle' AND `name` LIKE 'Нажимной%';
UPDATE `pw_hw_kits` SET `shape` = 'pull', `size_mm` = 500 WHERE `opening` = 'door_handle' AND `name` LIKE 'Ручка-скоба 500 %';
UPDATE `pw_hw_kits` SET `shape` = 'pull', `size_mm` = 1000 WHERE `opening` = 'door_handle' AND `name` LIKE 'Ручка-скоба 1000 %';
UPDATE `pw_hw_kits` SET `shape` = 'pull', `size_mm` = 1500 WHERE `opening` = 'door_handle' AND `name` LIKE 'Ручка-скоба 1500 %';
UPDATE `pw_hw_kits` SET `shape` = 'pull', `size_mm` = 2000 WHERE `opening` = 'door_handle' AND `name` LIKE 'Ручка-скоба 2000 %';

INSERT INTO `pw_hw_kits` (`name`, `brand`, `sku`, `opening`, `kg_to`, `shape`, `size_mm`, `price`, `price_black`, `note`, `data_status`, `data_source`, `sort`)
SELECT x.n, '', '', 'door_handle', 0, 'pull_arc', x.m, 10000, 10000, 'Никель / хром / чёрный / антрацит — цену внесите по цвету', 'est', 'типовая позиция, цена условная', x.r FROM (
  SELECT 'Ручка-скоба дугой 500 мм, пара' n, 500 m, 390 r UNION ALL
  SELECT 'Ручка-скоба дугой 1000 мм, пара', 1000, 392
) x WHERE NOT EXISTS (SELECT 1 FROM `pw_hw_kits` h WHERE h.opening = 'door_handle' AND h.name = x.n);
