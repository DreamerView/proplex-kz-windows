// node tests/control-100.mjs [reference checkout]. Isolated catalogs, no customer data.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {aluSuite} from '../client/js/aluSuite.js';
import {prepareCase} from '../client/js/aluCases.js';
const root=fileURLToPath(new URL('../',import.meta.url));
function run(file,input,args=[]){
 const r=spawnSync(process.env.PHP_BINARY||'php',[file,...args],{input:JSON.stringify(input),encoding:'utf8',maxBuffer:64*1024*1024});
 assert.equal(r.status,0,(r.stderr+r.stdout).slice(0,400));
 return JSON.parse(r.stdout);
}
const specs=aluSuite.filter((_,i)=>i%2===0).map(t=>{
 const {code,mm,kind}=t;
 return [code,mm,prepareCase({settings:{},systems:[{code,material:'alu',id:1,kind}],glass:[{id:1,thickness:mm}],colors:[{id:1}],hardware:[{id:1},{id:2,kind:'door'}]},t)];
});
assert.equal(new Set(specs.map(t=>JSON.stringify(t))).size,50);
function batch(dir){
 const pvc=run(resolve(root,'tests/control-100.php'),[],[dir]);
 const al=run(resolve(dir,'tests/alu-cases.php'),specs);
 assert.equal(new Set(pvc.map(x=>x.name)).size,50);
 assert.equal(pvc.length,50);assert.equal(al.length,50);
 return [...pvc,...al].map(({name,cuts,bom,joints,totals:t},i)=>{
   name??=specs[i-50][0]+' #'+i;
   assert.ok(cuts.length&&bom.length&&t.cost_total>0&&t.price_total>0,name);
   for(const k of ['price','cost'])assert.ok(Math.abs(t[k]*t.quantity-t[k+'_total'])<0.02,name);
   const pieces=[];
   for(const c of cuts){
     const planned=[];
     for(const b of c.bars){
       const length=b.pieces.reduce((s,p)=>s+p.len,0);
       assert.ok(length+(b.pieces.length-1)*c.kerf+c.trim+(c.trim_end??c.trim)<=c.whip+0.001,name+' '+c.sku);
       for(let j=0;j<(b.count||1);j++)for(const p of b.pieces)planned.push(p.len+'|'+p.angle);
     }
     assert.deepEqual(planned.sort(),c.list.map(p=>p.len+'|'+p.angle).sort(),name+' '+c.sku);
     for(const p of c.list){
       assert.ok(p.len>0&&(!p.reinf||p.reinf.len>0&&p.reinf.len<=p.len),name);
       pieces.push([c.sku,p.label,p.len,p.angle,p.reinf?.sku,p.reinf?.len]);
     }
   }
   const items=bom.map(b=>{
     for(const k of ['net','qty','price','cost'])assert.ok(Number.isFinite(+b[k]),name+' '+b.sku);
     assert.ok(Math.abs(b.qty*b.price-b.cost)<0.011,name+' '+b.sku);
     return [b.group,b.sku,b.name,b.unit,b.qty,b.net,b.price,b.cost];
   });
   return {name,pieces,items,joints,totals:[t.quantity,t.cost_total,t.price_total,t.area_m2,t.weight_kg,t.max_sash_kg]};
 });
}
const rows=batch(root);
if(process.argv[2]){
 const ref=batch(resolve(process.argv[2]));
 rows.forEach((r,i)=>assert.deepEqual(r,ref[i],r.name));
 console.log('Compared all 100 cut lists, joint counts, BOM and totals to reference');
}
console.log('50 PVC + 50 AL,',rows.reduce((s,x)=>s+x.pieces.length,0),'cuts,',rows.reduce((s,x)=>s+x.items.length,0),'lines,',new Set(specs.map(s=>s[0])).size,'AL systems');
