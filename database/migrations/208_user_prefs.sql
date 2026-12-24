-- 208: Личные настройки интерфейса пользователя — ширина и порядок колонок в списках
--   (заказы, черновики, снабжение, задания в цех). У каждого пользователя свои; у прежних записей нет — списки
--   выглядят как раньше. Заказы, цены, справочники и права не меняются.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `pw_user_prefs` (
  `user_id`    INT UNSIGNED NOT NULL COMMENT '0 — установка без пользователей',
  `pkey`       VARCHAR(64)  NOT NULL COMMENT 'Что настроено, например cols.orders',
  `value`      TEXT         NOT NULL COMMENT 'JSON',
  `updated_at` DATETIME     NOT NULL,
  PRIMARY KEY (`user_id`, `pkey`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
