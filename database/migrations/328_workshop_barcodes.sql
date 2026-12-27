-- Locations and cutting receipts are independent of legacy stock rows.
CREATE TABLE IF NOT EXISTS pw_remnant_places (
 remnant_id INT UNSIGNED NOT NULL PRIMARY KEY,
 place VARCHAR(60) NOT NULL,
 revision INT UNSIGNED NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS pw_remnant_batches (
 fingerprint CHAR(64) NOT NULL PRIMARY KEY,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 source VARCHAR(120) NOT NULL,
 saved_count INT UNSIGNED NOT NULL,
 used_count INT UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
