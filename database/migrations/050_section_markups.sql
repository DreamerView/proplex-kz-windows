-- 050: Наценка по разделам цены. Общая наценка — на изделие (профиль, фурнитура, комплектующие);
-- на стеклопакеты, сборку и монтаж можно задать свою. Пусто — как общая (цены прежних расчётов не меняются).
SET NAMES utf8mb4;

UPDATE `pw_settings` SET `label` = 'Наценка на изделие (общая), %' WHERE `skey` = 'markup_pct';

INSERT IGNORE INTO `pw_settings` (`skey`,`value`,`label`,`grp`,`type`,`sort`) VALUES
('markup_glass_pct','','Наценка на стеклопакеты и остекление, % — пусто: как общая','calc','number_opt',11),
('markup_assembly_pct','','Наценка на сборку, % — пусто: как общая','calc','number_opt',12),
('markup_install_pct','','Наценка на монтаж (работа и материалы), % — пусто: как общая','calc','number_opt',13);
