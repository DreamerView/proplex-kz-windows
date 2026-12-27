// Аудит API и движка расчёта: node tests/api-audit.mjs [http://proplex-kz-windows.local]
// Проверяет матрицу «шаблон × система × цвет × монтаж», ошибки валидации, безопасность и сквозной сценарий
// клиент → заказ → изделия → оплата → КП → закупка → раскрой → задание в цех. Тестовые данные удаляет.
import { TEMPLATES, newConstruction } from '../client/js/construction.js';

const BASE = (process.argv[2] || 'http://proplex-kz-windows.local') + '/api';
const problems = [];
const stats = { calcs: 0, warnings: 0 };
const fail = (where, msg) => problems.push(`${where}: ${msg}`);

// Если в программе есть пользователи — войти: AUDIT_LOGIN и AUDIT_PASSWORD (администратор) в окружении
let cookie = '';
async function req(method, path, body, raw = false) {
  const headers = { 'X-Requested-With': 'pw' };
  if (body) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)) });
  const sc = res.headers.get('set-cookie');
  if (sc && /pwsid=/.test(sc)) cookie = sc.match(/pwsid=[^;]+/)[0];
  const text = await res.text();
  if (raw) return { status: res.status, text, headers: res.headers };
  let data = null;
  try { data = JSON.parse(text); } catch { /* не JSON */ }
  return { status: res.status, data, text };
}

function checkResult(name, r) {
  const t = r.totals;
  if (!(t.cost > 0)) fail(name, `себестоимость ${t.cost}`);
  if (t.price < t.cost) fail(name, 'цена меньше себестоимости');
  const sum = Object.values(t.breakdown || {}).reduce((a, b) => a + b.cost, 0);
  if (Math.abs(sum - t.cost) > 1) fail(name, `разбивка ${sum} ≠ себестоимость ${t.cost}`);
  for (const b of r.bom) {
    if (!(b.qty >= 0) || !(b.price >= 0)) fail(name, `строка «${b.name}»: qty ${b.qty}, price ${b.price}`);
    if (b.unit === 'шт' && b.group !== 'Работа' && !Number.isInteger(b.qty) && b.rules?.length) fail(name, `дробные штуки: ${b.name} ${b.qty}`);
  }
  for (const c of r.geometry.cells) {
    for (const p of c.parts || []) if (!(p.glass.w > 0 && p.glass.h > 0)) fail(name, `заполнение ${p.glass.w}×${p.glass.h}`);
    if (c.sash) {
      const s = c.sash;
      for (const [x, y] of s.locks || []) if (x < s.x - 1 || x > s.x + s.w + 1 || y < s.y - 1 || y > s.y + s.h + 1) fail(name, `прижим вне створки (${x},${y})`);
      if (!c.passive && !s.handle) fail(name, 'нет ручки у активной створки');
      if (c.passive && !c.shtulp) fail(name, 'пассивная створка без штульпа');
      if (c.passive && s.handle && !s.handle.passive) fail(name, 'лишняя ручка пассивной створки');
    }
  }
  for (const cut of r.cuts) for (const bar of cut.bars) for (const p of bar.pieces) if (!(p.len > 0)) fail(name, `отрезок ${p.len}`);
  if (r.warnings.length) stats.warnings++;
}

