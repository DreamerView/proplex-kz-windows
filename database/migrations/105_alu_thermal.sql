-- 105: алюминиевая серия — холодная или тёплая (с термомостом). Подписывается в названии системы, описании изделия,
-- КП и чертеже вместо «N-камерный». Проставлено по числу камер: одна — холодная, больше — тёплая; фасад — без подписи.
SET NAMES utf8mb4;

ALTER TABLE `pw_systems` ADD COLUMN `thermal` VARCHAR(4) NULL COMMENT 'Алюминий: cold — холодная серия, warm — тёплая (с термомостом)';

UPDATE `pw_systems` SET `thermal` = IF(`chambers` > 1, 'warm', 'cold') WHERE `material` = 'alu' AND `kind` <> 'facade';
