SET NAMES utf8mb4;
START TRANSACTION;
INSERT INTO pw_glass (name,kind,category,subgroup,formula,thickness,chambers,price_m2,weight_m2,min_area,note,sort,active)
SELECT 'СП 34 мм · проект №67, уточнить состав','glass','Стандартные','Прозрачное','4-10-4-12-4',34,2,1000,30,0.30,'Временная цена и состав до спецификации СП',190,1
WHERE NOT EXISTS (SELECT 1 FROM pw_glass WHERE active=1 AND thickness=34 AND kind='glass');
UPDATE pw_articles a JOIN pw_systems s ON s.id=a.system_id SET a.price=1000,a.currency='KZT',a.data_status='est',a.data_source=LEFT(CONCAT('Временная цена 1000 KZT · ',COALESCE(a.data_source,'')),150)
WHERE s.brand='Dora' AND a.active=1 AND COALESCE(a.price,0)=0 AND COALESCE(a.weight_kg_m,0)=0;
COMMIT;
