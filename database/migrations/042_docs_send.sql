-- 042: Акт выполненных работ и накладная; отправка клиенту ссылкой (WhatsApp, e-mail).
--   Новые виды документов (act, waybill) — в той же таблице pw_documents (type VARCHAR), схема не меняется.
--   pw_documents.share_token — ключ ссылки «для клиента» на документ (открывается без входа, только просмотр);
--   pw_orders.kp_token        — ключ ссылки на коммерческое предложение заказа;
--   pw_documents.sent_at      — когда последний раз отправлен клиенту.
SET NAMES utf8mb4;

INSERT INTO pw_settings (skey, value, label, grp, type, sort)
SELECT 'send_text', 'Здравствуйте{, имя}! {документ} от {компания}: {ссылка}', 'Текст сообщения клиенту (WhatsApp, e-mail). Подстановки: {, имя} {документ} {компания} {ссылка}', 'kp', 'textarea', 90
WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'send_text');

ALTER TABLE `pw_orders` ADD COLUMN `kp_token` VARCHAR(40) NULL COMMENT 'Ключ ссылки на КП для клиента', ADD UNIQUE KEY `uq_kp_token` (`kp_token`);
ALTER TABLE `pw_documents` ADD COLUMN `sent_at` DATETIME NULL COMMENT 'Отправлен клиенту';
ALTER TABLE `pw_documents` ADD COLUMN `share_token` VARCHAR(40) NULL COMMENT 'Ключ ссылки для клиента', ADD UNIQUE KEY `uq_share_token` (`share_token`);
