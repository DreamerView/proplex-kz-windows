// Хлыст на карте раскроя: на низком хлысте (экран и печать раскроя в задании) длина видна у каждого отрезка —
// в самом отрезке (вдоль, мельче или поперёк) либо строкой «короткие по порядку» под хлыстом.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import CutBar from '../client/js/components/CutBar.js';

/** Вычисляемые поля компонента без Vue: каждое считается от уже посчитанных. */
function bar(props) {
  const ctx = { compact: false, print: false, big: true, hideAngle: false, markText: null, trimEnd: null, kerf: 4, trim: 10, ...props, ...CutBar.methods };
  for (const k of ['tEnd', 'low', 'layout', 'bigFs', 'bigLabels', 'tiny', 'compactLabels', 'notes']) Object.defineProperty(ctx, k, { get: () => CutBar.computed[k].call(ctx), configurable: true });
  return ctx;
}
const pieces = [3306, 620, 180, 96, 60, 45, 45].map((len, i) => ({ len, angle: 45, mark: '0004/' + (i + 1), label: 'Рама верх' }));
const whip = 6500, scale = 1029 / whip;

// Низкий хлыст 26 px: одна строка
const low = bar({ height: 26, scale, whip, bar: { pieces, free: 2000, remnant: true } });
assert.equal(low.low, true);
assert.equal(low.bigFs.lines, 0);
const L = low.bigLabels.filter((l) => !l.free);
assert.equal(L[0].mode, 'full');
assert.match(L[0].lines[0].t, /0004\/1/);                     // длина и изделие — в одну строку
assert.ok(L[0].fs <= 14);                                      // подпись мельче, чем на высоком хлысте
// Каждый отрезок: длина в отрезке или в строке под хлыстом — ни одна не пропала
function checkNumbers(ctx) {
  const notes=ctx.tiny, labels=ctx.bigLabels;
  ctx.bar.pieces.forEach((p,i)=>{
    const l=labels[i], note=notes.find(n=>n.start<=i+1 && n.end>=i+1);
    assert.equal(l.mode==='none' ? note?.text : l.text, String(p.len));
    assert.ok(l.title.includes(p.len+' мм'));
    assert.equal(!!note,l.mode==='none');
  });
}
checkNumbers(low);
assert.deepEqual(low.tiny.at(-1),{start:6,end:7,text:'45'});
// Число не шире своего отрезка (вдоль) и не выше хлыста (поперёк)
for (const l of L) {
  const w = l.text.length * l.fs * 0.62;
  if (l.mode === 'full' || l.mode === 'num') assert.ok(w <= l.px, `${l.text}: ${w} > ${l.px}`);
  if (l.mode === 'vert') assert.ok(w <= 26 && l.fs * 1.2 <= l.px, `${l.text} поперёк`);
}
// В цехе короткие резы занимают отдельную строку внутри высоты хлыста.
const high = bar({ height: 56, scale, whip, bar: { pieces, free: 2000, remnant: true } });
checkNumbers(high);
assert.equal(high.bigFs.h,38);
const roomy = bar({ height:56, scale, whip, bar:{pieces:pieces.slice(0,2)} });
assert.deepEqual(roomy.tiny,[]);
assert.equal(roomy.bigLabels[0].lines.length,2);
const decimal = [2429.4, 45.5, 45.5, 839.4, 45.5, 45.6, 443, 443.1].map(len=>({len,angle:90,label:'Профиль'}));
for (const [height,width,print] of [[22,520,true],[24,860,true],[26,290,false],[52,240,false],[56,1029,false],[100,1350,false]]) {
  const x=bar({height,scale:width/whip,print,whip,bar:{pieces:decimal,free:2120.5}});
  checkNumbers(x);
  assert.equal(x.bigLabels.at(-1).text,'2120.5');
  assert.ok(x.tiny.some(n=>n.start===2 && n.end===3 && n.text==='45.5'));
  assert.ok(x.tiny.some(n=>n.start===5 && n.end===5 && n.text==='45.5'));
}
console.log('Cut bar OK: exact decimals, ordered short cuts, print and shop');

// Прежний ключ складывал два числа, поэтому 955.4 + 90 совпадало с 1000.4 + 45.
const view=readFileSync(new URL('../client/js/views/CuttingView.js',import.meta.url),'utf8');
const grouped=new Function(view.slice(view.indexOf('    const groupCache ='),view.indexOf('    // Ключ профиля:'))+'return grouped;')();
const block=(n,len,angle,label='Рама')=>({n:String(n),count:1,pieces:[{len,angle,label,mark:'0001/'+n}]});
const rows=grouped({bars:[block(1,955.4,90),block(2,1000.4,45),block(3,1000.4,45),block(4,1000.4,45,'Створка')]});
assert.deepEqual(rows.map(g=>[g.label,g.whips,g.bar.pieces[0].len]),[['1',1,955.4],['2–3',2,1000.4],['4',1,1000.4]]);
assert.equal(rows[1].marks[0],'0001/2, 0001/3');

