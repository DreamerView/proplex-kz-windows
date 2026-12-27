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