// 1. Матрица расчётов
if (process.env.AUDIT_LOGIN) {
  const l = await req('POST', '/auth/login', { login: process.env.AUDIT_LOGIN, password: process.env.AUDIT_PASSWORD || '' });
  if (l.status !== 200) { console.log('Вход для аудита не удался: ' + (l.data?.error || l.status)); process.exit(1); }
}
const catalog = (await req('GET', '/catalog')).data;
const white = catalog.colors.find((c) => !c.texture || c.texture === 'plain')?.id;
const wood = catalog.colors.find((c) => c.texture === 'wood')?.id;
for (const tpl of TEMPLATES) {
  const kindOf = (k) => (k === 'door' || k === 'facade' ? k : 'window');
  const systems = catalog.systems.filter((s) => kindOf(s.kind) === kindOf(tpl.kind));
  for (const sys of systems) {
    for (const color of [white, wood]) {
      for (const install of [false, true]) {
        const c = newConstruction(catalog, tpl);
        Object.assign(c, { system_id: sys.id, color_out_id: color, color_in_id: white });
        Object.assign(c.extras, { install, sill_depth: install ? 300 : 0, drip_depth: install ? 150 : 0 });
        const name = `${tpl.name} / ${sys.code} / ${color === wood ? 'дерево' : 'белый'}${install ? ' / монтаж' : ''}`;
        const r = await req('POST', '/calc', c);
        stats.calcs++;
        if (r.status !== 200) { fail(name, `HTTP ${r.status} ${r.data?.error || r.text.slice(0, 120)}`); continue; }
        checkResult(name, r.data);
      }
    }
  }
}

// 1б. Составное изделие: 2 блока + эркер с адаптерами
{
  const bay = catalog.addons.find((x) => x.conn_kind === 'bay');
  const ad = catalog.addons.find((x) => x.conn_kind === 'adapter');
  if (!bay) fail('Составное изделие', 'нет соединителей в каталоге (conn_kind)');
  else {
    const c = newConstruction(catalog, TEMPLATES[1]);
    const gap = +bay.addon_size + 2 * (+ad?.addon_size || 0);
    Object.assign(c, { width: 1600 + gap, height: 1400, root: { split: 'v', join: true, sizes: [800, 800], gaps: [gap],
      connectors: [{ article_id: bay.id, adapter_id: ad?.id || 0, angle: 135 }], children: [{ sash: 'tilt_turn_l', mosquito: true }, { sash: 'fixed' }] } });
    const r = await req('POST', '/calc', c);
    stats.calcs++;
    if (r.status !== 200) fail('Составное изделие', `HTTP ${r.status} ${r.data?.error}`);
    else {
      const g = r.data.geometry;
      if (g.frames.length !== 2 || g.connectors.length !== 1) fail('Составное изделие', `рам ${g.frames.length}, соединителей ${g.connectors.length}`);
      if (!r.data.bom.some((b) => b.sku === bay.sku)) fail('Составное изделие', 'соединитель не попал в спецификацию');
      if (ad && !r.data.bom.some((b) => b.sku === ad.sku)) fail('Составное изделие', 'адаптеры не попали в спецификацию');
      if (!g.cells.some((x) => x.mosquito)) fail('Сетка', 'ячейка без отметки mosquito');
      if (Math.abs(g.frames[1].x - (800 + gap)) > 1) fail('Составное изделие', `второй блок с x=${g.frames[1].x}`);
      checkResult('Составное изделие', r.data);
    }
  }
}

// 1в. Опции фурнитуры и стекла
{
  const hidden = catalog.hw_options?.find((o) => o.code === 'hidden_hinge' && String(o.applies).includes('tilt_turn'));
  const temper = catalog.glass_options?.find((o) => o.code === 'tempered');
  if (hidden && temper) {
    const c = newConstruction(catalog, TEMPLATES[1]);
    c.root = { sash: 'tilt_turn_r', hw_opts: [hidden.id], glass_opts: [temper.id] };
    const r = await req('POST', '/calc', c);
    stats.calcs++;
    if (r.status !== 200) fail('Опции', `HTTP ${r.status} ${r.data?.error}`);
    else {
      if (!r.data.bom.some((b) => b.name === hidden.name)) fail('Опции фурнитуры', 'скрытые петли не попали в спецификацию');
      if (!r.data.bom.some((b) => b.name === temper.name)) fail('Опции стекла', 'закалка не попала в спецификацию');
      if (!r.data.geometry.cells[0].hw_codes?.includes('hidden_hinge')) fail('Опции фурнитуры', 'нет кода для чертежа');
      checkResult('Опции', r.data);
    }
  }
}

