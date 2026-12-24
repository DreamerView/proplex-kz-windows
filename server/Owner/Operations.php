<?php
declare(strict_types=1);
namespace App;

trait OwnerOperations
{
    private static function t(string $n): string
    {
        return Database::table($n);
    }

    /** Строка копии по id или коду. */
    public static function copy(int|string $key): array
    {
        $q = Database::pdo()->prepare('SELECT * FROM ' . self::t('ctl_copies') . (is_int($key) ? ' WHERE id = ?' : ' WHERE code = ?'));
        $q->execute([$key]);
        return $q->fetch() ?: throw new HttpException('Копия не найдена', 404);
    }

    /** Лицензия копии — строка JSON, которую копия проверит подписью. */
    public static function licence(array $c): string
    {
        $seats = json_decode((string)($c['seats'] ?? ''), true);
        $mods = json_decode((string)($c['modules'] ?? ''), true);
        return json_encode([
            'code' => $c['code'], 'firm' => $c['name'], 'plan' => (string)($c['plan'] ?? ''),
            'seats' => is_array($seats) ? $seats : (object)[], 'modules' => is_array($mods) ? $mods : (object)[],
            'paid_until' => $c['paid_until'] ?: null, 'grace_days' => (int)$c['grace_days'],
            'status' => $c['status'] === 'suspended' ? 'suspended' : 'active',
            'notice' => (string)($c['notice'] ?? ''), 'contact' => (string)Env::get('CONTROL_CONTACT', ''),
            // Версия, которую владелец разрешил поставить («Обновления фирм»): фирма видит её и обновляется сама
            'update' => self::offerFor((int)$c['id']),
            'issued_at' => date('c'),
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    /** Действующее разрешение на обновление для копии — то, что уходит ей в лицензии (null — нет). */
    public static function offerFor(int $copyId): ?array
    {
        try {
            $q = Database::pdo()->prepare('SELECT * FROM ' . self::t('ctl_offers') . " WHERE copy_id = ? AND status = 'offered' ORDER BY id DESC LIMIT 1");
            $q->execute([$copyId]);
            $o = $q->fetch();
        } catch (\PDOException) {
            return null; // панель ещё не обновила базу (204)
        }
        if (!$o) return null;
        return ['sha' => (string)$o['sha'], 'build' => $o['build'] !== null ? (int)$o['build'] : null, 'label' => $o['label'], 'date' => $o['released_on'],
            'title' => $o['title'], 'note' => $o['note'], 'offered_at' => $o['created_at']];
    }

    /** Копия сообщила свою версию: разрешённая установлена — разрешение закрыто отметкой «установлено». */
    public static function offerSeen(int $copyId, string $sha7): void
    {
        if (!preg_match('/^[0-9a-f]{7,40}$/D', $sha7)) return;
        try {
            Database::pdo()->prepare('UPDATE ' . self::t('ctl_offers') . " SET status = 'installed', closed_at = NOW() WHERE copy_id = ? AND status = 'offered' AND sha LIKE ?")
                ->execute([$copyId, $sha7 . '%']);
        } catch (\PDOException) {
            // таблицы ещё нет
        }
    }

    /** Тело запроса /control/ping как пришло (null — из php://input; стенд без веб-сервера подставляет своё). */
    public static ?string $raw = null;

    /** POST /control/ping — копия сообщает о себе (без входа; проверка — подпись ключом копии). */
    public static function receive(Request $r): array
    {
        if (!self::panel()) throw new HttpException('Не найдено', 404);
        $code = (string)($_SERVER['HTTP_X_PW_COPY'] ?? '');
        $sig = (string)($_SERVER['HTTP_X_PW_SIGN'] ?? '');
        $raw = self::$raw ?? (string)file_get_contents('php://input');
        if (!preg_match('/^[a-z0-9-]{2,40}$/', $code) || $sig === '') throw new HttpException('Нет подписи', 403);
        $q = Database::pdo()->prepare('SELECT * FROM ' . self::t('ctl_copies') . " WHERE code = ? AND status NOT IN ('deleted')");
        $q->execute([$code]);
        $c = $q->fetch();
        if (!$c || !hash_equals(Licence::sign($raw, (string)$c['secret']), $sig)) throw new HttpException('Подпись не сходится', 403);
        $in = json_decode($raw, true);
        if (!is_array($in) || abs(time() - (int)($in['ts'] ?? 0)) > 600) throw new HttpException('Часы копии и панели расходятся больше чем на 10 минут', 409);
        $pdo = Database::pdo();
        if (is_array($in['stats'] ?? null)) {
            $s = $in['stats'];
            if (($s['site'] ?? '') !== $c['domain']) throw new HttpException('Домен копии не совпадает',403);
            $ver = trim((!empty($s['version']) ? 'v' . $s['version'] : '') . ' ' . ($s['update']['sha'] ?? ''));
            $pdo->prepare('UPDATE ' . self::t('ctl_copies') . ' SET stats = ?, version = ?, update_error = ?, last_seen_at = NOW(),'
                . " status = IF(status = 'new', 'active', status) WHERE id = ?")
                ->execute([json_encode($s, JSON_UNESCAPED_UNICODE), mb_substr($ver, 0, 80), !empty($s['update']['error']) ? 1 : 0,
                    $c['id']]);
            if (is_string($s['update']['sha'] ?? null)) self::offerSeen((int)$c['id'], $s['update']['sha']);
        } else {
            $pdo->prepare('UPDATE ' . self::t('ctl_copies') . ' SET last_seen_at = NOW() WHERE id = ?')->execute([$c['id']]);
        }
        foreach (is_array($in['acks'] ?? null) ? $in['acks'] : [] as $a) {
            $pdo->prepare('UPDATE ' . self::t('ctl_tasks') . " SET status = ?, result = ?, payload = '{}', finished_at = NOW() WHERE id = ? AND copy_id = ? AND runner = 'copy' AND status = 'sent'")
                ->execute([!empty($a['ok']) ? 'done' : 'error', mb_substr((string)($a['msg'] ?? ''), 0, 2000), (int)($a['id'] ?? 0), $c['id']]);
        }
        $cmds = [];
        // lic_only — копия пришла только за лицензией (по сигналу панели): команды остаются в очереди до обычной связи
        if (empty($in['acks']) && empty($in['lic_only'])) {
            $tq = $pdo->prepare('SELECT id, kind, payload FROM ' . self::t('ctl_tasks') . " WHERE copy_id = ? AND runner = 'copy' AND status = 'queued' ORDER BY id LIMIT 5");
            $tq->execute([$c['id']]);
            foreach ($tq->fetchAll() as $t) {
                if ($t['kind']==='user_password' && (int)($s['owner_protocol']??0)<3) continue;
                if (empty($s['owner_protocol']) && in_array($t['kind'], ['user_create','user_edit','sync_version'],true)) continue;
                if ((int)($s['owner_protocol'] ?? 0) < 2 && in_array($t['kind'], ['user_create','reset_admin'], true)) continue;
                $take = $pdo->prepare('UPDATE ' . self::t('ctl_tasks') . " SET status = 'sent', started_at = NOW() WHERE id = ? AND status = 'queued'");
                $take->execute([$t['id']]);
                if (!$take->rowCount()) continue;
                $cmds[] = ['id' => (int)$t['id'], 'kind' => $t['kind'], 'data' => json_decode((string)$t['payload'], true) ?: []];

            }
        }
        $lic = self::licence(self::copy((int)$c['id']));
        $cj = json_encode($cmds, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        return ['lic' => $lic, 'lic_sig' => Licence::sign($lic, (string)$c['secret']), 'cmds' => $cj, 'cmds_sig' => Licence::sign($cj, (string)$c['secret'])];
    }

    /**
     * Попросить копию выйти на связь сейчас — она сразу заберёт лицензию (разрешённое обновление, отзыв).
     * true — копия забрала лицензию. Старая копия (протокол меньше 5), сайт не ответил за 5 секунд — false:
     * тогда лицензию она получит при обычной связи, раз в 5 минут.
     */
    public static function poke(array $c): bool
    {
        $s = json_decode((string)($c['stats'] ?? ''), true) ?: [];
        $host = (string)($c['domain'] ?? '');
        if ((int)($s['owner_protocol'] ?? 0) < 5 || ($s['site'] ?? '') !== $host || !preg_match('/^[a-z0-9.-]{4,120}$/D', $host)) return false;
        $body = (string)json_encode(['ts' => time()]);
        try {
            $res = json_decode(self::http('https://' . $host . '/api/link/poke', $body, ['X-Pw-Sign: ' . Licence::sign($body, (string)$c['secret'])], 5), true);
            return is_array($res) && !empty($res['fresh']);
        } catch (\Throwable) {
            return false;
        }
    }

    /** Состояние оплаты строки копии: как его видит сама копия (Licence::state). */
    public static function payState(array $c): array
    {
        $paid = (string)($c['paid_until'] ?? '');
        $days = $paid !== '' ? Licence::daysTo($paid) : null;
        $grace = (int)$c['grace_days'];
        $mode = 'ok';
        if ($c['status'] === 'suspended' || (!empty((json_decode((string)($c['modules'] ?? ''),true) ?: [])['strict_expiry']) && $days !== null && $days < 0)) $mode = 'suspended';
        elseif ($days !== null && $days < -$grace) $mode = 'readonly';
        elseif ($days !== null && $days < 0) $mode = 'grace';
        elseif ($days !== null && $days <= Licence::WARN_DAYS) $mode = 'warn';
        return ['mode' => $mode, 'days_left' => $days];
    }

    /** Последние коммиты веток на GitHub (кэш 10 минут) — какая копия отстала. */
    public static function heads(): array
    {
        $f = BASE_PATH . '/storage/control-heads.json';
        $c = is_file($f) ? json_decode((string)file_get_contents($f), true) : null;
        if (is_array($c) && (int)($c['at'] ?? 0) > time() - 600) return $c['heads'];
        $heads = [];
        try {
            $body = self::http('https://github.com/' . Updater::repo() . '.git/info/refs?service=git-upload-pack');
            foreach (['main', 'release'] as $b) {
                if (preg_match('~([0-9a-f]{40}) refs/heads/' . $b . '(?=[\x00\s])~', $body, $m)) $heads[$b] = substr($m[1], 0, 7);
            }
        } catch (\Throwable $e) {
            return is_array($c) ? $c['heads'] : [];
        }
        @file_put_contents($f, json_encode(['at' => time(), 'heads' => $heads]));
        return $heads;
    }

    /** Скрипт сервера (bin/provision.php) давно не запускался — задачи сервера никто не выполнит. */
    public static function runner(): array
    {
        $at = (int)@filemtime(BASE_PATH . '/storage/.provision');
        return ['at' => $at ? date('Y-m-d H:i:s', $at) : null, 'alive' => $at > time() - 300];
    }

    /** Напоминания об оплате (из bin/cron.php главной программы, не чаще раза в час). */
    public static function remindAll(): void
    {
        if (!self::panel()) return;
        $f = BASE_PATH . '/storage/.ctl_remind';
        if ((int)@filemtime($f) > time() - 3600) return;
        @touch($f);
        try {
            $rows = Database::pdo()->query('SELECT * FROM ' . self::t('ctl_copies') . " WHERE status IN ('active', 'new') AND paid_until IS NOT NULL")->fetchAll();
        } catch (\Throwable $e) {
            return; // панель ещё не обновила базу (083)
        }
        foreach ($rows as $c) {
            $days = Licence::daysTo((string)$c['paid_until']);
            // За 10, 5, 3, 1 день и в последний день; после — раз в 3 дня, пока не оплатят (не дольше месяца)
            $kind = in_array($days, self::REMIND_AT, true) ? "d$days" : ($days < 0 && $days >= -30 && $days % 3 === 0 ? "late$days" : null);
            if ($kind === null) continue;
            $kind .= ':' . $c['paid_until'];
            $q = Database::pdo()->prepare('SELECT COUNT(*) FROM ' . self::t('ctl_reminders') . ' WHERE copy_id = ? AND kind = ?');
            $q->execute([$c['id'], $kind]);
            if ((int)$q->fetchColumn()) continue;
            self::remind($c, $kind, false);
        }
    }

    /** Напомнить фирме: письмо (если задан CONTROL_MAIL_FROM и почта фирмы) и запись в журнал. Плашка в программе фирмы — сама, по лицензии. */
    public static function remind(array $c, string $kind, bool $manual): array
    {
        $days = $c['paid_until'] ? Licence::daysTo((string)$c['paid_until']) : null;
        $when = $c['paid_until'] ? date('d.m.Y', strtotime((string)$c['paid_until'])) : '';
        $text = $days === null ? 'Напоминаем об оплате программы Proplex Windows.'
            : ($days >= 0 ? "Программа Proplex Windows оплачена до $when — осталось дней: $days. Пожалуйста, продлите оплату заранее."
                : "Оплата программы Proplex Windows закончилась $when. Программа перейдёт в режим «только просмотр» через "
                    . max(0, (int)$c['grace_days'] + $days + 1) . ' дн. Пожалуйста, оплатите.');
        if ((float)$c['fee'] > 0) $text .= "\nСумма в месяц: " . number_format((float)$c['fee'], 0, ',', ' ') . ' ' . $c['currency'] . '.';
        if (($contact = (string)Env::get('CONTROL_CONTACT', '')) !== '') $text .= "\nПо вопросам оплаты: $contact.";
        $channel = 'list';
        $from = (string)Env::get('CONTROL_MAIL_FROM', '');
        $to = trim((string)($c['contact_email'] ?? ''));
        if ($from !== '' && filter_var($to, FILTER_VALIDATE_EMAIL)) {
            $ok = @mail($to, mb_encode_mimeheader('Оплата программы Proplex Windows', 'UTF-8'), $text,
                "From: $from\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit");
            $channel = $ok ? 'email' : 'email_fail';
        }
        Database::pdo()->prepare('INSERT INTO ' . self::t('ctl_reminders') . ' (copy_id, kind, channel, note, sent_at) VALUES (?, ?, ?, ?, NOW())')
            ->execute([$c['id'], mb_substr(($manual ? 'manual:' : '') . $kind, 0, 40), $channel, mb_substr($text, 0, 500)]);
        return ['channel' => $channel, 'text' => $text];
    }

    /** Поставить задачу (копии — придёт с её следующим сообщением; серверу — выполнит bin/provision.php). */
    public static function task(?int $copyId, string $runner, string $kind, array $payload = []): int
    {
        Database::pdo()->prepare('INSERT INTO ' . self::t('ctl_tasks') . " (copy_id, runner, kind, payload, status, created_by, created_at) VALUES (?, ?, ?, ?, 'queued', ?, NOW())")
            ->execute([$copyId, $runner, $kind, json_encode($payload, JSON_UNESCAPED_UNICODE), mb_substr((string)(Auth::user()['name'] ?? 'сервер'), 0, 120)]);
        return (int)Database::pdo()->lastInsertId();
    }


}
