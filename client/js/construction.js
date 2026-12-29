// Модель конструкции: дерево разделителей (импостов) и ячеек (глухое заполнение или створка).
// Узел-разделитель: { split: 'v'|'h', sizes: [мм], children: [...] }
// Ячейка: { sash, glass_id?, mosquito?, balcony?, inner? }, inner — импост в створке:
//   { split: 'h'|'v', sizes: [мм по заполнению], children: [{ glass_id? }, ...] }

export const SASH_GROUPS = [
  { label: 'Окно', types: {
    fixed: 'Глухая',
    turn_l: 'Поворотная, петли слева',
    turn_r: 'Поворотная, петли справа',
    tilt_turn_l: 'Поворотно-откидная, петли слева',
    tilt_turn_r: 'Поворотно-откидная, петли справа',
    tilt: 'Откидная (фрамуга)',
  } },
  { label: 'Раздвижная', types: {
    slide_l: 'Раздвижная, сдвигается влево',
    slide_r: 'Раздвижная, сдвигается вправо',
  } },
  { label: 'Дверь (дверная система)', types: {
    door_in_l: 'Дверь внутрь, петли слева',
    door_in_r: 'Дверь внутрь, петли справа',
    door_out_l: 'Дверь наружу, петли слева',
    door_out_r: 'Дверь наружу, петли справа',
  } },
  { label: 'Фасад (стойки и ригели)', types: {
    void: 'Проём без заполнения (под дверь или окно)',
  } },
];
export const SASH_TYPES = Object.assign({}, ...SASH_GROUPS.map((g) => g.types));
export const isDoor = (t) => String(t).startsWith('door');

const cell = (sash = 'fixed', extra = {}) => ({ sash, ...extra });
const split = (dir, children, sizes = []) => ({ split: dir, sizes, children });
/** Импост в створке: верх — стеклопакет (по умолчанию изделия), низ — панель. */
const glassOverPanel = (cat, bottom) => ({ split: 'h', sizes: [0, bottom], children: [{}, { glass_id: cat.settings.default_panel_id || undefined }] });

