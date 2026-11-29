-- 041: Учёт материалов — заказы поставщикам как документы, склад, движения, деловые остатки.
--   pw_purchase_orders — заказ поставщику: номер ЗП-ГГГГ-NNNN, поставщик, статус (draft — черновик, sent — отправлен,
--                        partial — принят частично, received — принят, cancelled — отменён), ожидаемая дата;
--   pw_po_lines        — строки: позиция (ключ как в закупке), заказано, принято, цена; стеклопакеты — с размерами;
--   pw_po_orders       — для каких заказов клиентов (закупка вычитает уже заказанное — без двойного заказа);
--   pw_stock           — остаток на складе по позиции (ключ, артикул, наименование, ед.);
--   pw_stock_moves     — движения: приход по заказу поставщику, списание по заданию в цех, инвентаризация;
--   pw_remnants        — деловые остатки профиля (артикул, длина): на складе / использован в раскрое.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `pw_purchase_orders` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `number` VARCHAR(20) NOT NULL,
  `supplier_id` INT UNSIGNED NULL,
  `status` VARCHAR(12) NOT NULL DEFAULT 'draft',
  `expected_date` DATE NULL,
  `sent_at` DATETIME NULL,
  `received_at` DATETIME NULL,
  `total` DECIMAL(14,2) NOT NULL DEFAULT 0,
  `notes` VARCHAR(500) NULL,
  `created_by` VARCHAR(120) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_number` (`number`),
  KEY `idx_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_po_lines` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `po_id` INT UNSIGNED NOT NULL,
  `item_key` VARCHAR(190) NOT NULL COMMENT 'Ключ позиции, как в закупке: A:артикул|ед., H:товар фурнитуры, G:стеклопакет…',
  `kind` VARCHAR(8) NOT NULL DEFAULT 'item' COMMENT 'item — материал (на склад), glass — стеклопакет по размеру',
  `category` VARCHAR(60) NULL,
  `sku` VARCHAR(60) NULL,
  `name` VARCHAR(255) NOT NULL,
  `unit` VARCHAR(10) NOT NULL DEFAULT 'шт',
  `qty` DECIMAL(12,3) NOT NULL DEFAULT 0,
  `received` DECIMAL(12,3) NOT NULL DEFAULT 0,
  `price` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `note` VARCHAR(255) NULL,
  `info` JSON NULL COMMENT 'Стеклопакет: ширина, высота, формула, маркировка; профиль: хлысты',
  PRIMARY KEY (`id`),
  KEY `idx_po` (`po_id`),
  KEY `idx_key` (`item_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_po_orders` (
  `po_id` INT UNSIGNED NOT NULL,
  `order_id` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`po_id`, `order_id`),
  KEY `idx_order` (`order_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_stock` (
  `item_key` VARCHAR(190) NOT NULL,
  `category` VARCHAR(60) NULL,
  `sku` VARCHAR(60) NULL,
  `name` VARCHAR(255) NOT NULL,
  `unit` VARCHAR(10) NOT NULL DEFAULT 'шт',
  `qty` DECIMAL(14,3) NOT NULL DEFAULT 0,
  `min_qty` DECIMAL(14,3) NULL COMMENT 'Неснижаемый остаток — ниже него подсветка «заказать»',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`item_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_stock_moves` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `item_key` VARCHAR(190) NOT NULL,
  `qty` DECIMAL(14,3) NOT NULL COMMENT 'Плюс — приход, минус — расход',
  `kind` VARCHAR(12) NOT NULL COMMENT 'receipt, issue, adjust',
  `po_id` INT UNSIGNED NULL,
  `job_id` INT UNSIGNED NULL,
  `note` VARCHAR(255) NULL,
  `user_name` VARCHAR(120) NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_key` (`item_key`),
  KEY `idx_job` (`job_id`),
  KEY `idx_po` (`po_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pw_remnants` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `sku` VARCHAR(60) NOT NULL,
  `name` VARCHAR(255) NULL,
  `len` SMALLINT UNSIGNED NOT NULL COMMENT 'Длина остатка, мм',
  `status` VARCHAR(8) NOT NULL DEFAULT 'free' COMMENT 'free — на складе, used — использован',
  `source` VARCHAR(120) NULL COMMENT 'Откуда: раскрой по заказам …',
  `used_in` VARCHAR(120) NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `used_at` DATETIME NULL,
  PRIMARY KEY (`id`),
  KEY `idx_sku` (`sku`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `pw_jobs` ADD COLUMN `issued_at` DATETIME NULL COMMENT 'Материалы задания списаны со склада' AFTER `due_date`;
