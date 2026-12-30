<?php
declare(strict_types=1);

use App\Controllers\CrmController;
use App\Database;
use App\Env;

require_once __DIR__ . '/../server/Env.php';
require_once __DIR__ . '/../server/Database.php';
require_once __DIR__ . '/../server/Controllers/CrmController.php';

function checkTotal(float $actual, float $expected): void {
    if (abs($actual - $expected) > 0.001) throw new RuntimeException("$actual instead of $expected");
}

$total = new ReflectionMethod(CrmController::class, 'withTotals');
$base = ['status'=>'new', 'paid'=>0, 'discount_pct'=>0, 'extra_price'=>0, 'items_cost'=>0, 'tax_pct'=>0];
$rows = [
    [['items_sum'=>81102], 81102],
    [['items_sum'=>81102, 'round_100'=>1], 81100],
    [['items_sum'=>81149.99, 'round_100'=>1], 81100],
    [['items_sum'=>81150, 'round_100'=>1], 81200],
    [['items_sum'=>0, 'round_100'=>1], 0],
    [['items_sum'=>49.99, 'round_100'=>1], 49.99],
    [['items_sum'=>243306, 'round_100'=>1, 'discount_pct'=>10, 'extra_price'=>1500, 'bill_fix'=>1000, 'paid'=>12500], 221500],
    [['items_sum'=>100010, 'round_100'=>1, 'discount_pct'=>10, 'extra_price'=>2000, 'bill_fix'=>500, 'bill_pct'=>5, 'paid'=>97100], 97100],
    [['items_sum'=>81102, 'paid'=>81102], 81102],
];

$db = new PDO('sqlite::memory:');
Env::set('DB_PREFIX','pw_');
(new ReflectionProperty(Database::class,'pdo'))->setValue(null, $db);
$db->exec("CREATE TABLE pw_orders(id int,client_id int,discount_pct numeric,extra_price numeric,status text,dealer_id int,sent_at text,change_state text);
CREATE TABLE pw_calculations(order_id int,total_price numeric);
CREATE TABLE pw_payments(order_id int,amount numeric);
CREATE TABLE pw_order_costs(order_id int,price numeric,qty int,pct numeric,billable int);
INSERT INTO pw_orders VALUES(1,1,0,0,'new',NULL,NULL,NULL);");
$db->exec(file_get_contents(__DIR__.'/../database/migrations/395_order_rounding.sql'));
foreach ($rows as $idx=>[$data, $expected]) {
    $o = $data + $base;
    $order = $total->invoke(null, $o);
    checkTotal($order['total'], $expected);
    checkTotal($order['debt'], $expected - $o['paid']);
    checkTotal($o['items_sum'] - $order['discount'] + $o['extra_price'] + $order['costs_bill'] + $order['rounding'], $expected);
    $id = $idx + 1;
    if ($idx) $db->prepare("INSERT INTO pw_orders VALUES(?,?,?,?,'new',NULL,NULL,NULL,?)")->execute([$id,$id,$o['discount_pct'],$o['extra_price'],$o['round_100'] ?? 0]);
    $db->prepare('INSERT INTO pw_calculations VALUES(?,?)')->execute([$id, $o['items_sum']]);
    $db->prepare('INSERT INTO pw_payments VALUES(?,?)')->execute([$id,$o['paid']]);
    $db->prepare('INSERT INTO pw_order_costs VALUES(?,?,1,NULL,1),(?,0,1,?,1)')->execute([$id,$o['bill_fix'] ?? 0,$id,$o['bill_pct'] ?? 0]);
    $summary = CrmController::clientSums([$id])[$id];
    checkTotal($summary['total'], $expected);
    checkTotal($summary['debt'], $order['debt']);
}
$db->exec('UPDATE pw_orders SET client_id=1 WHERE id IN (2,3)');
checkTotal(CrmController::clientSums([1])[1]['total'], 81102+81100+81100);
echo "Order totals, old orders, discount, charges, payments and CRM balances OK\n";
