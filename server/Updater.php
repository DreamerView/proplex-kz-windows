<?php
declare(strict_types=1);

namespace App;

/**
 * Обновление программы с GitHub — само, без панели хостинга.
 *
 * Раз в минуту (после ответа на обычный запрос) программа узнаёт последний коммит ветки на GitHub.
 * Если он новее установленного — скачивает архив этого коммита и раскладывает файлы поверх.
 * Не трогает: .env (пароли базы), storage/ (копии, журналы), .git, настройки PHP хостинга.
 * Файлы, удалённые из репозитория, удаляются и с сервера (по списку прошлой установки).
 * Новые файлы database/migrations применятся при следующем запросе (Migrator, с копией базы перед этим).
 *
 * Работает только на рабочем сервере: APP_ENV=production и в папке нет .git (рабочая копия разработчика
 * обновляется через git). Выключить: UPDATE_AUTO=0 в .env. Репозиторий и ветка: UPDATE_REPO, UPDATE_BRANCH.
 *
 * Ручной режим (UPDATE_AUTO=0 — копии программы у других компаний, обычно с UPDATE_BRANCH=release): сама не обновляется.
 * «Проверить» (check) — какая версия на GitHub и что в ней нового (разделы «Версия N» из README); «Обновить» (apply) —
 * копия базы, копия заменяемых файлов (storage/update/prev), замена файлов, проверка запуска, обновление базы;
 * ошибка на любом шаге — файлы и база возвращаются как были. «Откатить» (rollback) — вернуть последнее обновление вручную.
 */
final class Updater
{
    private const EVERY = 60;                         // проверять не чаще, сек
    private const KEEP = ['.env', 'storage', '.git', '.github', '.osp', '.user.ini', 'php.ini', '.well-known', 'cgi-bin'];

    public static function repo(): string { return (string)Env::get('UPDATE_REPO', 'DreamerView/proplex-kz-windows'); }
    public static function branch(): string { return (string)Env::get('UPDATE_BRANCH', 'main'); }

    /** Почему обновлять с GitHub здесь нельзя ('' — можно; кнопкой — даже при UPDATE_AUTO=0). */
    public static function blockReason(): string
    {
        if (Env::get('APP_ENV') !== 'production') return 'это не рабочий сервер (APP_ENV=' . Env::get('APP_ENV') . ')';
        if (is_dir(BASE_PATH . '/.git')) return 'папка программы — рабочая копия git: обновляется через git pull';
        if (!class_exists(\ZipArchive::class)) return 'на хостинге нет расширения PHP zip';
        return '';
    }

    /** Почему автообновление выключено ('' — включено). */
    public static function offReason(): string
    {
        if (($b = self::blockReason()) !== '') return $b;
        if ((string)Env::get('UPDATE_AUTO', '1') === '0') return 'выключено в .env (UPDATE_AUTO=0)';
        return '';
    }

    private static function dir(): string
    {
        $d = BASE_PATH . '/storage/update';
        if (!is_dir($d)) @mkdir($d, 0775, true);
        return $d;
    }

    public static function state(): array
    {
        $f = self::dir() . '/state.json';
        $s = is_file($f) ? json_decode((string)file_get_contents($f), true) : null;
        return is_array($s) ? $s : [];
    }

