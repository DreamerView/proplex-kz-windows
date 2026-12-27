import assert from 'node:assert/strict';
import {doorLayout,doorFace,doorEdge,arcPoint} from '../client/js/doorVisual.js';
import {faceSvg,rimSvg} from '../client/js/doorDrawing.js';
import {snapshot} from '../client/js/liveSnapshot.js';
const c={type:'door_l',path:'a',light:{x:60,y:60,w:780,h:1980},sash:{
  x:52,y:52,w:796,h:1996,handle:{x:800,y:1048,o:'v'},hinges:[{x:66,y:244}],closer:true,
  locks:[[834,244],[834,1008],[834,1874]],
  doorFit:{grip:true,lockKind:'multi',strike:true,cylinder:'kt',pz:85,deadbolt:true,bolts:false,price:123}
}};
const active=doorLayout(c);
assert.equal(active.grip,'lever');
assert.equal(active.cy,1133);
assert.deepEqual(active.points,[244,1874]);
assert.equal(active.dir,-1);
assert.equal(doorLayout({...c,type:'turn_l'}),null);
assert.equal(doorLayout({...c,no_hw:true}),null);
for(const out of [false,true]){
  const parts=doorFace(active,out);
  assert(parts.some(p=>p.role==='lever' && p.x<active.x));
  assert(parts.some(p=>p.mat==='brass' && p.y===active.cy));
  assert.equal(parts.some(p=>p.mat==='metal'&&p.y===active.cy),!out);
  assert(!/NaN|undefined/.test(faceSvg(active,out,'#fefefe','test')));
}
const pair=doorEdge(active);
for(const y of [244,1008,1874]){
  assert(pair.rail.some(p=>p.y===y));
  assert(pair.keepers.some(p=>p.y===y));
}
const other={...c,type:'door_out_r',passive:true,path:'b',shtulp:{x:821,y:52,w:54,h:1996},
  sash:{...c.sash,x:845,handle:null,hinges:[{x:1610}],doorFit:{bolts:true}}};
const passive=doorLayout(other);
assert.equal(doorLayout(c,[c,other]).mate,other);
assert.equal(doorFace(passive,false).length,0);
assert.equal(doorEdge(passive).keepers.length,0);
assert(doorEdge(passive).rail.length);
for(const arc of [true,false]){
  const s={...c.sash,handle:{x:800,y:1048,pull:1500,arc},doorFit:{...c.sash.doorFit,lockKind:'roller'}};
  const f=doorLayout({...c,sash:s});
  assert.equal(f.cy,active.cy);
  assert(!f.points.length);
  assert.equal(f.grip,arc?'arc':'bar');
  assert(!doorFace(f,true).some(p=>p.role==='lever'));
  assert.equal(arcPoint(f,.5)[1],f.top+750);
  assert(!rimSvg(f,true).includes('NaN'));
}
const publicDoor=snapshot({width:900,height:2100,cells:[c]},null,{},{}).geometry.cells[0];
assert(!('price' in publicDoor.sash.doorFit));
assert.equal(doorLayout(publicDoor).cy,1133);
delete publicDoor.sash.doorFit;
assert.equal(doorLayout(publicDoor).grip,'lever');
console.log('Door visual layout, double leaf, lock points and public snapshot OK');
