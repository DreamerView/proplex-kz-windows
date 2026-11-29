-- Версия 28: соединители блоков — реальная ширина на чертеже.
-- Соединительный профиль («лапша») — рамы почти встык: зазор 4 мм, видно 6 мм.
-- Соединительная планка — узкая полоса 8 мм поверх стыка. H-профиль (шире) и труба (по сечению) — без изменений.
SET NAMES utf8mb4;

UPDATE pw_articles SET name = 'Соединительный профиль «лапша» (связка изделий)', addon_size = 4, conn_face_in = 6, conn_face_out = 6
WHERE role = 'addon' AND conn_kind = 'strip' AND sku = 'СП-60';

UPDATE pw_articles SET name = 'Соединительная планка (узкая, накладная)', conn_face_in = 8, conn_face_out = 8
WHERE role = 'addon' AND conn_kind = 'plate' AND sku = 'ПЛ-СОЕД';

-- Масса и теплозащита изделия — показывать по запросу (в описании изделия, КП и конструкторе); по умолчанию скрыты
INSERT INTO `pw_settings` (`skey`,`value`,`label`,`grp`,`type`,`sort`) VALUES
('show_weight','0','Показывать массу изделия (описание, КП, конструктор): 1 — да, 0 — нет','calc','number',90),
('show_thermal','0','Показывать теплозащиту R₀ (описание, КП, конструктор): 1 — да, 0 — нет','calc','number',91)
ON DUPLICATE KEY UPDATE `skey` = `skey`;
