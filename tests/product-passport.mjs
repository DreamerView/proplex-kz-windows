import assert from 'node:assert/strict';
import {passport} from '../client/js/productPassport.js';
const p={label:'a',len:1250,angle:45};
const r={geometry:{mullions:[{},{}],cells:[{path:'0',parts:[{glass:{w:220,h:1200}}]}]},
 engineering:{wind:{pressure:500,divisor:200},beams:[{source:'steel',j:3,strip:900,len:1800}]},
 bom:[{sku:'Z',name:'Steel',qty:2,cost:234.45,price:117.225}],cuts:[{sku:'Z',list:[p,p,{...p,angle:90}]}],
 totals:{cost:234.45,cost_total:468.90},release_check:{stop:['Load'],review:['Цена 234.45 ₸','Warning']}};
for(const flags of [[false,false],[false,true],[true,false]]){
 const d=passport(r,...flags);
 assert.equal(d.money,null);assert.equal(d.hidden,1);assert.equal(d.parts[0].amount,undefined);
 assert.ok(!JSON.stringify(d).includes('234.45'));
 assert.equal(d.cuts[0].rows.length,2);assert.equal(d.cuts[0].rows[0].n,2);
 assert.equal(d.glass[0].field,'0');assert.equal(d.outside,1);assert.ok(d.loads[0].test.need>0);
}
const d=passport(r,true,true);
assert.equal(d.money.total,468.90);assert.equal(d.parts[0].amount,234.45);
assert.equal(d.stops[0],'Load');
console.log('Passport visibility, counts, cuts and loads OK');
