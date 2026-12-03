-- 051: Права пользователя. Роль задаёт права по умолчанию; администратор может отметить человеку свои права галочками.
--   pw_users.caps — список прав через запятую (orders,clients,calc…); NULL — как у роли. У администратора всегда всё.
SET NAMES utf8mb4;

ALTER TABLE `pw_users` ADD COLUMN `caps` VARCHAR(500) NULL COMMENT 'Свои права через запятую; NULL — как у роли' AFTER `role`;
