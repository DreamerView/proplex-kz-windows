<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Audit;
use App\Auth;
use App\Calc\Catalog;
use App\Calc\Engine;
use App\Database;
use App\HttpException;
use App\Request;

/**
 * Дилеры — фирмы-клиенты, которые сами считают окна и отправляют заказы заводу.
 *
 * Раздел дилера (/dealer/*, роль «Дилер» — Auth::DEALER_PATHS): каждый запрос — только своего дилера (dealer_id входа),
 * ответ — только перечисленные поля (как publicKp): без себестоимости, наценок завода, закупочных цен, поставщиков,
 * других клиентов и заказов, сотрудников и настроек.
 * Цена дилера = наша обычная цена − скидка дилера (своя в карточке; пусто — настройка dealer_discount_pct).
 * Изделие дилера считается без своих цен и наценок (clean: price_over, markup_*, glass_price_m2, цены услуг монтажа,
 * ручная правка фурнитуры) — по обычной цене завода. В заказе позиции лежат по обычной цене, скидка дилера — скидкой
 * заказа (discount_pct), как у любого заказа: менеджер видит те же суммы и долг.
 * Наценка дилера для его клиента — только в его КП (розница = цена дилера × (1 + наценка)), в наши суммы не входит.
 *
 * Администрирование (/dealers, право «пользователи»): список, карточка, создать, изменить. Входы дилера — /users
 * с ролью dealer и dealer_id (Users::check).
 */
final class DealerController
{
    /** Как дилер собирается платить — сведения для менеджера (оплату вносит менеджер, как обычно). */
    public const PAY_INTENTS = ['cash_site' => 'На месте наличными', 'card_site' => 'На месте картой', 'kaspi' => 'Kaspi',
        'prepaid' => 'Оплачено заранее', 'transfer' => 'Перечислением (по счёту)'];
    /** Статус заказа — словами дилера. */
    public const STATUS_LABELS = ['draft' => 'Черновик', 'new' => 'Отправлен', 'measure' => 'Принят', 'measured' => 'Принят', 'offer' => 'Принят',
        'contract' => 'Принят', 'prepaid' => 'Принят, оплата получена', 'production' => 'В цеху', 'ready' => 'Готов — можно забирать',
        'installing' => 'Монтаж', 'done' => 'Выдан', 'lost' => 'Отменён'];
    /** Шкала заказа дилера: шаг → название и статусы завода (отказ — вне шкалы, шаг lost). */
    public const STEPS = [
        'draft' => ['Черновик', ['draft']],
        'sent' => ['Отправлен', ['new']],
        'accepted' => ['Принят', ['measure', 'measured', 'offer', 'contract', 'prepaid']],
        'production' => ['В цеху', ['production']],
        'ready' => ['Готов', ['ready', 'installing']],
        'done' => ['Выдан', ['done']],
    ];
    /** Поля заказа, которые меняет дилер: самовывоз и оплата — пока заказ не выдан и не отменён; остальные — только в черновике. */
    private const EDIT_ALWAYS = ['pickup_date', 'pickup_time', 'pay_intent', 'pay_note'];
    private const EDIT_DRAFT = ['end_client', 'end_phone', 'end_address', 'dealer_markup_pct', 'dealer_ref', 'dealer_note'];
    /** Упаковка перед отгрузкой (заказ целиком): в черновике и после отправки — пока заказ не в цеху. */
    private const EDIT_PACK = ['glaze_sash', 'glaze_fixed'];
    private const FIELD_NAMES = ['pickup_date' => 'дата самовывоза', 'pickup_time' => 'время самовывоза', 'pay_intent' => 'как будет платить',
        'pay_note' => 'оплата: примечание', 'end_client' => 'клиент дилера', 'end_phone' => 'телефон клиента', 'end_address' => 'адрес клиента',
        'dealer_markup_pct' => 'наценка дилера', 'dealer_ref' => 'номер дилера', 'dealer_note' => 'заметка дилера',
        'glaze_sash' => 'растахозить', 'glaze_fixed' => 'запакетить'];
    /** Изменение отправленного заказа: состояние словами. */
    public const CHANGE_STATES = ['requested' => 'Просьба изменить — ждёт ответа завода', 'offered' => 'Завод предлагает вернуть на правку с доплатой',
        'returned' => 'Возвращён на правку', 'declined' => 'Изменить нельзя'];
    /** Строка доплаты за изменение заказа в цеху (pw_order_costs.kind) — дилер её не удаляет. */
    private const FEE_NAME = 'Доплата за изменение заказа в производстве';
    /** Не больше N неотправленных черновиков у дилера (каждый берёт номер заказа завода). */
    private const DRAFTS_MAX = 50;
    /** Строки до N знаков. */
    private const STR_MAX = ['pickup_time' => 20, 'pay_note' => 160, 'end_client' => 160, 'end_phone' => 40, 'end_address' => 255, 'dealer_ref' => 40, 'dealer_note' => 4000];
    /** Цены, себестоимость, расценки и поставщики в справочнике и чертеже — дилеру пустые (null). */
    private const HIDE_KEYS = [...Auth::PRICE_KEYS, 'cost', 'cost_total', 'cost_m2', 'rate', 'rate_pct', 'mass_pct', 'lam_pct', 'markup_pct', 'markups',
        'margin', 'supplier_id', 'supplier', 'supplier_name', 'seal_pulled_pct'];

    private static function t(string $name): string
    {
        return Database::table($name);
    }

    // ---------- Кто вошёл ----------

    /** Дилер вошедшего (роль «Дилер», дилер включён) + discount (скидка, %) и markup (его наценка по умолчанию, %); иначе 403. */
    private static function current(): array
    {
        $d = Auth::dealer();
        if (!$d) {
            throw new HttpException((Auth::user()['role'] ?? '') === 'dealer' ? 'Доступ дилера отключён — обратитесь к менеджеру завода' : 'Раздел только для дилеров', 403);
        }
        $d['discount'] = self::discountOf($d);
        $d['markup'] = $d['markup_pct'] !== null && $d['markup_pct'] !== '' ? (float)$d['markup_pct'] : 0.0;
        return $d;
    }

    /** Скидка дилера от обычной цены, %: своя или общая (настройка «Дилеры»), 0…100. */
    public static function discountOf(array $d): float
    {
        $v = $d['discount_pct'] ?? null;
        if ($v === null || $v === '') $v = CrmController::setting('dealer_discount_pct');
        return max(0.0, min(100.0, round((float)$v, 2)));
    }

    /** Может ли дилер заказывать монтаж (настройка «Дилеры»). */
    private static function installOn(): bool
    {
        return CrmController::setting('dealer_install') === '1';
    }

    /** Срок изготовления сейчас, дней (настройка «Дилеры», ориентир; ставит менеджер): 0…365. */
    public static function leadDays(): int
    {
        return max(0, min(365, (int)round((float)(CrmController::setting('dealer_lead_days') ?? 10))));
    }

    /** За сколько дней до готовности предупредить дилера (настройка «Дилеры»): 0…30. */
    private static function warnDays(): int
    {
        $v = CrmController::setting('dealer_ready_warn_days');
        return max(0, min(30, (int)round((float)($v ?? 2))));
    }

    /** Ориентировочная готовность, если отправить сегодня: сегодня + срок изготовления (ГГГГ-ММ-ДД). */
    private static function readyIfToday(): string
    {
        return date('Y-m-d', strtotime('+' . self::leadDays() . ' days'));
    }

    /** Справочник «ключ → название» списком [{v, t}] — для выбора на экране. */
    private static function opts(array $map): array
    {
        return array_map(fn($k, $t) => ['v' => $k, 't' => $t], array_keys($map), $map);
    }

    private static function steps(): array
    {
        return array_map(fn($k, $s) => ['k' => $k, 't' => $s[0]], array_keys(self::STEPS), self::STEPS);
    }

    private static function stepOf(string $status): string
    {
        foreach (self::STEPS as $k => [, $list]) if (in_array($status, $list, true)) return $k;
        return 'lost';
    }

    private static function client(int $id): array
    {
        $s = Database::pdo()->prepare('SELECT * FROM ' . self::t('clients') . ' WHERE id = ?');
        $s->execute([$id]);
        return $s->fetch() ?: ['id' => $id, 'name' => '', 'phone' => null, 'email' => null, 'address' => null, 'contact_person' => null, 'bin_iin' => null];
    }

    /** Имя и телефон сотрудника завода (менеджер дилера или заказа). */
    private static function person(?int $id): ?array
    {
        if (!$id) return null;
        $q = Database::pdo()->prepare('SELECT name, phone FROM ' . self::t('users') . " WHERE id = ? AND role NOT IN ('worker', 'dealer')");
        $q->execute([$id]);
        $u = $q->fetch();
        return $u ? ['name' => (string)$u['name'], 'phone' => $u['phone']] : null;
    }

    /** Настройки (только эти ключи). */
    private static function settings(array $keys): array
    {
        $q = Database::pdo()->prepare('SELECT skey, value FROM ' . self::t('settings') . ' WHERE skey IN (' . implode(',', array_fill(0, count($keys), '?')) . ')');
        $q->execute($keys);
        return $q->fetchAll(\PDO::FETCH_KEY_PAIR);
    }

    /** GET /dealer/me — профиль дилера: его фирма, скидка, наценка, реквизиты КП, наш менеджер, контакты завода, способы оплаты. */
    public static function me(): array
    {
        $d = self::current();
        $c = self::client((int)$d['client_id']);
        $u = Auth::user();
        $set = self::settings(['company_name', 'company_phone', 'company_email', 'company_address', 'company_site', 'currency', 'kp_validity_days', 'show_weight', 'show_thermal']);
        return ['data' => [
            'id' => (int)$d['id'], 'name' => (string)$c['name'], 'phone' => $c['phone'], 'email' => $c['email'], 'address' => $c['address'],
            'contact_person' => $c['contact_person'], 'bin_iin' => $c['bin_iin'],
            'user' => ['id' => (int)$u['id'], 'name' => (string)$u['name'], 'login' => (string)$u['login']],
            'discount_pct' => $d['discount'], 'markup_pct' => $d['markup'],
            'kp' => ['name' => $d['kp_name'] ?: (string)$c['name'], 'phone' => $d['kp_phone'] ?: $c['phone'], 'address' => $d['kp_address'] ?: $c['address'],
                'validity_days' => max(1, (int)($set['kp_validity_days'] ?? 14))],
            'manager' => self::person($d['manager_id'] !== null ? (int)$d['manager_id'] : null),
            'company' => ['name' => $set['company_name'] ?? '', 'phone' => $set['company_phone'] ?? '', 'email' => $set['company_email'] ?? '',
                'address' => $set['company_address'] ?? '', 'site' => $set['company_site'] ?? ''],
            'currency' => $set['currency'] ?? '₸',
            'install' => self::installOn(),
            'show_weight' => ($set['show_weight'] ?? '0') === '1', 'show_thermal' => ($set['show_thermal'] ?? '0') === '1',
            // Загрузка цеха: срок изготовления сейчас (ориентир) и готовность, если отправить заказ сегодня
            'lead_days' => self::leadDays(), 'ready_if_today' => self::readyIfToday(), 'ready_if_today_text' => date('d.m', strtotime(self::readyIfToday())),
            'ready_warn_days' => self::warnDays(),
            'pay_intents' => self::opts(self::PAY_INTENTS),
            'change_states' => self::CHANGE_STATES,
            'statuses' => self::STATUS_LABELS,
            'steps' => self::steps(),
        ]];
    }

