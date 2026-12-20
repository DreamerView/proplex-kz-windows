<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') exit;
use App\Calc\Workload;
use App\Env;
use App\Updater;
require dirname(__DIR__) . '/server/bootstrap.php';

function checkWork(bool $ok): void {
    if (!$ok) throw new RuntimeException('Проверка не пройдена');
}
$versions = Updater::versions("**Версия 218: пример.**\r\n- текст\r\n\n**Версия 231 — новый формат**\n\n");
checkWork(array_keys($versions) === [231,218] && $versions[218]['title'] === 'пример');
$test = 'test_' . bin2hex(random_bytes(8));
Env::set('DB_DATABASE', $test);
Env::set('CUT_SLOTS','1');
Env::set('CATALOG_TTL','15');
$builds = 0;
$build = static function () use (&$builds) { return ['v'=>++$builds, 'price'=>10.0]; };
$a = Workload::catalog($build);
checkWork(Workload::catalog($build) === $a && $builds === 1);
Workload::invalidate();
checkWork(Workload::catalog($build)['v'] === 2);
Env::set('DB_DATABASE',$test . '_other');
checkWork(Workload::catalog($build)['v'] === 3);
Env::set('DB_DATABASE',$test);
checkWork(Workload::catalog($build)['v'] === 2);
$one = Workload::slot();
checkWork(is_resource($one));
try { Workload::slot(); checkWork(false); }
catch (App\HttpException $e) { checkWork($e->status === 429 && $e->errors['cut_busy']); }
fclose($one);
fclose(Workload::slot());
Env::set('CATALOG_TTL','0');
checkWork(Workload::catalog($build)['v'] === 4);
foreach (['orders','clients','users','payments','calculations','employees'] as $table)
    checkWork(!in_array($table, App\Backup::CATALOG, true));
echo "Versions, cache, invalidation, database isolation, cutting slots and catalog exclusions OK\n";