export const TEMPLATES = [
  { id: 'fixed', group: 'Окна', name: 'Глухое', w: 1000, h: 1200, root: () => cell('fixed') },
  { id: 'single', group: 'Окна', name: 'Одностворчатое', w: 800, h: 1300, root: () => cell('tilt_turn_r') },
  { id: 'double', group: 'Окна', name: 'Двустворчатое', w: 1300, h: 1400, root: () => split('v', [cell('fixed'), cell('tilt_turn_r')]) },
  { id: 'double2', group: 'Окна', name: '2 створки открываются', w: 1400, h: 1400, root: () => split('v', [cell('turn_l'), cell('tilt_turn_r')]) },
  { id: 'shtulp', group: 'Окна', name: 'Штульповое (без импоста)', w: 1400, h: 1400,
    root: () => ({ ...split('v', [cell('turn_l'), cell('tilt_turn_r')]), shtulp: true, shtulp_active: 1 }) },
  { id: 'triple', group: 'Окна', name: 'Трёхстворчатое', w: 2050, h: 1400, root: () => split('v', [cell('tilt_turn_l'), cell('fixed'), cell('tilt_turn_r')]) },
  { id: 'transom', group: 'Окна', name: 'С фрамугой', w: 1300, h: 2000, root: () => split('h', [cell('tilt'), split('v', [cell('fixed'), cell('tilt_turn_r')])], [500, 1500]) },
  { id: 'slide2', group: 'Раздвижные', name: 'Раздвижное, 2 створки', w: 2000, h: 1400, root: () => split('v', [cell('slide_r'), cell('slide_l')]) },
  { id: 'slide3', group: 'Раздвижные', name: 'Раздвижное, 3 створки', w: 2700, h: 1400, root: () => split('v', [cell('slide_r'), cell('slide_l'), cell('slide_l')]) },
  { id: 'slide4', group: 'Раздвижные', name: 'Раздвижное, 4 створки (лоджия)', w: 3600, h: 1500,
    root: () => split('v', [cell('slide_r'), cell('slide_l'), cell('slide_r'), cell('slide_l')]) },
  { id: 'balcony', group: 'Балкон', name: 'Балконная дверь', w: 750, h: 2150,
    root: (cat) => cell('tilt_turn_l', { balcony: true, inner: glassOverPanel(cat, 700) }) },
  { id: 'balcony_block', group: 'Балкон', name: 'Балконный блок', w: 1900, h: 2150,
    root: (cat) => split('v', [
      cell('tilt_turn_l', { balcony: true, inner: glassOverPanel(cat, 700) }),
      split('h', [cell('tilt_turn_r'), cell('fixed', { glass_id: cat.settings.default_panel_id || undefined })], [1350, 800]),
    ], [750, 1150]) },
  { id: 'door', group: 'Двери', name: 'Входная дверь', kind: 'door', w: 1000, h: 2150,
    root: (cat) => cell('door_out_r', { inner: glassOverPanel(cat, 900) }) },
  { id: 'door_glass', group: 'Двери', name: 'Дверь остеклённая', kind: 'door', w: 1000, h: 2150, root: () => cell('door_out_r') },
  { id: 'door_double', group: 'Двери', name: 'Двустворчатая дверь наружу (штульп)', kind: 'door', w: 1600, h: 2150,
    root: (cat) => ({ ...split('v', [cell('door_out_l', { inner: glassOverPanel(cat, 900) }), cell('door_out_r', { inner: glassOverPanel(cat, 900) })], [700, 900]),
      shtulp: true, shtulp_active: 1 }) },
  // Активная — правая (ручка, замок), пассивная — левая (штульп, шпингалеты верх + низ)
  { id: 'door_double_in', group: 'Двери', name: 'Двустворчатая дверь внутрь (штульп)', kind: 'door', w: 1600, h: 2150,
    root: (cat) => ({ ...split('v', [cell('door_in_l', { inner: glassOverPanel(cat, 900) }), cell('door_in_r', { inner: glassOverPanel(cat, 900) })], [700, 900]),
      shtulp: true, shtulp_active: 1 }) },
  { id: 'door_transom', group: 'Двери', name: 'Дверь с фрамугой', kind: 'door', w: 1000, h: 2550,
    root: (cat) => split('h', [cell('fixed'), cell('door_out_r', { inner: glassOverPanel(cat, 900) })], [400, 2150]) },
  // Фасад (стойки и ригели): шаблоны видны, когда в базе есть фасадная система. Двери и окна в фасаде — отдельными изделиями в проём
  { id: 'facade', group: 'Фасад', name: 'Фасад 3 × 2', kind: 'facade', w: 3900, h: 3300,
    root: () => split('v', [0, 1, 2].map(() => split('h', [cell('fixed'), cell('fixed')], [950, 2350]))) },
  { id: 'facade_door', group: 'Фасад', name: 'Фасад с проёмом под дверь', kind: 'facade', w: 3900, h: 3300,
    root: () => split('v', [split('h', [cell('fixed'), cell('fixed')], [950, 2350]), split('h', [cell('fixed'), cell('void')], [950, 2350]),
      split('h', [cell('fixed'), cell('fixed')], [950, 2350])]) },
];

/** Значение по умолчанию из настроек, если оно есть среди активных записей справочника. */
const pickDefault = (list, id) => (list.some((x) => x.id === id) ? id : list[0]?.id);

