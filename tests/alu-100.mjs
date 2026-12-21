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
assert.equal(axes,186);assert.equal(stops,15);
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
