<?php
declare(strict_types=1);

namespace App;

/**
 * Вход и права.
 * Пока в базе нет пользователей — прежний режим: общий пароль APP_PASSWORD (HTTP Basic, если задан), полный доступ,
 * и в программе предлагается создать администратора. После этого — вход по логину и паролю (сессия), у каждого роль.
 * Права (caps) — по роли; «*» — всё. Записывающие запросы требуют заголовок X-Requested-With: pw (защита от CSRF).
 */
final class Auth
{
    /** Роли: название, что умеет. */
    public const ROLES = [
        'admin' => ['Администратор', ['*']],
        'manager' => ['Менеджер', ['orders', 'orders.all', 'orders.delete', 'clients', 'calc', 'payments', 'docs', 'jobs.view', 'purchase.view', 'cutting.view']],
        'technologist' => ['Технолог', ['orders', 'orders.all', 'clients', 'calc', 'cost', 'catalog', 'rules', 'jobs', 'jobs.view', 'jobs.progress', 'cutting', 'cutting.view', 'purchase', 'purchase.view']],
        'shop' => ['Цех', ['jobs.view', 'jobs.progress', 'cutting.view']],
        'accountant' => ['Бухгалтер', ['orders', 'orders.all', 'clients', 'payments', 'docs', 'cost', 'purchase', 'purchase.view', 'reports']],
        'measurer' => ['Замерщик', ['orders', 'clients', 'calc']],
        'installer' => ['Монтажник', ['orders.view', 'orders.all', 'jobs.view']],
        // Исполнитель (сборщик в цеху или монтажник): только свой кабинет — отметки, профиль, обучение, тесты (см. WORKER_PATHS)
        'worker' => ['Сборщик / монтажник', []],
        // Дилер (фирма-клиент): только раздел дилера — расчёт по своей цене, свои заказы, КП своему клиенту (см. DEALER_PATHS)
        'dealer' => ['Дилер', []],
    ];
    /** Что открыто роли worker: вход, свой кабинет, файлы (права на файл проверяет FileController) и планшет цеха (свои задания). */
    public const WORKER_PATHS = ['/me', '/files', '/shop'];
    /** Что открыто роли dealer: вход (/auth/*) и раздел дилера — каждый запрос там ограничен своим дилером (DealerController). */
    public const DEALER_PATHS = ['/dealer'];
    /** Что значит каждое право — для страницы «Пользователи». */
    public const CAPS = [
        'orders' => 'заказы: смотреть и вести', 'orders.view' => 'заказы: только смотреть', 'orders.all' => 'видит все заказы, а не только свои',
        'orders.delete' => 'удалять заказы', 'clients' => 'клиенты', 'calc' => 'расчёт изделий', 'cost' => 'видит себестоимость и прибыль',
        'payments' => 'оплаты', 'docs' => 'договоры и счета', 'catalog' => 'материалы, цены, фурнитура', 'rules' => 'настройки конструктора',
        'jobs' => 'задания в цех: создавать', 'jobs.view' => 'задания в цех: смотреть', 'jobs.progress' => 'отмечать этапы в цехе',
        'cutting' => 'раскрой', 'cutting.view' => 'раскрой: смотреть', 'purchase' => 'заказы поставщикам', 'purchase.view' => 'заказы поставщикам: смотреть',
        'reports' => 'отчёты', 'company' => 'компания, документы, шаблоны', 'users' => 'пользователи и права', 'system' => 'обновления и резервные копии',
        'hr' => 'отдел кадров: сотрудники, документы, посещаемость, результаты тестов', 'training' => 'обучение: править уроки и тесты',
        'shop' => 'цех на планшетах: участки, расценки, планшеты, выработка',
    ];
    /** Права по разделам — для галочек на странице «Пользователи и права». */
    public const CAP_GROUPS = [
        ['Заказы и клиенты', ['orders', 'orders.view', 'orders.all', 'orders.delete', 'clients', 'calc']],
        ['Деньги и документы', ['payments', 'docs', 'cost', 'reports']],
        ['Производство', ['jobs', 'jobs.view', 'jobs.progress', 'cutting', 'cutting.view', 'shop']],
        ['Снабжение', ['purchase', 'purchase.view']],
        ['Настройки', ['catalog', 'rules']],
        ['Кадры и обучение', ['hr', 'training']],
        ['Администрирование', ['company', 'users', 'system']],
    ];
    private static ?array $user = null;
    private static ?bool $hasUsers = null;