    // ---------- Справочник и расчёт по цене дилера ----------

    /** Обнулить цены, себестоимость, расценки и поставщиков (рекурсивно). */
    private static function scrub(mixed $v): mixed
    {
        if (!is_array($v)) return $v;
        foreach ($v as $k => $x) {
            if (is_string($k) && in_array($k, self::HIDE_KEYS, true)) $v[$k] = null;
            elseif (is_array($x)) $v[$k] = self::scrub($x);
        }
        return $v;
    }

    /**
     * GET /dealer/catalog — справочник для конструктора, как GET /catalog, но без цен, наценок, расценок и поставщиков.
     * Цвета: price_per_m — 1 у плёнки (ламинация), 0 у белого: конструктор отличает плёнки по нему (это не цена); film — то же.
     * Монтаж (стены, шов, крепёж, услуги) — только если дилеру разрешён монтаж (настройка dealer_install).
     */
    public static function catalog(): array
    {
        $d = self::current();
        $cat = (new Catalog())->forClient();
        $films = array_map(fn($c) => (float)($c['price_per_m'] ?? 0) > 0, $cat['colors'] ?? []);
        $set = $cat['settings'] ?? [];
        $cat = self::scrub($cat);
        foreach ($cat['colors'] ?? [] as $i => $c) $cat['colors'][$i] = ['price_per_m' => $films[$i] ? 1 : 0, 'film' => $films[$i]] + $c;
        $cat['settings'] = array_intersect_key($set, array_flip(['currency', 'pilaster_from', 'default_system_id', 'default_glass_id', 'default_hardware_id',
            'default_color_id', 'default_door_system_id', 'default_door_hardware_id', 'default_panel_id', 'show_weight', 'show_thermal']))
            + ['markup_pct' => null, 'markups' => null];
        $install = self::installOn();
        if (!$install) foreach (['wall_types', 'seam_layers', 'mount_fixings', 'install_services'] as $k) $cat[$k] = [];
        $cat['dealer'] = ['discount_pct' => $d['discount'], 'markup_pct' => $d['markup'], 'install' => $install];
        return $cat;
    }

    /** Наценка дилера (своя для клиента): пусто — null, иначе 0…1000 %. */
    private static function markupIn(mixed $v, string $field = 'dealer_markup_pct'): ?float
    {
        if ($v === null || $v === '') return null;
        if (!is_numeric($v) || (float)$v < 0 || (float)$v > 1000) throw new HttpException('Наценка от 0 до 1000 %', 422, [$field => 'Наценка от 0 до 1000 %']);
        return round((float)$v, 2);
    }

    /** Убрать ручную правку состава фурнитуры (hw_edit) во всём дереве изделия. */
    private static function noKitEdit(array $n): array
    {
        unset($n['hw_edit']);
        foreach ($n as $k => $v) if (is_array($v)) $n[$k] = self::noKitEdit($v);
        return $n;
    }

    /**
     * Конструкция дилера: цена — только обычная цена завода. Убираются свои цены строк (price_over), наценки изделия
     * (markup_pct, markup_*_pct), цена стекла «на стороне» (glass_price_m2), свои цены услуг монтажа, ручная правка
     * состава фурнитуры; без разрешённого монтажа — монтаж и окно «Монтаж».
     */
    public static function clean(mixed $c, bool $install): array
    {
        if (!is_array($c)) throw new HttpException('Нет данных конструкции', 422);
        unset($c['price_over'], $c['glass_price_m2'], $c['dealer_markup_pct'], $c['igu_own'], $c['include_cut_waste']); // igu_own — своя сборка стеклопакетов решает завод (справочник)
        foreach (array_keys($c) as $k) if (is_string($k) && preg_match('/^markup(_\w+)?_pct$/', $k)) unset($c[$k]);
        if (!$install) {
            unset($c['mount']);
            if (isset($c['extras']) && is_array($c['extras'])) unset($c['extras']['install']);
        } elseif (isset($c['mount']['svc']) && is_array($c['mount']['svc'])) {
            foreach ($c['mount']['svc'] as $id => $v) if (is_array($v)) unset($c['mount']['svc'][$id]['price']);
        }
        return self::noKitEdit($c); // во всех узлах (и в блоках составного изделия)
    }

    /**
     * Снятое с продажи (отключённая система, фурнитура, цвет, заполнение) дилеру не продаётся — отказ 422 со списком.
     * Только то, что попало в расчёт (замечание есть в предупреждениях: у отдельной сетки или стеклопакета окно не в счёт).
     */
    public static function assertActive(Catalog $cat, array $res, string $item = ''): void
    {
        $off = [];
        $used = array_flip(array_map(fn($w) => is_array($w) ? (string)($w['text'] ?? '') : (string)$w, $res['warnings'] ?? []));
        foreach ($cat->notices as $k => $text) {
            if (!preg_match('/^(Профиль|Заполнение|Фурнитура|Цвет)\d+$/u', (string)$k) || !isset($used[(string)$text])) continue;
            $off[] = preg_match('/^(.*?»)/u', (string)$text, $m) ? $m[1] : (string)$text;
        }
        if ($off) throw new HttpException(($item !== '' ? "«$item»: " : '') . 'сейчас не продаётся — ' . implode(', ', array_unique($off)) . '. Выберите другое', 422);
    }

    /** Предупреждения расчёта для дилера: без строк о ценах справочника (их правит завод). */
    private static function warnings(array $list): array
    {
        return array_values(array_filter($list, function ($w) {
            $s = is_array($w) ? (string)($w['text'] ?? '') : (string)$w;
            return !str_starts_with($s, 'Не проставлены цены') && !str_starts_with($s, 'Не задан курс') && !str_contains($s, '«Материалы и цены»');
        }));
    }

    /**
     * Ответ расчёта для дилера — то, что нужно конструктору, чтобы показать изделие и цену. Цены — уже цена дилера
     * (обычная × (1 − скидка)); розница его клиенту — retail_price (за 1 шт) и retail_total (за все). Себестоимости,
     * наценок завода, спецификации, раскроя, фурнитуры по деталям нет (cost-ключи — null, списки пустые).
     */
    private static function project(array $res, float $disc, float $markup, bool $install): array
    {
        $k = 1 - $disc / 100;
        $up = 1 + $markup / 100;
        $t = $res['totals'];
        $price = round((float)$t['price'] * $k, 2);
        $total = round((float)$t['price_total'] * $k, 2);
        $area = (float)($t['area_m2'] ?? 0);
        $totals = array_intersect_key($t, array_flip(['currency', 'area_m2', 'quantity', 'sashes', 'max_sash_kg', 'fill_area_m2', 'laminated', 'weight_kg', 'ro', 'ro_required', 'ro_ok'])) + [
            'price' => $price, 'price_total' => $total, 'price_m2' => $area > 0 ? round($price / $area, 2) : null,
            'materials' => null, 'labor' => null, 'cost' => null, 'cost_m2' => null, 'cost_total' => null, 'markup_pct' => null, 'markups' => null, 'markup_avg_pct' => null,
            'breakdown' => array_map(fn($b) => ['price' => round((float)$b['price'] * $k, 2), 'price_total' => round((float)$b['price_total'] * $k, 2), 'cost' => null, 'cost_total' => null],
                $t['breakdown'] ?? []),
            'discount_pct' => $disc, 'retail_markup_pct' => $markup, 'retail_price' => round($price * $up, 2), 'retail_total' => round($total * $up, 2),
        ];
        return [
            'geometry' => self::scrub($res['geometry'] ?? null), 'system' => $res['system'] ?? null, 'description' => $res['description'] ?? [],
            'warnings' => self::warnings($res['warnings'] ?? []), 'issues' => self::warnings(array_values(array_filter($res['issues'] ?? [], static fn($x) => empty($x['soft'])))), 'no_price' => [],
            'mount' => $install ? ($res['mount'] ?? null) : null,
            'totals' => $totals, 'bom' => [], 'cuts' => [], 'joints' => [], 'kit_usage' => (object)[],
        ];
    }

    /**
     * POST /dealer/calc — быстрый расчёт (тело — конструкция, как POST /calc; dealer_markup_pct — наценка для розницы,
     * пусто — его наценка по умолчанию). Ничего не сохраняет.
     */
    public static function calc(Request $r): array
    {
        $d = self::current();
        $in = $r->json();
        $markup = self::markupIn($in['dealer_markup_pct'] ?? null) ?? $d['markup'];
        $install = self::installOn();
        $cat = new Catalog();
        $res = (new Engine($cat))->calculate(self::clean($in, $install));
        self::assertActive($cat, $res);
        return self::project($res, $d['discount'], $markup, $install);
    }

    // ---------- Заказы дилера ----------

    private static function isDraft(array $o): bool
    {
        return $o['status'] === 'draft' && empty($o['sent_at']);
    }

    /** Свой заказ дилера (с суммами) — иначе 404. */
    private static function findOrder(array $d, int $id): array
    {
        return CrmController::dealerOrderRows((int)$d['id'], $id)[0] ?? throw new HttpException('Заказ не найден', 404);
    }

    /** Наценка дилера по заказу: своя у заказа, иначе его по умолчанию. */
    private static function orderMarkup(array $o, array $d): float
    {
        return $o['dealer_markup_pct'] !== null && $o['dealer_markup_pct'] !== '' ? (float)$o['dealer_markup_pct'] : $d['markup'];
    }

    /** Изменение отправленного заказа: просьба дилера и ответ завода (для дилера и менеджера). */
    public static function changeBlock(array $o): array
    {
        $st = (string)($o['change_state'] ?? '');
        return ['change_req' => $o['change_req'] ?? null, 'change_req_at' => $o['change_req_at'] ?? null, 'change_state' => $st !== '' ? $st : null,
            'change_state_label' => self::CHANGE_STATES[$st] ?? null, 'change_fee' => isset($o['change_fee']) ? (float)$o['change_fee'] : null,
            'change_note' => $o['change_note'] ?? null, 'change_at' => $o['change_at'] ?? null];
    }

