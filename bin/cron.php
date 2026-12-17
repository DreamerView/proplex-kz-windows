<?php
/**
 * Планировщик хостинга (cron), раз в минуту:  php /путь/к/программе/bin/cron.php
 *
 * Ежедневная резервная копия базы и автообновление программы с GitHub — без участия запросов пользователей.
 * Нужен, если PHP на хостинге не умеет отдавать ответ раньше (в /api/health поле sapi не fpm-fcgi и не litespeed):
 * пока метка storage/.cron свежая (не старше 10 минут), api/index.php эту работу в запросах не делает.
 * Из браузера не запускается (папка bin закрыта в .htaccess, и здесь — только командная строка).
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require dirname(__DIR__) . '/server/bootstrap.php';

@touch(BASE_PATH . '/storage/.cron');
// Программа ещё не установлена (нет .env) — делать нечего
if (!App\Env::loaded()) exit;

App\Backup::daily();
try {
    App\Updater::maybe();
} catch (\Throwable $e) {
    error_log('cron Updater: ' . $e->getMessage());
}
// Связь с панелью копий, напоминания об оплате (только у панели), архив заказов в PDF (если включён)
foreach ([[App\Control::class, 'tick'], [App\Control::class, 'remindAll'], [App\OrderArchive::class, 'tick']] as $job) {
    try {
        $job();
    } catch (\Throwable $e) {
        error_log('cron ' . $job[0] . ': ' . $e->getMessage());
    }
}
