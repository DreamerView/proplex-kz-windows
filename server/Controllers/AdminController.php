<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Database;
use App\HttpException;
use App\Request;

/**
 * Редактирование справочников и настроек: белый список таблиц и полей с типами.
 * Типы: s — обязательная строка, so — необязательная строка, t — длинный текст,
 * i — целое, in — целое или NULL, f — неотрицательное число, b — флаг.
 */
final class AdminController
{
    private const TABLES = [
        'systems' => [
            'code' => 's', 'brand' => 'so', 'brand_id' => 'in', 'openings' => 'so', 'name' => 's', 'kind' => 's', 'depth_mm' => 'i', 'chambers' => 'i', 'glass_min' => 'i', 'glass_max' => 'i',
            'frame_h' => 'i', 'sash_h' => 'i', 'mullion_h' => 'i', 'sash_overlap' => 'i', 'glass_bite' => 'f', 'glass_gap' => 'fn',
            'mullion_add' => 'sn', 'sash_mullion_add' => 'fn', 'mullion_joint' => 's', 'threshold_h' => 'i', 'threshold_add' => 'in', 'weld_allow' => 'in', 'reinf_inset' => 'in', 'reinf_inset_mullion' => 'in', 'screw_step_frame' => 'in', 'screw_step_sash' => 'in', 'screw_step_mullion' => 'in', 'max_sash_w' => 'i', 'max_sash_h' => 'i',
            'max_sash_kg' => 'i', 'r_value' => 'f', 'active' => 'b', 'sort' => 'i', 'seal_pulled' => 'b', 'seal_pulled_pct' => 'f', 'seal_rules' => 'b', 'hw_axis' => 'in', 'door_backset' => 'in', 'bead_table' => 'b',
            // Геометрия систем со створкой по наружной кромке (пусто — общее правило): см. миграцию 091
            'shtulp_gap' => 'in', 'shtulp_add' => 'sn', 'bead_add' => 'fn', 'falz_deduct' => 'in', 'threshold_overlap' => 'in', 'reinf_inset_sash' => 'in', 'reinf_inset_sq' => 'in',
            // Алюминий (миграция 093): материал профиля, цена за кг, штапик встык
            'material' => 's', 'thermal' => 'so', 'price_kg' => 'fn', 'price_kg_cur' => 's', 'bead_butt' => 'fn', 'data_status' => 's', 'data_source' => 'so', 'data_note' => 'so', 'alu_evidence'=>'json',
        ],
        'articles' => [
            'system_id' => 'in', 'supplier_id' => 'in', 'role' => 's', 'category' => 'so', 'sku' => 's', 'name' => 's', 'unit' => 's', 'price' => 'f', 'lam_price' => 'fn', 'waste_pct' => 'f',
            'thickness_mm' => 'fn', 'weight_kg_m' => 'fn', 'j_cm4' => 'fn', 'currency' => 's', 'addon_size' => 'in', 'conn_kind' => 'so', 'conn_face_in' => 'in', 'conn_face_out' => 'in', 'conn_depth_diff' => 'in', 'conn_width' => 'fn', 'conn_engage' => 'fn', 'conn_axis' => 'fn', 'conn_axis_out' => 'fn', 'conn_axis_in' => 'fn', 'pack_qty' => 'fn',
            'glass_from' => 'in', 'glass_to' => 'in', 'whip_len' => 'in', 'note' => 'so', 'active' => 'b', 'data_status' => 's', 'data_source' => 'so',
            // Спейсер стеклопакета и его соединители: ширина рамки, вид, бутил нанесён, сборка рамки
            'spacer_w' => 'fn', 'spacer_kind' => 'so', 'spacer_butyl' => 'b', 'spacer_build' => 'so',
            // Комплектация дилерам: продаётся дилерам, цена продажи (тенге; пусто — не предлагается)
            'dealer_sale' => 'b', 'dealer_price' => 'fn',
            'shape' => 'so', 'dims' => 'so', 'chamber_w' => 'fn', 'chamber_h' => 'fn', 'fit_ids' => 'so', 'fit_brand' => 'so', 'count_mode' => 's', 'ext_code' => 'so', 'fit_depth' => 'in', 'reinf_cat_id' => 'in', 'reinf_id' => 'in', 'reinf_off' => 'in',
        ],
        'reinf_catalog' => [
            'code' => 's', 'sku' => 's', 'shape' => 'so', 'dims' => 'so', 'thickness_mm' => 'fn', 'weight_kg_m' => 'fn', 'j_cm4' => 'fn', 'currency' => 's', 'price' => 'f',
            'supplier_id' => 'in', 'whip_len' => 'in', 'note' => 'so', 'active' => 'b', 'fit_profiles' => 'so', 'fit_ok' => 'so',
        ],
        'glass' => ['name' => 's', 'kind' => 's', 'category' => 's', 'subgroup' => 'so', 'tint' => 'hex', 'supplier_id' => 'in', 'formula' => 's', 'thickness' => 'i', 'chambers' => 'i', 'price_m2' => 'f', 'igu_own' => 'b', 'weight_m2' => 'f', 'r_value' => 'f', 'min_area' => 'f', 'note' => 'so', 'sort' => 'i', 'active' => 'b'],
        'product_templates' => ['name' => 's', 'grp' => 's', 'construction' => 'json', 'geometry' => 'json', 'sort' => 'i'],
        'hw_options' => ['grp' => 's', 'choice' => 's', 'code' => 'so', 'name' => 's', 'descr' => 'so', 'icon' => 'so', 'applies' => 's', 'per' => 's', 'price' => 'f', 'is_default' => 'b', 'sort' => 'i', 'active' => 'b',
            'place' => 's', 'w_from' => 'in', 'w_to' => 'in', 'h_from' => 'in', 'h_to' => 'in'],
        // Номенклатура фурнитуры: каталоги, товары, состав опций
        'brands' => ['kind' => 's', 'name' => 's', 'country' => 'so', 'site' => 'so', 'note' => 'so', 'sort' => 'i', 'active' => 'b'],
        'hw_catalogs' => ['name' => 's', 'brand' => 'so', 'brand_id' => 'in', 'kind' => 's', 'supplier_id' => 'in', 'currency' => 's', 'note' => 'so', 'sort' => 'i', 'active' => 'b'],
        'hw_articles' => ['catalog_id' => 'i', 'grp' => 's', 'slot' => 'so', 'sku' => 's', 'name' => 's', 'unit' => 's', 'price' => 'f', 'pack_qty' => 'fn',
            'screws' => 'i', 'screw_id' => 'in', 'locks' => 'i', 'axis' => 'so', 'ffb_from' => 'in', 'ffb_to' => 'in', 'ffh_from' => 'in', 'ffh_to' => 'in',
            'part_len' => 'in', 'max_kg' => 'in', 'mount_on' => 's', 'color' => 'so', 'note' => 'so', 'sort' => 'i', 'active' => 'b', 'cam' => 'so', 'hand' => 'so',
            // Свой поставщик товара (пусто — поставщик каталога): петли, ручки, цилиндры одного набора — у разных поставщиков
            'supplier_id' => 'in'],
        // Параметры комплектации набора фурнитуры (конфигуратор): код, значения «код=название|…», по умолчанию, связь с опциями
        'hw_params' => ['hardware_id' => 'i', 'code' => 's', 'name' => 's', 'vals' => 't', 'def' => 'so', 'from_opt' => 'so', 'per_sash' => 'b', 'note' => 'so', 'sort' => 'i'],
        'hw_option_items' => ['option_id' => 'i', 'article_id' => 'i', 'qty' => 'f', 'per' => 's', 'note' => 'so', 'sort' => 'i'],
        'glass_bars' => ['name' => 's', 'kind' => 's', 'sku' => 'so', 'width_mm' => 'f', 'color' => 'so', 'hex' => 's', 'sides' => 'i', 'price_m' => 'f', 'cross_price' => 'f', 'note' => 'so', 'sort' => 'i', 'active' => 'b'],
        'glass_options' => ['code' => 'so', 'name' => 's', 'descr' => 'so', 'icon' => 'so', 'price_m2' => 'f', 'price_pcs' => 'f', 'min_area' => 'f', 'panel' => 'b', 'sort' => 'i', 'active' => 'b'],
        'mosq_systems' => ['name' => 's', 'placement' => 's', 'frame_w' => 'i', 'cut_angle' => 'i', 'corner_deduct' => 'i', 'cross_from' => 'in', 'cross_deduct' => 'in', 'cross_conn_id' => 'in', 'profile_id' => 'in', 'corner_id' => 'in', 'cord_id' => 'in', 'mount_id' => 'in', 'mount_qty' => 'i',
            'handle_id' => 'in', 'handle_qty' => 'i', 'size_add' => 'i', 'cloth_add' => 'in', 'labor' => 'f', 'is_default' => 'b', 'active' => 'b', 'sort' => 'i'],
        'glazing_rules' => ['system_id' => 'in', 'name' => 's', 'profile' => 's', 'glass_from' => 'fn', 'glass_to' => 'fn', 'article_id' => 'i', 'basis' => 's',
            'qty' => 'f', 'size_mm' => 'f', 'note' => 'so', 'active' => 'b', 'sort' => 'i'],
        'mosq_kit' => ['system_id' => 'i', 'article_id' => 'i', 'per' => 's', 'qty' => 'f', 'note' => 'so', 'sort' => 'i'],
        // Штапик × уплотнитель остекления → толщина заполнения (таблица техкаталога по системе)
        'bead_fit' => ['system_id' => 'i', 'bead_id' => 'i', 'seal_id' => 'i', 'glass_from' => 'f', 'glass_to' => 'f', 'note' => 'so', 'active' => 'b', 'sort' => 'i'],
        // Монтаж: типы стены, слои шва, услуги (доставка, кран…)
        'wall_types' => ['name' => 's', 'rate_pct' => 'f', 'fix_grp' => 'so', 'embed_mm' => 'i',
            'gap_side' => 'in', 'gap_top' => 'in', 'gap_bottom' => 'in', 'note' => 'so', 'is_default' => 'b', 'active' => 'b', 'sort' => 'i'],
        'mount_fixings' => ['grp' => 's', 'kind' => 's', 'article_id' => 'i', 'length_mm' => 'in', 'step_mm' => 'i', 'offset_mm' => 'i',
            'add_article_id' => 'in', 'add_qty' => 'f', 'active' => 'b', 'sort' => 'i'],
        'seam_layers' => ['layer' => 's', 'name' => 's', 'article_id' => 'in', 'per' => 's', 'qty' => 'f', 'is_default' => 'b', 'active' => 'b', 'sort' => 'i'],
        'install_services' => ['name' => 's', 'unit' => 's', 'price' => 'f', 'per' => 's', 'qty' => 'f', 'note' => 'so', 'active' => 'b', 'sort' => 'i'],
        'mosq_meshes' => ['name' => 's', 'price_m2' => 'f', 'waste_pct' => 'f', 'roll_w' => 'in', 'roll_len' => 'in', 'note' => 'so', 'is_default' => 'b', 'active' => 'b', 'sort' => 'i'],
        'hw_items' => ['hardware_id' => 'i', 'article_id' => 'in', 'opening' => 's', 'sku' => 'so', 'name' => 's', 'unit' => 's', 'qty' => 'f', 'price' => 'f',
            'w_from' => 'in', 'w_to' => 'in', 'h_from' => 'in', 'h_to' => 'in', 'screws' => 'i', 'screw_id' => 'in', 'locks' => 'i', 'lock_side' => 's', 'mount_on' => 's', 'color_by' => 'so', 'note' => 'so', 'sort' => 'i', 'active' => 'b',
            'part_len' => 'in', 'part_len2' => 'in', 'part_from' => 'in', 'cam_pos' => 'so', 'per' => 's', 'strike_own' => 'b',
            'slot' => 'so', 'kg_from' => 'in', 'kg_to' => 'in', 'opt' => 'so'],
        'hardware' => [
            'name' => 's', 'brand_id' => 'in', 'kind' => 's', 'supplier_id' => 'in', 'price_turn' => 'f', 'price_tilt_turn' => 'f', 'price_tilt' => 'f', 'price_handle' => 'f', 'price_mid_lock' => 'f',
            'price_lock' => 'f', 'price_cylinder' => 'f', 'price_hinge' => 'f', 'price_closer' => 'f', 'hinge_4_from' => 'i',
            'mid_lock_from' => 'i', 'mid_lock_step' => 'i', 'max_sash_kg' => 'i', 'falz_deduct' => 'i', 'active' => 'b', 'note' => 'so',
        ],
        'colors' => ['name' => 's', 'code' => 'so', 'hex' => 'hex', 'texture' => 's', 'base' => 's', 'price_per_m' => 'f', 'lam_pct' => 'f', 'mass' => 'b', 'mass_pct' => 'f', 'active' => 'b'],
        'sash_limits' => [
            'system_id' => 'in', 'sash_type' => 's', 'min_w' => 'i', 'max_w' => 'i', 'min_h' => 'i', 'max_h' => 'i', 'max_ratio' => 'f', 'active' => 'b',
        ],
        'kit_rules' => [
            'name' => 's', 'system_id' => 'in', 'article_id' => 'i', 'per' => 's', 'qty' => 'f', 'step_mm' => 'in', 'offset_mm' => 'i', 'min_qty' => 'i',
            'cond' => 's', 'round_up' => 'b', 'note' => 'so', 'active' => 'b', 'sort' => 'i',
        ],
        'hw_kits' => ['name' => 's', 'brand' => 'so', 'sku' => 'so', 'opening' => 's', 'kg_to' => 'in', 'kg_2' => 'in', 'shape' => 'so', 'size_mm' => 'in', 'price' => 'f', 'price_black' => 'f', 'note' => 'so',
            'data_status' => 's', 'data_source' => 'so', 'sort' => 'i', 'active' => 'b'],
        'coatings' => ['name' => 's', 'kind' => 's', 'hex' => 'so', 'price_mode' => 's', 'price' => 'f', 'note' => 'so', 'sort' => 'i', 'active' => 'b'],
        'acc_colors' => ['element' => 's', 'name' => 's', 'hex' => 'hex', 'price_add' => 'f', 'is_default' => 'b', 'sort' => 'i', 'active' => 'b', 'material' => 'so'],
        'doc_templates' => ['type' => 's', 'name' => 's', 'client_type' => 's', 'body' => 'lt', 'is_default' => 'b', 'active' => 'b'],
        'stages' => ['code' => 's', 'name' => 's', 'hint' => 'so', 'sort' => 'i', 'active' => 'b'],
        'suppliers' => ['name' => 's', 'contact' => 'so', 'phone' => 'so', 'email' => 'so', 'notes' => 'so', 'active' => 'b'],
        // Форматы листов стекла для раскроя (шаблоны)
        'glass_sheets' => ['name' => 's', 'w' => 'i', 'h' => 'i', 'glass' => 'so', 'note' => 'so', 'sort' => 'i', 'active' => 'b'],
        // Цех на планшете: участки, что они видят, связанный этап доски и сдельная расценка
        'shop_stations' => ['code' => 's', 'name' => 's', 'icon' => 'so', 'view' => 's', 'stage' => 'so', 'rate' => 'f', 'rate_per' => 's', 'sort' => 'i', 'active' => 'b'],
        'settings' => ['value' => 't'],
    ];

