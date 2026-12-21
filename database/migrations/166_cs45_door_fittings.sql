INSERT INTO pw_articles (sku,name,role,unit,active,data_source,data_status,price,waste_pct,system_id)
SELECT 'PVCP.WD75.004','Заглушки порога A + B PVCP.WD75.004','kit','компл',1,'Временная цена · CS45 9-2','est',1000,0,s.id
FROM pw_systems s WHERE s.code='DORO-CS45-D' AND s.material='alu'
AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id=s.id AND a.sku='PVCP.WD75.004');
INSERT INTO pw_articles (sku,name,role,unit,active,data_source,data_status,price,waste_pct,system_id)
SELECT 'PVCP.WD75.003','Заглушки адаптера A + B PVCP.WD75.003','kit','компл',1,'Временная цена · CS45 9-2','est',1000,0,s.id
FROM pw_systems s WHERE s.code='DORO-CS45-D' AND s.material='alu'
AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id=s.id AND a.sku='PVCP.WD75.003');
INSERT INTO pw_articles (sku,name,role,unit,active,data_source,data_status,price,waste_pct,system_id)
SELECT '08.02-26.9','Угол рамы · рез 41,6 мм 08.02-26.9','kit','шт',1,'CS45 9-7/9-8 · проверить раму','est',0,0,s.id
FROM pw_systems s WHERE s.code='DORO-CS45-D' AND s.material='alu'
AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id=s.id AND a.sku='08.02-26.9');