    private static function save(array $s): void
    {
        file_put_contents(self::dir() . '/state.json', json_encode($s, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
    }

    /** Для страницы «Обновления и копии». */
    public static function status(): array
    {
        $s = self::state();
        if (!empty($s['files']) && is_array($s['files'])) {
            $bytes = $count = 0;
            foreach ($s['files'] as $rel) {
                if (!is_string($rel) || str_contains($rel,'..')) continue;
                $path = BASE_PATH.'/'.$rel;
                if (is_file($path) && !is_link($path)) {
                    $bytes += (int)@filesize($path);
                    $count++;
                }
            }
            $s['app_bytes'] = $bytes;
            $s['file_count'] = $count;
        }
        unset($s['files']);
        // Ручной режим: установленная версия (по README), последнее обновление, которое можно откатить
        $undo = self::snapshotToUndo();
        $m = $undo ? self::manifest($undo) : null;
        $s['installed'] = self::localVersion();
        $s['rollback'] = $m ? ['from' => $m['from']['label'] ?? $m['from']['version'] ?? null, 'to' => $m['to']['label'] ?? $m['to']['version'] ?? null, 'at' => $m['at'] ?? null,
            'db_backup' => $m['db_backup'] ?? null, 'status' => $m['status'] ?? null] : null;
        // Хранилище, ветка и коммит — только владельцу программы (панель копий): фирмам и пробным установкам они не показываются
        $tech = Control::owner();
        if (!$tech) {
            unset($s['sha']);
            if (is_array($s['available'] ?? null)) unset($s['available']['sha']);
            foreach (['error', 'last'] as $k) {
                $t = is_array($s[$k] ?? null) ? (string)($s[$k]['message'] ?? '') : (string)($s[$k] ?? '');
                if (($plain = self::plain($t)) === $t) continue;
                if (is_array($s[$k])) $s[$k]['message'] = $plain; else $s[$k] = $plain;
            }
        }
        return $s + ['auto' => self::offReason() === '', 'off_reason' => self::offReason(), 'can_run' => self::blockReason() === '',
            'manual' => self::manual(), 'tech' => $tech, 'repo' => $tech ? self::repo() : null, 'branch' => $tech ? self::branch() : null,
            'link' => $tech && !empty($s['sha']) ? 'https://github.com/' . self::repo() . '/commit/' . $s['sha'] : null,
            'every_min' => intdiv(self::EVERY, 60)];
    }

    /** Текст ошибки для показа: хранилище, ветка и коммит — только владельцу программы. */
    public static function plain(string $text): string
    {
        return Control::owner() || stripos($text, 'github') === false ? $text
            : 'Обновление не удалось: сервер обновлений не ответил или архив повреждён. Сообщите поставщику программы';
    }

    /** После ответа на запрос: пора проверить — проверить и при необходимости обновиться. Ошибки не мешают работе. */
    public static function maybe(): void
    {
        if (Licence::managed() || self::offReason() !== '') return;
        if (time() - (int)(self::state()['checked_at'] ?? 0) < self::EVERY) return;
        try { self::run(false); } catch (\Throwable $e) { error_log('Updater: ' . $e->getMessage()); }
    }

    /**
     * Проверить GitHub и обновиться, если есть новый коммит ($force — поставить заново, даже если тот же).
     * @return array{updated: bool, message: string}
     */
    public static function run(bool $force): array
    {
        if (($b = self::blockReason()) !== '') throw new \RuntimeException('Обновление здесь не делается: ' . $b);
        $lock = fopen(self::dir() . '/lock', 'c');
        if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) return ['updated' => false, 'message' => 'Обновление уже идёт'];
        @set_time_limit(300);
        ignore_user_abort(true);
        $s = self::state();
        $s['checked_at'] = time();
        self::save($s);
        try {
            $sha = self::latestSha();
            if (!$force && $sha === ($s['sha'] ?? '')) {
                $s['error'] = null;
                self::save($s);
                return ['updated' => false, 'message' => 'Установлена последняя версия'];
            }
            $res = self::install($sha, $s['files'] ?? null);
            $s = ['sha' => $sha, 'deployed_at' => time(), 'checked_at' => time(), 'error' => null,
                'changed' => $res['changed'], 'removed' => $res['removed'], 'files' => $res['files']] + self::localVersion();
            self::save($s);
            if (function_exists('opcache_reset')) @opcache_reset();
            return ['updated' => true, 'message' => 'Обновлено до ' . substr($sha, 0, 7) . ': изменено файлов ' . $res['changed'] . ($res['removed'] ? ', удалено ' . $res['removed'] : '')];
        } catch (\Throwable $e) {
            $s['error'] = $e->getMessage();
            self::save($s);
            throw $e;
        } finally {
            flock($lock, LOCK_UN);
            fclose($lock);
        }
    }

    /** Последний коммит ветки — через git-протокол GitHub (без лимитов API). Имя ветки — целиком (release, а не release-x). */
    private static function latestSha(): string
    {
        $body = self::http('https://github.com/' . self::repo() . '.git/info/refs?service=git-upload-pack');
        if (!preg_match('~([0-9a-f]{40}) refs/heads/' . preg_quote(self::branch(), '~') . '(?=[\x00\s])~', $body, $m)) {
            throw new \RuntimeException('На GitHub не найдена ветка ' . self::branch() . ' репозитория ' . self::repo());
        }
        return $m[1];
    }

    /** @return array{changed: int, removed: int, files: list<string>} */
    private static function install(string $sha, ?array $oldFiles): array
    {
        [$src, $files] = self::package($sha);
        $tmp = self::dir() . '/new';

        // Пока файлы раскладываются, API отвечает 503 (метка storage/.updating, api/index.php) —
        // чтобы запросы не выполнили смесь старого и нового кода. Метка старше 2 минут не действует (процесс оборвался).
        $flag = BASE_PATH . '/storage/.updating';
        @file_put_contents($flag, date('c') . ' ' . $sha . "\n");
        try {
            $changed = 0;
            foreach ($files as $rel) {
                $from = $src . '/' . $rel;
                $to = BASE_PATH . '/' . $rel;
                if (is_file($to) && filesize($to) === filesize($from) && md5_file($to) === md5_file($from)) continue;
                if (!is_dir(dirname($to)) && !@mkdir(dirname($to), 0775, true)) throw new \RuntimeException('Нет прав создать папку ' . dirname($rel));
                $part = $to . '.upd-part';
                if (!@copy($from, $part) || !@rename($part, $to)) { @unlink($part); throw new \RuntimeException('Нет прав записать ' . $rel); }
                $changed++;
            }

            // Удалить то, что убрали из репозитория (только файлы прошлой установки)
            $removed = 0;
            if (is_array($oldFiles)) {
                foreach (array_diff($oldFiles, $files) as $rel) {
                    if (self::kept((string)$rel) || str_contains((string)$rel, '..')) continue;
                    if (is_file(BASE_PATH . '/' . $rel) && @unlink(BASE_PATH . '/' . $rel)) $removed++;
                }
            }
            // Новый код — сразу из файлов, а не из кэша OPcache (до снятия метки)
            if ($changed + $removed > 0 && function_exists('opcache_reset')) @opcache_reset();
        } finally {
            @unlink($flag);
        }
        self::rmTree($tmp);
        return ['changed' => $changed, 'removed' => $removed, 'files' => $files];
    }

    /**
     * Скачать архив коммита с GitHub и распаковать в storage/update/new.
     * → [папка программы в архиве, файлы программы (кроме KEEP): код сервера и клиента первыми, index.php — последним].
     */
    private static function package(string $sha): array
    {
        $dir = self::dir();
        $zipFile = $dir . '/pkg.zip';
        $tmp = $dir . '/new';
        self::rmTree($tmp);
        file_put_contents($zipFile, self::http('https://codeload.github.com/' . self::repo() . '/zip/' . $sha, 180));
        $zip = new \ZipArchive();
        if ($zip->open($zipFile) !== true) throw new \RuntimeException('Архив обновления не открылся');
        if (!$zip->extractTo($tmp)) { $zip->close(); throw new \RuntimeException('Архив не распаковался (место на диске?)'); }
        $zip->close();
        @unlink($zipFile);

        $roots = glob($tmp . '/*', GLOB_ONLYDIR) ?: [];
        $src = $roots[0] ?? '';
        if (count($roots) !== 1 || !is_file($src . '/index.php') || !is_file($src . '/server/bootstrap.php') || !is_file($src . '/api/index.php')) {
            self::rmTree($tmp);
            throw new \RuntimeException('В архиве нет программы — обновление отменено');
        }

        $files = [];
        $it = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($src, \FilesystemIterator::SKIP_DOTS));
        foreach ($it as $f) {
            if (!$f->isFile()) continue;
            $rel = str_replace('\\', '/', substr($f->getPathname(), strlen($src) + 1));
            if (Licence::managed() && (str_starts_with($rel,'server/Owner/') || $rel === 'bin/provision.php')) continue;
            if (!self::kept($rel)) $files[] = $rel;
        }
        // Сначала код сервера и клиента, страница программы — последней
        usort($files, fn($a, $b) => [$a === 'index.php', $a] <=> [$b === 'index.php', $b]);
        return [$src, $files];
    }

