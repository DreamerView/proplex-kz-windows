-- 128: дверная петля HOPO ABH53 — колонковая, рама и створка заподлицо, крепится в евро-паз C (её считает RasKon у ALHAUSE,
-- заказ 4091: «ABH53.00.068H HOPO Навес дверной»). По каталогу HOPO 2021 (стр. 78): две петли держат створку до 120 кг,
-- три — до 150 кг. Поле kg_2 — «две петли держат до, кг»: число петель на створке подбирается по её массе, если менеджер
-- не задал своё. Вид на чертеже — новый hinge_g (петля в паз). Цена — как в RasKon (1,00 $ = 470 ₸), ориентир.
SET NAMES utf8mb4;

ALTER TABLE `pw_hw_kits`
  ADD COLUMN `kg_2` SMALLINT UNSIGNED NULL COMMENT 'Петли: две держат створку до, кг (число петель — по массе створки)' AFTER `kg_to`,
  MODIFY COLUMN `shape` VARCHAR(16) NULL COMMENT 'Вид на чертеже: hinge2, hinge3, hinge_s, hinge_g, lever, pull, pull_arc';

INSERT INTO `pw_hw_kits` (`name`, `brand`, `sku`, `opening`, `kg_to`, `kg_2`, `shape`, `price`, `price_black`, `note`, `data_status`, `data_source`, `sort`)
SELECT 'Петля дверная колонковая в паз (рама и створка заподлицо), евро-паз C', 'HOPO', 'ABH53.00', 'door_hinge', 150, 120, 'hinge_g', 470, 0,
       '2 шт — до 120 кг, 3 шт — до 150 кг; цвета: серебро, бронза, тёмная бронза', 'est',
       'Каталог HOPO 2021, стр. 78; цена — как в RasKon ALHAUSE (заказ 4091), 1,00 $', 5
WHERE NOT EXISTS (SELECT 1 FROM `pw_hw_kits` WHERE `sku` = 'ABH53.00' AND `opening` = 'door_hinge');
