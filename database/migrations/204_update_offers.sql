-- 204: разрешения на обновление для фирм (панель копий, docs/ПАНЕЛЬ-КОПИЙ.md).
--   pw_ctl_offers — какую версию владелец программы разрешил поставить фирме, когда и что с разрешением стало:
--   offered — действует, installed — фирма установила, withdrawn — отозвано, replaced — заменено новым разрешением.
--   Нужна только главной программе с панелью копий (в .env CONTROL_PANEL=1); в остальных копиях таблица пустая.
--   Заказы, цены, настройки и пользователи не меняются.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `pw_ctl_offers` (
  `id`           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `copy_id`      INT UNSIGNED NOT NULL,
  `sha`          CHAR(40)     NOT NULL COMMENT 'Коммит разрешённой версии',
  `build`        INT UNSIGNED NULL COMMENT 'Номер сборки (README «Версия N»)',
  `label`        VARCHAR(40)  NULL COMMENT 'Номер версии, например 1.0.0.2',
  `released_on`  DATE         NULL COMMENT 'Дата версии',
  `title`        VARCHAR(255) NULL COMMENT 'Заголовок версии',
  `note`         VARCHAR(1000) NULL COMMENT 'Сообщение владельца фирме',
  `status`       VARCHAR(12)  NOT NULL DEFAULT 'offered' COMMENT 'offered, installed, withdrawn, replaced',
  `from_version` VARCHAR(80)  NULL COMMENT 'Что стояло у фирмы, когда разрешили',
  `created_by`   VARCHAR(120) NULL,
  `created_at`   DATETIME     NOT NULL,
  `closed_at`    DATETIME     NULL,
  PRIMARY KEY (`id`),
  KEY `idx_copy_status` (`copy_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
