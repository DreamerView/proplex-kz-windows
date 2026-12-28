// CLI fixtures only. Includes PHP startup, test catalogs, serialization and JSON parsing.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {aluSuite} from '../client/js/aluSuite.js';
import {prepareCase} from '../client/js/aluCases.js';
import {makeCartPlan} from '../client/js/productionCarts.js';
import {markSheets,assemblySheet} from '../client/js/workshop.js';
function php(file,data){
  const r=spawnSync(process.env.PHP_BINARY||'php',['-n','-d','memory_limit=512M',fileURLToPath(new URL(file,import.meta.url))],
    {input:JSON.stringify(data),encoding:'utf8',maxBuffer:128*1024*1024,timeout:60000});
  assert.equal(r.status,0,(r.stderr+r.stdout).slice(0,400));
  return JSON.parse(r.stdout);
}
const timings={};
function measure(name,fn){
  const t=performance.now(),out=fn();
  timings[name]=+(performance.now()-t).toFixed(2);
  return out;
}
const al=[[0,0],[-40,0],[40,0],[0,-60],[0,60]].map(([dw,dh])=>aluSuite.map(t=>{
  const {code,mm,kind}=t;
  const c=prepareCase({settings:{},systems:[{code,material:'alu',id:1,kind}],glass:[{id:1,thickness:mm}],colors:[{id:1}],hardware:[{id:1},{id:2,kind:'door'}]},{...t,w:t.w+dw,h:t.h+dh});
  return [code,mm,c,{wind:500,kits:true}];
}));
assert.equal(new Set(al.flat().map(x=>JSON.stringify(x))).size,500);
const pvc=measure('pvc500',()=>php('large-orders.php',[]));
const alu=measure('al5x100',()=>al.flatMap(batch=>php('edge-fixture.php',batch)));
assert.equal(pvc.length,500);assert.equal(alu.length,500);
assert.equal(new Set(pvc.map(r=>r.case.join('/'))).size,500);
for(const [name,group] of Object.entries({pvc,alu})){
 const stats={stop:0,review:0,clear:0,cuts:0,leaves:0,wind:0,hardware:0};
 for(const r of group){
   const {release_check:g,engineering:eng,hardware_review:h,totals:t,geometry:geo}=r;
   assert.ok(g&&h&&eng&&geo.width>0&&geo.height>0);
   assert.ok(Number.isFinite(t.weight_kg)&&t.weight_kg>=0&&t.price_total>0);
   assert.ok(Math.abs(t.price_total-t.price*t.quantity)<=0.02);
   assert.ok(Math.abs(t.cost_total-t.cost*t.quantity)<=0.02);
   assert.ok(h.stop.every(x=>g.stop.includes(x))&&h.review.every(x=>g.review.includes(x)));
   stats[g.stop.length?'stop':g.review.length?'review':'clear']++;
   for(const x of r.cuts){
     assert.ok(x.list.length);
     stats.cuts+=x.list.length;
     for(const p of x.list)assert.ok(Number.isFinite(+p.len)&&p.len>0);
   }
   for(const x of eng.leaves||[]){
     assert.ok(x.w>0&&x.h>0&&x.kg>=0);
     if(x.selected_set)stats.hardware++;
     stats.leaves++;
   }
   if(eng.wind?.pressure!=null){assert.ok(eng.wind.pressure>=0&&Number.isFinite(eng.wind.pressure));stats.wind++}
   for(const cell of geo.cells)for(const p of cell.parts){
     assert.ok(p.glass.w>0&&p.glass.h>0);
   }
 }
 console.log(name,JSON.stringify(stats));
}
const products=[...pvc,...alu].map(({geometry,cuts,totals,bom},i)=>{
  assert.ok(totals.cost_total>0&&bom.length&&cuts.length);
  const bars=cuts.flatMap(c=>c.list.map(p=>({...p,sku:c.sku,role:c.role})));
  assert.ok(bars.length&&bars.every(p=>p.len>0));
  const fills=geometry.cells.flatMap(c=>c.parts.map((p,k)=>({...p.glass,cell:c.path,part:c.parts.length>1?k+1:null})));
  const mark='Test/'+(i+1);
  return {item_id:i+1,mark,instances:[mark],qty:1,geometry,bars,fills};
});
const plan=measure('carts',()=>makeCartPlan(products));
const cards=measure('maps',()=>markSheets(products,70,plan).map(assemblySheet));
assert.equal(cards.length,1000);
const labels=cards.flatMap(m=>m.rows.map(r=>r.code));
assert.equal(labels.length,new Set(labels).size);
assert.equal(labels.length,products.reduce((n,p)=>n+p.bars.length+p.fills.length,0));
assert.ok(cards.every(m=>m.ready&&!m.unmatched));
const lot=[{...products[0],qty:1000,instances:Array.from({length:1000},(_,i)=>'Test/1#'+(i+1))}];
const lotPlan=makeCartPlan(lot);
const full=measure('allCopies',()=>markSheets(lot,70,lotPlan).map(assemblySheet));
const one=measure('oneCopy',()=>markSheets(lot,70,lotPlan,'','Test/1','Test/1#987').map(assemblySheet));
assert.equal(one.length,1);assert.deepEqual(one[0],full[986]);
assert.equal(markSheets(lot,70,lotPlan,'','Test/1','missing').length,0);
console.log('1000 products',labels.length,'unique labels',plan.total,'cart pieces');
console.log('ms',JSON.stringify(timings));
