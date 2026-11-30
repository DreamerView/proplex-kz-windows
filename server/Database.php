<?php
declare(strict_types=1);

namespace App;

use PDO;

final class Database
{
    private static ?PDO $pdo = null;

    public static function pdo(): PDO
    {
        if (self::$pdo === null) {
            $dsn = sprintf(
                'mysql:host=%s;port=%d;dbname=%s;charset=%s',
                Env::get('DB_HOST', 'localhost'),
                (int)Env::get('DB_PORT', 3306),
                Env::get('DB_DATABASE'),
                Env::get('DB_CHARSET', 'utf8mb4')
            );
            self::$pdo = new PDO($dsn, (string)Env::get('DB_USERNAME'), (string)Env::get('DB_PASSWORD', ''), [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]);
            self::$pdo->exec("SET time_zone = '+05:00'");
        }
        return self::$pdo;
    }

    /** Сбросить подключение (после смены настроек базы). */
    public static function reset(): void
    {
        self::$pdo = null;
    }

    /** Есть ли таблица программы (с префиксом). */
    public static function hasTable(string $name): bool
    {
        $q = self::pdo()->prepare('SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?');
        $q->execute([Env::get('DB_PREFIX', '') . $name]);
        return (int)$q->fetchColumn() > 0;
    }

    /** Имя таблицы с префиксом DB_PREFIX — чтобы не конфликтовать на общей базе хостинга. */
    public static function table(string $name): string
    {
        return '`' . Env::get('DB_PREFIX', '') . $name . '`';
    }
}
