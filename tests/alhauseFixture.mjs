// Запускается из alhause67.mjs и alhause92.mjs на локальном каталоге PHP.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {planBars} from '../client/js/cutPlan.js';
import {mergePriceFlags} from '../client/js/costReview.js';
import {materialKey} from '../client/js/specMaterial.js';
import {whipPurchase} from '../client/js/whipPurchase.js';
import {materialList,stepFor,orderQty} from '../client/js/materialList.js';
import CutBar from '../client/js/components/CutBar.js';

const read = path => fs.readFileSync(path, 'utf8');
const src = read('client/js/views/ConstructorView.js');
const start = src.indexOf('    const cutsScoped = computed(');
const end = src.indexOf('    /** Себестоимость выбранного объёма', start);
assert.ok(start >= 0 && end > start, 'Не найден расчёт раскроя и спецификации');
const calculate = new Function('scopeSrc','scopeNow','catalog','computed','stepFor','orderQty',
  'planBars','materialKey','stale','busy','mergePriceFlags',src.slice(start,end) + 'return {cuts:cutsScoped.value,bom:bomScoped.value};');
export const run = items => calculate({value:items},{value:'all'},{value:{settings:{remnant_min:500}}},
  fn=>({value:fn()}),stepFor,orderQty,planBars,materialKey,{value:false},{value:false},mergePriceFlags);

export function fixture(num) {
  const path = 'tests/alhause' + num;
  const [base, variant] = JSON.parse(process.argv[2] ? read(process.argv[2]) :
    execFileSync('php', [path + '.php'], {maxBuffer:60e6}));
  const order = JSON.parse(read(path + '.json'));
  assert.equal(variant.items.length, order.length);
  assert.equal(base.items.length, order.length);
  const items = variant.items.map((r,index) => ({r,index,q:order[index].quantity}));
  const {cuts,bom} = run(items);
  const list = materialList(items,whipPurchase(bom,cuts));
  return {base,variant,order,items,cuts,bom,list};
}

// Та же компактная карта, что в быстром расчёте. На узком экране подпись может уйти под хлыст.
function checkLabels(c, bar, barWidth) {
  const ctx = {...CutBar.methods, bar, barWidth, compact:true, whip:c.whip, kerf:c.kerf, trim:c.trim, tEnd:c.trim_end};
  ctx.layout = CutBar.computed.layout.call(ctx);
  ctx.compactLabels = CutBar.computed.compactLabels.call(ctx);
  const notes = CutBar.computed.notes.call(ctx);
  bar.pieces.forEach((p,i) => {
    const l = ctx.compactLabels[i];
    const n = notes.find(n => !n.free && n.start <= i+1 && n.end >= i+1);
    assert.ok(l.number === String(p.len) || n?.text === String(p.len), c.sku);
    assert.ok(l.description.includes('Поз. ' + p.productNo + ' · ') && l.description.includes(p.label), c.sku);
    assert.ok(l.caption || n?.description === l.description, c.sku);
  });
}

// На бумаге и на планшете нужна та же длина, вплоть до десятых миллиметра.
function checkMap(c,bar,height,width,print) {
  const ctx = {...CutBar.methods,bar,big:true,print,height,scale:width/c.whip,whip:c.whip,kerf:c.kerf,trim:c.trim,tEnd:c.trim_end};
  for (const k of ['layout','low','bigFs','bigLabels','tiny']) ctx[k]=CutBar.computed[k].call(ctx);
  bar.pieces.forEach((p,i)=>{
    const l=ctx.bigLabels[i];
    const text=l.mode==='none' ? ctx.tiny.find(n=>n.start<=i+1 && n.end>=i+1)?.text : l.text;
    assert.equal(text,String(p.len),c.sku);
  });
}

export function checkPlan(items,cuts,total) {
  // Сверяем с деталями отдельных изделий до объединения, включая повторы и парные резы.
  const key = (c,no,p,label) => JSON.stringify([c.sku,c.whip,no,p.len,p.angle,label]);
  const expected = [], actual = [];
  for (const {r,index,q} of items) for (const c of r.cuts) for (const p of c.list) {
    assert.ok(p.len > 0 && p.label?.trim(), c.sku);
    for (let i=0; i<q; i++) expected.push(key(c,index+1,p,p.label));
  }
  assert.equal(expected.length,total);
  for (const c of cuts) {
    assert.equal(c.over,0,c.sku);
    let whips = 0;
    for (const b of c.bars) {
      whips += b.count * b.rep;
      const used = b.pieces.reduce((s,p)=>s+p.len,0) + (b.pieces.length-1)*c.kerf;
      assert.ok(used <= c.whip-c.trim-c.trim_end+1e-6,c.sku);
      for (const width of [310,1325]) checkLabels(c,b,width);
      checkMap(c,b,24,520,true);
      checkMap(c,b,52,310,false);
      for (let i=0; i<b.rep; i++) for (const p of b.pieces) {
        actual.push(key(c,p.productNo,p,p.label));
        if (b.count === 2) actual.push(key(c,p.mateNo,p,p.mateLabel));
      }
    }
    assert.equal(whips,c.whips,c.sku);
  }
  assert.equal(actual.length,expected.length);
  actual.sort();
  expected.sort().forEach((part,i)=>assert.equal(actual[i],part));
}
