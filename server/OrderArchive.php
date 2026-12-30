<?php
declare(strict_types=1);

namespace App;

use App\Controllers\CrmController;
use App\Controllers\ObjectController;

/**
 * Архив заказов в PDF: у каждого заказа свой PDF (шапка, клиент, изделия с чертежами, суммы, оплаты, этапы, история),
 * файлы по месяцам в storage/archive/orders/ГГГГ-ММ/. Заказ изменился — PDF пересобирается (не чаще раза в 10 минут,
 * по 15 заказов за раз, из bin/cron.php и после запросов). Удалённый заказ: его PDF остаётся в архиве.
 * Включается настройкой pdf_archive на странице «Обновления и копии» (по умолчанию выключен).
 * Весь архив или месяц скачивается одним ZIP с таблицей заказов (Excel). Открывается любым просмотрщиком PDF без программы.
 */
final class OrderArchive
{
    private const EVERY = 600;
    private const BATCH = 15;
    private const INK = [33, 37, 41];
    private const GREY = [110, 116, 122];
    private const LINE = [200, 204, 208];
    private const GLASS = [214, 232, 244];
    private const L = 15.0;
    private const R = 195.0;
    private const BOTTOM = 280.0;

    private static ?bool $on = null;

    public static function enabled(): bool
    {
        if (self::$on !== null) return self::$on;
        try {
            return self::$on = CrmController::setting('pdf_archive') === '1' && Database::hasTable('order_pdf');
        } catch (\Throwable $e) {
            return self::$on = false;
        }
    }

    public static function setEnabled(bool $on): void
    {
        Database::pdo()->prepare('INSERT INTO ' . Database::table('settings') . " (skey, value, label, grp, type, sort) VALUES ('pdf_archive', ?, "
            . "'Архив заказов в PDF (Обновления и копии)', 'internal', 'bool', 90) ON DUPLICATE KEY UPDATE value = VALUES(value)")->execute([$on ? '1' : '0']);
        self::$on = null;
        Audit::log('system', null, 'update', $on ? 'Архив заказов в PDF включён' : 'Архив заказов в PDF выключен');
    }

    public static function dir(): string
    {
        $d = BASE_PATH . '/storage/archive/orders';
        if (!is_dir($d)) @mkdir($d, 0775, true);
        return $d;
    }

    /** Сводка для «Обновления и копии» и панели копий. */
    public static function stats(): array
    {
        if (!Database::hasTable('order_pdf')) return ['enabled' => false, 'ready' => false];
        $pdo = Database::pdo();
        $t = Database::table('order_pdf');
        $r = $pdo->query("SELECT COUNT(*) n, COALESCE(SUM(bytes), 0) b, MAX(made_at) last, SUM(error IS NOT NULL) err FROM $t")->fetch();
        $months = $pdo->query("SELECT LEFT(file, 7) m, COUNT(*) n, SUM(bytes) b FROM $t WHERE file <> '' GROUP BY m ORDER BY m DESC")->fetchAll();
        return ['enabled' => self::enabled(), 'ready' => true, 'count' => (int)$r['n'], 'bytes' => (int)$r['b'], 'last' => $r['last'], 'errors' => (int)$r['err'],
            'pending' => self::enabled() ? count(self::pending(1000)) : null, 'orders' => (int)$pdo->query('SELECT COUNT(*) FROM ' . Database::table('orders'))->fetchColumn(),
            'months' => array_map(fn($m) => ['month' => $m['m'], 'count' => (int)$m['n'], 'bytes' => (int)$m['b']], $months)];
    }

