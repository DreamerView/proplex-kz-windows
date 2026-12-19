-- 117: общие правила для всех систем. Одно значение на программу — отдельно для ПВХ и для алюминия (Настройки, группа sysdef).
-- У системы пустое поле = берётся общее значение; своё значение системы важнее. Пустое общее = как раньше (встроенное значение).
-- Обязательные раньше поля систем можно оставить пустыми; их значения у существующих систем не меняются.
SET NAMES utf8mb4;

ALTER TABLE pw_systems
  MODIFY weld_allow TINYINT UNSIGNED NULL DEFAULT 3,
  MODIFY mullion_add TINYINT NULL DEFAULT 3,
  MODIFY glass_gap TINYINT UNSIGNED NULL DEFAULT 0,
  MODIFY reinf_inset SMALLINT UNSIGNED NULL DEFAULT 60,
  MODIFY reinf_inset_mullion SMALLINT UNSIGNED NULL DEFAULT 20,
  MODIFY threshold_add TINYINT NULL DEFAULT 0;

INSERT INTO pw_settings (skey, value, label, grp, type, sort) SELECT 'sysdef_pvc_weld_allow', '', 'ПВХ: Припуск на сварку (угловое соединение) с торца, мм', 'sysdef', 'number_opt', 301 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'sysdef_pvc_weld_allow');
INSERT INTO pw_settings (skey, value, label, grp, type, sort) SELECT 'sysdef_alu_weld_allow', '', 'Алюминий: Припуск на сварку (угловое соединение) с торца, мм', 'sysdef', 'number_opt', 402 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'sysdef_alu_weld_allow');
INSERT INTO pw_settings (skey, value, label, grp, type, sort) SELECT 'sysdef_pvc_mullion_add', '', 'ПВХ: Прибавка импоста с торца, мм', 'sysdef', 'number_opt', 303 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'sysdef_pvc_mullion_add');
INSERT INTO pw_settings (skey, value, label, grp, type, sort) SELECT 'sysdef_alu_mullion_add', '', 'Алюминий: Прибавка импоста с торца, мм', 'sysdef', 'number_opt', 404 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'sysdef_alu_mullion_add');
INSERT INTO pw_settings (skey, value, label, grp, type, sort) SELECT 'sysdef_pvc_glass_gap', '', 'ПВХ: Зазор заполнения до дна фальца, мм', 'sysdef', 'number_opt', 305 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'sysdef_pvc_glass_gap');
INSERT INTO pw_settings (skey, value, label, grp, type, sort) SELECT 'sysdef_alu_glass_gap', '', 'Алюминий: Зазор заполнения до дна фальца, мм', 'sysdef', 'number_opt', 406 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'sysdef_alu_glass_gap');
INSERT INTO pw_settings (skey, value, label, grp, type, sort) SELECT 'sysdef_pvc_bead_add', '', 'ПВХ: Прибавка штапика с торца, мм', 'sysdef', 'number_opt', 307 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'sysdef_pvc_bead_add');
INSERT INTO pw_settings (skey, value, label, grp, type, sort) SELECT 'sysdef_alu_bead_add', '', 'Алюминий: Прибавка штапика с торца, мм', 'sysdef', 'number_opt', 408 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'sysdef_alu_bead_add');
INSERT INTO pw_settings (skey, value, label, grp, type, sort) SELECT 'sysdef_alu_bead_butt', '', 'Алюминий: Штапик встык 90°: вычет у вертикальных, мм', 'sysdef', 'number_opt', 409 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'sysdef_alu_bead_butt');
INSERT INTO pw_settings (skey, value, label, grp, type, sort) SELECT 'sysdef_pvc_reinf_inset', '', 'ПВХ: Армирование: отступ от торца рамы и створки, мм', 'sysdef', 'number_opt', 310 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'sysdef_pvc_reinf_inset');
INSERT INTO pw_settings (skey, value, label, grp, type, sort) SELECT 'sysdef_pvc_reinf_inset_sash', '', 'ПВХ: Армирование: отступ от торца створки, мм', 'sysdef', 'number_opt', 311 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'sysdef_pvc_reinf_inset_sash');
INSERT INTO pw_settings (skey, value, label, grp, type, sort) SELECT 'sysdef_pvc_reinf_inset_mullion', '', 'ПВХ: Армирование: отступ от торца импоста, мм', 'sysdef', 'number_opt', 312 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'sysdef_pvc_reinf_inset_mullion');
INSERT INTO pw_settings (skey, value, label, grp, type, sort) SELECT 'sysdef_pvc_reinf_inset_sq', '', 'ПВХ: Армирование: отступ у порога (торец 90°), мм', 'sysdef', 'number_opt', 313 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'sysdef_pvc_reinf_inset_sq');
INSERT INTO pw_settings (skey, value, label, grp, type, sort) SELECT 'sysdef_pvc_threshold_add', '', 'ПВХ: Порог: прибавка к длине, мм', 'sysdef', 'number_opt', 314 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'sysdef_pvc_threshold_add');
INSERT INTO pw_settings (skey, value, label, grp, type, sort) SELECT 'sysdef_alu_threshold_add', '', 'Алюминий: Порог: прибавка к длине, мм', 'sysdef', 'number_opt', 415 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'sysdef_alu_threshold_add');
INSERT INTO pw_settings (skey, value, label, grp, type, sort) SELECT 'sysdef_pvc_threshold_overlap', '', 'ПВХ: Порог: нахлёст створки, мм', 'sysdef', 'number_opt', 316 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'sysdef_pvc_threshold_overlap');
INSERT INTO pw_settings (skey, value, label, grp, type, sort) SELECT 'sysdef_alu_threshold_overlap', '', 'Алюминий: Порог: нахлёст створки, мм', 'sysdef', 'number_opt', 417 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM pw_settings WHERE skey = 'sysdef_alu_threshold_overlap');
