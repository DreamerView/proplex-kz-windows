-- 214: условная цена там, где цены нет: 500 тенге за единицу, алюминиевый профиль — 6 $ за кг (решение владельца от 28.12.2026, до прайсов поставщиков).
-- Заполняются только пустые (нулевые) цены. Уже указанные цены не меняются.
-- Ноль остаётся там, где он значит «без доплаты» или «цена считается иначе»: белый и базовые цвета, опции по умолчанию,
-- чёрный комплект «как серебро», детали набора с ценой из номенклатуры, крестовина раскладки, стеклопакет своей сборки, профиль AL по массе.
SET NAMES utf8mb4;

-- Алюминий: цена профиля за кг у системы (курс доллара должен быть задан)
UPDATE `pw_systems` SET `price_kg` = 6, `price_kg_cur` = 'USD'
WHERE `material` = 'alu' AND COALESCE(`price_kg`, 0) = 0
  AND EXISTS (SELECT 1 FROM `pw_settings` WHERE `skey` = 'rate_usd' AND COALESCE(NULLIF(TRIM(REPLACE(`value`, ',', '.')), ''), '0') + 0 > 0);

-- Армирование: цена металла общая для всех систем
UPDATE `pw_reinf_catalog` SET `price` = 500, `currency` = 'KZT' WHERE `price` = 0;

-- Номенклатура. Погонный профиль с массой и детали Dora считаются по массе, усиление — по каталогу металла
UPDATE `pw_articles` a LEFT JOIN `pw_systems` s ON s.`id` = a.`system_id`
SET a.`price` = 500, a.`currency` = 'KZT'
WHERE a.`price` = 0 AND a.`reinf_cat_id` IS NULL
  AND NOT (a.`unit` = 'м' AND COALESCE(a.`weight_kg_m`, 0) > 0 AND (a.`system_id` IS NULL OR s.`material` = 'alu'))
  AND NOT (COALESCE(s.`material`, '') = 'alu' AND COALESCE(s.`brand`, '') IN ('Dora', 'D''oro Aluminium'));

-- Фурнитура: артикулы каталогов (каталог в рублях — та же сумма по курсу)
UPDATE `pw_hw_articles` a JOIN `pw_hw_catalogs` c ON c.`id` = a.`catalog_id`
SET a.`price` = 500 WHERE a.`price` = 0 AND c.`currency` <> 'RUB';

UPDATE `pw_hw_articles` a JOIN `pw_hw_catalogs` c ON c.`id` = a.`catalog_id` JOIN `pw_settings` r ON r.`skey` = 'rate_rub'
SET a.`price` = ROUND(500 / (COALESCE(NULLIF(TRIM(REPLACE(r.`value`, ',', '.')), ''), '0') + 0), 2)
WHERE a.`price` = 0 AND c.`currency` = 'RUB' AND COALESCE(NULLIF(TRIM(REPLACE(r.`value`, ',', '.')), ''), '0') + 0 > 0;

-- Детали набора без артикула каталога
UPDATE `pw_hw_items` SET `price` = 500 WHERE `price` = 0 AND `article_id` IS NULL;

-- Базовые ставки наборов: окна и двери — каждый свои поля
UPDATE `pw_hardware` SET
  `price_turn` = IF(`price_turn` = 0, 500, `price_turn`), `price_tilt_turn` = IF(`price_tilt_turn` = 0, 500, `price_tilt_turn`),
  `price_tilt` = IF(`price_tilt` = 0, 500, `price_tilt`), `price_handle` = IF(`price_handle` = 0, 500, `price_handle`),
  `price_mid_lock` = IF(`price_mid_lock` = 0, 500, `price_mid_lock`)
WHERE `kind` = 'window';

UPDATE `pw_hardware` SET
  `price_handle` = IF(`price_handle` = 0, 500, `price_handle`), `price_lock` = IF(`price_lock` = 0, 500, `price_lock`),
  `price_cylinder` = IF(`price_cylinder` = 0, 500, `price_cylinder`), `price_hinge` = IF(`price_hinge` = 0, 500, `price_hinge`),
  `price_closer` = IF(`price_closer` = 0, 500, `price_closer`)
WHERE `kind` = 'door';

-- Комплекты и ручки AL
UPDATE `pw_hw_kits` SET `price` = 500 WHERE `price` = 0;

-- Опции фурнитуры: не «по умолчанию» и без товаров в составе
UPDATE `pw_hw_options` o SET o.`price` = 500
WHERE o.`price` = 0 AND o.`is_default` = 0 AND NOT EXISTS (SELECT 1 FROM `pw_hw_option_items` i WHERE i.`option_id` = o.`id`);

-- Заполнения. Ламбри в справочнике хранится за м² (планка 100 мм): 500 за метр = 5000 за м²
UPDATE `pw_glass` SET `price_m2` = IF(`category` = 'Ламбри', 5000, 500) WHERE `price_m2` = 0 AND COALESCE(`igu_own`, 0) = 0;
UPDATE `pw_glass_bars` SET `price_m` = 500 WHERE `price_m` = 0;
UPDATE `pw_mosq_meshes` SET `price_m2` = 500 WHERE `price_m2` = 0;

-- Покрытия AL с ценой за кг или за метр
UPDATE `pw_coatings` SET `price` = 500 WHERE `price` = 0 AND `price_mode` IN ('kg', 'm');
