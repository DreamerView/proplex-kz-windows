import assert from 'node:assert/strict';
import {meshLayout} from '../client/js/liveMosquito.js';
import {snapshot} from '../client/js/liveSnapshot.js';

const light={x:65,y:65,w:644,h:1410};
const win={path:'1',type:'tilt_turn_r',light,mosquito:true,sash:{x:37,y:37,w:700,h:1466},
 mesh_geo:{add:12,w:668,h:1434,hex:'#494c4d',handles:2,mounts:4,frame_w:25,place:'out',
 cross:true,system:'private',mesh:'not for export',price:500}};
const screen=meshLayout(win);
assert.deepEqual(screen,{w:668,h:1434,f:25,x:53,y:53,insert:false,color:'#494c4d',mounts:4,handles:2,cross:true});
assert.equal(meshLayout({...win,mosquito:false}),null);
assert.equal(meshLayout({...win,void:true}),null);
assert.equal(meshLayout({...win,mesh_geo:undefined}).w,644);
const insert=meshLayout({...win,mesh_geo:{place:'in',add:-2,mounts:0,handles:0}});
assert.deepEqual([insert.insert,insert.w,insert.x,insert.handles,insert.mounts],[true,640,67,0,0]);
assert.equal(meshLayout({...win,mesh_geo:{mounts:1000000}}).mounts,16);
const shared=snapshot({width:774,height:1540,cells:[win],acc:{}},null,{'1':'turn'},
 {pose:[0,0,1.95],side:'out',scenery:'garden'});
const cell=shared.geometry.cells[0];
assert.equal(cell.mode,'turn');
assert.deepEqual(meshLayout(cell),screen);
assert.doesNotMatch(JSON.stringify(shared),/private|not for export|price/);
console.log('Screen layout, guest projection and private fields OK');
