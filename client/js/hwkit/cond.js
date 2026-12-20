// Условия правил фурнитуры и метки значений — общие для конфигуратора и конструктора.
// Синтаксис (как в server/Calc/HwKit.php): термы через пробел — «и», «|» внутри терма — «или»;
// атомы: код опции / !код, параметр=a,b / параметр!=a.

/** «k=Метка|k2=Метка2» или {k: Метка} → [[k, Метка], …] */
export function vals(s) {
  if (s && typeof s === 'object') return Object.entries(s).map(([k, v]) => [String(k), String(v)]);
  return String(s || '').split('|').map((x) => x.trim()).filter(Boolean).map((x) => {
    const i = x.indexOf('=');
    return i > 0 ? [x.slice(0, i).trim(), x.slice(i + 1).trim()] : [x, x];
  });
}
export const valsObj = (s) => Object.fromEntries(vals(s));
/** Короткая метка: без пояснения в скобках / после двоеточия. */
export const short = (l) => String(l ?? '').split(/ \(|: /)[0];
/** Пояснение метки: текст в скобках или после двоеточия. */
export function hint(l) {
  const s = String(l ?? '');
  const m = s.match(/ \((.+)\)\s*$/) || s.match(/: (.+)$/);
  return m ? m[1] : '';
}

export const OPENING_NAMES = { tilt_turn: 'поворотно-откидная', turn: 'поворотная', tilt: 'откидная (фрамуга)', door: 'дверь', door_passive: 'дверь: пассивная створка' };
/** Открывания окна и двери — в конфигураторе показываются те, что подходят набору (оконный / дверной). */
export const WINDOW_OPENINGS = ['tilt_turn', 'turn', 'tilt'];
export const DOOR_OPENINGS = ['door', 'door_passive'];

export function openingOk(o, kind) {
  const v = String(o ?? '').trim();
  return v === '' || v === 'any' || v.split(',').map((x) => x.trim()).includes(kind);
}

/** Узлы активной створки двери: на пассивную — только по правилу, где она указана явно (как HwKit::DOOR_LOCK_SLOTS). */
export const DOOR_LOCK_SLOTS = ['drive', 'cylinder', 'handle', 'closer'];

/** Правило подходит створке (как HwKit::fitsOpening): по открыванию; замок, цилиндр, ручка и доводчик на пассивную дверную — только явно. */
export function fitsOpening(it, kind) {
  if (!openingOk(it?.opening, kind)) return false;
  if (kind !== 'door_passive' || !DOOR_LOCK_SLOTS.includes(String(it?.slot ?? ''))) return true;
  return String(it?.opening ?? '').split(',').map((x) => x.trim()).includes('door_passive');
}

/** Выполняется ли условие при опциях codes и значениях параметров params (включая hand, opening). */
export function evalCond(expr, codes, params) {
  const e = String(expr ?? '').trim();
  if (!e) return true;
  return e.split(/\s+/).every((term) => term.split('|').some((a) => a !== '' && atom(a, codes, params)));
}
function atom(a, codes, params) {
  const m = a.match(/^([A-Za-z_]\w*)(!?=)(.*)$/);
  if (m) {
    const inList = m[3].split(',').map((x) => x.trim()).includes(String(params[m[1]] ?? ''));
    return m[2] === '=' ? inList : !inList;
  }
  return a.startsWith('!') ? !codes.includes(a.slice(1)) : codes.includes(a);
}

/**
 * Условие → конструктор: { params: {code: [разрешённые значения]}, hand: ''|'L'|'R', opts: {code: 'yes'|'no'}, extra: [термы как есть] }.
 * «p!=a» разворачивается в «все, кроме a». Термы с «|» и неизвестные — в extra.
 */
export function parseCond(text, defs) {
  const st = { params: {}, hand: '', opts: {}, extra: [] };
  const byCode = Object.fromEntries((defs || []).map((p) => [p.code, vals(p.vals).map((x) => x[0])]));
  for (const t of String(text ?? '').trim().split(/\s+/).filter(Boolean)) {
    let m;
    if (t.includes('|')) st.extra.push(t);
    else if ((m = t.match(/^hand=([LR])$/)) && !st.hand) st.hand = m[1];
    else if ((m = t.match(/^(\w+)(!?=)([\w.,-]+)$/)) && byCode[m[1]] && !st.params[m[1]]) {
      const list = m[3].split(',').filter(Boolean);
      st.params[m[1]] = m[2] === '=' ? byCode[m[1]].filter((v) => list.includes(v)) : byCode[m[1]].filter((v) => !list.includes(v));
    } else if ((m = t.match(/^(!?)([A-Za-z_]\w*)$/)) && !byCode[m[2]] && !(m[2] in st.opts)) st.opts[m[2]] = m[1] ? 'no' : 'yes';
    else st.extra.push(t);
  }
  return st;
}
export function buildCond(st, defs) {
  const out = [];
  for (const p of defs || []) {
    const all = vals(p.vals).map((x) => x[0]);
    const allowed = (st.params[p.code] || []).filter((v) => all.includes(v));
    if (!allowed.length || allowed.length === all.length) continue;
    const not = all.filter((v) => !allowed.includes(v));
    // «не …» — только когда так заметно короче (петли!=hidden), иначе перечисление (cam=11,v)
    out.push(not.length < allowed.length - 1 ? p.code + '!=' + not.join(',') : p.code + '=' + allowed.join(','));
  }
  if (st.hand) out.push('hand=' + st.hand);
  for (const [c, v] of Object.entries(st.opts)) if (v === 'yes') out.push(c); else if (v === 'no') out.push('!' + c);
  return [...out, ...st.extra].join(' ');
}

/** Условие человеческими словами: [{ text, neg }] — для подписей у правил. */
export function condWords(text, defs, options) {
  const byCode = Object.fromEntries((defs || []).map((p) => [p.code, p]));
  const optName = Object.fromEntries((options || []).filter((o) => o.code).map((o) => [o.code, o.name]));
  const word = (a) => {
    let m;
    if ((m = a.match(/^hand(!?)=([LR,]+)$/))) return (m[1] ? 'не ' : '') + (m[2] === 'L' ? 'петли слева' : m[2] === 'R' ? 'петли справа' : 'петли ' + m[2]);
    if ((m = a.match(/^opening(!?)=([\w,]+)$/))) return (m[1] ? 'не ' : '') + m[2].split(',').map((x) => OPENING_NAMES[x] || x).join(', ');
    if ((m = a.match(/^(\w+)(!?)=([\w.,-]+)$/))) {
      const p = byCode[m[1]];
      if (!p) return m[1] + (m[2] ? ' ≠ ' : ' = ') + m[3];
      const o = valsObj(p.vals);
      return short(p.name) + ': ' + (m[2] ? 'не ' : '') + m[3].split(',').map((x) => short(o[x] || x)).join(', ');
    }
    if (a.startsWith('!')) return 'без «' + (optName[a.slice(1)] || a.slice(1)) + '»';
    return '«' + (optName[a] || a) + '»';
  };
  return String(text ?? '').trim().split(/\s+/).filter(Boolean).map((t) => {
    const alts = t.split('|').filter(Boolean);
    return { text: alts.map(word).join(' или '), neg: alts.length === 1 && /!/.test(alts[0]) };
  });
}

/** Примерная масса створки: стеклопакет ~20 кг/м² (4-16-4) + профиль с армированием ~1,3 кг/м. */
export const estimateKg = (w, h) => Math.max(5, Math.round((w * h) / 1e6 * 20 + (2 * (w + h)) / 1000 * 1.3));

// Same part and size filters for the assembly and the sash sidebar.
export function canAddPart(x,kit,kind) {
  if(!kit || !fitsOpening(x,kind))return false;
  for(const dim of ['w','h','kg']){
    if(+kit[dim]>0 && (+kit[dim]<+x[dim+'_from'] || (+x[dim+'_to']>0 && +kit[dim]>+x[dim+'_to'])))return false;
  }
  if(kit.params?.vhcorner){
    return !!+x.active && ['extra','handle'].includes(x.slot) && !kit.items.some(i=>i.sku===x.sku) && evalCond(x.opt,kit.codes||[],kit.params);
  }
  return true;
}
export function pinLabel(i){
  if(!+i.locks)return '';
  const n=' · '+Number(i.locks)+'C';
  if(i.sku==='VCD-2')return n+' · SK сбоку + GK снизу';
  if(i.sku==='VCD-8')return n+' SK · узкая';
  if(i.sku==='VCD-7')return n+' SK сверху';
  if(i.sku==='VCD-1')return n+' SK сбоку';
  if(/^V(CD|GR|MK|OK|AK|IL|YK|TA)/.test(i.sku))return n+' SK';
  return n+(i.cam==='v'?' · гриб.':'');
}
export function vhsBottom(w){
  return [
    ['vert','VAK + VY · 1C SK'],
    ...(w>=400&&w<=850?[['vok','VAK + VY и VOK-0 · 1C SK снизу']]:[]),
    ['secure','VCD-2 · 2C SK + GK и VM2035'],
    ...(w>=620?[['horiz','VCD-2 + VM2035 и VYK · 1C SK']]:[])
  ];
}
