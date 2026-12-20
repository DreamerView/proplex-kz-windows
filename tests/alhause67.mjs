import {planBars} from '../client/js/cutPlan.js';
// node tests/alhause67.mjs (PHP 8.3), or pass a JSON result from the PHP fixture.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {whipPurchase} from '../client/js/whipPurchase.js';
import {materialList,stepFor,orderQty} from '../client/js/materialList.js';
const read=p=>fs.readFileSync(p,'utf8');
const [base,variant]=JSON.parse(process.argv[2]?read(process.argv[2]):execFileSync('php',['tests/alhause67.php'],{maxBuffer:60e6}));
const order=JSON.parse(read('tests/alhause67.json'));
const src=read('client/js/views/ConstructorView.js');
const calculate=new Function('scopeSrc','scopeNow','catalog','computed','stepFor','orderQty','planBars','stale','busy',src.slice(src.indexOf('    const cutsScoped = computed('),src.indexOf('    /** Себестоимость выбранного объёма'))+'return {cuts:cutsScoped.value,bom:bomScoped.value};');
const run=items=>calculate({value:items},{value:'all'},{value:{settings:{remnant_min:500}}},fn=>({value:fn()}),stepFor,orderQty,planBars,{value:false},{value:false});
const items=variant.items.map((r,i)=>({r,q:order[i].quantity}));
const {cuts,bom}=run(items);
const pur=whipPurchase(bom,cuts),list=materialList(items,pur);

assert.equal(order.length,170);
assert.equal(items.reduce((s,x)=>s+x.q,0),794);
assert.equal(items.reduce((s,x)=>s+x.q*x.r.geometry.width*x.r.geometry.height,0),6626740000);
assert.equal(items.reduce((s,x)=>s+x.q*x.r.count.glass,0),3856);
assert.equal(items.reduce((s,x)=>s+x.q*(x.r.geometry.facade_splices?.length||0),0),106);
for(const c of cuts)assert.equal(c.over,0,c.sku);
for(const [sku,n] of Object.entries({'XJ-75K01':908,'ZJYF-4501':99,'XJ-75K04':154,'MQ-MK5050-30':43,'XJ-75K08-1.4':66}))assert.equal(cuts.find(c=>c.sku===sku).whips,n,sku);
assert.equal(base.items.find(x=>x.geometry.meeting_cut?.length===2452).geometry.meeting_cut.yield,2);
console.log('AL HAUSE #67 · 794 units · 3856 fills · preliminary splice positions',cuts.map(x=>[x.sku,x.whips]));
