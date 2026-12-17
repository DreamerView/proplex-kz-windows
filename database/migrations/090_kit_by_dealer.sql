-- 090: Строка комплектации заказа добавлена дилером (pw_order_costs.by_dealer = 1).
--   Только такие строки дилер меняет и удаляет в своём черновике, и только их цена обновляется по номенклатуре при отправке.
--   Строки менеджера (своя цена, строки текстом) дилер не трогает. По умолчанию 0 — строка менеджера.
SET NAMES utf8mb4;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_order_costs' AND column_name = 'by_dealer');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_order_costs ADD COLUMN by_dealer TINYINT(1) NOT NULL DEFAULT 0 COMMENT ''Строку комплектации добавил дилер''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;
