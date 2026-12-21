-- Planning only. Never replace an existing article or copy a different system's fitting.
INSERT INTO pw_articles (sku,name,role,unit,active,data_source,data_status,price,waste_pct,system_id,conn_kind,addon_size,conn_face_in,conn_face_out)
SELECT CONCAT('EST-JOIN-',s.code),'Планка стыка · эскиз, уточнить зазор и крепление до закупки','addon','м',1,
'Временная цена · предварительный стык фасада','est',1000,0,s.id,'plate',0,0,0
FROM pw_systems s WHERE s.material='alu' AND s.kind='facade'
AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.system_id=s.id AND (a.sku=CONCAT('EST-JOIN-',s.code)
 OR (a.active=1 AND a.role='addon' AND a.conn_kind IN ('strip','h','plate'))));