    /** Допустимые значения перечислений — проверяются на сервере. */
    private const ENUMS = [
        'sash_limits.sash_type' => ['turn', 'tilt_turn', 'tilt', 'door'],
        'systems.kind' => ['window', 'door', 'facade'],
        'glass_bars.kind' => ['inside', 'glued'],
        'systems.material' => ['pvc', 'alu'],
        'systems.data_status' => ['ok', 'est'],
        'hw_kits.opening' => ['turn', 'tilt_turn', 'tilt', 'slide', 'door', 'door_hinge', 'door_handle', 'door_lock', 'door_cyl', 'door_strike', 'door_closer', 'slide_handle'],
        'hw_kits.data_status' => ['ok', 'est'],
        'coatings.kind' => ['ral', 'muar', 'anod', 'wood'],
        'coatings.price_mode' => ['kg', 'm', 'pct', 'none'],
        'systems.price_kg_cur' => ['KZT', 'USD', 'RUB'],
        'articles.data_status' => ['ok', 'est'],
        'brands.kind' => ['profile', 'hardware'],
        'colors.texture' => ['plain', 'wood'],
        'colors.base' => ['white', 'brown', 'caramel'],
        'doc_templates.type' => ['contract'],
        'doc_templates.client_type' => ['any', 'person', 'company', 'object'],
        'acc_colors.element' => ['handle', 'seal', 'hinge_cover', 'sill', 'drip', 'mosquito'],
        'systems.mullion_joint' => ['mech', 'weld'],
        'glass.kind' => ['glass', 'panel'],
        'hardware.kind' => ['window', 'door'],
        'kit_rules.per' => [
            'item', 'sash', 'sash_window', 'sash_turn', 'sash_tilt_turn', 'sash_tilt', 'door_leaf', 'balcony_door', 'hinge', 'hw_screw', 'lock_point', 'fixed', 'glass', 'panel', 'mullion',
            'frame_m', 'sash_m', 'glass_m', 'area_m2', 'sill', 'drip_m', 'casing_m', 'slope_m', 'addon_m', 'door_seal_m',
            'joint_corner_frame', 'joint_corner_sash', 'joint_corner_sash_in', 'joint_corner_sash_out', 'joint_t_mech', 'joint_t_conn', 'joint_cross_conn', 'joint_t_weld', 'joint_cross', 'joint_threshold', 'joint_sash_mullion',
            'bar_frame', 'bar_sash', 'bar_mullion', 'bar_threshold', 'bar_addon',
            // Фасад (стойки и ригели): стойка, торец стойки у края, ригель, стык ригель — стойка, проём, прижимная планка с шагом
            'fac_post', 'fac_post_end', 'fac_transom', 'joint_fac', 'void', 'bar_fac_press',
        ],
        'hw_options.choice' => ['one', 'many'],
        'hw_options.per' => ['sash', 'lock', 'hinge'],
        'hw_options.place' => ['any', 'handle', 'hinge', 'top', 'bottom', 'frame'],
        'hw_catalogs.kind' => ['window', 'door', 'handles', 'accessory', 'fasteners', 'other'],
        'hw_catalogs.currency' => ['KZT', 'RUB'],
        'hw_articles.mount_on' => ['sash', 'frame'],
        'hw_option_items.per' => ['sash', 'lock', 'hinge'],
        'hw_items.lock_side' => ['handle', 'hinge', 'top', 'bottom', 'corner_th', 'corner_bh', 'corner_tp', 'corner_bp'],
        'hw_items.per' => ['item', 'lock'],
        'hw_items.mount_on' => ['sash', 'frame'],
        'hw_articles.cam' => ['11', '8', 'v'],
        'hw_articles.hand' => ['L', 'R'],
        'articles.conn_kind' => ['strip', 'h', 'plate', 'pipe', 'bay', 'corner', 'adapter', 'pilaster', 'pilaster_metal', 'shtulp', 'shtulp_lock', 'slide_rail', 'slide_frame_top', 'slide_frame_bottom', 'slide_interlock', 'slide_roller', 'slide_handle', 'slide_brush', 'slide_frame_cap', 'slide_sash_cap', 'conn_cap', 'screw'],
        'kit_rules.cond' => ['any', 'white', 'colored', 'install', 'mosquito', 'door', 'hw_plain'],
        'shop_stations.view' => ['profile', 'reinf', 'bead', 'mill', 'weld', 'mullion', 'seal', 'hardware', 'glass', 'glazing', 'mosquito', 'qc', 'general', 'igu'],
        'articles.spacer_kind' => ['alu', 'warm'],
        'articles.spacer_build' => ['cut', 'bend'],
        'shop_stations.rate_per' => ['item', 'sash', 'pane', 'm2'],
    ];