    // ----- Ручное обновление (UPDATE_AUTO=0): проверить → «что нового» → обновить с копией и откатом -----

    /** Сколько снимков заменённых файлов хранить (storage/update/prev) — для «Откатить». */
    private const SNAPSHOTS = 2;
    /** Обновление без движения дольше 15 минут — оборвалось (процесс убит): его можно откатить. */
    private const STALE = 900;
    /** Шаги обновления — для страницы «Обновления и копии». */
    public const STEPS = ['download' => 'скачивание', 'backup' => 'копия базы', 'snapshot' => 'копия файлов', 'files' => 'замена файлов',
        'smoke' => 'проверка запуска', 'migrate' => 'обновление базы'];

    /** Обновлять только кнопкой «Обновить» (UPDATE_AUTO=0): с проверкой, «что нового», копией и откатом. */
    public static function manual(): bool
    {
        return (string)Env::get('UPDATE_AUTO', '1') === '0';
    }

    /**
     * Разделы README «**Версия N: заголовок.**» (также «Версия N. заголовок» и «Версия N — заголовок») с пунктами «- …»
     * (сразу под заголовком или через пустую строку) → [N => ['title' => …, 'text' => пункты]], новые первыми.
     */
    public static function versions(string $readme): array
    {
        $out = [];
        if (preg_match_all('/^\*\*Версия (\d+)(?:[:.]|[ \t]+[—–-])[ \t]+(.+?)\.?\*\*[ \t]*\r?\n(?:[ \t]*\r?\n)?((?:[ \t]*- [^\n]*(?:\n|$))*)/mu', $readme, $m, PREG_SET_ORDER)) {
            foreach ($m as $x) $out[(int)$x[1]] ??= ['title' => trim($x[2]), 'text' => rtrim(str_replace("\r", '', $x[3]))];
        }
        krsort($out, SORT_NUMERIC);
        return $out;
    }

    /**
     * Установленная версия: ['version' => N|null — номер сборки, наибольший «Версия N» в README.md программы, 'title' => …,
     * 'label' => номер версии «1.0.0.2»|null, 'date' => дата версии «ГГГГ-ММ-ДД»|null] (номер и дата — из version.json).
     */
    public static function localVersion(): array
    {
        static $memo = null;
        $sig = @filemtime(BASE_PATH . '/README.md') . ':' . @filemtime(BASE_PATH . '/version.json');
        if ($memo && $memo[0] === $sig) return $memo[1];
        $v = self::versions((string)@file_get_contents(BASE_PATH . '/README.md'));
        $n = array_key_first($v);
        $out = ['version' => $n, 'title' => $n === null ? null : $v[$n]['title']] + self::release((string)@file_get_contents(BASE_PATH . '/version.json'), $n);
        $memo = [$sig, $out];
        return $out;
    }

