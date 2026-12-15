-- Версия 89: окно «Монтаж» — тип стены, крепёж (пластина, шуруп по бетону, турбошуруп), слои шва, услуги (доставка, кран, манипулятор…).
-- Новые таблицы; существующие цены, настройки и правила комплектации не меняются.
-- Слои шва берут количество из ваших правил комплектации «при монтаже» (если такие есть); шурупы 7,5 и турбошурупы — новые товары «Монтаж».
SET NAMES utf8mb4;

-- Типы стены: надбавка к монтажу, крепёж по умолчанию (линейка из «Крепежа»), заход шурупа в стену, зазоры проёма (пусто — из «Параметров расчёта»)
CREATE TABLE IF NOT EXISTS `pw_wall_types` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name`       VARCHAR(80) NOT NULL,
  `rate_pct`   DECIMAL(6,2) NOT NULL DEFAULT 0 COMMENT 'Надбавка к работе «монтаж», %',
  `fix_grp`    VARCHAR(60) NULL COMMENT 'Крепёж по умолчанию: линейка из pw_mount_fixings.grp',
  `embed_mm`   SMALLINT UNSIGNED NOT NULL DEFAULT 40 COMMENT 'Заход шурупа в стену, мм',
  `gap_side`   SMALLINT UNSIGNED NULL,
  `gap_top`    SMALLINT UNSIGNED NULL,
  `gap_bottom` SMALLINT UNSIGNED NULL,
  `note`       VARCHAR(160) NULL,
  `is_default` TINYINT(1) NOT NULL DEFAULT 0,
  `active`     TINYINT(1) NOT NULL DEFAULT 1,
  `sort`       INT NOT NULL DEFAULT 100,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Крепёж окна к стене: линейка (grp) — анкерная пластина, шуруп по бетону, турбошуруп; у шурупов — длины.
-- plate — пластина на раму (+ дюбели к ней); screw — шуруп через раму, длина подбирается: глубина рамы + зазор + заход в стену.
-- Шаг: крайние — на отступе от угла, между ними — не реже шага.
CREATE TABLE IF NOT EXISTS `pw_mount_fixings` (
  `id`             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `grp`            VARCHAR(60) NOT NULL,
  `kind`           VARCHAR(6) NOT NULL DEFAULT 'screw',
  `article_id`     INT UNSIGNED NOT NULL,
  `length_mm`      SMALLINT UNSIGNED NULL,
  `step_mm`        SMALLINT UNSIGNED NOT NULL DEFAULT 700,
  `offset_mm`      SMALLINT UNSIGNED NOT NULL DEFAULT 150,
  `add_article_id` INT UNSIGNED NULL COMMENT 'К каждому креплению: дюбели к пластине и т. п.',
  `add_qty`        DECIMAL(10,3) NOT NULL DEFAULT 0,
  `active`         TINYINT(1) NOT NULL DEFAULT 1,
  `sort`           INT NOT NULL DEFAULT 100,
  PRIMARY KEY (`id`),
  KEY `grp` (`grp`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Слои монтажного шва: out — наружный, mid — центральный, in — внутренний; per — на что (frame_m — метр рамы, area_m2 — м²)
CREATE TABLE IF NOT EXISTS `pw_seam_layers` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `layer`      VARCHAR(5) NOT NULL DEFAULT 'out',
  `name`       VARCHAR(120) NOT NULL,
  `article_id` INT UNSIGNED NULL,
  `per`        VARCHAR(10) NOT NULL DEFAULT 'frame_m',
  `qty`        DECIMAL(10,3) NOT NULL DEFAULT 1,
  `is_default` TINYINT(1) NOT NULL DEFAULT 0,
  `active`     TINYINT(1) NOT NULL DEFAULT 1,
  `sort`       INT NOT NULL DEFAULT 100,
  PRIMARY KEY (`id`),
  KEY `layer` (`layer`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Услуги монтажа: per — item (на изделие), m2 (на м²), frame_m (на метр рамы), pct (% от работы «монтаж»)
CREATE TABLE IF NOT EXISTS `pw_install_services` (
  `id`     INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name`   VARCHAR(120) NOT NULL,
  `unit`   VARCHAR(12) NOT NULL DEFAULT 'шт',
  `price`  DECIMAL(12,2) NOT NULL DEFAULT 0,
  `per`    VARCHAR(10) NOT NULL DEFAULT 'item',
  `qty`    DECIMAL(10,3) NOT NULL DEFAULT 1,
  `note`   VARCHAR(160) NULL,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  `sort`   INT NOT NULL DEFAULT 100,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Шурупы по бетону 7,5 и турбошурупы — товары «Монтаж» (только если такого артикула ещё нет). Цены — пример.
