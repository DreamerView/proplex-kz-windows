-- 059: «Цех на планшете» — отдельный модуль (включает администратор): сотрудник у станка видит задания своего участка,
--   смотрит изделие и заказ, работает (старт, пауза, другой заказ) и отмечает сделанное — по отметкам считается выработка за месяц.
--   pw_shop_stations  — участки цеха: что видит участок (раскрой профиля, армирование, стекло, фурнитура, уплотнитель…),
--                       какой этап цеха отмечается вместе с ним (доска выполнения задания) и сдельная расценка;
--   pw_shop_terminals — планшеты участков: вход сотрудника по PIN только с подключённого планшета (в базе — хеш ключа);
--   pw_shop_sessions  — работа сотрудника над заданием: начал, пауза (причина), другой заказ, закончил — для учёта часов;
--   pw_shop_done      — кто, когда и на каком участке сделал изделие задания; расценка и сумма — на момент отметки;
--   pw_shop_acts      — ключи уже принятых действий с планшета: повтор после обрыва связи не задваивает отметку;
--   pw_staff.pin_hash — PIN для входа на планшете (задаёт сам сотрудник), pw_staff.stations — его участки (пусто — любые).
--   Существующие задания, этапы, отметки на доске, пользователи и заказы не меняются.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `pw_shop_stations` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(20) NOT NULL,
  `name` VARCHAR(80) NOT NULL,
  `icon` VARCHAR(16) NULL,
  `view` VARCHAR(20) NOT NULL DEFAULT 'general' COMMENT 'Что видит участок: profile, reinf, mill, weld, mullion, seal, hardware, glass, glazing, mosquito, qc, general',
  `stage` VARCHAR(30) NULL COMMENT 'Этап цеха (pw_stages.code), который отмечается на доске вместе с участком; пусто — только выработка',
  `rate` DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'Сдельная расценка за единицу, ₸',
  `rate_per` VARCHAR(10) NOT NULL DEFAULT 'item' COMMENT 'Единица расценки: item — изделие, sash — створка, pane — стекло, m2 — м² изделия',
  `sort` SMALLINT NOT NULL DEFAULT 0,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `pw_shop_stations` (`code`, `name`, `icon`, `view`, `stage`, `sort`) VALUES
('profile', 'Резка профиля', '✂', 'profile', 'cut', 10),
('reinf', 'Армирование', '▥', 'reinf', 'reinf', 20),
('mill', 'Фрезеровка и дренаж', '◎', 'mill', 'mill', 30),
('weld', 'Сварка и зачистка', '✦', 'weld', 'weld', 40),
('mullion', 'Импосты', '╋', 'mullion', 'mullion', 50),
('seal', 'Уплотнитель', '∿', 'seal', NULL, 55),
('hardware', 'Фурнитура', '⚙', 'hardware', 'hardware', 60),
('glass', 'Резка стекла', '◇', 'glass', NULL, 65),
('glazing', 'Остекление', '▣', 'glazing', 'glazing', 70),
('mosquito', 'Москитные сетки', '▦', 'mosquito', NULL, 75),
('qc', 'Контроль и упаковка', '✔', 'qc', 'qc', 80);

CREATE TABLE IF NOT EXISTS `pw_shop_terminals` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(80) NOT NULL COMMENT 'Например: «Планшет у пилы»',
  `station` VARCHAR(20) NULL COMMENT 'Участок планшета; пусто — любой',
  `token_hash` CHAR(64) NOT NULL COMMENT 'SHA-256 ключа планшета (сам ключ — только на планшете)',
  `created_by` INT UNSIGNED NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `last_seen_at` DATETIME NULL,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_token` (`token_hash`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_shop_sessions` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `job_id` INT UNSIGNED NOT NULL,
  `station` VARCHAR(20) NOT NULL,
  `started_at` DATETIME NOT NULL,
  `ended_at` DATETIME NULL,
  `end_reason` VARCHAR(40) NULL COMMENT 'Пауза с причиной, другой заказ, закончил, выход, автозакрытие',
  `terminal_id` INT UNSIGNED NULL,
  PRIMARY KEY (`id`),
  KEY `idx_user_open` (`user_id`, `ended_at`),
  KEY `idx_job` (`job_id`, `station`),
  KEY `idx_started` (`started_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_shop_done` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `job_id` INT UNSIGNED NOT NULL,
  `mark` VARCHAR(40) NOT NULL COMMENT 'Изделие: «заказ/позиция#экземпляр»',
  `station` VARCHAR(20) NOT NULL,
  `user_id` INT UNSIGNED NOT NULL,
  `done_at` DATETIME NOT NULL,
  `basis` DECIMAL(10,3) NOT NULL DEFAULT 1 COMMENT 'Единиц расценки: изделие — 1, створок, стёкол или м²',
  `rate` DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'Расценка на момент отметки',
  `amount` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `terminal_id` INT UNSIGNED NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_unit` (`job_id`, `mark`, `station`),
  KEY `idx_user_day` (`user_id`, `done_at`),
  KEY `idx_day` (`done_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_shop_acts` (
  `uid` CHAR(36) NOT NULL COMMENT 'Ключ действия с планшета',
  `user_id` INT UNSIGNED NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`uid`),
  KEY `idx_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `pw_staff`
  ADD COLUMN `pin_hash` VARCHAR(255) NULL COMMENT 'PIN для входа на планшете цеха (хеш)' AFTER `onboarded_at`,
  ADD COLUMN `stations` VARCHAR(255) NULL COMMENT 'Участки цеха через запятую; пусто — любые' AFTER `pin_hash`;

INSERT IGNORE INTO `pw_settings` (`skey`, `value`, `label`, `grp`, `type`, `sort`) VALUES
('module_shop', '0', 'Модуль «Цех на планшете»: 1 — включён, 0 — выключен', 'modules', 'number', 10),
('shop_idle_min', '3', 'Планшет участка: выйти из сотрудника, если экран не трогали, минут (0 — не выходить)', 'shop', 'number', 10),
('shop_show_pay', '1', 'Показывать сотруднику его заработок по расценкам: 1 — да, 0 — нет', 'shop', 'number', 20),
('shop_undo_hours', '12', 'Сотрудник может отменить свою отметку «сделано» в течение, часов', 'shop', 'number', 30),
('shop_days', '45', 'Показывать на планшете задания не старше, дней (выполненные задания скрываются)', 'shop', 'number', 40);
