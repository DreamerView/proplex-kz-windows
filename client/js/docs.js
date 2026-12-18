// Печатные формы: подстановка данных в шаблон договора и разметка «лёгкий markdown».
import { money, date, today } from './format.js';
import { amountInWords } from './words.js';
import { parseSchedule, scheduleAmounts } from './objectTerms.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Список подстановок для редактора шаблонов. */
export const PLACEHOLDERS = {
  'договор.номер': 'Номер договора', 'договор.дата': 'Дата договора (29 ноября 2026 г.)',
  'компания.название': 'Название компании', 'компания.бин': 'БИН компании', 'компания.город': 'Город',
  'компания.адрес': 'Адрес компании', 'компания.телефон': 'Телефон компании',
  'компания.должность': 'Должность руководителя, склоняется: «в лице директора»', 'компания.руководитель': 'ФИО руководителя',
  'компания.основание': 'Действует на основании (Устава)',
  'клиент.имя': 'Клиент: ФИО или название', 'клиент.иин': 'ИИН / БИН клиента', 'клиент.контакт': 'Контактное лицо клиента',
  'клиент.телефон': 'Телефон клиента', 'клиент.адрес': 'Адрес клиента',
  'объект.адрес': 'Адрес объекта', 'заказ.номер': 'Номер заказа',
  'монтаж.фраза': '«установить» или «передать» — есть ли монтаж', 'монтаж.дата': 'Дата монтажа, если указана в заказе',
  'сумма': 'Сумма договора', 'сумма.прописью': 'Сумма прописью', 'ндс.фраза': '«, в т.ч. НДС 16% — …» или «, без НДС»',
  'предоплата.процент': 'Процент предоплаты', 'предоплата.сумма': 'Сумма предоплаты', 'остаток.сумма': 'Остаток к оплате',
  'срок.изготовления': 'Срок изготовления (из настроек КП)', 'гарантия': 'Гарантия (из настроек КП)',
  'график.платежей': 'Таблица платежей: у объекта — график оплаты с суммами, иначе предоплата и остаток',
  'этапы': 'Этапы работ объекта (из настроек «Объекты»)', 'гарантия.объект': 'Гарантия объекта (своя в заказе или из настроек «Объекты»)',
  'риски': 'Риски и условия объекта (свои в заказе или из настроек «Объекты»)', 'исключения': 'Исключения и обязанности заказчика (из настроек «Объекты»)',
  'спецификация': 'Таблица изделий', 'подписи': 'Реквизиты и подписи сторон',
};

