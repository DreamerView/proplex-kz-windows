-- 203: Отдел кадров — отсутствия сотрудников и личные данные с договором.
--   pw_staff_absences — отпуск, больничный, отгул, без содержания, командировка, прогул: с какого по какое число (включительно).
--                       В журнале посещаемости день без отметки прихода показывается буквой причины, в табеле — она же.
--   pw_staff_profile  — ИИН, адрес, контакт для экстренной связи, договор (номер, дата), ставка, дата и причина увольнения.
--                       Отдельной таблицей, чтобы не менять pw_staff: файл можно выполнить повторно.
-- Старые данные не меняются. Обе таблицы видит только отдел кадров (право «hr»).
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `pw_staff_absences` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL COMMENT 'Сотрудник (pw_users)',
  `kind` VARCHAR(12) NOT NULL COMMENT 'vacation, sick, dayoff, unpaid, trip, absent',
  `date_from` DATE NOT NULL,
  `date_to` DATE NOT NULL COMMENT 'Включительно',
  `note` VARCHAR(255) NULL,
  `created_by` INT UNSIGNED NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user_from` (`user_id`, `date_from`),
  KEY `idx_dates` (`date_from`, `date_to`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_staff_profile` (
  `user_id` INT UNSIGNED NOT NULL,
  `iin` VARCHAR(12) NULL COMMENT 'ИИН, 12 цифр',
  `address` VARCHAR(255) NULL COMMENT 'Адрес проживания',
  `emergency_name` VARCHAR(120) NULL COMMENT 'Кому звонить в экстренном случае',
  `emergency_phone` VARCHAR(40) NULL,
  `contract_no` VARCHAR(40) NULL COMMENT 'Номер трудового договора',
  `contract_date` DATE NULL,
  `rate` DECIMAL(12,2) NULL COMMENT 'Ставка',
  `rate_kind` VARCHAR(8) NULL COMMENT 'month — оклад в месяц, day — за день, hour — за час',
  `left_on` DATE NULL COMMENT 'Дата увольнения',
  `left_reason` VARCHAR(255) NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
