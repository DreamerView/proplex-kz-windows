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
        return [
            'app' => Env::get('APP_NAME'),
            'env' => Env::get('APP_ENV'),
            'php' => PHP_VERSION,
            'database' => $db,
            'time' => date(DATE_ATOM),
            // Включена ли защита паролем (APP_PASSWORD) — интерфейс предупредит, если сайт открыт без неё
            'protected' => (string)Env::get('APP_PASSWORD', '') !== '',
        ];
    }
}
