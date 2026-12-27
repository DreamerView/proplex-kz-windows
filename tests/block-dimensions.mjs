import assert from 'node:assert/strict';
import {sideFrames,resizeSide} from '../client/js/blockDims.js';
import {sections} from '../client/js/catalogSections.js';
import {materialPhoto} from '../client/js/materialPhoto.js';
const tree={join:true,split:'v',children:[{balcony:true},{}]};
const geometry={height:2100,frames:[{path:'0',x:0,y:0,w:746,h:2030},{path:'1',x:755,y:0,w:1145,h:1270}]};
const {left,right}=sideFrames(geometry,tree,false);
assert.deepEqual(left.map(d=>d.b-d.a),[2030,70]);
assert.deepEqual(right.map(d=>d.b-d.a),[1270,830]);
assert.deepEqual(resizeSide(left[1],0,2100),{path:'0',side:'bottom',h:2100});
assert.equal(resizeSide(right[0],299,2100),null);
assert.equal(resizeSide(left[0],2101,2100),null);
assert.equal(sideFrames(geometry,tree,true).left[0].frame.path,'1');
assert.equal(sideFrames({...geometry,mullions:[{dir:'h'}]},tree,false),null);
for(const [sku,[source,data]] of sections){
  // Фото из каталога; у части профилей Dora вместо него — своя схема
  const kind=materialPhoto(sku).kind;
  assert.ok(kind.includes(source)||kind.endsWith('без масштаба'),sku+': '+kind);
  assert.equal(Buffer.from(data,'base64').toString('ascii',8,12),'WEBP');
}
for(const key of ['L 1.063','FN-58-R','S-552.01'])assert.match(materialPhoto(key,false,'Рама').kind,/Схема/);
assert.equal(materialPhoto('Нет данных').src,'');
console.log('Block dimensions and '+sections.size+' catalog images OK');
