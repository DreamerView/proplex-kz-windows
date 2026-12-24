// Очередь запросов к серверу: одновременно идут не больше трёх, остальные ждут и стартуют по порядку.
import assert from 'node:assert/strict';

globalThis.window = { addEventListener() {}, dispatchEvent() {} };
globalThis.CustomEvent = class { constructor(t) { this.type = t; } };
let live = 0, peak = 0;
const started = [];
globalThis.fetch = (url) => new Promise((resolve) => {
  live++; peak = Math.max(peak, live); started.push(url);
  setTimeout(() => { live--; resolve({ ok: true, status: 200, text: async () => '{"data":1}' }); }, url.includes('slow') ? 60 : 15);
});
const { api, slot } = await import('../client/js/api.js');

// Восемь запросов разом: на сервере одновременно не больше трёх, все отвечают, порядок старта — как вызывали
const res = await Promise.all(['slow1', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((p) => api.order(p)));
assert.equal(res.length, 8);
assert.equal(peak, 3);
assert.deepEqual(started.map((u) => u.replace('/api/orders/', '')), ['slow1', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);

// Запрос с ошибкой сети освобождает место
const okFetch = globalThis.fetch;
globalThis.fetch = () => Promise.reject(new Error('net'));
await assert.rejects(Promise.all([1, 2, 3, 4, 5].map((i) => api.order('x' + i))));
await new Promise((r) => setTimeout(r, 30));
globalThis.fetch = okFetch;
peak = 0;
await Promise.all([1, 2, 3, 4].map((i) => api.order('y' + i)));
assert.equal(peak, 3);

// Долгие операции (обновление, копия) идут мимо очереди и не задерживают работу
const hold = await Promise.all([slot(), slot(), slot()]);
let done = false;
const upd = api.updateApp().then(() => (done = true));
const waits = api.order('z').then(() => 'z');
await new Promise((r) => setTimeout(r, 60));
assert.equal(done, true);
assert.equal(await Promise.race([waits, new Promise((r) => setTimeout(() => r('queued'), 40))]), 'queued');
hold.forEach((f) => f());
assert.equal(await waits, 'z');
await upd;
console.log('API queue OK: three at once, order kept, slot freed on error, long operations bypass');