    /**
     * Строка заказа для дилера (список и шапка заказа): только эти поля.
     * $inShop — заказ в цеху (в задании или с отметками цеха); $kit — итог комплектации {count, picked, sum}.
     */
    private static function orderHead(array $o, array $d, bool $inShop = false, ?array $kit = null): array
    {
        $items = round((float)$o['items_sum'] - (float)$o['discount'], 2);
        $m = self::orderMarkup($o, $d);
        $intent = (string)($o['pay_intent'] ?? '');
        $draft = self::isDraft($o);
        return [
            'id' => (int)$o['id'], 'number' => $o['number'], 'status' => $o['status'], 'status_label' => self::STATUS_LABELS[$o['status']] ?? $o['status'],
            'step' => self::stepOf((string)$o['status']), 'created_at' => $o['created_at'], 'sent_at' => $o['sent_at'], 'locked' => !empty($o['locked_at']),
            'items_qty' => (int)$o['items_qty'], 'items_m2' => (float)$o['items_m2'],
            'discount_pct' => (float)$o['discount_pct'], 'items_sum' => $items, 'total' => (float)$o['total'], 'paid' => round((float)$o['paid'], 2), 'debt' => (float)$o['debt'],
            'markup_pct' => $m, 'dealer_markup_pct' => $o['dealer_markup_pct'] !== null ? (float)$o['dealer_markup_pct'] : null, 'retail_total' => round($items * (1 + $m / 100), 2),
            'pickup_date' => $o['pickup_date'], 'pickup_time' => $o['pickup_time'], 'pay_intent' => $intent ?: null, 'pay_intent_label' => self::PAY_INTENTS[$intent] ?? null,
            'pay_note' => $o['pay_note'], 'end_client' => $o['end_client'], 'end_phone' => $o['end_phone'], 'end_address' => $o['end_address'],
            'dealer_ref' => $o['dealer_ref'], 'dealer_note' => $o['dealer_note'],
            'can_edit' => $draft && empty($o['locked_at']), 'can_delete' => $draft && empty($o['locked_at']) && ($o['change_state'] ?? null) !== 'returned',
            'can_edit_pickup' => !in_array($o['status'], ['done', 'lost'], true),
            // Срок (ориентир при отправке, менеджер может поправить), упаковка, комплектация, изменение после отправки
            'ready_estimate' => $o['ready_estimate'] ?? null,
            'glaze_sash' => isset($o['glaze_sash']) ? (int)$o['glaze_sash'] : null, 'glaze_fixed' => isset($o['glaze_fixed']) ? (int)$o['glaze_fixed'] : null,
            'packing' => CrmController::packing($o),
            'can_edit_packing' => empty($o['locked_at']) && ($draft || (!$inShop && !in_array($o['status'], ['done', 'lost'], true))),
            'in_shop' => $inShop,
            'kit_count' => $kit['count'] ?? 0, 'kit_picked' => $kit['picked'] ?? 0, 'kit_sum' => $kit['sum'] ?? 0.0,
            'can_request_change' => !$draft && !in_array($o['status'], ['done', 'lost'], true) && ($o['change_state'] ?? null) !== 'offered',
        ] + self::changeBlock($o);
    }

    /** GET /dealer/orders — свои заказы (новые сверху); ?step=draft|sent|accepted|production|ready|done|lost — только этот шаг. */
    public static function orders(Request $r): array
    {
        $d = self::current();
        $step = (string)($r->query['step'] ?? '');
        $out = [];
        $rows = CrmController::dealerOrderRows((int)$d['id']);
        // Плановая готовность — срок задания в цех (самый поздний из заданий заказа), одним запросом на весь список
        $due = [];
        $ids = array_map(fn($o) => (int)$o['id'], $rows);
        if ($ids) {
            $q = Database::pdo()->prepare('SELECT jo.order_id, MAX(j.due_date) FROM ' . self::t('job_orders') . ' jo JOIN ' . self::t('jobs') . ' j ON j.id = jo.job_id WHERE jo.order_id IN ('
                . implode(',', array_fill(0, count($ids), '?')) . ') GROUP BY jo.order_id');
            $q->execute($ids);
            $due = $q->fetchAll(\PDO::FETCH_KEY_PAIR);
        }
        $kits = KitController::summaries($ids);
        foreach ($rows as $o) {
            // В цеху (для списка) — заказ в задании в цех
            $row = self::orderHead($o, $d, array_key_exists((int)$o['id'], $due), $kits[(int)$o['id']] ?? null) + ['planned_ready' => $due[(int)$o['id']] ?? null];
            if ($step === '' || $row['step'] === $step) $out[] = $row;
        }
        return ['data' => $out, 'steps' => self::steps(), 'pay_intents' => self::opts(self::PAY_INTENTS)];
    }

    /** Ход заказа в цеху: этапы (сделано штук из всех), стеклопакеты (участок на планшетах), планируемая готовность. Нет задания — null. */
    private static function production(array $o, int $units): ?array
    {
        $pdo = Database::pdo();
        $jq = $pdo->prepare('SELECT j.status, j.due_date FROM ' . self::t('job_orders') . ' jo JOIN ' . self::t('jobs') . ' j ON j.id = jo.job_id WHERE jo.order_id = ? ORDER BY j.id');
        $jq->execute([(int)$o['id']]);
        $jobs = $jq->fetchAll();
        if (!$jobs) return null;
        // Изделия заказа в цеху — маркировка «номер заказа/позиция[#экземпляр]»
        $like = addcslashes((string)$o['number'], '%_\\') . '/%';
        $q = $pdo->prepare('SELECT stage, COUNT(DISTINCT mark) FROM ' . self::t('job_progress') . ' WHERE mark LIKE ? GROUP BY stage');
        $q->execute([$like]);
        $done = $q->fetchAll(\PDO::FETCH_KEY_PAIR);
        $stages = array_map(fn($s) => ['code' => $s['code'], 'name' => $s['name'], 'done' => min($units, (int)($done[$s['code']] ?? 0)), 'total' => $units],
            ProductionController::stages());
        // Стеклопакеты: участок «стеклопакеты» (igu), если есть, иначе «резка стекла» (glass) — отметки планшетов цеха
        $glass = null;
        try {
            $st = $pdo->query('SELECT code, name FROM ' . self::t('shop_stations') . " WHERE code IN ('igu', 'glass') AND active = 1")->fetchAll(\PDO::FETCH_KEY_PAIR);
            $code = isset($st['igu']) ? 'igu' : (isset($st['glass']) ? 'glass' : null);
            if ($code) {
                $g = $pdo->prepare('SELECT COUNT(DISTINCT mark) FROM ' . self::t('shop_done') . ' WHERE station = ? AND mark LIKE ?');
                $g->execute([$code, $like]);
                $glass = ['code' => $code, 'name' => (string)$st[$code], 'done' => min($units, (int)$g->fetchColumn()), 'total' => $units];
            }
        } catch (\Throwable) {
            $glass = null; // цех на планшетах не настроен
        }
        // Сейчас: первый по порядку цеха этап, где сделано не всё; всё отмечено — изготовлен
        $now = null;
        $any = false;
        foreach ($stages as $s) {
            if ($s['done'] > 0) $any = true;
            if ($now === null && $s['done'] < $s['total']) $now = $s['name'];
        }
        $due = array_values(array_filter(array_column($jobs, 'due_date')));
        return ['units' => $units, 'stages' => $stages, 'glass' => $glass, 'planned_ready' => $due ? max($due) : null,
            'made' => $any && $now === null, 'now' => !$any ? 'Ждёт запуска в цеху' : ($now === null ? 'Изготовлен' : 'Этап: ' . $now)];
    }

    /** Заказ целиком для дилера: изделия (чертёж, описание, цена дилера и розница), доп. услуги, оплаты, ход в цеху. */
    private static function orderOut(array $d, int $id, ?float $markup = null): array
    {
        $o = self::findOrder($d, $id);
        $shop = CrmController::inShop($id, (string)$o['number']);
        $kit = array_map(fn($l) => array_diff_key($l, ['picked_by_name' => 0, 'note' => 0]), KitController::lines($id));
        $kitSum = KitController::summary($kit);
        $head = self::orderHead($o, $d, $shop['in_shop'], $kitSum);
        $k = 1 - (float)$o['discount_pct'] / 100;
        $m = $markup ?? $head['markup_pct'];
        $s = Database::pdo()->prepare('SELECT id, position, name, quantity, total_price, snapshot FROM ' . self::t('calculations') . ' WHERE order_id = ? ORDER BY position, id');
        $s->execute([$id]);
        $items = [];
        $units = 0;
        $retailSum = 0.0;
        foreach ($s->fetchAll() as $it) {
            $snap = $it['snapshot'] ? json_decode((string)$it['snapshot'], true) : null;
            $qty = max(1, (int)$it['quantity']);
            $units += $qty;
            $line = round((float)$it['total_price'] * $k, 2);
            $retail = round($line * (1 + $m / 100), 2);
            $retailSum += $retail;
            $items[] = ['id' => (int)$it['id'], 'position' => (int)$it['position'], 'name' => $it['name'], 'quantity' => $qty,
                'unit_price' => round($line / $qty, 2), 'total_price' => $line, 'retail_unit' => round($retail / $qty, 2), 'retail_total' => $retail,
                'snapshot' => is_array($snap) ? ['geometry' => self::scrub($snap['geometry'] ?? null), 'description' => $snap['description'] ?? [], 'system' => $snap['system'] ?? null,
                    'warnings' => self::warnings($snap['warnings'] ?? []),
                    'totals' => array_intersect_key($snap['totals'] ?? [], array_flip(['area_m2', 'quantity', 'sashes', 'weight_kg', 'laminated']))] : null];
        }
        // Доп. услуги завода в цене заказа (доставка и т. п.): только название и сумма
        $extras = [];
        if ((float)$o['extra_price'] > 0) $extras[] = ['name' => $o['extra_note'] ?: 'Доп. услуги', 'sum' => (float)$o['extra_price']];
        foreach (ObjectController::costs($id, (float)$o['total'], (float)$o['bill_base']) as $c) {
            // Комплектация — своим списком (kit); доплата за изменение заказа — строкой здесь
            if ((int)$c['billable'] === 1 && $c['kind'] !== 'kit') $extras[] = ['name' => (string)$c['name'], 'sum' => (float)$c['sum'], 'kind' => (string)$c['kind']];
        }
        $pq = Database::pdo()->prepare('SELECT amount, paid_at, method FROM ' . self::t('payments') . ' WHERE order_id = ? ORDER BY paid_at, id');
        $pq->execute([$id]);
        $pays = array_map(fn($p) => ['amount' => (float)$p['amount'], 'paid_at' => $p['paid_at'], 'method' => $p['method'],
            'method_label' => CrmController::PAY_METHODS[$p['method']] ?? $p['method']], $pq->fetchAll());
        // markup_pct и retail_total — по изделиям (и по наценке этого КП, если её передали): поверх шапки
        return ['data' => array_merge($head, ['markup_pct' => $m, 'items' => $items, 'retail_total' => round($retailSum, 2), 'extras' => $extras, 'payments' => $pays,
                'manager' => self::person($o['manager_id'] !== null ? (int)$o['manager_id'] : null), 'production' => self::production($o, $units),
                // Комплектация: строки с ценами и «собрано на складе N из M»; в цеху ли заказ (коротко — где)
                'kit' => $kit, 'kit_summary' => $kitSum, 'shop_started' => $shop['started'],
                'shop_text' => $shop['in_shop'] ? ($shop['started'] ? 'Заказ в цеху — изготовление начато: изменения возможны только с доплатой' : 'Заказ уже передан в цех') : null,
                'can_edit_kit' => self::isDraft($o) && empty($o['locked_at'])]),
            'steps' => self::steps(), 'pay_intents' => self::opts(self::PAY_INTENTS)];
    }

