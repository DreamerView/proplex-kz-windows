-- 088: Заказ дилера — срок изготовления, упаковка, комплектация со склада, изменения после отправки.
--   pw_orders.ready_estimate — ориентировочная готовность (при отправке дилером — сегодня + срок из настройки dealer_lead_days,
--     менеджер может поправить), glaze_sash — растахозить (стеклопакеты в створках), glaze_fixed — запакетить
--     (стеклопакеты в глухих частях), пусто — не указано.
--   pw_orders.change_* — просьба дилера изменить отправленный заказ и ответ завода: текст и время просьбы,
--     состояние (requested — просит, offered — завод предлагает вернуть с доплатой, returned — возвращён на правку,
--     declined — отказано), доплата, ответ менеджера, время ответа, предложил ли администратор (заказ в цеху).
--   pw_articles.dealer_sale, dealer_price — товар продаётся дилерам в комплектацию (пена, ленты, анкеры, ручки…) и его цена, тенге.
--   pw_order_costs — строки комплектации заказа (kind = kit, в цене клиенту): товар из номенклатуры, единица, собрано на складе.
-- Ничего существующего не меняется: колонки — только если их нет (по умолчанию — пусто или 0, суммы прежние),
-- настройки — только если их нет.
SET NAMES utf8mb4;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND column_name = 'ready_estimate');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD COLUMN ready_estimate DATE NULL COMMENT ''Ориентировочная готовность (заказ дилера)''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND column_name = 'glaze_sash');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD COLUMN glaze_sash TINYINT(1) NULL COMMENT ''Растахозить: стеклопакеты в створках (1 — да, 0 — нет, пусто — не указано)''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND column_name = 'glaze_fixed');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD COLUMN glaze_fixed TINYINT(1) NULL COMMENT ''Запакетить: стеклопакеты в глухих частях (1 — да, 0 — нет, пусто — не указано)''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND column_name = 'change_req');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD COLUMN change_req TEXT NULL COMMENT ''Дилер просит изменить отправленный заказ: что''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND column_name = 'change_req_at');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD COLUMN change_req_at DATETIME NULL COMMENT ''Когда дилер попросил изменить заказ''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND column_name = 'change_state');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD COLUMN change_state VARCHAR(12) NULL COMMENT ''Изменение заказа дилера: requested, offered, returned, declined''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND column_name = 'change_fee');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD COLUMN change_fee DECIMAL(12,2) NULL COMMENT ''Доплата за изменение заказа в производстве''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND column_name = 'change_note');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD COLUMN change_note TEXT NULL COMMENT ''Ответ завода на просьбу дилера''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND column_name = 'change_at');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD COLUMN change_at DATETIME NULL COMMENT ''Когда завод ответил на просьбу дилера''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND column_name = 'change_admin');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD COLUMN change_admin TINYINT(1) NULL COMMENT ''Вернуть с доплатой предложил администратор: при согласии дилера заказ снимается с производства''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

-- Номенклатура: товар продаётся дилерам в комплектацию и его цена (тенге)
SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_articles' AND column_name = 'dealer_sale');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_articles ADD COLUMN dealer_sale TINYINT(1) NOT NULL DEFAULT 0 COMMENT ''Продаётся дилерам (комплектация заказа)''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_articles' AND column_name = 'dealer_price');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_articles ADD COLUMN dealer_price DECIMAL(12,2) NULL COMMENT ''Цена продажи дилеру, тенге (пусто — дилеру не предлагается)''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

-- Строки комплектации заказа (pw_order_costs, kind = kit): товар, единица, собрано на складе
SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_order_costs' AND column_name = 'article_id');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_order_costs ADD COLUMN article_id INT UNSIGNED NULL COMMENT ''Товар номенклатуры (комплектация); пусто — строка текстом''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_order_costs' AND column_name = 'unit');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_order_costs ADD COLUMN unit VARCHAR(20) NULL COMMENT ''Единица (комплектация)''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_order_costs' AND column_name = 'picked');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_order_costs ADD COLUMN picked TINYINT(1) NOT NULL DEFAULT 0 COMMENT ''Собрано на складе к выдаче''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_order_costs' AND column_name = 'picked_at');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_order_costs ADD COLUMN picked_at DATETIME NULL COMMENT ''Когда собрано''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_order_costs' AND column_name = 'picked_by');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_order_costs ADD COLUMN picked_by INT UNSIGNED NULL COMMENT ''Кто собрал (pw_users)''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'pw_order_costs' AND index_name = 'idx_kind');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_order_costs ADD INDEX idx_kind (kind)', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

-- Настройки «Дилеры» (только если их нет)
INSERT INTO `pw_settings` (`skey`,`value`,`label`,`grp`,`type`,`sort`) VALUES
('dealer_lead_days','10','Срок изготовления сейчас, дней (ориентир для дилеров)','dealer','number',30),
('dealer_ready_warn_days','2','Предупредить дилера о готовности заказа за, дней','dealer','number',40)
ON DUPLICATE KEY UPDATE `skey` = `skey`;