// 2. Ошибки ввода — должны быть 4xx с понятным текстом, не 500
const base = newConstruction(catalog, TEMPLATES[2]);
const bad = {
  'битый JSON': '{"width":',
  'ширина 0': { ...base, width: 0 },
  'огромная ширина': { ...base, width: 99999 },
  'нет системы': { ...base, system_id: 999999 },
  'нет стекла': { ...base, glass_id: 999999 },
  'узкая часть': { ...base, root: { split: 'v', sizes: [100, 1200], children: [{ sash: 'fixed' }, { sash: 'fixed' }] } },
  'неизвестный тип': { ...base, root: { sash: 'xxx' } },
  'деление на 1': { ...base, root: { split: 'v', sizes: [1300], children: [{ sash: 'fixed' }] } },
  'проём без размеров': { ...base, size_mode: 'opening', opening: null },
  'импост в створке мелкий': { ...base, root: { sash: 'tilt_turn_r', inner: { split: 'h', sizes: [1150, 0], children: [{}, {}] } } },
};
for (const [name, body] of Object.entries(bad)) {
  const r = await req('POST', '/calc', body);
  if (r.status >= 500) fail(`Ввод «${name}»`, `HTTP ${r.status}: ${r.text.slice(0, 150)}`);
  else if (r.status === 200) fail(`Ввод «${name}»`, 'принят без ошибки');
}

// 3. Безопасность и валидация справочников
const sqli = await req('GET', `/orders?q=${encodeURIComponent("' OR 1=1 -- ")}`);
if (sqli.status !== 200) fail('Поиск с кавычкой', `HTTP ${sqli.status}`);
const badHex = await req('PUT', '/admin/acc_colors/1', { hex: '#fff" onload="alert(1)' });
if (badHex.status === 200) fail('Цвет ручки', 'принят HEX с кодом — возможна XSS в чертеже');
else await req('PUT', '/admin/acc_colors/1', { hex: '#f4f5f7' });
const badSetting = await req('PUT', '/admin/settings/2', { value: 'abc' }); // markup_pct
if (badSetting.status === 200) { fail('Настройка «наценка»', 'принято нечисловое значение'); await req('PUT', '/admin/settings/2', { value: '35' }); }
const unknownTable = await req('GET', '/admin/users');
if (unknownTable.status !== 404) fail('Чужая таблица', `HTTP ${unknownTable.status}`);
const dotEnv = await fetch(BASE.replace('/api', '') + '/.env');
if (dotEnv.status !== 403) fail('.env', `доступен: HTTP ${dotEnv.status}`);

const longUnit = await req('PUT', '/admin/articles/1', { unit: 'очень длинная единица измерения' });
if (longUnit.status !== 422) fail('Длинное значение', `HTTP ${longUnit.status} ${longUnit.data?.error}`);
// Удаление используемой системы должно быть запрещено. Берём систему из сохранённого расчёта, чтобы не удалить лишнего.
const anySaved = (await req('GET', '/calculations')).data.data[0];
if (anySaved) {
  const usedSys = (await req('GET', `/calculations/${anySaved.id}`)).data.data.construction.system_id;
  const delSys = await req('DELETE', `/admin/systems/${usedSys}`);
  if (delSys.status !== 409) fail('Удаление используемой системы', `HTTP ${delSys.status}`);
}

