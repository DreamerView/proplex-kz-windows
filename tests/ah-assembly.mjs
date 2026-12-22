


import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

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
import component,{studies} from '../client/js/components/AhAssembly.js';
const fixed=()=>({sash:'fixed'}),split=(split,sizes,...children)=>({split,sizes,children});
const side=()=>split('h',[1250,750],fixed(),fixed());
const door={sash:'door_out_r',inner:split('h',[1207,735],{}, {})};
const root=split('h',[300,2000],split('v',[925,925],fixed(),fixed()),split('v',[475,900,475],side(),door,side()));
const bay={...data.find(a=>a[0]==='AH-XJ65K-D')[2],width:1850,height:2300,extras:{threshold:'alu'},root};
const reference=calc([['AH-XJ65K-D',24,bay,{k05:true,kits:true}]])[0];

const rs=calc(data),codes=new Set(),kinds=new Set();
let total=0;
for(const r of [...rs,reference]){
 const orig=JSON.stringify(r),cards=studies(r);
 assert.equal(JSON.stringify(r),orig);
 if(!/^AH-(?!MQMK)/.test(r.alu_review.code)){assert.equal(cards.length,0);continue}
 codes.add(r.alu_review.code);
 assert(cards.length>0);
 for(const item of cards){
  total++;
  kinds.add(item.kind);
  assert(!/NaN|undefined|Infinity/.test(JSON.stringify(item.notes)));
  assert(item.parts.every(p=>r.bom.some(x=>x.sku===p&&x.net>0)));
  if(item.kind==='leaf'){
   const layers=component.computed.layers.call({item});
   assert(layers.every(x=>Object.values(x).every(Number.isFinite)&&x.w>0&&x.h>0));
  }else assert(component.data().sketches[item.kind]);
 }
}
assert.equal(codes.size,19);assert.equal(kinds.size,8);
const rev=r=>studies(r).filter(x=>x.kind==='reverse');
assert(rev(reference)[0].notes.join(' ').includes('814 мм'));
assert(rev(reference)[0].notes.join(' ').includes('1942 мм'));
assert(!rev(reference)[0].warning.includes('расходится'));
const bad=structuredClone(reference);bad.geometry.cells.find(c=>c.reverse).sash.w+=1;
assert(rev(bad)[0].warning.includes('расходится'));
const doors=rs.filter(x=>x.alu_review.code==='AH-XJ75K-D');
assert(rev(doors[0])[0].notes.join('').includes('22,6'));
const pair=doors.find(x=>rev(x).length===2);
assert.deepEqual(rev(pair).map(x=>[x.cell.reverse.left,x.cell.reverse.right,x.cell.reverse.bottom]),[[true,false,false],[false,true,false]]);
const missing=structuredClone(doors[0]);missing.bom=missing.bom.filter(x=>x.sku!=='KDJM141');
assert(rev(missing)[0].warning.includes('наличие'));
assert.deepEqual(studies({}),[]);
console.log({systems:codes.size,types:kinds.size,total,reference:'4102',pair:'ok'});
