import assert from 'node:assert/strict';
import {snapshot} from '../client/js/liveSnapshot.js';
import {liveCells,overallSize,placeLabels,suggestedCaption} from '../client/js/liveMeasures.js';

const fixture={width:2100,height:1320,order_id:5678,price:280000,client_name:'private',
  cells:[0,1,2].map(i=>({x:700*i,y:0,w:700,h:1320,type:'fixed',path:'0.'+i,light:{w:610,h:1194},note:'private'}))};
const saved=JSON.parse(JSON.stringify(snapshot(fixture,{}, {}, {side:'in',measures:false})));
const cells=liveCells(saved.geometry);
assert.equal(cells.length,3);
assert.equal(overallSize(saved.geometry),'2100 × 1320 мм');
assert.equal(overallSize({...fixture,outer:{w:2200.5,h:1340}}),'2200,5 × 1340 мм');
assert.equal(suggestedCaption('0042','Окно 2',1),'Заказ № 0042 · Окно 2');
assert.equal(suggestedCaption('Ч-4372','private',0),'Изделие 1');
assert.equal(suggestedCaption(null,'private',3),'Изделие 4');
assert.doesNotMatch(JSON.stringify(saved),/private|order_id|price|client_name|5678/);
const map=(scale,reverse=false)=>(c,u,v)=>({
  x:195+(reverse?-1:1)*(c.x+c.w*(0.5+u)-1050)*scale,
  y:310+(c.y+c.h*(0.5+v)-660)*scale
});
for(const mirror of [false,true]){
  const full=placeLabels(cells,map(.15,mirror),390,620);
  assert.equal(full.length,3);
  assert.equal(full[0].lines[0],'700 × 1320');
  assert.equal(full[0].id,1);
  assert.equal(full[0].x,mirror?300:90);
  assert.ok(full.every(p=>p.x>0 && p.x<390 && p.y===310));
  const stacked=placeLabels(cells,map(.10,mirror),390,620);
  assert.deepEqual(stacked[0].lines,['700','× 1320']);
  assert.deepEqual(placeLabels(cells,map(.06,mirror),390,620).map(p=>p.lines[0]),['1','2','3']);
}
assert.equal(placeLabels(cells,map(.4),390,620).length,1);
assert.equal(placeLabels(cells,()=>null,390,620).length,0);
assert.equal(placeLabels(cells,(c,u,v)=>({x:150+100*u,y:80+80*v}),390,620).length,1);
assert.equal(liveCells({cells:[{x:0,y:0,w:440.5,h:620},{}]})[0].width,'440,5');
console.log('Shared dimensions: original frame cells, phone, reverse, zoom, fractional sizes and public caption OK');
