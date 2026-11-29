-- Версия 12: составные изделия (блоки + соединители: планка, труба, эркер, угол, адаптер), свои шаблоны изделий.
SET NAMES utf8mb4;

ALTER TABLE `pw_articles` ADD COLUMN `conn_kind` VARCHAR(20) NULL COMMENT 'Соединитель блоков: strip, pipe, bay, corner, adapter' AFTER `addon_size`;

UPDATE `pw_articles` SET `conn_kind` = 'strip'  WHERE `role` = 'addon' AND `sku` IN ('СП-60', 'СП-Н');
UPDATE `pw_articles` SET `conn_kind` = 'pipe'   WHERE `role` = 'addon' AND `sku` = 'СТ-40';
UPDATE `pw_articles` SET `conn_kind` = 'bay'    WHERE `role` = 'addon' AND `sku` IN ('ЭРК-135', 'ЭРК-ПОВ');
UPDATE `pw_articles` SET `conn_kind` = 'corner' WHERE `role` = 'addon' AND `sku` = 'ЭРК-90';

INSERT INTO `pw_articles` (`system_id`,`role`,`category`,`sku`,`name`,`unit`,`price`,`waste_pct`,`addon_size`,`conn_kind`,`pack_qty`,`whip_len`,`weight_kg_m`,`note`,`active`) VALUES
(NULL,'addon','Доборные элементы','УС-90','Соединительный угол 90° (угловой профиль)','м',3600,5,70,'corner',6.5,6500,1.10,'Угол двух изделий под 90°',1),
(NULL,'addon','Доборные элементы','АД-ЭРК','Адаптер эркерного соединителя','м',650,5,0,'adapter',6.5,6500,0.30,'Ставится с двух сторон эркера/угла в паз рамы',1),
(NULL,'addon','Доборные элементы','ПЛ-СОЕД','Соединительная планка накладная 40 мм','м',450,5,0,'strip',6.5,6500,0.20,'Изделия стыкуются вплотную, стык закрывается планкой',1);

-- Свои шаблоны изделий компании (для конструкций, которых нет среди стандартных)
CREATE TABLE IF NOT EXISTS `pw_product_templates` (
  `id`           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name`         VARCHAR(120) NOT NULL,
  `grp`          VARCHAR(60)  NOT NULL DEFAULT 'Мои шаблоны',
  `construction` JSON NOT NULL,
  `geometry`     JSON NULL COMMENT 'Снимок чертежа для значка',
  `sort`         SMALLINT NOT NULL DEFAULT 100,
  `created_at`   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
