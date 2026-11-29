-- Версия 22: геометрия армирования и камер профиля, сопоставление «армирование ↔ профиль».
--
-- Армирование: shape — форма сечения, dims — длины сторон по порядку обхода, мм (как в каталогах: 38×20×38×20):
--   strip — штрипс (полоса): ширина;            L — уголок (Г): a×b;
--   U — П-образное: полка×спинка×полка;         box — замкнутое (труба): a×b;
--   C — С-образное (П с загибами): загиб×полка×спинка×полка×загиб;
--   hat — омега (Ш): полка×стенка×спинка×стенка×полка.
-- Профиль (рама, створка, импост): chamber_w × chamber_h — внутренний размер армирующей камеры, мм.
-- Подходит: если у армирования задан список fit_ids (id профилей) — только к ним; иначе — по размеру:
--   габарит сечения входит в камеру (в любом повороте) с зазором не больше 10 мм; размеры не заданы — подходит.
-- Размеры ниже — типовые для своих классов профиля, у Funke — по артикулам profland.kz. Уточните по каталогу.
SET NAMES utf8mb4;

ALTER TABLE `pw_articles`
  ADD COLUMN `shape` VARCHAR(10) NULL AFTER `thickness_mm`,
  ADD COLUMN `dims` VARCHAR(40) NULL AFTER `shape`,
  ADD COLUMN `chamber_w` DECIMAL(5,1) NULL AFTER `dims`,
  ADD COLUMN `chamber_h` DECIMAL(5,1) NULL AFTER `chamber_w`,
  ADD COLUMN `fit_ids` VARCHAR(255) NULL AFTER `chamber_h`;

-- ---------- Армирование: форма и размеры ----------
-- ПРОПЛЕКС 58 (и импост в дверных системах)
UPDATE pw_articles SET shape = 'U', dims = '28×35×28' WHERE sku LIKE 'АР-58Р%';
UPDATE pw_articles SET shape = 'U', dims = '23×30×23' WHERE sku LIKE 'АР-58С%';
UPDATE pw_articles SET shape = 'box', dims = '35×25' WHERE sku LIKE 'АР-58И%';
-- ПРОПЛЕКС 70
UPDATE pw_articles SET shape = 'U', dims = '30×40×30' WHERE sku LIKE 'АР-70Р%';
UPDATE pw_articles SET shape = 'U', dims = '25×32×25' WHERE sku LIKE 'АР-70С%';
UPDATE pw_articles SET shape = 'box', dims = '40×28' WHERE sku LIKE 'АР-70И%';
-- Двери
UPDATE pw_articles SET shape = 'U', dims = '30×45×30' WHERE sku = 'АР-Д71';
UPDATE pw_articles SET shape = 'box', dims = '60×30' WHERE sku = 'АР-Д116';
UPDATE pw_articles SET shape = 'box', dims = '45×30' WHERE sku = 'АР-Д96';
-- Funke (по артикулам)
UPDATE pw_articles SET shape = 'box', dims = '38×20' WHERE sku = '81803604';
UPDATE pw_articles SET shape = 'box', dims = '30×20' WHERE sku = '81803203';
UPDATE pw_articles SET shape = 'box', dims = '40×40' WHERE sku = '81812655';
UPDATE pw_articles SET shape = 'box', dims = '32×31' WHERE sku = '81802201';
UPDATE pw_articles SET shape = 'U', dims = '23×31,5×25' WHERE sku = '81804207';
UPDATE pw_articles SET shape = 'U', dims = '14×32,5×30,5' WHERE sku = '81805200';
UPDATE pw_articles SET shape = 'C', dims = '20×13×80×13×20' WHERE sku = '81813208';
UPDATE pw_articles SET shape = 'box', dims = '50×40' WHERE sku = '81808614';
-- REHAU, VEKA, Exprof, ARtec — по глубине системы
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.shape = 'U',
  a.dims = CASE WHEN s.depth_mm >= 80 THEN '32×48×32' WHEN s.depth_mm >= 70 THEN '30×40×30' ELSE '28×35×28' END
  WHERE a.role = 'reinf_frame' AND a.shape IS NULL AND s.brand IN ('REHAU','VEKA','Exprof','ARtec');
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.shape = 'U',
  a.dims = CASE WHEN s.depth_mm >= 80 THEN '28×38×28' WHEN s.depth_mm >= 70 THEN '25×32×25' ELSE '23×30×23' END
  WHERE a.role = 'reinf_sash' AND a.shape IS NULL AND s.brand IN ('REHAU','VEKA','Exprof','ARtec');
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.shape = 'box',
  a.dims = CASE WHEN s.depth_mm >= 80 THEN '48×30' WHEN s.depth_mm >= 70 THEN '40×28' ELSE '35×25' END
  WHERE a.role = 'reinf_mullion' AND a.shape IS NULL AND s.brand IN ('REHAU','VEKA','Exprof','ARtec');