INSERT INTO `pw_articles` (`system_id`, `role`, `category`, `sku`, `name`, `unit`, `price`, `waste_pct`, `pack_qty`)
SELECT NULL, 'kit', 'Монтаж', x.sku, x.name, 'шт', x.price, 0, 100 FROM (
  SELECT 'ШБ-7,5×72' sku, 'Шуруп по бетону 7,5×72' name, 35 price
  UNION ALL SELECT 'ШБ-7,5×92', 'Шуруп по бетону 7,5×92', 40
  UNION ALL SELECT 'ШБ-7,5×112', 'Шуруп по бетону 7,5×112', 45
  UNION ALL SELECT 'ШБ-7,5×132', 'Шуруп по бетону 7,5×132', 50
  UNION ALL SELECT 'ШБ-7,5×152', 'Шуруп по бетону 7,5×152', 55
  UNION ALL SELECT 'ШБ-7,5×182', 'Шуруп по бетону 7,5×182', 65
  UNION ALL SELECT 'ШБ-7,5×202', 'Шуруп по бетону 7,5×202', 70
  UNION ALL SELECT 'ШБ-7,5×212', 'Шуруп по бетону 7,5×212', 75
  UNION ALL SELECT 'ТШ-7,5×92', 'Турбошуруп 7,5×92', 60
  UNION ALL SELECT 'ТШ-7,5×112', 'Турбошуруп 7,5×112', 65
  UNION ALL SELECT 'ТШ-7,5×132', 'Турбошуруп 7,5×132', 70
  UNION ALL SELECT 'ТШ-7,5×152', 'Турбошуруп 7,5×152', 80
  UNION ALL SELECT 'ТШ-7,5×182', 'Турбошуруп 7,5×182', 90
  UNION ALL SELECT 'ТШ-7,5×212', 'Турбошуруп 7,5×212', 100
) x
WHERE NOT EXISTS (SELECT 1 FROM `pw_articles` a WHERE a.sku = x.sku AND a.system_id IS NULL);

-- Начальный крепёж (только если таблица пустая): пластина + 2 дюбеля; шурупы по бетону и турбошурупы — все длины
INSERT INTO `pw_mount_fixings` (`grp`, `kind`, `article_id`, `length_mm`, `step_mm`, `offset_mm`, `add_article_id`, `add_qty`, `sort`)
SELECT f.grp, f.kind, a.id, f.len, 700, 150,
  CASE WHEN f.kind = 'plate' THEN (SELECT d.id FROM `pw_articles` d WHERE d.sku = 'ДГ-6×40' AND d.system_id IS NULL ORDER BY d.id LIMIT 1) END,
  CASE WHEN f.kind = 'plate' THEN 2 ELSE 0 END, f.sort
FROM (
  SELECT 'Анкерная пластина' grp, 'plate' kind, 'АП' sku, NULL len, 10 sort
  UNION ALL SELECT 'Шуруп по бетону 7,5', 'screw', 'ШБ-7,5×72', 72, 20
  UNION ALL SELECT 'Шуруп по бетону 7,5', 'screw', 'ШБ-7,5×92', 92, 21
  UNION ALL SELECT 'Шуруп по бетону 7,5', 'screw', 'ШБ-7,5×112', 112, 22
  UNION ALL SELECT 'Шуруп по бетону 7,5', 'screw', 'ШБ-7,5×132', 132, 23
  UNION ALL SELECT 'Шуруп по бетону 7,5', 'screw', 'ШБ-7,5×152', 152, 24
  UNION ALL SELECT 'Шуруп по бетону 7,5', 'screw', 'ШБ-7,5×182', 182, 25
  UNION ALL SELECT 'Шуруп по бетону 7,5', 'screw', 'ШБ-7,5×202', 202, 26
  UNION ALL SELECT 'Шуруп по бетону 7,5', 'screw', 'ШБ-7,5×212', 212, 27
  UNION ALL SELECT 'Турбошуруп 7,5', 'screw', 'ТШ-7,5×92', 92, 30
  UNION ALL SELECT 'Турбошуруп 7,5', 'screw', 'ТШ-7,5×112', 112, 31
  UNION ALL SELECT 'Турбошуруп 7,5', 'screw', 'ТШ-7,5×132', 132, 32
  UNION ALL SELECT 'Турбошуруп 7,5', 'screw', 'ТШ-7,5×152', 152, 33
  UNION ALL SELECT 'Турбошуруп 7,5', 'screw', 'ТШ-7,5×182', 182, 34
  UNION ALL SELECT 'Турбошуруп 7,5', 'screw', 'ТШ-7,5×212', 212, 35
) f
JOIN `pw_articles` a ON a.id = (SELECT a2.id FROM `pw_articles` a2 WHERE a2.sku = f.sku AND a2.system_id IS NULL ORDER BY a2.id LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM `pw_mount_fixings`);