const textLines = (t) => String(t || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
/** Многострочный текст — строками (в абзаце договора): «— пункт» или «1. этап». */
const linesHtml = (t, num = false) => ({ html: textLines(t).map((x, i) => (num ? `${i + 1}. ` : '— ') + esc(x)).join('<br>') });
const pctStr = (v) => String(Math.round(+v * 100) / 100).replace('.', ',');

/** Таблица платежей договора: № · платёж · % · сумма · итого. */
function scheduleTable(rows, total) {
  const body = rows.map((r, i) => `<tr><td class="c">${i + 1}</td><td>${esc(r.t)}</td><td class="c nw">${pctStr(r.pct)}%</td><td class="c nw">${money(r.sum)}</td></tr>`).join('');
  return `<table class="doc-table"><thead><tr><th>№</th><th>Платёж</th><th>%</th><th>Сумма</th></tr></thead>`
    + `<tbody>${body}</tbody><tfoot><tr><td colspan="3" class="r">Итого:</td><td class="c nw">${money(total)}</td></tr></tfoot></table>`;
}

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
export const longDate = (v) => {
  if (!v) return '';
  const [y, m, d] = String(v).slice(0, 10).split('-');
  return `«${d}» ${MONTHS[+m - 1]} ${y} г.`;
};

/** Должность в родительном падеже для «в лице директора …» (простые случаи). */
const genitive = (post) => {
  const p = String(post || 'Директор').trim().toLowerCase();
  if (/ор$/.test(p)) return p + 'а';
  if (/ель$/.test(p)) return p.slice(0, -1) + 'я';
  if (/ник$/.test(p)) return p + 'а';
  return p;
};

export const vatPhrase = (amount, rate) => rate > 0
  ? `, в т.ч. НДС ${rate}% — ${money(Math.round(amount * rate / (100 + rate) * 100) / 100)}`
  : ', без НДС';

const DESC_KEYS = ['splits', 'system', 'glass', 'color', 'hardware', 'opening', 'extras'];

function specTable(items) {
  const rows = items.map((it) => {
    const g = it.geometry;
    const size = g ? `${g.width}×${g.height}` : '';
    const d = DESC_KEYS.map((k) => it.description?.[k]).filter(Boolean).join('; ');
    return `<tr><td>${it.n}</td><td><b>${esc(it.name)}</b>${d ? `<br><small>${esc(d)}</small>` : ''}</td><td class="nw">${esc(size)}</td>`
      + `<td class="r">${it.qty} ${esc(it.unit)}</td><td class="r nw">${money(it.price)}</td><td class="r nw">${money(it.sum)}</td></tr>`;
  }).join('');
  const total = items.reduce((a, it) => a + +it.sum, 0);
  return `<table class="doc-table"><thead><tr><th>№</th><th>Наименование и комплектация</th><th>Размер, мм</th><th>Кол-во</th><th>Цена</th><th>Сумма</th></tr></thead>`
    + `<tbody>${rows}</tbody><tfoot><tr><td colspan="5" class="r">Итого:</td><td class="r nw">${money(total)}</td></tr></tfoot></table>`;
}

function partyBlock(title, lines) {
  return `<div class="doc-party"><h4>${esc(title)}</h4>${lines.filter(([, v]) => v).map(([k, v]) => `<div>${k ? `<span>${esc(k)}:</span> ` : ''}${esc(v)}</div>`).join('')}`
    + `<div class="doc-sign">________________ / ${esc(lines.signer || '')}</div></div>`;
}

export function signatures(c, cl, roles = ['Исполнитель', 'Заказчик']) {
  const us = [['', c.company_name], ['БИН', c.company_bin], ['Адрес', c.company_address], ['ИИК', c.company_iik],
    ['Банк', c.company_bank_name], ['БИК', c.company_bik], ['Кбе', c.company_kbe], ['Тел.', c.company_phone]];
  us.signer = `${c.company_director_post || 'Директор'} ${c.company_director || ''}`.trim();
  const them = [['', cl?.name], [cl?.type === 'company' ? 'БИН' : 'ИИН', cl?.bin_iin], ['Адрес', cl?.address], ['Тел.', cl?.phone]];
  them.signer = cl?.type === 'company' ? (cl?.contact_person || '') : (cl?.name || '');
  return `<div class="doc-parties">${partyBlock(roles[0], us)}${partyBlock(roles[1], them)}</div>`;
}

/** Подстановочные значения из снимка документа. */
export function contractValues(doc) {
  const p = doc.payload, c = p.company || {}, cl = p.client || {}, o = p.order || {}, ob = p.object || {};
  const total = +doc.amount;
  const roles = cl.type === 'company' ? ['Поставщик', 'Покупатель'] : ['Исполнитель', 'Заказчик'];
  return {
    'договор.номер': doc.number, 'договор.дата': longDate(doc.doc_date),
    'компания.название': c.company_name, 'компания.бин': c.company_bin || '—', 'компания.город': c.company_city || '',
    'компания.адрес': c.company_address, 'компания.телефон': c.company_phone,
    'компания.должность': genitive(c.company_director_post), 'компания.руководитель': c.company_director || '',
    'компания.основание': c.company_basis || 'Устава',
    'клиент.имя': cl.name || '—', 'клиент.иин': cl.bin_iin || '—', 'клиент.контакт': cl.contact_person || '—',
    'клиент.телефон': cl.phone || '', 'клиент.адрес': cl.address || '',
    'объект.адрес': o.object_address || cl.address || '—', 'заказ.номер': o.number,
    'монтаж.фраза': p.install ? 'установить' : 'передать Заказчику', 'монтаж.дата': o.install_date ? ` (ориентировочно ${date(o.install_date)})` : '',
    'сумма': money(total), 'сумма.прописью': amountInWords(total).toLowerCase(), 'ндс.фраза': vatPhrase(total, +p.vat_rate),
    'предоплата.процент': String(+p.prepay_pct), 'предоплата.сумма': money(p.prepay), 'остаток.сумма': money(p.rest),
    'срок.изготовления': c.kp_lead_time || '10–14 рабочих дней', 'гарантия': c.kp_warranty || '',
    // Условия объекта (снимок при выдаче); документы, выданные раньше, — предоплата и остаток из снимка
    'график.платежей': { html: scheduleTable(p.schedule || [{ t: 'Предоплата', pct: +p.prepay_pct, sum: p.prepay }, { t: 'Остаток', pct: 100 - +p.prepay_pct, sum: p.rest }].filter((x) => x.pct > 0), total) },
    'этапы': linesHtml(ob.stages, true), 'гарантия.объект': ob.warranty || c.kp_warranty || '',
    'риски': linesHtml(ob.risks), 'исключения': linesHtml(ob.exclusions),
    'спецификация': { html: specTable(p.items || []) }, 'подписи': { html: signatures(c, cl, roles) },
  };
}

/** Шаблон → HTML. Сначала экранирование, затем разметка (# ## **жирный**, строка «A | B» — по краям), затем подстановки. */
export function renderTemplate(body, values) {
  const blocks = {};
  const sub = (s) => s.replace(/\{([а-яёa-z.]+)\}/gi, (m, key) => {
    const v = values[key.toLowerCase()];
    if (v == null) return `<mark title="Нет такой подстановки">${m}</mark>`;
    if (typeof v === 'object') { const id = `@@${Object.keys(blocks).length}@@`; blocks[id] = v.html; return id; }
    return esc(v);
  });
  const inline = (s) => sub(esc(s)).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const html = String(body || '').replace(/\r/g, '').split(/\n{2,}/).map((para) => {
    const lines = para.split('\n');
    return lines.map((ln) => {
      const t = ln.trim();
      if (!t) return '';
      if (t.startsWith('## ')) return `<h3>${inline(t.slice(3))}</h3>`;
      if (t.startsWith('# ')) return `<h2>${inline(t.slice(2))}</h2>`;
      if (/^\{[^}]+\}$/.test(t) && typeof values[t.slice(1, -1).toLowerCase()] === 'object') return inline(t);
      if (t.includes(' | ')) { const [a, b] = t.split(' | '); return `<p class="doc-split"><span>${inline(a)}</span><span>${inline(b)}</span></p>`; }
      return `<p>${inline(t)}</p>`;
    }).join('');
  }).join('');
  return html.replace(/@@\d+@@/g, (id) => blocks[id] ?? '');
}

