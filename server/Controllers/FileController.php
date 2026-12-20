<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Audit;
use App\Auth;
use App\Database;
use App\HttpException;
use App\Request;

/**
 * Файлы: фото и удостоверения сотрудников, фото и видео уроков.
 *
 * Загрузка — кусками по 2 МБ (POST /files/chunk): большие видео с телефона проходят и через лимиты хостинга
 * (post_max_size, размер запроса у nginx), а оборванная связь на объекте не начинает загрузку заново.
 * На диске — storage/uploads/<staff|lessons>/<случайное имя без расширения>: папка storage закрыта от веба,
 * а без расширения файл не отдаст напрямую и nginx хостинга (он сам отдаёт только картинки и видео по расширению).
 * Отдаётся только через GET /files/{id} с проверкой прав: медиа уроков — любому вошедшему,
 * фото и удостоверение — самому сотруднику и отделу кадров. Видео — с докачкой (Range), иначе iPhone его не играет.
 */
final class FileController
{
    public const CHUNK = 2 * 1024 * 1024;
    private const MB = 1024 * 1024;
    /** Что можно загрузить: назначение → [типы, лимит байт]. Тип определяется по содержимому файла, не по имени. */
    public const RULES = [
        'photo' => [['image/jpeg', 'image/png', 'image/webp'], 15 * self::MB],
        'doc' => [['image/jpeg', 'image/png', 'image/webp', 'application/pdf'], 15 * self::MB],
        'lesson' => [['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime', 'application/pdf'], 300 * self::MB],
    ];
    /** Ячейки профиля сотрудника: куда ставится загруженный файл. */
    public const SLOTS = ['photo' => ['photo', 'photo_id'], 'doc' => ['doc', 'doc_id'], 'doc2' => ['doc', 'doc2_id']];

    public static function dir(string $sub): string
    {
        $d = BASE_PATH . '/storage/uploads/' . $sub;
        if (!is_dir($d) && !@mkdir($d, 0775, true) && !is_dir($d)) throw new HttpException('Нет прав создать папку для файлов (storage/uploads)', 500);
        return $d;
    }

    private static function path(array $f): string
    {
        // Имя на диске — всегда 32 шестнадцатеричных знака (chunk): иное (../ из загруженной базы) — не отдавать
        $name = (string)$f['stored'];
        if (!preg_match('/^[a-f0-9]{32}$/D', $name)) throw new HttpException('Файл не найден', 404);
        return BASE_PATH . '/storage/uploads/' . ($f['purpose'] === 'lesson' ? 'lessons' : 'staff') . '/' . $name;
    }

    public static function find(int $id): ?array
    {
        $q = Database::pdo()->prepare('SELECT * FROM ' . Database::table('files') . ' WHERE id = ?');
        $q->execute([$id]);
        return $q->fetch() ?: null;
    }

    /** Коротко о файле для ответа API. */
    public static function meta(?array $f): ?array
    {
        if (!$f) return null;
        return ['id' => (int)$f['id'], 'name' => $f['name'], 'mime' => $f['mime'], 'size' => (int)$f['size'], 'url' => '/api/files/' . $f['id'], 'at' => $f['created_at']];
    }

    /** Чей это файл: сотрудник (photo, doc) — себе или с правом «отдел кадров» другому; урок — с правом «обучение». */
    private static function owner(string $purpose, $userId): ?int
    {
        if ($purpose === 'lesson') {
            Auth::need('training');
            return null;
        }
        $me = Auth::id();
        $uid = $userId !== null && $userId !== '' ? (int)$userId : (int)$me;
        if ($uid !== (int)$me) Auth::need('hr');
        if (!$uid) throw new HttpException('Сначала войдите под своим логином', 403);
        $q = Database::pdo()->prepare('SELECT role FROM ' . Database::table('users') . ' WHERE id = ?');
        $q->execute([$uid]);
        if ($q->fetchColumn() !== 'worker') throw new HttpException('Документы загружаются только сборщикам и монтажникам', 422);
        return $uid;
    }

