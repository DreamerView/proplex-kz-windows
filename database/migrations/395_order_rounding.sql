-- Только новый заказ или копия из CRM получают 1 при создании.
ALTER TABLE pw_orders ADD COLUMN round_100 TINYINT NOT NULL DEFAULT 0;
