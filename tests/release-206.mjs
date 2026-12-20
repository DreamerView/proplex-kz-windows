// node tests/release-206.mjs
import assert from 'node:assert/strict';
import {draftScope} from '../client/js/draftScope.js';
import {readFileSync} from 'node:fs';
const read = name => readFileSync('client/js/' + name + '.js', 'utf8');
const scope = draftScope({id:1,role:'manager'});
for (const key of ['ctor.draft::new','ctor.draft::multi:9','kp.draft','drawing.draft','kp.dealer']) {
  const keys=[key,scope(key),draftScope({id:2,role:'manager'})(key),
    draftScope({id:1,role:'dealer'})(key),draftScope({role:'admin',legacy:true})(key)];
  assert.equal(new Set(keys).size,keys.length);
}
assert.throws(()=>draftScope(null));
const src=read('components/SystemTrial');
const diff=new Function('num','money',src.slice(src.indexOf('function differences'),src.indexOf('export default'))+'return differences;')(String,String);
const initial={fills:['500 × 500'],price:100,cost:null,lines:{A:12},cuts:{B:1}};
assert.deepEqual(diff(initial,initial),[]);
const rows=diff(initial,{fills:['490 × 500'],price:110,cost:90,lines:{C:1},cuts:{B:2}});
assert.equal(rows.length,5);
assert.ok(!rows.some(x=>x.label==='Себестоимость'));
assert.equal(rows.find(x=>x.label==='A').now,'0');
assert.equal(rows.find(x=>x.label==='C').was,'0');
assert.equal(rows.find(x=>x.label.includes('Хлысты')).now,'2');
console.log('Draft identities, anonymous access, trial quantities, cuts and cost visibility OK');
