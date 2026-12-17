<?php
/**
 * Установка и обслуживание копии программы из командной строки (для bin/provision.php и для администратора сервера).
 * Из браузера не запускается (папка bin закрыта, и здесь — только командная строка). Нужен готовый .env.
 *
 *   php bin/setup.php --install [--catalog=/путь/katalog.sql.gz] [--admin-login=логин --admin-name="Имя"]
 *       Пустая база: справочник из выгрузки (или с нуля), обновления базы, первый администратор.
 *       Хеш пароля администратора — в переменной окружения PW_ADMIN_HASH (пароль в командной строке не виден).
 *   php bin/setup.php --backup     полная выгрузка базы; печатает путь к файлу
 *   php bin/setup.php --check      состояние: база, версия, пользователи (JSON)
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require dirname(__DIR__) . '/server/bootstrap.php';

$opt = getopt('', ['install', 'backup', 'check', 'catalog:', 'admin-login:', 'admin-name:']);
$out = fn(array $d) => print(json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n");
if (!App\Env::loaded()) {
    fwrite(STDERR, "Нет файла .env — сначала настройки программы\n");
    exit(2);
}

try {
    if (isset($opt['check'])) {
        $st = App\Installer::state();
        $out(['step' => $st['step'], 'version' => App\Updater::localVersion()['version'], 'users' => App\Database::hasTable('users') && App\Auth::hasUsers()]);
        exit(0);
    }
    if (isset($opt['backup'])) {
        echo App\Backup::path(App\Backup::export()), "\n";
        exit(0);
    }
    if (!isset($opt['install'])) {
        fwrite(STDERR, "Укажите --install, --backup или --check\n");
        exit(2);
    }
    if (App\Database::hasTable('settings')) throw new RuntimeException('База уже не пустая — установка не нужна');
    $cat = (string)($opt['catalog'] ?? '');
    if ($cat !== '') {
        if (!is_file($cat)) throw new RuntimeException("Нет файла справочника $cat");
        $rep = App\Backup::restore($cat, true);
        App\Audit::log('system', null, 'restore', 'Установка: загружен справочник' . ($rep['created'] ? ' от ' . $rep['created'] : ''));
        $st = App\Installer::state(); // обновления базы и метка «установлена»
    } else {
        $st = App\Installer::fresh();
    }
    $login = (string)($opt['admin-login'] ?? '');
    $admin = null;
    if ($login !== '') {
        $hash = (string)getenv('PW_ADMIN_HASH');
        if ($hash === '') throw new RuntimeException('Нет хеша пароля администратора (PW_ADMIN_HASH)');
        $admin = App\Control::resetAdmin($login, $hash, (string)($opt['admin-name'] ?? 'Администратор'));
    }
    $out(['ok' => true, 'admin' => $admin, 'version' => App\Updater::localVersion()['version']]);
} catch (Throwable $e) {
    fwrite(STDERR, $e->getMessage() . "\n");
    exit(1);
}
