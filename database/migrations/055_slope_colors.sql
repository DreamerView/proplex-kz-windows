-- 055: Цвета откосов — как у подоконника и отлива: базовый белый без доплаты, декоры с доплатой за м² панели.
--   В конструкторе — «Цвет комплектующих → Откосы»; при цветном профиле подбирается под внутренний цвет (авто).
SET NAMES utf8mb4;

INSERT INTO `pw_acc_colors` (`element`,`name`,`hex`,`price_add`,`is_default`,`sort`,`active`)
SELECT * FROM (
  SELECT 'slope' AS e, 'Белый' AS n, '#f6f6f3' AS h, 0 AS p, 1 AS d, 10 AS s, 1 AS a UNION ALL
  SELECT 'slope', 'Светло-серый', '#d9dcdf', 900, 0, 20, 1 UNION ALL
  SELECT 'slope', 'Золотой дуб', '#b8834a', 2400, 0, 30, 1 UNION ALL
  SELECT 'slope', 'Орех', '#7a5236', 2400, 0, 40, 1 UNION ALL
  SELECT 'slope', 'Венге', '#4a3426', 2400, 0, 50, 1 UNION ALL
  SELECT 'slope', 'Антрацит', '#3c4146', 2600, 0, 60, 1
) AS x
WHERE NOT EXISTS (SELECT 1 FROM `pw_acc_colors` WHERE `element` = 'slope');
