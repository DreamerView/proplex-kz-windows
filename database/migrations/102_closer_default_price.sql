-- 102: условная цена доводчиков NOTEDO — 10 000 ₸ (по слову заказчика, до прайса поставщика).
-- Только там, где цена ещё не проставлена (0); строки помечаются «ориентир».
SET NAMES utf8mb4;

UPDATE `pw_hw_kits`
SET `price` = 10000, `data_status` = 'est', `data_source` = 'notedo.ru — модели и вес двери; цена условная'
WHERE `opening` = 'door_closer' AND `brand` = 'NOTEDO' AND `price` = 0;
