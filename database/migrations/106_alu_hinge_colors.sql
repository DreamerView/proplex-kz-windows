-- 106: цвета петель алюминиевых дверей — чёрные, графит RAL 7024, антрацит RAL 7016 (элемент «Накладки петель»).
-- Новая колонка material: 'alu' — цвет показывается и подбирается только у алюминиевых систем (у ПВХ списки и
-- автоподбор накладок прежние). Доплата 0 — цену укажите в «Материалах → Цвета комплектующих».
SET NAMES utf8mb4;

ALTER TABLE `pw_acc_colors` ADD COLUMN `material` VARCHAR(4) NULL COMMENT 'alu — только для алюминиевых систем; пусто — для всех';

INSERT INTO `pw_acc_colors` (`element`, `name`, `hex`, `price_add`, `is_default`, `active`, `sort`, `material`)
SELECT 'hinge_cover', v.name, v.hex, 0, 0, 1, v.sort, 'alu'
FROM (SELECT 'Чёрные' AS name, '#1f2124' AS hex, 50 AS sort UNION ALL SELECT 'Графит RAL 7024', '#474a51', 60 UNION ALL SELECT 'Антрацит RAL 7016', '#383e42', 70) v
WHERE NOT EXISTS (SELECT 1 FROM `pw_acc_colors` a WHERE a.element = 'hinge_cover' AND a.name = v.name);
