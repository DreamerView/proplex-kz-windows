import assert from 'node:assert/strict';
import {priceFlags,priceReview,mergePriceFlags} from '../client/js/costReview.js';
const a={price:150,qty:1,cost:150},missing={price:0,qty:1,no_price:true};
for(const [first,last] of [[a,missing],[missing,a]]){
 const row={...first};mergePriceFlags(row,last);
 assert.deepEqual(priceFlags(row),['без цены','разные цены']);
}
const report=priceReview([{rows:[a,{...a,provisional:true},{...missing,pending_pick:true},{...a,over:true}]}]);
assert.equal(report.rows.length,3);
assert.equal(report.estimate,150);
assert.deepEqual(report.counts,{'подбор':1,'без цены':1,'оценка':1,'ручная':1});
assert.equal(priceReview([{rows:[{...a,mixedPrice:true,provisional:true}]}]).estimate,null);
assert.deepEqual(priceFlags({qty:0,price:0}),[]);
assert.deepEqual(priceFlags({qty:1,price:'invalid'}),['без цены']);
assert.deepEqual(a,{price:150,qty:1,cost:150});
console.log('Cost review OK');
