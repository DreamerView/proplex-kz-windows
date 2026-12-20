SET NAMES utf8mb4;
INSERT IGNORE INTO pw_settings (skey, value, label, grp, type, sort) VALUES
('pvc_min_frame','500','Оконная рама, мм','pvc_cut','number',1),
('pvc_min_sash','400','Оконная створка, мм','pvc_cut','number',2),
('pvc_min_mullion','400','Импост, мм','pvc_cut','number',3),
('pvc_min_door_frame','500','Дверная рама, мм','pvc_cut','number',4),
('pvc_min_door_sash','500','Дверная створка, мм','pvc_cut','number',5);
