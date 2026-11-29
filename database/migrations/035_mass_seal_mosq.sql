-- Версия 38: профиль, окрашенный в массе; протянутый уплотнитель; уголки москитной рамки в раскрое.
SET NAMES utf8mb4;

-- Цвет профиля в массе (не плёнка): коричневый, антрацит, чёрный. mass_pct — доплата к цене профиля, %.
ALTER TABLE pw_colors
  ADD COLUMN mass TINYINT(1) NOT NULL DEFAULT 0 AFTER price_per_m,
  ADD COLUMN mass_pct DECIMAL(6,2) NOT NULL DEFAULT 0 AFTER mass;
INSERT INTO pw_colors (name, code, hex, texture, base, price_per_m, mass, mass_pct, active) VALUES
('Коричневый в массе', 'RAL 8017', '#4e3428', 'plain', 'brown', 0, 1, 0, 1),
('Антрацит в массе', 'RAL 7016', '#383e42', 'plain', 'white', 0, 1, 0, 1),
('Чёрный в массе', 'RAL 9005', '#1d1f21', 'plain', 'white', 0, 1, 0, 1);

-- Профиль с протянутым уплотнителем: доплата к цене рамы, створки, импоста и штапика, %; отдельный уплотнитель не считается.
ALTER TABLE pw_systems
  ADD COLUMN seal_pulled TINYINT(1) NOT NULL DEFAULT 0 AFTER glass_gap,
  ADD COLUMN seal_pulled_pct DECIMAL(6,2) NOT NULL DEFAULT 0 AFTER seal_pulled;

-- Москитная рамка: угол реза профиля (45° — на ус, 90° — под уголки) и вычет на уголок с каждого конца, мм.
ALTER TABLE pw_mosq_systems
  ADD COLUMN cut_angle SMALLINT NOT NULL DEFAULT 45 AFTER frame_w,
  ADD COLUMN corner_deduct SMALLINT NOT NULL DEFAULT 0 AFTER cut_angle;
