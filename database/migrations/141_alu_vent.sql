INSERT IGNORE INTO pw_settings (skey,`value`,label,grp,`type`,sort) VALUES
('awning_stay','0','Roto FS Kempton Top-Hung, за пару','labor','number',46),
('awning_drive','0','Запор наружной фрамуги, комплект','labor','number',47),
('awning_handle','0','Ручка наружной фрамуги','labor','number',48);

INSERT INTO pw_glass (name,kind,category,subgroup,tint,formula,thickness,chambers,weight_m2,min_area,note,sort)
SELECT CONCAT('Ламбри 24 мм · ',t.label),'panel','Ламбри','100 × 24 мм',t.hex,t.sku,24,0,0,0,'10 пог. м на 1 м². В спецификации цена за метр. Уточните массу по паспорту.',150
FROM (
 SELECT 'белый' label,'#f6f6f4' hex,'LB24-W' sku
 UNION ALL SELECT 'антрацит','#383e42','LB24-A'
 UNION ALL SELECT 'коричневый','#624333','LB24-B'
 UNION ALL SELECT 'ламинация в цвет профиля','#967055','LB24-L'
) t WHERE NOT EXISTS(SELECT 1 FROM pw_glass g WHERE g.formula=t.sku);
