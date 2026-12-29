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
$preview = (bool)preg_match('#^/window/([a-f0-9]{40})/?$#D', (string)parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH), $match);
if ($preview) {
    require_once __DIR__ . '/server/LiveSnapshot.php';
    $cover = \App\LiveSnapshot::coverPath($match[1]);
    header('Cache-Control: private, no-store');
    header('Referrer-Policy: no-referrer');
    header('X-Robots-Tag: noindex, nofollow, noarchive');
    if (isset($_GET['cover'])) {
        if (!$cover) { http_response_code(404); exit; }
        header('Content-Type: image/jpeg');
        header('X-Content-Type-Options: nosniff');
        header("Content-Security-Policy: default-src 'none'");
        header('Content-Length: '.filesize($cover));
        readfile($cover);
        exit;
    }
    $model = \App\LiveSnapshot::read($match[1]);
    if ($model === null) http_response_code(404);
    else {
        $info=json_decode($model,true);
        $first=$info['items'][$info['start'] ?? 0] ?? $info;
        $geo=$first['geometry'];
        $title=$first['caption'] ?? 'Окно в интерьере';
        $desc=($geo['outer']['w'] ?? $geo['width']).' × '.($geo['outer']['h'] ?? $geo['height']).' мм';
        if (isset($info['items'])) $desc.=' · Изделий в заказе — '.count($info['items']);
        $desc.=' · Живой вид с размерами и открыванием створок';
        $esc=static fn($s)=>htmlspecialchars($s,ENT_QUOTES | ENT_SUBSTITUTE,'UTF-8');
        $host=strtolower($_SERVER['HTTP_HOST'] ?? '');
        $url=preg_match('/^(?:[a-z0-9-]+\.)*proplex\.kz$/D',$host) ? 'https://'.$host.'/window/'.$match[1] : '';
    }
}
?><!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title><?= $preview ? 'Окно в интерьере · Proplex Windows' : ($shop ? 'Цех — Proplex' : 'Proplex Windows') ?></title>
<?php if ($preview): ?>
  <meta name="description" content="Откройте 3D-модель. Поворачивайте окно, приближайте детали и открывайте створки.">
  <meta name="theme-color" content="#123e35">
<?php if ($model !== null): ?>
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Proplex Windows">
  <meta property="og:title" content="<?= $esc($title) ?>">
  <meta property="og:description" content="<?= $esc($desc) ?>">
<?php if ($url && $cover): ?>
  <meta property="og:url" content="<?= $esc($url) ?>">
  <meta property="og:image" content="<?= $esc($url) ?>?cover=1">
  <meta property="og:image:type" content="image/jpeg">
  <meta property="og:image:width" content="960">
  <meta property="og:image:height" content="540">
  <meta property="og:image:alt" content="<?= $esc($title) ?>">
<?php endif; endif; ?>
<?php endif; ?>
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
  <link rel="stylesheet" href="<?= $v ?>/client/css/workbench.css">
<?php if ($shop): ?>
  <link rel="stylesheet" href="<?= $v ?>/client/css/shop.css">
  <link rel="stylesheet" href="<?= $v ?>/client/css/shop-cut.css">
  <meta name="theme-color" content="#ecebe7">
  <script>try { if (localStorage.getItem('shop.theme') === 'dark') document.documentElement.classList.add('sx-dark'); } catch (e) {}</script>
<?php elseif (!$preview): ?>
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
  <?php if ($preview): ?>
  <script type="application/json" id="window-data"><?= $model ?? 'null' ?></script>
  <div id="app" class="window-preview"><p role="status"><?= $model ? 'Загружаем окно…' : 'Ссылка недоступна или срок её действия истёк. Попросите новую ссылку.' ?></p></div>
  <?php else: ?>
  <div id="app"></div>
  <?php endif; ?>
  <noscript>Включите JavaScript.</noscript>
  <script>
  // Программа не запустилась (старый браузер без поддержки модулей, нет связи с сервером библиотек) — не белый экран, а объяснение
  (function () {
    function show() {
      var a = document.getElementById('app');
      if (!a || a.firstChild) return;
      a.innerHTML = '<div style="max-width:460px;margin:15vh auto 0;padding:24px;font:16px/1.5 system-ui,sans-serif;text-align:center">' +
        '<p><b>Программа не загрузилась</b></p><p>Проверьте связь и обновите страницу. Если не помогает — обновите браузер: ' +
        'нужен Safari 16.4, Chrome 89 или новее.</p><p><button type="button" onclick="location.reload()" style="font:inherit;padding:8px 18px">Обновить страницу</button></p></div>';
    }
    var maps = window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports('importmap');
    setTimeout(show, maps ? 15000 : 6000);
  })();
  </script>
  <script type="module" src="<?= $v ?>/client/js/<?= $preview ? 'windowPreview.js' : ($shop ? 'shop/main.js' : 'main.js') ?>"></script>
</body>
</html>