    /**
     * Кусок файла: ?purpose=photo|doc|lesson&key=<случайный ключ загрузки>&offset=&total=&name=[&slot=photo|doc|doc2][&user_id=]
     * Тело — байты куска. Пока не всё — {received}; последний кусок — {file} (и профиль сотрудника, если slot).
     */
    public static function chunk(Request $r): array
    {
        $q = $r->query;
        $purpose = (string)($q['purpose'] ?? '');
        if (!isset(self::RULES[$purpose])) throw new HttpException('Неизвестное назначение файла', 422);
        $slot = (string)($q['slot'] ?? '');
        if ($slot !== '' && (!isset(self::SLOTS[$slot]) || self::SLOTS[$slot][0] !== $purpose)) throw new HttpException('Неизвестное место для файла', 422);
        $owner = self::owner($purpose, $q['user_id'] ?? null);
        $key = (string)($q['key'] ?? '');
        if (!preg_match('/^[a-f0-9]{16,40}$/', $key)) throw new HttpException('Неверный ключ загрузки', 422);
        [$types, $limit] = self::RULES[$purpose];
        $total = (int)($q['total'] ?? 0);
        if ($total <= 0) throw new HttpException('Пустой файл', 422);
        if ($total > $limit) throw new HttpException('Файл больше ' . round($limit / self::MB) . ' МБ — уменьшите его или загрузите видео на YouTube и вставьте ссылку', 413);
        $offset = (int)($q['offset'] ?? 0);

        $part = self::dir('tmp') . '/' . (int)Auth::id() . '_' . $key . '.part';
        if ($offset === 0 && is_file($part)) @unlink($part);
        clearstatcache(true, $part);
        $have = is_file($part) ? (int)filesize($part) : 0;
        // Кусок не по порядку (оборвалась связь) — сказать, сколько уже есть, клиент продолжит с этого места
        if ($offset !== $have) throw new HttpException('Продолжаем загрузку с ' . $have . ' байт', 409, ['received' => (string)$have]);
        $data = (string)file_get_contents('php://input');
        if ($data === '') throw new HttpException('Кусок файла не дошёл — повторите', 400);
        if (strlen($data) > self::CHUNK + 1024) throw new HttpException('Слишком большой кусок файла', 413);
        if ($have + strlen($data) > $total) { @unlink($part); throw new HttpException('Файл пришёл длиннее, чем заявлен — загрузите заново', 422); }
        if (file_put_contents($part, $data, FILE_APPEND | LOCK_EX) === false) throw new HttpException('Не удалось записать файл (место на диске?)', 500);
        $have += strlen($data);
        if ($have < $total) return ['received' => $have];

        // Последний кусок: тип по содержимому, перенос на место, запись в базу
        $mime = self::sniff($part);
        if (!in_array($mime, $types, true)) {
            @unlink($part);
            throw new HttpException('Этот файл не подходит. Можно: ' . self::typeNames($types), 415);
        }
        $stored = bin2hex(random_bytes(16));
        $sub = $purpose === 'lesson' ? 'lessons' : 'staff';
        if (!@rename($part, self::dir($sub) . '/' . $stored)) { @unlink($part); throw new HttpException('Не удалось сохранить файл', 500); }
        $name = mb_substr(trim(preg_replace('/[\x00-\x1f\/\\\\]+/u', '_', (string)($q['name'] ?? 'файл'))) ?: 'файл', 0, 160);
        $pdo = Database::pdo();
        try {
            $pdo->prepare('INSERT INTO ' . Database::table('files') . ' (purpose, user_id, name, mime, size, `stored`, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)')
                ->execute([$purpose, $owner, $name, $mime, $have, $stored, Auth::id()]);
        } catch (\Throwable $e) {
            @unlink(self::dir($sub) . '/' . $stored); // без записи в базе файл на диске никому не нужен
            throw $e;
        }
        $id = (int)$pdo->lastInsertId();
        self::cleanTmp();
        $out = ['file' => self::meta(self::find($id))];
        if ($slot !== '' && $owner) {
            HrController::ensureStaff($owner);
            $col = self::SLOTS[$slot][1];
            $old = $pdo->prepare('SELECT ' . $col . ' FROM ' . Database::table('staff') . ' WHERE user_id = ?');
            $old->execute([$owner]);
            $oldId = (int)$old->fetchColumn();
            $pdo->prepare('UPDATE ' . Database::table('staff') . " SET $col = ? WHERE user_id = ?")->execute([$id, $owner]);
            if ($oldId) self::remove($oldId);
            Audit::log('staff', $owner, 'file', ['photo' => 'Фото', 'doc' => 'Удостоверение', 'doc2' => 'Удостоверение (оборот)'][$slot] . ' сотрудника: загружен файл ' . $name);
        }
        return $out;
    }

    // Общие PDF, загруженные как учебные материалы. Не выдаём список прочих вложений.
    public static function manuals(): array
    {
        $sql = "SELECT id, name, created_at FROM ".Database::table('files').
            " WHERE purpose='lesson' AND mime='application/pdf' AND name LIKE 'TECHPDF-%' ORDER BY id DESC";
        return ['manuals'=>Database::pdo()->query($sql)->fetchAll(\PDO::FETCH_ASSOC)];
    }

    /** Отдать файл (с докачкой по Range — для видео). */
    public static function show(Request $r, array $p): never
    {
        $f = self::find((int)$p['id']);
        if (!$f) throw new HttpException('Файл не найден', 404);
        if ($f['purpose'] !== 'lesson' && (int)$f['user_id'] !== (int)Auth::id() && !Auth::can('hr')) {
            throw new HttpException('Нет прав на этот файл', 403);
        }
        self::send($f, isset($r->query['download']));
    }

