-- Версия 8: настройки ламинации, цвета комплектующих (ручки, уплотнитель, накладки, подоконник, отлив).
-- ЦЕНЫ — ДЕМО.
SET NAMES utf8mb4;

ALTER TABLE `pw_colors`
  ADD COLUMN `texture` VARCHAR(10) NOT NULL DEFAULT 'plain' COMMENT 'plain — гладкий, wood — под дерево' AFTER `hex`,
  ADD COLUMN `base`    VARCHAR(10) NOT NULL DEFAULT 'white' COMMENT 'Основа профиля: white, brown, caramel' AFTER `texture`;

UPDATE `pw_colors` SET `texture` = 'wood', `base` = 'brown' WHERE `name` IN ('Золотой дуб', 'Орех', 'Махагон');
UPDATE `pw_colors` SET `base` = 'white' WHERE `name` = 'Антрацит';

-- Цвета комплектующих: element = handle, seal, hinge_cover, sill, drip.
-- price_add — доплата за цвет за единицу элемента: ручка — шт, накладки — компл. на створку,
-- уплотнитель — п.м., подоконник — м², отлив — п.м. Цвет с is_default = 1 — базовый (без доплаты).
CREATE TABLE IF NOT EXISTS `pw_acc_colors` (
  `id`          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `element`     VARCHAR(20)  NOT NULL,
  `name`        VARCHAR(80)  NOT NULL,
  `hex`         VARCHAR(7)   NOT NULL DEFAULT '#ffffff',
  `price_add`   DECIMAL(12,2) NOT NULL DEFAULT 0,
  `is_default`  TINYINT(1) NOT NULL DEFAULT 0,
  `active`      TINYINT(1) NOT NULL DEFAULT 1,
  `sort`        SMALLINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_element` (`element`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `pw_acc_colors` (`element`,`name`,`hex`,`price_add`,`is_default`,`sort`) VALUES
('handle','Белая','#f4f5f7',0,1,10),
('handle','Коричневая','#5b3a26',600,0,20),
('handle','Серебро','#c3c8cf',900,0,30),
('handle','Титан / бронза','#8c7a5b',1200,0,40),
('handle','Чёрная','#2a2d31',900,0,50),
('seal','Чёрный','#24272b',0,1,10),
('seal','Серый','#8f969e',25,0,20),
('hinge_cover','Белые','#f4f5f7',0,1,10),
('hinge_cover','Коричневые','#5b3a26',300,0,20),
('hinge_cover','Серебро','#c3c8cf',400,0,30),
('hinge_cover','Золото','#c9a646',500,0,40),
('sill','Белый','#f7f7f5',0,1,10),
('sill','Дуб','#c7955a',2500,0,20),
('sill','Мрамор','#e6e4df',3500,0,30),
('sill','Венге','#4a3426',2500,0,40),
('drip','Белый','#f2f3f4',0,1,10),
('drip','Коричневый RAL 8017','#45322e',300,0,20),
('drip','Графит RAL 7024','#474a51',300,0,30);

INSERT INTO `pw_settings` (`skey`,`value`,`label`,`grp`,`type`,`sort`) VALUES
('lam_waste_pct','5','Ламинация: запас / отход, %','lamination','number',10),
('lam_bead','1','Ламинировать штапик (с внутренней стороны): 1 — да, 0 — нет','lamination','number',20),
('lam_addon','1','Ламинировать доборы и расширители: 1 — да, 0 — нет','lamination','number',30),
('lam_min_item','3000','Ламинация: минимальная стоимость на изделие (за сторону)','lamination','number',40),
('lam_lead_days','5','Ламинация: дополнительный срок изготовления, дней (для КП)','lamination','number',50);
