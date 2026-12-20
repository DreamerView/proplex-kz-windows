import assert from 'node:assert/strict';
import {spans,gridTree,planGrid} from '../client/js/facadeGrid.js';
const g={cols:20,rows:4,widths:'1120 4×1095 475 4×1000 475 4×1000 475 3×1000 765',heights:'2650 650 1300 2500'};
const p=planGrid(18690,7100,g);
assert.equal(p.x.length,20);
assert.deepEqual(p.u,[2650,3300,4600]);
for(const d of ['h','v']){
 const tree=gridTree(p,d,{sash:'fixed'});
 assert.equal(tree.children.flatMap(x=>x.children).length,80);
 assert.equal(tree.split,d);
}
assert.deepEqual(spans(1000,3,'',''),[333,334,333]);
assert.throws(()=>planGrid(20000,7000,g),/сумма/);
assert.throws(()=>planGrid(20000,7000,{...g,widths:'',heights:'',rows:8}),/144/);
assert.throws(()=>spans(1000,2,'200 800',''),/230/);
assert.throws(()=>spans(1000,2,'0x1000',''));
console.log('facade grid OK');
