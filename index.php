<?php
/**
 * Страница программы (Vue без сборки).
 *
 * JS и CSS подключаются по адресу с версией: /v/<версия>/client/… (.htaccess отдаёт по нему тот же файл из client/).
 * Версия считается сама — по именам, размерам и времени изменения файлов client/. После обновления программы
 * (git pull, загрузка файлов) версия меняется, у файлов новый адрес, и браузер сразу берёт свежие —
 * даже если хостинг (nginx в Plesk) велит хранить JS/CSS годами. Ничего вручную менять не нужно.
 */
declare(strict_types=1);

$ver = (static function (): string {
    $root = __DIR__ . '/client';
    $sig = '';
    try {
        $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS));
        foreach ($it as $f) {
            if ($f->isFile()) $sig .= substr($f->getPathname(), strlen($root)) . ':' . $f->getSize() . ':' . $f->getMTime() . "\n";
        }
    } catch (Throwable $e) {
        return 'v' . date('YmdH'); // не смогли прочитать папку — хотя бы раз в час новый адрес
    }
    return substr(md5($sig), 0, 10);
})();

header('Content-Type: text/html; charset=UTF-8');
header('Cache-Control: no-cache');
$v = '/v/' . $ver;
// Цех на планшете (/shop) — отдельное лёгкое приложение: свой ярлык, свой вид, только нужные файлы
$shop = (bool)preg_match('#^/shop(?:/|$)#', (string)parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH));
?><!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title><?= $shop ? 'Цех — Proplex' : 'Proplex Windows' ?></title>
  <!-- Ярлык на главный экран телефона (кабинет сборщика / монтажника открывается как приложение) -->
  <link rel="manifest" href="<?= $v ?>/client/<?= $shop ? 'manifest-shop.json' : 'manifest.json' ?>">
  <link rel="icon" type="image/png" sizes="32x32" href="<?= $v ?>/client/img/app/favicon-32.png">
  <link rel="apple-touch-icon" href="<?= $v ?>/client/img/app/apple-touch-icon.png">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="<?= $shop ? 'Цех' : 'Proplex' ?>">
  <base href="/">
  <!-- Vue берётся с CDN: соединение с ним — сразу, пока грузятся стили -->
  <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
  <link rel="stylesheet" href="<?= $v ?>/client/css/app.css">
<?php if ($shop): ?>
  <link rel="stylesheet" href="<?= $v ?>/client/css/shop.css">
  <link rel="stylesheet" href="<?= $v ?>/client/css/shop-cut.css">
  <meta name="theme-color" content="#ecebe7">
  <script>try { if (localStorage.getItem('shop.theme') === 'dark') document.documentElement.classList.add('sx-dark'); } catch (e) {}</script>
<?php else: ?>
  <link rel="stylesheet" href="<?= $v ?>/client/css/staff.css">
  <link rel="stylesheet" href="<?= $v ?>/client/css/control.css">
  <link rel="stylesheet" href="<?= $v ?>/client/css/production.css?rev=<?= substr(hash_file('sha256', __DIR__ . '/client/css/production.css') ?: $ver, 0, 12) ?>">
  <script>try { var t = localStorage.getItem('ui.theme'); if (t === 'apple') localStorage.removeItem('ui.theme'); else if (t) document.documentElement.setAttribute('data-theme', t); } catch (e) {}</script>
<?php endif; ?>
  <script type="importmap">
  {
    "imports": {
      "vue": "https://cdn.jsdelivr.net/npm/vue@3.5.13/dist/vue.esm-browser.prod.js",
      "vue-router": "https://cdn.jsdelivr.net/npm/vue-router@4.5.0/dist/vue-router.esm-browser.prod.js",
      "three": "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js",
      "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"
    }
  }
  </script>
  <!-- Vue и роутер — заранее, вместе с файлами программы (не после них). Строго после importmap: раньше — старые браузеры его не применят -->
  <link rel="modulepreload" href="https://cdn.jsdelivr.net/npm/vue@3.5.13/dist/vue.esm-browser.prod.js">
  <link rel="modulepreload" href="https://cdn.jsdelivr.net/npm/vue-router@4.5.0/dist/vue-router.esm-browser.prod.js">
</head>
<body>
  <div id="app"></div>
  <noscript>Включите JavaScript.</noscript>
  <script type="module" src="<?= $v ?>/client/js/<?= $shop ? 'shop/main.js' : 'main.js' ?>"></script>
</body>
</html>