export const newConstruction = (catalog, tpl = TEMPLATES[2]) => {
  const door = tpl.kind === 'door';
  // Фасад (стойки и ригели) — своя система; окно не берёт фасадную, фасад — оконную
  const kind = door ? 'door' : tpl.kind === 'facade' ? 'facade' : 'window';
  const systems = catalog.systems.filter((s) => (['door', 'facade'].includes(s.kind) ? s.kind : 'window') === kind);
  const windowsHw = catalog.hardware.filter((h) => h.kind !== 'door');
  const doorHw = catalog.hardware.filter((h) => h.kind === 'door');
  return {
    system_id: pickDefault(systems.length ? systems : catalog.systems, door ? catalog.settings.default_door_system_id : kind === 'facade' ? null : catalog.settings.default_system_id),
    glass_id: pickDefault(catalog.glass.filter((g) => g.kind !== 'panel'), catalog.settings.default_glass_id),
    hardware_id: pickDefault(windowsHw, catalog.settings.default_hardware_id),
    door_hardware_id: pickDefault(doorHw, catalog.settings.default_door_hardware_id) ?? null,
    color_out_id: pickDefault(catalog.colors, catalog.settings.default_color_id),
    color_in_id: pickDefault(catalog.colors, catalog.settings.default_color_id),
    width: tpl.w,
    height: tpl.h,
    root: tpl.root(catalog),
    extras: { sill_depth: 0, drip_depth: 0, install: false, mosquito_all: false, threshold: door ? 'alu' : '', closer: false },
    acc: {},
    size_mode: 'product',
    opening: null,
    reinf: {},
    addons: [],
    markup_pct: null,
    quantity: 1,
  };
};

const parts = (path) => (path === '' ? [] : path.split('.').map(Number));

/**
 * Узел по пути «0.1.2». Пути из ответа расчёта могут на миг отставать от дерева
 * (ячейки объединили/удалили, восстановили черновик) — тогда null, а не исключение.
 */
export function getNode(root, path) {
  return parts(path).reduce((n, i) => n?.children?.[i], root) ?? null;
}

export function parentPath(path) {
  const p = parts(path);
  return p.length ? p.slice(0, -1).join('.') : null;
}

/** Нормализует размеры частей: последняя часть добирает остаток пролёта. */
export function normalizeSizes(node, span) {
  const n = node.children.length;
  if (node.join) span -= gapSum(node);
  let s = (node.sizes || []).slice(0, n).map(Number);
  if (s.length !== n || s.some((v) => !(v > 0))) s = Array(n).fill(Math.round(span / n));
  s[n - 1] = span - s.slice(0, -1).reduce((a, b) => a + b, 0);
  if (s[n - 1] <= 0) { s = Array(n).fill(Math.round(span / n)); s[n - 1] = span - s.slice(0, -1).reduce((a, b) => a + b, 0); }
  // Присваиваем только при изменении, чтобы не зациклить deep-watch во Vue.
  if (!node.sizes || node.sizes.length !== n || s.some((v, i) => v !== node.sizes[i])) node.sizes = s;
  return s;
}

/** Прямоугольники всех узлов: path → {x, y, w, h}. */
export function layout(root, W, H) {
  const out = {};
  (function walk(node, path, x, y, w, h) {
    out[path] = { x, y, w, h };
    if (!node.split) return;
    const v = node.split === 'v';
    const sizes = normalizeSizes(node, v ? w : h);
    let pos = 0;
    node.children.forEach((ch, i) => {
      const p = path === '' ? String(i) : `${path}.${i}`;
      // Блок составного изделия может быть короче пролёта поперёк деления (perp: { s, o })
      const across = v ? h : w, pr = node.join ? node.perp?.[i] : null;
      const ps = pr && pr.s > 0 && pr.s <= across ? pr.s : across;
      const po = pr ? Math.max(0, Math.min(+pr.o || 0, across - ps)) : 0;
      v ? walk(ch, p, x + pos, y + po, sizes[i], ps) : walk(ch, p, x + po, y + pos, ps, sizes[i]);
      pos += sizes[i] + (node.join ? +(node.gaps?.[i] || 0) : 0);
    });
  })(root, '', 0, 0, W, H);
  return out;
}

/** Что бывает только у створки: глухой части это не переходит (иначе у неё оставались импост в створке, сетка и фурнитура исходной, а вложенный импост был одним объектом на две ячейки). */
const SASH_KEYS = ['hw_kit_id', 'hw_kit', 'door_parts', 'door_pair', 'door_length', 'door_finish', 'door_closer', 'slide_handle', 'awning', 'inner', 'hardware_id', 'acc_handle', 'mosquito', 'balcony',
  'hw_opts', 'hw_params', 'hw_edit', 'no_hw', 'mosq_mesh_id', 'mosq_system_id', 'gripOffset', 'transom'];
