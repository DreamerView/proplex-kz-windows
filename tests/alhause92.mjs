// node tests/alhause92.mjs (PHP 8.3), or pass a JSON result from the PHP fixture.
import assert from 'node:assert/strict';
import {fixture,checkPlan,run} from './alhauseFixture.mjs';
const {base,variant,order,items,cuts,bom,list}=fixture(92);
checkPlan(items,cuts,1495);
const whips=cuts.reduce((sum,c)=>sum+c.whips,0);
assert.equal(whips,386);
assert.equal(whips+cuts.reduce((sum,c)=>sum+c.pattern_saved,0),390);
const loss=cuts.reduce((sum,c)=>sum+c.whips*c.whip-c.list.reduce((s,p)=>s+p.len,0)
  -c.bars.reduce((s,b)=>s+(b.remnant?b.free*b.count*b.rep:0),0),0);
assert.equal(Math.round(loss),72988);

const expected={'MQ-MK50120':65,'MQ-MK5080':24,'MQ-MK5050-30':5,'MQ-MK50-KG':72,'MQ-MK50-YB-1':72,'XJ-75K01':18,'XJ-75K09':3,'XJ-65K27':23,'XJ-75K08-1.4':5,'XJ-75K04':18,'XJ-75K03':9};
assert.equal(order.length,13);
assert.equal(items.reduce((sum,x)=>sum+x.q,0),40);
// Термовставка идёт отдельной строкой комплектации. Проверяем её закупку вместе с 11 профилями.
const termo=cuts.find(c=>c.sku==='AH-FAC-TERMO');
assert.equal(termo.role,'kit');
const press=cuts.find(c=>c.sku==='MQ-MK50-YB-1');
assert.equal(press.role,'fac_press');
const parts=c=>c.list.map(p=>[p.productNo,p.len,p.angle]);
assert.equal(termo.list.length,236);
assert.deepEqual(parts(termo),parts(press));
assert.equal(bom.filter(x=>x.sku===termo.sku).length,1);
expected[termo.sku]=72;
assert.equal(cuts.length,Object.keys(expected).length);
for(const [sku,n] of Object.entries(expected)){
  const c=cuts.find(x=>x.sku===sku);
  assert.equal(c.whips,n,sku);
  assert.equal(c.over,0);
  assert.equal(c.whip,sku==='XJ-75K08-1.4'?4800:6000);
  const lines=list.rows.filter(x=>x.sku===sku);
  assert.equal(lines.length,1,sku);
  assert.equal(lines[0].qty,n*c.whip/1000);
}
assert.equal(items.reduce((s,x)=>s+x.q*x.r.count.glass,0),144);
assert.equal(items.reduce((s,x)=>s+x.q*x.r.count.fac_post,0),65);
assert.equal(items.reduce((s,x)=>s+x.q*x.r.count.fac_transom,0),171);
assert.equal(items.reduce((s,x)=>s+x.q*x.r.geometry.width*x.r.geometry.height,0),213532000);
assert.equal(Math.round(bom.find(x=>x.sku==='AH-FAC-TERMO').net*1000),409800);
assert.ok(bom.some(x=>x.sku==='MQ-MK5080CX'));
assert.ok(base.items[0].cuts.some(x=>x.sku==='MQ-MK5050'));
assert.ok(base.items[8].cuts.some(x=>x.sku==='XJ-75K24'));
assert.equal(base.items[8].cuts.find(x=>x.sku==='XJ-75K08-1.4').whip,6000);
assert.equal(variant.items[8].geometry.acc.hinge_cover,'#232730');
assert.equal(variant.items[0].geometry.facade_bars.length,10);
const other=structuredClone(items[9]);
other.r.cuts.find(x=>x.sku==='XJ-75K01').stock_key+='-other';
assert.equal(run([items[8],other]).cuts.filter(c=>c.sku==='XJ-75K01').length,2);

// В старой записи об отгрузке указано 25 хлыстов. Здесь проверяем потребность по карте.
// Нижняя граница с учётом торцовки и пропилов между деталями. Реальная укладка проверена в checkPlan.
const rail=cuts.find(c=>c.sku==='MQ-MK5080');
const net=rail.list.reduce((sum,p)=>sum+p.len,0);
assert.equal(net,136658);
assert.equal(rail.list.length,171);
assert.deepEqual([rail.trim,rail.trim_end,rail.kerf],[20,20,5]);
const minBars=Math.ceil((net+rail.list.length*rail.kerf)/(rail.whip-rail.trim-rail.trim_end+rail.kerf));
assert.equal(minBars,24);
assert.equal(rail.whips,minBars);
console.log('AL HAUSE #92 · 40 units · 144 fills · 11 profiles + thermal strip · 24 transom bars');
