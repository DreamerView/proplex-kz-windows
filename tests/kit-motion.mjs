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
assert.equal(Object.keys(chapters).length,26);
for(const n of nodes)assert(chapters[n.id]);
for(const id of Object.keys(chapters)){
 for(const t of [0,.22,.44,.65,1]){
  const g=geometry(id,one,t);
  assert(g.boxes.length>1,id);
  for(const q of g.boxes)assert([q.x,q.y,q.z,q.d,q.w,q.h].every(Number.isFinite),id);
 }
 if(['post','rail'].includes(id))assert.notEqual(geometry(id,one,0).pitch,geometry(id,one,.4).pitch);else assert.notDeepEqual(geometry(id,one,0).boxes,geometry(id,one,.4).boxes,id)
}
assert.equal(JSON.stringify(source),before);
console.log('Kit OK: 26 scenes, 130 states, 12 facade nodes, glass, profile and door switches');

