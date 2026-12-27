import assert from 'node:assert/strict';
import {chapters,geometry,choose,layers,snapshot} from '../client/js/kitMotion.js';
import {nodes} from '../client/js/facadeWorkshop.js';
const source={geo:{facade_bars:[{dir:'v',sku:'GF50.1006.XX'},{dir:'h',sku:'GF50.2005.XX'}],cells:[{glass:{thickness:32,formula:'4-10-4-10-4'}},{parts:[{glass:{thickness:24,formula:'4-16-4'}}]}]},c:{width:3000,height:2200,extras:{gf50_joint:'4001'}},sys:{code:'GF50-STD',material:'alu'},facade:true};
const before=JSON.stringify(source),base=snapshot(source),one=snapshot({...source,cell:source.geo.cells[0]}),two=snapshot({...source,cell:source.geo.cells[1]});
assert.equal(base.mm,0);assert.equal(base.formula,'');assert.equal(base.rail.depth,101);
assert.equal(one.joint.sku,'GF50.4001.00');
assert.deepEqual(layers(one),[4,10,4,10,4]);assert.deepEqual(layers(two),[4,16,4]);
assert.equal(choose(one,two),'glass');assert.equal(choose({...one,rail:null},one),'rail');
assert.equal(choose({...one,joint:null},one),'intersection');
assert.equal(choose({...one,door:true,pvc:true},null),'pvcDoor');
assert.equal(choose({...one,door:true,pvc:false},null),'door');
assert.equal(geometry('glass',one,0).boxes.filter(q=>q.key==='glass').length,3);
assert.equal(geometry('glass',two,0).boxes.filter(q=>q.key==='glass').length,2);
assert.equal(Object.keys(chapters).length,27);
for(const n of nodes)assert(chapters[n.id]);
for(const id of Object.keys(chapters)){
 for(const t of [0,.22,.44,.65,1]){
  const g=geometry(id,one,t);
  if(['post','rail'].includes(id)){
   assert.equal(g.boxes.length,1);assert.equal(g.boxes[0].sku,one[id].sku);assert(g.boxes[0].rings.length>1);
  }else assert(g.boxes.length>1,id);
  for(const q of g.boxes)assert([q.x,q.y,q.z,q.d,q.w,q.h].every(Number.isFinite),id);
 }
 if(['post','rail'].includes(id))assert.notEqual(geometry(id,one,0).pitch,geometry(id,one,.4).pitch);else assert.notDeepEqual(geometry(id,one,0).boxes,geometry(id,one,.4).boxes,id)
}
assert.equal(JSON.stringify(source),before);
console.log('Kit OK: 27 scenes, 135 states, 12 facade nodes, glass, profile and door switches');


// Catalog checks are independent of renderer scaling.
import {sectionList,sectionFor,sectionModel} from '../client/js/kitSections.js';
import {profileSpec} from '../client/js/facadeSections.js';
import {caps,presses} from '../client/js/facadeGlazing.js';
assert.equal(sectionList.length,101);
assert.equal(sectionFor('XJ-75K'),null);
assert.equal(sectionFor('PRNO 1.063'),sectionFor('PR 1.063'));
for(const a of sectionList){
 const {W,H,sku}=a;
 assert(W>0&&H>0);
 const shape=sectionModel(a,1);
 assert.equal(shape.yaw,-90);assert.equal(shape.pitch,0);
 const pts=shape.boxes.flatMap(b=>b.rings.flat());
 for(const [i,size] of [W,H].entries()){
  const v=pts.map(p=>p[i]);
  assert(Math.abs(Math.min(...v))<1e-6&&Math.abs(Math.max(...v)-size)<1e-6,sku);
 }
 if(sku.startsWith('GF50.1')||sku.startsWith('GF50.2')){
  const v=sku.startsWith('GF50.1'),spec=profileSpec('GF50-STD',v?'post':'rail',sku);
  assert.deepEqual([spec.width,spec.depth],v?[W,H]:[H,W]);
 }
 if(caps[sku])assert.deepEqual([W,H],[50,caps[sku]]);
 if(presses[sku])assert.deepEqual([W,H],[48.7,presses[sku]]);
 if(sku.startsWith('AWD65.'))assert.equal(a.thermal.length,2);
}
const kit=geometry('glazing',{...one,press:'GF50.6101.00',cap:'GF50.6203.XX'},.5);
assert.equal(kit.boxes.find(b=>b.key==='press').h,48.7);
const pvc=geometry('steel',{frame:'PR 1.063'},0);
const frame=pvc.boxes.find(q=>q.key==='plastic'),steel=pvc.boxes.find(q=>q.key==='steel');
assert.deepEqual([frame.d,frame.h,steel.d,steel.h],[58,63,31.5,25]);
const cavity=frame.rings[3];
function inside(x,y){
 let n=0;
 for(let i=0;i<cavity.length;i++){
  const [a,b]=cavity[i],[c,d]=cavity[(i+1)%cavity.length];
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)n++;
 }
 return n%2;
}
for(const [i,[x,y]] of steel.rings[0].entries()){
 const [a,b]=steel.rings[0][(i+1)%steel.rings[0].length];
 for(let k=0;k<=60;k++)assert(inside(steel.y+x+(a-x)*k/60,steel.z+y+(b-y)*k/60),'207 clearance');
}
console.log('101 sections, GF50 dimensions, thermal inserts and 207 clearance OK');

