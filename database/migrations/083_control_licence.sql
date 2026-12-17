-- 083: Панель копий и архив заказов в PDF (docs/ПАНЕЛЬ-КОПИЙ.md).
--   pw_ctl_copies, pw_ctl_payments, pw_ctl_tasks, pw_ctl_reminders — нужны только главной программе с панелью копий
--   (в .env CONTROL_PANEL=1); в остальных копиях таблицы пустые и ничего не меняют.
--   pw_order_pdf — какие заказы уже в архиве PDF (файлы — storage/archive/orders). Архив по умолчанию выключен
--   (настройка pdf_archive = 0): его включают на странице «Обновления и копии».
--   Заказы, цены, настройки и пользователи не меняются.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `pw_ctl_copies` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `code`          VARCHAR(40)  NOT NULL COMMENT 'Код копии (латиница): CONTROL_CODE в .env копии',
  `name`          VARCHAR(160) NOT NULL COMMENT 'Фирма',
  `domain`        VARCHAR(190) NULL,
  `channel`       VARCHAR(20)  NOT NULL DEFAULT 'release' COMMENT 'Ветка обновлений: release или main',
  `status`        VARCHAR(12)  NOT NULL DEFAULT 'new' COMMENT 'new, active, suspended, deleting, deleted',
  `secret`        VARCHAR(64)  NOT NULL COMMENT 'Ключ подписи: CONTROL_KEY в .env копии',
  `plan`          VARCHAR(80)  NULL,
  `seats`         TEXT         NULL COMMENT 'JSON: места по группам {admin, office, install, shop}, пусто — без ограничения',
  `modules`       TEXT         NULL COMMENT 'JSON: модули {shop: true|false}',
  `fee`           DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'Сумма в месяц',
  `currency`      VARCHAR(8)   NOT NULL DEFAULT '₸',
  `paid_until`    DATE         NULL COMMENT 'Оплачено до (пусто — без срока)',
  `grace_days`    SMALLINT UNSIGNED NOT NULL DEFAULT 5 COMMENT 'Льготных дней после оплаченного, потом — только просмотр',
  `notice`        VARCHAR(500) NULL COMMENT 'Сообщение владельца в программе фирмы',
  `contact_name`  VARCHAR(120) NULL,
  `contact_phone` VARCHAR(40)  NULL,
  `contact_email` VARCHAR(160) NULL,
  `note`          TEXT         NULL,
  `docroot`       VARCHAR(255) NULL COMMENT 'Папка программы на сервере',
  `db_name`       VARCHAR(64)  NULL,
  `sys_user`      VARCHAR(64)  NULL,
  `stats`         LONGTEXT     NULL COMMENT 'Последнее, что сообщила копия (JSON)',
  `version`       VARCHAR(80)  NULL,
  `update_error`  TINYINT(1)   NOT NULL DEFAULT 0,
  `last_seen_at`  DATETIME     NULL,
  `created_at`    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_ctl_payments` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `copy_id`    INT UNSIGNED NOT NULL,
  `paid_on`    DATE         NOT NULL,
  `amount`     DECIMAL(12,2) NOT NULL DEFAULT 0,
  `months`     SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'На сколько месяцев продлено',
  `period_to`  DATE         NULL COMMENT 'Оплачено до — после этой оплаты',
  `note`       VARCHAR(255) NULL,
  `created_by` VARCHAR(120) NULL,
  `created_at` TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `copy_id` (`copy_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_ctl_tasks` (
  `id`          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `copy_id`     INT UNSIGNED NULL,
  `runner`      VARCHAR(8)   NOT NULL DEFAULT 'copy' COMMENT 'copy — выполнит копия; server — bin/provision.php',
  `kind`        VARCHAR(20)  NOT NULL,
  `payload`     LONGTEXT     NULL,
  `status`      VARCHAR(10)  NOT NULL DEFAULT 'queued' COMMENT 'queued, sent, running, done, error',
  `result`      TEXT         NULL,
  `created_by`  VARCHAR(120) NULL,
  `created_at`  DATETIME     NULL,
  `started_at`  DATETIME     NULL,
  `finished_at` DATETIME     NULL,
  PRIMARY KEY (`id`),
  KEY `copy_id` (`copy_id`),
  KEY `status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_ctl_reminders` (
  `id`      INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `copy_id` INT UNSIGNED NOT NULL,
  `kind`    VARCHAR(40)  NOT NULL COMMENT 'd10:ГГГГ-ММ-ДД — за сколько дней и до какой даты оплачено; manual: — вручную',
  `channel` VARCHAR(12)  NOT NULL DEFAULT 'list' COMMENT 'email, email_fail, list (только запись)',
  `note`    VARCHAR(500) NULL,
  `sent_at` DATETIME     NOT NULL,
  PRIMARY KEY (`id`),
  KEY `copy_kind` (`copy_id`, `kind`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_order_pdf` (
  `order_id` INT UNSIGNED NOT NULL,
  `number`   VARCHAR(20)  NULL COMMENT 'Номер заказа (останется, если заказ удалят)',
  `sig`      CHAR(32)     NOT NULL COMMENT 'Отпечаток заказа, по которому собран PDF',
  `file`     VARCHAR(190) NOT NULL DEFAULT '' COMMENT 'ГГГГ-ММ/zakaz-….pdf в storage/archive/orders',
  `bytes`    INT UNSIGNED NOT NULL DEFAULT 0,
  `made_at`  DATETIME     NOT NULL,
  `error`    VARCHAR(255) NULL,
  PRIMARY KEY (`order_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO pw_settings (skey, value, label, grp, type, sort) VALUES
('pdf_archive', '0', 'Архив заказов в PDF (Обновления и копии)', 'internal', 'bool', 90)
ON DUPLICATE KEY UPDATE skey = skey;
