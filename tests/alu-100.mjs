import {reinforce,extraPosts} from '../client/js/aluOptimize.js';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {ALU_TEMPLATES} from '../client/js/aluTemplates.js';
import {prepareCase} from '../client/js/aluCases.js';
import {aluSuite} from '../client/js/aluSuite.js';
const data=aluSuite.map(t=>{
 const {code,mm,kind}=t;
 const cv=prepareCase({settings:{},systems:[{code,material:'alu',id:1,kind}],glass:[{id:1,thickness:mm}],colors:[{id:1}],hardware:[{id:1},{id:2,kind:'door'}]},t);

 return [code,mm,cv,{wind:500,kits:true}];
});
assert.equal(new Set(data.map(x=>JSON.stringify(x))).size,100);
const run=data=>spawnSync(process.env.PHP_BINARY||'php',['-n',fileURLToPath(new URL('edge-fixture.php',import.meta.url))],{input:JSON.stringify(data),encoding:'utf8',maxBuffer:64*1024*1024});

function calc(xs){const p=run(xs);assert.equal(p.status,0,(p.stdout+p.stderr).slice(0,400));return JSON.parse(p.stdout)}
const res=calc(data);
assert.equal(res.length,100);
assert.equal(new Set(data.map(d=>d[0])).size,32);
let axes=0,checks=0,stops=0;
const trials=[];
for(const [i,r] of res.entries()){
 const [code,mm,c,settings]=data[i],a=r.alu_review;
 assert.equal(a.code,code);assert(r.bom.length&&r.cuts.length&&r.totals.cost_total>0);
 assert.equal(r.geometry.width,c.width);assert.equal(r.geometry.height,c.height);
 assert(!r.bom.some(b=>b.no_price&&b.src.type!=='labor'));
 for(const cut of r.cuts){
  assert(cut.list.every(p=>p.len>0&&p.len<=cut.whip));
  assert(cut.bars.every(b=>b.free>=0));
 }
 if(code.startsWith('GOLD-45'))assert(r.cuts.some(k=>k.sku==='4551'));
 for(const b of a.checks){assert.equal(b.n,b.actual,b.sku);checks++}
 if(a.stops.length){stops++;console.log(i+1,code,a.stops[0])}
 axes+=a.tested;
 const p=reinforce(c,r);
 if(p)trials.push([code,mm,p.out,settings]);
}
const dense=[];
for(const [i,r] of res.entries())if(r.alu_review.failed&&data[i][0].startsWith('AH-MQ')){
 const [code,mm,c,settings]=data[i];
 for(const f of [2,3]){const alt=extraPosts(c,r,f);if(alt)dense.push([code,mm,alt,settings])}
}
const variants=calc(dense);
assert.deepEqual(new Set(variants.filter(a=>!a.alu_review.stops.length).map(a=>a.alu_review.code)),new Set(['AH-MQMK50-80','AH-MQMK50-100']));
assert(variants.some(a=>a.alu_review.failed>0));
assert.equal(trials.length,5);
assert.equal(axes,186);assert.equal(stops,7);
const estimates=res.filter(r=>r.alu_review.reserve.length);
assert.equal(estimates.length,9);
for(const {alu_review:a,cuts,bom} of estimates){
 assert.equal(a.stops.length,0);
 assert(a.reserveCost>0 && a.advice.length);
 for(const x of a.reserve){
  assert(!cuts.some(c=>c.sku===x.sku));assert(!bom.some(c=>c.sku===x.sku));
 }
 if(a.code.endsWith('-76')){
  assert(a.reserve.some(x=>x.sku==='CLS.00.W0160'));
  const pairs=a.reserve.filter(x=>x.sku.startsWith('AWD75.04'));
  assert.equal(pairs.length,cuts.some(k=>k.sku==='AWD65.15.06')?2:0);
  for(const row of pairs)assert.equal(row.n,2*cuts.find(k=>k.sku==='AWD65.15.06').list.length);
 }
 else assert.equal(a.reserve.find(x=>x.sku==='AWD75.045').n,bom.find(k=>k.sku==='AWD65.36.37').net);
}
console.log('MQ alternatives checked',variants.length);
console.log({axes,checks,stops});
assert(trials.length);
for(const r of calc(trials)){assert(r.alu_review.tested);assert.equal(r.alu_review.failed,0);assert(!r.alu_review.stops.length)}
console.log('Rechecked wind variants',trials.length);
const fixed=()=>({sash:'fixed'}),split=(split,sizes,...children)=>({split,sizes,children});
const side=()=>split('h',[1250,750],fixed(),fixed());
const door={sash:'door_out_r',inner:split('h',[1207,735],{}, {})};
const root=split('h',[300,2000],split('v',[925,925],fixed(),fixed()),split('v',[475,900,475],side(),door,side()));
const bay={...data.find(a=>a[0]==='AH-XJ65K-D')[2],width:1850,height:2300,extras:{threshold:'alu'},root};
const reference=calc([['AH-XJ65K-D',24,bay,{k05:true,kits:true}]])[0];
for(const [sku,sizes] of Object.entries({'XJ-65K05':[856,1978,1978],'XJ-65K24':[814,814,1942,1942],'XJ-65K10':[754]})){
 const got=reference.cuts.filter(c=>c.sku===sku).flatMap(c=>c.list.map(p=>p.len)).sort((a,b)=>a-b);
 assert.deepEqual(got,sizes,sku+' '+got);
}
console.log('4102 K05/K24/K10 verified');

