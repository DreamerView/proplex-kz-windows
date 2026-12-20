-- Standalone sections for installations without an article for the matching steel.
SET NAMES utf8mb4;
INSERT INTO pw_reinf_catalog (code,sku,shape,dims,price,currency,whip_len,note,active)
SELECT x.code,x.sku,x.shape,x.dims,0,'KZT',6000,'ПРОПЛЕКС · уточните толщину и цену металла у поставщика',1
FROM (
 SELECT '208' code,'81813208' sku,'C' shape,'20×13×80×13×20' dims
 UNION ALL SELECT '655','81812655','box','40×40×40×40'
 UNION ALL SELECT '203','81803203','box','30×20×30×20'
) x WHERE NOT EXISTS (SELECT 1 FROM pw_reinf_catalog r WHERE r.sku=x.sku OR (r.code=x.code AND r.shape=x.shape AND r.dims=x.dims));

INSERT INTO pw_articles (system_id,supplier_id,role,category,sku,name,unit,price,currency,waste_pct,thickness_mm,shape,dims,weight_kg_m,j_cm4,whip_len,reinf_cat_id,pack_qty,active)
SELECT NULL,r.supplier_id,'reinf_mullion','Армирование (металл)',r.sku,CONCAT_WS(' · ',r.code,r.dims,CONCAT(r.thickness_mm,' мм')),'м',r.price,r.currency,0,r.thickness_mm,r.shape,r.dims,r.weight_kg_m,r.j_cm4,r.whip_len,r.id,6,1
FROM pw_reinf_catalog r WHERE r.active=1 AND (r.code,r.shape,r.dims) IN (('208','C','20×13×80×13×20'),('655','box','40×40×40×40'),('203','box','30×20×30×20'))
AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.reinf_cat_id=r.id AND a.role LIKE 'reinf_%' AND (a.active=1 OR a.system_id IS NULL));
