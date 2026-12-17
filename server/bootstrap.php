<?php
declare(strict_types=1);

define('BASE_PATH', dirname(__DIR__));

require __DIR__ . '/Env.php';
require __DIR__ . '/Database.php';
require __DIR__ . '/Http.php';
require __DIR__ . '/Xlsx.php';
require __DIR__ . '/Auth.php';
require __DIR__ . '/Audit.php';
require __DIR__ . '/Users.php';
require __DIR__ . '/Backup.php';
require __DIR__ . '/Migrator.php';
require __DIR__ . '/Updater.php';
require __DIR__ . '/Installer.php';
require __DIR__ . '/Orders.php';
require __DIR__ . '/Licence.php';
require __DIR__ . '/Control.php';
require __DIR__ . '/Pdf.php';
require __DIR__ . '/OrderArchive.php';
foreach (['Calc', 'Controllers'] as $dir) {
    foreach (glob(__DIR__ . "/$dir/*.php") ?: [] as $file) {
        require $file;
    }
}

App\Env::load(BASE_PATH . '/.env');

date_default_timezone_set((string)App\Env::get('APP_TIMEZONE', 'Asia/Almaty'));
ini_set('display_errors', App\Env::get('APP_DEBUG') ? '1' : '0');
ini_set('log_errors', '1');
ini_set('error_log', BASE_PATH . '/storage/logs/php-error.log');
error_reporting(E_ALL);