    /**
     * Номер версии и её дата из файла version.json пакета: {"version": "1.0.0.2", "build": 248, "date": "2026-12-24"}.
     * Файл поднимают вместе с новой записью «Версия N» в README. Забыли (сборка в README новее, чем в файле) —
     * последнее число номера растёт вместе со сборкой, дата неизвестна. Файла нет (старый пакет) — номера и даты нет.
     * @return array{label: ?string, date: ?string}
     */
    public static function release(string $json, ?int $build): array
    {
        $j = json_decode($json, true);
        if (!is_array($j) || !preg_match('/^\d{1,4}(\.\d{1,6}){1,3}$/D', (string)($j['version'] ?? ''))) return ['label' => null, 'date' => null];
        $label = (string)$j['version'];
        $date = preg_match('/^\d{4}-\d\d-\d\d$/D', (string)($j['date'] ?? '')) ? (string)$j['date'] : null;
        $jb = (int)($j['build'] ?? 0);
        if ($build !== null && $jb > 0 && $build > $jb) {
            $p = explode('.', $label);
            $p[count($p) - 1] = (string)((int)$p[count($p) - 1] + $build - $jb);
            $label = implode('.', $p);
            $date = null;
        }
        return ['label' => $label, 'date' => $date];
    }

    /** Версия словами: «V 1.0.0.2 от 24.12.2026»; номера нет (старый пакет) — «сборка 247»; ничего нет — первые знаки коммита. */
    public static function name(array $v): string
    {
        if (!empty($v['label'])) {
            $d = !empty($v['date']) && ($t = strtotime((string)$v['date'])) ? ' от ' . date('d.m.Y', $t) : '';
            return 'V ' . $v['label'] . $d;
        }
        if (!empty($v['version'])) return 'сборка ' . $v['version'];
        return !empty($v['sha']) ? substr((string)$v['sha'], 0, 7) : 'без номера';
    }

    /**
     * Что нового в версии $sha по сравнению с установленной: разделы «Версия N» её README, которых нет здесь
     * (как в check(), но для версии, которую разрешил владелец программы). Запоминается в storage/update/news-….json.
     * GitHub недоступен — пустой список: обновить можно и без описания.
     */
    public static function news(string $sha): array
    {
        if (!preg_match('/^[0-9a-f]{40}$/D', $sha)) return [];
        $local = self::versions((string)@file_get_contents(BASE_PATH . '/README.md'));
        $f = self::dir() . '/news-' . substr($sha, 0, 12) . '.json';
        $c = is_file($f) ? json_decode((string)file_get_contents($f), true) : null;
        if (!is_array($c) || ($c['from'] ?? null) !== array_key_first($local)) {
            try {
                $remote = self::versions(self::http('https://raw.githubusercontent.com/' . self::repo() . '/' . $sha . '/README.md', 20));
            } catch (\Throwable) {
                return [];
            }
            $news = [];
            foreach ($remote as $k => $x) if (!isset($local[$k])) $news[] = ['version' => $k] + $x;
            $c = ['from' => array_key_first($local), 'news' => array_slice($news, 0, 30)];
            foreach (glob(self::dir() . '/news-*.json') ?: [] as $old) @unlink($old);
            @file_put_contents($f, json_encode($c, JSON_UNESCAPED_UNICODE), LOCK_EX);
        }
        return is_array($c['news'] ?? null) ? $c['news'] : [];
    }

    /** Ветку на GitHub отодвинули назад: «обновление» поставило бы старый код на новую базу. '' — не назад. */
    private static function downgrade(?int $from, ?int $to): string
    {
        if ($from === null || $to === null || $to >= $from) return '';
        // Копия фирмы: откуда берётся версия — не её дело (название хранилища ей не показывается)
        return Licence::managed() ? "разрешённая версия $to — старее установленной $from; обновление не нужно"
            : 'на GitHub (ветка ' . self::branch() . ") версия $to — старее установленной $from; обновление не нужно";
    }

    /**
     * Только проверить (кнопка «Проверить обновления»): последний коммит ветки и что нового —
     * разделы «Версия N» README той версии, которых нет в установленном README. Программу не меняет.
     */
    public static function check(): array
    {
        $lock = self::lock();
        if (!$lock) throw new \RuntimeException('Идёт обновление — проверьте позже');
        try {
            $s = self::state();
            $local = self::versions((string)@file_get_contents(BASE_PATH . '/README.md'));
            $n = array_key_first($local);
            $installed = ['sha' => $s['sha'] ?? null, 'deployed_at' => $s['deployed_at'] ?? null] + self::localVersion();
            $sha = self::latestSha();
            $available = null;
            $news = [];
            if ($sha !== ($s['sha'] ?? '')) {
                $remote = self::versions(self::http('https://raw.githubusercontent.com/' . self::repo() . '/' . $sha . '/README.md', 30));
                $v = array_key_first($remote);
                foreach ($remote as $k => $x) if (!isset($local[$k])) $news[] = ['version' => $k] + $x;
                $rel = ['label' => null, 'date' => null];
                try {
                    $rel = self::release(self::http('https://raw.githubusercontent.com/' . self::repo() . '/' . $sha . '/version.json', 15), $v);
                } catch (\Throwable) {
                    // в той версии файла ещё нет или GitHub не ответил — без номера
                }
                $available = ['sha' => $sha, 'version' => $v, 'title' => $v === null ? null : $remote[$v]['title'], 'date' => self::commitDate($sha),
                    'label' => $rel['label'], 'released' => $rel['date']];
            }
            unset($s['progress']);
            $s['checked_at'] = time();
            $s['available'] = $available ? $available + ['news' => $news] : null;
            self::save($s);
        } finally {
            self::unlock($lock);
        }
        $reason = self::blockReason();
        if ($reason === '' && $available) $reason = self::downgrade($installed['version'], $available['version']);
        return ['installed' => $installed, 'available' => $available, 'news' => $news, 'auto' => self::offReason() === '', 'manual' => self::manual(),
            'branch' => self::branch(), 'can_run' => self::blockReason() === '', 'reason' => $reason];
    }

