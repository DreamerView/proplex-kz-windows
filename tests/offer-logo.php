<?php
declare(strict_types=1);

// Isolated smoke test for the shared proposal header. No live credentials or files.
namespace App {
    final class Licence {
        public static function data(): array { return ['firm'=>'Internal licence name']; }
    }
    final class Database {
        public static \PDO $db;
        public static function pdo(): \PDO { return self::$db; }
        public static function table(string $name): string { return $name; }
    }
    final class Request { public array $query = []; }
}
namespace App\Controllers {
    final class ObjectController { public static function texts(): array { return []; } }
}
namespace {
    use App\Controllers\CrmController;
    use App\Database;

    if (PHP_SAPI !== 'cli') exit;
    require __DIR__.'/../server/Controllers/SystemController.php';
    require __DIR__.'/../server/Controllers/CrmController.php';
    define('BASE_PATH', __DIR__.'/kp-test-'.bin2hex(random_bytes(8)));
    Database::$db = new PDO('sqlite::memory:');
    Database::$db->exec("CREATE TABLE settings (skey TEXT, value TEXT, grp TEXT)");
    Database::$db->exec("INSERT INTO settings VALUES ('company_name','Offer Ltd','company')");
    $dir = BASE_PATH.'/storage';
    $file = $dir.'/identity.json';
    if (!mkdir($dir, 0700, true)) throw new RuntimeException('Failed to create temporary test directory');
    try {
        $png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
        foreach ([null, $png, '', 'https://example.invalid/logo.png'] as $logo) {
            if ($logo !== null) file_put_contents($file, json_encode(['name'=>'Menu only', 'logo'=>$logo]));
            $company = CrmController::kpDraft(new App\Request())['data']['company'];
            if ($company !== ['company_name'=>'Offer Ltd', 'company_logo'=>$logo === $png ? $png : '']) {
                throw new RuntimeException('Wrong company identity in offer header');
            }
        }
        echo "Offer header OK: missing, saved, cleared and unsupported logos\n";
    } finally {
        if (is_file($file)) unlink($file);
        rmdir($dir);
        rmdir(BASE_PATH);
    }
}