    /** Правки, которые можно отменить из истории: справочники, настройки, дилеры, обучение. Оплаты, сотрудники, склад — нет. */
    public static function undoable(string $entity): bool
    {
        return isset(self::TABLES[$entity]) || in_array($entity, ['dealers', 'price_rules', 'lessons', 'tests'], true);
    }

    /** Какое право нужно, чтобы менять таблицу (для настроек — по группе настройки). */
    public static function capsFor(string $table, ?string $settingGrp = null): array
    {
        return match (true) {
            $table === 'settings' && $settingGrp === 'hr' => ['hr'],
            $table === 'settings' && $settingGrp === 'internal' => ['system'],
            // Раскрой стекла: параметры и форматы листов — технолог (право «раскрой»)
            $table === 'settings' && $settingGrp === 'glass_cut' => ['cutting', 'rules'],
            // Сборка стеклопакетов: раскрой спейсера, нормы бутила, тиокола и сита — тоже технолог
            $table === 'settings' && $settingGrp === 'igu' => ['cutting', 'rules'],
            // Монтаж (ширина лент по умолчанию) — на странице «Материалы и цены → Монтаж»
            $table === 'settings' && in_array($settingGrp, ['mount', 'pvc_cut'], true) => ['catalog', 'rules'],
            $table === 'glass_sheets' => ['cutting', 'catalog'],
            // Цех на планшете: участки, расценки и настройки планшетов — право «цех на планшетах»; модули — администратор
            $table === 'shop_stations', $table === 'settings' && $settingGrp === 'shop' => ['shop'],
            $table === 'settings' && $settingGrp === 'modules' => ['system'],
            // Дилеры: общая скидка и монтаж дилерам — кто ведёт компанию или дилеров (право «пользователи»); отмена правки дилера — так же
            $table === 'settings' && $settingGrp === 'dealer', $table === 'dealers' => ['company', 'users'],
            $table === 'settings' => in_array($settingGrp, ['company', 'kp', 'docs', 'orders', 'object'], true) ? ['company'] : ['rules'],
            in_array($table, ['articles', 'hw_catalogs', 'hw_articles', 'hw_option_items', 'hw_items', 'hw_params', 'hardware', 'hw_options', 'colors', 'acc_colors', 'coatings', 'hw_kits',
                'glass', 'glass_options', 'glass_bars', 'mosq_systems', 'mosq_meshes', 'mosq_kit', 'reinf_catalog', 'wall_types', 'mount_fixings', 'seam_layers', 'install_services'], true) => ['catalog'],
            $table === 'product_templates' => ['rules', 'calc'],
            $table === 'doc_templates' => ['company'],
            $table === 'suppliers' => ['catalog', 'purchase'],
            $table === 'brands' => ['catalog', 'rules'],
            default => ['rules'],
        };
    }

