import assert from 'node:assert/strict';
import {beadSeat,sashFace} from '../client/js/sashFace.js';

// PROPLEX 2023, §3.3. 58 mm frame/sash and Out-Door combinations.
// At the threshold only 8 mm overlaps, not the jamb's 28.
for(const [type,fh,sh,face] of [['tilt_turn_r',63,77,57],['door_in_l',71,96,76],['door_out_r',71,116,96]]){
 const door=type.startsWith('door'), out=type.startsWith('door_out');
 const height=door?2150:1400, width=door?940:1300;
 const g={width,height,frame_h:fh,sash_h:sh,overlap:28};
 const light={x:fh,y:fh,w:width-2*fh,h:height-fh-(door?20:fh)};
 const sash={x:fh-28,y:fh-28,w:light.w+56,h:light.h+28+(door?8:28)};
 const glazing={x:sash.x+sh,y:sash.y+sh,w:sash.w-2*sh,h:sash.h-2*sh};
 const c={light,sash,glazing,type};
 const before=JSON.stringify(c);
 const front=sashFace(c,g,out), back=sashFace(c,g,!out);
 assert.deepEqual(front.rect,sash);
 assert.deepEqual(back.rect,light);
 assert.equal(front.rect.x,door?43:35);
 assert.equal(front.widths[2]-beadSeat(g,glazing,[{angle:45,len:glazing.w+40}]),face);
 assert.deepEqual(back.widths,[sh-28,sh-(door?8:28),sh-28,sh-28]);
 assert.equal(glazing.x,door?(out?159:139):112);
 assert.equal(JSON.stringify(c),before);
 assert.deepEqual(sashFace({...c,sash:{...sash,fz:20}},g,out),front);
}
const c={type:'tilt_turn_l',sash:{x:663,y:35,w:602,h:1330},
 light:{x:691,y:63,w:546,h:1274},glazing:{x:740,y:112,w:448,h:1176}};
assert.equal(sashFace(c,{},false).rect.x-650,13);
assert.equal(sashFace(c,{},false).rect.x-(650-41+20),34);
const leaf={...c,type:'door_out_r',sash:{x:652,y:35,w:613,h:1330},light:{x:650,y:63,w:587,h:1274}};
assert.equal(sashFace(leaf,{},false).rect.x,652);
assert.equal(sashFace({...leaf,type:'tilt',awning:true},{material:'alu'},true).lip,true);
assert.equal(beadSeat({material:'alu'},c.glazing,[{angle:90,len:448}]),22);
assert.equal(beadSeat({},c.glazing,[{angle:45,len:484}]),18);
console.log('Sash and bead projections OK');
