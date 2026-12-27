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

const door={width:1600,height:2150,cells:[0,700].map((x,i)=>{
  const w=i?900:700, axis=1120;
  return {x,y:0,w,h:2150,path:'leaf'+i,type:i?'door_r':'door_l',
    sash:{x:x+55,y:55,w:w-110,h:2040},
    inner_mullions:[{dir:'h',x1:x+150,x2:x+w-150,y1:axis,y2:axis,t:80}],
    parts:[{rect:{x:x+150,y:150,w:w-300,h:axis-190},glass:{kind:'glass',thickness:24}},
      {rect:{x:x+150,y:axis+40,w:w-300,h:1960-axis},glass:{kind:'panel',thickness:24}}]};
})};
const sharedDoor=JSON.parse(JSON.stringify(snapshot(door,{}, {}, {side:'in',measures:false}))).geometry;
const fields=liveCells(sharedDoor);
assert.equal(overallSize(sharedDoor),'1600 × 2150 мм');
assert.deepEqual(fields.map(c=>[c.id,c.width,c.height,c.label]),[
  [1,'700','1120','Стекло'],[2,'700','1030','Панель'],
  [3,'900','1120','Стекло'],[4,'900','1030','Панель']
]);
assert.deepEqual(fields.map(c=>[c.x,c.y]),[[0,0],[0,1120],[700,0],[700,1120]]);
for(const width of [320,375,390,430]) for(const direction of [1,-1]){
  const scale=(width-70)/1600;
  const project=(c,u,v)=>{
    const r=sharedDoor.cells[c.path].parts[c.index].rect;
    return {x:width/2+direction*scale*(r.x+(u+.5)*r.w-800), y:300+scale*(r.y+(v+.5)*r.h-1075)};
  };
  const badges=placeLabels(fields,project,width,600);
  assert.deepEqual(badges.map(b=>b.lines.join(' ')),fields.map(c=>c.width+' × '+c.height));
  assert.ok(badges[0].y<300 && badges[1].y>300);
}
const vertical={cells:[{x:50,y:100,w:900,h:1200,inner_mullions:[{dir:'v',x1:350},{dir:'v',x1:700}],
  parts:[{rect:{x:100,y:200,w:230,h:1000}},{rect:{x:370,y:200,w:310,h:1000}},{rect:{x:720,y:200,w:180,h:1000}}]}]};
assert.deepEqual(liveCells(vertical).map(c=>c.width),['300','350','250']);
delete vertical.cells[0].inner_mullions;
assert.deepEqual(liveCells(vertical).map(c=>c.width),['300','350','250']);
console.log('Shared door 1600 × 2150: four fields, inside/outside, narrow screens and vertical divisions OK');
