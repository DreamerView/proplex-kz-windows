import {switchSeries} from '../client/js/construction.js';
import {metrics,groupRows,attest,rankOptions} from '../client/js/aluNodes.js';
import {reinforce,extraPosts,layoutTrials} from '../client/js/aluOptimize.js';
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
// Run together with alu-100.mjs --extended for 500 + 500 unique designs.
const cases=[
 ['DORO-AWD65-63',32,'awLobby'],['DORO-AWD65-54',32,'corner'],
 ['DORO-CS45',24,'aw8'],['DORO-CS45-D',24,'ad2u'],
 ['AH-XJ65K-D',24,'ad2p'],['AH-XJ75K-D',32,'ad1s2'],
 ['AH-XJ65K',32,'combined'],['GF50-STD',32,'af42'],
 ['AH-MQMK50-120',32,'af32'],['DORO-AWD65-76',32,'aw5']
];
const all=new Set(), counts={};let axes=0,risks=0,trial=0,pads=0,lines=0,options=0;
for(const [code,mm,id] of cases){
 const base=data.find(d=>d[0]===code)[2];
 const t=ALU_TEMPLATES.find(t=>t.id===id);
 const batch=Array.from({length:50},(_,i)=>{
  const c=structuredClone(base),dw=10*(i%10)+3,dh=15*Math.floor(i/10)+7;
  c.width=(t?.w||5550)+dw;c.height=(t?.h||2100)+dh;
  if(t)c.root=t.root();
  else {
   const bend=id==='corner',a=bend?99002:99001;
   c.root={join:true,split:'v',sizes:[1100,3390+dw,930],children:[
    {sash:'fixed'},ALU_TEMPLATES.find(x=>x.id==='awLobby').root(),{sash:'fixed'}],
    connectors:[{article_id:a},{article_id:a}],gaps:bend?[65,65]:[0,0]};
   if(!bend)c.width-=130;
  }
  if(code==='GF50-STD')Object.assign(c.extras,{gf50_joint:'4001',gf50_mullion:'GF50.2004.XX'});
  all.add([code,c.width,c.height].join('/'));
  return [code,mm,c,{wind:500,kits:true,k05:true,corner90:id==='corner'}];
 });
 const result=calc(batch);assert.equal(result.length,50);
 const variants=[];
 for(const [i,r] of result.entries()){
  const a=r.alu_review,c=batch[i][2];
  assert(groupRows(r).length>0);assert(metrics(r).profile>0);
  assert.equal(a.code,code);assert.equal(r.geometry.width,c.width);assert.equal(r.geometry.height,c.height);
  assert(r.bom.length&&r.cuts.length&&r.totals.cost_total>0);
  for(const k of r.cuts){assert(k.list.every(p=>p.len>0&&p.len<=k.whip));assert(k.bars.every(b=>b.free>=0))}
  for(const k of a.checks){assert.equal(k.n,k.actual,k.sku);lines++}
  if(id==='corner')assert.equal(r.cuts.find(k=>k.sku==='TEST-90')?.list.length,2);
  if(id==='combined')assert.equal(r.cuts.find(k=>k.sku==='EST-JOIN-GF50-STD')?.list.length,2);
  if(['corner','aw8','aw5','awLobby'].includes(id)){
   const matches=r.bom.filter(b=>['PVC.WD.0002.L100','PVC.CS.01'].includes(b.sku));
   assert.equal(matches.length,1);
   assert.equal(matches[0].net,r.geometry.cells.reduce((n,x)=>n+(x.type==='fixed'?4:6),0));pads++;
  }
  if(a.wind?.failed)trial++;
  axes+=a.tested;
  if(a.stops.length){
   risks++;
   if(id==='ad2p'){
    for(const [,out] of layoutTrials(c,r)){
     switchSeries(out,{addons:[]},{id:1},{id:2},()=>true);
     out.system_id=2;
     variants.push([i,['AH-XJ85K-D',mm,out,batch[i][3]]]);
    }
   }
   assert(a.failed);
   for(const x of [...layoutTrials(c,r).map(x=>x[1]),reinforce(c,r)?.out,extraPosts(c,r,2),extraPosts(c,r,3)])if(x)variants.push([i,[code,mm,x,batch[i][3]]]);
  }
 }
 if(variants.length){

   const checked=calc(variants.map(x=>x[1]));
   options+=new Set(checked.map((x,j)=>x.alu_review.tested>=result[variants[j][0]].alu_review.tested&&!x.alu_review.stops.length?variants[j][0]:null).filter(x=>x!==null)).size;
 }
 counts[id]=result.length;
 console.log(code,id,result.length,risks,options);
}
assert.equal(all.size,500);assert.equal(options,risks);assert.equal(pads,200);console.log({counts,axes,risks,trial,options,pads,lines});

assert.equal(attest({state:'shop',stamp:'abc'},'changed',{}),'review');
assert.equal(attest({state:'catalog',stamp:'abc'},'abc',{}),'catalog');
assert.equal(attest(null,'abc',{data_status:'est'}),'analog');
const base={price:100,util:1.2,reserve:0,estimated:0,tested:3,failed:1,stops:1};
const offer=(price,util,mode,o={})=>({mode,metrics:{...base,price,util,failed:0,stops:0,...o}});
const choices=rankOptions(base,[offer(10,0.2,'profiles',{stops:1}),offer(80,0.84,'profiles'),offer(60,0.74,'grid'),offer(95,0.2,'series',{tested:0})]);
assert.equal(choices[0].item.metrics.price,80);
assert.equal(choices[2].item.metrics.price,60);