    /** Отпечаток заказа: меняется, когда меняется что-то из того, что попадает в PDF. */
    private static function sigSql(): string
    {
        $t = fn($n) => Database::table($n);
        return "MD5(CONCAT_WS('|', o.updated_at, o.status,
            (SELECT CONCAT(COUNT(*), ':', IFNULL(MAX(c.updated_at), ''), ':', IFNULL(SUM(c.total_price), 0)) FROM {$t('calculations')} c WHERE c.order_id = o.id),
            (SELECT CONCAT(COUNT(*), ':', IFNULL(SUM(p.amount), 0), ':', IFNULL(MAX(p.id), 0)) FROM {$t('payments')} p WHERE p.order_id = o.id),
            (SELECT CONCAT(COUNT(*), ':', IFNULL(MAX(e.id), 0)) FROM {$t('order_events')} e WHERE e.order_id = o.id),
            (SELECT CONCAT(COUNT(*), ':', IFNULL(MAX(k.id), 0), ':', IFNULL(SUM(k.qty * k.price + IFNULL(k.pct, 0)), 0)) FROM {$t('order_costs')} k WHERE k.order_id = o.id),
            (SELECT IFNULL(MAX(a.id), 0) FROM {$t('audit')} a WHERE a.order_id = o.id)))";
    }

    /** Заказы, у которых PDF нет или устарел: [[id, sig]]. Черновики дилеров (ещё не отправлены) — не в архив. */
    public static function pending(int $limit): array
    {
        $sql = fn(string $where) => 'SELECT o.id, ' . self::sigSql() . ' AS sig, a.sig AS old FROM ' . Database::table('orders') . ' o LEFT JOIN ' . Database::table('order_pdf')
            . " a ON a.order_id = o.id $where HAVING old IS NULL OR old <> sig ORDER BY o.id LIMIT " . max(1, $limit);
        try {
            $rows = Database::pdo()->query($sql('WHERE NOT ' . CrmController::DEALER_DRAFT))->fetchAll();
        } catch (\PDOException) {
            $rows = Database::pdo()->query($sql(''))->fetchAll(); // дилеров ещё нет в базе (миграция 086 не прошла)
        }
        return array_map(fn($r) => [(int)$r['id'], $r['sig']], $rows);
    }

    /** Из bin/cron.php и после запросов: не чаще раза в 10 минут — пересобрать до 15 изменившихся заказов. */
    public static function tick(bool $force = false): array
    {
        $f = BASE_PATH . '/storage/.archive';
        if (!$force && (int)@filemtime($f) > time() - self::EVERY) return ['made' => 0]; // сначала отметка: без запроса к базе
        if (!self::enabled()) return ['made' => 0];
        @touch($f);
        @set_time_limit(300);
        $made = 0;
        $errors = [];
        foreach (self::pending(self::BATCH) as [$id, $sig]) {
            try {
                self::make($id, $sig);
                $made++;
            } catch (\Throwable $e) {
                $errors[] = "$id: " . $e->getMessage();
                Database::pdo()->prepare('INSERT INTO ' . Database::table('order_pdf') . " (order_id, sig, file, bytes, made_at, error) VALUES (?, ?, '', 0, NOW(), ?)"
                    . ' ON DUPLICATE KEY UPDATE sig = VALUES(sig), made_at = NOW(), error = VALUES(error)')->execute([$id, $sig, mb_substr($e->getMessage(), 0, 250)]);
                error_log("Архив заказа $id: " . $e->getMessage());
            }
        }
        return ['made' => $made, 'errors' => $errors];
    }

    /** Собрать и сохранить PDF заказа. */
    public static function make(int $id, ?string $sig = null): array
    {
        $o = CrmController::archiveOrder($id);
        $pdf = self::render($o);
        $month = substr((string)$o['created_at'], 0, 7) ?: date('Y-m');
        $name = $month . '/zakaz-' . preg_replace('/[^\w-]+/u', '-', (string)$o['number']) . '.pdf';
        $dir = self::dir() . '/' . $month;
        if (!is_dir($dir)) @mkdir($dir, 0775, true);
        $tmp = self::dir() . '/' . $name . '.part';
        if (file_put_contents($tmp, $pdf) === false) throw new \RuntimeException('Нет места или прав на запись в storage/archive');
        rename($tmp, self::dir() . '/' . $name);
        if ($sig === null) {
            $q = Database::pdo()->prepare('SELECT ' . self::sigSql() . ' FROM ' . Database::table('orders') . ' o WHERE o.id = ?');
            $q->execute([$id]);
            $sig = (string)$q->fetchColumn();
        }
        Database::pdo()->prepare('INSERT INTO ' . Database::table('order_pdf') . ' (order_id, sig, file, bytes, made_at, error, number) VALUES (?, ?, ?, ?, NOW(), NULL, ?)'
            . ' ON DUPLICATE KEY UPDATE sig = VALUES(sig), file = VALUES(file), bytes = VALUES(bytes), made_at = NOW(), error = NULL, number = VALUES(number)')
            ->execute([$id, $sig, $name, strlen($pdf), (string)$o['number']]);
        return ['file' => $name, 'bytes' => strlen($pdf)];
    }

    /** Путь к PDF заказа (собрать, если ещё нет). */
    public static function file(int $id): string
    {
        $q = Database::pdo()->prepare('SELECT file FROM ' . Database::table('order_pdf') . ' WHERE order_id = ?');
        $q->execute([$id]);
        $f = (string)$q->fetchColumn();
        if ($f === '' || !is_file(self::dir() . '/' . $f)) $f = self::make($id)['file'];
        return self::dir() . '/' . $f;
    }

    // ---------------------------------------------------------------- оформление ----------------------------------------------------------------

    private static function money(float $v, string $cur = '₸'): string
    {
        return number_format($v, abs($v - round($v)) > 0.004 ? 2 : 0, ',', ' ') . ' ' . $cur;
    }

    private static function date(?string $d, bool $time = false): string
    {
        if (!$d) return '—';
        $t = strtotime($d);
        return $t ? date($time ? 'd.m.Y H:i' : 'd.m.Y', $t) : (string)$d;
    }

    /** Сколько места осталось на странице; не хватает — новая страница. */
    private static function room(Pdf $p, float &$y, float $need): void
    {
        if ($y + $need <= self::BOTTOM) return;
        $p->addPage();
        $y = 20;
    }

    private static function heading(Pdf $p, float &$y, string $t): void
    {
        self::room($p, $y, 16);
        $y += 4;
        $p->font('B', 11);
        $p->text(self::L, $y, $t, 'L', self::INK);
        $y += 2;
        $p->line(self::L, $y, self::R, $y, 0.3, self::LINE);
        $y += 5;
    }

    /** Таблица: cols — [[заголовок, ширина мм, выравнивание]], rows — строки значений. */
    private static function table(Pdf $p, float &$y, array $cols, array $rows, float $size = 8.5): void
    {
        $head = function () use ($p, &$y, $cols, $size) {
            $p->font('B', $size);
            $x = self::L;
            foreach ($cols as [$t, $w, $a]) {
                $p->text($a === 'R' ? $x + $w - 1 : ($a === 'C' ? $x + $w / 2 : $x + 1), $y, $t, $a, self::GREY);
                $x += $w;
            }
            $y += 1.5;
            $p->line(self::L, $y, self::R, $y, 0.2, self::LINE);
            $y += 4;
        };
        self::room($p, $y, 14);
        $head();
        $p->font('R', $size);
        $lh = $size * 0.45;
        foreach ($rows as $row) {
            $cells = [];
            $n = 1;
            foreach ($cols as $i => [, $w]) {
                $cells[$i] = $p->wrap((string)($row[$i] ?? ''), $w - 2);
                $n = max($n, count($cells[$i]));
            }
            if ($y + $n * $lh > self::BOTTOM) { $p->addPage(); $y = 20; $head(); $p->font('R', $size); }
            $x = self::L;
            foreach ($cols as $i => [, $w, $a]) {
                foreach ($cells[$i] as $k => $line) $p->text($a === 'R' ? $x + $w - 1 : ($a === 'C' ? $x + $w / 2 : $x + 1), $y + $k * $lh, $line, $a, self::INK);
                $x += $w;
            }
            $y += $n * $lh + 1.2;
            $p->line(self::L, $y - 3.2, self::R, $y - 3.2, 0.1, [232, 234, 236]);
        }
        $y += 1;
    }

    /** PDF заказа. */
    public static function render(array $o): string
    {
        $company = (string)(CrmController::setting('company_name') ?? '');
        $p = new Pdf('Заказ № ' . $o['number']);
        $p->addPage();
        $y = 16.0;
        $p->font('B', 10);
        $p->text(self::L, $y, $company !== '' ? $company : 'Proplex Windows', 'L', self::INK);
        $p->font('R', 8);
        $p->text(self::R, $y, 'Архив заказов (PDF)', 'R', self::GREY);
        $contacts = array_filter([CrmController::setting('company_phone'), CrmController::setting('company_address')]);
        if ($contacts) $p->text(self::L, $y + 4, implode(' · ', $contacts), 'L', self::GREY);
        $y += 8;
        $p->line(self::L, $y, self::R, $y, 0.4, self::INK);
        $y += 9;
        $p->font('B', 16);
        $p->text(self::L, $y, 'Заказ № ' . $o['number'] . (!empty($o['is_object']) ? ' (объект)' : ''), 'L', self::INK);
        $p->font('R', 9);
        $p->text(self::R, $y, 'Статус: ' . ($o['status_label'] ?? $o['status']), 'R', self::INK);
        $y += 8;

        $cl = $o['client'] ?? null;
        $info = array_filter([
            ['Клиент', trim(($cl['name'] ?? '') . (!empty($cl['contact_person']) && ($cl['contact_person'] ?? '') !== ($cl['name'] ?? '') ? ', ' . $cl['contact_person'] : '')) ?: ($o['client_name'] ?? '—')],
            ['Телефон', $cl['phone'] ?? ''], ['Почта', $cl['email'] ?? ''],
            ['Адрес объекта', $o['object_address'] ?? ''], ['Менеджер', $o['manager'] ?? ''],
            ['Замер', $o['measure_date'] ? self::date($o['measure_date']) : ''], ['Монтаж', $o['install_date'] ? self::date($o['install_date']) : ''],
            ['Создан', self::date($o['created_at'], true)], ['Изменён', self::date($o['updated_at'], true)],
        ], fn($r) => trim((string)$r[1]) !== '');
        $ys = [];
        foreach (array_chunk(array_values($info), (int)ceil(count($info) / 2)) as $col => $rows) {
            $yy = $y;
            $x = self::L + $col * 92;
            foreach ($rows as [$k, $v]) {
                $p->font('R', 8);
                $p->text($x, $yy, $k, 'L', self::GREY);
                $p->font('R', 9);
                $lines = $p->wrap((string)$v, 62);
                foreach ($lines as $i => $l) $p->text($x + 26, $yy + $i * 4, $l, 'L', self::INK);
                $yy += 4.8 * count($lines);
            }
            $ys[] = $yy;
        }
        $y = max($ys ?: [$y]) + 2;

        // Изделия: чертёж и описание
        $items = $o['items'] ?? [];
        $cur = '₸';
        self::heading($p, $y, 'Изделия (' . count($items) . ')');
        foreach ($items as $i => $it) {
            $s = $it['snapshot'] ?? [];
            $cur = (string)($s['totals']['currency'] ?? $cur);
            $desc = array_values(array_filter([
                $s['description']['size'] ?? null, $s['description']['system'] ?? null, isset($s['description']['glass']) ? 'Стеклопакет: ' . $s['description']['glass'] : null,
                isset($s['description']['hardware']) ? 'Фурнитура: ' . $s['description']['hardware'] : null, isset($s['description']['color']) ? 'Цвет: ' . $s['description']['color'] : null,
                isset($s['description']['opening']) ? 'Открывание: ' . $s['description']['opening'] : null,
            ]));
            $p->font('R', 8.5);
            $lines = [];
            foreach ($desc as $d) array_push($lines, ...$p->wrap((string)$d, 118));
            $h = max(44.0, 12 + count($lines) * 4);
            self::room($p, $y, $h + 2);
            $top = $y - 3;
            $p->rect(self::L, $top, 50, $h - 4, [250, 251, 252], self::LINE, 0.2);
            if (!empty($s['geometry'])) {
                try { self::drawItem($p, $s['geometry'], self::L + 1, $top + 1, 48, $h - 6); } catch (\Throwable $e) { /* чертёж не получился — описание всё равно есть */ }
            }
            $x = self::L + 55;
            $p->font('B', 10);
            $p->text($x, $y, ($i + 1) . '. ' . $it['name'], 'L', self::INK);
            $p->font('R', 8.5);
            foreach ($lines as $k => $l) $p->text($x, $y + 5 + $k * 4, $l, 'L', self::INK);
            $q = max(1, (int)$it['quantity']);
            $p->font('B', 9);
            $p->text($x, $y + 7 + count($lines) * 4, "Количество: $q шт. · цена: " . self::money((float)$it['total_price'] / $q, $cur) . ' · сумма: ' . self::money((float)$it['total_price'], $cur), 'L', self::INK);
            $y += $h;
        }

        // Суммы
        self::heading($p, $y, 'Суммы');
        $sum = [['Изделия', self::money((float)$o['items_sum'], $cur)]];
        if ((float)$o['discount'] > 0) $sum[] = ['Скидка ' . rtrim(rtrim(number_format((float)$o['discount_pct'], 2, ',', ''), '0'), ','), '− ' . self::money((float)$o['discount'], $cur)];
        if ((float)$o['extra_price'] != 0) $sum[] = ['Дополнительно' . (!empty($o['extra_note']) ? ' (' . $o['extra_note'] . ')' : ''), self::money((float)$o['extra_price'], $cur)];
        if ((float)($o['costs_bill'] ?? 0) != 0) $sum[] = ['Расходы в цене', self::money((float)$o['costs_bill'], $cur)];
        if (!empty($o['rounding'])) $sum[] = ['Округление', self::money((float)$o['rounding'], $cur)];
        $sum[] = ['Итого', self::money((float)$o['total'], $cur)];
        $sum[] = ['Оплачено', self::money((float)$o['paid'], $cur)];
        $sum[] = ['Остаток к оплате', self::money((float)$o['debt'], $cur)];
        foreach ($sum as $k => [$a, $b]) {
            self::room($p, $y, 6);
            $bold = in_array($a, ['Итого', 'Остаток к оплате'], true);
            $p->font($bold ? 'B' : 'R', 9.5);
            $p->text(self::R - 50, $y, $a, 'R', self::INK);
            $p->text(self::R, $y, $b, 'R', self::INK);
            $y += 5;
        }

        if (!empty($o['payments'])) {
            self::heading($p, $y, 'Оплаты');
            self::table($p, $y, [['Дата', 25, 'L'], ['Способ', 40, 'L'], ['Сумма', 35, 'R'], ['Примечание', 80, 'L']],
                array_map(fn($r) => [self::date($r['paid_at']), CrmController::PAY_METHODS[$r['method']] ?? $r['method'], self::money((float)$r['amount'], $cur), $r['note'] ?? ''], $o['payments']));
        }
        $costs = array_values(array_filter(is_array($o['costs'] ?? null) ? $o['costs'] : [], 'is_array'));
        if ($costs) {
            self::heading($p, $y, 'Дополнительные расходы');
            self::table($p, $y, [['Дата', 22, 'L'], ['Что', 68, 'L'], ['Сумма', 30, 'R'], ['Чьи', 26, 'L'], ['Примечание', 34, 'L']],
                array_map(fn($r) => [self::date($r['cost_date'] ?? null), trim(($r['name'] ?? '') !== '' ? $r['name'] : (ObjectController::KINDS[$r['kind'] ?? ''][0] ?? ($r['kind'] ?? ''))),
                    self::money((float)($r['sum'] ?? 0), $cur), !empty($r['billable']) ? 'в цене клиенту' : 'наш расход', $r['note'] ?? ''], $costs));
        }
        if (!empty($o['events'])) {
            $names = [];
            foreach ($items as $it) $names[(int)$it['id']] = $it['name'];
            self::heading($p, $y, 'Этапы: изготовление, отгрузка, монтаж');
            self::table($p, $y, [['Дата', 25, 'L'], ['Этап', 40, 'L'], ['Изделие', 60, 'L'], ['Кол-во', 18, 'C'], ['Примечание', 37, 'L']],
                array_map(fn($e) => [self::date($e['event_date']), ObjectController::STAGES[$e['stage']] ?? $e['stage'], $names[(int)($e['calc_id'] ?? 0)] ?? 'весь заказ',
                    rtrim(rtrim(number_format((float)$e['qty'], 2, ',', ''), '0'), ','), $e['note'] ?? ''], array_reverse($o['events'])));
        }
        if (trim((string)($o['notes'] ?? '')) !== '') {
            self::heading($p, $y, 'Заметки');
            $p->font('R', 9);
            foreach ($p->wrap((string)$o['notes'], self::R - self::L) as $l) { self::room($p, $y, 5); $p->text(self::L, $y, $l, 'L', self::INK); $y += 4.4; }
        }
        $hist = Database::pdo()->prepare('SELECT created_at, user_name, summary FROM ' . Database::table('audit') . ' WHERE order_id = ? ORDER BY id LIMIT 300');
        $hist->execute([$o['id']]);
        $hist = $hist->fetchAll();
        if ($hist) {
            self::heading($p, $y, 'История заказа');
            self::table($p, $y, [['Когда', 28, 'L'], ['Кто', 35, 'L'], ['Что сделано', 117, 'L']],
                array_map(fn($h) => [self::date($h['created_at'], true), $h['user_name'] ?? '', $h['summary'] ?? ''], $hist), 8);
        }

        $n = $p->pageCount();
        $made = date('d.m.Y H:i');
        for ($i = 0; $i < $n; $i++) {
            $p->setPage($i);
            $p->font('R', 7.5);
            $p->line(self::L, 287, self::R, 287, 0.2, self::LINE);
            $p->text(self::L, 291, 'Заказ № ' . $o['number'] . ' · архив создан ' . $made, 'L', self::GREY);
            $p->text(self::R, 291, 'стр. ' . ($i + 1) . ' из ' . $n, 'R', self::GREY);
        }
        return $p->output();
    }

    /** Чертёж изделия по геометрии расчёта: рамы, импосты, створки, стекло, знаки открывания, габариты. */
    private static function drawItem(Pdf $p, array $g, float $x, float $y, float $w, float $h): void
    {
        $W = (float)($g['outer']['w'] ?? $g['width'] ?? 0);
        $H = (float)($g['outer']['h'] ?? $g['height'] ?? 0);
        if ($W <= 0 || $H <= 0) return;
        $s = min(($w - 9) / $W, ($h - 9) / $H);
        $ox = $x + 2 + ($w - 9 - $W * $s) / 2;
        $oy = $y + 2 + ($h - 9 - $H * $s) / 2;
        $X = fn($v) => $ox + (float)$v * $s;
        $Y = fn($v) => $oy + (float)$v * $s;
        $R = function (array $r, ?array $fill, float $lw = 0.2) use ($p, $X, $Y, $s) {
            $p->rect($X($r['x']), $Y($r['y']), (float)$r['w'] * $s, (float)$r['h'] * $s, $fill, self::INK, $lw);
        };
        $frames = $g['frames'] ?? [['x' => 0, 'y' => 0, 'w' => $W, 'h' => $H, 'frame_h' => $g['frame_h'] ?? 60]];
        foreach ($frames as $f) {
            $R($f, [255, 255, 255], 0.3);
            $fh = (float)($f['frame_h'] ?? $g['frame_h'] ?? 60);
            $R(['x' => $f['x'] + $fh, 'y' => $f['y'] + $fh, 'w' => $f['w'] - 2 * $fh, 'h' => $f['h'] - 2 * $fh], null, 0.15);
        }
        foreach ($g['mullions'] ?? [] as $m) {
            $t = (float)($m['t'] ?? $g['mullion_h'] ?? 80);
            $r = ($m['dir'] ?? 'v') === 'v'
                ? ['x' => $m['x1'] - $t / 2, 'y' => min($m['y1'], $m['y2']), 'w' => $t, 'h' => abs($m['y2'] - $m['y1'])]
                : ['x' => min($m['x1'], $m['x2']), 'y' => $m['y1'] - $t / 2, 'w' => abs($m['x2'] - $m['x1']), 'h' => $t];
            $R($r, [255, 255, 255], 0.2);
        }
        foreach ($g['cells'] ?? [] as $c) {
            if (!empty($c['sash'])) $R($c['sash'], [255, 255, 255], 0.25);
            $parts = array_filter(array_column($c['parts'] ?? [], 'rect'));
            if (!$parts && !empty($c['glazing'])) $parts = [$c['glazing']];
            foreach ($parts as $gl) $R($gl, self::GLASS, 0.12);
            $type = (string)($c['type'] ?? 'fixed');
            $gl = $c['glazing'] ?? ($c['light'] ?? null);
            if (!$gl || $type === 'fixed') continue;
            [$L, $T, $Rr, $B] = [$X($gl['x']), $Y($gl['y']), $X($gl['x'] + $gl['w']), $Y($gl['y'] + $gl['h'])];
            $cx = ($L + $Rr) / 2;
            $cy = ($T + $B) / 2;
            $ln = fn($a, $b, $c2, $d) => $p->line($a, $b, $c2, $d, 0.18, [60, 64, 70]);
            if (str_starts_with($type, 'slide')) {
                $dx = (str_ends_with($type, '_l') ? -1 : 1) * ($Rr - $L) * 0.28;
                $ah = min(3.0, ($Rr - $L) * 0.08);
                $ln($cx - $dx, $cy, $cx + $dx, $cy);
                $ln($cx + $dx, $cy, $cx + $dx - ($dx <=> 0) * $ah, $cy - $ah * 0.6);
                $ln($cx + $dx, $cy, $cx + $dx - ($dx <=> 0) * $ah, $cy + $ah * 0.6);
                continue;
            }
            // Острие — к ручке, широкая сторона — к петлям (как на чертежах в программе)
            if (str_ends_with($type, '_l')) { $ln($L, $T, $Rr, $cy); $ln($L, $B, $Rr, $cy); }
            if (str_ends_with($type, '_r')) { $ln($Rr, $T, $L, $cy); $ln($Rr, $B, $L, $cy); }
            if ($type === 'tilt' || str_starts_with($type, 'tilt_turn')) { $ln($L, $B, $cx, $T); $ln($Rr, $B, $cx, $T); }
        }
        // Габариты
        $p->font('R', 7);
        $by = $oy + $H * $s + 4.5;
        $p->line($ox, $by - 2.2, $ox + $W * $s, $by - 2.2, 0.12, self::GREY);
        $p->text($ox + $W * $s / 2, $by + 0.6, (string)round($W), 'C', self::GREY);
        $rx = $ox + $W * $s + 1.5;
        $p->line($rx, $oy, $rx, $oy + $H * $s, 0.12, self::GREY);
        $p->text($rx + 0.8, $oy + $H * $s / 2 + 1, (string)round($H), 'L', self::GREY);
    }

    // ---------------------------------------------------------------- выгрузка ----------------------------------------------------------------

    /** ZIP архива (весь или за месяц ГГГГ-ММ) с таблицей заказов в Excel — временный файл. */
    public static function zip(?string $month): string
    {
        if (!class_exists(\ZipArchive::class)) throw new HttpException('На сервере нет расширения zip', 500);
        if ($month !== null && !preg_match('/^\d{4}-\d{2}$/', $month)) throw new HttpException('Месяц: ГГГГ-ММ', 422);
        $q = Database::pdo()->prepare('SELECT a.order_id, a.file, a.bytes, a.made_at, a.number, o.status, o.created_at, cl.name client FROM ' . Database::table('order_pdf') . ' a LEFT JOIN '
            . Database::table('orders') . ' o ON o.id = a.order_id LEFT JOIN ' . Database::table('clients') . " cl ON cl.id = o.client_id WHERE a.file <> ''"
            . ($month ? ' AND a.file LIKE ?' : '') . ' ORDER BY a.file');
        $q->execute($month ? [$month . '/%'] : []);
        $rows = $q->fetchAll();
        if (!$rows) throw new HttpException('В архиве пока нет заказов' . ($month ? ' за этот месяц' : ''), 404);
        $tmp = dirname(self::dir()) . '/zip_' . bin2hex(random_bytes(5)) . '.zip';
        $zip = new \ZipArchive();
        if ($zip->open($tmp, \ZipArchive::CREATE | \ZipArchive::OVERWRITE) !== true) throw new HttpException('Не удалось создать ZIP', 500);
        $list = [['Заказ', 'Дата заказа', 'Клиент', 'Статус', 'Файл', 'PDF создан', 'Примечание']];
        foreach ($rows as $r) {
            $path = self::dir() . '/' . $r['file'];
            if (is_file($path)) $zip->addFile($path, $r['file']);
            $list[] = [$r['number'] ?? $r['order_id'], self::date($r['created_at']), $r['client'] ?? '', CrmController::STATUSES[$r['status'] ?? ''] ?? '',
                $r['file'], self::date($r['made_at'], true), $r['status'] === null ? 'заказ удалён из программы, PDF сохранён' : ''];
        }
        $x = BASE_PATH . '/storage/archive/list_' . bin2hex(random_bytes(5)) . '.xlsx';
        Xlsx::write($x, [['name' => 'Заказы', 'cols' => [14, 12, 34, 20, 34, 16, 34], 'rows' => $list, 'styles' => [0 => 'head'], 'freeze' => 1]]);
        $zip->addFile($x, 'Заказы.xlsx');
        $zip->addFromString('Прочтите.txt', "Архив заказов Proplex Windows" . ($month ? " за $month" : '') . ', создан ' . date('d.m.Y H:i') . ".\r\n"
            . "Каждый заказ — отдельный PDF в папке своего месяца. Список всех заказов — в «Заказы.xlsx».\r\n"
            . "PDF открывается любым просмотрщиком (браузер, Adobe Reader) без программы.\r\n");
        $zip->close();
        @unlink($x);
        return $tmp;
    }
}
