-- 038: Армирование — ручное подтверждение «металл подходит к профилю», хотя по размерам камеры не проходит
-- (в таблице армирования знак «!» → нажать → подтвердить; вместо «!» — зелёная галочка). Список id профилей через запятую.
SET NAMES utf8mb4;
ALTER TABLE `pw_reinf_catalog` ADD COLUMN `fit_ok` VARCHAR(255) NULL AFTER `fit_profiles`;

-- Пилястра ПРОПЛЕКС 154: вид «пилястра» мог сброситься при правке в «Доборах» (в списке «Вид» не было пилястры) — вернуть
UPDATE pw_articles SET conn_kind = 'pilaster' WHERE sku = '154' AND role = 'addon' AND name LIKE '%иляст%' AND conn_kind IS NULL;