    /** Дата коммита (API GitHub без ключа — 60 запросов в час; не ответил — без даты). */
    private static function commitDate(string $sha): ?string
    {
        try {
            $j = json_decode(self::http('https://api.github.com/repos/' . self::repo() . '/commits/' . $sha, 10), true);
            $d = $j['commit']['committer']['date'] ?? null;
            return is_string($d) && ($t = strtotime($d)) ? date('Y-m-d H:i', $t) : null;
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * Обновить вручную (кнопка «Обновить» при UPDATE_AUTO=0): последний коммит ветки, с защитой.
     * Шаги: скачать и проверить архив → копия базы (before_update_…) → копия заменяемых и удаляемых файлов
     * (storage/update/prev/…, со списком) → замена файлов → проверка запуска (/api/health) → обновление базы (Migrator).
     * Ошибка на любом шаге — файлы возвращаются из снимка, база (если её успели менять) — из копии;
     * исключение «Обновление не установлено, всё возвращено как было: причина».
     * С копии базы и до конца программа отвечает «Идёт обновление» (метка storage/.updating) — данные в копии последние.
     * @return array{updated: bool, message: string}
     */
    public static function apply(?string $target = null): array
    {
        if (($b = self::blockReason()) !== '') throw new \RuntimeException('Обновление здесь не делается: ' . $b);
        $lock = self::lock();
        if (!$lock) return ['updated' => false, 'message' => 'Обновление уже идёт'];
        @set_time_limit(900);
        ignore_user_abort(true);
        $s = self::state();
        unset($s['progress']);
        $step = '';
        $snap = null;
        $db = null;
        $journal = null;
        try {
            if ($target !== null && (!Licence::managed() || !preg_match('/^[0-9a-f]{40}$/D',$target))) throw new \RuntimeException('Неверная версия главного сайта');
            $sha = $target ?? self::latestSha();
            if ($sha === ($s['sha'] ?? '')) {
                $s['checked_at'] = time();
                $s['available'] = null;
                $s['error'] = null;
                self::save($s);
                return ['updated' => false, 'message' => 'Установлена последняя версия'];
            }
            $from = self::localVersion() + ['sha' => $s['sha'] ?? null];
            self::step($s, $step = 'download');
            [$src, $files] = self::package($sha);
            $remote = self::versions((string)@file_get_contents($src . '/README.md'));
            $v = array_key_first($remote);
            $to = ['sha' => $sha, 'version' => $v, 'title' => $v === null ? null : $remote[$v]['title']] + self::release((string)@file_get_contents($src . '/version.json'), $v);
            if (($d = self::downgrade($from['version'], $to['version'])) !== '') throw new \RuntimeException($d);
            // Архив неполный (сбой GitHub, обрезанная загрузка) — не ставить: файлы прошлой установки, иначе — файлы программы здесь
            $base = is_array($s['files'] ?? null) ? count($s['files']) : self::countLocal();
            if ($base > 0 && count($files) < 0.8 * $base) throw new \RuntimeException('в архиве обновления слишком мало файлов (' . count($files) . " вместо $base) — похоже, он неполный");

            self::step($s, $step = 'backup');
            $journal = self::journalSig();
            $db = Backup::create('before_update_v' . (int)$from['version']);
            self::step($s, $step = 'snapshot');
            $snap = self::snapshot($s, $src, $files, $from, $to, $db);
            self::step($s, $step = 'files');
            self::copyFiles($snap, $src);
            self::step($s, $step = 'smoke');
            $note = self::smoke();
            self::step($s, $step = 'migrate');
            $mig = Migrator::ensure();

            $m = self::manifest($snap);
            $m['status'] = 'done';
            $m['migrations'] = $mig['applied'];
            self::writeManifest($snap, $m);
            $msg = 'Обновлено до версии ' . self::name($to) . ($to['label'] && $to['version'] ? ' (сборка ' . $to['version'] . ')' : '') . ': изменено файлов ' . (count($m['replaced']) + count($m['created']))
                . ($m['deleted'] ? ', удалено ' . count($m['deleted']) : '') . ($mig['applied'] ? ', база обновлена (' . count($mig['applied']) . ')' : '')
                . '. Копия базы перед обновлением — ' . $db . ($note !== '' ? " ($note)" : '');
            $date = ($s['available']['sha'] ?? '') === $sha ? ($s['available']['date'] ?? null) : null;
            self::save(['sha' => $sha, 'deployed_at' => time(), 'checked_at' => time(), 'error' => null,
                'changed' => count($m['replaced']) + count($m['created']), 'removed' => count($m['deleted']), 'files' => $files,
                'version' => $to['version'], 'title' => $to['title'], 'date' => $date, 'available' => null,
                'last' => ['ok' => true, 'message' => $msg, 'at' => time()]]);
            self::pruneSnapshots();
            return ['updated' => true, 'message' => $msg];
        } catch (\Throwable $e) {
            $why = $e->getMessage();
            $msg = 'Обновление не установлено, всё возвращено как было: ' . ($step && isset(self::STEPS[$step]) ? 'шаг «' . self::STEPS[$step] . '» — ' : '') . $why;
            if ($snap) {
                try {
                    self::touchFlag('undo');
                    self::restoreFiles($snap);
                    // Базу — из копии, если её меняли: шаг обновления базы или журнал изменился (запрос страницы «Система» успел применить)
                    if ($db && ($step === 'migrate' || self::journalSig() !== $journal)) {
                        self::touchFlag('undo');
                        Backup::restore(Backup::path($db));
                        $msg .= '. База — из копии ' . $db;
                    }
                    self::rmTree($snap);
                } catch (\Throwable $e2) {
                    $m = self::manifest($snap);
                    $m['status'] = 'broken';
                    self::writeManifest($snap, $m);
                    $msg = 'Обновление не установлено: ' . $why . '. Вернуть всё автоматически не удалось (' . $e2->getMessage()
                        . ') — нажмите «Откатить последнее обновление»' . ($db ? ' или восстановите копию базы ' . $db : '');
                }
            }
            unset($s['progress']);
            $s['error'] = $msg;
            $s['last'] = ['ok' => false, 'message' => $msg, 'at' => time()];
            self::save($s);
            error_log('Updater::apply: ' . $msg);
            throw new \RuntimeException($msg, 0, $e);
        } finally {
            @unlink(self::flag());
            self::rmTree(self::dir() . '/new');
            self::unlock($lock);
        }
    }

    /**
     * Откатить последнее ручное обновление: файлы — из снимка, база — из копии перед обновлением
     * (данные, внесённые после обновления, пропадут; перед загрузкой копии Backup::restore сохраняет текущие в before_restore_…).
     * @return array{message: string, backup: ?string}
     */
    public static function rollback(): array
    {
        if (($b = self::blockReason()) !== '') throw new \RuntimeException('Откат здесь не делается: ' . $b);
        $lock = self::lock();
        if (!$lock) throw new \RuntimeException('Идёт обновление — откат возможен после него');
        @set_time_limit(900);
        ignore_user_abort(true);
        $dir = self::snapshotToUndo();
        if (!$dir) {
            self::unlock($lock);
            throw new \RuntimeException('Нет обновления, которое можно откатить');
        }
        try {
            $m = self::manifest($dir);
            $dbPath = !empty($m['db_backup']) ? Backup::path((string)$m['db_backup']) : null; // копии нет — откат не начинать
            self::touchFlag('rollback');
            self::restoreFiles($dir);
            $rep = null;
            if ($dbPath) {
                self::touchFlag('rollback');
                $rep = Backup::restore($dbPath);
            }
            $msg = 'Возвращена версия ' . self::name(is_array($m['from'] ?? null) ? $m['from'] : []) . ' (была ' . self::name(is_array($m['to'] ?? null) ? $m['to'] : []) . ')'
                . ($dbPath ? '; база — из копии ' . $m['db_backup'] : '') . (!empty($rep['backup']) ? '; данные на момент отката — в копии ' . $rep['backup'] : '');
            $prev = is_array($m['state'] ?? null) ? $m['state'] : [];
            self::save(array_merge($prev, ['checked_at' => time(), 'error' => null, 'available' => null,
                'last' => ['ok' => true, 'message' => $msg, 'at' => time(), 'rollback' => true]]));
            self::rmTree($dir);
            return ['message' => $msg, 'backup' => $rep['backup'] ?? null];
        } catch (\Throwable $e) {
            if ($dir && is_file($dir . '/manifest.json')) {
                $m = self::manifest($dir);
                $m['status'] = 'broken'; // повторить откат можно снова
                self::writeManifest($dir, $m);
            }
            $s = self::state();
            $s['error'] = 'Откат не удался: ' . $e->getMessage();
            self::save($s);
            throw new \RuntimeException('Откат не удался: ' . $e->getMessage(), 0, $e);
        } finally {
            @unlink(self::flag());
            self::unlock($lock);
        }
    }

    /** Снимок файлов: что заменится, появится, удалится; копии заменяемых и удаляемых — до замены. → папка снимка. */
    private static function snapshot(array $s, string $src, array $files, array $from, array $to, string $db): string
    {
        $dir = self::dir() . '/prev/' . date('Ymd_His') . '_' . substr((string)($s['sha'] ?? '') ?: 'none', 0, 7);
        $replaced = $created = $deleted = [];
        foreach ($files as $rel) {
            $t = BASE_PATH . '/' . $rel;
            if (!is_file($t)) $created[] = $rel;
            elseif (!self::same($t, $src . '/' . $rel)) $replaced[] = $rel;
        }
        if (is_array($s['files'] ?? null)) {
            foreach (array_diff($s['files'], $files) as $rel) {
                $rel = (string)$rel;
                if (!self::kept($rel) && !str_contains($rel, '..') && is_file(BASE_PATH . '/' . $rel)) $deleted[] = $rel;
            }
        }
        $prev = $s;
        unset($prev['progress'], $prev['available'], $prev['last']);
        try {
            foreach ([...$replaced, ...$deleted] as $rel) {
                $c = $dir . '/files/' . $rel;
                if ((!is_dir(dirname($c)) && !@mkdir(dirname($c), 0775, true)) || !@copy(BASE_PATH . '/' . $rel, $c)) {
                    throw new \RuntimeException('не удалось сохранить копию файла ' . $rel . ' (место на диске?)');
                }
            }
            self::writeManifest($dir, ['status' => 'running', 'at' => time(), 'from' => $from, 'to' => $to, 'db_backup' => $db,
                'replaced' => $replaced, 'created' => $created, 'deleted' => $deleted, 'state' => $prev]);
        } catch (\Throwable $e) {
            self::rmTree($dir); // недоделанный снимок не должен заслонять прошлый (откат прошлого обновления)
            throw $e;
        }
        return $dir;
    }

    /** Разложить новые файлы по снимку (index.php — последним) и удалить убранные из репозитория. */
    private static function copyFiles(string $dir, string $src): void
    {
        $m = self::manifest($dir);
        $todo = [...$m['replaced'], ...$m['created']];
        usort($todo, fn($a, $b) => [$a === 'index.php', $a] <=> [$b === 'index.php', $b]);
        foreach ($todo as $rel) self::put($src . '/' . $rel, BASE_PATH . '/' . $rel, $rel);
        foreach ($m['deleted'] as $rel) {
            if (is_file(BASE_PATH . '/' . $rel) && !@unlink(BASE_PATH . '/' . $rel)) throw new \RuntimeException('нет прав удалить ' . $rel);
        }
        if (function_exists('opcache_reset')) @opcache_reset();
    }

    /** Вернуть файлы из снимка: заменённые и удалённые — копиями, новые — удалить (и опустевшие папки). */
    private static function restoreFiles(string $dir): void
    {
        $m = self::manifest($dir);
        $err = [];
        foreach ([...($m['replaced'] ?? []), ...($m['deleted'] ?? [])] as $rel) {
            $c = $dir . '/files/' . $rel;
            $t = BASE_PATH . '/' . $rel;
            if (is_file($t) && self::same($t, $c)) continue; // не успели заменить
            try { self::put($c, $t, $rel); } catch (\Throwable) { $err[] = $rel; }
        }
        foreach ($m['created'] ?? [] as $rel) {
            $t = BASE_PATH . '/' . $rel;
            if (is_file($t) && !@unlink($t)) { $err[] = $rel; continue; }
            for ($d = dirname($t); strlen($d) > strlen(BASE_PATH) && @rmdir($d); $d = dirname($d));
        }
        if (function_exists('opcache_reset')) @opcache_reset();
        if ($err) throw new \RuntimeException('не удалось вернуть файлы: ' . implode(', ', array_slice($err, 0, 5)) . (count($err) > 5 ? ' и ещё ' . (count($err) - 5) : ''));
    }

    /** Записать файл целиком (через .upd-part и переименование). */
    private static function put(string $from, string $to, string $rel): void
    {
        if (!is_dir(dirname($to)) && !@mkdir(dirname($to), 0775, true)) throw new \RuntimeException('нет прав создать папку ' . dirname($rel));
        $part = $to . '.upd-part';
        if (!@copy($from, $part) || !@rename($part, $to)) { @unlink($part); throw new \RuntimeException('нет прав записать ' . $rel); }
    }

    private static function same(string $a, string $b): bool
    {
        return is_file($a) && is_file($b) && filesize($a) === filesize($b) && md5_file($a) === md5_file($b);
    }

    /**
     * Новая версия запускается? Запрос к своему /api/health — это новый процесс PHP с новыми файлами.
     * Ошибка 500 (или текст фатальной ошибки PHP) — исключение; сайт недоступен отсюда (нет APP_URL, DNS) — '' с заметкой.
     */
    private static function smoke(): string
    {
        $url = rtrim((string)Env::get('APP_URL', ''), '/');
        if ($url === '' || !function_exists('curl_init')) return 'проверка запуска пропущена: нет APP_URL';
        $ch = curl_init($url . '/api/health?u=' . time());
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 30, CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_USERAGENT => 'proplex-windows-updater', CURLOPT_FOLLOWLOCATION => true]);
        if (PHP_OS_FAMILY === 'Windows' && defined('CURLSSLOPT_NATIVE_CA')) curl_setopt($ch, CURLOPT_SSL_OPTIONS, CURLSSLOPT_NATIVE_CA);
        $body = curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        curl_close($ch);
        if ($body === false || $code === 0) return 'проверка запуска пропущена: сайт не открылся по APP_URL';
        $j = json_decode((string)$body, true);
        if ($code === 500 || (!is_array($j) && preg_match('/(Parse|Fatal) error/i', (string)$body))) {
            throw new \RuntimeException('новая версия не запускается (/api/health: ' . ($code === 500 ? 'ошибка 500' : 'ошибка PHP в ответе') . ')');
        }
        return is_array($j) && array_key_exists('app', $j) ? '' : 'проверка запуска: /api/health ответил ' . $code;
    }

