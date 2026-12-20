-- VHS 2020, standard SK. Prices 20.12.2026, average KZT x 1.30 once.
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
SET @vh=(SELECT id FROM pw_hardware WHERE name='VHS — стандарт' AND kind='window' ORDER BY id LIMIT 1);
SET @vc=(SELECT c.id FROM pw_hw_catalogs c JOIN pw_hw_articles a ON a.catalog_id=c.id JOIN pw_hw_items i ON i.article_id=a.id WHERE i.hardware_id=@vh AND c.brand='VHS' AND c.currency='KZT' ORDER BY c.id LIMIT 1);
SET @vh=IF(@vc IS NULL,NULL,@vh);
UPDATE pw_hardware SET note='VHS SK · каталог 2020 · 9/13 мм. Цены по остаткам 20.12.2026 +30% только для сопоставленных артикулов. Проверяйте монтаж и диаграммы нагрузок (стр. 11).',max_sash_kg=130 WHERE id=@vh;
INSERT INTO pw_hw_params (hardware_id,code,name,vals,def,from_opt,per_sash,sort) SELECT @vh,'axis','Паз','9=9 мм|13=13 мм','13',NULL,1,10 WHERE @vh IS NOT NULL AND NOT EXISTS(SELECT 1 FROM pw_hw_params WHERE hardware_id=@vh AND code='axis');
INSERT INTO pw_hw_params (hardware_id,code,name,vals,def,from_opt,per_sash,sort) SELECT @vh,'vhcorner','Верхний угол П/О','1=VCD-1 · 155×130|8=VCD-8 · 155×35|5=VCD-5 · 2 SK|7=VCD-7 · SK сверху','1',NULL,1,20 WHERE @vh IS NOT NULL AND NOT EXISTS(SELECT 1 FROM pw_hw_params WHERE hardware_id=@vh AND code='vhcorner');
INSERT INTO pw_hw_params (hardware_id,code,name,vals,def,from_opt,per_sash,sort) SELECT @vh,'vhext','Удлинитель П/О','off=Без VIL|top=VIL сверху · 500 мм|handle=VIL у ручки · 500 мм','off',NULL,1,30 WHERE @vh IS NOT NULL AND NOT EXISTS(SELECT 1 FROM pw_hw_params WHERE hardware_id=@vh AND code='vhext');
INSERT INTO pw_hw_params (hardware_id,code,name,vals,def,from_opt,per_sash,sort) SELECT @vh,'vhbottom','Низ П/О','vert=VAK + VY|horiz=Угол + VYK + VM2035','vert',NULL,1,40 WHERE @vh IS NOT NULL AND NOT EXISTS(SELECT 1 FROM pw_hw_params WHERE hardware_id=@vh AND code='vhbottom');
INSERT INTO pw_hw_params (hardware_id,code,name,vals,def,from_opt,per_sash,sort) SELECT @vh,'vhh','Петли','base=VKM-2 · комплект 100 кг|heavy=VKM-3 + VUMF2 · 130 кг','base','strong_hinge=heavy',1,50 WHERE @vh IS NOT NULL AND NOT EXISTS(SELECT 1 FROM pw_hw_params WHERE hardware_id=@vh AND code='vhh');
INSERT INTO pw_hw_params (hardware_id,code,name,vals,def,from_opt,per_sash,sort) SELECT @vh,'vhpress','Средний прижим','auto=На поворотной от 1600 мм|none=Без прижима|vgmd=VGMD|vgm=VGM + VGMK|vabm=VABM','auto',NULL,1,60 WHERE @vh IS NOT NULL AND NOT EXISTS(SELECT 1 FROM pw_hw_params WHERE hardware_id=@vh AND code='vhpress');
INSERT INTO pw_hw_params (hardware_id,code,name,vals,def,from_opt,per_sash,sort) SELECT @vh,'vhlift','Микролифт','yes=VKKE|lux=Люкс 13 мм|no=Без блокиратора','yes',NULL,1,70 WHERE @vh IS NOT NULL AND NOT EXISTS(SELECT 1 FROM pw_hw_params WHERE hardware_id=@vh AND code='vhlift');
INSERT INTO pw_hw_params (hardware_id,code,name,vals,def,from_opt,per_sash,sort) SELECT @vh,'cover','Накладки','white=Белый 9016|oak=Золотой дуб 8003|brown=Тёмно-коричневый 8017|grey=Антрацит 7016','white','@hinge_cover',1,80 WHERE @vh IS NOT NULL AND NOT EXISTS(SELECT 1 FROM pw_hw_params WHERE hardware_id=@vh AND code='cover');
INSERT INTO pw_hw_params (hardware_id,code,name,vals,def,from_opt,per_sash,sort) SELECT @vh,'vhstay','Фрамужные ножницы','vvm=VVM|ak=AKPEN','vvm',NULL,1,90 WHERE @vh IS NOT NULL AND NOT EXISTS(SELECT 1 FROM pw_hw_params WHERE hardware_id=@vh AND code='vhstay');
INSERT INTO pw_hw_params (hardware_id,code,name,vals,def,from_opt,per_sash,sort) SELECT @vh,'vhdrive','Привод П/О','std=VGR 15 мм|s=VGR-S 950–1400|slim=VIG 7,5 мм','std',NULL,1,100 WHERE @vh IS NOT NULL AND NOT EXISTS(SELECT 1 FROM pw_hw_params WHERE hardware_id=@vh AND code='vhdrive');
INSERT INTO pw_hw_params (hardware_id,code,name,vals,def,from_opt,per_sash,sort) SELECT @vh,'vhturn','Поворотный запор','vta=VTA|vak=VGR + VAK2','vta',NULL,1,110 WHERE @vh IS NOT NULL AND NOT EXISTS(SELECT 1 FROM pw_hw_params WHERE hardware_id=@vh AND code='vhturn');
INSERT INTO pw_hw_params (hardware_id,code,name,vals,def,from_opt,per_sash,sort) SELECT @vh,'vhsc','Ножницы П/О','sk=VMK-2S с цапфой|zero=VMK-2 без цапфы','sk',NULL,1,120 WHERE @vh IS NOT NULL AND NOT EXISTS(SELECT 1 FROM pw_hw_params WHERE hardware_id=@vh AND code='vhsc');
INSERT INTO pw_hw_params (hardware_id,code,name,vals,def,from_opt,per_sash,sort) SELECT @vh,'vhmid','Средний запор','stock=VOK-1S|basic=VOK-1','stock',NULL,1,130 WHERE @vh IS NOT NULL AND NOT EXISTS(SELECT 1 FROM pw_hw_params WHERE hardware_id=@vh AND code='vhmid');
INSERT INTO pw_hw_articles (catalog_id,`sku`,`name`,`grp`,`slot`,`unit`,`price`,`screws`,`locks`,`axis`,`part_len`,`max_kg`,`mount_on`,`note`,`ffb_from`,`ffb_to`,`ffh_from`,`ffh_to`) SELECT @vc,x.* FROM (SELECT 'VGR-1' AS `sku`,'Запор П/О 15 мм · 480–730' AS `name`,'Запоры' AS `grp`,'drive' AS `slot`,'шт' AS `unit`,511.50 AS `price`,0 AS `screws`,0 AS `locks`,NULL AS `axis`,420 AS `part_len`,NULL AS `max_kg`,'sash' AS `mount_on`,'VHS · стр. 20 · Склад Товар 20.12.26 +30%' AS `note`,NULL AS `ffb_from`,NULL AS `ffb_to`,480 AS `ffh_from`,730 AS `ffh_to`
 UNION ALL SELECT 'VIG-1','Запор П/О 7,5 мм · 480–730','Запоры','drive','шт',0,0,0,NULL,420,NULL,'sash','VHS · стр. 21 · нет в выгрузке, уточнить цену',NULL,NULL,480,730
 UNION ALL SELECT 'VGR-2','Запор П/О 15 мм · 730–1180','Запоры','drive','шт',1193.45,3,1,NULL,870,NULL,'sash','VHS · стр. 20 · Склад Товар 20.12.26 +30%',NULL,NULL,730,1180
 UNION ALL SELECT 'VIG-2','Запор П/О 7,5 мм · 730–1180','Запоры','drive','шт',0,3,1,NULL,870,NULL,'sash','VHS · стр. 21 · нет в выгрузке, уточнить цену',NULL,NULL,730,1180
 UNION ALL SELECT 'VGR-3','Запор П/О 15 мм · 1180–1630','Запоры','drive','шт',1651.08,6,1,NULL,1320,NULL,'sash','VHS · стр. 20 · Склад Товар 20.12.26 +30%',NULL,NULL,1180,1630
 UNION ALL SELECT 'VIG-3','Запор П/О 7,5 мм · 1180–1630','Запоры','drive','шт',0,6,2,NULL,1320,NULL,'sash','VHS · стр. 21 · нет в выгрузке, уточнить цену',NULL,NULL,1180,1630
 UNION ALL SELECT 'VGR-4','Запор П/О 15 мм · 1630–2080','Запоры','drive','шт',2098.49,7,2,NULL,1770,NULL,'sash','VHS · стр. 20 · Склад Товар 20.12.26 +30%',NULL,NULL,1630,2080
 UNION ALL SELECT 'VIG-4','Запор П/О 7,5 мм · 1630–2080','Запоры','drive','шт',0,7,2,NULL,1770,NULL,'sash','VHS · стр. 21 · нет в выгрузке, уточнить цену',NULL,NULL,1630,2080
 UNION ALL SELECT 'VGR-5','Запор П/О 15 мм · 1900–2350','Запоры','drive','шт',2221.88,7,2,NULL,2040,NULL,'sash','VHS · стр. 20 · Склад Товар 20.12.26 +30%',NULL,NULL,1900,2350
 UNION ALL SELECT 'VIG-5','Запор П/О 7,5 мм · 1900–2350','Запоры','drive','шт',0,7,2,NULL,2040,NULL,'sash','VHS · стр. 21 · нет в выгрузке, уточнить цену',NULL,NULL,1900,2350
 UNION ALL SELECT 'VGR-S','Запор П/О 15 мм · 950–1400','Запоры','drive','шт',1342.52,4,1,NULL,1090,NULL,'sash','VHS · стр. 20 · Склад Товар 20.12.26 +30%',NULL,NULL,950,1400
 UNION ALL SELECT 'VIG-S','Запор П/О 7,5 мм · 950–1400','Запоры','drive','шт',0,4,1,NULL,1090,NULL,'sash','VHS · стр. 21 · нет в выгрузке, уточнить цену',NULL,NULL,950,1400
 UNION ALL SELECT 'VGR-1S','Запор П/О 15 мм · 580–780','Запоры','drive','шт',0,2,0,NULL,570,NULL,'sash','VHS · стр. 20 · нет в выгрузке, уточнить цену',NULL,NULL,580,780
 UNION ALL SELECT 'VMK-1','Ножницы П/О 375–650','Ножницы','scissors','шт',1309.19,4,0,NULL,490,NULL,'sash','VHS · стр. 24 · Склад Товар 20.12.26 +30%',375,650,NULL,NULL
 UNION ALL SELECT 'VMK-2','Ножницы П/О 565–840','Ножницы','scissors','шт',0,6,0,NULL,709,NULL,'sash','VHS · стр. 24 · нет в выгрузке, уточнить цену',565,840,NULL,NULL
 UNION ALL SELECT 'VMK-2S','Ножницы П/О 615–840','Ножницы','scissors','шт',1291.49,6,1,NULL,709,NULL,'sash','VHS · стр. 24 · Склад Товар 20.12.26 +30% · Склад указывает 565, каталог 615 мм',615,840,NULL,NULL
 UNION ALL SELECT 'VMK-3','Ножницы П/О 770–1045','Ножницы','scissors','шт',0,8,1,NULL,914,NULL,'sash','VHS · стр. 24 · нет в выгрузке, уточнить цену',770,1045,NULL,NULL
 UNION ALL SELECT 'VMK-4','Ножницы П/О 990–1265','Ножницы','scissors','шт',0,9,1,NULL,1134,NULL,'sash','VHS · стр. 24 · нет в выгрузке, уточнить цену',990,1265,NULL,NULL
 UNION ALL SELECT 'VMK-5','Ножницы П/О 1210–1485','Ножницы','scissors','шт',0,10,2,NULL,1354,NULL,'sash','VHS · стр. 24 · нет в выгрузке, уточнить цену',1210,1485,NULL,NULL
 UNION ALL SELECT 'VCD-1','Угловая передача SK 155×130','Угловые передачи','corner','шт',862.50,4,1,NULL,155,NULL,'sash','VHS · стр. 28 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VCD-3','Угловая передача SK 155×130','Угловые передачи','corner','шт',0,4,1,NULL,155,NULL,'sash','VHS · стр. 28 · нет в выгрузке, уточнить цену',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VCD-4','Угловая передача SK 155×130','Угловые передачи','corner','шт',0,4,1,NULL,155,NULL,'sash','VHS · стр. 28 · нет в выгрузке, уточнить цену',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VCD-5','Угловая передача SK 155×130','Угловые передачи','corner','шт',0,4,2,NULL,155,NULL,'sash','VHS · стр. 29 · нет в выгрузке, уточнить цену',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VCD-7','Угловая передача SK 155×130','Угловые передачи','corner','шт',0,4,1,NULL,155,NULL,'sash','VHS · стр. 29 · нет в выгрузке, уточнить цену',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VCD-8','Угловая передача SK 155×35','Угловые передачи','corner','шт',726.82,4,1,NULL,155,NULL,'sash','VHS · стр. 29 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VIL','Удлинитель SK 500 мм','Удлинители','ext','шт',786.45,2,1,NULL,500,NULL,'sash','VHS · стр. 27 · Склад Товар 20.12.26 +30% · 418,5 / 81,5 мм',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VYK','Горизонтальный запор 490 мм','Удлинители','ext','шт',0,2,1,NULL,490,NULL,'sash','VHS · стр. 27 · нет в выгрузке, уточнить цену',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VOK-0','Средний запор 400–850 · 1 SK','Средние запоры','mid_lock','шт',501.19,2,1,NULL,253,NULL,'sash','VHS · стр. 26 · Склад Товар 20.12.26 +30%',NULL,NULL,400,850
 UNION ALL SELECT 'VOK-1','Средний запор 850–1300 · 2 SK','Средние запоры','mid_lock','шт',0,3,2,NULL,513,NULL,'sash','VHS · стр. 26 · нет в выгрузке, уточнить цену',NULL,NULL,850,1300
 UNION ALL SELECT 'VOK-1S','Средний запор 850–1400 · 2 SK','Средние запоры','mid_lock','шт',807.00,3,2,NULL,593,NULL,'sash','VHS · стр. 26 · Склад Товар 20.12.26 +30%',NULL,NULL,850,1400
 UNION ALL SELECT 'VOK-2','Средний запор 1200–1500 · 2 SK','Средние запоры','mid_lock','шт',1063.76,4,2,NULL,778,NULL,'sash','VHS · стр. 26 · Склад Товар 20.12.26 +30%',NULL,NULL,1200,1500
 UNION ALL SELECT 'VOK-3','Средний запор 1400–1700 · 3 SK','Средние запоры','mid_lock','шт',1363.97,6,3,NULL,1073,NULL,'sash','VHS · стр. 26 · Склад Товар 20.12.26 +30%',NULL,NULL,1400,1700
 UNION ALL SELECT 'VOK-4','Средний запор 1600–2050 · 3 SK','Средние запоры','mid_lock','шт',1270.57,7,3,NULL,1353,NULL,'sash','VHS · стр. 26 · Склад Товар 20.12.26 +30% · Склад указывает 4, по чертежу 3 SK',NULL,NULL,1600,2050
 UNION ALL SELECT 'VOK-5','Средний запор 2000–2350 · 4 SK','Средние запоры','mid_lock','шт',1452.40,8,4,NULL,1753,NULL,'sash','VHS · стр. 26 · Склад Товар 20.12.26 +30%',NULL,NULL,2000,2350
 UNION ALL SELECT 'VAK','Вертикальный шпингалет','Шпингалеты','v_lock','шт',438.20,3,1,NULL,153,NULL,'sash','VHS · стр. 32 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VAK-0','Вертикальный замок малых окон','Шпингалеты','v_lock','шт',0,3,1,NULL,155,NULL,'sash','VHS · стр. 32 · нет в выгрузке, уточнить цену',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VAK-2U','Поворотный замок верхний','Шпингалеты','v_lock','шт',434.98,3,1,NULL,155,NULL,'sash','VHS · стр. 32 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VAK-2A','Поворотный замок нижний','Шпингалеты','v_lock','шт',434.63,3,1,NULL,155,NULL,'sash','VHS · стр. 32 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VTA-0','Поворотный запор 15 мм · 280–280','Запоры','drive','шт',0,4,2,NULL,280,NULL,'sash','VHS · стр. 78 · нет в выгрузке, уточнить цену',NULL,NULL,280,280
 UNION ALL SELECT 'VTA-1','Поворотный запор 15 мм · 300–600','Запоры','drive','шт',0,6,2,NULL,400,NULL,'sash','VHS · стр. 78 · нет в выгрузке, уточнить цену',NULL,NULL,300,600
 UNION ALL SELECT 'VTA-2','Поворотный запор 15 мм · 500–800','Запоры','drive','шт',0,6,2,NULL,600,NULL,'sash','VHS · стр. 78 · нет в выгрузке, уточнить цену',NULL,NULL,500,800
 UNION ALL SELECT 'VTA-3','Поворотный запор 15 мм · 700–1000','Запоры','drive','шт',0,8,2,NULL,800,NULL,'sash','VHS · стр. 78 · нет в выгрузке, уточнить цену',NULL,NULL,700,1000
 UNION ALL SELECT 'VTA-4','Поворотный запор 15 мм · 900–1200','Запоры','drive','шт',0,10,3,NULL,1000,NULL,'sash','VHS · стр. 78 · нет в выгрузке, уточнить цену',NULL,NULL,900,1200
 UNION ALL SELECT 'VTA-5','Поворотный запор 15 мм · 1100–1400','Запоры','drive','шт',0,10,3,NULL,1200,NULL,'sash','VHS · стр. 78 · нет в выгрузке, уточнить цену',NULL,NULL,1100,1400
 UNION ALL SELECT 'VTA-6','Поворотный запор 15 мм · 1300–1600','Запоры','drive','шт',0,12,3,NULL,1400,NULL,'sash','VHS · стр. 78 · нет в выгрузке, уточнить цену',NULL,NULL,1300,1600
 UNION ALL SELECT 'VTA-7','Поворотный запор 15 мм · 1500–1800','Запоры','drive','шт',0,12,3,NULL,1600,NULL,'sash','VHS · стр. 78 · нет в выгрузке, уточнить цену',NULL,NULL,1500,1800
 UNION ALL SELECT 'VTA-8','Поворотный запор 15 мм · 1700–2000','Запоры','drive','шт',0,14,4,NULL,1800,NULL,'sash','VHS · стр. 78 · нет в выгрузке, уточнить цену',NULL,NULL,1700,2000
 UNION ALL SELECT 'VTA-9','Поворотный запор 15 мм · 1900–2200','Запоры','drive','шт',0,14,4,NULL,2000,NULL,'sash','VHS · стр. 78 · нет в выгрузке, уточнить цену',NULL,NULL,1900,2200
 UNION ALL SELECT 'VTA-10','Поворотный запор 15 мм · 2100–2400','Запоры','drive','шт',0,16,4,NULL,2200,NULL,'sash','VHS · стр. 78 · нет в выгрузке, уточнить цену',NULL,NULL,2100,2400
 UNION ALL SELECT 'VUM-9','Верхняя петля створки · 9 мм','Верхние петли','hinge_top','шт',296.32,3,0,'9',NULL,NULL,'sash','VHS · стр. 33 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VY-9','Планка шпингалета · 9 мм','Планки','striker','шт',153.92,2,0,'9',NULL,NULL,'frame','VHS · стр. 37 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VABM-9','Регулируемая средняя петля · 9 мм','Дополнительно','hinge_mid','шт',855.27,4,0,'9',NULL,NULL,'sash','VHS · стр. 76 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VGMK-9','Планка среднего прижима · 9 мм','Средние прижимы','mid_press','шт',0,2,0,'9',NULL,NULL,'frame','VHS · стр. 76 · нет в выгрузке, уточнить цену',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VM2035-9','Зацеп откидной горизонтальный · 9 мм','Планки','striker','шт',0,4,0,'9',NULL,NULL,'frame','VHS · стр. 37 · нет в выгрузке, уточнить цену',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VKEK-09','Планка микролифта 9 мм','Блокираторы','microlift','шт',33.58,1,0,'9',NULL,NULL,'frame','VHS · стр. 36 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VUM-13','Верхняя петля створки · 13 мм','Верхние петли','hinge_top','шт',290.12,3,0,'13',NULL,NULL,'sash','VHS · стр. 33 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VY-13','Планка шпингалета · 13 мм','Планки','striker','шт',146.71,2,0,'13',NULL,NULL,'frame','VHS · стр. 37 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VABM-13','Регулируемая средняя петля · 13 мм','Дополнительно','hinge_mid','шт',841.09,4,0,'13',NULL,NULL,'sash','VHS · стр. 76 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VGMK-13','Планка среднего прижима · 13 мм','Средние прижимы','mid_press','шт',0,2,0,'13',NULL,NULL,'frame','VHS · стр. 76 · нет в выгрузке, уточнить цену',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VM2035-13','Зацеп откидной горизонтальный · 13 мм','Планки','striker','шт',0,4,0,'13',NULL,NULL,'frame','VHS · стр. 37 · нет в выгрузке, уточнить цену',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VKEK-13','Планка микролифта 13 мм','Блокираторы','microlift','шт',30.30,1,0,'13',NULL,NULL,'frame','VHS · стр. 36 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VKK-02','Ответная планка 9 мм · Fırat','Планки','striker','шт',77.96,1,0,'9',NULL,NULL,'frame','VHS · стр. 107 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VKK-07','Ответная планка 13 мм · Rehau','Планки','striker','шт',54.60,2,0,'13',NULL,NULL,'frame','VHS · стр. 107 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VKK-03','Ответная планка 9 мм · KBE','Планки','striker','шт',0,1,0,'9',NULL,NULL,'frame','VHS · стр. 107 · нет в выгрузке, уточнить цену',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VKK-01','Ответная планка 13 мм · Rehau универсальная','Планки','striker','шт',0,1,0,'13',NULL,NULL,'frame','VHS · стр. 107 · нет в выгрузке, уточнить цену',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VKK-04','Ответная планка 13 мм · Rehau','Планки','striker','шт',0,1,0,'13',NULL,NULL,'frame','VHS · стр. 107 · нет в выгрузке, уточнить цену',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VKEK-13-L','Планка микролифта Люкс 13 мм','Блокираторы','microlift','шт',136.23,1,0,'13',NULL,NULL,'frame','VHS · стр. 16 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VKKE','Приподниматель-блокировщик','Блокираторы','microlift','шт',242.46,1,0,NULL,NULL,NULL,'sash','VHS · стр. 36 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VUMF','Верхняя рамная петля 100 кг','Верхние петли','hinge_top','шт',213.24,4,0,NULL,NULL,100,'frame','VHS · стр. 33 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VUMF2','Верхняя рамная усиленная петля 130 кг','Верхние петли','hinge_top','шт',0,4,0,NULL,NULL,130,'frame','VHS · стр. 33 · нет в выгрузке, уточнить цену',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VKM-1','Нижняя рамная петля 100 кг','Нижние петли','hinge_bottom','шт',242.81,4,0,NULL,NULL,100,'frame','VHS · стр. 34 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VKM-3','Нижняя рамная усиленная петля 130 кг','Нижние петли','hinge_bottom','шт',0,4,0,NULL,NULL,130,'frame','VHS · стр. 34 · нет в выгрузке, уточнить цену',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VKM-2','Нижняя створочная в наплав петля 130 кг','Нижние петли','hinge_bottom','шт',267.36,2,0,NULL,NULL,130,'sash','VHS · стр. 34 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VAM','Поворотные ножницы','Верхние петли','hinge_top','шт',682.15,3,0,NULL,NULL,NULL,'sash','VHS · стр. 76 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VGM','Средний прижим скрытый','Средние прижимы','mid_press','шт',0,2,0,NULL,NULL,NULL,'sash','VHS · стр. 76 · нет в выгрузке, уточнить цену',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VGMD-9016','Комплект наружного прижима RAL 9016','Средние прижимы','mid_press','шт',282.10,0,0,NULL,NULL,NULL,'sash','VHS · складская позиция · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VGMD-7016','Комплект наружного прижима RAL 7016','Средние прижимы','mid_press','шт',165.10,0,0,NULL,NULL,NULL,'sash','VHS · складская позиция · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VKP9016','Комплект накладок · 5 поз. RAL 9016','Накладки','cover','шт',82.42,0,0,NULL,NULL,NULL,'sash','VHS · стр. 35 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VKPM9016','Накладки средней петли RAL 9016','Накладки','cover','шт',100.10,0,0,NULL,NULL,NULL,'sash','VHS · стр. 35 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VKP8003','Комплект накладок · 5 поз. RAL 8003','Накладки','cover','шт',66.63,0,0,NULL,NULL,NULL,'sash','VHS · стр. 35 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VKPM8003','Накладки средней петли RAL 8003','Накладки','cover','шт',0,0,0,NULL,NULL,NULL,'sash','VHS · стр. 35 · нет в выгрузке, уточнить цену',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VKP8017','Комплект накладок · 5 поз. RAL 8017','Накладки','cover','шт',71.44,0,0,NULL,NULL,NULL,'sash','VHS · стр. 35 · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VKPM8017','Накладки средней петли RAL 8017','Накладки','cover','шт',0,0,0,NULL,NULL,NULL,'sash','VHS · стр. 35 · нет в выгрузке, уточнить цену',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VKP7016','Комплект накладок · 5 поз. RAL 7016','Накладки','cover','шт',0,0,0,NULL,NULL,NULL,'sash','VHS · стр. 35 · нет в выгрузке, уточнить цену',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VKPM7016','Накладки средней петли RAL 7016','Накладки','cover','шт',0,0,0,NULL,NULL,NULL,'sash','VHS · стр. 35 · нет в выгрузке, уточнить цену',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VOBML','Тяга средней петли','Дополнительно','hinge_mid','шт',0,0,0,NULL,NULL,NULL,'sash','VHS · стр. 77 · нет в выгрузке, уточнить цену',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VVM','Фрамужные ножницы','Ножницы','scissors','шт',554.07,4,0,NULL,NULL,NULL,'sash','VHS · стр. 77 · Офис 7 Континент 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'AKPEN-VHS','Фрамужные ножницы AKPEN · альтернатива','Ножницы','scissors','шт',532.82,0,0,NULL,NULL,NULL,'sash','VHS · складская позиция · Склад Товар 20.12.26 +30%',NULL,NULL,NULL,NULL
 UNION ALL SELECT 'VALY','Ключ регулировочный','Дополнительно','extra','шт',782.98,0,0,NULL,NULL,NULL,'sash','VHS · складская позиция · Офис 7 Континент 20.12.26 +30%',NULL,NULL,NULL,NULL) x WHERE @vc IS NOT NULL ON DUPLICATE KEY UPDATE name=VALUES(name),grp=VALUES(grp),slot=VALUES(slot),unit=VALUES(unit),screws=VALUES(screws),locks=VALUES(locks),axis=VALUES(axis),part_len=VALUES(part_len),max_kg=VALUES(max_kg),mount_on=VALUES(mount_on),ffb_from=VALUES(ffb_from),ffb_to=VALUES(ffb_to),ffh_from=VALUES(ffh_from),ffh_to=VALUES(ffh_to),price=IF(VALUES(price)>0,VALUES(price),pw_hw_articles.price),note=IF(VALUES(price)>0 OR pw_hw_articles.price=0,VALUES(note),pw_hw_articles.note);
