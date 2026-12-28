<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Database;
use App\Env;

final class HealthController
{
    public static function jobs(): string
    {
        if (function_exists('fastcgi_finish_request') || function_exists('litespeed_finish_request')) return 'after-response';
        if ((int)@filemtime(BASE_PATH . '/storage/.cron') > time() - 600) return 'cron';
        return (int)@filemtime(BASE_PATH . '/storage/.tick') > time() - 180 ? 'tick' : 'inline';
    }

    public static function show(): array
    {
        $db = 'ok';
        try {
            Database::pdo()->query('SELECT 1');
        } catch (\Throwable $e) {
            $db = Env::get('APP_DEBUG') ? $e->getMessage() : 'error';
        }
        $upd = \App\Updater::state();
        $ver = \App\Updater::localVersion();
        return [
            'app' => Env::get('APP_NAME'),
            'env' => Env::get('APP_ENV'),
            'php' => PHP_VERSION,
            // Как PHP запущен: fpm-fcgi / litespeed — фоновая работа после ответа; cgi-fcgi, apache2handler — нужен bin/cron.php
            'sapi' => PHP_SAPI,
            // Где идёт служебная работа (копия дня, обновление, связь с панелью): after-response — после ответа; cron — планировщик;
            // tick — фоновый запрос открытой программы; inline — в рабочем запросе (он ждёт: настройте «php bin/cron.php» раз в минуту)
            'jobs' => self::jobs(),
            'database' => $db,
            'time' => date(DATE_ATOM),
            // Включена ли защита паролем (APP_PASSWORD) — интерфейс предупредит, если сайт открыт без неё
            'protected' => (string)Env::get('APP_PASSWORD', '') !== '',
            // Какой коммит GitHub поставило автообновление (null — ещё не ставило) и была ли ошибка в последний раз
            // Коммит — только владельцу программы (вошёл в панель): фирмам и посторонним он не показывается
            'version' => $db === 'ok' && !empty($upd['sha']) && \App\Control::owner() ? substr((string)$upd['sha'], 0, 7) : null,
            // Номер версии, её дата (version.json) и номер сборки (README «Версия N»)
            'release' => $ver['label'], 'released' => $ver['date'], 'build' => $ver['version'],
            'update_error' => !empty($upd['error']),
        ];
    }
}
