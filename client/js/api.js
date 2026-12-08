// Тонкая обёртка над fetch для PHP API (/api/*).
export class ApiError extends Error {
  constructor(message, status, errors) {
    super(message);
    this.status = status;
    this.errors = errors || {};
  }
}

async function request(method, path, body) {
  // X-Requested-With — защита от подделки запросов с чужих сайтов (сервер требует его у записывающих запросов)
  const headers = { 'X-Requested-With': 'pw' };
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(`/api${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  const data = await res.json().catch(() => ({}));
  // Сессия закончилась / не вошли — на экран входа (кроме самих запросов входа)
  if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new CustomEvent('pw:unauthorized'));
  if (!res.ok) throw new ApiError(data.error || `Ошибка ${res.status}`, res.status, data.errors);
  return data;
}

/** Отправить файл как есть (тело запроса) — выгрузка базы может быть большой, без кодирования в JSON. */
async function upload(path, file) {
  const res = await fetch(`/api${path}`, { method: 'POST', headers: { 'X-Requested-With': 'pw', 'Content-Type': 'application/octet-stream' }, body: file, credentials: 'same-origin' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || (res.status === 413 ? 'Файл слишком большой для сервера' : `Ошибка ${res.status}`), res.status, data.errors);
  return data;
}

const qs = (params) => {
  const p = new URLSearchParams(Object.entries(params || {}).filter(([, v]) => v !== '' && v != null));
  return p.toString() ? `?${p}` : '';
};

export const api = {
  me: () => request('GET', '/auth/me'),
  login: (login, password) => request('POST', '/auth/login', { login, password }),
  logout: () => request('POST', '/auth/logout', {}),
  setup: (data) => request('POST', '/auth/setup', data),
  changePassword: (current, password) => request('POST', '/auth/password', { current, password }),
  team: () => request('GET', '/team'),
  users: () => request('GET', '/users'),
  createUser: (data) => request('POST', '/users', data),
  updateUser: (id, data) => request('PUT', `/users/${id}`, data),
  audit: (params) => request('GET', `/audit${qs(params)}`),
  undo: (id) => request('POST', `/audit/${id}/undo`, {}),
  system: () => request('GET', '/system'),
  migrate: () => request('POST', '/system/migrate', {}),
  backup: () => request('POST', '/system/backup', {}),
  updateApp: () => request('POST', '/system/update', {}),
  restoreFile: (file) => upload('/system/restore', file),
  restoreBackup: (name) => request('POST', `/system/restore?name=${encodeURIComponent(name)}`, {}),
  // Мастер установки
  installStatus: () => request('GET', '/install/status'),
  installDb: (data) => request('POST', '/install/db', data),
  installFresh: () => request('POST', '/install/fresh', {}),
  installRestore: (file) => upload('/install/restore', file),
  refreshSpec: (orderId) => request('PUT', `/orders/${orderId}`, { refresh_spec: true }),
  catalog: () => request('GET', '/catalog'),
  calc: (construction) => request('POST', '/calc', construction),

  listCalculations: () => request('GET', '/calculations'),
  getCalculation: (id) => request('GET', `/calculations/${id}`),
  createCalculation: (payload) => request('POST', '/calculations', payload),
  updateCalculation: (id, payload) => request('PUT', `/calculations/${id}`, payload),
  deleteCalculation: (id) => request('DELETE', `/calculations/${id}`),
  duplicateCalculation: (id) => request('POST', `/calculations/${id}/duplicate`),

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
  addPayment: (orderId, data) => request('POST', `/orders/${orderId}/payments`, data),
  deletePayment: (id) => request('DELETE', `/payments/${id}`),
  addCost: (orderId, data) => request('POST', `/orders/${orderId}/costs`, data),
  updateCost: (id, data) => request('PUT', `/order-costs/${id}`, data),
  deleteCost: (id) => request('DELETE', `/order-costs/${id}`),
  addEvent: (orderId, data) => request('POST', `/orders/${orderId}/events`, data),
  deleteEvent: (id) => request('DELETE', `/order-events/${id}`),
  kp: (orderId) => request('GET', `/orders/${orderId}/kp`),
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
  storeRemnants: (data) => request('POST', '/remnants', data),
  deleteRemnant: (id) => request('DELETE', `/remnants/${id}`),
  purchaseCandidates: () => request('GET', '/purchase/candidates'),
  cutting: (params) => request('GET', `/cutting${qs(params)}`),
  // Заказы для выбора на страницах раскроя и стёкла заказов по видам (раскладку по листам считает страница)
  cuttingCandidates: () => request('GET', '/cutting/candidates'),
  glassCutting: (params) => request('GET', `/cutting/glass${qs(params)}`),
  jobs: () => request('GET', '/jobs'),
  job: (id) => request('GET', `/jobs/${id}`),
  createJob: (data) => request('POST', '/jobs', data),
  updateJob: (id, data) => request('PUT', `/jobs/${id}`, data),
  deleteJob: (id) => request('DELETE', `/jobs/${id}`),
  jobProgress: (id, data) => request('POST', `/jobs/${id}/progress`, data),
  jobSheets: (id) => request('GET', `/jobs/${id}/sheets`),

  pricesImport: (data) => request('POST', '/prices/import', data),
  pricesParse: (data) => request('POST', '/prices/parse', data),
  pricesSupplier: (data) => request('POST', '/prices/supplier', data),
  assignSupplier: (ids, supplierId) => request('POST', '/articles/supplier', { ids, supplier_id: supplierId }),
  hwKits: () => request('GET', '/hw-kits'),
  hwKit: (id) => request('GET', `/hw-kits/${id}`),
  hwKitTry: (id, data) => request('POST', `/hw-kits/${id}/try`, data),
  hwKitCoverage: (id, data) => request('POST', `/hw-kits/${id}/coverage`, data),
  hwKitCopy: (id, data) => request('POST', `/hw-kits/${id}/copy`, data),
  hwPreview: (hwId, data) => request('POST', `/hardware/${hwId}/preview`, data),
  systemCheck: (id) => request('GET', `/systems/${id}/check`),
  adminList: (table) => request('GET', `/admin/${table}`),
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
};