DROP TEMPORARY TABLE IF EXISTS vhs225;
CREATE TEMPORARY TABLE vhs225 AS SELECT x.*,a.id AS article_id,a.slot,a.name,a.unit,a.locks,a.screws,a.mount_on,a.part_len,a.note FROM (SELECT 'VGR-1' AS `sku`,'tilt_turn' AS `opening`,'handle' AS `lock_side`,'vhext!=handle vhdrive=std' AS `opt`,NULL AS `w_from`,NULL AS `w_to`,480 AS `h_from`,730 AS `h_to`,'g:210' AS `cam_pos`,NULL AS `part_from`,NULL AS `part_len2`,1 AS `qty`,'item' AS `per`,0 AS `strike_own`,10 AS `sort`
 UNION ALL SELECT 'VGR-1','tilt_turn','handle','vhext!=handle vhdrive=s',NULL,NULL,480,730,'g:210',NULL,NULL,1,'item',0,15
 UNION ALL SELECT 'VGR-1','tilt_turn','handle','vhext=handle vhdrive=std',NULL,NULL,980,1230,'g:210',NULL,NULL,1,'item',0,20
 UNION ALL SELECT 'VGR-1','tilt_turn','handle','vhext=handle vhdrive=s',NULL,NULL,980,1230,'g:210',NULL,NULL,1,'item',0,25
 UNION ALL SELECT 'VGR-1','turn','handle','vhturn=vak',NULL,NULL,480,730,'g:210',NULL,NULL,1,'item',0,30
 UNION ALL SELECT 'VIG-1','tilt_turn','handle','vhext!=handle vhdrive=slim',NULL,NULL,480,730,'g:210',NULL,NULL,1,'item',0,35
 UNION ALL SELECT 'VIG-1','tilt_turn','handle','vhext=handle vhdrive=slim',NULL,NULL,980,1230,'g:210',NULL,NULL,1,'item',0,40
 UNION ALL SELECT 'VGR-2','tilt_turn','handle','vhext!=handle vhdrive=std',NULL,NULL,731,1180,'g:435,+112.5',NULL,NULL,1,'item',0,45
 UNION ALL SELECT 'VGR-2','tilt_turn','handle','vhext!=handle vhdrive=s',NULL,NULL,731,949,'g:435,+112.5',NULL,NULL,1,'item',0,50
 UNION ALL SELECT 'VGR-2','tilt_turn','handle','vhext=handle vhdrive=std',NULL,NULL,1231,1680,'g:435,+112.5',NULL,NULL,1,'item',0,55
 UNION ALL SELECT 'VGR-2','tilt_turn','handle','vhext=handle vhdrive=s',NULL,NULL,1231,1449,'g:435,+112.5',NULL,NULL,1,'item',0,60
 UNION ALL SELECT 'VGR-2','turn','handle','vhturn=vak',NULL,NULL,731,1180,'g:435,+112.5',NULL,NULL,1,'item',0,65
 UNION ALL SELECT 'VIG-2','tilt_turn','handle','vhext!=handle vhdrive=slim',NULL,NULL,731,1180,'g:435,+112.5',NULL,NULL,1,'item',0,70
 UNION ALL SELECT 'VIG-2','tilt_turn','handle','vhext=handle vhdrive=slim',NULL,NULL,1231,1680,'g:435,+112.5',NULL,NULL,1,'item',0,75
 UNION ALL SELECT 'VGR-3','tilt_turn','handle','vhext!=handle vhdrive=std',NULL,NULL,1181,1630,'g:660,+112.5',NULL,NULL,1,'item',0,80
 UNION ALL SELECT 'VGR-3','tilt_turn','handle','vhext!=handle vhdrive=s',NULL,NULL,1401,1630,'g:660,+112.5',NULL,NULL,1,'item',0,85
 UNION ALL SELECT 'VGR-3','tilt_turn','handle','vhext=handle vhdrive=std',NULL,NULL,1681,2130,'g:660,+112.5',NULL,NULL,1,'item',0,90
 UNION ALL SELECT 'VGR-3','tilt_turn','handle','vhext=handle vhdrive=s',NULL,NULL,1901,2130,'g:660,+112.5',NULL,NULL,1,'item',0,95
 UNION ALL SELECT 'VGR-3','turn','handle','vhturn=vak',NULL,NULL,1181,1630,'g:660,+112.5',NULL,NULL,1,'item',0,100
 UNION ALL SELECT 'VIG-3','tilt_turn','handle','vhext!=handle vhdrive=slim',NULL,NULL,1181,1630,'g:660,+112.5,-218',NULL,NULL,1,'item',0,105
 UNION ALL SELECT 'VIG-3','tilt_turn','handle','vhext=handle vhdrive=slim',NULL,NULL,1681,2130,'g:660,+112.5,-218',NULL,NULL,1,'item',0,110
 UNION ALL SELECT 'VGR-4','tilt_turn','handle','vhext!=handle vhdrive=std',NULL,NULL,1631,2080,'g:885,+410,-360',NULL,NULL,1,'item',0,115
 UNION ALL SELECT 'VGR-4','tilt_turn','handle','vhext!=handle vhdrive=s',NULL,NULL,1631,2080,'g:885,+410,-360',NULL,NULL,1,'item',0,120
 UNION ALL SELECT 'VGR-4','tilt_turn','handle','vhext=handle vhdrive=std',NULL,NULL,2131,2580,'g:885,+410,-360',NULL,NULL,1,'item',0,125
 UNION ALL SELECT 'VGR-4','tilt_turn','handle','vhext=handle vhdrive=s',NULL,NULL,2131,2580,'g:885,+410,-360',NULL,NULL,1,'item',0,130
 UNION ALL SELECT 'VGR-4','turn','handle','vhturn=vak',NULL,NULL,1631,2080,'g:885,+410,-360',NULL,NULL,1,'item',0,135
 UNION ALL SELECT 'VIG-4','tilt_turn','handle','vhext!=handle vhdrive=slim',NULL,NULL,1631,2080,'g:885,+410,-360',NULL,NULL,1,'item',0,140
 UNION ALL SELECT 'VIG-4','tilt_turn','handle','vhext=handle vhdrive=slim',NULL,NULL,2131,2580,'g:885,+410,-360',NULL,NULL,1,'item',0,145
 UNION ALL SELECT 'VGR-5','tilt_turn','handle','vhext!=handle vhdrive=std',NULL,NULL,2081,2350,'g:1020,+410,-495',NULL,NULL,1,'item',0,150
 UNION ALL SELECT 'VGR-5','tilt_turn','handle','vhext!=handle vhdrive=s',NULL,NULL,2081,2350,'g:1020,+410,-495',NULL,NULL,1,'item',0,155
 UNION ALL SELECT 'VGR-5','tilt_turn','handle','vhext=handle vhdrive=std',NULL,NULL,2581,2850,'g:1020,+410,-495',NULL,NULL,1,'item',0,160
 UNION ALL SELECT 'VGR-5','tilt_turn','handle','vhext=handle vhdrive=s',NULL,NULL,2581,2850,'g:1020,+410,-495',NULL,NULL,1,'item',0,165
 UNION ALL SELECT 'VGR-5','turn','handle','vhturn=vak',NULL,NULL,2081,2350,'g:1020,+410,-495',NULL,NULL,1,'item',0,170
 UNION ALL SELECT 'VIG-5','tilt_turn','handle','vhext!=handle vhdrive=slim',NULL,NULL,2081,2350,'g:1020,+410,-495',NULL,NULL,1,'item',0,175
 UNION ALL SELECT 'VIG-5','tilt_turn','handle','vhext=handle vhdrive=slim',NULL,NULL,2581,2850,'g:1020,+410,-495',NULL,NULL,1,'item',0,180
 UNION ALL SELECT 'VGR-S','tilt_turn','handle','vhext!=handle vhdrive=s',NULL,NULL,950,1400,'g:545,+112.5',NULL,NULL,1,'item',0,185
 UNION ALL SELECT 'VGR-S','tilt_turn','handle','vhext=handle vhdrive=s',NULL,NULL,1450,1900,'g:545,+112.5',NULL,NULL,1,'item',0,190
 UNION ALL SELECT 'VMK-1','tilt_turn','top','vhext!=top',375,650,NULL,NULL,NULL,0,NULL,1,'item',0,195
 UNION ALL SELECT 'VMK-1','tilt_turn','top','vhext=top',875,1150,NULL,NULL,NULL,0,NULL,1,'item',0,200
 UNION ALL SELECT 'VMK-2','tilt_turn','top','vhext!=top vhsc=zero',651,840,NULL,NULL,NULL,0,NULL,1,'item',0,205
 UNION ALL SELECT 'VMK-2','tilt_turn','top','vhext=top vhsc=zero',1151,1340,NULL,NULL,NULL,0,NULL,1,'item',0,210
 UNION ALL SELECT 'VMK-2S','tilt_turn','top','vhext!=top vhsc=sk',651,840,NULL,NULL,'420',0,NULL,1,'item',0,215
 UNION ALL SELECT 'VMK-2S','tilt_turn','top','vhext=top vhsc=sk',1151,1340,NULL,NULL,'420',0,NULL,1,'item',0,220
 UNION ALL SELECT 'VMK-3','tilt_turn','top','vhext!=top',841,1045,NULL,NULL,'470',0,NULL,1,'item',0,225
 UNION ALL SELECT 'VMK-3','tilt_turn','top','vhext=top',1341,1480,NULL,NULL,'470',0,NULL,1,'item',0,230
 UNION ALL SELECT 'VMK-4','tilt_turn','top','vhext!=top',1046,1265,NULL,NULL,'680',0,NULL,1,'item',0,235
 UNION ALL SELECT 'VMK-5','tilt_turn','top','vhext!=top',1266,1480,NULL,NULL,'640,900',0,NULL,1,'item',0,240
 UNION ALL SELECT 'VCD-1','tilt_turn','corner_th','vhcorner=1',NULL,NULL,NULL,NULL,'v:73',NULL,130,1,'item',0,245
 UNION ALL SELECT 'VCD-4','tilt_turn','corner_bh','vhbottom=horiz',NULL,NULL,NULL,NULL,'h:48',NULL,130,1,'item',0,250
 UNION ALL SELECT 'VCD-5','tilt_turn','corner_th','vhcorner=5',NULL,NULL,NULL,NULL,'v:73,h:48',NULL,130,1,'item',0,255
 UNION ALL SELECT 'VCD-7','tilt_turn','corner_th','vhcorner=7',NULL,NULL,NULL,NULL,'h:48',NULL,130,1,'item',0,260
 UNION ALL SELECT 'VCD-8','tilt_turn','corner_th','vhcorner=8',NULL,NULL,NULL,NULL,'v:73',NULL,35,1,'item',0,265
 UNION ALL SELECT 'VIL','tilt_turn','top','vhext=top',875,1480,NULL,NULL,'418.5',-130,NULL,1,'item',0,270
 UNION ALL SELECT 'VIL','tilt_turn','handle','vhext=handle',NULL,NULL,980,2530,'418.5',-155,NULL,1,'item',0,275
 UNION ALL SELECT 'VYK','tilt_turn','bottom','vhbottom=horiz',620,NULL,NULL,NULL,'399',130,NULL,1,'item',0,280
 UNION ALL SELECT 'VOK-0','tilt_turn','corner_tp','',NULL,NULL,400,850,'v:207.5',NULL,130,1,'item',0,285
 UNION ALL SELECT 'VOK-1','tilt_turn','corner_tp','vhmid=basic',NULL,NULL,851,1300,'v:131,v:467.5',NULL,130,1,'item',0,290
 UNION ALL SELECT 'VOK-1S','tilt_turn','corner_tp','vhmid=stock',NULL,NULL,851,1400,'v:131,v:547.5',NULL,130,1,'item',0,295
 UNION ALL SELECT 'VOK-2','tilt_turn','corner_tp','vhmid=basic',NULL,NULL,1301,1500,'v:131,v:732.5',NULL,130,1,'item',0,300
 UNION ALL SELECT 'VOK-2','tilt_turn','corner_tp','vhmid=stock',NULL,NULL,1401,1500,'v:131,v:732.5',NULL,130,1,'item',0,305
 UNION ALL SELECT 'VOK-3','tilt_turn','corner_tp','',NULL,NULL,1501,1700,'v:131,v:579.5,v:1027.5',NULL,130,1,'item',0,310
 UNION ALL SELECT 'VOK-4','tilt_turn','corner_tp','',NULL,NULL,1701,2050,'v:131,v:719.5,v:1307.5',NULL,130,1,'item',0,315
 UNION ALL SELECT 'VOK-5','tilt_turn','corner_tp','',NULL,NULL,2051,2350,'v:131,v:719.5,v:1219.5,v:1707.5',NULL,130,1,'item',0,320
 UNION ALL SELECT 'VAK','tilt_turn','handle','vhbottom=vert',NULL,NULL,NULL,NULL,'57',0,NULL,1,'item',1,325
 UNION ALL SELECT 'VAK-2U','turn','corner_th','vhturn=vak',NULL,NULL,NULL,NULL,'v:57',NULL,1,1,'item',0,330
 UNION ALL SELECT 'VAK-2A','turn','corner_bh','vhturn=vak',NULL,NULL,NULL,NULL,'v:57',NULL,1,1,'item',0,335
 UNION ALL SELECT 'VTA-0','turn','handle','vhturn=vta',NULL,NULL,280,280,'-114,+96',NULL,NULL,1,'item',0,340
 UNION ALL SELECT 'VTA-0','tilt','top','',280,280,NULL,NULL,'-114,+96',NULL,NULL,1,'item',0,345
 UNION ALL SELECT 'VTA-1','turn','handle','vhturn=vta',NULL,NULL,300,600,'-114,+96',NULL,NULL,1,'item',0,350
 UNION ALL SELECT 'VTA-1','tilt','top','',300,600,NULL,NULL,'-114,+96',NULL,NULL,1,'item',0,355
 UNION ALL SELECT 'VTA-2','turn','handle','vhturn=vta',NULL,NULL,601,800,'-183.5,+165.5',NULL,NULL,1,'item',0,360
 UNION ALL SELECT 'VTA-2','tilt','top','',601,800,NULL,NULL,'-183.5,+165.5',NULL,NULL,1,'item',0,365
 UNION ALL SELECT 'VTA-3','turn','handle','vhturn=vta',NULL,NULL,801,1000,'-283.5,+265.5',NULL,NULL,1,'item',0,370
 UNION ALL SELECT 'VTA-3','tilt','top','',801,1000,NULL,NULL,'-283.5,+265.5',NULL,NULL,1,'item',0,375
 UNION ALL SELECT 'VTA-4','turn','handle','vhturn=vta',NULL,NULL,1001,1200,'-144,+365.5,-383.5',NULL,NULL,1,'item',0,380
 UNION ALL SELECT 'VTA-4','tilt','top','',1001,1200,NULL,NULL,'-144,+365.5,-383.5',NULL,NULL,1,'item',0,385
 UNION ALL SELECT 'VTA-5','turn','handle','vhturn=vta',NULL,NULL,1201,1400,'-144,+465.5,-483.5',NULL,NULL,1,'item',0,390
 UNION ALL SELECT 'VTA-6','turn','handle','vhturn=vta',NULL,NULL,1401,1600,'-144,+565.5,-583.5',NULL,NULL,1,'item',0,395
 UNION ALL SELECT 'VTA-7','turn','handle','vhturn=vta',NULL,NULL,1601,1800,'-144,+665.5,-683.5',NULL,NULL,1,'item',0,400
 UNION ALL SELECT 'VTA-8','turn','handle','vhturn=vta',NULL,NULL,1801,2000,'-267.5,+249.5,+765.5,-783.5',NULL,NULL,1,'item',0,405
 UNION ALL SELECT 'VTA-9','turn','handle','vhturn=vta',NULL,NULL,2001,2200,'-300.5,+282.5,+865.5,-883.5',NULL,NULL,1,'item',0,410
 UNION ALL SELECT 'VTA-10','turn','handle','vhturn=vta',NULL,NULL,2201,2400,'-300.5,+282.5,+965.5,-983.5',NULL,NULL,1,'item',0,415
 UNION ALL SELECT 'VUM-9','tilt_turn','hinge','axis=9',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,420
 UNION ALL SELECT 'VUM-9','turn','hinge','axis=9',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,425
 UNION ALL SELECT 'VUM-9','tilt','bottom','axis=9',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2,'item',0,430
 UNION ALL SELECT 'VY-9','tilt_turn','handle','axis=9 vhbottom=vert',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,435
 UNION ALL SELECT 'VABM-9','turn','hinge','axis=9 vhpress=vabm',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,440
 UNION ALL SELECT 'VGMK-9','turn,tilt_turn','hinge','axis=9 vhpress=vgm',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,445
 UNION ALL SELECT 'VM2035-9','tilt_turn','corner_bh','axis=9 vhbottom=horiz',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,450
 UNION ALL SELECT 'VKEK-09','tilt_turn','handle','axis=9 vhlift!=no',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,455
 UNION ALL SELECT 'VUM-13','tilt_turn','hinge','axis=13',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,460
 UNION ALL SELECT 'VUM-13','turn','hinge','axis=13',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,465
 UNION ALL SELECT 'VUM-13','tilt','bottom','axis=13',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2,'item',0,470
 UNION ALL SELECT 'VY-13','tilt_turn','handle','axis=13 vhbottom=vert',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,475
 UNION ALL SELECT 'VABM-13','turn','hinge','axis=13 vhpress=vabm',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,480
 UNION ALL SELECT 'VGMK-13','turn,tilt_turn','hinge','axis=13 vhpress=vgm',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,485
 UNION ALL SELECT 'VM2035-13','tilt_turn','corner_bh','axis=13 vhbottom=horiz',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,490
 UNION ALL SELECT 'VKEK-13','tilt_turn','handle','axis=13 vhlift=yes',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,495
 UNION ALL SELECT 'VKK-02','any','handle','axis=9',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'lock',0,500
 UNION ALL SELECT 'VKK-07','any','handle','axis=13',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'lock',0,505
 UNION ALL SELECT 'VKEK-13-L','tilt_turn','handle','axis=13 vhlift=lux',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,510
 UNION ALL SELECT 'VKKE','tilt_turn','handle','vhlift!=no',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,515
 UNION ALL SELECT 'VUMF','turn,tilt_turn','hinge','vhh=base',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,520
 UNION ALL SELECT 'VUMF','tilt','bottom','',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2,'item',0,525
 UNION ALL SELECT 'VUMF2','turn,tilt_turn','hinge','vhh=heavy',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,530
 UNION ALL SELECT 'VKM-1','turn,tilt_turn','hinge','vhh=base',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,535
 UNION ALL SELECT 'VKM-3','turn,tilt_turn','hinge','vhh=heavy',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,540
 UNION ALL SELECT 'VKM-2','turn,tilt_turn','hinge','',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,545
 UNION ALL SELECT 'VAM','turn','top','',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,550
 UNION ALL SELECT 'VGM','turn,tilt_turn','hinge','vhpress=vgm',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,555
 UNION ALL SELECT 'VGMD-9016','turn,tilt_turn','hinge','vhpress=vgmd cover!=grey',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,560
 UNION ALL SELECT 'VGMD-9016','turn','hinge','vhpress=auto cover!=grey',NULL,NULL,1600,NULL,NULL,NULL,NULL,1,'item',0,565
 UNION ALL SELECT 'VGMD-7016','turn,tilt_turn','hinge','vhpress=vgmd cover=grey',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,570
 UNION ALL SELECT 'VGMD-7016','turn','hinge','vhpress=auto cover=grey',NULL,NULL,1600,NULL,NULL,NULL,NULL,1,'item',0,575
 UNION ALL SELECT 'VKP9016','turn,tilt_turn','hinge','cover=white',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,580
 UNION ALL SELECT 'VKPM9016','tilt','bottom','cover=white',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2,'item',0,585
 UNION ALL SELECT 'VKPM9016','turn','hinge','vhpress=vabm cover=white',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,590
 UNION ALL SELECT 'VKP8003','turn,tilt_turn','hinge','cover=oak',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,595
 UNION ALL SELECT 'VKPM8003','tilt','bottom','cover=oak',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2,'item',0,600
 UNION ALL SELECT 'VKPM8003','turn','hinge','vhpress=vabm cover=oak',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,605
 UNION ALL SELECT 'VKP8017','turn,tilt_turn','hinge','cover=brown',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,610
 UNION ALL SELECT 'VKPM8017','tilt','bottom','cover=brown',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2,'item',0,615
 UNION ALL SELECT 'VKPM8017','turn','hinge','vhpress=vabm cover=brown',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,620
 UNION ALL SELECT 'VKP7016','turn,tilt_turn','hinge','cover=grey',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,625
 UNION ALL SELECT 'VKPM7016','tilt','bottom','cover=grey',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2,'item',0,630
 UNION ALL SELECT 'VKPM7016','turn','hinge','vhpress=vabm cover=grey',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,635
 UNION ALL SELECT 'VOBML','tilt','bottom','',NULL,NULL,NULL,NULL,NULL,NULL,NULL,2,'item',0,640
 UNION ALL SELECT 'VVM','tilt','top','vhstay=vvm',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,645
 UNION ALL SELECT 'AKPEN-VHS','tilt','top','vhstay=ak',NULL,NULL,NULL,NULL,NULL,NULL,NULL,1,'item',0,650) x JOIN pw_hw_articles a ON a.catalog_id=@vc AND a.sku=x.sku;