const fixedPart = (node) => ({ ...Object.fromEntries(Object.entries(node).filter(([k]) => !SASH_KEYS.includes(k))), sash: 'fixed' });

/** Делит ячейку на n равных частей импостами. */
export function splitCell(root, path, dir, n, span) {
  const node = getNode(root, path);
  const base = Math.floor(span / n);
  const replacement = split(dir, Array.from({ length: n }, (_, i) => (i === 0 || node.sash === 'fixed' || !node.sash ? { ...node, sash: i === 0 ? node.sash : 'fixed' } : fixedPart(node))), Array(n).fill(base));
  return replaceNode(root, path, replacement);
}

/** Убирает деление родителя: ячейка снова становится одной. */
export function mergeParent(root, path) {
  const pp = parentPath(path);
  if (pp === null) return root;
  const cellNode = getNode(root, path);
  return replaceNode(root, pp, { sash: cellNode.split ? 'fixed' : cellNode.sash, glass_id: cellNode.glass_id });
}

function replaceNode(root, path, replacement) {
  if (path === '') return replacement;
  const p = parts(path);
  const parent = getNode(root, p.slice(0, -1).join('.'));
  parent.children[p[p.length - 1]] = replacement;
  return root;
}

/** Пропорционально масштабирует размеры частей при смене габаритов. */
export function rescale(node, kx, ky) {
  if (!node.split) return;
  const k = node.split === 'v' ? kx : ky;
  if (node.sizes?.length) node.sizes = node.sizes.map((s) => Math.round(s * k));
  node.children.forEach((ch) => rescale(ch, kx, ky));
}

// ---------- Составное изделие: блоки (у каждого своя рама) и соединители между ними ----------
// { split, join: true, sizes: [размеры блоков], gaps: [ширина соединителя], connectors: [{ article_id, adapter_id? }], children }

export const gapSum = (node) => (node.gaps || []).slice(0, node.children.length - 1).reduce((a, b) => a + (+b || 0), 0);

/** Угол между блоками внутри помещения: заданный (90…180) или по виду соединителя. Как Engine::connAngle. */
// PROPLEX 2024, pp. 47, 51. Per-frame deductions X (outside), Y (inside).
const bayDeductions={
 'PR 5.056':{85:[68.8,5.6],90:[66,8],105:[59.1,14.6],120:[53.4,19.9],135:[48.5,24.5],150:[44.1,28.6],165:[40,32.3],180:[36,36]},
 'PR 5.068.70':{90:[76,6],105:[67.4,13.7],120:[60.4,19.9],135:[54.3,25.3],150:[48.9,30.2],165:[43.9,34.7],180:[39,39]}
};
export function pipeAdapter(a,addons){
 if(!a||!['pipe','bay'].includes(a.conn_kind)||a.sku==='TY165')return null;
 const sku={'PR 5.056':'PR 5.022','PR 5.068.70':'PR 5.015.70','S-570.23':'S-570.24','S-552.23':'S-552.24','СТ-40':'АД-ЭРК','ЭРК-135':'АД-ЭРК','ЭРК-ПОВ':'АД-ЭРК'}[a.sku];
 const candidates=addons.filter(x=>x.conn_kind==='adapter'&&x.active!=0&&
  (sku?x.sku===sku:(x.fit_brand||'')===(a.fit_brand||'')&&+x.fit_depth===+a.fit_depth&&+x.system_id===+a.system_id));
 return candidates.length===1?candidates[0]:null;
}
export function connAngle(a, angle) {
  if(a?.sku==='PR 5.056'&&+angle>=85&&+angle<90)return +angle;
  if (+angle >= 90 && +angle <= 180) return +angle;
  return a?.conn_kind === 'corner' ? 90 : a?.conn_kind === 'bay' ? 135 : 180;
}

