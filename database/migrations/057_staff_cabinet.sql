-- 057: Кабинет сотрудника-исполнителя (сборщик в цеху, монтажник) и «Отдел кадров».
--   Роль worker («Сборщик / монтажник») видит только свой кабинет: отметки «Пришёл / Ушёл», профиль, обучение и тесты.
--   pw_staff            — профиль: участок (shop — цех, install — монтаж), должность, дата выхода, дата рождения, фото, удостоверение;
--                         регистрация при первом входе: пароль от администратора → свой пароль, фото, данные, удостоверение
--                         (pw_temp, onboarded_at); пока не прошёл — кабинет закрыт;
--   pw_files            — загруженные файлы (фото, удостоверения, медиа уроков); на диске — storage/uploads, имя без расширения,
--                         отдаются только через /api/files/{id} с проверкой прав (удостоверение — сам сотрудник и отдел кадров);
--   pw_attendance       — отметки прихода и ухода (время сервера), место и координаты — если сотрудник разрешил;
--   pw_lessons          — уроки: участок (shop, install, common — общие), тема, карточки «делай так / не делай так → что будет»;
--   pw_tests, pw_test_questions, pw_test_attempts — тесты после уроков и итоговые, вопросы, попытки с баллами;
--   pw_lesson_done      — кто какой урок изучил.
--   Стартовые уроки и тесты — database/training/seed.json (загружаются сами при первом открытии обучения).
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `pw_staff` (
  `user_id` INT UNSIGNED NOT NULL,
  `area` VARCHAR(10) NOT NULL DEFAULT 'shop' COMMENT 'Участок: shop — цех (сборщик), install — монтаж',
  `position` VARCHAR(80) NULL COMMENT 'Должность',
  `hired_on` DATE NULL COMMENT 'Дата выхода на работу',
  `photo_id` INT UNSIGNED NULL COMMENT 'Фото сотрудника (pw_files)',
  `doc_id` INT UNSIGNED NULL COMMENT 'Удостоверение, лицевая сторона',
  `doc2_id` INT UNSIGNED NULL COMMENT 'Удостоверение, оборот',
  `hr_note` VARCHAR(500) NULL COMMENT 'Заметка отдела кадров (сотрудник не видит)',
  `birth_date` DATE NULL COMMENT 'Дата рождения',
  `pw_temp` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '1 — пароль выдал или сбросил администратор: при входе сотрудник задаёт свой',
  `onboarded_at` DATETIME NULL COMMENT 'Когда сотрудник прошёл регистрацию (фото, данные, удостоверение); до этого кабинет закрыт',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_files` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `purpose` VARCHAR(12) NOT NULL COMMENT 'photo, doc — документы сотрудника; lesson — медиа уроков',
  `user_id` INT UNSIGNED NULL COMMENT 'Чей документ (photo, doc)',
  `name` VARCHAR(160) NOT NULL COMMENT 'Имя файла при загрузке',
  `mime` VARCHAR(80) NOT NULL,
  `size` INT UNSIGNED NOT NULL,
  `stored` VARCHAR(64) NOT NULL COMMENT 'Имя на диске в storage/uploads/<папка>/',
  `created_by` INT UNSIGNED NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_owner` (`purpose`, `user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_attendance` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `day` DATE NOT NULL COMMENT 'День прихода',
  `in_at` DATETIME NOT NULL,
  `out_at` DATETIME NULL,
  `in_geo` VARCHAR(60) NULL COMMENT 'Широта,долгота,точность м — при отметке прихода',
  `out_geo` VARCHAR(60) NULL,
  `note` VARCHAR(255) NULL COMMENT 'Где работал: цех, объект',
  `edited_by` INT UNSIGNED NULL COMMENT 'Кто из отдела кадров поправил',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user_day` (`user_id`, `day`),
  KEY `idx_day` (`day`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_lessons` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(40) NULL COMMENT 'Код стартового урока (seed.json)',
  `area` VARCHAR(10) NOT NULL DEFAULT 'common' COMMENT 'shop — цех, install — монтаж, common — всем',
  `block` VARCHAR(80) NOT NULL DEFAULT '' COMMENT 'Тема — заголовок группы уроков',
  `title` VARCHAR(160) NOT NULL,
  `emoji` VARCHAR(16) NULL,
  `intro` TEXT NULL,
  `cards` LONGTEXT NULL COMMENT 'Карточки урока (JSON)',
  `minutes` TINYINT UNSIGNED NULL COMMENT 'Примерно минут на урок',
  `sort` INT NOT NULL DEFAULT 0,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_code` (`code`),
  KEY `idx_area` (`area`, `sort`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_tests` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(40) NULL,
  `lesson_id` INT UNSIGNED NULL COMMENT 'Тест после урока; NULL — итоговый',
  `area` VARCHAR(10) NOT NULL DEFAULT 'common',
  `kind` VARCHAR(10) NOT NULL DEFAULT 'lesson' COMMENT 'lesson — после урока, final — итоговый по участку',
  `title` VARCHAR(160) NOT NULL,
  `pass_pct` TINYINT UNSIGNED NOT NULL DEFAULT 70 COMMENT 'Сдан — от стольки % верных',
  `sort` INT NOT NULL DEFAULT 0,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_code` (`code`),
  KEY `idx_lesson` (`lesson_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_test_questions` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `test_id` INT UNSIGNED NOT NULL,
  `q` TEXT NOT NULL,
  `options` TEXT NOT NULL COMMENT 'Варианты ответа (JSON-массив строк)',
  `correct` VARCHAR(40) NOT NULL COMMENT 'Номера верных вариантов через запятую, с 0',
  `why` TEXT NULL COMMENT 'Почему так и что будет при ошибке — показывается после ответа',
  `sort` INT NOT NULL DEFAULT 0,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  KEY `idx_test` (`test_id`, `sort`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_test_attempts` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `test_id` INT UNSIGNED NOT NULL,
  `score` SMALLINT UNSIGNED NOT NULL COMMENT 'Верных ответов',
  `total` SMALLINT UNSIGNED NOT NULL COMMENT 'Всего вопросов',
  `pct` TINYINT UNSIGNED NOT NULL,
  `passed` TINYINT(1) NOT NULL DEFAULT 0,
  `answers` TEXT NULL COMMENT '{id вопроса: [выбранные варианты]}',
  `created_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_user_test` (`user_id`, `test_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_lesson_done` (
  `user_id` INT UNSIGNED NOT NULL,
  `lesson_id` INT UNSIGNED NOT NULL,
  `done_at` DATETIME NOT NULL,
  PRIMARY KEY (`user_id`, `lesson_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Пороги и смена — «Отдел кадров → Пороги и смена». Это только пометки для руководителя, сами ничего не делают.
INSERT INTO pw_settings (skey, value, label, grp, type, sort)
SELECT 'hr_bonus_pct', '90', 'Итоговый тест: от стольки % — пометка «к премии»', 'hr', 'number', 10
WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'hr_bonus_pct');
INSERT INTO pw_settings (skey, value, label, grp, type, sort)
SELECT 'hr_low_pct', '50', 'Итоговый тест: ниже стольки % — пометка «под увольнение / на пересдачу»', 'hr', 'number', 20
WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'hr_low_pct');
INSERT INTO pw_settings (skey, value, label, grp, type, sort)
SELECT 'hr_final_days', '30', 'Итоговый тест сдать за столько дней с выхода на работу (0 — без срока)', 'hr', 'number', 30
WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'hr_final_days');
INSERT INTO pw_settings (skey, value, label, grp, type, sort)
SELECT 'hr_shift_start', '09:00', 'Начало смены, чч:мм (для пометки «опоздал»)', 'hr', 'text', 40
WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'hr_shift_start');
INSERT INTO pw_settings (skey, value, label, grp, type, sort)
SELECT 'hr_late_min', '10', 'Опоздание — если пришёл позже начала смены больше чем на, мин', 'hr', 'number', 50
WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'hr_late_min');
INSERT INTO pw_settings (skey, value, label, grp, type, sort)
SELECT 'hr_onboard_doc', '1', 'При первом входе удостоверение обязательно: 1 — да, 0 — можно загрузить позже', 'hr', 'number', 60
WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'hr_onboard_doc');
-- Стартовые уроки загружены (служебная отметка, на страницах настроек не показывается)
INSERT INTO pw_settings (skey, value, label, grp, type, sort)
SELECT 'training_seeded', '0', 'Стартовые уроки загружены (служебная)', 'internal', 'text', 0
WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'training_seeded');
