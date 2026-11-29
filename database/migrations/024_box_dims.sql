-- Версия 26: сечения армирования — все стороны по порядку обхода, как в каталогах: труба 30×20 → 30×20×30×20.
SET NAMES utf8mb4;

UPDATE pw_reinf_catalog
SET dims = CONCAT(SUBSTRING_INDEX(dims, '×', 1), '×', SUBSTRING_INDEX(dims, '×', -1), '×', SUBSTRING_INDEX(dims, '×', 1), '×', SUBSTRING_INDEX(dims, '×', -1))
WHERE shape = 'box' AND dims IS NOT NULL AND LENGTH(dims) - LENGTH(REPLACE(dims, '×', '')) = LENGTH('×');

UPDATE pw_articles
SET dims = CONCAT(SUBSTRING_INDEX(dims, '×', 1), '×', SUBSTRING_INDEX(dims, '×', -1), '×', SUBSTRING_INDEX(dims, '×', 1), '×', SUBSTRING_INDEX(dims, '×', -1))
WHERE shape = 'box' AND dims IS NOT NULL AND LENGTH(dims) - LENGTH(REPLACE(dims, '×', '')) = LENGTH('×');

-- Наименования артикулов систем — заново из каталога
UPDATE pw_articles a JOIN pw_reinf_catalog c ON c.id = a.reinf_cat_id
SET a.name = CONCAT(c.code, ' · ',
  CASE c.shape WHEN 'U' THEN 'П ' WHEN 'box' THEN 'труба ' WHEN 'C' THEN 'С ' WHEN 'L' THEN 'уголок ' WHEN 'hat' THEN 'омега ' WHEN 'strip' THEN 'штрипс ' ELSE '' END,
  COALESCE(c.dims, ''), ' · ', REPLACE(FORMAT(c.thickness_mm, 1), '.', ','), ' мм');