-- Начальные типы стены (только если таблица пустая): заход в стену — бетон 40, кирпич 60, газоблок 80 мм; для блока — турбошурупы
INSERT INTO `pw_wall_types` (`name`, `rate_pct`, `fix_grp`, `embed_mm`, `is_default`, `sort`)
SELECT w.name, w.rate_pct, w.grp, w.embed, w.is_default, w.sort
FROM (
  SELECT 'Кирпич' name, 0 rate_pct, 'Шуруп по бетону 7,5' grp, 60 embed, 1 is_default, 10 sort
  UNION ALL SELECT 'Панель / бетон', 0, 'Шуруп по бетону 7,5', 40, 0, 20
  UNION ALL SELECT 'Газоблок', 10, 'Турбошуруп 7,5', 80, 0, 30
  UNION ALL SELECT 'Дерево', 20, 'Анкерная пластина', 40, 0, 40
  UNION ALL SELECT 'Металл / сэндвич', 0, 'Анкерная пластина', 40, 0, 50
) w
WHERE NOT EXISTS (SELECT 1 FROM `pw_wall_types`);

-- Начальные слои шва (только если таблица пустая): количество и «по умолчанию» — как в ваших правилах «при монтаже»
INSERT INTO `pw_seam_layers` (`layer`, `name`, `article_id`, `per`, `qty`, `is_default`, `sort`)
SELECT s.layer, s.name, a.id,
  COALESCE(r.per, s.per), COALESCE(r.qty, s.qty),
  CASE WHEN r.active = 1 THEN 1 WHEN r.id IS NULL AND s.def = 1 THEN 1 ELSE 0 END, s.sort
FROM (
  SELECT 'out' layer, 'Диффузионная лента' name, 'ЛДИ' sku, 'frame_m' per, 1 qty, 1 def, 10 sort
  UNION ALL SELECT 'out', 'ПСУЛ (саморасширяющаяся лента)', 'ПСУЛ', 'frame_m', 1, 0, 20
  UNION ALL SELECT 'mid', 'Монтажная пена', 'ПМ', 'area_m2', 0.5, 1, 30
  UNION ALL SELECT 'in', 'Пароизоляционная лента', 'ЛПИ', 'frame_m', 1, 1, 40
) s
JOIN `pw_articles` a ON a.id = (SELECT a2.id FROM `pw_articles` a2 WHERE a2.sku = s.sku AND a2.system_id IS NULL ORDER BY a2.id LIMIT 1)
LEFT JOIN `pw_kit_rules` r ON r.id = (SELECT r2.id FROM `pw_kit_rules` r2 WHERE r2.article_id = a.id AND r2.cond = 'install' ORDER BY r2.active DESC, r2.id LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM `pw_seam_layers`);

-- Начальные услуги (только если таблица пустая). Цены — пример, поставьте свои в «Материалы и цены → Монтаж».
INSERT INTO `pw_install_services` (`name`, `unit`, `price`, `per`, `qty`, `note`, `sort`)
SELECT x.name, x.unit, x.price, x.per, x.qty, x.note, x.sort FROM (
  SELECT 'Доставка' name, 'рейс' unit, 5000 price, 'item' per, 1 qty, 'цена — пример' note, 10 sort
  UNION ALL SELECT 'Кран', 'час', 15000, 'item', 2, 'цена — пример', 20
  UNION ALL SELECT 'Манипулятор', 'рейс', 20000, 'item', 1, 'цена — пример', 30
  UNION ALL SELECT 'Демонтаж старого окна', 'м²', 1500, 'm2', 1, 'цена — пример', 40
  UNION ALL SELECT 'Вывоз мусора', 'рейс', 3000, 'item', 1, 'цена — пример', 50
  UNION ALL SELECT 'Подъём на этаж без лифта', 'этаж', 500, 'item', 1, 'цена — пример', 60
  UNION ALL SELECT 'Работа на высоте (выше 5 этажа)', '%', 15, 'pct', 1, '% от работы «монтаж»', 70
) x
WHERE NOT EXISTS (SELECT 1 FROM `pw_install_services`);