// 4. Сквозной сценарий
const client = (await req('POST', '/clients', { name: 'Аудит <script>alert(1)</script>', phone: '+77010000000' })).data?.data;
const order = (await req('POST', '/orders', { client_id: client?.id })).data?.data;
const c1 = { ...newConstruction(catalog, TEMPLATES[4]), quantity: 2 };
const c2 = newConstruction(catalog, TEMPLATES.find((t) => t.id === 'door'));
for (const [n, c] of [['=Окно', c1], ['Дверь', c2]]) {
  const r = await req('POST', '/calculations', { order_id: order.id, name: n, construction: c });
  if (r.status !== 201) fail(`Позиция ${n}`, `HTTP ${r.status} ${r.data?.error}`);
}
const steps = [
  ['Оплата', async () => { const r = await req('POST', `/orders/${order.id}/payments`, { amount: 10000, method: 'kaspi' }); return { ...r, status: r.status === 201 ? 200 : r.status }; }],
  ['КП', () => req('GET', `/orders/${order.id}/kp`)],
  ['Закупка', () => req('GET', `/purchase?orders=${order.id}`)],
  ['CSV закупки', () => req('GET', `/purchase?orders=${order.id}&format=csv`, undefined, true)],
  ['Раскрой', () => req('GET', `/cutting?orders=${order.id}`)],
  ['CSV раскроя', () => req('GET', `/cutting?orders=${order.id}&format=csv`, undefined, true)],
  ['Excel закупки', async () => { const r = await req('GET', `/purchase?orders=${order.id}&format=xlsx`, undefined, true); return { ...r, status: r.status === 200 && r.text.startsWith('PK') ? 200 : 599 }; }],
  ['Шаблон фурнитуры', async () => { const hw = catalog.hardware.find((h) => h.kind !== 'door'); const r = await req('GET', `/hardware/${hw.id}/template`, undefined, true); return { ...r, status: r.status === 200 && r.text.startsWith('PK') ? 200 : 599 }; }],
];
for (const [n, fn] of steps) {
  const r = await fn();
  if (r.status !== 200) fail(n, `HTTP ${r.status} ${r.data?.error || ''}`);
  // CSV: внутри не должно быть сообщений PHP и JSON-ошибок; формулы экранированы
  if (n.startsWith('CSV') && (/<b>|"error"|Warning/.test(r.text))) fail(n, 'в файле сообщение об ошибке: ' + r.text.slice(0, 160));
  if (n === 'CSV раскроя' && /;=/.test(r.text)) fail(n, 'формула не экранирована');
}
// Договор и счета
const docIds = [];
{
  const ord = (await req('GET', `/orders/${order.id}`)).data.data;
  const list = (await req('GET', `/orders/${order.id}/documents`)).data;
  const tpl = list.templates.find((t) => t.client_type === 'person') || list.templates[0];
  const mk = async (body, expect = 201) => {
    const r = await req('POST', `/orders/${order.id}/documents`, body);
    if (r.status !== expect) fail(`Документ ${JSON.stringify(body)}`, `HTTP ${r.status}, ожидался ${expect}: ${r.data?.error || ''} ${JSON.stringify(r.data?.errors || {})}`);
    if (r.status === 201) docIds.push(r.data.data.id);
    return r.status === 201 ? r.data.data : null;
  };
  const d1 = await mk({ type: 'contract', template_id: tpl?.id, set_status: true });
  const d2 = await mk({ type: 'contract', template_id: tpl?.id });
  if (d1 && !d1.number.endsWith(ord.number)) fail('Номер договора', d1.number);
  if (d2 && d2.number !== d1?.number + '/2') fail('Повторный договор', `номер ${d2?.number}`);
  const st = (await req('GET', `/orders/${order.id}`)).data.data.status;
  if (!['contract', 'prepaid'].includes(st)) fail('Статус после договора', st); // оплата раньше договора — автоматически «Предоплата получена»
  const i1 = await mk({ type: 'invoice', mode: 'prepay', prepay_pct: 70 });
  const i2 = await mk({ type: 'invoice', mode: 'rest' });
  await mk({ type: 'invoice', mode: 'custom', amount: 0 }, 422);
  await mk({ type: 'invoice', mode: 'bogus' }, 422);
  await mk({ type: 'contract', template_id: 999999 }, 422);
  await mk({ type: 'act' }); // акт — и без договора: основание «Заказ №»
  await mk({ type: 'invoice', mode: 'full', doc_date: '29.11.2026' }, 422);
  if (i1 && i2 && +i2.number !== +i1.number + 1) fail('Нумерация счетов', `${i1.number} → ${i2.number}`);
  const g1 = i1 && (await req('GET', `/documents/${i1.id}`)).data?.data;
  if (g1 && Math.abs(+g1.amount - Math.round(ord.total * 70) / 100) > 0.01) fail('Счёт на предоплату', `${g1.amount} при сумме заказа ${ord.total}`);
  if (g1 && !/по договору/.test(g1.payload.lines[0].name)) fail('Счёт: основание', g1.payload.lines[0].name);
  const g2 = i2 && (await req('GET', `/documents/${i2.id}`)).data?.data;
  if (g2 && Math.abs(+g2.amount - (ord.total - ord.paid)) > 0.01) fail('Счёт на остаток', `${g2.amount}, ожидалось ${ord.total - ord.paid}`);
  const c1d = d1 && (await req('GET', `/documents/${d1.id}`)).data?.data;
  if (c1d && (!c1d.payload.template?.body || c1d.payload.items.length !== 2)) fail('Снимок договора', 'нет текста шаблона или позиций');
  if (c1d) {
    const s = c1d.payload.items.reduce((a, it) => a + +it.sum, 0);
    if (Math.abs(s - ord.total) > 1) fail('Спецификация договора', `сумма позиций ${s} ≠ ${ord.total}`);
  }
  // Длинный текст шаблона не обрезается
  const long = 'Абзац текста. '.repeat(500);
  const t = (await req('POST', '/admin/doc_templates', { type: 'contract', name: 'Аудит', client_type: 'any', body: long, is_default: 0, active: 0 })).data?.data;
  if (!t || t.body.length !== long.length) fail('Шаблон договора', `текст сохранён не полностью: ${t?.body?.length} из ${long.length}`);
  if (t) await req('DELETE', `/admin/doc_templates/${t.id}`);
}

