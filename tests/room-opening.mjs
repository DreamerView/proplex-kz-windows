import assert from 'node:assert/strict';
import { openingBands, hasBalcony, atFloor } from '../client/js/roomOpening.js';
const parts = [{x:0,y:0,w:746,h:2030},{x:755,y:0,w:1145,h:1270}];
const join = {x:746,y:0,w:9,h:1270};
const flip = f => ({...f,x:1900-f.x-f.w});
const bands = (frames, connector) => openingBands({width:1900,height:2100,frames,connectors:[connector]});
assert.deepEqual(bands(parts,join),[{l:0,r:746,top:0,bottom:2030},{l:746,r:1900,top:0,bottom:1270}]);
assert.deepEqual(bands(parts.map(flip),flip(join)),[{l:0,r:1154,top:0,bottom:1270},{l:1154,r:1900,top:0,bottom:2030}]);
assert.equal(bands([{...parts[0],y:70},parts[1]],{...join,y:70,h:1200})[0].bottom,2100);
assert.deepEqual(openingBands({frames:[parts[0]]}),[]);
assert(hasBalcony({children:[{}, {children:[{balcony:true}]}]}));
assert(!hasBalcony({children:[{},{}]}));
console.log('Room opening OK');

assert.equal(atFloor({kind:'window',width:1300,height:800,cells:[{type:'tilt',awning:true,y:0,h:800}]},{balcony:true}),false);
assert.equal(atFloor({kind:'window',height:2100,cells:[{type:'fixed',y:0,h:2100}]},{}),false);
assert.equal(atFloor({kind:'window',height:2100,cells:[]},{children:[{balcony:true},{}]}),true);
assert.equal(atFloor({kind:'window',height:2100,cells:[{type:'door_out_l',y:0,h:2100}]},{}),true);
