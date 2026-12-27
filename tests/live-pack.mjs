import assert from 'node:assert/strict';
import { collectViews, packViews } from '../client/js/livePack.js';
import { dimensionRuns, projectRuns, liveCells } from '../client/js/liveMeasures.js';

const g={width:1600,height:2150,client_id:47,cells:[0,700].map((x,i)=>({
  x,y:0,w:i?900:700,h:2150,path:'leaf'+i,type:'door_l',inner_mullions:[{dir:'h',y1:1120}],
  parts:[{rect:{x:x+130,y:130,w:380,h:950}},{rect:{x:x+130,y:1160,w:380,h:860}}]
}))};
const result={geometry:g,system:{name:'Proplex Basis'},description:{color:'Тёмный дуб',extras:'private'},total_price:299900};
const {entries,missing,skipped}=collectViews([
  {result,name:'private'},{result,current:true,name:'Дверь 2'},{result:{geometry:{item:'glass'}}},{pending:true}
],'0019');
assert.equal(entries.length,2);assert.equal(missing,1);assert.equal(skipped,1);
const view={scenery:'garden',side:'in',pose:[0,0,1.2],measures:true};
const pack=packViews(entries,{leaf0:'turn'},view,'image');
assert.equal(pack.format,2);assert.equal(pack.start,1);assert.equal(pack.cover,'image');
assert.equal(pack.items[0].caption,'Заказ № 0019 · Изделие 1');
assert.equal(pack.items[1].caption,'Заказ № 0019 · Дверь 2');
assert.equal(pack.items[1].profile,'Proplex Basis');assert.equal(pack.items[1].finish,'Тёмный дуб');
assert.equal(pack.items[0].geometry.cells[0].mode,null);
assert.equal(pack.items[1].geometry.cells[0].mode,'turn');
assert.doesNotMatch(JSON.stringify(pack),/private|299900|client_id|total_price|leaf0/);
assert.equal(packViews(entries.slice(1),{},view).format,1);
const runs=dimensionRuns(liveCells(pack.items[0].geometry));
for(const mirror of [false,true]){
  const axes=projectRuns(runs,(t,v)=>v?100+t*.2:35+.2*(mirror?1600-t:t),70,364,390,640);
  assert.deepEqual(axes.map(a=>a.label),['700','900','1120','1030']);
  assert.equal(axes[0].x,mirror?285:105);
}
assert.equal(projectRuns(runs,()=>0,0,0,390,640).length,0);
console.log('Collection, cover, single item, privacy, sash state and dimension chains OK');