-- ---------- Камеры профиля под армирование (внутренний размер, мм) ----------
-- Задаём только там, где у системы одно сечение армирования на роль; у Funke Helios (по два сечения) — пусто: подходит любое
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.chamber_w = 36, a.chamber_h = 29
  WHERE a.role = 'frame' AND (s.code IN ('OPTIMA','BASIS') OR (s.brand IN ('REHAU','VEKA','Exprof','ARtec') AND s.depth_mm < 70));
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.chamber_w = 31, a.chamber_h = 24
  WHERE a.role = 'sash' AND (s.code IN ('OPTIMA','BASIS') OR (s.brand IN ('REHAU','VEKA','Exprof','ARtec') AND s.depth_mm < 70));
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.chamber_w = 36, a.chamber_h = 26
  WHERE a.role = 'mullion' AND (s.code IN ('OPTIMA','BASIS','OUTDOOR-116','OUTDOOR-96') OR (s.brand IN ('REHAU','VEKA','Exprof','ARtec') AND s.depth_mm < 70));
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.chamber_w = 41, a.chamber_h = 31
  WHERE a.role = 'frame' AND (s.code IN ('COMFORT','HIT','PREMIUM') OR (s.brand IN ('REHAU','VEKA','Exprof','ARtec') AND s.depth_mm BETWEEN 70 AND 79));
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.chamber_w = 33, a.chamber_h = 26
  WHERE a.role = 'sash' AND (s.code IN ('COMFORT','HIT','PREMIUM') OR (s.brand IN ('REHAU','VEKA','Exprof','ARtec') AND s.depth_mm BETWEEN 70 AND 79));
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.chamber_w = 41, a.chamber_h = 29
  WHERE a.role = 'mullion' AND (s.code IN ('COMFORT','HIT','PREMIUM') OR (s.brand IN ('REHAU','VEKA','Exprof','ARtec') AND s.depth_mm BETWEEN 70 AND 79));
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.chamber_w = 49, a.chamber_h = 33 WHERE a.role = 'frame' AND s.brand IN ('REHAU','VEKA','Exprof','ARtec') AND s.depth_mm >= 80;
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.chamber_w = 39, a.chamber_h = 29 WHERE a.role = 'sash' AND s.brand IN ('REHAU','VEKA','Exprof','ARtec') AND s.depth_mm >= 80;
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.chamber_w = 49, a.chamber_h = 31 WHERE a.role = 'mullion' AND s.brand IN ('REHAU','VEKA','Exprof','ARtec') AND s.depth_mm >= 80;
-- Двери ПРОПЛЕКС
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.chamber_w = 46, a.chamber_h = 31 WHERE a.role = 'frame' AND s.code LIKE 'OUTDOOR%';
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.chamber_w = 61, a.chamber_h = 31 WHERE a.role = 'sash' AND s.code = 'OUTDOOR-116';
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.chamber_w = 46, a.chamber_h = 31 WHERE a.role = 'sash' AND s.code = 'OUTDOOR-96';
-- Funke Phoenix (одно сечение на роль)
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.chamber_w = 39, a.chamber_h = 21 WHERE a.role IN ('frame','mullion') AND s.code = 'FUNKE-PHOENIX';
UPDATE pw_articles a JOIN pw_systems s ON s.id = a.system_id SET a.chamber_w = 31, a.chamber_h = 21 WHERE a.role = 'sash' AND s.code = 'FUNKE-PHOENIX';