const mq=snapshot({...source,sys:{code:'AH-MQMK50-100',material:'alu'},geo:{...source.geo,facade_bars:[
 {dir:'v',sku:'MQ-MK50100'},{dir:'h',sku:'MQ-MK5050',press_sku:'MQ-MK50-YB-1',cap_sku:'MQ-MK50-KG'}]}});
assert.equal(mq.post.body,100);
assert.equal(mq.rail.depth,61.8);
for(const id of ['glazing','post','rail','intersection','assembly']){
 const components=geometry(id,mq,.5).boxes;
 assert(components.some(q=>q.sku?.startsWith('MQ-')));
 assert(!components.some(q=>q.sku?.startsWith('GF50.')));
}
assert.equal(geometry('glazing',mq,.5).boxes.find(b=>b.key==='press').h,46.6);
for(const prefix of ['XJ-65K','XJ-75K']){
 const door=geometry('door',{...one,w:1000,h:2200,skus:[prefix+'01',prefix+'24']},.5);
 assert(door.boxes.some(q=>q.sku===prefix+'24'&&q.spin));
}
console.log('AL HAUSE frame, door leaf, rail, post, pressure plate and cover OK');

const tee={dir:'h',x1:691,y1:710,x2:1237,y2:710}, through={dir:'v',x1:650,x2:650,y1:63,y2:1337};
const state=mullions=>snapshot({sys:{material:'pvc'},geo:{mullion_h:82,mullions},c:{width:1300,height:1400}});
assert.equal(choose(state([through]),state([])),'mullionFrame');
assert.equal(choose(state([through,tee]),state([through])),'mullion');
for(const [frame,bar,connector] of [['PR 1.063','PR 3.082','PR_V082.01'],['PRN 1.070','PR 3.070','PR_V070']]){
 for(const id of ['mullionFrame','mullion']){
   const make=(t,manual)=>geometry(id,{frame,skus:[bar]},t,manual);
   const a=make(.37),b=make(1);
   assert.equal(b.connector,connector);
   assert.equal(b.host,id==='mullionFrame'?frame:bar);
   assert.equal(b.boxes.filter(q=>q.vertical).length,1);
   assert.deepEqual(b.boxes.map(q=>q.fastener).filter(Boolean).sort(),['4×25','4×25','4×25','4×25','4×40','4×40','5×70']);
   assert(make(.13).boxes.some(q=>q.key==='mill'));
   const ends=b.boxes.find(q=>q.milled).rings.flat().map(p=>p[2]);
   assert.equal(Math.max(...ends)-Math.min(...ends),20);
   assert(a.boxes.find(q=>q.milled).x>b.boxes.find(q=>q.milled).x);
   assert.equal(make(.72).cutaway,true);
   assert.equal(make(.5,0).cutaway,false);
   for(let i=0;i<=25;i++)for(const q of make(i/25).boxes){
     if(q.rings)assert(q.rings.length && q.rings.flat(2).every(Number.isFinite));
   }
 }
}
console.log('Two mechanical PVC joints, series 58 and 70 OK');
