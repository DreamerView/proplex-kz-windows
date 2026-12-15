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
        unset($s['files']);
        return $s + ['auto' => self::offReason() === '', 'off_reason' => self::offReason(), 'can_run' => self::blockReason() === '',
            'repo' => self::repo(), 'branch' => self::branch(), 'every_min' => intdiv(self::EVERY, 60)];
    }

    /** После ответа на запрос: пора проверить — проверить и при необходимости обновиться. Ошибки не мешают работе. */
    public static function maybe(): void
    {
        if (self::offReason() !== '') return;
        if (time() - (int)(self::state()['checked_at'] ?? 0) < self::EVERY) return;
        try { self::run(false); } catch (\Throwable $e) { error_log('Updater: ' . $e->getMessage()); }
    }

    /**
     * Проверить GitHub и обновиться, если есть новый коммит ($force — поставить заново, даже если тот же).
     * @return array{updated: bool, message: string}
     */
    public static function run(bool $force): array
    {
        if (($b = self::blockReason()) !== '') throw new \RuntimeException('Обновление с GitHub здесь не делается: ' . $b);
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
                'changed' => $res['changed'], 'removed' => $res['removed'], 'files' => $res['files']];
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

    /** Последний коммит ветки — через git-протокол GitHub (без лимитов API). */
    private static function latestSha(): string
    {
        $body = self::http('https://github.com/' . self::repo() . '.git/info/refs?service=git-upload-pack');
        if (!preg_match('~([0-9a-f]{40}) refs/heads/' . preg_quote(self::branch(), '~') . '\b~', $body, $m)) {
            throw new \RuntimeException('На GitHub не найдена ветка ' . self::branch() . ' репозитория ' . self::repo());
        }
        return $m[1];
    }

    /** @return array{changed: int, removed: int, files: list<string>} */
    private static function install(string $sha, ?array $oldFiles): array
    {
        $dir = self::dir();
        $zipFile = $dir . '/pkg.zip';
        $tmp = $dir . '/new';
        self::rmTree($tmp);
        file_put_contents($zipFile, self::http('https://codeload.github.com/' . self::repo() . '/zip/' . $sha, 180));
        $zip = new \ZipArchive();
        if ($zip->open($zipFile) !== true) throw new \RuntimeException('Архив с GitHub не открылся');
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
            if (!self::kept($rel)) $files[] = $rel;
        }
        // Сначала код сервера и клиента, страница программы — последней
        usort($files, fn($a, $b) => [$a === 'index.php', $a] <=> [$b === 'index.php', $b]);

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
            if ($body === false) throw new \RuntimeException('GitHub недоступен: ' . $err);
            return (string)$body;
        }
        $ctx = stream_context_create(['http' => ['timeout' => $timeout, 'user_agent' => $ua, 'follow_location' => 1]]);
        $body = @file_get_contents($url, false, $ctx);
        if ($body === false) throw new \RuntimeException('GitHub недоступен (нет curl и не разрешены внешние адреса)');
        return $body;
    }

    private static function rmTree(string $dir): void
    {
        if (!is_dir($dir)) return;
        $it = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($dir, \FilesystemIterator::SKIP_DOTS), \RecursiveIteratorIterator::CHILD_FIRST);
        foreach ($it as $f) $f->isDir() ? @rmdir($f->getPathname()) : @unlink($f->getPathname());
        @rmdir($dir);
    }
}
