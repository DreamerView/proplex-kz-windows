-- 130: дверь без порога (Низ рамы → «Без порога», ПВХ и алюминий): рама с трёх сторон, стойки до пола, створка до пола.
-- door_floor_gap — зазор под створкой до пола, мм. По умолчанию 0: задайте свой (норматива в базе нет).
SET NAMES utf8mb4;

INSERT INTO `pw_settings` (`skey`, `value`, `label`, `grp`, `type`, `sort`)
SELECT 'door_floor_gap', '0', 'Дверь без порога: зазор под створкой до пола, мм', 'calc', 'number', 96
WHERE NOT EXISTS (SELECT 1 FROM `pw_settings` WHERE `skey` = 'door_floor_gap');
