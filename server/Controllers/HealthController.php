<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Database;
use App\Env;

final class HealthController
{
    public static function show(): array
    {
        $db = 'ok';
        try {
            Database::pdo()->query('SELECT 1');
        } catch (\Throwable $e) {
            $db = Env::get('APP_DEBUG') ? $e->getMessage() : 'error';
        }
        $upd = \App\Updater::state();
        return [
            'app' => Env::get('APP_NAME'),
            'env' => Env::get('APP_ENV'),
            'php' => PHP_VERSION,
            // Как PHP запущен: fpm-fcgi / litespeed — фоновая работа после ответа; cgi-fcgi, apache2handler — нужен bin/cron.php
            'sapi' => PHP_SAPI,
            'database' => $db,
            'time' => date(DATE_ATOM),
            // Включена ли защита паролем (APP_PASSWORD) — интерфейс предупредит, если сайт открыт без неё
            'protected' => (string)Env::get('APP_PASSWORD', '') !== '',
            // Какой коммит GitHub поставило автообновление (null — ещё не ставило) и была ли ошибка в последний раз
            'version' => !empty($upd['sha']) ? substr((string)$upd['sha'], 0, 7) : null,
            'update_error' => !empty($upd['error']),
        ];
    }
}
