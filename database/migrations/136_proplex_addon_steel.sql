-- Separate price rows for PROPLEX sections. No inferred thickness, price or default selection.
SET NAMES utf8mb4;
INSERT INTO pw_reinf_catalog (code,sku,dims,price,currency,whip_len,note,active)
SELECT x.code,x.sku,x.dims,0,'KZT',6000,'ПРОПЛЕКС · уточните толщину и цену металла у поставщика',1
FROM (
 SELECT '643' code,'PR-643-32' sku,'Ø32' dims
 UNION ALL SELECT '634','PR-634','30×30'
 UNION ALL SELECT '219','PR-219','40×30'
) x WHERE NOT EXISTS (SELECT 1 FROM pw_reinf_catalog r WHERE r.sku=x.sku);

INSERT INTO pw_articles (system_id,supplier_id,role,category,sku,name,unit,price,currency,waste_pct,thickness_mm,shape,dims,weight_kg_m,j_cm4,whip_len,reinf_cat_id,pack_qty,active)
SELECT NULL,r.supplier_id,'reinf_mullion','Армирование (металл)',r.sku,CONCAT(r.code,' · ',r.dims),'м',r.price,r.currency,0,r.thickness_mm,r.shape,r.dims,r.weight_kg_m,r.j_cm4,r.whip_len,r.id,6,r.active
FROM pw_reinf_catalog r WHERE r.sku IN ('PR-643-32','PR-634','PR-219')
AND NOT EXISTS (SELECT 1 FROM pw_articles a WHERE a.reinf_cat_id=r.id AND a.system_id IS NULL);
