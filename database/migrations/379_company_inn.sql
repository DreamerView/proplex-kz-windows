INSERT INTO pw_settings (skey, `value`, label, grp, `type`, sort)
VALUES ('company_inn', '', 'ИНН (если применяется)', 'company', 'text', 21)
ON DUPLICATE KEY UPDATE skey = skey;