    public static function hasUsers(): bool
    {
        return self::$hasUsers ??= (bool)Database::pdo()->query('SELECT COUNT(*) FROM ' . Database::table('users') )->fetchColumn();
    }

    /**
     * Метка этой установки (папка программы + база). На одном сервере может стоять несколько копий программы
     * (у каждой фирмы своя): сессия хранит метку, и сессия другой установки здесь не действует.
     */
    private static function iid(): string
    {
        return substr(hash('sha256', BASE_PATH . '|' . Env::get('DB_HOST') . '|' . Env::get('DB_DATABASE') . '|' . Env::get('DB_PREFIX')), 0, 16);
    }

    private static function session(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) return;
        $https = ($_SERVER['HTTPS'] ?? '') === 'on' || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
        session_name('pwsid');
        // Свои файлы сессий в storage/sessions (закрыта от веба): не общая папка сервера, где лежат сессии других сайтов.
        // Чистка старых — сама PHP (на Debian она по умолчанию выключена — gc_probability=0)
        $dir = BASE_PATH . '/storage/sessions';
        if (ini_get('session.save_handler') === 'files' && (is_dir($dir) || @mkdir($dir, 0700, true)) && is_writable($dir)) {
            session_save_path($dir);
            ini_set('session.gc_probability', '1');
            ini_set('session.gc_divisor', '1000');
            ini_set('session.gc_maxlifetime', (string)(60 * 60 * 24 * 14));
        }
        session_set_cookie_params(['lifetime' => 60 * 60 * 24 * 14, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Lax']);
        @session_start();
    }

    /** Проверка доступа к API. Открыты: /health и /auth/*. */
    public static function check(Request $r): void
    {
        if ($r->path === '/health') return;
        // Копия сообщает о себе панели копий: без входа, проверка — подпись ключом копии (Control::receive)
        if ($r->path === '/control/ping' && $r->method === 'POST') return;
        // Панель просит копию выйти на связь: без входа, проверка — подпись ключом копии (Control::poked)
        if ($r->path === '/link/poke' && $r->method === 'POST') return;
        // Ссылки «для клиента» (КП, документ): только GET, доступ — по ключу в адресе
        if (str_starts_with($r->path, '/public/') && $r->method === 'GET') return;
        if (str_starts_with($r->path, '/auth/') && self::hasUsers()) {
            self::session(); self::load();
            if ($r->method !== 'GET' && ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'pw') throw new HttpException('Запрос отклонён: обновите страницу', 403);
            if (!empty(self::$user['must_change_password']) && !in_array($r->path, ['/auth/me','/auth/password','/auth/logout','/auth/login'], true)) throw new HttpException('Сначала смените временный пароль', 403);
            return;
        }
        // Планшет цеха до входа: экран входа, вход по PIN, фото сотрудников — с ключом подключённого планшета (проверяет ShopController)
        if (str_starts_with($r->path, '/shop/public/')) {
            if (self::hasUsers()) { self::session(); self::load(); }
            if (!empty(self::$user['must_change_password'])) throw new HttpException('Сначала смените временный пароль',403);
            if ($r->method !== 'GET' && ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'pw') throw new HttpException('Запрос отклонён: обновите страницу', 403);
            return;
        }
        if (!self::hasUsers()) {
            if (Licence::managed()) {
                if ($r->path === '/auth/me' && $r->method === 'GET') return;
                throw new HttpException('Ожидается создание администратора владельцем программы', 401);
            }
            self::legacy();
            self::$user = ['id' => null, 'login' => 'admin', 'name' => 'Администратор', 'role' => 'admin', 'legacy' => true];
            return;
        }
        self::session();
        self::load();
        if (!self::$user) throw new HttpException('Войдите в программу', 401);
        if (!empty(self::$user['must_change_password'])) throw new HttpException('Сначала смените временный пароль', 403);
        // Сборщик / монтажник видит только свой кабинет — остальная программа (расчёт, заказы, справочники) закрыта
        if (self::$user['role'] === 'worker' && !self::workerPath($r->path)) {
            throw new HttpException('Вам открыт только личный кабинет', 403);
        }
        // Дилер видит только свой раздел: справочники, настройки, заказы завода, клиенты, сотрудники — закрыты
        if (self::$user['role'] === 'dealer' && !self::workerPath($r->path, self::DEALER_PATHS)) {
            throw new HttpException('Дилеру открыт только раздел дилера', 403);
        }
        if ($r->method !== 'GET' && ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'pw') {
            throw new HttpException('Запрос отклонён: обновите страницу', 403);
        }
    }

    private static function workerPath(string $path, array $open = self::WORKER_PATHS): bool
    {
        foreach ($open as $p) if ($path === $p || str_starts_with($path, $p . '/')) return true;
        return false;
    }

    private static function load(): void
    {
        $id = (int)($_SESSION['uid'] ?? 0);
        if (!$id) return;
        // Сессия другой установки (или старая, без метки) — не наша: как без входа
        if (!hash_equals(self::iid(), (string)($_SESSION['iid'] ?? ''))) return;
        $q = Database::pdo()->prepare('SELECT id, login, name, role, caps, phone, must_change_password, password_hash FROM ' . Database::table('users') . ' WHERE id = ? AND active = 1');
        $q->execute([$id]);
        self::$user = $q->fetch() ?: null;
        if (self::$user && Licence::managed() && !hash_equals(hash('sha256', self::$user['password_hash']), (string)($_SESSION['credential'] ?? ''))) self::$user = null;
        if (self::$user) unset(self::$user['password_hash']);
        // Сессию держим открытой только на время проверки — параллельные запросы не ждут друг друга
        if (session_status() === PHP_SESSION_ACTIVE) session_write_close();
    }

    /** Перечитать вошедшего из базы (после смены своего имени, логина, телефона). */
    public static function reload(): void
    {
        self::load();
    }

    /** Сборщик / монтажник ещё не прошёл регистрацию (или администратор сбросил пароль) — открыт только экран регистрации. */
    private static function onboardPending(array $u): bool
    {
        if (($u['role'] ?? '') !== 'worker' || empty($u['id'])) return false;
        $q = Database::pdo()->prepare('SELECT pw_temp, onboarded_at FROM ' . Database::table('staff') . ' WHERE user_id = ?');
        $q->execute([(int)$u['id']]);
        $s = $q->fetch();
        return !$s || $s['pw_temp'] || !$s['onboarded_at'];
    }

    /** Прежний режим (пользователей нет): общий пароль APP_PASSWORD по HTTP Basic, если задан. Также — мастер установки (api/index.php). */
    public static function legacy(): void
    {
        $password = (string)Env::get('APP_PASSWORD', '');
        if ($password === '') return;
        $user = $_SERVER['PHP_AUTH_USER'] ?? null;
        $pass = $_SERVER['PHP_AUTH_PW'] ?? null;
        $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
        if ($user === null && str_starts_with($header, 'Basic ')) {
            [$user, $pass] = array_pad(explode(':', (string)base64_decode(substr($header, 6)), 2), 2, '');
        }
        if (!hash_equals((string)Env::get('APP_USER', 'admin'), (string)$user) || !hash_equals($password, (string)$pass)) {
            header('WWW-Authenticate: Basic realm="Proplex Windows", charset="UTF-8"');
            throw new HttpException('Требуется авторизация', 401);
        }
    }

    public static function user(): ?array
    {
        return self::$user;
    }

    public static function id(): ?int
    {
        return isset(self::$user['id']) ? (int)self::$user['id'] : null;
    }

    /**
     * Права: у администратора — всё; у остальных — свои (если отмечены галочками) или по роли.
     * Без аргументов — права текущего пользователя.
     */
    public static function caps(?string $role = null, ?string $own = null): array
    {
        if ($role === null) {
            $role = (string)(self::$user['role'] ?? '');
            $own = self::$user['caps'] ?? null;
        }
        $deny = Licence::denied();
        if (Control::panel() && !Control::owner()) $deny[]='system';
        if ($deny) {
            $base = match ($role) {
                'admin' => array_keys(self::CAPS),
                'worker', 'dealer' => [],
                default => trim((string)$own) !== '' ? array_intersect(explode(',', $own), array_keys(self::CAPS)) : (self::ROLES[$role][1] ?? []),
            };
            return array_values(array_diff($base, $deny));
        }
        if ($role === 'admin') return ['*'];
        if ($role === 'worker') return []; // только кабинет, свои галочки не действуют
        if ($role === 'dealer') return []; // только раздел дилера, свои галочки не действуют (иначе «себестоимость» показала бы цены завода)
        if ($own !== null && trim($own) !== '') return array_values(array_intersect(explode(',', $own), array_keys(self::CAPS)));
        return self::ROLES[$role][1] ?? [];
    }

    /** Есть ли хотя бы одно из прав. */
    public static function can(string ...$caps): bool
    {
        $mine = self::caps();
        if (in_array('*', $mine, true)) return true;
        foreach ($caps as $c) if (in_array($c, $mine, true)) return true;
        return false;
    }

    public static function need(string ...$caps): void
    {
        if (!self::can(...$caps)) {
            $names = array_map(fn($c) => self::CAPS[$c] ?? $c, $caps);
            throw new HttpException('Нет прав: ' . implode(' или ', $names) . '. Обратитесь к администратору', 403);
        }
    }

    /** Видит ли пользователь все заказы (иначе — только свои). */
    public static function allOrders(): bool
    {
        if (!self::can('orders.all')) return false;
        if ((self::$user['role'] ?? '') === 'manager') {
            $v = Database::pdo()->query('SELECT value FROM ' . Database::table('settings') . " WHERE skey = 'managers_own_only'")->fetchColumn();
            if ((string)$v === '1') return false;
        }
        return true;
    }

    /** Дилер вошедшего (роль «Дилер»): строка pw_dealers и название его фирмы (name). Не дилер, дилера нет или он отключён — null. */
    public static function dealer(): ?array
    {
        static $cache = [];
        $u = self::$user;
        if (($u['role'] ?? '') !== 'dealer' || empty($u['id'])) return null;
        if (!array_key_exists((int)$u['id'], $cache)) {
            $q = Database::pdo()->prepare('SELECT d.*, c.name FROM ' . Database::table('users') . ' u JOIN ' . Database::table('dealers') . ' d ON d.id = u.dealer_id JOIN '
                . Database::table('clients') . ' c ON c.id = d.client_id WHERE u.id = ? AND d.active = 1');
            $q->execute([(int)$u['id']]);
            $cache[(int)$u['id']] = $q->fetch() ?: null;
        }
        return $cache[(int)$u['id']];
    }

    private static function visibleLicence(array $u): array
    {
        $s=Licence::state();
        if ($u['role']==='admin' && empty($u['must_change_password'])) return $s;
        $mode=in_array($s['mode'],['readonly','suspended'],true) ? $s['mode'] : 'ok';
        return ['mode'=>$mode,'managed'=>$s['managed'],'modules'=>$s['modules']??[]];
    }

    public static function me(): array
    {
        $u = self::$user;
        // Дилеру — только он сам и его фирма: без ролей и прав, модулей, лицензии и оплаты программы (это дела завода)
        if (($u['role'] ?? '') === 'dealer') {
            $d = self::dealer();
            return ['user' => ['id' => $u['id'], 'login' => $u['login'], 'name' => $u['name'], 'role' => 'dealer', 'role_label' => self::ROLES['dealer'][0], 'legacy' => false, 'own_caps' => false, 'onboard' => false],
                'caps' => [], 'setup' => false, 'roles' => [], 'cap_names' => [], 'cap_groups' => [], 'modules' => [], 'licence' => null, 'control' => false,
                'dealer' => $d ? ['id' => (int)$d['id'], 'name' => (string)$d['name']] : null];
        }
        return [
            'user' => $u ? ['id' => $u['id'], 'login' => $u['login'], 'name' => $u['name'], 'role' => $u['role'], 'role_label' => self::ROLES[$u['role']][0] ?? $u['role'],
                'legacy' => !empty($u['legacy']), 'own_caps' => !empty($u['caps']) && $u['role'] !== 'admin', 'onboard' => self::onboardPending($u), 'must_change_password' => !empty($u['must_change_password'])] : null,
            'caps' => $u && empty($u['must_change_password']) ? self::caps() : [],
            'setup' => !self::hasUsers() && !Licence::managed(),
            'roles' => array_map(fn($r, $k) => ['v' => $k, 't' => $r[0], 'caps' => $r[1]], self::ROLES, array_keys(self::ROLES)),
            'cap_names' => self::CAPS,
            'cap_groups' => array_map(fn($g) => ['t' => $g[0], 'caps' => $g[1]], self::CAP_GROUPS),
            // Дополнительные модули (включает администратор или поставщик программы)
            'modules' => $u ? ['shop' => \App\Controllers\ShopController::enabled()] : [],
            // Лицензия копии (места, оплата, «только просмотр»): free — без лицензии; панель копий — только владельцу
            'licence' => $u ? self::visibleLicence($u) : null,
            'control' => $u ? \App\Control::owner() : false,
            // Установленная версия программы (номер, дата, сборка) — внизу меню; update_offer — обновление, которое разрешил
            // владелец программы: видит тот, кто может его поставить («Обновления и копии»)
            'version' => $u ? array_intersect_key(Updater::localVersion(), ['label' => 1, 'date' => 1, 'version' => 1]) : null,
            'update_offer' => $u && empty($u['must_change_password']) && self::can('system') && ($o = Licence::offer())
                ? ['sha' => $o['sha'], 'label' => $o['label'], 'date' => $o['date'], 'build' => $o['build']] : null,
            'dealer' => null,
        ];
    }

    public static function login(string $login, string $password): array
    {
        $pdo = Database::pdo();
        $q = $pdo->prepare('SELECT * FROM ' . Database::table('users') . ' WHERE login = ? AND active = 1');
        $q->execute([trim($login)]);
        $u = $q->fetch();
        if ($u && $u['locked_until'] && strtotime($u['locked_until']) > time()) {
            throw new HttpException('Слишком много неудачных попыток — подождите 5 минут', 429);
        }
        if (!$u || !password_verify($password, $u['password_hash'])) {
            $u ? self::failed($u) : usleep(400000);
            throw new HttpException('Неверный логин или пароль', 401);
        }
        if (password_needs_rehash($u['password_hash'], PASSWORD_DEFAULT)) {
            $pdo->prepare('UPDATE ' . Database::table('users') . ' SET password_hash = ? WHERE id = ?')->execute([password_hash($password, PASSWORD_DEFAULT), $u['id']]);
        }
        // Дилера отключили (или вход не привязан к дилеру) — не входит
        if ($u['role'] === 'dealer') {
            $q = $pdo->prepare('SELECT COUNT(*) FROM ' . Database::table('dealers') . ' WHERE id = ? AND active = 1');
            $q->execute([(int)($u['dealer_id'] ?? 0)]);
            if (!(int)$q->fetchColumn()) throw new HttpException('Доступ дилера отключён — обратитесь к менеджеру завода', 403);
        }
        self::enter($u, 'Вход в программу');
        return self::me();
    }

    /**
     * Открыть сессию проверенному пользователю (после пароля или PIN на планшете цеха):
     * сбросить счётчик неудачных попыток, новый идентификатор сессии, запись в журнал.
     */
    public static function enter(array $u, string $note): void
    {
        Database::pdo()->prepare('UPDATE ' . Database::table('users') . ' SET failed = 0, locked_until = NULL, last_login_at = NOW() WHERE id = ?')->execute([$u['id']]);
        self::session();
        session_regenerate_id(true);
        $_SESSION['uid'] = (int)$u['id'];
        $_SESSION['iid'] = self::iid();
        $q = Database::pdo()->prepare('SELECT password_hash FROM ' . Database::table('users') . ' WHERE id = ?');
        $q->execute([$u['id']]);
        $_SESSION['credential'] = hash('sha256', (string)$q->fetchColumn());
        session_write_close();
        self::$user = ['id' => (int)$u['id'], 'login' => $u['login'], 'name' => $u['name'], 'role' => $u['role'], 'caps' => $u['caps'] ?? null, 'phone' => $u['phone'], 'must_change_password' => !empty($u['must_change_password'])];
        Audit::log('users', (int)$u['id'], 'login', $note);
    }

    /** Неудачная попытка входа: после 5 подряд — пауза 5 минут (пароль и PIN считаются вместе). */
    public static function failed(array $u): void
    {
        usleep(400000);
        // Счёт — в самой базе: десять попыток разом считаются как десять, а не как одна (пауза — первой, пока failed ещё прежний)
        Database::pdo()->prepare('UPDATE ' . Database::table('users') . ' SET locked_until = CASE WHEN failed + 1 >= 5 THEN ? ELSE locked_until END,'
            . ' failed = CASE WHEN failed + 1 >= 5 THEN 0 ELSE failed + 1 END WHERE id = ?')
            ->execute([date('Y-m-d H:i:s', time() + 300), $u['id']]);
    }

    public static function logout(): void
    {
        self::session();
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $p = session_get_cookie_params();
            setcookie(session_name(), '', ['expires' => time() - 3600, 'path' => $p['path'], 'secure' => $p['secure'], 'httponly' => true, 'samesite' => 'Lax']);
        }
        @session_destroy();
        self::$user = null;
    }

