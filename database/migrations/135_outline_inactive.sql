-- Keep the historical catalogue and references. Only PVC PROPLEX OUTLINE 46.
UPDATE pw_systems SET active=0
WHERE material='pvc' AND depth_mm=46 AND active=1
  AND (UPPER(brand) IN ('ПРОПЛЕКС','PROPLEX') OR UPPER(name) REGEXP 'ПРОПЛЕКС|PROPLEX')
  AND UPPER(name) REGEXP 'OUT[ -]?LINE|АУТ[ -]?ЛАЙН';
