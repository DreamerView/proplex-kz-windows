-- Заводское исполнение партии Funke. Существующие явные настройки изделий сохраняются.
UPDATE pw_systems SET seal_pulled=1 WHERE code IN ('FUNKE-PHOENIX','FUNKE-HELIOS') AND brand='Funke';