    /**
     * Бренд — справочник; у системы и каталога фурнитуры остаётся и текст бренда (по нему подбираются общие доборы).
     * Сменили бренд у системы / каталога — текст обновляется; переименовали бренд — у всех его систем и каталогов.
     */
    private static function syncBrand(string $table, int $id, array $data): void
    {
        $pdo = Database::pdo();
        $b = Database::table('brands');
        if (in_array($table, ['systems', 'hw_catalogs'], true) && array_key_exists('brand_id', $data)) {
            $pdo->prepare('UPDATE ' . self::table($table) . " t LEFT JOIN $b b ON b.id = t.brand_id SET t.brand = b.name WHERE t.id = ?")->execute([$id]);
        }
        if ($table === 'brands' && array_key_exists('name', $data)) {
            foreach (['systems', 'hw_catalogs'] as $tt) $pdo->prepare('UPDATE ' . self::table($tt) . ' SET brand = ? WHERE brand_id = ?')->execute([$data['name'], $id]);
        }
    }

    /** Подпись строки для журнала: артикул и наименование / название. */
    private static function label(string $table, array $row): string
    {
        $t = ['articles' => 'Материал', 'hw_articles' => 'Фурнитура', 'hw_items' => 'Состав фурнитуры', 'colors' => 'Цвет', 'glass' => 'Заполнение', 'systems' => 'Система',
            'settings' => 'Настройка', 'hardware' => 'Набор фурнитуры', 'hw_options' => 'Опция фурнитуры', 'kit_rules' => 'Правило комплектации', 'reinf_catalog' => 'Армирование',
            'suppliers' => 'Поставщик', 'acc_colors' => 'Цвет комплектующих', 'glass_bars' => 'Раскладка', 'coatings' => 'Покрытие алюминия', 'hw_kits' => 'Комплект фурнитуры алюминия', 'hw_catalogs' => 'Каталог фурнитуры', 'brands' => 'Бренд', 'doc_templates' => 'Шаблон документа', 'glass_options' => 'Опция стекла', 'hw_option_items' => 'Состав опции', 'hw_params' => 'Параметр фурнитуры', 'sash_limits' => 'Ограничение створок', 'glazing_rules' => 'Прилегание', 'bead_fit' => 'Штапик и уплотнитель', 'stages' => 'Этап цеха', 'product_templates' => 'Шаблон изделия', 'mosq_systems' => 'Система сетки', 'mosq_meshes' => 'Полотно сетки', 'mosq_kit' => 'Комплект сетки', 'wall_types' => 'Тип стены', 'mount_fixings' => 'Крепёж монтажа', 'seam_layers' => 'Слой шва', 'install_services' => 'Услуга монтажа', 'glass_sheets' => 'Формат листа стекла', 'shop_stations' => 'Участок цеха'][$table] ?? $table;
        $name = trim(implode(' ', array_filter([$row['sku'] ?? $row['code'] ?? null, $row['name'] ?? $row['label'] ?? $row['formula'] ?? null], fn($v) => $v !== null && $v !== ''))) ?: ('#' . ($row['id'] ?? ''));
        return "$t: " . mb_substr($name, 0, 120);
    }

    public static function index(Request $r, array $p): array
    {
        $table = self::table($p['table']);
        $order = match ($p['table']) {
            'articles' => 'system_id IS NULL, system_id, role, thickness_mm, id',
            'settings' => 'grp, sort, id',
            'stages' => 'sort, id',
            'acc_colors' => 'element, sort, id',
            'coatings' => 'sort, id',
            'hw_kits' => 'sort, id',
            'kit_rules' => 'sort, id',
            'systems' => 'sort, id',
            'glass' => 'sort, id',
            'reinf_catalog' => 'code, thickness_mm, id',
            'hw_items' => 'hardware_id, sort, id',
            'hw_params' => 'hardware_id, sort, id',
            'hw_catalogs' => 'sort, id',
            'hw_articles' => 'catalog_id, sort, grp, sku, id',
            'hw_option_items' => 'option_id, sort, id',
            'glazing_rules' => 'sort, id',
            'bead_fit' => 'system_id, sort, id',
            'glass_sheets' => 'sort, w, h, id',
            'shop_stations' => 'sort, id',
            default => 'id',
        };
        $where = isset($r->query['grp']) && $p['table'] === 'settings' ? ' WHERE grp = ' . Database::pdo()->quote((string)$r->query['grp']) : '';
        if (in_array($p['table'], ['hw_items', 'hw_params'], true) && isset($r->query['hardware_id'])) $where = ' WHERE hardware_id = ' . (int)$r->query['hardware_id'];
        if ($p['table'] === 'hw_articles' && isset($r->query['catalog_id'])) $where = ' WHERE catalog_id = ' . (int)$r->query['catalog_id'];
        if ($p['table'] === 'hw_option_items' && isset($r->query['option_id'])) $where = ' WHERE option_id = ' . (int)$r->query['option_id'];
        $rows = Database::pdo()->query("SELECT * FROM $table$where ORDER BY $order")->fetchAll();
        if ($p['table'] === 'systems') $rows = \App\Licence::filterSystems($rows);
        // Бренды фурнитуры по лицензии: снятые наборы, каталоги, их артикулы и сами бренды в справочниках не показываются
        if (\App\Licence::hwRestricted()) {
            if (in_array($p['table'], ['hardware', 'hw_kits', 'hw_catalogs'], true)) $rows = \App\Licence::filterHardware($rows);
            if ($p['table'] === 'brands') $rows = array_values(array_filter($rows, fn($b) => ($b['kind'] ?? '') !== 'hardware' || \App\Licence::allowsHwBrand((string)$b['name'])));
            if ($p['table'] === 'hw_articles') {
                $ok = array_flip(array_column(\App\Licence::filterHardware(Database::pdo()->query('SELECT id, brand, brand_id FROM ' . self::table('hw_catalogs'))->fetchAll()), 'id'));
                $rows = array_values(array_filter($rows, fn($a) => isset($ok[$a['catalog_id']])));
            }
        }
        // Закупочные цены — только тем, кто видит себестоимость (справочники остальным нужны для выпадающих списков)
        return ['data' => in_array($p['table'], ['settings', 'stages', 'doc_templates', 'product_templates'], true) ? $rows : \App\Auth::hidePrices($rows)];
    }

