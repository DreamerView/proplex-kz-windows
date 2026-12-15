-- 067: Армирование — отступы от торца и металл в доборах.
--   pw_systems.reinf_inset_mullion — на сколько армирование импоста короче бруса с каждого торца (раньше в программе было зашито 20 мм);
--   pw_articles.reinf_id / reinf_off — армирование (металл) добора, соединителя, пилястры, штульпа и его отступ от торца
--   (пусто — не армируется; отступ пусто — 20 мм).
SET NAMES utf8mb4;

ALTER TABLE pw_systems ADD COLUMN reinf_inset_mullion SMALLINT UNSIGNED NOT NULL DEFAULT 20 COMMENT 'Армирование импоста короче бруса с каждого торца, мм' AFTER reinf_inset;
ALTER TABLE pw_articles ADD COLUMN reinf_id INT UNSIGNED NULL COMMENT 'Армирование (металл) добора: артикул; пусто — не армируется' AFTER reinf_cat_id;
ALTER TABLE pw_articles ADD COLUMN reinf_off SMALLINT UNSIGNED NULL COMMENT 'Отступ армирования добора от торца, мм; пусто — 20' AFTER reinf_id;
