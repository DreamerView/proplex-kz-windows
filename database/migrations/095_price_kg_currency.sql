-- 095: цена профиля за кг в долларах (алюминий покупается за $/кг).
--   pw_systems.price_kg_cur — валюта цены за кг: KZT (как было), USD или RUB; по умолчанию KZT — расчёт прежний;
--   настройка rate_usd — курс доллара, ₸ за 1 $ (0 — не задан: в расчёте предупреждение).
SET NAMES utf8mb4;

ALTER TABLE pw_systems ADD COLUMN price_kg_cur CHAR(3) NOT NULL DEFAULT 'KZT' COMMENT 'Валюта цены за кг: KZT, USD, RUB' AFTER price_kg;

INSERT INTO pw_settings (skey, value, label, grp, type, sort) VALUES
('rate_usd', '0', 'Курс доллара: ₸ за 1 $ (для цены алюминиевого профиля за кг; 0 — не задан)', 'calc', 'number', 6)
ON DUPLICATE KEY UPDATE skey = skey;
