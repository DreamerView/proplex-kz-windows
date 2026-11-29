-- Версия 25: армирование — к каким профилям подходит задаётся в каталоге, на всё сечение (артикул) сразу.
-- fit_profiles — id профилей (рама, створка, импост систем) через запятую; общий для всех толщин артикула.
-- В артикулы систем список копируется в fit_ids: расчёт берёт только подходящее.
SET NAMES utf8mb4;

ALTER TABLE `pw_reinf_catalog` ADD COLUMN `fit_profiles` VARCHAR(1000) NULL AFTER `whip_len`;

-- Начальный список — по тому, где сечение уже стоит: профиль той же системы и роли (рама / створка / импост)
UPDATE pw_reinf_catalog c
JOIN (
  SELECT c2.code, GROUP_CONCAT(DISTINCT p.id ORDER BY p.id) ids
  FROM pw_articles a
  JOIN pw_reinf_catalog c2 ON c2.id = a.reinf_cat_id
  JOIN pw_articles p ON p.system_id = a.system_id AND p.role = SUBSTRING(a.role, 7)
  WHERE a.role LIKE 'reinf\_%'
  GROUP BY c2.code
) x ON x.code = c.code
SET c.fit_profiles = x.ids;

UPDATE pw_articles a JOIN pw_reinf_catalog c ON c.id = a.reinf_cat_id SET a.fit_ids = c.fit_profiles;
