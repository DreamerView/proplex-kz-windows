-- 063: Раскрой москитных сеток — профиль рамки по цветам и полотно из рулона.
--   pw_mosq_meshes.roll_w — ширина рулона полотна, мм; roll_len — длина рулона, мм (пусто — из настроек).
--   pw_mosq_systems.cloth_add — припуск полотна на сторону, мм: кусок полотна больше рамки на столько с каждой стороны
--                               (заправка шнуром, обрезка; пусто — из настроек).
--   Настройки (Параметры расчёта): длина хлыста москитного профиля (если у артикула не задана), рулон и припуск по умолчанию.
--   Цены, спецификации и заказы не меняются: полотно в цене — как раньше, м² × запас вида полотна.
SET NAMES utf8mb4;

INSERT INTO pw_settings (skey, value, label, grp, type, sort) VALUES
('whip_len_mosq', '6000', 'Длина хлыста москитного профиля по умолчанию, мм (если у артикула не задана)', 'calc', 'number', 32),
('mosq_roll_w', '1400', 'Москитные сетки: ширина рулона полотна по умолчанию, мм (если у полотна не задана)', 'calc', 'number', 52),
('mosq_roll_len', '30000', 'Москитные сетки: длина рулона полотна по умолчанию, мм', 'calc', 'number', 53),
('mosq_cloth_add', '30', 'Москитные сетки: полотно больше рамки с каждой стороны, мм (если у системы не задано)', 'calc', 'number', 54)
ON DUPLICATE KEY UPDATE skey = skey;

ALTER TABLE pw_mosq_meshes ADD COLUMN roll_w SMALLINT UNSIGNED NULL COMMENT 'Ширина рулона, мм (пусто — из настроек)' AFTER waste_pct;
ALTER TABLE pw_mosq_meshes ADD COLUMN roll_len INT UNSIGNED NULL COMMENT 'Длина рулона, мм (пусто — из настроек)' AFTER roll_w;
ALTER TABLE pw_mosq_systems ADD COLUMN cloth_add SMALLINT NULL COMMENT 'Припуск полотна на сторону, мм (пусто — из настроек)' AFTER size_add;
