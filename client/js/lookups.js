import { reactive } from 'vue';
import { api } from './api.js';

/** Общие списки для выпадающих полей в настройках (системы, артикулы, стеклопакеты…). */
export const lookups = reactive({ systems: [], brands: [], articles: [], glass: [], hardware: [], colors: [], suppliers: [], reinf_catalog: [], hw_catalogs: [], hw_articles: [], hw_options: [] });

export async function loadLookups(...tables) {
  await Promise.all(tables.map(async (t) => (lookups[t] = (await api.adminList(t)).data)));
}

export const opt = {
  systems: (empty) => () => lookups.systems.map((s) => ({ v: s.id, t: s.name })),
  articles: () => () => lookups.articles.map((a) => ({ v: a.id, t: `${a.sku} — ${a.name}${a.active == 0 ? ' (откл.)' : ''}` })),
  glass: () => () => lookups.glass.map((g) => ({ v: g.id, t: `${g.formula} — ${g.name}` })),
  hardware: () => () => lookups.hardware.map((h) => ({ v: h.id, t: h.name })),
  colors: () => () => lookups.colors.map((c) => ({ v: c.id, t: c.name })),
};

export const ROLES = [
  { v: 'frame', t: 'Рама' }, { v: 'sash', t: 'Створка' }, { v: 'mullion', t: 'Импост' }, { v: 'bead', t: 'Штапик' },
  // Алюминий: створка наружного открывания — свой профиль; фасад: рама — стойка, импост — ригель, штапик — опора стеклопакета
  { v: 'sash_out', t: 'Створка наружного открывания' }, { v: 'fac_press', t: 'Фасад: прижимная планка' }, { v: 'fac_cap', t: 'Фасад: декоративная крышка' },
  { v: 'reinf_frame', t: 'Армирование рамы' }, { v: 'reinf_sash', t: 'Армирование створки' }, { v: 'reinf_mullion', t: 'Армирование импоста' },
  { v: 'seal_contour', t: 'Уплотнитель притвора' }, { v: 'seal_glass', t: 'Уплотнитель остекления' },
  { v: 'threshold', t: 'Порог (дверь), алюминиевый' }, { v: 'threshold_pvc', t: 'Порог (дверь), ПВХ' }, { v: 'addon', t: 'Добор / соединитель' },
  { v: 'sill', t: 'Подоконник (м²)' }, { v: 'drip', t: 'Отлив (м)' }, { v: 'flashing', t: 'Отлив и нащельник по размерам: металл (м²)' },
  { v: 'slope', t: 'Откос: панель (м²)' }, { v: 'slope_start', t: 'Откос: стартовый профиль (м)' }, { v: 'slope_f', t: 'Откос: F-профиль (м)' }, { v: 'slope_insul', t: 'Откос: утеплитель (м²)' }, { v: 'mosquito', t: 'Москитная сетка (м², без системы)' },
  { v: 'mosq_profile', t: 'Москитная: профиль рамки' }, { v: 'mosq_kit', t: 'Москитная: комплектующее' },
  { v: 'kit', t: 'Комплектующее (для правил)' },
  // Стеклопакеты своего производства: раскрой спейсера и расход (для цеха и закупки; у стеклопакетов «Своя сборка» — и в цене изделия)
  { v: 'spacer', t: 'Стеклопакет: спейсер (хлыст)' }, { v: 'igu_key', t: 'Стеклопакет: уголок рамки' }, { v: 'igu_joint', t: 'Стеклопакет: прямой соединитель' },
  { v: 'igu_butyl', t: 'Стеклопакет: бутил' }, { v: 'igu_seal', t: 'Стеклопакет: тиокол (герметик)' }, { v: 'igu_sieve', t: 'Стеклопакет: молекулярное сито' },
];
/** Роли материалов стеклопакета (у них — поля спейсера: ширина рамки, вид, бутил, сборка). */
export const IGU_ROLES = ['spacer', 'igu_key', 'igu_joint', 'igu_butyl', 'igu_seal', 'igu_sieve'];

export const SASH_KINDS = [{ v: 'turn', t: 'Поворотная' }, { v: 'tilt_turn', t: 'Поворотно-откидная' }, { v: 'tilt', t: 'Откидная (фрамуга)' }, { v: 'door', t: 'Дверная' }];

export const PER = [
  { v: 'item', t: 'на изделие' }, { v: 'sash', t: 'на открывающуюся створку' }, { v: 'sash_turn', t: 'на поворотную створку' },
  { v: 'sash_tilt_turn', t: 'на поворотно-откидную' }, { v: 'sash_tilt', t: 'на откидную' }, { v: 'fixed', t: 'на глухую ячейку' },
  { v: 'glass', t: 'на стеклопакет' }, { v: 'mullion', t: 'на импост' }, { v: 'frame_m', t: 'на п.м. периметра рамы' },
  { v: 'sash_m', t: 'на п.м. периметра створок' }, { v: 'area_m2', t: 'на м² изделия' },
];

export const COND = [
  { v: 'any', t: 'всегда' }, { v: 'white', t: 'только белый профиль' }, { v: 'colored', t: 'только ламинированный' },
  { v: 'install', t: 'если заказан монтаж' }, { v: 'mosquito', t: 'если есть москитная сетка' },
];
