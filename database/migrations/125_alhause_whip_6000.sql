-- 125: хлыст профиля AL HAUSE — 6000 мм, как у ALHAUSE в RasKon (заказ 4091: все хлысты 6000).
-- Раньше у алюминиевых профилей стояли 6500 мм (общая длина ПВХ). Меняется только 6500 → 6000:
-- длину, поставленную вручную по-другому, не трогаем. Влияет на раскрой, спецификацию хлыстами и закупку.
SET NAMES utf8mb4;

UPDATE pw_articles a
  JOIN pw_systems s ON s.id = a.system_id
   SET a.whip_len = 6000
 WHERE s.brand = 'AL HAUSE' AND a.whip_len = 6500;
