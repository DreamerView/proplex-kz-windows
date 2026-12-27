import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {parts,nodes,scene,projectScene,realParts,jointOptions} from '../client/js/facadeWorkshop.js';
import Workshop from '../client/js/components/FacadeWorkshop.js';

assert.equal(nodes.length,12);
assert.equal(new Set(nodes.map(x=>x.id)).size,nodes.length);
for(const n of nodes){
  assert(n.detail&&n.pages.length&&n.keys.length);
  assert(n.keys.every(k=>Object.hasOwn(parts,k)));
  const assembled=scene(n.id,{explode:0}),opened=scene(n.id,{explode:1});
  assert(assembled.length>1,n.id);
  assert.equal(opened.length,assembled.length);
  assert.notDeepEqual(assembled,opened,n.id);
  for(const q of opened){
    assert(Object.hasOwn(parts,q.key));assert([q.x,q.y,q.z,q.w,q.d,q.h].every(Number.isFinite));
    assert(q.w>0&&q.d>0&&q.h>0);
  }
  for(const k of n.keys)assert(assembled.some(q=>q.key===k),n.id+' missing '+k);
  for(const yaw of [-180,-90,0,35,90,180]){
    const p=projectScene(opened,{yaw,focus:n.keys[0],hidden:[n.keys.at(-1)]});
    assert(p.bounds.every(Number.isFinite));assert(p.faces.length>0);
    assert(p.faces.every(f=>f.key!==n.keys.at(-1)&&f.points.flat().every(Number.isFinite)));
    assert(p.faces.some(f=>f.key===n.keys[0]&&!f.dim));
    assert(p.faces.every((f,i)=>i===0||p.faces[i-1].depth>=f.depth));
  }
  assert.equal(projectScene(opened,{hidden:Object.keys(parts)}).faces.length,0);
}
assert.notDeepEqual(scene('intersection',{through:'v'}),scene('intersection',{through:'h'}));
assert.notDeepEqual(scene('intersection',{joint:'4001'}),scene('intersection',{joint:'5507'}));
const geometry={facade_bars:[{dir:'v',sku:'GF50.1004.XX',press_sku:'P',cap_sku:'C'},{dir:'h',sku:'GF50.2003.XX',press_sku:'P',cap_sku:'C'},{dir:'h',sku:'GF50.2004.XX'}]};
const extras={gf50_joint:'4001'},before=JSON.stringify({geometry,extras});
const actual=realParts(geometry,[{role:'frame',sku:'GF50.1004.XX'}],extras,'GF50-STD');
assert.deepEqual(actual.post,['GF50.1004.XX']);
assert.deepEqual(actual.press,['P']);assert.deepEqual(actual.cap,['C']);
assert.deepEqual(actual.joint,['GF50.4001.00']);
assert.deepEqual(jointOptions(actual.rail),['4001']);
assert.deepEqual(jointOptions(['GF50.2004.XX','GF50.2017.XX']),['4001','5507','PP0455.50']);
for(const bad of [[],['GF50.2002.XX'],['GF50.2018.XX'],['GF50.2004.XX','MQ-MK50'],['GF50.2004']])assert.deepEqual(jointOptions(bad),[]);
assert.deepEqual(realParts(null,null,extras,'AH-MQMK50-120').joint,[]);
assert.equal(JSON.stringify({geometry,extras}),before);
const emitted=[];const thisArg={locked:false,pending:false,gf:true,options:['4001'], $emit:(...args)=>emitted.push(args)};
Workshop.methods.changeJoint.call(thisArg,'5507');
Workshop.methods.changeJoint.call(thisArg,'4001');
Workshop.methods.changeJoint.call({...thisArg,locked:true},'4001');
Workshop.methods.changeJoint.call({...thisArg,pending:true},'4001');
Workshop.methods.changeJoint.call({...thisArg,gf:false},'4001');
assert.deepEqual(emitted,[['choose','gf50_joint','4001']]);
const ctor=readFileSync(new URL('../client/js/views/ConstructorView.js',import.meta.url),'utf8');
const bases=readFileSync(new URL('../client/js/views/BasesView.js',import.meta.url),'utf8');
assert(ctor.includes("panel==='facadeNodes' && isFacadeSystem")&&ctor.includes('showPanel,navigateFacade,preview'));
assert(bases.includes("tab === 'facade' && facade")&&bases.includes('reference/>'));
assert(existsSync(new URL('../client/img/facade/exploded-overview.png',import.meta.url)));
console.log('facade workshop OK · 12 scenes · 72 projections · selection, restrictions, links');