/**
 * Ширина зазора под соединитель (как Engine::connGap): эркерная труба/угол «на оси» — по углу и контуру замера
 * (наружный 2·(a + q·ctg(Z/2)), внутренний 2·(a − p·ctg(Z/2)), по осям 2·a); иначе ширина − 2 × заход
 * или «добавка к габариту», плюс адаптеры с двух сторон.
 */
export function connectorGap(catalog, conn) {
  const a = catalog.addons.find((x) => x.id === conn.article_id);
  const ad = pipeAdapter(a,catalog.addons) || (conn.adapter_id ? catalog.addons.find((x) => x.id === conn.adapter_id) : null);
  const ax = +a?.conn_axis || 0;
  if (ax > 0) {
    const z = connAngle(a, conn.angle);
    const ct = z >= 180 ? 0 : 1 / Math.tan((z / 2) * Math.PI / 180);
    const q = +a.conn_axis_out || ax, p = +a.conn_axis_in || ax;
    const table=bayDeductions[a.sku]?.[z];
    if(table && (a.sku==='PR 5.056'?ax===36&&q===30&&p===28:ax===39&&q===37&&p===33))
      return 2*(conn.measure==='axis'?ax:table[conn.measure==='in'?1:0]);
    const g = conn.measure === 'in' ? 2 * (ax - p * ct) : conn.measure === 'axis' ? 2 * ax : 2 * (ax + q * ct);
    return Math.round(Math.max(0, g) * 10) / 10;
  }
  const own = +a?.conn_width > 0 ? Math.max(0, +a.conn_width - 2 * (+a.conn_engage || 0)) : (+a?.addon_size || 0);
  return own + (ad ? 2 * (+ad.addon_size || 0) : 0);
}

/** Разделить изделие на n блоков. Первый блок — текущая конструкция, остальные — глухие. */
export function joinUnits(catalog, c, dir, n, conn) {
  const key = dir === 'v' ? 'width' : 'height';
  const gap = connectorGap(catalog, conn);
  // Текущее изделие становится первым блоком своего размера, новые блоки — такого же размера рядом (габарит растёт).
  // Если не помещается в 6000 мм — делим имеющийся габарит поровну.
  let each = c[key];
  if (each * n + gap * (n - 1) <= 6000) c[key] = each * n + gap * (n - 1);
  else {
    each = Math.floor((c[key] - gap * (n - 1)) / n);
    rescale(c.root, dir === 'v' ? each / c.width : 1, dir === 'h' ? each / c.height : 1);
  }
  const first = c.root;
  c.root = {
    split: dir, join: true,
    sizes: [...Array(n-1).fill(each), Math.round((c[key]-(n-1)*(each+gap))*10)/10],
    gaps: Array(n - 1).fill(gap),
    connectors: Array.from({ length: n - 1 }, () => ({ ...conn })),
    children: [first, ...Array.from({ length: n - 1 }, () => ({ sash: 'fixed' }))],
  };
  if (c.size_mode === 'opening') c.size_mode = 'product';
  return c.root;
}

/** Обновить зазоры составного узла после смены соединителя. */
export function refreshGaps(catalog, node) {
  node.gaps = node.connectors.map((cn) => connectorGap(catalog, cn));
}

/**
 * Сверить зазоры всех составных узлов со справочником (старые расчёты, новые размеры соединителя по каталогу):
 * пролёт узла сохраняется, разницу забирает последний блок. Возвращает true, если что-то поменялось.
 */
