<?php
declare(strict_types=1);

namespace App;

/** Пользователи: список, создание, правка, пароль. Администратор нужен всегда хотя бы один. */
final class Users
{
    public static function list(): array
    {
        // area — участок сборщика / монтажника (профиль в pw_staff); dealer_id, dealer_name — вход дилера (роль «Дилер»)
        return Database::pdo()->query('SELECT u.id, u.login, u.name, u.role, u.caps, u.phone, u.active, u.last_login_at, u.created_at, s.area, u.dealer_id, dc.name AS dealer_name FROM '
            . Database::table('users') . ' u LEFT JOIN ' . Database::table('staff') . ' s ON s.user_id = u.id LEFT JOIN ' . Database::table('dealers') . ' d ON d.id = u.dealer_id LEFT JOIN '
            . Database::table('clients') . ' dc ON dc.id = d.client_id ORDER BY u.active DESC, u.name')->fetchAll();
    }

    private static function check(array $in, bool $create, ?int $id = null): array
    {
        $out = [];
        $err = [];
        if ($create || array_key_exists('login', $in)) {
            $l = trim((string)($in['login'] ?? ''));
            if (!preg_match('/^[\w.@-]{3,60}$/u', $l)) $err['login'] = 'Логин: 3–60 символов, буквы, цифры, точка, @, -';
            else {
                $q = Database::pdo()->prepare('SELECT id FROM ' . Database::table('users') . ' WHERE login = ? AND id <> ?');
                $q->execute([$l, $id ?? 0]);
                if ($q->fetchColumn()) $err['login'] = 'Такой логин уже есть';
            }
            $out['login'] = $l;
        }
        if ($create || array_key_exists('name', $in)) {
            $n = trim((string)($in['name'] ?? ''));
            if ($n === '') $err['name'] = 'Укажите имя';
            $out['name'] = mb_substr($n, 0, 120);
        }
        if ($create || array_key_exists('role', $in)) {
            $r = (string)($in['role'] ?? 'manager');
            if (!isset(Auth::ROLES[$r])) $err['role'] = 'Неизвестная роль';
            $out['role'] = $r;
        }
        // Свои права: список из известных; null или пусто — как у роли. Администратору не нужны — у него всё
        if (array_key_exists('caps', $in)) {
            $list = is_array($in['caps']) ? $in['caps'] : ($in['caps'] === null ? [] : explode(',', (string)$in['caps']));
            $list = array_values(array_unique(array_intersect(array_map('strval', $list), array_keys(Auth::CAPS))));
            $out['caps'] = $list && ($out['role'] ?? $in['role'] ?? '') !== 'admin' ? implode(',', $list) : null;
        }
        // Дилер: вход только в раздел своего дилера (Администрирование → Дилеры); галочки прав ему не действуют и не хранятся.
        // Другая роль — вход не дилерский (dealer_id пусто)
        if ($create || array_key_exists('role', $in) || array_key_exists('dealer_id', $in) || array_key_exists('caps', $in)) {
            $cur = ['role' => '', 'dealer_id' => null];
            if ($id) {
                $q = Database::pdo()->prepare('SELECT role, dealer_id FROM ' . Database::table('users') . ' WHERE id = ?');
                $q->execute([$id]);
                $cur = $q->fetch() ?: $cur;
            }
            if (($out['role'] ?? (string)$cur['role']) === 'dealer') {
                $did = (int)(array_key_exists('dealer_id', $in) ? $in['dealer_id'] : $cur['dealer_id']);
                $q = Database::pdo()->prepare('SELECT COUNT(*) FROM ' . Database::table('dealers') . ' WHERE id = ?');
                $q->execute([$did]);
                if (!$did || !(int)$q->fetchColumn()) $err['dealer_id'] = 'Выберите дилера';
                $out['dealer_id'] = $did ?: null;
                $out['caps'] = null;
            } elseif (array_key_exists('role', $in) || array_key_exists('dealer_id', $in)) $out['dealer_id'] = null;
        }
        if (array_key_exists('phone', $in)) $out['phone'] = trim((string)$in['phone']) ?: null;
        if (array_key_exists('active', $in)) $out['active'] = $in['active'] ? 1 : 0;
        if ($create || (isset($in['password']) && $in['password'] !== '')) {
            $p = (string)($in['password'] ?? '');
            if (mb_strlen($p) < 8) $err['password'] = 'Пароль не короче 8 символов';
            else $out['password_hash'] = password_hash($p, PASSWORD_DEFAULT);
        }
        if ($err) throw new HttpException('Проверьте поля', 422, $err);
        return $out;
    }

