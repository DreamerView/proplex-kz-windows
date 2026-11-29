-- Версия 14: раскрой парами; москитные системы (профиль, углы, полотна, шнур, крепление, ручки, цвет).
SET NAMES utf8mb4;

INSERT INTO `pw_settings` (`skey`,`value`,`label`,`grp`,`type`,`sort`) VALUES
('cut_pairs','frame,sash,reinf_frame,reinf_sash','Резать парами (роли через запятую: frame, sash, mullion, reinf_frame, reinf_sash, reinf_mullion; пусто — по одному хлысту)','calc','text',33);

-- ---------- Москитные системы ----------
-- Комплектующие москитной сетки (профиль режется в раскрое отдельной группой)
INSERT INTO `pw_articles` (`system_id`,`role`,`category`,`sku`,`name`,`unit`,`price`,`waste_pct`,`pack_qty`,`whip_len`,`weight_kg_m`,`active`) VALUES
(NULL,'mosq_profile','Москитные сетки','МП-25','Профиль москитной рамки 25×10','м',420,5,6,6000,0.12,1),
(NULL,'mosq_profile','Москитные сетки','МП-32У','Профиль москитной рамки усиленный 32×10','м',560,5,6,6000,0.16,1),
(NULL,'mosq_kit','Москитные сетки','МУ-25','Уголок соединительный москитной рамки','шт',35,0,NULL,NULL,NULL,1),
(NULL,'mosq_kit','Москитные сетки','МШ-5','Шнур уплотнительный (резинка) для сетки','м',45,5,NULL,NULL,NULL,1),
(NULL,'mosq_kit','Москитные сетки','МК-Z','Крепление москитной сетки Z-образное','шт',40,0,NULL,NULL,NULL,1),
(NULL,'mosq_kit','Москитные сетки','МК-Ф','Крепление-флажок поворотное','шт',30,0,NULL,NULL,NULL,1),
(NULL,'mosq_kit','Москитные сетки','МР-1','Ручка москитной сетки','шт',25,0,NULL,NULL,NULL,1);

CREATE TABLE IF NOT EXISTS `pw_mosq_systems` (
  `id`          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name`        VARCHAR(120) NOT NULL,
  `profile_id`  INT UNSIGNED NULL COMMENT 'Профиль рамки',
  `corner_id`   INT UNSIGNED NULL COMMENT 'Уголок (4 шт на сетку)',
  `cord_id`     INT UNSIGNED NULL COMMENT 'Шнур/резинка (по периметру)',
  `mount_id`    INT UNSIGNED NULL COMMENT 'Крепление',
  `mount_qty`   TINYINT UNSIGNED NOT NULL DEFAULT 4,
  `handle_id`   INT UNSIGNED NULL,
  `handle_qty`  TINYINT UNSIGNED NOT NULL DEFAULT 2,
  `size_add`    SMALLINT NOT NULL DEFAULT 20 COMMENT 'Сетка больше светового проёма на столько мм с каждой стороны',
  `labor`       DECIMAL(10,2) NOT NULL DEFAULT 0 COMMENT 'Сборка одной сетки, ₸',
  `is_default`  TINYINT(1) NOT NULL DEFAULT 0,
  `active`      TINYINT(1) NOT NULL DEFAULT 1,
  `sort`        SMALLINT NOT NULL DEFAULT 100,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_mosq_meshes` (
  `id`          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name`        VARCHAR(120) NOT NULL,
  `price_m2`    DECIMAL(10,2) NOT NULL DEFAULT 0,
  `waste_pct`   DECIMAL(5,2) NOT NULL DEFAULT 10,
  `note`        VARCHAR(255) NULL,
  `is_default`  TINYINT(1) NOT NULL DEFAULT 0,
  `active`      TINYINT(1) NOT NULL DEFAULT 1,
  `sort`        SMALLINT NOT NULL DEFAULT 100,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `pw_mosq_systems` (`name`,`profile_id`,`corner_id`,`cord_id`,`mount_id`,`mount_qty`,`handle_id`,`handle_qty`,`size_add`,`labor`,`is_default`,`sort`)
SELECT 'Рамочная стандарт (Z-крепление)', (SELECT id FROM pw_articles WHERE sku='МП-25'), (SELECT id FROM pw_articles WHERE sku='МУ-25'), (SELECT id FROM pw_articles WHERE sku='МШ-5'),
       (SELECT id FROM pw_articles WHERE sku='МК-Z'), 4, (SELECT id FROM pw_articles WHERE sku='МР-1'), 2, 20, 600, 1, 10
UNION ALL
SELECT 'Рамочная усиленная (флажки)', (SELECT id FROM pw_articles WHERE sku='МП-32У'), (SELECT id FROM pw_articles WHERE sku='МУ-25'), (SELECT id FROM pw_articles WHERE sku='МШ-5'),
       (SELECT id FROM pw_articles WHERE sku='МК-Ф'), 4, (SELECT id FROM pw_articles WHERE sku='МР-1'), 2, 25, 800, 0, 20;

INSERT INTO `pw_mosq_meshes` (`name`,`price_m2`,`waste_pct`,`note`,`is_default`,`sort`) VALUES
('Стандарт (стекловолокно, серая)',900,10,NULL,1,10),
('Антикошка (усиленная)',3800,10,'Выдерживает когти животных',0,20),
('Антипыль (мелкая ячейка)',2600,10,NULL,0,30),
('Антипыльца (для аллергиков)',4200,10,NULL,0,40),
('Антимошка (ячейка 0,6 мм)',1900,10,NULL,0,50),
('Чёрная (лучше обзор)',1200,10,NULL,0,60);

-- Цвет москитной сетки — доплата за сетку
INSERT INTO `pw_acc_colors` (`element`,`name`,`hex`,`price_add`,`is_default`,`sort`,`active`) VALUES
('mosquito','Белая','#f4f5f7',0,1,10,1),
('mosquito','Коричневая','#5b3a26',350,0,20,1),
('mosquito','Антрацит','#383e42',350,0,30,1);

-- Соединение блоков разных систем (дверь + окно): допустимая разница монтажной глубины, мм
ALTER TABLE `pw_articles` ADD COLUMN `conn_depth_diff` SMALLINT UNSIGNED NULL COMMENT 'Соединитель: допустимая разница глубины систем, мм' AFTER `conn_face_out`;
UPDATE `pw_articles` SET `conn_depth_diff` = 20 WHERE `conn_kind` IN ('h', 'strip');
UPDATE `pw_articles` SET `conn_depth_diff` = 0 WHERE `conn_kind` IN ('plate', 'pipe', 'bay', 'corner');
