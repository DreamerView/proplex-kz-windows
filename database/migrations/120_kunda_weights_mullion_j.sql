-- 120: массы рам — по листам завода Kunda «铝材断面» (вместо черновика каталога AL HAUSE), момент инерции импостов XJ-65K (данные Allhause).
-- Только если значение не меняли вручную (старое из черновика / пусто).
SET NAMES utf8mb4;

UPDATE pw_articles SET weight_kg_m = 1.472, data_source = 'Лист Kunda «铝材断面», серия XJ-65K' WHERE sku = 'XJ-65K01' AND weight_kg_m = 1.526;
UPDATE pw_articles SET weight_kg_m = 1.580, data_source = 'Лист Kunda «铝材断面», серия XJ-75K' WHERE sku = 'XJ-75K01' AND weight_kg_m = 1.605;
UPDATE pw_articles SET weight_kg_m = 1.749, data_source = 'Лист Kunda «铝材断面», серия XJ-85K' WHERE sku = 'XJ-85K01' AND weight_kg_m = 1.774;
UPDATE pw_articles SET weight_kg_m = 0.789, data_source = 'Лист Kunda «铝材断面», серия ZJYF-45' WHERE sku = 'ZJYF-4501' AND weight_kg_m = 0.691;

-- Jx поперёк окна, см⁴ — в оценку прогиба импоста от ветра
UPDATE pw_articles SET j_cm4 = 32.15 WHERE sku = 'XJ-65K02' AND (j_cm4 IS NULL OR j_cm4 = 0);
UPDATE pw_articles SET j_cm4 = 30.78 WHERE sku = 'XJ-65K02-1.4' AND (j_cm4 IS NULL OR j_cm4 = 0);
