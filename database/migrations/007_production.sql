-- Версия 7: задания в цех — этапы производства, задания, учёт выполнения по изделиям.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `pw_stages` (
  `id`      INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `code`    VARCHAR(30)  NOT NULL,
  `name`    VARCHAR(80)  NOT NULL,
  `hint`    VARCHAR(255) NULL COMMENT 'Что делается на участке',
  `sort`    SMALLINT NOT NULL DEFAULT 0,
  `active`  TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_jobs` (
  `id`          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `number`      VARCHAR(20)  NOT NULL,
  `title`       VARCHAR(160) NULL,
  `status`      VARCHAR(20)  NOT NULL DEFAULT 'new' COMMENT 'new, in_work, done',
  `due_date`    DATE NULL,
  `notes`       TEXT NULL,
  `created_at`  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_number` (`number`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_job_orders` (
  `job_id`    INT UNSIGNED NOT NULL,
  `order_id`  INT UNSIGNED NOT NULL,
  PRIMARY KEY (`job_id`, `order_id`),
  KEY `idx_order` (`order_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Выполнение: изделие (маркировка «заказ/позиция#экземпляр») × этап
CREATE TABLE IF NOT EXISTS `pw_job_progress` (
  `job_id`   INT UNSIGNED NOT NULL,
  `mark`     VARCHAR(40)  NOT NULL,
  `stage`    VARCHAR(30)  NOT NULL,
  `done_at`  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`job_id`, `mark`, `stage`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `pw_stages` (`code`,`name`,`hint`,`sort`) VALUES
('cut','Раскрой профиля','Резка профиля рамы, створок, импостов, штапика и порога по картам раскроя',10),
('reinf','Армирование','Резка армирования, установка в профиль и крепление саморезами',20),
('mill','Фрезеровка и дренаж','Дренажные и вентиляционные отверстия, фрезеровка торцов импоста, отверстия под замки',30),
('weld','Сварка и зачистка','Сварка рам и створок на ус 45°, зачистка сварных швов и углов',40),
('mullion','Импосты','Установка импостов на соединители, торцевые прокладки',50),
('hardware','Фурнитура','Установка фурнитуры на створки и раму, навеска створок, регулировка',60),
('glazing','Остекление','Установка стеклопакетов и панелей на подкладки, штапик',70),
('qc','Контроль и упаковка','Проверка размеров и открывания, маркировка, упаковка',80);