UPDATE pw_hw_items i JOIN pw_hw_articles a ON a.id=i.article_id AND a.catalog_id=@vc SET i.active=0 WHERE i.hardware_id=@vh AND i.sku<>'HANDLE' AND i.sku IN ('VGR-1','VIG-1','VGR-2','VIG-2','VGR-3','VIG-3','VGR-4','VIG-4','VGR-5','VIG-5','VGR-S','VIG-S','VGR-1S','VMK-1','VMK-2','VMK-2S','VMK-3','VMK-4','VMK-5','VCD-1','VCD-3','VCD-4','VCD-5','VCD-7','VCD-8','VIL','VYK','VOK-0','VOK-1','VOK-1S','VOK-2','VOK-3','VOK-4','VOK-5','VAK','VAK-0','VAK-2U','VAK-2A','VTA-0','VTA-1','VTA-2','VTA-3','VTA-4','VTA-5','VTA-6','VTA-7','VTA-8','VTA-9','VTA-10','VUM-9','VY-9','VABM-9','VGMK-9','VM2035-9','VKEK-09','VUM-13','VY-13','VABM-13','VGMK-13','VM2035-13','VKEK-13','VKK-02','VKK-07','VKK-03','VKK-01','VKK-04','VKEK-13-L','VKKE','VUMF','VUMF2','VKM-1','VKM-3','VKM-2','VAM','VGM','VGMD-9016','VGMD-7016','VKP9016','VKPM9016','VKP8003','VKPM8003','VKP8017','VKPM8017','VKP7016','VKPM7016','VOBML','VVM','AKPEN-VHS','VALY','VUM','VY','VKK','VKEK','VKP','VGMK');
DROP TEMPORARY TABLE IF EXISTS vhs225copy;
CREATE TEMPORARY TABLE vhs225copy AS SELECT * FROM vhs225;
UPDATE pw_hw_items i JOIN vhs225 v ON i.sku=v.sku AND i.opening=v.opening AND i.lock_side=v.lock_side LEFT JOIN vhs225copy b ON b.sku=v.sku AND b.opening=v.opening AND b.lock_side=v.lock_side AND b.sort<v.sort SET i.sku=v.sku,i.opening=v.opening,i.lock_side=v.lock_side,i.opt=v.opt,i.w_from=v.w_from,i.w_to=v.w_to,i.h_from=v.h_from,i.h_to=v.h_to,i.cam_pos=v.cam_pos,i.part_from=v.part_from,i.part_len2=v.part_len2,i.qty=v.qty,i.per=v.per,i.strike_own=v.strike_own,i.sort=v.sort,i.article_id=v.article_id,i.slot=v.slot,i.name=v.name,i.unit=v.unit,i.locks=v.locks,i.screws=v.screws,i.mount_on=v.mount_on,i.part_len=v.part_len,i.note=v.note,i.active=1,i.price=0,i.kg_from=NULL,i.kg_to=NULL,i.color_by=NULL WHERE i.hardware_id=@vh AND b.sku IS NULL;
INSERT INTO pw_hw_items (hardware_id,`sku`,`opening`,`lock_side`,`opt`,`w_from`,`w_to`,`h_from`,`h_to`,`cam_pos`,`part_from`,`part_len2`,`qty`,`per`,`strike_own`,`sort`,`article_id`,`slot`,`name`,`unit`,`locks`,`screws`,`mount_on`,`part_len`,`note`,active,price) SELECT @vh,v.*,1,0 FROM vhs225 v WHERE @vh IS NOT NULL AND NOT EXISTS(SELECT 1 FROM pw_hw_items i WHERE i.hardware_id=@vh AND i.active=1 AND i.sku=v.sku AND i.opening=v.opening AND i.sort=v.sort);
DROP TEMPORARY TABLE vhs225copy;
DROP TEMPORARY TABLE vhs225;