const job = (await req('POST', '/jobs', { order_ids: [order.id], set_status: true })).data?.data;
if (!job) fail('Задание', 'не создано');
else {
  const j = (await req('GET', `/jobs/${job.id}`)).data.data;
  if (j.units.length !== 3) fail('Задание', `изделий ${j.units.length}, ожидалось 3`);
  const p = await req('POST', `/jobs/${job.id}/progress`, { marks: j.units.map((u) => u.mark), stage: '*', done: true });
  if (p.data?.data?.status !== 'done') fail('Задание', `статус ${p.data?.data?.status}`);
  const sh = await req('GET', `/jobs/${job.id}/sheets`);
  if (sh.status !== 200 || sh.data.data.errors.length) fail('Документы цеха', sh.data?.error || sh.data.data.errors.join('; '));
}
// Удаление заказа должно убрать его и из заданий
await req('DELETE', `/orders/${order.id}`);
if (job) {
  const j = await req('GET', `/jobs/${job.id}`);
  if (j.status === 200 && j.data.data.orders.length) fail('Удаление заказа', 'заказ остался в задании');
  await req('DELETE', `/jobs/${job.id}`);
}
for (const id of docIds) if ((await req('GET', `/documents/${id}`)).status !== 404) { fail('Удаление заказа', 'документы заказа остались'); break; }
await req('DELETE', `/clients/${client.id}`);

// 5. Старые сохранённые расчёты должны считаться
const saved = (await req('GET', '/calculations')).data.data;
for (const s of saved) {
  const full = (await req('GET', `/calculations/${s.id}`)).data.data;
  const r = await req('POST', '/calc', full.construction);
  if (r.status !== 200) fail(`Сохранённый расчёт «${s.name}»`, `HTTP ${r.status} ${r.data?.error}`);
}

console.log(`Расчётов: ${stats.calcs}, с предупреждениями: ${stats.warnings}`);
console.log(problems.length ? `НАЙДЕНО ПРОБЛЕМ: ${problems.length}\n- ` + problems.join('\n- ') : 'Проблем не найдено');
process.exit(problems.length ? 1 : 0);