// Все габариты GF50 сверяем с данными миграции, включая пропуски в нумерации.
import {profileSpec,profileSegment,placement} from '../client/js/facadeSections.js';
import {makeBuffer,raster,pick} from '../client/js/facadeRaster.js';
import {sections} from '../client/js/catalogSections.js';
const migration=readFileSync(new URL('../database/migrations/148_gf50_sections.sql',import.meta.url),'utf8');
const profiles=[...migration.matchAll(/WHEN '(GF50\.([12])\d{3}\.XX)' THEN '50x(\d+)'/g)];
assert.equal(profiles.length,28);
const buffer=makeBuffer(360,240),rgba=new Uint8ClampedArray(360*240*4);
for(const [,sku,series,depth] of profiles){
  const key=series==='1'?'post':'rail',spec=profileSpec('GF50-STD',key,sku,['50 × '+depth]);
  assert(sections.has(sku),sku);
  assert.equal(spec.depth,+depth);assert.equal(spec.width,50);
  assert.equal(spec.open,sku==='GF50.2001.XX');
  const segment=profileSegment(spec);
  const span=(a,size)=>Math.max(...segment.map(q=>q[a]+q[size]))-Math.min(...segment.map(q=>q[a]));
  assert.equal(span('x','w'),50);assert.equal(span('y','d'),+depth);
  assert(segment.every(q=>q.d>0&&q.h>0&&q.w>0));
  assert.equal(segment.some(q=>q.x===0&&q.w===50&&q.y+q.d===+depth),!spec.open);
  const end=projectScene(segment,{yaw:key==='rail'?90:0,pitch:90});
  const [x,y,right,bottom]=end.bounds;
  assert(Math.abs(right-x-(key==='rail'?+depth:50))<1e-6);
  assert(Math.abs(bottom-y-(key==='rail'?50:+depth))<1e-6);
  raster(end,buffer,rgba,true);assert(buffer.ids.some(Boolean));
  assert.equal(profileSpec('GF50-STD',key,sku,['50x999']),null);
  assert.equal(profileSpec('GF50-STD',key==='rail'?'post':'rail',sku),null);
  assert.equal(profileSpec('AH-MQMK50-120',key,sku),null);
}
assert.equal(profileSpec('GF50-STD','post','GF50.1010.XX'),null);
const bars=[{dir:'v',sku:'GF50.1004.XX',x:0,y:0,w:50,h:900},
  {dir:'h',sku:'GF50.2003.XX',x:50,y:0,w:450,h:50},{dir:'h',sku:'GF50.2003.XX',x:50,y:850,w:450,h:50}];
const where=placement(bars,'rail','GF50.2003.XX');
assert.equal(where.count,2);assert.equal(where.rows.filter(r=>r.selected).length,2);
assert.equal(placement(bars,'rail','GF50.2004.XX'),null);
assert.equal(placement(geometry.facade_bars,'post','GF50.1004.XX'),null);
assert.deepEqual(realParts({facade_bars:bars},[{role:'frame',sku:'Window'}],extras,'GF50-STD').post,['GF50.1004.XX']);
assert(!scene('intersection',{joint:''}).some(b=>b.key==='joint'));
const deep={post:profileSpec('GF50-STD','post','GF50.1017.XX'),rail:profileSpec('GF50-STD','rail','GF50.2017.XX')};
for(const n of nodes){
  const q=scene(n.id,{profiles:deep,explode:.4});
  assert(q.every(b=>[b.x,b.y,b.z,b.w,b.d,b.h].every(Number.isFinite)&&b.w>0&&b.h>0&&b.d>0));
  const r=projectScene(q);raster(r,buffer,rgba);
  assert(buffer.ids.some(Boolean));
}
// Выбор ближней грани должен совпадать с изображением даже при обратной сортировке.
const stack=['post','cap'].map((key,i)=>({key,x:0,y:-10*i,z:0,w:20,h:20,d:2}));
const rect={left:10,top:10,width:180,height:180};
for(const [yaw,front] of [[0,'cap'],[180,'post']]){
  const projected=projectScene(stack,{yaw,pitch:0});
  projected.faces.reverse();raster(projected,buffer,rgba);
  assert.equal(pick(buffer,rect,100,100),front);
  assert.equal(pick(buffer,rect,100,11),'');
}
raster(projectScene([]),buffer,rgba);assert.equal(pick(buffer,rect,100,100),'');
console.log('GF50 OK · 28 catalog sections, dimensions, placement, depth, picking and joint fallback');