if(process.argv.includes('--extended')){
 const keys=new Set();
 let trialFailed=0,blocked=0,estimated=0,checked=0,alternatives=0;
 for(const [dw,dh] of [[0,0],[-40,0],[40,0],[0,-60],[0,60]]){
  const batch=aluSuite.map((t,i)=>{
   const {code,mm,kind}=t;
   const c=prepareCase({settings:{},systems:[{code,material:'alu',id:1,kind}],glass:[{id:1,thickness:mm}],colors:[{id:1}],hardware:[{id:1},{id:2,kind:'door'}]},{...t,w:t.w+dw,h:t.h+dh});
   assert.equal(c.width,data[i][2].width+dw);assert.equal(c.height,data[i][2].height+dh);
   keys.add(JSON.stringify([code,mm,c]));
   return [code,mm,c,{wind:500,kits:true}];
  });
  const results=calc(batch);
  const reduced=calc(batch.map(([code,mm,c,s])=>[code,mm,c,{...s,wind:400}]));
  assert.equal(results.length,100);
  for(const [i,r] of results.entries()){
   const a=r.alu_review;
   if(a.tested){
    assert.equal(a.wind.base,500);assert.equal(a.wind.trial,400);
    assert.equal(a.wind.failed,reduced[i].alu_review.failed);
    if(a.wind.failed)trialFailed++;
    assert.deepEqual(r.statics.map(x=>x.trial_mm),reduced[i].statics.map(x=>x.defl));
   } else assert.equal(a.wind,null);
   assert.equal(a.code,batch[i][0]);
   assert.equal(r.geometry.width,batch[i][2].width);
   assert.equal(r.geometry.height,batch[i][2].height);
   assert(r.totals.cost_total>0&&r.bom.length&&r.cuts.length);
   for(const c of r.cuts){assert(c.list.every(p=>p.len>0&&p.len<=c.whip));assert(c.bars.every(b=>b.free>=0))}
   for(const k of a.checks)assert.equal(k.n,k.actual);
   if(a.reserve.length)estimated++;
   if(a.stops.length){
    blocked++;
    assert(a.failed>0);
    const [code,mm,c,settings]=batch[i];
    const choices=[reinforce(c,r)?.out,extraPosts(c,r,2),extraPosts(c,r,3)].filter(Boolean);
    if(choices.length&&calc(choices.map(x=>[code,mm,x,settings])).some(x=>x.alu_review.tested>=a.tested&&!x.alu_review.stops.length))alternatives++;
    else console.log('Unresolved',code,c.width,c.height);
   }
   checked+=a.tested;
  }
 }
 assert.equal(keys.size,500);assert.equal(blocked,alternatives);
 console.log({unique:keys.size,trialFailed,blocked,estimated,checked,alternatives});
}
