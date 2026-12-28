// node tests/release-337.mjs [path to the v330 checkout]. Only project fixtures, no live data.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {aluCases,prepareCase} from '../client/js/aluCases.js';
const root=fileURLToPath(new URL('../',import.meta.url));
const data=aluCases.map((t,i)=>[t.code,t.mm,prepareCase({settings:{},systems:[{code:t.code,material:'alu',id:i+1,kind:t.kind||'window'}],glass:[{id:1,thickness:t.mm}],colors:[{id:1}],hardware:[{id:1},{id:2,kind:'door'}]},t)]);
function run(file,input,args=[]){
 const p=spawnSync(process.env.PHP_BINARY||'php',[file,...args],{input:JSON.stringify(input),encoding:'utf8',maxBuffer:32*1024*1024});
 assert.equal(p.status,0,(p.stderr+p.stdout).slice(0,500));
 return JSON.parse(p.stdout);
}
function batch(dir){
 const pvc=run(resolve(root,'tests/release-337.php'),[],[dir]);
 const al=run(resolve(dir,'tests/alu-cases.php'),data);
 assert.equal(pvc.length,15);assert.equal(al.length,20);
 assert.equal(new Set(pvc.map(r=>r.case)).size,15);
 assert.equal(new Set(data.map(([code,mm,c])=>JSON.stringify([code,mm,c.root,c.extras]))).size,20);
 return [...pvc,...al].map((r,i)=>{
   const name=r.case||aluCases[i-15].name;
   const t=r.totals;
   assert.ok(r.cuts.length&&r.bom.length&&t.cost_total>0&&t.price_total>0,name);
   assert.ok(r.bom.every(b=>Number.isFinite(+b.qty)&&Number.isFinite(+b.net)),name);
   const cuts=r.cuts.flatMap(c=>c.list.map(p=>[c.sku,p.label,p.len,p.angle,p.reinf?.sku,p.reinf?.len]));
   assert.ok(cuts.length&&cuts.every(x=>x[2]>0&&(!x[4]||x[5]>0)),name);
   assert.ok(Math.abs(t.cost*t.quantity-t.cost_total)<0.02,name);
   assert.ok(Math.abs(t.price*t.quantity-t.price_total)<0.02,name);
   return {name,cuts,bom:r.bom.map(b=>[b.sku,b.name,b.unit,b.net,b.qty,b.price,b.cost]),joints:r.joints,
     totals:[t.cost_total,t.price_total,t.area_m2,t.weight_kg,t.max_sash_kg]};
 });
}
const current=batch(root);
if(process.argv[2]){
 const previous=batch(resolve(process.argv[2]));
 for(const [i,row] of current.entries())assert.deepEqual(row,previous[i],row.name);
 console.log('Baseline match:',current.length);
}
console.log('15 PVC + 20 AL',current.reduce((s,x)=>s+x.cuts.length,0),'cuts,',current.reduce((s,x)=>s+x.bom.length,0),'BOM lines');