    /** Отпечаток журнала обновлений базы — менялась ли база во время обновления. */
    private static function journalSig(): string
    {
        try {
            return md5(implode('|', Database::pdo()->query('SELECT name FROM ' . Database::table('schema_migrations') . ' ORDER BY name')->fetchAll(\PDO::FETCH_COLUMN)));
        } catch (\Throwable) {
            return '';
        }
    }

    /** Файлов программы здесь (без KEEP) — для проверки полноты архива, когда списка прошлой установки нет. */
    private static function countLocal(): int
    {
        $n = 0;
        foreach (scandir(BASE_PATH) ?: [] as $e) {
            if ($e === '.' || $e === '..' || self::kept($e)) continue;
            $p = BASE_PATH . '/' . $e;
            if (is_file($p)) { $n++; continue; }
            if (!is_dir($p)) continue;
            foreach (new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($p, \FilesystemIterator::SKIP_DOTS)) as $f) if ($f->isFile()) $n++;
        }
        return $n;
    }

    /** Отметить шаг (страница видит его в status) и продлить метку «идёт обновление» (кроме скачивания — сайт ещё работает). */
    private static function step(array &$s, string $step): void
    {
        $s['progress'] = ['step' => $step, 'at' => time()];
        self::save($s);
        if ($step !== 'download') self::touchFlag($step);
    }

    private static function flag(): string
    {
        return BASE_PATH . '/storage/.updating';
    }

    private static function touchFlag(string $what): void
    {
        @file_put_contents(self::flag(), date('c') . ' ' . $what . "\n");
    }

    /** Снимки, новые первыми. */
    private static function snapshots(): array
    {
        $list = glob(self::dir() . '/prev/*', GLOB_ONLYDIR) ?: [];
        rsort($list, SORT_STRING);
        return $list;
    }

    private static function manifest(string $dir): array
    {
        $m = is_file($dir . '/manifest.json') ? json_decode((string)file_get_contents($dir . '/manifest.json'), true) : null;
        return is_array($m) ? $m : [];
    }

    private static function writeManifest(string $dir, array $m): void
    {
        if (!is_dir($dir) && !@mkdir($dir, 0775, true)) throw new \RuntimeException('нет прав создать папку storage/update/prev');
        if (@file_put_contents($dir . '/manifest.json', json_encode($m, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX) === false) {
            throw new \RuntimeException('не удалось записать storage/update/prev (место на диске?)');
        }
    }

    /**
     * Последнее обновление, которое можно откатить (папка снимка) или null: только самый новый снимок —
     * завершённый, если программа сейчас той версии; неудачно возвращённый (broken); оборвавшийся (running без движения 15 минут).
     */
    private static function snapshotToUndo(): ?string
    {
        try {
            $dir = self::snapshots()[0] ?? null;
            if (!$dir) return null;
            $m = self::manifest($dir);
            $st = $m['status'] ?? '';
            if ($st === 'done') return ($m['to']['sha'] ?? null) === (self::state()['sha'] ?? null) ? $dir : null;
            if ($st === 'broken') return $dir;
            if ($st === 'running' && (int)@filemtime($dir . '/manifest.json') < time() - self::STALE) return $dir;
        } catch (\Throwable) {
        }
        return null;
    }

    /** Хранить SNAPSHOTS последних снимков. */
    private static function pruneSnapshots(): void
    {
        foreach (array_slice(self::snapshots(), self::SNAPSHOTS) as $d) self::rmTree($d);
    }

    /** Замок обновления (тот же, что у автообновления) или null — уже идёт. */
    private static function lock()
    {
        $h = @fopen(self::dir() . '/lock', 'c');
        if (!$h) return null;
        if (!flock($h, LOCK_EX | LOCK_NB)) { fclose($h); return null; }
        return $h;
    }

    private static function unlock($h): void
    {
        flock($h, LOCK_UN);
        fclose($h);
    }

    private static function kept(string $rel): bool
    {
        return in_array(explode('/', $rel, 2)[0], self::KEEP, true);
    }

    private static function http(string $url, int $timeout = 20): string
    {
        $ua = 'proplex-windows-updater';
        if (function_exists('curl_init')) {
            $ch = curl_init($url);
            curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_TIMEOUT => $timeout,
                CURLOPT_CONNECTTIMEOUT => 10, CURLOPT_USERAGENT => $ua, CURLOPT_FAILONERROR => true]);
            // Windows: сертификаты из системного хранилища (на Linux-хостинге — свои, ничего не нужно)
            if (PHP_OS_FAMILY === 'Windows' && defined('CURLSSLOPT_NATIVE_CA')) curl_setopt($ch, CURLOPT_SSL_OPTIONS, CURLSSLOPT_NATIVE_CA);
            $body = curl_exec($ch);
            $err = curl_error($ch);
            curl_close($ch);
            if ($body === false) throw new \RuntimeException(self::offline($err));
            return (string)$body;
        }
        $ctx = stream_context_create(['http' => ['timeout' => $timeout, 'user_agent' => $ua, 'follow_location' => 1]]);
        $body = @file_get_contents($url, false, $ctx);
        if ($body === false) throw new \RuntimeException(self::offline('нет curl и не разрешены внешние адреса'));
        return $body;
    }

    /** Сервер с обновлениями не ответил. Копии фирмы — без названия хранилища и адресов: подробности — в журнале ошибок PHP. */
    private static function offline(string $why): string
    {
        if (!Licence::managed()) return 'GitHub недоступен: ' . $why;
        error_log('Updater: ' . $why);
        return 'Сервер обновлений не ответил — попробуйте позже';
    }

    private static function rmTree(string $dir): void
    {
        if (!is_dir($dir)) return;
        $it = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($dir, \FilesystemIterator::SKIP_DOTS), \RecursiveIteratorIterator::CHILD_FIRST);
        foreach ($it as $f) $f->isDir() ? @rmdir($f->getPathname()) : @unlink($f->getPathname());
        @rmdir($dir);
    }
}