    public static function store(Request $r, array $p): array
    {
        if ($p['table'] === 'settings') {
            throw new HttpException('Настройки нельзя добавлять', 405);
        }
        \App\Auth::need(...self::capsFor($p['table']));
        $data = self::clean($p['table'], $r->json(), true);
        $cols = array_keys($data);
        try {
            Database::pdo()->prepare('INSERT INTO ' . self::table($p['table']) . ' (`' . implode('`,`', $cols) . '`) VALUES ('
                . implode(',', array_fill(0, count($cols), '?')) . ')')->execute(array_values($data));
        } catch (\PDOException $e) {
            throw self::dbError($e);
        }
        $newId = (int)Database::pdo()->lastInsertId();
        if ($p['table'] === 'reinf_catalog' && empty($data['fit_profiles'])) {
            Database::pdo()->prepare('UPDATE ' . self::table('reinf_catalog') . ' c JOIN (SELECT code, MAX(fit_profiles) f FROM ' . self::table('reinf_catalog') . ' WHERE fit_profiles IS NOT NULL GROUP BY code) x ON x.code = c.code SET c.fit_profiles = x.f WHERE c.id = ?')->execute([$newId]);
        }
        if ($p['table'] === 'articles' && !empty($data['reinf_cat_id'])) \App\Calc\ReinfCatalog::linkProfile((int)$data['reinf_cat_id'], $newId);
        if ($p['table'] === 'reinf_catalog') \App\Calc\ReinfCatalog::syncSystems();
        http_response_code(201);
        self::syncHwArticle($p['table'], $newId, $data);
        self::syncBrand($p['table'], $newId, $data);
        $row = self::row($p['table'], $newId);
        $row['audit_id'] = \App\Audit::log($p['table'], $newId, 'create', 'Добавлено — ' . self::label($p['table'], $row['data']));
        return $row;
    }

    /** Проверяем одну норму на том же движке, с теми же правами и округлением, что и при записи. */
    public static function trial(Request $r): array
    {
        \App\Auth::need('rules');
        $body = $r->json();
        $c = $body['construction'] ?? null;
        $key = (string)($body['field'] ?? '');
        $input = $body['value'] ?? null;
        $id = (int)($c['system_id'] ?? 0);
        $fields = ['frame_h', 'sash_h', 'mullion_h', 'sash_overlap', 'glass_bite', 'glass_gap', 'bead_add',
            'shtulp_gap', 'shtulp_add', 'mullion_add', 'reinf_inset', 'weld_allow', 'bead_butt', 'threshold_add'];
        if (!$id || !is_array($c) || !in_array($key, $fields, true) || !is_numeric($input)) {
            throw new HttpException('Выберите систему и укажите число в миллиметрах', 422);
        }
        $raw = self::row('systems', $id)['data'];
        $patch = self::clean('systems', [$key => $input], false);
        $min = $key === 'shtulp_add' ? -200 : (in_array($key, ['frame_h','sash_h','mullion_h'], true) ? 1 : 0);
        if (!isset($patch[$key]) || (float)$patch[$key] !== (float)$input || $input < $min || $input > 500) {
            throw new HttpException('Проверьте диапазон и точность параметра', 422);
        }
        $a = new \App\Calc\Catalog();
        $b = new \App\Calc\Catalog();
        $b->trial($id, $patch);
        $calc = static function ($cat) use ($c) {
            $result = \App\Auth::hideCost((new \App\Calc\Engine($cat))->calculate($c));
            $fills = [];
            foreach ($result['geometry']['cells'] ?? [] as $cell) {
                $g = $cell['glass'] ?? [];
                if (isset($g['w'], $g['h'])) $fills[] = $g['w'].' × '.$g['h'];
            }
            $lines = [];
            foreach ($result['bom'] as $r) {
                $k = trim(($r['sku'] ?? '').' '.$r['name']).' · '.$r['unit'];
                $lines[$k] = ($lines[$k] ?? 0) + (float)($r['net'] ?? $r['qty']);
            }
            $cuts = [];
            foreach ($result['cuts'] as $row) {
                $k = ($row['sku'] ?: $row['name']).' · '.$row['whip'].' мм';
                $cuts[$k] = ($cuts[$k] ?? 0) + $row['whips'];
            }
            return ['fills' => $fills, 'lines' => $lines, 'cuts' => $cuts,
                'price' => $result['totals']['price_total'], 'cost' => $result['totals']['cost_total'] ?? null,
                'warnings' => $result['warnings'] ?? []];
        };
        return ['before' => $calc($a), 'after' => $calc($b), 'original' => $raw[$key],
            'effective' => $a->system($id)[$key], 'value' => $patch[$key]];
    }

