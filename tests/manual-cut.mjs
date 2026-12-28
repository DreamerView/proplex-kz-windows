import assert from 'node:assert/strict';
import {moveCut} from '../client/js/manualCut.js';
const a={sku:'A',color:'',trim:10,trim_end:15,kerf:4,whip:6000,whips:2,whip_m:12,used_m:5.97,remnant_m:5.972,waste_m:0.058,remnant_min:500,oversize:[],
 bars:[3000,2970].map((len,i)=>({pieces:[{len,angle:45,mark:'M'+i}],count:1,n:String(i+1),remnant:true,free:5971-len}))};
const plan={options:{},articles:[a],summary:{bars:2,whip_m:12,used_m:5.97,remnant_m:5.972,waste_m:0.058},
 remnants:a.bars.map(b=>({sku:'A',len:b.free,qty:1})).concat({sku:'A',color:'B',len:2971,qty:2})};
const after=moveCut(plan,0,1,0,0);
assert.equal(after.summary.bars,1);
assert.equal(after.summary.waste_m,0.03);
assert.equal(after.remnants.length,1);
assert.equal(after.remnants[0].color,'B');
assert.equal(after.articles[0].bars[0].pieces[1].mark,'M1');
const back=moveCut(after,0,0,1,1);
assert.equal(back.summary.bars,2);
assert.equal(back.remnants.length,3);
assert.equal(plan.articles[0].bars.length,2);
plan.options.sizes_max=1;assert.throws(()=>moveCut(plan,0,1,0,0),/длин/);
plan.options={};a.bars[0].count=2;assert.throws(()=>moveCut(plan,0,1,0,0),/Пару/);
a.bars[0].count=1;a.kerf=6;assert.throws(()=>moveCut(plan,0,1,0,0),/пропила/);
console.log('Cut move isolation, trim, kerf, pair, limits, new bar and colour OK');