    /** Первый администратор (только пока пользователей нет; если задан APP_PASSWORD — его нужно ввести). */
    public static function setup(array $in): array
    {
        if (Licence::managed()) throw new HttpException('Администратора создаёт владелец программы',403);
        if (self::hasUsers()) throw new HttpException('Администратор уже создан — войдите', 409);
        $app = (string)Env::get('APP_PASSWORD', '');
        if ($app !== '' && !hash_equals($app, (string)($in['app_password'] ?? ''))) throw new HttpException('Неверный пароль программы (APP_PASSWORD из .env)', 403);
        $id = Users::create(['login' => $in['login'] ?? '', 'name' => $in['name'] ?? '', 'role' => 'admin', 'password' => $in['password'] ?? '']);
        self::$hasUsers = true;
        // Мастер установки: создать и перейти к входу (no_login) — иначе сразу войти
        if (!empty($in['no_login'])) return ['ok' => true, 'id' => $id];
        return self::login((string)$in['login'], (string)$in['password']);
    }

    /** Закупочные цены справочников — только с правом «cost»: обнулить поля цен во всех строках (рекурсивно). */
    public const PRICE_KEYS = ['price', 'price_m2', 'price_pcs', 'price_per_m', 'lam_price', 'price_add', 'price_src', 'labor', 'price_turn', 'price_tilt_turn', 'price_tilt',
        'price_handle', 'price_mid_lock', 'price_lock', 'price_cylinder', 'price_hinge', 'price_closer',
        'price_black', 'price_m', 'cross_price', 'price_kg'];