export function switchSeries(cv, catalog, previous, target, fits) {
  const changes = [], edits = [];
  const lookup = id => catalog.addons.find(a => +a.id===+id);
  function adapt(obj) {
    const old=lookup(obj?.article_id);
    if(!old || fits(target,old)) return;
    const pair=(catalog.addon_series||[]).find(p=>p[old.fit_depth]===old.sku);
    const next=catalog.addons.find(a=>pair && a.sku===pair[target.depth_mm] && a.fit_brand===old.fit_brand &&
      a.conn_kind===old.conn_kind && fits(target,a));
    if(!next) throw Error('Для '+old.name+' ('+old.sku+') нет прямой замены в '+target.name+'. Сначала измените добор или стык.');
    changes.push(old.sku+' → '+next.sku);
    edits.push(()=>{
      obj.article_id=next.id;
      delete obj.face_in; delete obj.face_out; delete obj.adapter_id;
      const adapter=pipeAdapter(next,catalog.addons);
      if(adapter)obj.adapter_id=adapter.id;
    });
  }
  function walk(n) {
    if(!n)return;
    if(n.system_id && +n.system_id!==+previous.id && +n.system_id!==+target.id) return;
    (n.connectors||[]).forEach(adapt);
    edits.push(()=>{delete n.frame_art; delete n.m_arts; if(n.system_id)n.system_id=target.id;});
    (n.children||[]).forEach(walk);
    walk(n.inner);
  }
  (cv.addons||[]).forEach(adapt);
  walk(cv.root);
  edits.forEach(f=>f());
  if(cv.extras){delete cv.extras.seal_glass_id;delete cv.extras.seal_contour_id;}
  syncGaps(catalog,cv.root);
  // У последней секции может не хватить запаса. Тогда обновляем зазоры
  // и отдаём распределение размеров штатной нормализации layout().
  function verify(n) {
    if(n?.join && n.connectors?.length) {
      const gaps=n.connectors.map(c=>connectorGap(catalog,c||{}));
      if(gaps.some((g,i)=>g!==n.gaps?.[i])) n.gaps=gaps;
    }
    for(const c of n?.children||[])verify(c);
  }
  verify(cv.root);
  return [...new Set(changes)];
}

export function syncGaps(catalog, node) {
  if (!node || !catalog?.addons) return false;
  let changed = false;
  if (node.join && Array.isArray(node.connectors)) {
    for(const cn of node.connectors){
      if(!cn)continue;
      const pair=pipeAdapter(catalog.addons.find(a=>a.id===cn.article_id),catalog.addons);
      if(pair&&cn.adapter_id!==pair.id){cn.adapter_id=pair.id;changed=true;}
    }
    if(!Array.isArray(node.sizes))node.gaps=node.connectors.map(cn=>connectorGap(catalog,cn||{}));
  }
  if (node.join && Array.isArray(node.connectors) && Array.isArray(node.sizes)) {
    const n = node.children.length;
    const fresh = node.connectors.slice(0, n - 1).map((cn) => connectorGap(catalog, cn || {}));
    const old = (node.gaps || []).slice(0, n - 1);
    if (fresh.length === n - 1 && fresh.some((g, i) => Math.abs(g - (+old[i] || 0)) > 0.05)) {
      const span = node.sizes.slice(0, n).reduce((a, b) => a + (+b || 0), 0) + old.reduce((a, b) => a + (+b || 0), 0);
      const s = node.sizes.slice(0, n).map(Number);
      s[n - 1] = Math.round(10*(span - fresh.reduce((a, b) => a + b, 0) - s.slice(0, -1).reduce((a, b) => a + b, 0)))/10;
      if (s[n - 1] >= 300) { node.gaps = fresh; node.sizes = s; changed = true; }
    }
  }
  for (const ch of node.children || []) changed = syncGaps(catalog, ch) || changed;
  return changed;
}

const clone = (o) => JSON.parse(JSON.stringify(o));

/** Блок (узел с собственной рамой), в который попадает точка (мм, координаты изделия). */
export function unitAt(root, W, H, x, y) {
  const rects = layout(root, W, H);
  let path = '';
  for (;;) {
    const node = getNode(root, path);
    if (!node.join) return path;
    const i = node.children.findIndex((_, k) => {
      const r = rects[path === '' ? String(k) : `${path}.${k}`];
      return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    });
    if (i < 0) return null; // попали в соединитель
    path = path === '' ? String(i) : `${path}.${i}`;
  }
}

