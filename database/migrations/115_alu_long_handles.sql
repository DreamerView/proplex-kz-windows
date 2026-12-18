-- 115: длинные (тяговые) ручки AL HAUSE YF-T — к дверям по позициям («Ручка») и к раздвижным створкам («Длинная ручка», с одной или двух сторон).
-- По каталогу Allhause, стр. 7: ручка-труба тяговая YF-T 19980001–003 (800, 1200, 1500, 1800 мм), ручка тяговая YF-T 19980004 (1000, 1200, 1500, 1800 мм).
-- Цена за 1 шт; цен в каталоге нет — 0, впишите в «Материалы и цены → Комплекты фурнитуры». Слово «скоба» в названии — для подбора замка с роликом.
SET NAMES utf8mb4;
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 800 мм, антрацит, 1 шт', 'AL HAUSE', 'YF-T 19980001', 'door_handle', NULL, 'pull', 800, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 501, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'door_handle' AND sku = 'YF-T 19980001' AND size_mm = 800);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 1200 мм, антрацит, 1 шт', 'AL HAUSE', 'YF-T 19980001', 'door_handle', NULL, 'pull', 1200, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 502, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'door_handle' AND sku = 'YF-T 19980001' AND size_mm = 1200);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 1500 мм, антрацит, 1 шт', 'AL HAUSE', 'YF-T 19980001', 'door_handle', NULL, 'pull', 1500, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 503, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'door_handle' AND sku = 'YF-T 19980001' AND size_mm = 1500);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 1800 мм, антрацит, 1 шт', 'AL HAUSE', 'YF-T 19980001', 'door_handle', NULL, 'pull', 1800, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 504, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'door_handle' AND sku = 'YF-T 19980001' AND size_mm = 1800);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 800 мм, чёрная, 1 шт', 'AL HAUSE', 'YF-T 19980002', 'door_handle', NULL, 'pull', 800, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 505, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'door_handle' AND sku = 'YF-T 19980002' AND size_mm = 800);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 1200 мм, чёрная, 1 шт', 'AL HAUSE', 'YF-T 19980002', 'door_handle', NULL, 'pull', 1200, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 506, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'door_handle' AND sku = 'YF-T 19980002' AND size_mm = 1200);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 1500 мм, чёрная, 1 шт', 'AL HAUSE', 'YF-T 19980002', 'door_handle', NULL, 'pull', 1500, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 507, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'door_handle' AND sku = 'YF-T 19980002' AND size_mm = 1500);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 1800 мм, чёрная, 1 шт', 'AL HAUSE', 'YF-T 19980002', 'door_handle', NULL, 'pull', 1800, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 508, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'door_handle' AND sku = 'YF-T 19980002' AND size_mm = 1800);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 800 мм, белая, 1 шт', 'AL HAUSE', 'YF-T 19980003', 'door_handle', NULL, 'pull', 800, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 509, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'door_handle' AND sku = 'YF-T 19980003' AND size_mm = 800);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 1200 мм, белая, 1 шт', 'AL HAUSE', 'YF-T 19980003', 'door_handle', NULL, 'pull', 1200, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 510, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'door_handle' AND sku = 'YF-T 19980003' AND size_mm = 1200);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 1500 мм, белая, 1 шт', 'AL HAUSE', 'YF-T 19980003', 'door_handle', NULL, 'pull', 1500, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 511, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'door_handle' AND sku = 'YF-T 19980003' AND size_mm = 1500);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 1800 мм, белая, 1 шт', 'AL HAUSE', 'YF-T 19980003', 'door_handle', NULL, 'pull', 1800, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 512, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'door_handle' AND sku = 'YF-T 19980003' AND size_mm = 1800);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая 1000 мм, хром, 1 шт', 'AL HAUSE', 'YF-T 19980004', 'door_handle', NULL, 'pull', 1000, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 513, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'door_handle' AND sku = 'YF-T 19980004' AND size_mm = 1000);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая 1200 мм, хром, 1 шт', 'AL HAUSE', 'YF-T 19980004', 'door_handle', NULL, 'pull', 1200, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 514, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'door_handle' AND sku = 'YF-T 19980004' AND size_mm = 1200);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая 1500 мм, хром, 1 шт', 'AL HAUSE', 'YF-T 19980004', 'door_handle', NULL, 'pull', 1500, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 515, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'door_handle' AND sku = 'YF-T 19980004' AND size_mm = 1500);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая 1800 мм, хром, 1 шт', 'AL HAUSE', 'YF-T 19980004', 'door_handle', NULL, 'pull', 1800, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 516, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'door_handle' AND sku = 'YF-T 19980004' AND size_mm = 1800);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 800 мм, антрацит, 1 шт', 'AL HAUSE', 'YF-T 19980001', 'slide_handle', NULL, 'pull', 800, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 517, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'slide_handle' AND sku = 'YF-T 19980001' AND size_mm = 800);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 1200 мм, антрацит, 1 шт', 'AL HAUSE', 'YF-T 19980001', 'slide_handle', NULL, 'pull', 1200, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 518, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'slide_handle' AND sku = 'YF-T 19980001' AND size_mm = 1200);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 1500 мм, антрацит, 1 шт', 'AL HAUSE', 'YF-T 19980001', 'slide_handle', NULL, 'pull', 1500, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 519, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'slide_handle' AND sku = 'YF-T 19980001' AND size_mm = 1500);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 1800 мм, антрацит, 1 шт', 'AL HAUSE', 'YF-T 19980001', 'slide_handle', NULL, 'pull', 1800, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 520, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'slide_handle' AND sku = 'YF-T 19980001' AND size_mm = 1800);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 800 мм, чёрная, 1 шт', 'AL HAUSE', 'YF-T 19980002', 'slide_handle', NULL, 'pull', 800, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 521, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'slide_handle' AND sku = 'YF-T 19980002' AND size_mm = 800);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 1200 мм, чёрная, 1 шт', 'AL HAUSE', 'YF-T 19980002', 'slide_handle', NULL, 'pull', 1200, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 522, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'slide_handle' AND sku = 'YF-T 19980002' AND size_mm = 1200);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 1500 мм, чёрная, 1 шт', 'AL HAUSE', 'YF-T 19980002', 'slide_handle', NULL, 'pull', 1500, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 523, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'slide_handle' AND sku = 'YF-T 19980002' AND size_mm = 1500);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 1800 мм, чёрная, 1 шт', 'AL HAUSE', 'YF-T 19980002', 'slide_handle', NULL, 'pull', 1800, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 524, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'slide_handle' AND sku = 'YF-T 19980002' AND size_mm = 1800);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 800 мм, белая, 1 шт', 'AL HAUSE', 'YF-T 19980003', 'slide_handle', NULL, 'pull', 800, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 525, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'slide_handle' AND sku = 'YF-T 19980003' AND size_mm = 800);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 1200 мм, белая, 1 шт', 'AL HAUSE', 'YF-T 19980003', 'slide_handle', NULL, 'pull', 1200, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 526, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'slide_handle' AND sku = 'YF-T 19980003' AND size_mm = 1200);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 1500 мм, белая, 1 шт', 'AL HAUSE', 'YF-T 19980003', 'slide_handle', NULL, 'pull', 1500, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 527, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'slide_handle' AND sku = 'YF-T 19980003' AND size_mm = 1500);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая (труба) 1800 мм, белая, 1 шт', 'AL HAUSE', 'YF-T 19980003', 'slide_handle', NULL, 'pull', 1800, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 528, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'slide_handle' AND sku = 'YF-T 19980003' AND size_mm = 1800);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая 1000 мм, хром, 1 шт', 'AL HAUSE', 'YF-T 19980004', 'slide_handle', NULL, 'pull', 1000, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 529, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'slide_handle' AND sku = 'YF-T 19980004' AND size_mm = 1000);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая 1200 мм, хром, 1 шт', 'AL HAUSE', 'YF-T 19980004', 'slide_handle', NULL, 'pull', 1200, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 530, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'slide_handle' AND sku = 'YF-T 19980004' AND size_mm = 1200);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая 1500 мм, хром, 1 шт', 'AL HAUSE', 'YF-T 19980004', 'slide_handle', NULL, 'pull', 1500, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 531, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'slide_handle' AND sku = 'YF-T 19980004' AND size_mm = 1500);
INSERT INTO pw_hw_kits (name, brand, sku, opening, kg_to, shape, size_mm, price, price_black, note, data_status, data_source, sort, active)
SELECT 'Ручка-скоба тяговая 1800 мм, хром, 1 шт', 'AL HAUSE', 'YF-T 19980004', 'slide_handle', NULL, 'pull', 1800, 0, 0, 'Каталог Allhause, стр. 7; цена не указана', 'ok', 'Каталог Allhause (рабочая версия)', 532, 1
WHERE NOT EXISTS (SELECT 1 FROM pw_hw_kits WHERE opening = 'slide_handle' AND sku = 'YF-T 19980004' AND size_mm = 1800);