    public static function hidePrices(array $d): array
    {
        return self::can('cost') ? $d : self::stripPrices($d);
    }

    /** Убрать закупочные цены всегда, без оглядки на права: для ссылок клиенту и для hidePrices. */
    public static function stripPrices(array $d): array
    {
        foreach ($d as $k => $v) {
            if (is_array($v)) $d[$k] = self::stripPrices($v);
            elseif (is_string($k) && in_array($k, self::PRICE_KEYS, true)) $d[$k] = null;
        }
        return $d;
    }

    /** Себестоимость и прибыль — только с правом «cost»: обнулить в ответе. */
    public static function hideCost(array $d): array
    {
        if (self::can('cost')) return $d;
        $strip = function (array $a, array $keys) { foreach ($keys as $k) if (array_key_exists($k, $a)) $a[$k] = null; return $a; };
        if (isset($d['totals']) && is_array($d['totals'])) {
            $d['totals'] = $strip($d['totals'], ['materials', 'labor', 'cost', 'cost_m2', 'cost_total', 'markup_pct', 'markups', 'markup_avg_pct']);
            foreach ($d['totals']['breakdown'] ?? [] as $k => $b) $d['totals']['breakdown'][$k] = $strip($b, ['cost', 'cost_total']);
        }
        if (isset($d['bom']) && is_array($d['bom'])) $d['bom'] = array_map(fn($b) => $strip($b, ['price', 'cost', 'sale_factor', 'base_price']), $d['bom']);
        // В составе комплекта фурнитуры (чертёж) лежат цены деталей и замен из справочника
        if (isset($d['geometry']) && is_array($d['geometry'])) $d['geometry'] = self::stripPrices($d['geometry']);
        $d = $strip($d, ['items_cost', 'margin', 'profit', 'total_cost', 'costs_own', 'own_fix', 'own_pct', 'kit_cost']);
        return $d;
    }
}