    public static function update(Request $r, array $p): array
    {
        $id = (int)$p['id'];
        $before = self::row($p['table'], $id)['data'];
        // Срок изготовления для дилеров (ориентир загрузки цеха) и предупреждение о готовности — ставит и менеджер (право «заказы»)
        $orders = $p['table'] === 'settings' && in_array($before['skey'] ?? '', ['dealer_lead_days', 'dealer_ready_warn_days'], true) ? ['orders'] : [];
        \App\Auth::need(...self::capsFor($p['table'], $before['grp'] ?? null), ...$orders);
        // Общая скидка дилерам — это цена: только право «компания» (одного права «пользователи» мало)
        if ($p['table'] === 'settings' && ($before['skey'] ?? '') === 'dealer_discount_pct') \App\Auth::need('company');
        // Запас спейсера идёт только в цену изделия (своя сборка), не в раскрой — как прочие цены: право «правила»
        if ($p['table'] === 'settings' && ($before['skey'] ?? '') === 'igu_spacer_waste_pct') \App\Auth::need('rules');
        $data = self::clean($p['table'], $r->json(), false);
        if ($p['table'] === 'hw_articles' && ($before['note'] ?? '') === 'цена ориентировочная — уточните у поставщика'
            && ($data['price'] ?? 0) > 0 && (float)$data['price'] !== (float)$before['price']
            && ($data['note'] ?? $before['note']) === $before['note']) {
            $data['note'] = 'Цена задана вручную';
        }
        if ($p['table'] === 'settings' && array_key_exists('value', $data)) {
            $type = Database::pdo()->query('SELECT type FROM ' . Database::table('settings') . ' WHERE id = ' . $id)->fetchColumn();
            if (in_array($type, ['number', 'system', 'glass', 'hardware', 'color'], true) && !is_numeric(str_replace(',', '.', trim((string)$data['value'])))) {
                throw new HttpException('Ошибка валидации', 422, ['value' => 'Нужно число']);
            }
            // «Число или пусто» (например, наценка раздела: пусто — как общая)
            if ($type === 'number_opt' && trim((string)$data['value']) !== '' && !is_numeric(str_replace(',', '.', trim((string)$data['value'])))) {
                throw new HttpException('Ошибка валидации', 422, ['value' => 'Нужно число или пусто']);
            }
            if ($type === 'number' || $type === 'number_opt') $data['value'] = str_replace(',', '.', trim((string)$data['value']));
            // Выбор из списка («Сборка стеклопакетов»: как собирать рамку, какой спейсер резать, раскрой, сито, закупка)
            if (($before['grp'] ?? '') === 'pvc_cut' && !preg_match('/^[1-9][0-9]{0,3}$/D', (string)$data['value'])) {
                throw new HttpException('Ошибка валидации', 422, ['value' => 'Укажите целое число от 1 до 9999 мм']);
            }
            $choice = \App\Calc\SpacerCut::CHOICES[$before['skey'] ?? ''] ?? null;
            if ($type === 'choice' && $choice !== null && !in_array((string)$data['value'], $choice, true)) {
                throw new HttpException('Ошибка валидации', 422, ['value' => 'Выберите из списка']);
            }
            // График оплаты объекта: строка — платёж «Аванс — 50%», всего 100% (пусто — без графика)
            if ($type === 'schedule') {
                $data['value'] = trim(str_replace("\r", '', (string)$data['value']));
                if ($data['value'] !== '') ObjectController::schedule($data['value'], 'value');
            }
            // Объекты: наценка 0–1000 %, скидка и риски 0–100 %
            $lim = ['obj_markup_pct' => 1000, 'obj_discount_pct' => 100, 'obj_risk_pct' => 100][$before['skey'] ?? ''] ?? null;
            if ($lim !== null && $data['value'] !== '' && ((float)$data['value'] < 0 || (float)$data['value'] > $lim)) {
                throw new HttpException('Ошибка валидации', 422, ['value' => "От 0 до $lim %"]);
            }
        }
        if ($data) {
            $set = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($data)));
            try {
                $where = '';
                $args = [...array_values($data), $id];
                $body = $r->json();
                if ($p['table'] === 'systems' && array_key_exists('_expected', $body)) {
                    if (count($data) !== 1) throw new HttpException('Выберите один параметр', 422);
                    $field = array_key_first($data);
                    $where = " AND `$field` <=> ?";
                    $args[] = $body['_expected'];
                }
                $q = Database::pdo()->prepare('UPDATE ' . self::table($p['table']) . " SET $set WHERE id = ?$where");
                $q->execute($args);
                if ($where && !$q->rowCount()) throw new HttpException('Значение изменилось или уже установлено. Повторите сравнение.', 409);
            } catch (\PDOException $e) {
                throw self::dbError($e);
            }
        }
        // Каталог армирования: правка переписывает все привязанные артикулы; выбор из каталога в артикуле — подтягивает данные
        if ($p['table'] === 'reinf_catalog' && array_key_exists('fit_profiles', $data)) \App\Calc\ReinfCatalog::setFit($id, $data['fit_profiles']);
        elseif ($p['table'] === 'reinf_catalog' && $data) \App\Calc\ReinfCatalog::sync($id);
        if ($p['table'] === 'articles' && !empty($data['reinf_cat_id'])) \App\Calc\ReinfCatalog::linkProfile((int)$data['reinf_cat_id'], $id);
        if ($p['table'] === 'reinf_catalog') \App\Calc\ReinfCatalog::syncSystems();
        self::syncHwArticle($p['table'], $id, $data);
        self::syncBrand($p['table'], $id, $data);
        $after = self::row($p['table'], $id);
        // Курс доллара изменился — пересчитать сохранённые изделия на системах с ценой профиля за кг в долларах (заказы до договора)
        if ($p['table'] === 'settings' && ($before['skey'] ?? '') === 'rate_usd' && array_key_exists('value', $data) && (float)$data['value'] !== (float)$before['value']) {
            $after['repriced'] = \App\Orders::repriceByRate('USD', (float)$before['value'], (float)$data['value']);
        }
        $diff = \App\Audit::diff($before, array_intersect_key($after['data'], $data));
        if ($diff) $after['audit_id'] = \App\Audit::log($p['table'], $id, 'update', self::label($p['table'], $before) . ' — ' . \App\Audit::fieldNames(array_keys($diff)), $diff);
        return $after;
    }

    /** Запись не стоит в сохранённых расчётах, правилах и наборах — иначе отказ 409 (удаление и отмена «Добавлено»). */
    public static function assertUnused(string $table, int $id): void
    {
        // Нельзя удалить то, что использовано в сохранённых расчётах — только отключить
        $refs = ['systems' => 'system_id', 'glass' => 'glass_id', 'hardware' => '(door_)?hardware_id', 'colors' => 'color_(in|out)_id'];
        if (isset($refs[$table])) {
            $n = Database::pdo()->prepare('SELECT COUNT(*) FROM ' . Database::table('calculations') . ' WHERE construction REGEXP ?');
            $n->execute(['"' . $refs[$table] . '": ?' . $id . '[,}]']);
            if ($n->fetchColumn() > 0) {
                throw new HttpException('Запись используется в сохранённых расчётах — отключите её (переключатель «Вкл») вместо удаления', 409);
            }
        }
        if ($table === 'articles') {
            $used = Database::pdo()->prepare('SELECT COUNT(*) FROM ' . Database::table('kit_rules') . ' WHERE article_id = ?');
            $used->execute([$id]);
            if ($used->fetchColumn() > 0) {
                throw new HttpException('Артикул используется в правилах комплектации — сначала удалите правило или отключите артикул', 409);
            }
        }
        if ($table === 'hw_articles') {
            $pdo = Database::pdo();
            $u = $pdo->prepare('SELECT (SELECT COUNT(*) FROM ' . self::table('hw_items') . ' WHERE article_id = ?) + (SELECT COUNT(*) FROM ' . self::table('hw_option_items') . ' WHERE article_id = ?)');
            $u->execute([$id, $id]);
            if ($u->fetchColumn() > 0) throw new HttpException('Товар стоит в составе фурнитуры или опции — уберите его оттуда или выключите товар', 409);
        }
    }

    public static function destroy(Request $r, array $p): array
    {
        if ($p['table'] === 'settings') {
            throw new HttpException('Настройки нельзя удалять', 405);
        }
        $id = (int)$p['id'];
        $gone = self::row($p['table'], $id)['data'];
        \App\Auth::need(...self::capsFor($p['table'], $gone['grp'] ?? null));
        self::assertUnused($p['table'], $id);
        if ($p['table'] === 'reinf_catalog') {
            // Артикулы систем, созданные по таблице, удаляются вместе со строкой — если ни один расчёт их не выбрал
            $pdo = Database::pdo();
            $arts = $pdo->prepare('SELECT id FROM ' . Database::table('articles') . ' WHERE reinf_cat_id = ?');
            $arts->execute([$id]);
            foreach ($arts->fetchAll(\PDO::FETCH_COLUMN) as $aid) {
                $u = $pdo->prepare('SELECT COUNT(*) FROM ' . Database::table('calculations') . " WHERE JSON_CONTAINS(JSON_EXTRACT(construction, '$.reinf.*'), ?)");
                $u->execute([(string)(int)$aid]);
                if ($u->fetchColumn() > 0) throw new HttpException('Эта толщина выбрана в сохранённых расчётах — выключите её вместо удаления', 409);
            }
            $pdo->prepare('DELETE FROM ' . Database::table('articles') . ' WHERE reinf_cat_id = ?')->execute([$id]);
        }
        if ($p['table'] === 'hw_catalogs') {
            $pdo = Database::pdo();
            $u = $pdo->prepare('SELECT COUNT(*) FROM ' . self::table('hw_items') . ' i JOIN ' . self::table('hw_articles') . ' a ON a.id = i.article_id WHERE a.catalog_id = ?');
            $u->execute([$id]);
            if ($u->fetchColumn() > 0) throw new HttpException('Товары каталога стоят в составе фурнитуры — выключите каталог вместо удаления', 409);
            $pdo->prepare('DELETE x FROM ' . self::table('hw_option_items') . ' x JOIN ' . self::table('hw_articles') . ' a ON a.id = x.article_id WHERE a.catalog_id = ?')->execute([$id]);
            $pdo->prepare('DELETE FROM ' . self::table('hw_articles') . ' WHERE catalog_id = ?')->execute([$id]);
        }
        if ($p['table'] === 'hw_options') Database::pdo()->prepare('DELETE FROM ' . self::table('hw_option_items') . ' WHERE option_id = ?')->execute([$id]);
        // Штапик или уплотнитель удалён — его строки в таблице «штапик × уплотнитель» тоже; система — вся её таблица
        if ($p['table'] === 'articles') Database::pdo()->prepare('DELETE FROM ' . self::table('bead_fit') . ' WHERE bead_id = ? OR seal_id = ?')->execute([$id, $id]);
        if ($p['table'] === 'systems') Database::pdo()->prepare('DELETE FROM ' . self::table('bead_fit') . ' WHERE system_id = ?')->execute([$id]);
        // Фурнитура — вместе с её составом
        if ($p['table'] === 'hardware') {
            Database::pdo()->prepare('DELETE FROM ' . self::table('hw_items') . ' WHERE hardware_id = ?')->execute([$id]);
            Database::pdo()->prepare('DELETE FROM ' . self::table('hw_params') . ' WHERE hardware_id = ?')->execute([$id]);
        }
        Database::pdo()->prepare('DELETE FROM ' . self::table($p['table']) . ' WHERE id = ?')->execute([$id]);
        $aid = \App\Audit::log($p['table'], $id, 'delete', 'Удалено — ' . self::label($p['table'], $gone), $gone);
        return ['deleted' => $id, 'audit_id' => $aid];
    }

    /** Номенклатура фурнитуры ↔ состав наборов: артикул, наименование и ед. строки состава — как у товара каталога. */
    private static function syncHwArticle(string $table, int $id, array $data): void
    {
        $pdo = Database::pdo();
        $items = self::table('hw_items');
        $arts = self::table('hw_articles');
        if ($table === 'hw_items' && !empty($data['article_id'])) {
            $pdo->prepare("UPDATE $items i JOIN $arts a ON a.id = i.article_id SET i.sku = a.sku, i.name = a.name, i.unit = a.unit, i.slot = COALESCE(i.slot, a.slot) WHERE i.id = ?")->execute([$id]);
        }
        if ($table === 'hw_articles' && array_intersect(array_keys($data), ['sku', 'name', 'unit'])) {
            $pdo->prepare("UPDATE $items i JOIN $arts a ON a.id = i.article_id SET i.sku = a.sku, i.name = a.name, i.unit = a.unit WHERE a.id = ?")->execute([$id]);
        }
    }

    /** Ошибки базы — понятным текстом: слишком длинное значение, повтор уникального кода. */
    private static function dbError(\PDOException $e): HttpException
    {
        $code = (int)($e->errorInfo[1] ?? 0);
        // Текст базы (имена таблиц и столбцов) — в журнал ошибок, не на экран
        if (!in_array($code, [1406, 1062, 1264], true)) error_log('AdminController: ' . $e->getMessage());
        return match ($code) {
            1406 => new HttpException('Слишком длинное значение — сократите текст', 422),
            1062 => new HttpException('Такое значение уже есть (код должен быть уникальным)', 422),
            // Число не влезает в столбец (отрицательное в беззнаковый, слишком большое) — по-русски и у поля
            1264 => new HttpException('Число вне допустимого диапазона (отрицательное или слишком большое)', 422,
                preg_match("/column '(\\w+)'/", $e->getMessage(), $m) ? [$m[1] => 'Число вне допустимого диапазона'] : []),
            default => new HttpException(\App\Env::get('APP_DEBUG') ? 'Не удалось сохранить: ' . $e->getMessage() : 'Не удалось сохранить — проверьте заполнение полей', 422),
        };
    }

    private static function table(string $name): string
    {
        return isset(self::TABLES[$name]) ? Database::table($name) : throw new HttpException('Справочник не найден', 404);
    }

    private static function row(string $table, int $id): array
    {
        $stmt = Database::pdo()->prepare('SELECT * FROM ' . self::table($table) . ' WHERE id = ?');
        $stmt->execute([$id]);
        return ['data' => $stmt->fetch() ?: throw new HttpException('Запись не найдена', 404)];
    }

    private static function clean(string $table, array $in, bool $create): array
    {
        $out = [];
        $errors = [];
        // Материал профиля: не прислан при создании системы — ПВХ (как до миграции 093)
        if ($table === 'systems' && $create && !array_key_exists('material', $in)) $in['material'] = 'pvc';
        if ($table === 'systems' && $create && !array_key_exists('price_kg_cur', $in)) $in['price_kg_cur'] = 'KZT';
        if (in_array($table, ['systems', 'articles'], true) && $create && !array_key_exists('data_status', $in)) $in['data_status'] = 'ok';
        foreach (self::TABLES[$table] as $col => $type) {
            if (!array_key_exists($col, $in)) {
                if ($create && $type === 's') $errors[$col] = 'Обязательное поле';
                continue;
            }
            $v = $in[$col];
            $out[$col] = match ($type) {
                'i' => is_numeric($v) ? (int)$v : ($errors[$col] = 'Целое число'),
                'f' => is_numeric($v) && $v >= 0 ? round((float)$v, 3) : ($errors[$col] = 'Неотрицательное число'),
                'b' => $v ? 1 : 0,
                'fn' => $v === null || $v === '' ? null : (is_numeric($v) && $v >= 0 ? round((float)$v, 3) : ($errors[$col] = 'Число или пусто')),
                'in' => $v === null || $v === '' ? null : (is_numeric($v) ? (int)$v : ($errors[$col] = 'Целое число или пусто')),
                'sn' => $v === null || $v === '' ? null : (is_numeric($v) ? round((float)$v, 1) : ($errors[$col] = 'Число или пусто')),
                't' => mb_substr((string)$v, 0, 4000),
                'json' => is_array($v) ? (strlen($j = json_encode($v, JSON_UNESCAPED_UNICODE)) > 2000000 ? ($errors[$col] = 'Слишком большая конструкция') : $j)
                    : (is_string($v) && json_decode($v) !== null ? $v : ($errors[$col] = 'Нужен JSON')),
                'lt' => mb_strlen((string)$v) > 60000 ? ($errors[$col] = 'Текст длиннее 60 000 символов') : (string)$v,
                'hex' => preg_match('/^#[0-9a-fA-F]{6}$/', (string)$v) ? strtolower((string)$v) : ($errors[$col] = 'Цвет в формате #RRGGBB'),
                'so' => trim((string)$v) === '' ? null : mb_substr(trim((string)$v), 0, 255),
                default => mb_substr(trim((string)$v), 0, 160),
            };
            if ($type === 's' && $out[$col] === '') {
                $errors[$col] = 'Обязательное поле';
            }
            $enum = self::ENUMS["$table.$col"] ?? null;
            if ($enum && $out[$col] !== null && !in_array($out[$col], $enum, true)) {
                $errors[$col] = 'Недопустимое значение';
            }
        }
        // Дорнмасс замка двери у системы: пусто или 15–100 мм (25, 30, 35, 40, 45…)
        if ($table === 'systems' && isset($out['door_backset']) && !isset($errors['door_backset']) && ($out['door_backset'] < 15 || $out['door_backset'] > 100)) {
            $errors['door_backset'] = 'Дорнмасс — от 15 до 100 мм или пусто';
        }
        // Необязательные размеры системы (миграция 091): пусто или 0–500 мм
        if ($table === 'systems') {
            foreach (['shtulp_gap', 'bead_add', 'falz_deduct', 'threshold_overlap', 'reinf_inset_sash', 'reinf_inset_sq', 'bead_butt', 'sash_mullion_add'] as $k) {
                if (isset($out[$k]) && !isset($errors[$k]) && ($out[$k] < 0 || $out[$k] > 500)) $errors[$k] = 'От 0 до 500 мм или пусто';
            }
            if (isset($out['shtulp_add']) && !isset($errors['shtulp_add']) && abs($out['shtulp_add']) > 200) $errors['shtulp_add'] = 'От −200 до 200 мм или пусто';
        }
        // Формат листа стекла: размер в мм, от 100 до 9000
        if ($table === 'glass_sheets') {
            foreach (['w' => 'Ширина', 'h' => 'Высота'] as $c => $t) {
                if (isset($out[$c]) && !isset($errors[$c]) && ($out[$c] < 100 || $out[$c] > 9000)) $errors[$c] = "$t листа — от 100 до 9000 мм";
            }
        }
        // Ширина рамки спейсера (камеры стеклопакета): 4–40 мм или пусто
        if ($table === 'articles' && isset($out['spacer_w']) && !isset($errors['spacer_w']) && ($out['spacer_w'] < 4 || $out['spacer_w'] > 40)) {
            $errors['spacer_w'] = 'Ширина рамки — от 4 до 40 мм или пусто';
        }
        // Комплект сетки: на что считать — из списка, количество не отрицательное
        if ($table === 'mosq_kit') {
            if (isset($out['per']) && !in_array($out['per'], ['net', 'corner', 'perim', 'cross'], true)) $errors['per'] = 'Считать: на сетку, на угол, на метр периметра или на поперечину';
            if (isset($out['qty']) && !isset($errors['qty']) && $out['qty'] < 0) $errors['qty'] = 'Не меньше 0';
        }
        // Монтаж: на что считать — из списка, количества и цены не отрицательные
        if ($table === 'seam_layers') {
            if (isset($out['layer']) && !in_array($out['layer'], ['out', 'mid', 'in'], true)) $errors['layer'] = 'Слой: наружный, центральный или внутренний';
            if (isset($out['per']) && !in_array($out['per'], ['frame_m', 'area_m2'], true)) $errors['per'] = 'Считать: на метр рамы или на м²';
        }
        if ($table === 'mount_fixings') {
            if (isset($out['kind']) && !in_array($out['kind'], ['plate', 'screw'], true)) $errors['kind'] = 'Вид: пластина или шуруп через раму';
            if (isset($out['step_mm']) && !isset($errors['step_mm']) && $out['step_mm'] < 100) $errors['step_mm'] = 'Шаг — от 100 мм';
        }
        if ($table === 'install_services' && isset($out['per']) && !in_array($out['per'], ['item', 'm2', 'frame_m', 'pct'], true)) {
            $errors['per'] = 'Считать: на изделие, на м², на метр рамы или % от монтажа';
        }
        if (in_array($table, ['wall_types', 'mount_fixings', 'seam_layers', 'install_services'], true)) {
            foreach (['qty', 'add_qty', 'price', 'rate_pct'] as $c) {
                if (isset($out[$c]) && !isset($errors[$c]) && $out[$c] < 0) $errors[$c] = 'Не меньше 0';
            }
        }
        // Москитные: припуск полотна и размеры рулона — не отрицательные
        if ($table === 'mosq_systems' || $table === 'mosq_meshes') {
            foreach (['cloth_add', 'roll_w', 'roll_len'] as $c) {
                if (isset($out[$c]) && !isset($errors[$c]) && $out[$c] < 0) $errors[$c] = 'Не меньше 0';
            }
        }
        // Участок цеха: код латиницей; этап — из «Этапов производства» (или пусто — только выработка)
        if ($table === 'shop_stations') {
            if (isset($out['code']) && !isset($errors['code']) && !preg_match('/^[a-z][a-z0-9_]{0,19}$/', (string)$out['code'])) $errors['code'] = 'Код: латиница в нижнем регистре, цифры, «_», до 20 знаков';
            if (isset($out['stage']) && $out['stage'] !== null && !in_array($out['stage'], array_column(ProductionController::stages(), 'code'), true)) $errors['stage'] = 'Нет такого этапа цеха';
        }
        // Состав фурнитуры: открывание — any или список (окна: tilt_turn, turn, tilt; дверь: door, door_passive — не вперемешку);
        // условие — коды опций и параметры (проверка синтаксиса)
        if ($table === 'hw_items' && isset($out['opening'])) {
            $ops = array_values(array_unique(array_filter(array_map('trim', explode(',', str_replace(' ', '', (string)$out['opening']))))));
            $doorOps = array_filter($ops, fn($o) => str_starts_with($o, 'door'));
            if (!$ops || array_diff($ops, ['any', ...array_keys(\App\Calc\HwKit::OPENINGS)]) || (in_array('any', $ops, true) && count($ops) > 1)) {
                $errors['opening'] = 'any или список: tilt_turn, turn, tilt (окна) либо door, door_passive (дверь)';
            } elseif ($doorOps && count($doorOps) < count($ops)) {
                $errors['opening'] = 'Оконные и дверные открывания в одном правиле не смешиваются';
            } else $out['opening'] = implode(',', $ops);
        }
        if ($table === 'hw_items' && isset($out['opt']) && $out['opt'] !== null) {
            $out['opt'] = preg_replace('/\s+/', ' ', $out['opt']);
            foreach (preg_split('/[\s|]+/', $out['opt']) as $a) {
                if (!preg_match('/^(!?[A-Za-z_]\w*|[A-Za-z_]\w*!?=[\w.,\-]+)$/u', $a)) { $errors['opt'] = "Условие: «{$a}» — пишите код, !код, параметр=значение или параметр!=a,b"; break; }
            }
        }
        if ($table === 'hw_params') {
            if (isset($out['code']) && (!preg_match('/^[a-z_][a-z0-9_]{0,19}$/', (string)$out['code']) || in_array($out['code'], ['hand', 'opening'], true))) {
                $errors['code'] = 'Код: латиница в нижнем регистре, цифры, «_»; hand и opening заняты';
            }
            if (isset($out['vals'])) {
                $vals = \App\Calc\HwKit::vals((string)$out['vals']);
                if (!$vals) $errors['vals'] = 'Значения: код=название|код=название';
                elseif (array_filter(array_keys($vals), fn($k) => !preg_match('/^[\w.\-]{1,20}$/u', (string)$k))) $errors['vals'] = 'Коды значений — без пробелов, до 20 знаков';
                elseif (mb_strlen((string)$out['vals']) > 600) $errors['vals'] = 'Не длиннее 600 знаков';
                if (isset($out['def']) && $out['def'] !== null && $vals && !isset($vals[$out['def']])) $errors['def'] = 'По умолчанию — один из кодов значений';
            }
        }
        if ($errors) {
            throw new HttpException('Ошибка валидации', 422, $errors);
        }
        return $out;
    }
}