    /** Отдать файл (права уже проверены): с докачкой Range — видео на iPhone иначе не играет. */
    public static function send(array $f, bool $download = false): never
    {
        $path = self::path($f);
        if (!is_file($path)) throw new HttpException('Файл потерян на сервере — загрузите заново', 404);
        $size = (int)filesize($path);
        $start = 0;
        $end = $size - 1;
        $range = (string)($_SERVER['HTTP_RANGE'] ?? '');
        if ($range !== '' && preg_match('/^bytes=(\d*)-(\d*)$/', trim($range), $m) && ($m[1] !== '' || $m[2] !== '')) {
            if ($m[1] === '') { $start = max(0, $size - (int)$m[2]); }
            else { $start = (int)$m[1]; if ($m[2] !== '') $end = min($end, (int)$m[2]); }
            if ($start > $end || $start >= $size) {
                http_response_code(416);
                header("Content-Range: bytes */$size");
                exit;
            }
            http_response_code(206);
            header("Content-Range: bytes $start-$end/$size");
        }
        $disp = $download ? 'attachment' : 'inline';
        header('Content-Type: ' . $f['mime']);
        header('Content-Length: ' . ($end - $start + 1));
        header('Accept-Ranges: bytes');
        header("Content-Disposition: $disp; filename=\"file\"; filename*=UTF-8''" . rawurlencode($f['name']));
        header('X-Content-Type-Options: nosniff');
        // Документы сотрудников не оседают в общих кэшах; медиа уроков браузер держит день
        header('Cache-Control: private, max-age=' . ($f['purpose'] === 'lesson' ? 86400 : 600));
        @set_time_limit(0);
        while (ob_get_level()) ob_end_clean();
        $h = fopen($path, 'rb');
        fseek($h, $start);
        $left = $end - $start + 1;
        while ($left > 0 && !feof($h) && !connection_aborted()) {
            $buf = fread($h, (int)min(262144, $left));
            if ($buf === false || $buf === '') break;
            echo $buf;
            flush();
            $left -= strlen($buf);
        }
        fclose($h);
        exit;
    }

    /** Удалить файл: медиа урока — с правом «обучение»; документ сотрудника — сам сотрудник или отдел кадров. */
    public static function destroy(Request $r, array $p): array
    {
        $f = self::find((int)$p['id']);
        if (!$f) throw new HttpException('Файл не найден', 404);
        if ($f['purpose'] === 'lesson') Auth::need('training');
        elseif ((int)$f['user_id'] !== (int)Auth::id()) Auth::need('hr');
        if ($f['purpose'] !== 'lesson') {
            foreach (['photo_id', 'doc_id', 'doc2_id'] as $col) {
                Database::pdo()->prepare('UPDATE ' . Database::table('staff') . " SET $col = NULL WHERE $col = ?")->execute([(int)$f['id']]);
            }
            Audit::log('staff', (int)$f['user_id'], 'file', 'Удалён файл сотрудника ' . $f['name']);
        }
        self::remove((int)$f['id']);
        return ['ok' => true];
    }

    /** Убрать файл с диска и из базы. */
    public static function remove(int $id): void
    {
        $f = self::find($id);
        if (!$f) return;
        try { @unlink(self::path($f)); } catch (HttpException) {} // неверное имя на диске — удалить только запись
        Database::pdo()->prepare('DELETE FROM ' . Database::table('files') . ' WHERE id = ?')->execute([$id]);
    }

    /** Брошенные недогруженные куски — старше суток. */
    private static function cleanTmp(): void
    {
        foreach (glob(BASE_PATH . '/storage/uploads/tmp/*.part') ?: [] as $f) {
            if (@filemtime($f) < time() - 86400) @unlink($f);
        }
    }

    /** Тип файла по первым байтам (не зависит от расширения PHP fileinfo на хостинге). */
    public static function sniff(string $path): string
    {
        $h = fopen($path, 'rb');
        $b = (string)fread($h, 64);
        fclose($h);
        return match (true) {
            str_starts_with($b, "\xFF\xD8\xFF") => 'image/jpeg',
            str_starts_with($b, "\x89PNG\r\n\x1A\n") => 'image/png',
            str_starts_with($b, 'GIF87a') || str_starts_with($b, 'GIF89a') => 'image/gif',
            str_starts_with($b, 'RIFF') && substr($b, 8, 4) === 'WEBP' => 'image/webp',
            str_starts_with($b, '%PDF-') => 'application/pdf',
            str_starts_with($b, "\x1A\x45\xDF\xA3") => 'video/webm',
            substr($b, 4, 4) === 'ftyp' => match (true) {
                substr($b, 8, 4) === 'qt  ' => 'video/quicktime',
                in_array(substr($b, 8, 4), ['heic', 'heix', 'mif1', 'msf1', 'hevc'], true) => 'image/heic',
                default => 'video/mp4',
            },
            default => 'application/octet-stream',
        };
    }

    private static function typeNames(array $types): string
    {
        $n = ['image/jpeg' => 'JPG', 'image/png' => 'PNG', 'image/webp' => 'WEBP', 'image/gif' => 'GIF', 'application/pdf' => 'PDF',
            'video/mp4' => 'MP4', 'video/webm' => 'WEBM', 'video/quicktime' => 'MOV (iPhone)'];
        return implode(', ', array_unique(array_map(fn($t) => $n[$t] ?? $t, $types)));
    }
}
