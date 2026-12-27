// Тонкая обёртка над fetch для PHP API (/api/*).
export class ApiError extends Error {
  constructor(message, status, errors) {
    super(message);
    this.status = status;
    // Ошибки по полям — только если они есть: пустой {} прятал текст ошибки (e.errors ? Object.values(e.errors)… : e.message)
    this.errors = errors && typeof errors === 'object' && Object.keys(errors).length ? errors : null;
  }
}

/**
 * Сколько ждать ответа: обычный запрос — минуту (оборвалась связь — кнопка «Сохраняем…» не висит вечно).
 * Обновление, копия, загрузка баз и прайсов — 5 минут; восстановление из копии — 15 (сервер даёт ему до 10 минут плюс загрузка файла).
 */
const LONG = /^\/(system\/(update|backup|migrate)|install\/|bases\/import|prices\/|hardware\/\d+\/import|archive\/run)/;
const RESTORE = /^\/(system|install)\/restore/;
const timeoutFor = (method, path) => (method === 'GET' ? 60000 : RESTORE.test(path) ? 900000 : LONG.test(path) ? 300000 : 60000);

/**
 * Не больше двух запросов к серверу одновременно, остальные ждут своей очереди. Хостинг держит для сайта несколько процессов PHP
 * (после простоя — два) и добавляет новый только после того, как запрос прождал лишнюю секунду: раздел с четырьмя запросами при
 * открытии (заказы, склад) «подвисал». В очереди запрос ждёт столько, сколько идёт более быстрый из двух (десятые доли секунды).
 * Долгие операции (обновление, копия, загрузка баз) идут мимо очереди — они не должны задерживать работу.
 */
const MAX_PARALLEL = 2;
let busy = 0;
const waiting = [];
/** Занять место в очереди запросов; вернёт функцию, которая его освобождает (вызвать ровно один раз, в finally). */
export function slot() {
  const release = () => { const next = waiting.shift(); if (next) next(release); else busy--; };
  if (busy < MAX_PARALLEL) { busy++; return Promise.resolve(release); }
  return new Promise((resolve) => waiting.push(resolve));
}

/** Запрос с ограничением по времени → {res, data}; data — разобранный JSON или undefined (тело пустое / не JSON). */
async function send(method, path, init) {
  const free = LONG.test(path) || RESTORE.test(path) ? null : await slot();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutFor(method, path));
  let res, text;
  try {
    res = await fetch(`/api${path}`, { ...init, method, credentials: 'same-origin', signal: ctl.signal });
    text = await res.text();
  } catch (e) {
    throw new ApiError(ctl.signal.aborted ? 'Сервер не отвечает — проверьте связь и повторите' : 'Нет связи с сервером — проверьте связь и повторите', 0);
  } finally {
    clearTimeout(timer);
    free?.();
  }
  let data;
  if (text) {
    try { data = JSON.parse(text); } catch (e) { data = undefined; }
  }
  return { res, data };
}

// Сессия закончилась: десяток запросов страницы получают 401 разом — проверка входа и переход ко входу один раз
let unauthAt = 0;
function unauthorized() {
  if (Date.now() - unauthAt < 2000) return;
  unauthAt = Date.now();
  window.dispatchEvent(new CustomEvent('pw:unauthorized'));
}

/** Справочники для конструктора: один общий запрос на 5 минут (см. api.catalog). */
let catP = null;
let catAt = 0;
// Записи, которые справочников не меняют, — не сбрасывают их (остальные: /admin, прайсы, базы, вход, права… — сбрасывают)
const KEEP_CATALOG = /^\/(calc|calculations|orders|order-costs|order-events|payments|clients|documents|jobs|me|hr|training|shop|stock|remnants|purchase-orders|files|hw-kits\/\d+\/(?:try|coverage)|hardware\/\d+\/preview|prices\/parse|prices\/unified\/(?:export|preview)|system\/backup|dealers?|order-kit|kit-picking|kit-articles)(\/|\?|$)/;
/** Справочник дилера (без цен, /dealer/catalog) — свой общий ответ на 5 минут, сбрасывается вместе с обычным. */
let dcatP = null;
let dcatAt = 0;
/** Справочники изменились: забыть общий ответ и сказать другим вкладкам (их конструктор сразу пересчитает цену). */
const CAT_KEY = 'pw.catalog';
function dropCatalog(tell = true) {
  catP = null;
  dcatP = null;
  if (tell) try { localStorage.setItem(CAT_KEY, String(Date.now())); } catch { /* приватный режим */ }
}
window.addEventListener('storage', (e) => {
  if (e.key !== CAT_KEY) return;
  catP = null;
  dcatP = null;
  window.dispatchEvent(new CustomEvent('pw:catalog'));
});

