<?php
declare(strict_types=1);

// Планировщик: php bin/backup-copy.php. Назначение — закрытый каталог на подключённом диске.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require dirname(__DIR__) . '/server/bootstrap.php';

use App\Backup;
use App\Env;

umask(0077);
$tmp = null;
try {
    $target = trim((string)Env::get('BACKUP_COPY_DIR', ''));
    $dir = $target === '' ? false : realpath($target);
    $normalize = static fn($s) => strtolower(rtrim(str_replace('\\', '/', $s), '/') . '/');
    if (!$dir || !is_dir($dir)
        || str_starts_with($normalize($dir), $normalize(realpath(BASE_PATH)))
        || !is_file($dir . '/.pw-backup-target')) {
        throw new RuntimeException('Проверьте подключение и метку закрытой папки BACKUP_COPY_DIR вне сайта');
    }
    $lock = fopen($dir . '/.pw-backup-target', 'r');
    if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) throw new RuntimeException('Каталог занят или не поддерживает блокировки');
    $src = Backup::path(Backup::export());
    $dest = $dir . '/' . gmdate('Ymd-His') . '-' . bin2hex(random_bytes(5)) . '-' . basename($src);
    $tmp = $dest . '.part';
    $digest = hash_file('sha256', $src);
    if (!$digest || !copy($src, $tmp) || hash_file('sha256', $tmp) !== $digest || !rename($tmp, $dest)) {
        throw new RuntimeException('Не удалось проверить и сохранить вторую копию');
    }
    echo basename($dest), " OK\n";
} catch (Throwable $e) {
    if ($tmp !== null) @unlink($tmp);
    fwrite(STDERR, $e->getMessage() . "\n");
    exit(1);
}