    public static function create(array $in, ?string $trustedHash = null): int
    {
        if ($trustedHash !== null) {
            if (!Licence::managed() || !password_get_info($trustedHash)['algo']) throw new HttpException('Некорректный пароль сотрудника',422);
            $in['password'] = bin2hex(random_bytes(24));
        }
        $d = self::check($in, true);
        if ($trustedHash !== null) { $d['password_hash'] = $trustedHash; $d['must_change_password'] = 1; }
        // Места по лицензии (панель копий): группа полна — отказ 409
        Licence::checkSeat($d['role'], ($d['role'] === 'worker' ? (string)($in['area'] ?? '') : null) ?: null);
        $cols = array_keys($d);
        Database::pdo()->prepare('INSERT INTO ' . Database::table('users') . ' (`' . implode('`,`', $cols) . '`) VALUES (' . implode(',', array_fill(0, count($cols), '?')) . ')')->execute(array_values($d));
        $id = (int)Database::pdo()->lastInsertId();
        Audit::log('users', $id, 'create', 'Пользователь ' . $d['name'] . ' (' . (Auth::ROLES[$d['role']][0] ?? $d['role']) . ')');
        return $id;
    }

    /** Пароль и признак первого входа меняются вместе, только для ещё актуального пароля. */
    public static function changeOwnPassword(int $id, string $current, string $next): void
    {
        $pdo = Database::pdo();
        $table = Database::table('users');
        $q = $pdo->prepare("SELECT password_hash FROM $table WHERE id = ? AND active = 1");
        $q->execute([$id]);
        $hash = (string)$q->fetchColumn();
        if (!password_verify($current, $hash)) throw new HttpException('Текущий пароль неверный', 422);
        if ($next === '' || password_verify($next, $hash))
            throw new HttpException('Новый пароль должен отличаться от текущего', 422);
        $d = self::check(['password' => $next], false, $id);
        $q = $pdo->prepare("UPDATE $table SET password_hash = ?, must_change_password = 0 WHERE id = ? AND active = 1 AND password_hash = ?");
        $q->execute([$d['password_hash'], $id, $hash]);
        if ($q->rowCount() !== 1) throw new HttpException('Данные входа изменились. Войдите заново.', 409);
        Audit::log('users', $id, 'update', 'Сотрудник сменил пароль');
    }

    public static function update(int $id, array $in): void
    {
        if (Control::panel()) {
            $q = Database::pdo()->prepare('SELECT login FROM '.Database::table('users').' WHERE id = ?');
            $q->execute([$id]);
            if ($q->fetchColumn() === (string)Env::get('CONTROL_OWNERS') &&
                (!Control::owner() || isset($in['login']) && $in['login'] !== Auth::user()['login'] || isset($in['role']) && $in['role'] !== 'admin' || isset($in['active']) && !$in['active']))
                throw new HttpException('Учётная запись владельца защищена',403);
        }
        $d = self::check($in, false, $id);
        if (!$d) return;
        // Не оставить программу без администратора
        $cur = Database::pdo()->prepare('SELECT u.role, u.active, u.name, s.area FROM ' . Database::table('users') . ' u LEFT JOIN ' . Database::table('staff')
            . ' s ON s.user_id = u.id WHERE u.id = ?');
        $cur->execute([$id]);
        $was = $cur->fetch() ?: throw new HttpException('Пользователь не найден', 404);
        // Места по лицензии: включают уволенного или переводят в другую группу мест (офис, монтаж, цех, администраторы)
        $role = $d['role'] ?? $was['role'];
        $area = $role === 'worker' ? ((string)($in['area'] ?? '') ?: $was['area']) : null;
        if ((isset($d['active']) ? $d['active'] : (int)$was['active'])
            && (!(int)$was['active'] || Licence::groupOf($role, $area) !== Licence::groupOf((string)$was['role'], $was['area']))) {
            Licence::checkSeat($role, $area, $id);
        }
        $losesAdmin = $was['role'] === 'admin' && (($d['role'] ?? 'admin') !== 'admin' || (isset($d['active']) && !$d['active']));
        if ($losesAdmin) {
            $n = (int)Database::pdo()->query('SELECT COUNT(*) FROM ' . Database::table('users') . " WHERE role = 'admin' AND active = 1 AND id <> $id")->fetchColumn();
            if ($n === 0) throw new HttpException('Это единственный администратор — сначала назначьте другого', 409);
        }
        $set = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($d)));
        Database::pdo()->prepare('UPDATE ' . Database::table('users') . " SET $set WHERE id = ?")->execute([...array_values($d), $id]);
        $what = array_keys(array_diff_key($d, ['password_hash' => 1]));
        Audit::log('users', $id, 'update', 'Пользователь ' . $was['name'] . ': ' . implode(', ', $what) . (isset($d['password_hash']) ? (count($what) ? ', ' : '') . 'пароль' : ''));
    }
}
