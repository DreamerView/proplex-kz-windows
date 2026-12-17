-- 089: Обучение для дилеров — администратор открывает дилерам уроки (цех, монтаж, общее) и итоговые тесты.
--   pw_lessons.for_dealers — урок открыт дилерам (виден в разделе дилера «Обучение»), тест урока открыт вместе с уроком.
--   pw_tests.for_dealers   — итоговый тест открыт дилерам (у теста урока не используется — он идёт за уроком).
-- По умолчанию 0 — дилерам ничего не открыто, сотрудники видят уроки как раньше.
-- Попытки и изученные уроки дилера — в тех же pw_test_attempts и pw_lesson_done (по user_id входа дилера).
SET NAMES utf8mb4;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_lessons' AND column_name = 'for_dealers');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_lessons ADD COLUMN for_dealers TINYINT(1) NOT NULL DEFAULT 0 COMMENT ''Урок открыт дилерам (раздел дилера «Обучение»)''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_tests' AND column_name = 'for_dealers');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_tests ADD COLUMN for_dealers TINYINT(1) NOT NULL DEFAULT 0 COMMENT ''Итоговый тест открыт дилерам''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;