async function request(method, path, body) {
  // X-Requested-With — защита от подделки запросов с чужих сайтов (сервер требует его у записывающих запросов)
  const headers = { 'X-Requested-With': 'pw' };
  if (body) headers['Content-Type'] = 'application/json';
  let r;
  try {
    const init = { headers, body: body ? JSON.stringify(body) : undefined };
    r = await send(method, path, init);
    // Повторяем только чтение раскроя при занятых слотах, без блокировки PHP между попытками.
    if (method === 'GET' && /^\/cutting(?:\/glass|\/spacers)?(?:\?|$)/.test(path)) {
      for (let i = 0; i < 5 && r.res.status === 429 && r.data?.errors?.cut_busy; i++) {
        await new Promise(resolve => setTimeout(resolve, 2000 + Math.random() * 800));
        r = await send(method, path, init);
      }
    }
  } finally {
    // Другим вкладкам — только об удачной записи (ошибка ничего не поменяла)
    if (method !== 'GET' && !KEEP_CATALOG.test(path)) dropCatalog(!!r?.res?.ok);
  }
  const { res, data } = r;
  // Сессия закончилась / не вошли — на экран входа (кроме самих запросов входа)
  if (res.status === 401) {
    dropCatalog(false);
    if (!path.startsWith('/auth/')) unauthorized();
  }
  if (!res.ok) throw new ApiError(data?.error || `Ошибка ${res.status}`, res.status, data?.errors);
  // Ответ 200 без тела (сервер не смог собрать ответ) — ошибка, а не «пусто»: иначе экран молча показывает старое
  if (data === undefined) throw new ApiError('Пустой ответ сервера', res.status);
  return data;
}

/** Отправить файл как есть (тело запроса) — выгрузка базы может быть большой, без кодирования в JSON. */
async function upload(path, file) {
  let r;
  try {
    r = await send('POST', path, { headers: { 'X-Requested-With': 'pw', 'Content-Type': 'application/octet-stream' }, body: file });
  } finally {
    dropCatalog(!!r?.res?.ok);
  }
  const { res, data } = r;
  if (!res.ok) throw new ApiError(data?.error || (res.status === 413 ? 'Файл слишком большой для сервера' : `Ошибка ${res.status}`), res.status, data?.errors);
  if (data === undefined) throw new ApiError('Пустой ответ сервера', res.status);
  return data;
}

// Проверка входа: одновременные вызовы (переходы, 401 с нескольких запросов) ждут один и тот же запрос
let meP = null;

const qs = (params) => {
  const p = new URLSearchParams(Object.entries(params || {}).filter(([, v]) => v !== '' && v != null));
  return p.toString() ? `?${p}` : '';
};

