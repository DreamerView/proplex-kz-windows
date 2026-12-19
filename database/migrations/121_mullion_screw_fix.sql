-- 121: импост на соединителях или на винтах. Импосты с винтовыми каналами в камерах (XJ-65K22, XJ-75K22 — «带丝框» в листах Kunda)
-- крепятся винтами через раму — соединители LJ1 / LJ2 им не нужны. У артикула импоста — «Крепление импоста» (conn_kind = screw).
-- Правила соединителей импоста считаются только на стыки импостов на соединителях (joint_t_conn, joint_cross_conn);
-- саморезы и герметик стыка — как раньше, на все стыки. Правила, которые меняли вручную (другое «на что»), не трогаются.
SET NAMES utf8mb4;

UPDATE pw_articles SET conn_kind = 'screw'
WHERE role = 'mullion' AND conn_kind IS NULL AND sku IN ('XJ-65K22', 'XJ-65K22-1.4', 'XJ-75K22', 'XJ-75K22-1.4');

UPDATE pw_kit_rules r JOIN pw_articles a ON a.id = r.article_id
SET r.per = 'joint_t_conn'
WHERE r.per = 'joint_t_mech' AND a.sku IN ('XJ-65K02-LJ1', 'XJ-65K02-LJ2', 'ZJYF-4502LJ');

UPDATE pw_kit_rules r JOIN pw_articles a ON a.id = r.article_id
SET r.per = 'joint_cross_conn'
WHERE r.per = 'joint_cross' AND a.sku IN ('XJ-65K02-LJ1', 'XJ-65K02-LJ2', 'ZJYF-4502LJ');