/** Демо-документ для предпросмотра шаблона. */
export function sampleDoc(company, clientType = 'person') {
  const total = 486500, obj = clientType === 'object';
  // Объект (шаблон «для объекта»): график оплаты, гарантия, риски — из настроек «Объекты»
  const sched = obj ? parseSchedule(company.obj_pay_schedule) : null;
  const rows = sched && !sched.error ? scheduleAmounts(sched.rows, total) : [];
  const pct = rows.length ? rows[0].pct : +company.prepay_pct || 70;
  return {
    number: (company.contract_prefix || 'Д-') + '2026-015', doc_date: today(), amount: total,
    payload: {
      company, vat_rate: +company.vat_rate || 0, prepay_pct: pct, prepay: total * pct / 100, rest: total * (100 - pct) / 100, install: true,
      ...(obj ? { schedule: rows.length ? rows : undefined, object: { schedule: rows, warranty: company.obj_warranty || '', risks: company.obj_risks || '',
        stages: company.obj_stages || '', exclusions: company.obj_exclusions || '' } } : {}),
      client: clientType === 'company' || obj
        ? { type: 'company', name: 'ТОО «Пример»', bin_iin: '123456789012', contact_person: 'директора Сериккалиева А. Б., действующего на основании Устава', address: 'г. Алматы, ул. Абая, 1', phone: '+7 701 000 00 00' }
        : { type: 'person', name: 'Ахметов Ерлан Серикович', bin_iin: '850101300123', address: 'г. Алматы, мкр. Самал-2, 15', phone: '+7 701 000 00 00' },
      order: { number: '2026-015', object_address: 'г. Алматы, мкр. Самал-2, д. 15, кв. 40', install_date: null },
      items: [
        { n: 1, name: 'Окно двустворчатое', qty: 2, unit: 'шт', price: 148000, sum: 296000, geometry: { width: 1400, height: 1450 }, description: { system: 'Proplex Optima 58', glass: '4-16-4i' } },
        { n: 2, name: 'Балконный блок', qty: 1, unit: 'шт', price: 190500, sum: 190500, geometry: { width: 2100, height: 2150 }, description: { system: 'Proplex Optima 58', glass: '4-16-4i' } },
      ],
    },
  };
}
