-- 127: сообщение «Данные системы … не подтверждены поставщиком — расчёт ориентировочный» — по настройке, по умолчанию не показывается.
-- Отметка «ориентир» у системы остаётся (Профильные системы); вернуть сообщение — поставить 1.
SET NAMES utf8mb4;

INSERT INTO pw_settings (skey, value, label, grp, type, sort)
SELECT 'warn_unconfirmed', '0', 'Предупреждать, что данные системы не подтверждены поставщиком (расчёт ориентировочный): 1 — да, 0 — нет', 'calc', 'number', 92
WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'warn_unconfirmed');
