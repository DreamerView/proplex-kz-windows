-- 048: Конфигуратор комплектаций фурнитуры — общий для всех брендов (VHS, ФУТУРУСС, …).
-- Параметры набора (тип цапф, петли, низ створки, ось паза, профиль под зацепы…): значения, по умолчанию,
-- выбор на створке; связь с опциями клиента (противовзлом → грибовидные цапфы, усиленные петли → петли 130 кг).
-- Условия правил состава: «код опции», «!код», «параметр=значение», «параметр!=a,b», «hand=L»; через пробел — И, через | — ИЛИ.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS pw_hw_params (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  hardware_id INT UNSIGNED NOT NULL,
  code VARCHAR(20) NOT NULL COMMENT 'Код параметра в условиях: cam, hinges, bottom…',
  name VARCHAR(80) NOT NULL,
  vals VARCHAR(600) NOT NULL COMMENT 'Значения: код=название|код=название',
  def VARCHAR(20) DEFAULT NULL COMMENT 'Значение по умолчанию',
  from_opt VARCHAR(200) DEFAULT NULL COMMENT 'Из опций клиента: burglar=v strong_hinge=strong; @hinge_cover — по цвету накладок',
  per_sash TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Выбирается на каждой створке в конструкторе',
  note VARCHAR(255) DEFAULT NULL,
  sort SMALLINT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_hw_code (hardware_id, code),
  KEY idx_hw (hardware_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE pw_hw_items
  MODIFY opening VARCHAR(60) NOT NULL DEFAULT 'any' COMMENT 'any или список: turn, tilt_turn, tilt',
  MODIFY opt VARCHAR(200) DEFAULT NULL COMMENT 'Условие: code !code param=v param!=a,b hand=L; пробел — И, | — ИЛИ';

ALTER TABLE pw_hw_articles
  ADD COLUMN cam VARCHAR(4) DEFAULT NULL COMMENT 'Цапфа: 11, 8, v — грибовидная' AFTER locks,
  ADD COLUMN hand CHAR(1) DEFAULT NULL COMMENT 'L / R — исполнение по стороне петель' AFTER cam;

ALTER TABLE pw_hardware
  ADD COLUMN note VARCHAR(255) DEFAULT NULL COMMENT 'Описание набора: схема сборки, источник' AFTER falz_deduct;