export const api = {
  saveBrand: (body) => request('PUT', '/company/branding', body),
  me: () => meP || (meP = request('GET', '/auth/me').finally(() => { meP = null; })),
  login: (login, password) => request('POST', '/auth/login', { login, password }),
  logout: () => request('POST', '/auth/logout', {}),
  setup: (data) => request('POST', '/auth/setup', data),
  changePassword: (current, password) => request('POST', '/auth/password', { current, password }),
  team: () => request('GET', '/team'),
  prefs: () => request('GET', '/me/prefs'),
  savePref: (key, value) => request('PUT', `/me/prefs/${key}`, { value }),
  users: () => request('GET', '/users'),
  createUser: (data) => request('POST', '/users', data),
  updateUser: (id, data) => request('PUT', `/users/${id}`, data),
  audit: (params) => request('GET', `/audit${qs(params)}`),
  undo: (id) => request('POST', `/audit/${id}/undo`, {}),
  system: () => request('GET', '/system'),
  migrate: () => request('POST', '/system/migrate', {}),
  backup: () => request('POST', '/system/backup', {}),
  updateApp: () => request('POST', '/system/update', {}),
  // Ручное обновление: проверить (новая версия, что нового) и откатить последнее
  updateCheck: () => request('GET', '/system/update/check'),
  updateRollback: () => request('POST', '/system/update/rollback', {}),
  // Копия фирмы: версия, которую разрешил поставить владелец программы — что нового и «Обновить»
  updateOffer: () => request('GET', '/system/update/offered'),
  updateOfferState: () => request('GET', '/system/update/offer'),
  updateOfferRefresh: () => request('POST', '/system/update/refresh'),
  updateOffered: (sha) => request('POST', '/system/update/offered', { sha }),
  restoreFile: (file) => upload('/system/restore', file),
  // Архив заказов в PDF
  archive: () => request('GET', '/archive'),
  archiveSettings: (enabled) => request('POST', '/archive/settings', { enabled }),
  archiveRun: () => request('POST', '/archive/run', {}),
  // Панель копий (владелец главной программы)
  control: () => request('GET', '/control'),
  controlCopy: (id) => request('GET', `/control/copies/${id}`),
  createCopy: (data) => request('POST', '/control/copies', data),
  updateCopy: (id, data) => request('PUT', `/control/copies/${id}`, data),
  addCopyPayment: (id, data) => request('POST', `/control/copies/${id}/payments`, data),
  deleteCopyPayment: (id) => request('DELETE', `/control/payments/${id}`),
  copyCommand: (id, data) => request('POST', `/control/copies/${id}/command`, data),
  copyRemind: (id) => request('POST', `/control/copies/${id}/remind`, {}),
  deleteCopy: (id, data) => request('POST', `/control/copies/${id}/delete`, data),
  cancelCtlTask: (id) => request('POST', `/control/tasks/${id}/cancel`, {}),
  // Обновления фирм: разрешить выбранным фирмам версию, отозвать разрешение
  offerCopies: (data) => request('POST', '/control/offers', data),
  withdrawOffers: (copies) => request('POST', '/control/offers/withdraw', { copies }),
  restoreBackup: (name) => request('POST', `/system/restore?name=${encodeURIComponent(name)}`, {}),
  // Мастер установки
  installStatus: () => request('GET', '/install/status'),
  installDb: (data) => request('POST', '/install/db', data),
  installFresh: () => request('POST', '/install/fresh', {}),
  installRestore: (file) => upload('/install/restore', file),
  refreshSpec: (orderId) => request('PUT', `/orders/${orderId}`, { refresh_spec: true }),
  // Справочники (~100 КБ) — общий ответ на 5 минут, не при каждом открытии конструктора; fresh — взять заново.
  // Сбрасывается при правке справочников, цен, входе/выходе (см. KEEP_CATALOG) и при ошибке. Ответ общий — не изменять.
  catalog: (fresh) => {
    if (fresh || !catP || Date.now() - catAt > 300000) {
      catAt = Date.now();
      const p = request('GET', '/catalog').catch((e) => { if (catP === p) catP = null; throw e; });
      catP = p;
    }
    return catP;
  },
  trial: (input) => request('POST', '/calc/trial', input),
  orderBlank: (id) => request('GET', `/orders/${id}/blank`),
  calc: (construction) => request('POST', '/calc', construction),
  saveLiveView: model => request('POST', '/calc/live-view', model),

  listCalculations: (offset = 0) => request('GET', offset ? '/calculations?offset=' + Number(offset) : '/calculations'),
  getCalculation: (id) => request('GET', `/calculations/${id}`),
  createCalculation: (payload) => request('POST', '/calculations', payload),
  updateCalculation: (id, payload) => request('PUT', `/calculations/${id}`, payload),
  deleteCalculation: (id) => request('DELETE', `/calculations/${id}`),
  duplicateCalculation: (id) => request('POST', `/calculations/${id}/duplicate`),
  // «Обновить»: все позиции заказа заново по текущим ценам и справочникам (с записью)
  recalcOrder: (orderId,door='') => request('POST', `/orders/${orderId}/recalc`+(door?'?door67='+encodeURIComponent(door):''), {}),

  clients: (params) => request('GET', `/clients${qs(params)}`),
  client: (id) => request('GET', `/clients/${id}`),
  createClient: (data) => request('POST', '/clients', data),
  updateClient: (id, data) => request('PUT', `/clients/${id}`, data),
  deleteClient: (id) => request('DELETE', `/clients/${id}`),

  orders: (params) => request('GET', `/orders${qs(params)}`),
  order: (id) => request('GET', `/orders/${id}`),
  createOrder: (data) => request('POST', '/orders', data),
  updateOrder: (id, data) => request('PUT', `/orders/${id}`, data),
  deleteOrder: (id) => request('DELETE', `/orders/${id}`),
  // Замок заказа: состав и цены не меняются, пока не снят (ответ — как у order(id))
  lockOrder: (id) => request('POST', `/orders/${id}/lock`, {}),
  unlockOrder: (id) => request('DELETE', `/orders/${id}/lock`),
  // Копия заказа: новый номер, те же изделия и цены (ответ — новый заказ, как у order(id))
  copyOrder: (id) => request('POST', `/orders/${id}/copy`, {}),
  addPayment: (orderId, data) => request('POST', `/orders/${orderId}/payments`, data),
  deletePayment: (id) => request('DELETE', `/payments/${id}`),
  addCost: (orderId, data) => request('POST', `/orders/${orderId}/costs`, data),
  updateCost: (id, data) => request('PUT', `/order-costs/${id}`, data),
  deleteCost: (id) => request('DELETE', `/order-costs/${id}`),
  addEvent: (orderId, data) => request('POST', `/orders/${orderId}/events`, data),
  deleteEvent: (id) => request('DELETE', `/order-events/${id}`),
  kp: (orderId) => request('GET', `/orders/${orderId}/kp`),
  /** Шапка КП (реквизиты, сроки) для несохранённого быстрого расчёта; object — КП объекта (свой срок действия). */
  kpDraft: (object = false) => request('GET', '/calc/kp' + (object ? '?object=1' : '')),
  documents: (orderId) => request('GET', `/orders/${orderId}/documents`),
  createDocument: (orderId, data) => request('POST', `/orders/${orderId}/documents`, data),
  document: (id) => request('GET', `/documents/${id}`),
  deleteDocument: (id) => request('DELETE', `/documents/${id}`),
  shareDocument: (id, data = {}) => request('POST', `/documents/${id}/share`, data),
  shareKp: (orderId, data = {}) => request('POST', `/orders/${orderId}/kp/share`, data),
  publicDoc: (token) => request('GET', `/public/doc/${token}`),
  publicKp: (token) => request('GET', `/public/kp/${token}`),
  hardwareImport: (id, data) => request('POST', `/hardware/${id}/import`, data),
  purchase: (orderIds, useStock = false) => request('GET', `/purchase?orders=${orderIds.join(',')}${useStock ? '&use_stock=1' : ''}`),
  purchaseOrders: () => request('GET', '/purchase-orders'),
  purchaseOrder: (id) => request('GET', `/purchase-orders/${id}`),
  createPurchaseOrder: (data) => request('POST', '/purchase-orders', data),
  updatePurchaseOrder: (id, data) => request('PUT', `/purchase-orders/${id}`, data),
  deletePurchaseOrder: (id) => request('DELETE', `/purchase-orders/${id}`),
  receivePurchaseOrder: (id, data) => request('POST', `/purchase-orders/${id}/receive`, data),
  stock: () => request('GET', '/stock'),
  stockMoves: (key) => request('GET', `/stock/moves${key ? '?key=' + encodeURIComponent(key) : ''}`),
  stockAdjust: (data) => request('POST', '/stock/adjust', data),
  issueJob: (id, again = false) => request('POST', `/jobs/${id}/issue`, { again }),
  locateRemnant: (id, data) => request('PUT', `/remnants/${id}/place`, data),
  storeRemnants: (data) => request('POST', '/remnants', data),
  deleteRemnant: (id) => request('DELETE', `/remnants/${id}`),
  purchaseCandidates: (buy = false) => request('GET', '/purchase/candidates' + (buy ? '?buy=1' : '')),
  cutting: (params) => request('GET', `/cutting${qs(params)}`),
  // Заказы для выбора на страницах раскроя и стёкла заказов по видам (раскладку по листам считает страница)
  cuttingCandidates: () => request('GET', '/cutting/candidates'),
  glassCutting: (params) => request('GET', `/cutting/glass${qs(params)}`),
  glassCutOptions: () => request('GET', '/cutting/glass/options'),
  // Раскрой спейсера стеклопакетов: { orders, pref, mode, bundle, 'bar[16-alu-plain]': 6000 } → группы с пачками, рамки, расход
  spacerCutting: (params) => request('GET', `/cutting/spacers${qs(params)}`),
  jobs: () => request('GET', '/jobs'),
  job: (id) => request('GET', `/jobs/${id}`),
  createJob: (data) => request('POST', '/jobs', data),
  updateJob: (id, data) => request('PUT', `/jobs/${id}`, data),
  deleteJob: (id) => request('DELETE', `/jobs/${id}`),
  jobProgress: (id, data) => request('POST', `/jobs/${id}/progress`, data),
  jobSheets: (id) => request('GET', `/jobs/${id}/sheets`),
  labelsPrinted: (id, data) => request('POST', `/jobs/${id}/labels/printed`, data), // {kind, size, marks, at} → {at, at_text, at_short}

  unifiedPriceExport: (data) => request('POST', '/prices/unified/export', data),
  unifiedPricePreview: (data) => request('POST', '/prices/unified/preview', data),
  unifiedPriceApply: (data) => request('POST', '/prices/unified/apply', data),
  priceRules: () => request('GET', '/prices/rules'),
  setPriceRules: (data) => request('POST', '/prices/rules', data),
  priceMarks: () => request('GET', '/prices/marks'),
  confirmPriceMarks: (keys, confirmed = true) => request('POST', '/prices/marks', { keys, confirmed }),
  pricesImport: (data) => request('POST', '/prices/import', data),
  pricesParse: (data) => request('POST', '/prices/parse', data),
  pricesSupplier: (data) => request('POST', '/prices/supplier', data),
  assignSupplier: (ids, supplierId) => request('POST', '/articles/supplier', { ids, supplier_id: supplierId }),
  // items: {таблица: [id…]} — номенклатура, фурнитура, стеклопакеты, армирование
  assignSupplierTo: (items, supplierId) => request('POST', '/articles/supplier', { items, supplier_id: supplierId }),
  hwKits: () => request('GET', '/hw-kits'),
  hwKit: (id) => request('GET', `/hw-kits/${id}`),
  hwKitTry: (id, data) => request('POST', `/hw-kits/${id}/try`, data),
  hwKitCoverage: (id, data) => request('POST', `/hw-kits/${id}/coverage`, data),
  hwKitCopy: (id, data) => request('POST', `/hw-kits/${id}/copy`, data),
  hwPreview: (hwId, data) => request('POST', `/hardware/${hwId}/preview`, data),
  systemCheck: (id) => request('GET', `/systems/${id}/check`),
  adminList: (table) => request('GET', `/admin/${table}`),
  materialCard: (table,id) => request('GET', `/material-cards/${table}/${id}`),
  duplicateMaterialCard: (table,id,data) => request('POST', `/material-cards/${table}/${id}/duplicate`,data),
  saveMaterialCard: (table,id,data) => request('PUT', `/material-cards/${table}/${id}`,data),
  materialPhotoIndex: () => request('GET','/material-photos'),
  profileBase: () => request('GET', '/profile-base'),
  systemBase: (id) => request('GET', `/systems/${id}/base`),
  systemAccess: (id, data) => request('PUT', `/systems/${id}/access`, data),
  systemsAccess: () => request('GET', '/systems-access'),
  hardwareSystems: (id, systems) => request('PUT', `/hardware/${id}/systems`, { systems }),
  copySystem: (id, data) => request('POST', `/systems/${id}/copy`, data),
  importBase: (data) => request('POST', '/bases/import', data),
  // Кабинет сборщика / монтажника (роль worker)
  cabinet: () => request('GET', '/me'),
  cabinetProfile: (data) => request('PUT', '/me/profile', data),
  cabinetPassword: (data) => request('POST', '/me/password', data),
  cabinetOnboard: () => request('POST', '/me/onboard', {}),
  cabinetMark: (data) => request('POST', '/me/attendance', data),
  cabinetLesson: (id) => request('GET', `/me/lessons/${id}`),
  cabinetLessonDone: (id) => request('POST', `/me/lessons/${id}/done`, {}),
  cabinetTest: (id) => request('GET', `/me/tests/${id}`),
  cabinetSubmit: (id, answers) => request('POST', `/me/tests/${id}`, { answers }),
  deleteFile: (id) => request('DELETE', `/files/${id}`),
  // Отдел кадров
  hrStaff: (params) => request('GET', `/hr/staff${qs(params)}`),
  hrPerson: (id, params) => request('GET', `/hr/staff/${id}${qs(params)}`),
  hrUpdatePerson: (id, data) => request('PUT', `/hr/staff/${id}`, data),
  hrAttendance: (params) => request('GET', `/hr/attendance${qs(params)}`),
  hrAddEntry: (data) => request('POST', '/hr/attendance', data),
  hrUpdateEntry: (id, data) => request('PUT', `/hr/attendance/${id}`, data),
  hrDeleteEntry: (id) => request('DELETE', `/hr/attendance/${id}`),
  hrAddAbsence: (data) => request('POST', '/hr/absences', data),
  hrDeleteAbsence: (id) => request('DELETE', `/hr/absences/${id}`),
  // Обучение: уроки и тесты
  training: () => request('GET', '/training'),
  trainingSeed: () => request('POST', '/training/seed', {}),
  trainingLesson: (id) => request('GET', `/training/lessons/${id}`),
  createLesson: (data) => request('POST', '/training/lessons', data),
  updateLesson: (id, data) => request('PUT', `/training/lessons/${id}`, data),
  deleteLesson: (id) => request('DELETE', `/training/lessons/${id}`),
  trainingTest: (id) => request('GET', `/training/tests/${id}`),
  createTest: (data) => request('POST', '/training/tests', data),
  updateTest: (id, data) => request('PUT', `/training/tests/${id}`, data),
  deleteTest: (id) => request('DELETE', `/training/tests/${id}`),
  // Цех на планшетах: управление модулем, планшеты, сотрудники, выработка
  shopAdmin: () => request('GET', '/shop/admin'),
  // Сейчас в цеху (главная, кадры, мастер) и настройки планшета: { auto_in: 0|1 }
  shopNow: () => request('GET', '/shop/now'),
  shopSettings: (data) => request('PUT', '/shop/settings', data),
  shopModule: (on) => request('PUT', '/shop/module', { on }),
  shopAddTerminal: (data) => request('POST', '/shop/terminals', data),
  shopUpdateTerminal: (id, data) => request('PUT', `/shop/terminals/${id}`, data),
  shopDropTerminal: (id) => request('DELETE', `/shop/terminals/${id}`),
  shopWorker: (id, data) => request('PUT', `/shop/workers/${id}`, data),
  shopReport: (params) => request('GET', `/shop/report${qs(params)}`),
  adminCreate: (table, row) => request('POST', `/admin/${table}`, row),
  adminUpdate: (table, id, row) => request('PUT', `/admin/${table}/${id}`, row),
  adminDelete: (table, id) => request('DELETE', `/admin/${table}/${id}`),
  // Дилеры (администрирование): список, карточка со входами, создать, изменить; входы — users с ролью dealer
  dealers: () => request('GET', '/dealers'),
  /** Уведомление менеджеру: заказы дилеров, отправленные и ещё не принятые. */
  dealerInbox: () => request('GET', '/dealer-orders/new'),
  dealerCard: (id) => request('GET', `/dealers/${id}`),
  createDealer: (data) => request('POST', '/dealers', data),
  updateDealer: (id, data) => request('PUT', `/dealers/${id}`, data),
  // Раздел дилера (роль dealer): только /dealer/* — цена дилера, свои заказы и изделия, КП своему клиенту
  dealerMe: () => request('GET', '/dealer/me'),
  dealerCatalog: (fresh) => {
    if (fresh || !dcatP || Date.now() - dcatAt > 300000) {
      dcatAt = Date.now();
      const p = request('GET', '/dealer/catalog').catch((e) => { if (dcatP === p) dcatP = null; throw e; });
      dcatP = p;
    }
    return dcatP;
  },
  dealerCalc: (construction) => request('POST', '/dealer/calc', construction),
  dealerOrders: (params) => request('GET', `/dealer/orders${qs(params)}`),
  dealerOrder: (id) => request('GET', `/dealer/orders/${id}`),
  createDealerOrder: (data = {}) => request('POST', '/dealer/orders', data),
  updateDealerOrder: (id, data) => request('PUT', `/dealer/orders/${id}`, data),
  deleteDealerOrder: (id) => request('DELETE', `/dealer/orders/${id}`),
  sendDealerOrder: (id) => request('POST', `/dealer/orders/${id}/send`, {}),
  dealerKp: (id, markup) => request('GET', `/dealer/orders/${id}/kp${qs({ markup })}`),
  dealerItem: (id) => request('GET', `/dealer/items/${id}`),
  createDealerItem: (orderId, data) => request('POST', `/dealer/orders/${orderId}/items`, data),
  updateDealerItem: (id, data) => request('PUT', `/dealer/items/${id}`, data),
  deleteDealerItem: (id) => request('DELETE', `/dealer/items/${id}`),
  // Дилер: комплектация заказа (цена — с сервера), накладная, изменение отправленного заказа, уведомления
  dealerKitCatalog: () => request('GET', '/dealer/kit-catalog'),
  addDealerKit: (orderId, data) => request('POST', `/dealer/orders/${orderId}/kit`, data),
  updateDealerKit: (id, data) => request('PUT', `/dealer/kit/${id}`, data),
  deleteDealerKit: (id) => request('DELETE', `/dealer/kit/${id}`),
  dealerKitInvoice: (orderId) => request('GET', `/dealer/orders/${orderId}/kit-invoice`),
  dealerChangeRequest: (orderId, comment) => request('POST', `/dealer/orders/${orderId}/change-request`, { comment }),
  dealerChangeAccept: (orderId, fee) => request('POST', `/dealer/orders/${orderId}/change-accept`, { fee }),
  dealerChangeDecline: (orderId) => request('POST', `/dealer/orders/${orderId}/change-decline`, {}),
  dealerEvents: () => request('GET', '/dealer/inbox'),
  // Менеджер: вернуть заказ дилера на правку ({fee, note}), отказать в изменении ({note}); комплектация заказа и склад
  returnDealerOrder: (orderId, data = {}) => request('POST', `/orders/${orderId}/return-edit`, data),
  declineDealerChange: (orderId, note) => request('POST', `/orders/${orderId}/change-decline`, { note }),
  kitArticles: () => request('GET', '/kit-articles'),
  addOrderKit: (orderId, data) => request('POST', `/orders/${orderId}/kit`, data),
  updateOrderKit: (id, data) => request('PUT', `/order-kit/${id}`, data),
  deleteOrderKit: (id) => request('DELETE', `/order-kit/${id}`),
  pickOrderKit: (id, picked) => request('POST', `/order-kit/${id}/pick`, { picked: !!picked }),
  kitPicking: (params) => request('GET', `/kit-picking${qs(params)}`),
  orderKitInvoice: (orderId) => request('GET', `/orders/${orderId}/kit-invoice`),
  orderMaterials: (orderId) => request('GET', `/orders/${orderId}/materials`),
  // Обучение дилера: уроки и тесты, открытые дилерам
  dealerTraining: () => request('GET', '/dealer/training'),
  dealerLesson: (id) => request('GET', `/dealer/training/lessons/${id}`),
  dealerLessonDone: (id) => request('POST', `/dealer/training/lessons/${id}/done`, {}),
  dealerTest: (id) => request('GET', `/dealer/training/tests/${id}`),
  dealerSubmitTest: (id, answers) => request('POST', `/dealer/training/tests/${id}`, { answers }),
};

