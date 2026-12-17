<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Audit;
use App\HttpException;
use App\OrderArchive;
use App\Request;

/** Архив заказов в PDF (OrderArchive): включить, собрать сейчас, скачать архив или PDF одного заказа. */
final class ArchiveController
{
    public static function status(): array
    {
        return ['data' => OrderArchive::stats()];
    }

    public static function settings(Request $r): array
    {
        OrderArchive::setEnabled(!empty($r->json()['enabled']));
        return ['data' => OrderArchive::stats()];
    }

    /** Собрать изменившиеся заказы сейчас (до 15 за раз). */
    public static function run(): array
    {
        if (!OrderArchive::enabled()) throw new HttpException('Сначала включите архив', 409);
        $res = OrderArchive::tick(true);
        return $res + ['data' => OrderArchive::stats()];
    }

    /** ZIP: весь архив или ?month=ГГГГ-ММ. */
    public static function zip(Request $r): never
    {
        $month = trim((string)($r->query['month'] ?? '')) ?: null;
        $path = OrderArchive::zip($month);
        Audit::log('system', null, 'export', 'Скачан архив заказов в PDF' . ($month ? " за $month" : ''));
        try {
            header('Content-Type: application/zip');
            header('Content-Disposition: attachment; filename="arhiv-zakazov' . ($month ? '-' . $month : '') . '_' . date('Y-m-d') . '.zip"');
            header('Content-Length: ' . filesize($path));
            header('Cache-Control: no-store');
            readfile($path);
        } finally {
            @unlink($path);
        }
        exit;
    }

    /** PDF одного заказа (собирается, если ещё нет). Менеджер без «все заказы» — только свои. */
    public static function order(Request $r, array $p): never
    {
        $o = CrmController::head((int)$p['id']);
        $path = OrderArchive::file((int)$o['id']);
        header('Content-Type: application/pdf');
        header('Content-Disposition: inline; filename="zakaz-' . preg_replace('/[^\w-]+/u', '-', (string)$o['number']) . '.pdf"');
        header('Content-Length: ' . filesize($path));
        header('Cache-Control: no-store');
        readfile($path);
        exit;
    }
}