/**
 * Разделить контур рамы в точке pos (мм по оси dir) через соединитель conn.
 * Если блок уже поделён импостами в этом направлении — рама режется по ближайшему импосту
 * (импост заменяется соединителем, части сужаются на его ширину). Иначе блок режется в точке,
 * вторая часть — глухая. Общий габарит изделия не меняется.
 */
export function splitFrameAt(catalog, c, unitPath, dir, pos, conn) {
  const rects = layout(c.root, c.width, c.height);
  const r = rects[unitPath];
  const U = getNode(c.root, unitPath);
  const span = dir === 'v' ? r.w : r.h;
  const local = pos - (dir === 'v' ? r.x : r.y);
  const gap = connectorGap(catalog, conn);
  let left, right, a, b;
  if (U.split === dir && !U.join) {
    const sizes = normalizeSizes(U, span).slice();
    let acc = 0, k = 1, best = Infinity;
    for (let i = 1; i < sizes.length; i++) {
      acc += sizes[i - 1];
      if (Math.abs(acc - local) < best) { best = Math.abs(acc - local); k = i; }
    }
    const ls = sizes.slice(0, k), rs = sizes.slice(k);
    ls[ls.length - 1] -= gap / 2; rs[0] -= gap / 2;
    const part = (ch, s) => (ch.length > 1 ? { split: dir, sizes: s.map(Math.round), children: ch } : ch[0]);
    left = part(clone(U.children.slice(0, k)), ls);
    right = part(clone(U.children.slice(k)), rs);
    a = Math.round(ls.reduce((p, q) => p + q, 0)); b = Math.round(rs.reduce((p, q) => p + q, 0));
  } else {
    a = Math.round(local - gap / 2); b = Math.round(span - local - gap / 2);
    left = clone(U);
    rescale(left, dir === 'v' ? a / span : 1, dir === 'h' ? a / span : 1);
    right = { sash: 'fixed', glass_id: U.glass_id };
  }
  b = Math.round((span-a-gap)*10)/10;
  if (a < 300 || b < 300) throw new Error('Блок рамы получается меньше 300 мм — выберите другое место');
  const pp = unitPath === '' ? null : parentPath(unitPath);
  const parent = pp === null ? null : getNode(c.root, pp);
  if (parent?.join && parent.split === dir) {
    // Рядом уже есть блоки в том же направлении — добавляем ещё один
    const i = +unitPath.split('.').pop();
    parent.children.splice(i, 1, left, right);
    parent.sizes.splice(i, 1, a, b);
    parent.connectors.splice(i, 0, { ...conn });
    parent.gaps = parent.connectors.map((cn) => connectorGap(catalog, cn));
    return pp === '' ? `j::${i}` : `j:${pp}:${i}`;
  }
  const node = { split: dir, join: true, sizes: [a, b], gaps: [gap], connectors: [{ ...conn }], children: [left, right] };
  if (unitPath === '') c.root = node;
  else {
    const p = getNode(c.root, pp);
    p.children[+unitPath.split('.').pop()] = node;
  }
  return `j:${unitPath}:0`;
}

/** Сторона в названии открывания: петли слева ↔ справа, сдвиг влево ↔ вправо. */
const SIDE_SWAP = { l: 'r', r: 'l' };
const swapSash = (t) => (typeof t === 'string' && /_[lr]$/.test(t) ? t.slice(0, -1) + SIDE_SWAP[t.slice(-1)] : t);
/** Массив «между частями» (n − 1) или «по частям» (n) — в обратном порядке; пустые места — null. */
const revArr = (a, len) => (Array.isArray(a) ? Array.from({ length: len }, (_, i) => a[i] ?? null).reverse() : a);

/**
 * Отзеркалить изделие слева направо (вид изнутри): части вертикальных делений — в обратном порядке (размеры, импосты
 * и их артикулы, пилястры, блоки с соединителями и зазорами), петли и сдвиг створок — на другую сторону, активная створка
 * штульпа — та же створка, доборы и откосы слева ↔ справа, у фигурных — форма зеркально. Меняет c на месте.
 * Возвращает текст, если что-то отразить нельзя (тогда изделие не меняется).
 */
