-- 086: Дилеры — фирмы-клиенты, которые сами считают окна по своей цене и отправляют заказы заводу (раздел «Дилер»).
--   pw_dealers — дилер: его фирма в клиентах (pw_clients: заказы, оплаты, долг — как у клиента), скидка от обычной цены
--     (пусто — общая из настроек «Дилеры»), своя наценка для своего клиента (только в КП дилера), наш ответственный
--     менеджер, реквизиты для КП дилера, заметка, включён ли.
--   pw_users.dealer_id — вход дилера (роль «Дилер»): к какому дилеру относится.
--   pw_orders: дилер, когда он отправил заказ (sent_at), самовывоз (дата, время), как дилер будет платить (pay_intent,
--     pay_note), его клиент (end_client, end_phone, end_address), его наценка, его номер и заметка.
--   pw_calculations.created_by — кто сохранил позицию.
--   Настройки «Дилеры»: скидка дилерам по умолчанию 0 % (цена как обычная), монтаж дилерам не предлагается (0).
-- Ничего существующего не меняется: таблица и колонки — только если их нет, настройки — только если их нет;
-- заказы, клиенты, цены и пользователи не трогаются.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `pw_dealers` (
  `id`           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `client_id`    INT UNSIGNED NOT NULL COMMENT 'Фирма дилера в клиентах (pw_clients)',
  `discount_pct` DECIMAL(5,2) NULL COMMENT 'Скидка от обычной цены, %; пусто — общая (настройка dealer_discount_pct)',
  `markup_pct`   DECIMAL(6,2) NULL COMMENT 'Наценка дилера для его клиента по умолчанию, % (только в КП дилера); пусто — 0',
  `manager_id`   INT UNSIGNED NULL COMMENT 'Наш ответственный менеджер (pw_users)',
  `kp_name`      VARCHAR(160) NULL COMMENT 'КП дилера: название (пусто — название фирмы)',
  `kp_phone`     VARCHAR(60)  NULL COMMENT 'КП дилера: телефон (пусто — телефон фирмы)',
  `kp_address`   VARCHAR(255) NULL COMMENT 'КП дилера: адрес (пусто — адрес фирмы)',
  `note`         TEXT         NULL,
  `active`       TINYINT(1)   NOT NULL DEFAULT 1,
  `created_at`   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_client` (`client_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Вход дилера: к какому дилеру относится
SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_users' AND column_name = 'dealer_id');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_users ADD COLUMN dealer_id INT UNSIGNED NULL COMMENT ''Дилер (роль «Дилер»), pw_dealers''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

-- Кто сохранил позицию
SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_calculations' AND column_name = 'created_by');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_calculations ADD COLUMN created_by INT UNSIGNED NULL COMMENT ''Кто сохранил позицию (pw_users)''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

-- Заказ дилера
SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND column_name = 'dealer_id');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD COLUMN dealer_id INT UNSIGNED NULL COMMENT ''Заказ дилера (pw_dealers); пусто — обычный заказ''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND column_name = 'sent_at');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD COLUMN sent_at DATETIME NULL COMMENT ''Когда дилер отправил заказ; пусто — черновик дилера''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND column_name = 'pickup_date');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD COLUMN pickup_date DATE NULL COMMENT ''Самовывоз: когда заберут''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND column_name = 'pickup_time');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD COLUMN pickup_time VARCHAR(20) NULL COMMENT ''Самовывоз: время («10:00», «после обеда»)''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND column_name = 'pay_intent');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD COLUMN pay_intent VARCHAR(20) NULL COMMENT ''Как дилер будет платить: cash_site, card_site, kaspi, prepaid, transfer''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND column_name = 'pay_note');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD COLUMN pay_note VARCHAR(160) NULL COMMENT ''Оплата: примечание дилера или менеджера''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND column_name = 'end_client');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD COLUMN end_client VARCHAR(160) NULL COMMENT ''Клиент дилера: имя''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND column_name = 'end_phone');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD COLUMN end_phone VARCHAR(40) NULL COMMENT ''Клиент дилера: телефон''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND column_name = 'end_address');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD COLUMN end_address VARCHAR(255) NULL COMMENT ''Клиент дилера: адрес''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND column_name = 'dealer_markup_pct');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD COLUMN dealer_markup_pct DECIMAL(6,2) NULL COMMENT ''Наценка дилера для его клиента, % (только КП дилера); пусто — его наценка по умолчанию''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND column_name = 'dealer_ref');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD COLUMN dealer_ref VARCHAR(40) NULL COMMENT ''Номер заказа у дилера''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND column_name = 'dealer_note');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD COLUMN dealer_note TEXT NULL COMMENT ''Заметка дилера к заказу''', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

SET @has = (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'pw_orders' AND index_name = 'idx_dealer');
SET @sql = IF(@has = 0, 'ALTER TABLE pw_orders ADD INDEX idx_dealer (dealer_id)', 'DO 0');
PREPARE st FROM @sql;
EXECUTE st;
DEALLOCATE PREPARE st;

-- Настройки «Дилеры» (только если их нет)
INSERT INTO `pw_settings` (`skey`,`value`,`label`,`grp`,`type`,`sort`) VALUES
('dealer_discount_pct','0','Скидка дилерам от обычной цены, % (у дилера в карточке своя — она главнее)','dealer','number',10),
('dealer_install','0','Дилер может заказывать монтаж','dealer','choice',20)
ON DUPLICATE KEY UPDATE `skey` = `skey`;
