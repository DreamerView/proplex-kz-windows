// node tests/alhause67.mjs (PHP 8.3), or pass a JSON result from the PHP fixture.
import assert from 'node:assert/strict';
import {fixture,checkPlan} from './alhauseFixture.mjs';
const {base,variant,order,items,cuts}=fixture(67);
checkPlan(items,cuts,32080);
const whips=cuts.reduce((sum,c)=>sum+c.whips,0);
assert.equal(whips,8379);
assert.equal(whips+cuts.reduce((sum,c)=>sum+c.pattern_saved,0),8480);
const loss=cuts.reduce((sum,c)=>sum+c.whips*c.whip-c.list.reduce((s,p)=>s+p.len,0)
  -c.bars.reduce((s,b)=>s+(b.remnant?b.free*b.count*b.rep:0),0),0);
assert.equal(Math.round(loss),1237467);

assert.equal(order.length,170);
assert.equal(items.reduce((s,x)=>s+x.q,0),794);
assert.equal(items.reduce((s,x)=>s+x.q*x.r.geometry.width*x.r.geometry.height,0),6626740000);
assert.equal(items.reduce((s,x)=>s+x.q*x.r.count.glass,0),3856);
assert.equal(items.reduce((s,x)=>s+x.q*(x.r.geometry.facade_splices?.length||0),0),106);
for(const [sku,n] of Object.entries({'XJ-75K01':908,'ZJYF-4501':99,'XJ-75K04':154,'MQ-MK5050-30':43,'XJ-75K08-1.4':66,'MQ-MK5050':310,'XJ-75K03':539,'XJ-65K27':1903,'MQ-MK50-YB-1':872,'MQ-MK50-KG':872,'AH-FAC-TERMO':872}))assert.equal(cuts.find(c=>c.sku===sku).whips,n,sku);

// Дверь №169. Для K24 с алюминиевым порогом вычет K05 применяется только сверху.
const i=order.findIndex(x=>x.num===169);
assert.equal(order[i].extras.threshold,'alu');
const h=order[i].height - 64 + 28 - 20 + 8;
assert.equal(h,2452);
for (const [result,sash,length,stock,yieldCount] of [
  [base,'XJ-75K24',h-22.6,6000,2],
  [variant,'XJ-75K04',h,4800,1],
]) {
  const item=result.items[i];
  assert.ok(item.cuts.some(c=>c.sku===sash));
  const stile=item.cuts.find(c=>c.sku==='XJ-75K08-1.4');
  assert.equal(stile.whip,stock);
  assert.deepEqual(stile.list.map(p=>p.len),[length]);
  const pair=length*2+5+2*20; // один пропил между деталями и две торцовки
  assert.deepEqual(item.geometry.meeting_cut,{length,stock,yield:yieldCount,pair});
  assert.equal(pair<=stock,yieldCount===2);
}
assert.ok(base.items[i].warnings.some(w=>w.includes('K05') && w.includes('22,6')));
console.log('AL HAUSE #67 · 794 units · 3856 fills · preliminary splice positions',cuts.map(x=>[x.sku,x.whips]));