    /** GET /dealer/orders/{id} */
    public static function order(Request $r, array $p): array
    {
        return self::orderOut(self::current(), (int)$p['id']);
    }

    /** Поля заказа от дилера (только из списка $keys); пустое — null. */
    private static function fields(array $in, array $keys): array
    {
        $out = [];
        $err = [];
        foreach ($keys as $k) {
            if (!array_key_exists($k, $in)) continue;
            $v = $in[$k];
            if ($v !== null && !is_scalar($v)) { $err[$k] = 'Неверное значение'; continue; }
            if (isset(self::STR_MAX[$k])) {
                $s = trim(str_replace("\r", '', (string)$v));
                $out[$k] = $s === '' ? null : mb_substr($s, 0, self::STR_MAX[$k]);
            } elseif ($k === 'pickup_date') {
                $s = (string)$v;
                if ($s !== '' && !CrmController::isDate($s)) $err[$k] = 'Неверная дата (ГГГГ-ММ-ДД)';
                $out[$k] = $s === '' ? null : $s;
            } elseif ($k === 'pay_intent') {
                $s = (string)$v;
                if ($s !== '' && !isset(self::PAY_INTENTS[$s])) $err[$k] = 'Выберите, как будете платить';
                $out[$k] = $s === '' ? null : $s;
            } elseif (in_array($k, self::EDIT_PACK, true)) {
                $out[$k] = $v === null || $v === '' ? null : ($v && $v !== '0' ? 1 : 0);
            } elseif ($k === 'dealer_markup_pct') {
                try { $out[$k] = self::markupIn($v); } catch (HttpException $e) { $err[$k] = $e->errors[$k] ?? $e->getMessage(); }
            }
        }
        if ($err) throw new HttpException('Проверьте поля', 422, $err);
        return $out;
    }

    /** POST /dealer/orders — новый черновик заказа (клиент — сам дилер, менеджер — его менеджер, скидка — его скидка). */
    public static function storeOrder(Request $r): array
    {
        $d = self::current();
        $f = self::fields($r->json(), [...self::EDIT_ALWAYS, ...self::EDIT_DRAFT, ...self::EDIT_PACK]);
        $n = Database::pdo()->prepare('SELECT COUNT(*) FROM ' . self::t('orders') . " WHERE dealer_id = ? AND status = 'draft' AND sent_at IS NULL");
        $n->execute([(int)$d['id']]);
        if ((int)$n->fetchColumn() >= self::DRAFTS_MAX) {
            throw new HttpException('Неотправленных черновиков уже ' . self::DRAFTS_MAX . ' — отправьте или удалите лишние, потом начните новый', 422);
        }
        $mgr = self::person($d['manager_id'] !== null ? (int)$d['manager_id'] : null);
        $row = ['number' => \App\Orders::draftKey(), 'client_id' => (int)$d['client_id'], 'dealer_id' => (int)$d['id'], 'status' => 'draft',
            'manager_id' => $mgr ? (int)$d['manager_id'] : null, 'manager' => $mgr ? mb_substr($mgr['name'], 0, 80) : null, 'discount_pct' => $d['discount']] + $f;
        $cols = array_keys($row);
        Database::pdo()->prepare('INSERT INTO ' . self::t('orders') . ' (`' . implode('`,`', $cols) . '`) VALUES (' . implode(',', array_fill(0, count($cols), '?')) . ')')
            ->execute(array_values($row));
        $id = (int)Database::pdo()->lastInsertId();
        Audit::log('orders', $id, 'create', 'Дилер ' . $d['name'] . ': черновик заказа № ' . $row['number'], null, $id);
        http_response_code(201);
        return self::orderOut($d, $id);
    }

