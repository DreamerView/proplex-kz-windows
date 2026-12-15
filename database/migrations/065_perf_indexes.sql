-- 065: Индексы для скорости — данные не меняются, только быстрее поиск и сортировка.
--   pw_orders.idx_manager  — менеджер видит только свои заказы (o.manager_id = ?): без индекса — просмотр всей таблицы;
--   pw_orders.idx_created  — список заказов по дате создания (новые сверху);
--   pw_jobs.idx_created    — список заданий в цех по дате создания;
--   pw_shop_sessions.idx_open — открытые работы участка (ended_at IS NULL AND station = ?) — опрос планшетов цеха каждые 30 с.
--   Обычный ADD INDEX (без IF NOT EXISTS) — одинаково работает в MySQL 8 и MariaDB; одна команда на таблицу.
SET NAMES utf8mb4;

ALTER TABLE `pw_orders` ADD INDEX `idx_manager` (`manager_id`), ADD INDEX `idx_created` (`created_at`);
ALTER TABLE `pw_jobs` ADD INDEX `idx_created` (`created_at`);
ALTER TABLE `pw_shop_sessions` ADD INDEX `idx_open` (`ended_at`, `station`, `started_at`);