export function mirrorConstruction(c) {
  if (!c || c.item) return 'Отдельная сетка или стеклопакет не отражаются';
  const W = +c.width || 0, H = +c.height || 0;
  if (c.shape?.type === 'quarter') return 'Четверть круга пока не отражается: у неё прямой угол всегда слева внизу';
  const rects = layout(clone(c.root), W, H); // layout подправляет размеры узлов — считаем по копии
  const map = {}; // старый путь узла → новый (доборы привязаны к блоку по пути)
  const mirrorSplit = (node) => {
    if (!node || !node.split || !Array.isArray(node.children)) return;
    const n = node.children.length;
    if (node.split === 'v') {
      node.children.reverse();
      if (Array.isArray(node.sizes)) node.sizes = revArr(node.sizes, n).map((v) => v ?? 0);
      for (const k of ['m_arts', 'pilasters', 'gaps', 'connectors']) {
        if (Array.isArray(node[k])) node[k] = revArr(node[k], n - 1);
        // объект по номеру импоста ({ 0: id }) — так хранит выбор профиля конструктор
        else if (node[k] && typeof node[k] === 'object') node[k] = Object.fromEntries(Object.entries(node[k]).map(([j, v]) => [n - 2 - +j, v]));
      }
      if (Array.isArray(node.perp)) node.perp = revArr(node.perp, n);
      if (node.shtulp) node.shtulp_active = (node.shtulp_active ?? 1) === 0 ? 1 : 0;
    }
  };
  (function walk(node, oldPath, newPath) {
    map[oldPath] = newPath;
    if (node.split) {
      const n = node.children.length;
      // Блоки горизонтального составного деления короче ширины: отступ слева ↔ справа
      if (node.split === 'h' && node.join && Array.isArray(node.perp)) {
        const w = rects[oldPath]?.w || W;
        node.perp = node.perp.map((p) => (p && +p.s > 0 && +p.s < w ? { ...p, o: Math.max(0, Math.round(w - +p.s - (+p.o || 0))) } : p));
      }
      const olds = node.children.map((ch, i) => [ch, i]);
      mirrorSplit(node);
      for (const [ch, i] of olds) {
        const j = node.split === 'v' ? n - 1 - i : i;
        walk(ch, oldPath === '' ? String(i) : `${oldPath}.${i}`, newPath === '' ? String(j) : `${newPath}.${j}`);
      }
      return;
    }
    if (node.sash) node.sash = swapSash(node.sash);
    if (node.inner) (function inner(x) { mirrorSplit(x); (x.children || []).forEach((ch) => ch.split && inner(ch)); })(node.inner);
  })(c.root, '', '');
  // Доборы: слева ↔ справа, блок — по новому пути
  if (Array.isArray(c.addons)) {
    c.addons = c.addons.map((a) => ({ ...a, side: a.side === 'left' ? 'right' : a.side === 'right' ? 'left' : a.side,
      ...(a.unit != null && map[a.unit] !== undefined ? { unit: map[a.unit] } : {}) }));
  }
  if (Array.isArray(c.extras?.slope_sides)) c.extras.slope_sides = c.extras.slope_sides.map((s) => (s === 'left' ? 'right' : s === 'right' ? 'left' : s));
  // Фигурные: трапеция — высоты и отступы верха местами, треугольник — вершина зеркально
  const sh = c.shape;
  if (sh?.type === 'trapezoid') {
    const hl = sh.hl ?? H, hr = sh.hr ?? H * 0.6, xl = sh.xl ?? 0, xr = sh.xr ?? W;
    c.shape = { ...sh, hl: Math.round(hr), hr: Math.round(hl), xl: Math.round(W - xr), xr: Math.round(W - xl) };
  } else if (sh?.type === 'triangle') {
    c.shape = { ...sh, apex: Math.round((1 - (sh.apex ?? 0.5)) * 1000) / 1000 };
  }
  return null;
}
