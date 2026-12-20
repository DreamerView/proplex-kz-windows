-- VHS 2020, standard SK. Prices 20.12.2026, average KZT x 1.30 once.
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
SET @vh=(SELECT id FROM pw_hardware WHERE name='VHS — стандарт' AND kind='window' ORDER BY id LIMIT 1);
SET @vc=(SELECT c.id FROM pw_hw_catalogs c JOIN pw_hw_articles a ON a.catalog_id=c.id JOIN pw_hw_items i ON i.article_id=a.id WHERE i.hardware_id=@vh AND c.brand='VHS' AND c.currency='KZT' ORDER BY c.id LIMIT 1);
SET @vh=IF(@vc IS NULL,NULL,@vh);
-- Update only VHS kit. Keep SKU ids for historical calculations.
UPDATE pw_hw_params SET vals='std=VGR 15 мм|s=VGR-S 950–1400 · 1C',def='std' WHERE hardware_id=@vh AND code='vhdrive';
UPDATE pw_hw_params SET vals='1=VCD-1 155×130 · 1C SK сбоку|8=VCD-8 узкая 155×35 · 1C SK|5=VCD-5 155×130 · 2C SK|7=VCD-7 155×130 · 1C SK сверху' WHERE hardware_id=@vh AND code='vhcorner';
UPDATE pw_hw_params SET vals='vert=VAK + VY|vok=VAK + VY + VOK-0 снизу|secure=VCD-2 · 2C SK + GK и VM2035|horiz=VCD-2 + VM2035 + VYK' WHERE hardware_id=@vh AND code='vhbottom';
UPDATE pw_hw_params SET vals='stock=Авто по фальцу|basic=VOK-1 до 1200 мм',def='stock' WHERE hardware_id=@vh AND code='vhmid';
UPDATE pw_hw_params SET vals='auto=Авто ниже ручки|none=Без прижима|vgmd=VGMD|vgm=VGM + VGMK|vabm=VABM' WHERE hardware_id=@vh AND code='vhpress';
UPDATE pw_hw_items SET active=0 WHERE hardware_id=@vh AND (sku LIKE 'VIG-%' OR (sku='VCD-4' AND lock_side='corner_bh'));
UPDATE pw_hw_articles SET active=0 WHERE catalog_id=@vc AND sku LIKE 'VIG-%';
UPDATE pw_hw_articles SET price=ROUND(price,IF(name LIKE '%саморез%',1,0)) WHERE catalog_id=@vc AND note LIKE '%20.12.26 +30%';
UPDATE pw_hw_articles SET ffh_to=IF(sku='VOK-1',1200,1300),name=IF(sku='VOK-1','Средний запор 850–1200','Средний запор 850–1300') WHERE catalog_id=@vc AND sku IN ('VOK-1','VOK-1S');
UPDATE pw_hw_items SET h_to=1199 WHERE hardware_id=@vh AND active=1 AND sku IN ('VOK-1','VOK-1S') AND lock_side='corner_tp';
UPDATE pw_hw_items SET h_from=1200 WHERE hardware_id=@vh AND active=1 AND sku='VOK-2' AND lock_side='corner_tp';
UPDATE pw_hw_items SET opt=REPLACE(opt,'vhbottom=vert','vhbottom=vert,vok') WHERE hardware_id=@vh AND (sku='VAK' OR sku LIKE 'VY-%') AND opt LIKE '%vhbottom=vert';
UPDATE pw_hw_items SET opt=REPLACE(opt,'vhbottom=horiz','vhbottom=secure,horiz') WHERE hardware_id=@vh AND sku LIKE 'VM2035-%' AND opt LIKE '%vhbottom=horiz';
INSERT INTO pw_hw_articles(catalog_id,sku,name,grp,slot,unit,price,screws,locks,part_len,mount_on,note)
SELECT @vc,'VCD-2','Нижняя угловая передача 155×130','Угловые передачи','corner','шт',0,4,2,155,'sash','V.04.402.00.01 · VHS стр. 17, 28 · 155 SK1 × 130 GK1' WHERE @vc IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pw_hw_articles WHERE catalog_id=@vc AND sku='VCD-2');
INSERT INTO pw_hw_items(hardware_id,article_id,sku,name,slot,unit,opening,lock_side,opt,w_from,w_to,h_from,h_to,cam_pos,part_len,part_len2,qty,per,strike_own,sort,screws,locks,mount_on,active,price)
SELECT @vh,a.id,a.sku,a.name,a.slot,a.unit,'tilt_turn',q.side,q.opt,q.w1,q.w2,q.h1,q.h2,q.pos,q.l1,q.l2,1,'item',0,q.ord,a.screws,a.locks,'sash',1,0
FROM (
 SELECT 'VCD-2' sku,'corner_bh' side,'vhbottom=secure,horiz' opt,NULL w1,NULL w2,NULL h1,NULL h2,'v:73,h:48' pos,155 l1,130 l2,911 ord
 UNION ALL SELECT 'VOK-0','corner_bh','vhbottom=vok',400,850,NULL,NULL,'h:207.5',130,253,912
 UNION ALL SELECT 'VGR-1S','handle','vhdrive=manual vhext!=handle',NULL,NULL,580,780,'g:285',570,NULL,913
 UNION ALL SELECT 'VGR-1S','handle','vhdrive=manual vhext=handle',NULL,NULL,1080,1280,'g:285',570,NULL,914
) q JOIN pw_hw_articles a ON a.catalog_id=@vc AND a.sku=q.sku
WHERE NOT EXISTS(SELECT 1 FROM pw_hw_items i WHERE i.hardware_id=@vh AND i.sku=q.sku AND i.sort=q.ord);