    /**
     * PUT /dealer/orders/{id} — только поля дилера: самовывоз и оплата — пока заказ не выдан и не отменён,
     * клиент дилера, наценка, номер и заметка — только в черновике. Изменения после отправки — в журнал заказа (видит менеджер).
     */
    public static function updateOrder(Request $r, array $p): array
    {
        $d = self::current();
        $o = self::findOrder($d, (int)$p['id']);
        $f = self::fields($r->json(), [...self::EDIT_ALWAYS, ...self::EDIT_DRAFT, ...self::EDIT_PACK]);
        $same = fn($a, $b, $k) => $k === 'dealer_markup_pct' ? ($a === null || $a === '' ? null : round((float)$a, 2)) === $b : (string)($a ?? '') === (string)($b ?? '');
        $ch = array_filter($f, fn($v, $k) => !$same($o[$k] ?? null, $v, $k), ARRAY_FILTER_USE_BOTH);
        $draft = self::isDraft($o);
        foreach (array_keys($ch) as $k) {
            if (in_array($k, self::EDIT_DRAFT, true) && !$draft) throw new HttpException('Заказ уже отправлен — менять можно только самовывоз и оплату. Остальное — через менеджера', 409);
            if (in_array($o['status'], ['done', 'lost'], true)) throw new HttpException('Заказ закрыт — его уже не изменить', 409);
            // Упаковку после отправки — пока заказ не ушёл в цех
            if (in_array($k, self::EDIT_PACK, true) && !$draft && CrmController::inShop((int)$o['id'], (string)$o['number'])['in_shop']) {
                throw new HttpException('Заказ уже в цеху — упаковку меняет менеджер', 409);
            }
        }
        if ($ch && !empty($o['locked_at'])) throw new HttpException(\App\Orders::LOCKED_MSG, 423);
        if ($ch) {
            $set = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($ch)));
            Database::pdo()->prepare('UPDATE ' . self::t('orders') . " SET $set WHERE id = ? AND dealer_id = ?")->execute([...array_values($ch), (int)$o['id'], (int)$d['id']]);
            if (!$draft) {
                Audit::log('orders', (int)$o['id'], 'update', 'Дилер изменил: ' . implode(', ', array_map(fn($k) => self::FIELD_NAMES[$k] ?? $k, array_keys($ch))),
                    Audit::diff($o, $ch), (int)$o['id']);
            }
        }
        return self::orderOut($d, (int)$o['id']);
    }

    /** DELETE /dealer/orders/{id} — только черновик без заданий в цех, оплат и документов. */
    public static function destroyOrder(Request $r, array $p): array
    {
        $d = self::current();
        $o = self::findOrder($d, (int)$p['id']);
        $id = (int)$o['id'];
        if (!self::isDraft($o)) throw new HttpException('Отправленный заказ удалить нельзя — напишите менеджеру', 409);
        if (($o['change_state'] ?? null) === 'returned') throw new HttpException('Заказ уже был отправлен заводу — отменить его может менеджер', 409);
        \App\Orders::assertUnlocked($id);
        $pdo = Database::pdo();
        $n = $pdo->prepare('SELECT (SELECT COUNT(*) FROM ' . self::t('job_orders') . ' WHERE order_id = ?) + (SELECT COUNT(*) FROM ' . self::t('payments')
            . ' WHERE order_id = ?) + (SELECT COUNT(*) FROM ' . self::t('documents') . ' WHERE order_id = ?)');
        $n->execute([$id, $id, $id]);
        if ((int)$n->fetchColumn() > 0) throw new HttpException('По заказу уже есть оплаты или документы — удалить нельзя, напишите менеджеру', 409);
        Audit::log('orders', $id, 'delete', 'Дилер ' . $d['name'] . ' удалил черновик заказа № ' . $o['number'], null, $id);
        $pdo->beginTransaction();
        try {
            foreach (['calculations', 'order_costs', 'order_events'] as $t) $pdo->prepare('DELETE FROM ' . self::t($t) . ' WHERE order_id = ?')->execute([$id]);
            $pdo->prepare('DELETE FROM ' . self::t('orders') . ' WHERE id = ? AND dealer_id = ?')->execute([$id, (int)$d['id']]);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
        return ['deleted' => $id];
    }

    /** Скидка черновика — нынешняя скидка дилера (её могли поменять, пока черновик лежал). */
    private static function syncDiscount(array $d, array $o): void
    {
        // Возвращённый на правку — скидку заказа мог поставить менеджер: не трогаем
        if (!self::isDraft($o) || ($o['change_state'] ?? null) === 'returned' || abs((float)$o['discount_pct'] - $d['discount']) < 0.005) return;
        Database::pdo()->prepare('UPDATE ' . self::t('orders') . ' SET discount_pct = ? WHERE id = ? AND dealer_id = ?')->execute([$d['discount'], (int)$o['id'], (int)$d['id']]);
    }

    /**
     * POST /dealer/orders/{id}/send — отправить черновик заводу: нужно хотя бы одно изделие; каждое пересчитывается
     * по сегодняшней цене (снятое с продажи — отказ), скидка — нынешняя скидка дилера; статус «Новая заявка», sent_at.
     */
    public static function send(Request $r, array $p): array
    {
        $d = self::current();
        $o = self::findOrder($d, (int)$p['id']);
        $id = (int)$o['id'];
        if (!self::isDraft($o)) throw new HttpException('Заказ уже отправлен', 409);
        \App\Orders::assertUnlocked($id);
        $s = Database::pdo()->prepare('SELECT id, name, construction FROM ' . self::t('calculations') . ' WHERE order_id = ? ORDER BY position, id');
        $s->execute([$id]);
        $rows = $s->fetchAll();
        if (!$rows) throw new HttpException('Добавьте в заказ хотя бы одно изделие', 422);
        // Сначала «занять» черновик (sent_at): вторая отправка и правка изделий параллельно уже не пройдут (isDraft — нет)
        $now = date('Y-m-d H:i:s');
        $claim = Database::pdo()->prepare('UPDATE ' . self::t('orders') . " SET sent_at = ? WHERE id = ? AND dealer_id = ? AND status = 'draft' AND sent_at IS NULL");
        $claim->execute([$now, $id, (int)$d['id']]);
        if ($claim->rowCount() !== 1) throw new HttpException('Заказ уже отправлен', 409);
        $install = self::installOn();
        try {
            foreach ($rows as $row) {
                $name = (string)$row['name'];
                try {
                    CalcController::saveItem(['name' => $name, 'order_id' => $id, 'construction' => self::clean(json_decode((string)$row['construction'], true), $install)],
                        (int)$row['id'], fn(Catalog $cat, array $res) => self::assertActive($cat, $res, $name));
                } catch (HttpException $e) {
                    throw new HttpException(str_starts_with($e->getMessage(), "«$name»") ? $e->getMessage() : "«$name»: " . $e->getMessage(), $e->status, $e->errors);
                }
            }
        } catch (\Throwable $e) {
            // не отправили — снова черновик
            Database::pdo()->prepare('UPDATE ' . self::t('orders') . " SET sent_at = NULL WHERE id = ? AND dealer_id = ? AND status = 'draft' AND sent_at = ?")->execute([$id, (int)$d['id'], $now]);
            throw $e;
        }
        // Комплектация — по сегодняшней цене продажи; ориентир готовности — сегодня + срок изготовления;
        // заказ, возвращённый на правку, отправлен снова — изменение закрыто
        KitController::reprice($id);
        Database::pdo()->prepare("UPDATE " . self::t('orders') . " SET status = 'new', discount_pct = CASE WHEN change_state = 'returned' THEN discount_pct ELSE ? END, ready_estimate = ?,
                change_state = CASE WHEN change_state = 'returned' THEN NULL ELSE change_state END WHERE id = ? AND dealer_id = ?")
            ->execute([$d['discount'], self::readyIfToday(), $id, (int)$d['id']]);
        \App\Orders::onStatus($id, 'draft', 'new');
        $out = self::orderOut($d, $id);
        Audit::log('orders', $id, 'dealer_send', 'Дилер ' . $d['name'] . ' отправил заказ № ' . $o['number'] . ' — ' . number_format((float)$out['data']['total'], 0, ',', ' '), null, $id);
        return $out;
    }

    /**
     * GET /dealer/orders/{id}/kp — данные для КП дилера своему клиенту: его реквизиты, клиент, изделия и суммы по рознице
     * (цена дилера × (1 + наценка)). ?markup=N — наценка только для этого КП (не сохраняется). Цены дилера в КП нет.
     */
    public static function kp(Request $r, array $p): array
    {
        $d = self::current();
        $mk = self::markupIn($r->query['markup'] ?? null, 'markup');
        $o = self::orderOut($d, (int)$p['id'], $mk)['data'];
        $c = self::client((int)$d['client_id']);
        $set = self::settings(['kp_validity_days', 'currency', 'show_weight', 'show_thermal']);
        $date = date('Y-m-d');
        $days = max(1, min(3650, (int)($set['kp_validity_days'] ?? 14)));
        return ['data' => [
            'dealer' => ['name' => $d['kp_name'] ?: (string)$c['name'], 'phone' => $d['kp_phone'] ?: $c['phone'], 'address' => $d['kp_address'] ?: $c['address']],
            'number' => $o['dealer_ref'] ?: $o['number'], 'date' => $date, 'valid_until' => date('Y-m-d', strtotime("$date +$days days")),
            'currency' => $set['currency'] ?? '₸',
            'client' => ['name' => $o['end_client'], 'phone' => $o['end_phone'], 'address' => $o['end_address']],
            'markup_pct' => $o['markup_pct'],
            'items' => array_map(fn($it) => ['id' => $it['id'], 'name' => $it['name'], 'quantity' => $it['quantity'], 'unit_price' => $it['retail_unit'], 'total_price' => $it['retail_total'],
                'snapshot' => $it['snapshot'] ? array_intersect_key($it['snapshot'], array_flip(['geometry', 'description', 'system', 'totals'])) : null], $o['items']),
            'total' => $o['retail_total'],
            'show_weight' => ($set['show_weight'] ?? '0') === '1', 'show_thermal' => ($set['show_thermal'] ?? '0') === '1',
        ]];
    }

    // ---------- Комплектация заказа дилера ----------

    /** GET /dealer/kit-catalog — товары для комплектации (пена, ленты, анкеры, ручки…): id, артикул, название, единица, группа, цена. */
    public static function kitCatalog(): array
    {
        self::current();
        return ['data' => KitController::catalog(), 'currency' => CrmController::setting('currency') ?? '₸'];
    }

    /** Своя строка комплектации (в своём заказе, добавил сам дилер — строки менеджера ему не менять) с полями заказа — иначе 404. */
    private static function findKit(array $d, int $id): array
    {
        $s = Database::pdo()->prepare('SELECT k.*, o.status, o.sent_at, o.locked_at FROM ' . self::t('order_costs') . ' k JOIN ' . self::t('orders')
            . " o ON o.id = k.order_id WHERE k.id = ? AND k.kind = 'kit' AND k.by_dealer = 1 AND o.dealer_id = ?");
        $s->execute([$id, (int)$d['id']]);
        return $s->fetch() ?: throw new HttpException('Строка комплектации не найдена', 404);
    }

    /** Комплектацию дилер меняет только в своём черновике без замка (и в заказе, возвращённом на правку). */
    private static function assertKitEditable(array $o): void
    {
        if (!self::isDraft($o)) throw new HttpException('Заказ уже отправлен — комплектацию меняет менеджер завода', 409);
        if (!empty($o['locked_at'])) throw new HttpException(\App\Orders::LOCKED_MSG, 423);
    }

    /**
     * Правка комплектации под замком строки заказа (SELECT … FOR UPDATE): отправка заказа ждёт, черновик проверяется
     * заново — строка не попадёт в уже отправленный заказ, лимит строк не обойти параллельными запросами.
     * $fn(заказ). Заказ, возвращённый на правку (его уже видит менеджер), — правка в журнал заказа.
     */
    private static function kitTx(array $d, int $orderId, callable $fn): void
    {
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $s = $pdo->prepare('SELECT id, number, status, sent_at, locked_at, change_state FROM ' . self::t('orders') . ' WHERE id = ? AND dealer_id = ? FOR UPDATE');
            $s->execute([$orderId, (int)$d['id']]);
            $o = $s->fetch() ?: throw new HttpException('Заказ не найден', 404);
            self::assertKitEditable($o);
            $fn($o);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    /** Возвращённый на правку заказ: правка дилера — в журнал заказа. */
    private static function kitLog(array $d, array $o, int $lineId, string $action, string $text, ?array $diff = null): void
    {
        if (($o['change_state'] ?? null) !== 'returned') return;
        Audit::log('order_costs', $lineId, $action, 'Дилер ' . $d['name'] . ' (заказ на правке): ' . $text, $diff, (int)$o['id']);
    }

    /** POST /dealer/orders/{id}/kit — {article_id, qty}: товар в комплектацию (цена — из номенклатуры; есть — количество прибавится). → как GET /dealer/orders/{id}. */
    public static function storeKit(Request $r, array $p): array
    {
        $d = self::current();
        $o = self::findOrder($d, (int)$p['id']);
        self::assertKitEditable($o);
        $in = $r->json();
        self::kitTx($d, (int)$o['id'], function (array $o) use ($d, $in) {
            $lid = KitController::add((int)$o['id'], ['article_id' => $in['article_id'] ?? null, 'qty' => $in['qty'] ?? 1], true);
            $l = KitController::find($lid);
            self::kitLog($d, $o, $lid, 'create', 'комплектация — ' . $l['name'] . ', всего ' . (float)$l['qty'] . ' ' . ($l['unit'] ?: 'шт'));
        });
        http_response_code(201);
        return self::orderOut($d, (int)$o['id']);
    }

    /** PUT /dealer/kit/{id} — {qty}. → как GET /dealer/orders/{id}. */
    public static function updateKit(Request $r, array $p): array
    {
        $d = self::current();
        $l = self::findKit($d, (int)$p['id']);
        self::assertKitEditable($l);
        $in = $r->json();
        if (array_key_exists('qty', $in)) {
            self::kitTx($d, (int)$l['order_id'], function (array $o) use ($d, $l, $in) {
                $diff = KitController::change($l, ['qty' => $in['qty']], true);
                if ($diff) self::kitLog($d, $o, (int)$l['id'], 'update', 'комплектация — ' . $l['name'] . ', количество ' . (float)$l['qty'] . ' → ' . (float)$diff['qty'][1], $diff);
            });
        }
        return self::orderOut($d, (int)$l['order_id']);
    }

    /** DELETE /dealer/kit/{id} → как GET /dealer/orders/{id}. */
    public static function destroyKit(Request $r, array $p): array
    {
        $d = self::current();
        $l = self::findKit($d, (int)$p['id']);
        self::assertKitEditable($l);
        self::kitTx($d, (int)$l['order_id'], function (array $o) use ($d, $l) {
            KitController::remove($l);
            self::kitLog($d, $o, (int)$l['id'], 'delete', 'убрано из комплектации — ' . $l['name']);
        });
        return self::orderOut($d, (int)$l['order_id']);
    }

    /** GET /dealer/orders/{id}/kit-invoice — накладная на комплектацию своего заказа (как GET /orders/{id}/kit-invoice, без того, кто собирал). */
    public static function kitInvoice(Request $r, array $p): array
    {
        $d = self::current();
        $o = self::findOrder($d, (int)$p['id']);
        return ['data' => KitController::invoice($o, true)];
    }

    // ---------- Изменение отправленного заказа ----------

    /** Текст до N знаков (переводы строк — как есть); пусто — null. */
    private static function textIn(mixed $v, int $max): ?string
    {
        $s = is_scalar($v) ? trim(str_replace("\r", '', (string)$v)) : '';
        return $s === '' ? null : mb_substr($s, 0, $max);
    }

    /**
     * POST /dealer/orders/{id}/change-request — {comment}: дилер просит изменить отправленный заказ (менеджеру — уведомление).
     * Пока завод не ответил, можно дописать просьбу. На предложение завода (вернуть с доплатой) сначала ответить. → как GET /dealer/orders/{id}.
     */
    public static function changeRequest(Request $r, array $p): array
    {
        $d = self::current();
        $o = self::findOrder($d, (int)$p['id']);
        $id = (int)$o['id'];
        if (self::isDraft($o)) throw new HttpException('Заказ ещё не отправлен — измените его сами', 409);
        if (in_array($o['status'], ['done', 'lost'], true)) throw new HttpException('Заказ закрыт — его уже не изменить', 409);
        if (($o['change_state'] ?? null) === 'offered') throw new HttpException('Завод уже предложил вернуть заказ на правку — ответьте на предложение', 409);
        $text = self::textIn($r->json()['comment'] ?? null, 2000) ?? throw new HttpException('Напишите, что нужно изменить', 422, ['comment' => 'Напишите, что нужно изменить']);
        $s = Database::pdo()->prepare('UPDATE ' . self::t('orders') . " SET change_req = ?, change_req_at = CASE WHEN change_state = 'requested' AND change_req_at IS NOT NULL THEN change_req_at ELSE NOW() END, change_state = 'requested', change_fee = NULL, change_note = NULL,
                change_at = NULL, change_admin = NULL
            WHERE id = ? AND dealer_id = ? AND sent_at IS NOT NULL AND status NOT IN ('done', 'lost') AND (change_state IS NULL OR change_state <> 'offered')");
        $s->execute([$text, $id, (int)$d['id']]);
        if ($s->rowCount() !== 1) throw new HttpException('Заказ изменился — обновите страницу', 409);
        $shop = CrmController::inShop($id, (string)$o['number']);
        Audit::log('orders', $id, 'dealer_change', 'Дилер ' . $d['name'] . ' просит изменить заказ' . ($shop['in_shop'] ? ' (' . $shop['text'] . ')' : '') . ': ' . mb_substr($text, 0, 150),
            ['change_req' => [$o['change_req'] ?? null, $text]], $id);
        return self::orderOut($d, $id);
    }

    /**
     * Снять заказ с производства: убрать из заданий в цех, отметки этапов его изделий в этих заданиях — тоже (иначе
     * задание считало бы их выполненными); статус задания — по оставшимся отметкам. Выработка цеха на планшетах
     * (pw_shop_done — по ней платят) не удаляется. → номера заданий, откуда снят.
     */
    private static function takeOffProduction(int $orderId, string $number): array
    {
        $pdo = Database::pdo();
        $q = $pdo->prepare('SELECT j.* FROM ' . self::t('job_orders') . ' jo JOIN ' . self::t('jobs') . ' j ON j.id = jo.job_id WHERE jo.order_id = ? ORDER BY j.id');
        $q->execute([$orderId]);
        $jobs = $q->fetchAll();
        $like = addcslashes($number, '%_\\') . '/%';
        foreach ($jobs as $j) {
            $pdo->prepare('DELETE FROM ' . self::t('job_progress') . ' WHERE job_id = ? AND mark LIKE ?')->execute([(int)$j['id'], $like]);
            $pdo->prepare('DELETE FROM ' . self::t('job_orders') . ' WHERE job_id = ? AND order_id = ?')->execute([(int)$j['id'], $orderId]);
            $j['id'] = (int)$j['id'];
            ProductionController::mark($j, [], [], false); // статус задания по оставшимся изделиям
            // Материалы задания уже списаны со склада — списание не откатывается: остатки заказа вернуть на склад вручную
            // (иначе при новом задании материалы заказа спишутся второй раз)
            $issued = !empty($j['issued_at']) ? ' (материалы задания списаны — верните остатки заказа на склад вручную)' : '';
            Audit::log('jobs', $j['id'], 'update', "Заказ № $number снят с задания {$j['number']} — возвращён дилеру на правку$issued", null, $orderId);
        }
        return array_map(fn($j) => $j['number'] . (!empty($j['issued_at']) ? ' (материалы задания списаны — верните остатки заказа на склад вручную)' : ''), $jobs);
    }

    /**
     * Вернуть заказ дилеру на правку: черновик (sent_at — пусто, номер тот же), снять с производства, доплата — строкой
     * заказа. Условие «как было» ($from — статус, $state — состояние изменения или null — любое) — гонка с другим
     * запросом: изменилось — 409. $matchFee — и доплата та же, на которую согласился дилер. $notInShop — вернуть можно,
     * только если заказ не в цеху (вернул не администратор): проверка ещё раз внутри транзакции. Закрытый заказ не возвращается.
     * Всё — одной транзакцией; журнал статуса и фиксация — после.
     */
    private static function returnToDealer(array $o, ?string $state, float $fee, ?string $note, bool $matchFee = false, bool $notInShop = false): array
    {
        $id = (int)$o['id'];
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $s = $pdo->prepare('UPDATE ' . self::t('orders') . " SET status = 'draft', sent_at = NULL, change_state = 'returned', change_fee = ?, change_note = COALESCE(?, change_note),
                    change_at = NOW(), change_admin = NULL WHERE id = ? AND dealer_id IS NOT NULL AND sent_at IS NOT NULL AND status = ? AND status NOT IN ('done', 'lost')"
                . ($state !== null ? ' AND change_state = ?' : '') . ($matchFee ? ' AND change_fee = ?' : ''));
            $s->execute([$fee > 0 ? $fee : null, $note, $id, (string)$o['status'], ...($state !== null ? [$state] : []), ...($matchFee ? [$fee] : [])]);
            if ($s->rowCount() !== 1) throw new HttpException('Заказ изменился — обновите страницу', 409);
            // Строка заказа уже под замком: заказ тем временем ушёл в цех — вернуть может только администратор
            if ($notInShop && CrmController::inShop($id, (string)$o['number'])['in_shop']) {
                throw new HttpException('Заказ уже ушёл в цех — вернуть может администратор', 409);
            }
            $jobs = self::takeOffProduction($id, (string)$o['number']);
            if ($fee > 0) {
                $pdo->prepare('INSERT INTO ' . self::t('order_costs') . " (order_id, kind, name, qty, price, pct, billable, note) VALUES (?, 'change_fee', ?, 1, ?, NULL, 1, ?)")
                    ->execute([$id, self::FEE_NAME, $fee, $note !== null ? mb_substr($note, 0, 255) : null]);
            }
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
        \App\Orders::onStatus($id, (string)$o['status'], 'draft');
        return $jobs;
    }

    /**
     * POST /dealer/orders/{id}/change-accept — дилер согласен вернуть заказ на правку с доплатой (предложение завода):
     * заказ снимается с производства, доплата — строкой заказа (дилер её не удаляет), заказ снова черновик. → как GET /dealer/orders/{id}.
     */
    public static function changeAccept(Request $r, array $p): array
    {
        $d = self::current();
        $o = self::findOrder($d, (int)$p['id']);
        $id = (int)$o['id'];
        if (($o['change_state'] ?? null) !== 'offered' || self::isDraft($o)) throw new HttpException('Предложения вернуть заказ нет', 409);
        if (in_array($o['status'], ['done', 'lost'], true)) throw new HttpException('Заказ закрыт — его уже не изменить', 409);
        \App\Orders::assertUnlocked($id);
        // Дилер согласился на ту доплату, что видел: завод её поменял — пусть посмотрит заново
        $fee = round((float)$o['change_fee'], 2);
        $seen = $r->json()['fee'] ?? null;
        if (!is_numeric($seen) || abs(round((float)$seen, 2) - $fee) >= 0.005) throw new HttpException('Условия изменились — обновите страницу', 409);
        // Предложил не администратор, а заказ тем временем ушёл в цех — снять с производства может только администратор
        $notInShop = empty($o['change_admin']);
        if ($notInShop && CrmController::inShop($id, (string)$o['number'])['in_shop']) {
            throw new HttpException('Заказ уже ушёл в цех — согласуйте изменение с менеджером заново', 409);
        }
        $jobs = self::returnToDealer($o, 'offered', $fee, null, true, $notInShop);
        Audit::log('orders', $id, 'dealer_change', 'Дилер ' . $d['name'] . ' согласился вернуть заказ на правку' . ($fee > 0 ? ' с доплатой ' . number_format($fee, 0, ',', ' ') : '')
            . ($jobs ? ' — снят с задания ' . implode(', ', $jobs) : ''), ['change_state' => ['offered', 'returned']], $id);
        return self::orderOut($d, $id);
    }

    /** POST /dealer/orders/{id}/change-decline — дилер не согласен на доплату: заказ остаётся как есть. → как GET /dealer/orders/{id}. */
    public static function changeDecline(Request $r, array $p): array
    {
        $d = self::current();
        $o = self::findOrder($d, (int)$p['id']);
        $id = (int)$o['id'];
        $s = Database::pdo()->prepare('UPDATE ' . self::t('orders') . " SET change_state = 'declined', change_at = NOW() WHERE id = ? AND dealer_id = ? AND change_state = 'offered'");
        $s->execute([$id, (int)$d['id']]);
        if ($s->rowCount() !== 1) throw new HttpException('Предложения вернуть заказ нет', 409);
        Audit::log('orders', $id, 'dealer_change', 'Дилер ' . $d['name'] . ' отказался от доплаты — заказ остаётся как есть', ['change_state' => ['offered', 'declined']], $id);
        return self::orderOut($d, $id);
    }

    // ---------- Уведомления дилеру ----------

    /**
     * GET /dealer/inbox — события по своим заказам: готов (можно забирать), скоро готов (за dealer_ready_warn_days дней до
     * плановой или ориентировочной готовности), возвращён на правку, завод предлагает вернуть с доплатой, изменить нельзя.
     * Каждое событие: {id — постоянный ключ события (показать один раз), order_id, number, kind, text, date, end_client}.
     */
    public static function dealerInbox(): array
    {
        $d = self::current();
        $o = self::t('orders');
        $q = Database::pdo()->prepare("SELECT o.id, o.number, o.status, o.sent_at, o.ready_estimate, o.change_state, o.change_fee, o.change_note, o.change_at, o.end_client,
                (SELECT MAX(j.due_date) FROM " . self::t('job_orders') . ' jo JOIN ' . self::t('jobs') . " j ON j.id = jo.job_id WHERE jo.order_id = o.id) due,
                (SELECT MAX(a.created_at) FROM " . self::t('audit') . " a WHERE a.entity = 'orders' AND a.entity_id = o.id AND a.action = 'status') status_at
            FROM $o o WHERE o.dealer_id = ? AND (o.sent_at IS NOT NULL OR o.change_state IS NOT NULL) AND o.status <> 'lost' ORDER BY o.id DESC LIMIT 300");
        $q->execute([(int)$d['id']]);
        $today = date('Y-m-d');
        $warn = date('Y-m-d', strtotime('+' . self::warnDays() . ' days'));
        $old = date('Y-m-d H:i:s', strtotime('-30 days'));
        $cur = CrmController::setting('currency') ?? '₸';
        $out = [];
        $add = function (array $x, string $kind, string $key, string $text, ?string $date) use (&$out): void {
            $out[] = ['id' => "$kind:{$x['id']}" . ($key !== '' ? ":$key" : ''), 'order_id' => (int)$x['id'], 'number' => $x['number'], 'kind' => $kind,
                'text' => $text, 'date' => $date, 'end_client' => $x['end_client']];
        };
        foreach ($q->fetchAll() as $x) {
            $n = '№ ' . $x['number'];
            $st = (string)($x['change_state'] ?? '');
            $chAt = $x['change_at'] ? (string)$x['change_at'] : '';
            if ($st === 'returned' && empty($x['sent_at']) && $x['status'] === 'draft') {
                $add($x, 'returned', $chAt, "Заказ $n возвращён вам на правку" . ($x['change_note'] ? ': ' . $x['change_note'] : ' — исправьте и отправьте снова'), $chAt ?: null);
                continue;
            }
            if (empty($x['sent_at'])) continue;
            if ($st === 'offered') {
                $add($x, 'offered', $chAt, "Заказ $n уже в цеху: вернуть на правку можно с доплатой " . number_format((float)$x['change_fee'], 0, ',', ' ') . " $cur — ответьте в заказе", $chAt ?: null);
            } elseif ($st === 'declined' && $chAt >= $old) {
                $add($x, 'declined', $chAt, "Заказ $n изменить нельзя" . ($x['change_note'] ? ': ' . $x['change_note'] : ''), $chAt ?: null);
            }
            if ($x['status'] === 'ready') {
                $add($x, 'ready', '', "Заказ $n готов — можно забирать", $x['status_at'] ?: null);
            } elseif (!in_array($x['status'], ['installing', 'done', 'lost', 'draft'], true)) {
                // Скоро готов: плановая готовность цеха (срок задания), а пока задания нет — ориентир при отправке
                $est = (string)($x['due'] ?: $x['ready_estimate'] ?: '');
                if ($est !== '' && $est >= $today && $est <= $warn) {
                    $when = $est === $today ? 'сегодня' : ($est === date('Y-m-d', strtotime('+1 day')) ? 'завтра' : date('d.m', strtotime($est)));
                    $add($x, 'soon', $est, "Заказ $n будет готов ориентировочно $when", $est);
                }
            }
        }
        return ['data' => $out];
    }

    // ---------- Изделия в заказе дилера ----------

    /** Своя позиция (в своём заказе) с полями заказа для проверки — иначе 404. */
    private static function findItem(array $d, int $id): array
    {
        $s = Database::pdo()->prepare('SELECT c.id, c.order_id, c.position, c.name, c.quantity, c.construction, o.status, o.sent_at, o.locked_at, o.change_state FROM ' . self::t('calculations')
            . ' c JOIN ' . self::t('orders') . ' o ON o.id = c.order_id WHERE c.id = ? AND o.dealer_id = ?');
        $s->execute([$id, (int)$d['id']]);
        return $s->fetch() ?: throw new HttpException('Изделие не найдено', 404);
    }

    /** Заказ, возвращённый на правку (его уже видит менеджер): правка изделий дилером — в журнал заказа. */
    private static function itemLog(array $d, array $o, int $orderId, string $text): void
    {
        if (($o['change_state'] ?? null) === 'returned') Audit::log('orders', $orderId, 'dealer_edit', 'Дилер ' . $d['name'] . ' (заказ на правке): ' . $text, null, $orderId);
    }

    /** Менять состав можно только в своём черновике без замка. */
    private static function assertDraft(array $o): void
    {
        if (!self::isDraft($o)) throw new HttpException('Заказ уже отправлен — изделия меняет менеджер завода', 409);
        if (!empty($o['locked_at'])) throw new HttpException(\App\Orders::LOCKED_MSG, 423);
    }

    /** Тело сохранения позиции: название и конструкция дилера (по обычной цене), заказ — этот. */
    private static function itemIn(array $in, int $orderId): array
    {
        return ['revision' => $in['revision'] ?? null, 'name' => (string)($in['name'] ?? ''), 'order_id' => $orderId, 'construction' => self::clean($in['construction'] ?? null, self::installOn())];
    }

    /** GET /dealer/items/{id} — конструкция для правки в конструкторе (без наценок и своих цен). */
    public static function item(Request $r, array $p): array
    {
        $d = self::current();
        $it = self::findItem($d, (int)$p['id']);
        $locked = !empty($it['locked_at']);
        return ['data' => ['revision' => CalcController::revision($it), 'id' => (int)$it['id'], 'order_id' => (int)$it['order_id'], 'position' => (int)$it['position'], 'name' => $it['name'], 'quantity' => (int)$it['quantity'],
                'construction' => self::clean(json_decode((string)$it['construction'], true) ?: [], self::installOn()),
                'can_edit' => self::isDraft($it) && !$locked, 'order_locked' => $locked],
            'order_locked' => $locked];
    }

    /** POST /dealer/orders/{id}/items — {name, construction} → {data: {id, order_id}}. */
    public static function storeItem(Request $r, array $p): array
    {
        $d = self::current();
        $o = self::findOrder($d, (int)$p['id']);
        self::assertDraft($o);
        $in = $r->json();
        $saved = CalcController::saveItem(self::itemIn($in, (int)$o['id']), null, fn(Catalog $cat, array $res) => self::assertActive($cat, $res));
        self::syncDiscount($d, $o);
        self::itemLog($d, $o, (int)$o['id'], 'добавил изделие «' . mb_substr((string)($in['name'] ?? ''), 0, 80) . '»');
        http_response_code(201);
        return ['data' => $saved];
    }

    /** PUT /dealer/items/{id} — {name, construction} → {data: {id, order_id}}. Перенести в другой заказ нельзя. */
    public static function updateItem(Request $r, array $p): array
    {
        $d = self::current();
        $it = self::findItem($d, (int)$p['id']);
        self::assertDraft($it);
        $saved = CalcController::saveItem(self::itemIn($r->json(), (int)$it['order_id']), (int)$it['id'], fn(Catalog $cat, array $res) => self::assertActive($cat, $res));
        self::syncDiscount($d, self::findOrder($d, (int)$it['order_id']));
        self::itemLog($d, $it, (int)$it['order_id'], 'изменил изделие «' . mb_substr((string)$it['name'], 0, 80) . '»');
        return ['data' => $saved];
    }

    /** DELETE /dealer/items/{id} — из своего черновика. */
    public static function destroyItem(Request $r, array $p): array
    {
        $d = self::current();
        $it = self::findItem($d, (int)$p['id']);
        self::assertDraft($it);
        $out = CalcController::destroy($r, ['id' => (int)$it['id']]);
        self::itemLog($d, $it, (int)$it['order_id'], 'убрал изделие «' . mb_substr((string)$it['name'], 0, 80) . '»');
        return $out;
    }

    // ---------- Администрирование: дилеры ----------

    /** Строка дилера для администратора: фирма, скидка (своя и действующая), наценка, менеджер, реквизиты КП, входы, заказы, сумма, долг. */
    private static function adminRow(array $x, array $sums): array
    {
        return [
            'id' => (int)$x['id'], 'client_id' => (int)$x['client_id'], 'name' => $x['name'], 'phone' => $x['phone'], 'address' => $x['address'],
            'contact_person' => $x['contact_person'], 'email' => $x['email'], 'bin_iin' => $x['bin_iin'],
            'discount_pct' => $x['discount_pct'] !== null ? (float)$x['discount_pct'] : null, 'discount_eff' => self::discountOf($x),
            'markup_pct' => $x['markup_pct'] !== null ? (float)$x['markup_pct'] : null,
            'manager_id' => $x['manager_id'] !== null ? (int)$x['manager_id'] : null, 'manager_name' => $x['manager_name'],
            'kp_name' => $x['kp_name'], 'kp_phone' => $x['kp_phone'], 'kp_address' => $x['kp_address'], 'note' => $x['note'],
            'active' => (int)$x['active'], 'created_at' => $x['created_at'],
            'logins' => (int)$x['logins'], 'logins_active' => (int)$x['logins_active'], 'orders' => (int)$x['orders_count'], 'drafts' => (int)$x['drafts_count'],
            'total' => round($sums[(int)$x['client_id']]['total'] ?? 0, 2), 'debt' => round($sums[(int)$x['client_id']]['debt'] ?? 0, 2),
        ];
    }

    /** Дилеры с фирмой, менеджером, числом входов и заказов (один или все). */
    private static function adminRows(?int $id = null): array
    {
        $u = self::t('users');
        $o = self::t('orders');
        $s = Database::pdo()->prepare('SELECT d.*, c.name, c.phone, c.address, c.contact_person, c.email, c.bin_iin, m.name AS manager_name,
                (SELECT COUNT(*) FROM ' . $u . ' x WHERE x.dealer_id = d.id) logins, (SELECT COUNT(*) FROM ' . $u . ' x WHERE x.dealer_id = d.id AND x.active = 1) logins_active,
                (SELECT COUNT(*) FROM ' . $o . ' y WHERE y.dealer_id = d.id AND y.sent_at IS NOT NULL) orders_count,
                (SELECT COUNT(*) FROM ' . $o . ' y WHERE y.dealer_id = d.id AND y.sent_at IS NULL) drafts_count
            FROM ' . self::t('dealers') . ' d JOIN ' . self::t('clients') . ' c ON c.id = d.client_id LEFT JOIN ' . $u . ' m ON m.id = d.manager_id'
            . ($id ? ' WHERE d.id = ?' : '') . ' ORDER BY d.active DESC, c.name');
        $s->execute($id ? [$id] : []);
        $rows = $s->fetchAll();
        $sums = $rows ? CrmController::clientSums(array_map(fn($x) => (int)$x['client_id'], $rows)) : [];
        return array_map(fn($x) => self::adminRow($x, $sums), $rows);
    }

    /**
     * GET /dealer-orders/new — уведомление менеджеру: заказы дилеров, отправленные на завод и ещё не принятые (статус «новый»).
     * Кому: менеджеру заказа (менеджер дилера); заказ без менеджера — тем, кто видит все заказы. Принял заказ (сменил статус) — уведомление ушло.
     */
    public static function inbox(): array
    {
        $uid = (int)(Auth::id() ?? 0);
        $where = 'o.manager_id = ?';
        if (Auth::allOrders()) $where = '(o.manager_id = ? OR o.manager_id IS NULL)';
        // kind: new — новый заказ, change — дилер просит изменить отправленный заказ; key — постоянный ключ события (показать один раз)
        $rows = array_merge(array_map(fn($o) => $o + ['kind' => 'new', 'at' => (string)$o['sent_at']], CrmController::dealerNewRows($where, [$uid])),
            array_map(fn($o) => $o + ['kind' => 'change', 'at' => (string)$o['change_req_at']], CrmController::dealerChangeRows($where, [$uid])));
        usort($rows, fn($x, $y) => strcmp($y['at'], $x['at']) ?: $y['id'] <=> $x['id']);
        return ['data' => array_map(fn($o) => ['id' => (int)$o['id'], 'number' => $o['number'], 'sent_at' => $o['sent_at'], 'total' => (float)$o['total'],
            'end_client' => $o['end_client'], 'dealer' => (string)($o['client_name'] ?? ''), 'kind' => $o['kind'],
            'key' => $o['kind'] === 'new' ? 'new:' . $o['id'] . ':' . $o['sent_at'] : 'change:' . $o['id'] . ':' . $o['change_req_at'],
            'change_req' => $o['kind'] === 'change' ? $o['change_req'] : null, 'change_req_at' => $o['kind'] === 'change' ? $o['change_req_at'] : null], array_slice($rows, 0, 50))];
    }

    // ---------- Менеджер: изменение заказа дилера ----------

    /** Заказ дилера для менеджера (доступ — как к заказу; не дилера — 422). */
    private static function managerOrder(int $id): array
    {
        $o = CrmController::head($id);
        if (empty($o['dealer_id'])) throw new HttpException('Это не заказ дилера', 422);
        return $o;
    }

    /**
     * POST /orders/{id}/return-edit — {fee?, note?}: вернуть отправленный заказ дилеру на правку (право «заказы»).
     * Заказ не в цеху — менеджер возвращает сам: заказ снова черновик дилера (номер тот же), дилер исправит и отправит снова.
     * В цеху (в задании, с отметками цеха) — только администратор: заказ снимается с производства. fee > 0 — сначала
     * предложение дилеру вернуть с доплатой (change_state = offered): согласится — заказ вернётся, доплата встанет строкой
     * заказа; откажется — заказ остаётся как есть. → как GET /orders/{id}.
     */
    public static function returnForEdit(Request $r, array $p): array
    {
        $o = self::managerOrder((int)$p['id']);
        $id = (int)$o['id'];
        if (empty($o['sent_at'])) throw new HttpException('Заказ и так у дилера — ещё не отправлен', 409);
        if (in_array($o['status'], ['done', 'lost'], true)) throw new HttpException('Заказ закрыт — вернуть на правку нельзя', 409);
        \App\Orders::assertUnlocked($id);
        $in = $r->json();
        $fee = is_numeric($in['fee'] ?? null) ? round((float)$in['fee'], 2) : 0.0;
        if ($fee < 0 || !CrmController::isMoney($fee)) throw new HttpException('Проверьте доплату', 422, ['fee' => 'Доплата — число от 0']);
        $note = self::textIn($in['note'] ?? null, 2000);
        $shop = CrmController::inShop($id, (string)$o['number']);
        $admin = Auth::can('system');
        if ($shop['in_shop'] && !$admin) throw new HttpException('Заказ уже в цеху (' . $shop['text'] . ') — вернуть может администратор', 403);
        if ($fee > 0) {
            $s = Database::pdo()->prepare('UPDATE ' . self::t('orders') . " SET change_state = 'offered', change_fee = ?, change_note = ?, change_at = NOW(), change_admin = ?
                WHERE id = ? AND dealer_id IS NOT NULL AND sent_at IS NOT NULL AND status = ? AND status NOT IN ('done', 'lost')");
            $s->execute([$fee, $note, $admin && $shop['in_shop'] ? 1 : null, $id, (string)$o['status']]);
            if ($s->rowCount() !== 1) throw new HttpException('Заказ изменился — обновите страницу', 409);
            Audit::log('orders', $id, 'dealer_offer', 'Дилеру предложено вернуть заказ на правку с доплатой ' . number_format($fee, 0, ',', ' ')
                . ($shop['in_shop'] ? ' (' . $shop['text'] . ')' : ''), ['change_state' => [$o['change_state'] ?? null, 'offered'], 'change_fee' => [$o['change_fee'] ?? null, $fee]], $id);
        } else {
            $jobs = self::returnToDealer($o, null, 0.0, $note, false, !$admin);
            Audit::log('orders', $id, 'dealer_return', 'Заказ возвращён дилеру на правку' . ($jobs ? ' — снят с задания ' . implode(', ', $jobs) : '')
                . ($note !== null ? ': ' . mb_substr($note, 0, 120) : ''), ['change_state' => [$o['change_state'] ?? null, 'returned']], $id);
        }
        return CrmController::order($r, ['id' => $id]);
    }

    /** POST /orders/{id}/change-decline — {note}: отказать дилеру в изменении (или отозвать предложение с доплатой). → как GET /orders/{id}. */
    public static function declineChange(Request $r, array $p): array
    {
        $o = self::managerOrder((int)$p['id']);
        $id = (int)$o['id'];
        $note = self::textIn($r->json()['note'] ?? null, 2000);
        $s = Database::pdo()->prepare('UPDATE ' . self::t('orders') . " SET change_state = 'declined', change_note = ?, change_fee = NULL, change_at = NOW(), change_admin = NULL
            WHERE id = ? AND change_state IN ('requested', 'offered')");
        $s->execute([$note, $id]);
        if ($s->rowCount() !== 1) throw new HttpException('Просьбы изменить заказ нет', 409);
        Audit::log('orders', $id, 'dealer_change', 'Дилеру отказано в изменении заказа' . ($note !== null ? ': ' . mb_substr($note, 0, 150) : ''),
            ['change_state' => [$o['change_state'] ?? null, 'declined']], $id);
        return CrmController::order($r, ['id' => $id]);
    }

    /** GET /dealers — все дилеры; общая скидка и монтаж — из настроек «Дилеры». */
    public static function index(): array
    {
        return ['data' => self::adminRows(), 'default_discount_pct' => self::discountOf([]), 'install' => self::installOn(), 'pay_intents' => self::opts(self::PAY_INTENTS)];
    }

    /** GET /dealers/{id} — карточка с входами дилера. */
    public static function show(Request $r, array $p): array
    {
        $row = self::adminRows((int)$p['id'])[0] ?? throw new HttpException('Дилер не найден', 404);
        $q = Database::pdo()->prepare('SELECT id, login, name, phone, active, last_login_at FROM ' . self::t('users') . ' WHERE dealer_id = ? ORDER BY active DESC, name');
        $q->execute([$row['id']]);
        $row['users'] = array_map(fn($u) => ['id' => (int)$u['id'], 'login' => $u['login'], 'name' => $u['name'], 'phone' => $u['phone'], 'active' => (int)$u['active'],
            'last_login_at' => $u['last_login_at']], $q->fetchAll());
        return ['data' => $row];
    }

    /** Поля дилера от администратора (только переданные). Скидку меняет только право «компания» ($was — дилер до правки). */
    private static function adminFields(array $in, ?array $was = null): array
    {
        $out = [];
        $err = [];
        if (array_key_exists('discount_pct', $in)) {
            $v = $in['discount_pct'];
            if ($v === null || $v === '') $out['discount_pct'] = null;
            elseif (!is_numeric($v) || (float)$v < 0 || (float)$v > 100) $err['discount_pct'] = 'Скидка 0–100 % (пусто — общая)';
            else $out['discount_pct'] = round((float)$v, 2);
            $old = $was['discount_pct'] ?? null;
            if (!isset($err['discount_pct']) && ($old === null || $old === '' ? null : round((float)$old, 2)) !== $out['discount_pct'] && !Auth::can('company')) {
                throw new HttpException('Скидку дилера меняет только тот, у кого есть право «компания, документы, шаблоны». Обратитесь к администратору', 403);
            }
        }
        if (array_key_exists('markup_pct', $in)) {
            try { $out['markup_pct'] = self::markupIn($in['markup_pct'], 'markup_pct'); } catch (HttpException $e) { $err['markup_pct'] = 'Наценка 0–1000 %'; }
        }
        if (array_key_exists('manager_id', $in)) {
            $mid = (int)($in['manager_id'] ?? 0);
            if ($mid) {
                $q = Database::pdo()->prepare('SELECT COUNT(*) FROM ' . self::t('users') . " WHERE id = ? AND active = 1 AND role NOT IN ('worker', 'dealer')");
                $q->execute([$mid]);
                if (!(int)$q->fetchColumn()) $err['manager_id'] = 'Менеджер не найден или выключен';
            }
            $out['manager_id'] = $mid ?: null;
        }
        foreach (['kp_name' => 160, 'kp_phone' => 60, 'kp_address' => 255, 'note' => 4000] as $k => $max) {
            if (array_key_exists($k, $in)) $out[$k] = ($v = trim(str_replace("\r", '', (string)$in[$k]))) === '' ? null : mb_substr($v, 0, $max);
        }
        if (array_key_exists('active', $in)) $out['active'] = $in['active'] ? 1 : 0;
        if ($err) throw new HttpException('Проверьте поля', 422, $err);
        return $out;
    }

    /** Поля фирмы дилера (pw_clients), которые меняются из карточки дилера. */
    private const CLIENT_KEYS = ['name', 'phone', 'address', 'contact_person', 'email', 'bin_iin'];

    /**
     * POST /dealers — новый дилер: фирма в клиентах создаётся (name обязательно, phone, address, contact_person, email, bin_iin)
     * или берётся существующая (client_id). Плюс поля дилера (adminFields). → как GET /dealers/{id}.
     */
    public static function store(Request $r): array
    {
        $in = $r->json();
        $f = self::adminFields($in);
        $pdo = Database::pdo();
        $cid = (int)($in['client_id'] ?? 0);
        if ($cid) {
            if (!self::client($cid)['name']) throw new HttpException('Клиент не найден', 422);
            $q = $pdo->prepare('SELECT COUNT(*) FROM ' . self::t('dealers') . ' WHERE client_id = ?');
            $q->execute([$cid]);
            if ((int)$q->fetchColumn()) throw new HttpException('Этот клиент уже дилер', 409);
        }
        $pdo->beginTransaction();
        try {
            if (!$cid) {
                $c = CrmController::cleanClient(['type' => 'company', 'source' => 'Дилер'] + array_intersect_key($in, array_flip(self::CLIENT_KEYS)));
                $cols = array_keys($c);
                $pdo->prepare('INSERT INTO ' . self::t('clients') . ' (`' . implode('`,`', $cols) . '`) VALUES (' . implode(',', array_fill(0, count($cols), '?')) . ')')->execute(array_values($c));
                $cid = (int)$pdo->lastInsertId();
            }
            $row = ['client_id' => $cid] + $f;
            $cols = array_keys($row);
            $pdo->prepare('INSERT INTO ' . self::t('dealers') . ' (`' . implode('`,`', $cols) . '`) VALUES (' . implode(',', array_fill(0, count($cols), '?')) . ')')->execute(array_values($row));
            $id = (int)$pdo->lastInsertId();
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
        Audit::log('dealers', $id, 'create', 'Дилер ' . self::client($cid)['name']);
        http_response_code(201);
        return self::show($r, ['id' => $id]);
    }

    /** PUT /dealers/{id} — поля дилера и его фирмы (name, phone, address, contact_person, email, bin_iin — в клиенте). → как GET /dealers/{id}. */
    public static function update(Request $r, array $p): array
    {
        $id = (int)$p['id'];
        $q = Database::pdo()->prepare('SELECT * FROM ' . self::t('dealers') . ' WHERE id = ?');
        $q->execute([$id]);
        $was = $q->fetch() ?: throw new HttpException('Дилер не найден', 404);
        $in = $r->json();
        $f = self::adminFields($in, $was);
        $own = array_intersect_key($in, array_flip(self::CLIENT_KEYS));
        $pdo = Database::pdo();
        if ($own) {
            // Проверка — как у клиента (название, e-mail, БИН), меняются только переданные поля
            $cur = self::client((int)$was['client_id']);
            $c = array_intersect_key(CrmController::cleanClient(['type' => 'company'] + $own + $cur), $own);
            $set = implode(', ', array_map(fn($k) => "`$k` = ?", array_keys($c)));
            $pdo->prepare('UPDATE ' . self::t('clients') . " SET $set WHERE id = ?")->execute([...array_values($c), (int)$was['client_id']]);
        }
        if ($f) {
            $set = implode(', ', array_map(fn($k) => "`$k` = ?", array_keys($f)));
            $pdo->prepare('UPDATE ' . self::t('dealers') . " SET $set WHERE id = ?")->execute([...array_values($f), $id]);
        }
        if ($own || $f) {
            $what = array_map(fn($k) => ['discount_pct' => 'скидка', 'markup_pct' => 'наценка', 'manager_id' => 'менеджер', 'active' => 'включён', 'note' => 'заметка'][$k] ?? $k,
                array_keys($f + $own));
            Audit::log('dealers', $id, 'update', 'Дилер ' . self::client((int)$was['client_id'])['name'] . ': ' . implode(', ', $what), Audit::diff($was, $f) ?: null);
        }
        return self::show($r, ['id' => $id]);
    }
}
