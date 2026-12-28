import assert from 'node:assert/strict';
import {ledges,ledgeFaces,mountLedges} from '../client/js/ledges.js';
const g={width:1500,height:1400,sill:true,sill_depth:300,sill_overhang:70,drip:true,drip_depth:150,
 addons:[{side:'bottom',y:1400,h:30}],sill_finish:{name:'Crystallit Орех',pattern:'wood'}};
const [board,drip]=ledges(g);
assert.deepEqual([board.a,board.b,board.y],[-70,1570,1430]);
assert.equal(Math.max(...board.pts.map(p=>p[0])),300);
assert.equal(Math.max(...board.pts.map(p=>p[1])),40);
assert.ok(drip.pts[2][1]>0&&drip.pts[2][0]<0);
const f={kind:'drip',shape:'drip',pieces:[{len:1615,where:['bottom']}],sides:[{l:18,d:-1,a:96},{l:175,d:1,a:85},{l:20,d:1,a:90},{l:6}]};
g.flashings=[f];
const rows=ledges(g),custom=rows.find(r=>!r.sill);
assert.equal(rows.length,2);
assert.equal(custom.b-custom.a,1615);
assert.equal(custom.pts.length,5);
const pts=custom.pts;
for(let i=0;i<4;i++)assert.ok(Math.abs(Math.hypot(pts[i][0]-pts[i+1][0],pts[i][1]-pts[i+1][1])-f.sides[i].l)<1e-6);
assert.ok(Math.abs(pts[2][1]-175*Math.sin(Math.PI/30))<1e-6);
const unit={unit:'u',x:150,y:0,w:440,h:1100,sill_depth:200,drip_depth:150};
const blocks=ledges({width:900,height:1200,unit_sills:[unit],flashings:[{...f,unit:'u'}]});
assert.equal(blocks.length,2);assert.equal(blocks[0].y,1100);
assert.equal(blocks[0].a+blocks[0].b,740);
assert.equal(ledges({width:100,height:100}).length,0);
const faces=ledgeFaces(g,.42,26,(a,b)=>[{a,b,grp:'s'}]);
assert.ok(faces.length>15&&faces.every(f=>!JSON.stringify(f).includes('NaN')));
class Geometry{rotateY(){}}
class Mesh{position={set(...coords){assert.ok(coords.every(Number.isFinite))}};rotation={}}
const meshes=[],identity=x=>x;
mountLedges({Mesh,Vector2:Geometry,ExtrudeGeometry:Geometry,Shape:Geometry,BoxGeometry:Geometry},identity,rows,{D:58,X:identity,Y:identity,mmUV:identity,segments:(a,b)=>[{a,b,parent:{add:m=>meshes.push(m)}}]});
assert.equal(meshes.length,5);
assert.ok(Math.abs(Math.sin(meshes[1].rotation.x)-Math.sin(Math.PI/30))<1e-6);
console.log('Sill and flashing dimensions, bends, per-unit, CSS and live mesh placement OK');
