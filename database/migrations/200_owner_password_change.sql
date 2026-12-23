-- Обязательная смена временного пароля управления копиями.
ALTER TABLE pw_users ADD COLUMN must_change_password TINYINT(1) NOT NULL DEFAULT 0;
