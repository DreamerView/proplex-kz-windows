// Тонкая обёртка над fetch для PHP API (/api/*).
export class ApiError extends Error {
  constructor(message, status, errors) {
    super(message);
    this.status = status;
    this.errors = errors || {};
  }
}

async function request(method, path, body) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || `Ошибка ${res.status}`, res.status, data.errors);
  return data;
}

const qs = (params) => {
  const p = new URLSearchParams(Object.entries(params || {}).filter(([, v]) => v !== '' && v != null));
  return p.toString() ? `?${p}` : '';
};

export const api = {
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
  hardwareImport: (id, data) => request('POST', `/hardware/${id}/import`, data),
  purchase: (orderIds) => request('GET', `/purchase?orders=${orderIds.join(',')}`),
  purchaseCandidates: () => request('GET', '/purchase/candidates'),
  cutting: (params) => request('GET', `/cutting${qs(params)}`),
  jobs: () => request('GET', '/jobs'),
  job: (id) => request('GET', `/jobs/${id}`),
  createJob: (data) => request('POST', '/jobs', data),
  updateJob: (id, data) => request('PUT', `/jobs/${id}`, data),
  deleteJob: (id) => request('DELETE', `/jobs/${id}`),
  jobProgress: (id, data) => request('POST', `/jobs/${id}/progress`, data),
  jobSheets: (id) => request('GET', `/jobs/${id}/sheets`),

  pricesImport: (data) => request('POST', '/prices/import', data),
  assignSupplier: (ids, supplierId) => request('POST', '/articles/supplier', { ids, supplier_id: supplierId }),
  hwPreview: (hwId, data) => request('POST', `/hardware/${hwId}/preview`, data),
  systemCheck: (id) => request('GET', `/systems/${id}/check`),
  adminList: (table) => request('GET', `/admin/${table}`),
  adminCreate: (table, row) => request('POST', `/admin/${table}`, row),
  adminUpdate: (table, id, row) => request('PUT', `/admin/${table}/${id}`, row),
  adminDelete: (table, id) => request('DELETE', `/admin/${table}/${id}`),
};
