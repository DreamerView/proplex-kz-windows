-- 110: страны брендов фурнитуры — флажок рядом с набором в конструкторе. Ставится только там, где страна не указана.
SET NAMES utf8mb4;

UPDATE `pw_brands` SET `country` = 'Турция' WHERE `kind` = 'hardware' AND (`country` IS NULL OR `country` = '') AND LOWER(`name`) IN ('vorne', 'vhs');
UPDATE `pw_brands` SET `country` = 'Германия' WHERE `kind` = 'hardware' AND (`country` IS NULL OR `country` = '') AND LOWER(`name`) IN ('roto', 'siegenia');
UPDATE `pw_brands` SET `country` = 'Австрия' WHERE `kind` = 'hardware' AND (`country` IS NULL OR `country` = '') AND LOWER(`name`) = 'maco';
UPDATE `pw_brands` SET `country` = 'Россия' WHERE `kind` = 'hardware' AND (`country` IS NULL OR `country` = '') AND `name` IN ('ФУТУРУСС', 'Futuruss', 'FUTURUSS');
