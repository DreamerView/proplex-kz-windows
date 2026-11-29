<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Audit;
use App\Auth;
use App\Backup;
use App\Database;
use App\HttpException;
use App\Migrator;
use App\Request;
use App\Users;

/** Вход, пользователи, журнал изменений, обновления базы и резервные копии. */
final class SystemController
{
    // ----- Вход -----
    public static function me(): array
    {
        return Auth::me();
    }

    public static function login(Request $r): array
    {
        $in = $r->json();
        return Auth::login((string)($in['login'] ?? ''), (string)($in['password'] ?? ''));
    }

    public static function logout(): array
    {
        Auth::logout();
        return ['ok' => true];
    }

    public static function setup(Request $r): array
    {
        return Auth::setup($r->json());
    }

    /** Сменить свой пароль: нужен текущий. */
    public static function password(Request $r): array
    {
        $u = Auth::user();
        if (!$u || empty($u['id'])) throw new HttpException('Войдите в программу', 401);
        $in = $r->json();
        $q = Database::pdo()->prepare('SELECT password_hash FROM ' . Database::table('users') . ' WHERE id = ?');
        $q->execute([$u['id']]);
        if (!password_verify((string)($in['current'] ?? ''), (string)$q->fetchColumn())) throw new HttpException('Текущий пароль неверный', 422);
        Users::update((int)$u['id'], ['password' => (string)($in['password'] ?? '')]);
        return ['ok' => true];
    }

    /** Сотрудники для выбора ответственного (имя и роль) — любому вошедшему. */
    public static function team(): array
    {
        return ['data' => Database::pdo()->query('SELECT id, name, role FROM ' . Database::table('users') . ' WHERE active = 1 ORDER BY name')->fetchAll()];
    }

    // ----- Пользователи -----
    public static function users(): array
    {
        return ['data' => Users::list(), 'roles' => Auth::me()['roles'], 'cap_names' => Auth::CAPS];
    }

    public static function storeUser(Request $r): array
    {
        $id = Users::create($r->json());
        return ['data' => ['id' => $id]];
    }

    public static function updateUser(Request $r, array $p): array
    {
        Users::update((int)$p['id'], $r->json());
        return ['ok' => true];
    }

    // ----- Журнал -----
    public static function audit(Request $r): array
    {
        // История заказа — с правом на заказы; справочники и всё подряд — администратору, технологу
        if (!empty($r->query['order_id'])) Auth::need('orders', 'orders.view');
        else Auth::need('catalog', 'rules', 'users');
        return ['data' => Audit::list($r->query)];
    }

    public static function undo(Request $r, array $p): array
    {
        $q = Database::pdo()->prepare('SELECT entity FROM ' . Database::table('audit') . ' WHERE id = ?');
        $q->execute([(int)$p['id']]);
        $entity = (string)$q->fetchColumn();
        Auth::need(...AdminController::capsFor($entity));
        return Audit::undo((int)$p['id']);
    }

    // ----- Обновления и резервные копии -----
    public static function status(): array
    {
        $size = Database::pdo()->query('SELECT ROUND(SUM(data_length + index_length) / 1048576, 1) FROM information_schema.tables WHERE table_schema = DATABASE()')->fetchColumn();
        return ['migrations' => Migrator::status(), 'backups' => Backup::list(), 'db_mb' => (float)$size, 'php' => PHP_VERSION];
    }

    public static function migrate(): array
    {
        $res = Migrator::ensure();
        Audit::log('system', null, 'migrate', $res['applied'] ? 'Обновление базы: ' . implode(', ', $res['applied']) : 'Обновлений нет');
        return $res + ['status' => self::status()];
    }

    public static function backup(): array
    {
        $name = Backup::create('manual');
        Audit::log('system', null, 'backup', 'Резервная копия ' . $name);
        return ['name' => $name, 'status' => self::status()];
    }

    /** Скачать копию (файл .sql.gz — восстанавливается импортом в phpMyAdmin). */
    public static function download(Request $r): never
    {
        $path = \App\Backup::path((string)($r->query['name'] ?? ''));
        header('Content-Type: application/octet-stream');
        header('Content-Disposition: attachment; filename="' . basename($path) . '"');
        header('Content-Length: ' . filesize($path));
        header('Cache-Control: no-store');
        readfile($path);
        exit;
    }
}