// Быстрый расчёт: раньше любые отрезки короче 9,5% хлыста оставались без числа.
const door = [
  { len: 468, label: 'Импост в створке', mark: 'в створке', angle: 90 },
  { len: 463, label: 'Штапик гор.', mark: 'гор.', angle: 45 },
  { len: 443, label: 'Арм. створки', mark: 'Арм. створки', angle: 90 },
];
const quick = (pieces, barWidth, opts = {}) => bar({ big: false, compact: true, barWidth, whip, bar: { pieces, remnant: true }, ...opts });
const wide = quick(door, 1325);
assert.deepEqual(wide.compactLabels.slice(0, 3).map(l => l.number), ['468', '463', '443']);
assert.ok(wide.compactLabels.every(l => l.caption));
assert.deepEqual(wide.notes, []);
const small = quick(door, 310);
assert.ok(small.compactLabels.slice(0, 3).every(l => l.number && l.vertical));
assert.deepEqual(small.notes.map(n => n.start), [1, 2, 3]);
assert.match(small.notes[0].description, /Импост в створке · 90°/);
assert.deepEqual(wide.layout, small.layout);
const short = { len: 45.5, label: 'Закладная', angle: '90/45', mark: 'А' };
const seq = [door[0], short, short, { ...short, mark: 'Б' }, short];
const narrow = quick(seq, 320);
assert.deepEqual(narrow.notes.map(n => [n.start, n.end]), [[1,1], [2,3], [4,4], [5,5]]);
assert.equal(narrow.notes[1].text, '45.5');
assert.equal(narrow.notes[1].description, 'А · Закладная · 90°/45°');
assert.match(narrow.notes[2].description, /^Б /);
const repeated = quick(Array(100).fill(short), 310);
assert.equal(repeated.notes[0].end, 100);
for (const remnant of [true,false]) {
  const q = quick([], 300, {bar: {pieces:[{len: 6431, angle:45}], free:45, remnant}});
  assert.equal(q.notes.length, 1);
  assert.equal(q.notes[0].free, true);
  assert.equal(q.notes[0].text, '45');
  assert.equal(q.notes[0].description, remnant ? 'Деловой остаток' : 'Отход');
}
for (const width of [0, 190, 310, 390, 740, 1024, 1325, 2400]) {
  const q = quick(seq, width);
  q.compactLabels.forEach((l, i) => {
    const n = q.notes.find(n => n.start <= i+1 && n.end >= i+1);
    assert.ok(l.number === l.text || n?.text === l.text);
    assert.ok(l.caption || n?.description === l.description);
  });
}
console.log('Quick cut OK: compact lengths, labels, positions, remainders and repeated cuts');

// Нажатие на подпись выделяет весь диапазон, на сам отрезок — только этот рез.
const beforePick = JSON.stringify(narrow.layout);
narrow.pick(2, 3);
assert.deepEqual(seq.map((_,i) => narrow.isPicked(i+1)), [false,true,true,false,false]);
narrow.pick(3);
assert.ok(narrow.isPicked(2,3) && narrow.isPicked(3) && !narrow.isPicked(2));
narrow.pick(3);
assert.equal(narrow.picked, null);
assert.equal(JSON.stringify(narrow.layout), beforePick);
wide.pick(1);
assert.equal(wide.notes.length, 1);
assert.equal(wide.notes[0].description, 'Импост в створке · 90°');
wide.pick(4);
assert.equal(wide.notes[0].free, true);
CutBar.watch.barWidth.call(wide);
assert.deepEqual(wide.notes, []);
wide.pick(2);
CutBar.watch.bar.call(wide);
assert.equal(wide.picked, null);
console.log('Compact selection OK: range, individual cut, full caption and reset');

// Общая карта. Один рез из двух хлыстов может дать разные детали для разных изделий.
const both = quick([{ len: 1500, angle: 45, productNo: 1, mateNo: 3, label: 'Рама лево', mateLabel: 'Рама право' }], 1325);
both.color = x => x;
assert.equal(both.compactLabels[0].description, 'Поз. 1 · Рама лево + Поз. 3 · Рама право · 45°');
assert.deepEqual(CutBar.computed.fills.call(both), [{a:'Поз. 1', b:'Поз. 3'}]);
const order = quick([1,1,3,1].map(productNo => ({len:1300, angle:90, label:'Импост', productNo})), 1325);
assert.deepEqual(order.notes, []);
order.showOrder = true;
assert.deepEqual(order.notes.filter(n=>!n.free).map(n=>[n.start,n.end,n.description]), [
  [1,2,'Поз. 1 · Импост · 90°'], [3,3,'Поз. 3 · Импост · 90°'], [4,4,'Поз. 1 · Импост · 90°'],
]);
assert.equal(order.notes.at(-1).free,true);
order.showOrder = false;
assert.deepEqual(order.notes, []);
const pair = quick([{len:2156, angle:45, label:'Рама лево',mateLabel:'Рама право',mark:'лево'}],1325);
assert.equal(pair.compactLabels[0].description,'Рама лево + Рама право · 45°');
console.log('Cut order OK: paired descriptions, positions, ordered groups and remainder');
