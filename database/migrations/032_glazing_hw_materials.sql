-- Версия 34: прилегания заполнений, доработки фурнитуры и материалов (по опыту IT Окна).
SET NAMES utf8mb4;

-- Прилегания заполнений: профиль (рама / створка / импост / любой) × толщина заполнения → материал и как считать.
-- basis: length — по длине прилегания (длина стороны − size_mm, × qty), piece — шт на сторону, fill — шт на заполнение.
-- Если у системы есть правила, а для толщины и профиля ни одного нет — расчёт предупреждает (красным на чертеже).
CREATE TABLE IF NOT EXISTS pw_glazing_rules (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  system_id INT UNSIGNED NULL,
  name VARCHAR(120) NOT NULL DEFAULT '',
  profile VARCHAR(10) NOT NULL DEFAULT 'any',
  glass_from DECIMAL(6,1) NULL,
  glass_to DECIMAL(6,1) NULL,
  article_id INT UNSIGNED NOT NULL,
  basis VARCHAR(10) NOT NULL DEFAULT 'length',
  qty DECIMAL(10,3) NOT NULL DEFAULT 1,
  size_mm DECIMAL(7,1) NOT NULL DEFAULT 0,
  note VARCHAR(255) NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  sort SMALLINT NOT NULL DEFAULT 100,
  KEY (system_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Фурнитура: куда крепится деталь (створка / рама), артикул самореза детали, цвет детали по цвету накладок или ручки
ALTER TABLE pw_hw_items
  ADD COLUMN mount_on VARCHAR(5) NOT NULL DEFAULT 'sash' AFTER lock_side,
  ADD COLUMN screw_id INT UNSIGNED NULL AFTER screws,
  ADD COLUMN color_by VARCHAR(12) NULL AFTER mount_on;
UPDATE pw_hw_items SET mount_on = 'frame' WHERE slot = 'striker' OR name LIKE '%рамы%' OR name LIKE 'Ответная%' OR name LIKE '%ответная планка%';
UPDATE pw_hw_items SET color_by = 'hinge_cover' WHERE slot = 'cover' OR name LIKE '%декор%';
UPDATE pw_hw_items SET color_by = 'handle' WHERE slot = 'handle';

-- Материалы: учёт в комплектовочной ведомости и закупке (на изделие / на заказ — один раз / не учитывать), код во внешней программе (1С)
ALTER TABLE pw_articles
  ADD COLUMN count_mode VARCHAR(5) NOT NULL DEFAULT 'item' AFTER currency,
  ADD COLUMN ext_code VARCHAR(60) NULL AFTER count_mode;
