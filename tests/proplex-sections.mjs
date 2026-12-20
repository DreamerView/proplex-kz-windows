import assert from 'node:assert/strict';
import {catalog,proplex,drawing,extensionEnd} from '../client/js/proplex.js';
import {materialPhoto} from '../client/js/materialPhoto.js';
assert.equal(catalog.filter(x=>x.polys).length,65);
assert.equal(catalog.filter(x=>x.img).length,13);
for(const d of catalog){
 for(const code of d.sku) if(code!=='—') assert.equal(proplex(code),d);
 assert.ok(drawing(d).startsWith('data:image/'));
 for(const polygon of d.polys||[])for(const ring of polygon){
  assert.ok(ring.length>=6 && ring.length%2===0);
  assert.ok(ring.every((v,i)=>v>=0&&v<(i%2?d.h:d.w)));
 }
}
for(const sku of ['PR 5.035','PR 5.035.70','545','546','362','147']){
 const d=proplex(sku);
 assert.ok(d.polys.some(p=>p.length>1));
 for(const side of ['top','bottom','left','right'])assert.ok(extensionEnd(d,side).includes('svg'));
}
assert.equal(proplex('81804207-15'),proplex('207'));
assert.equal(proplex('L_1.063_N'),proplex('PR 1.063'));
assert.notEqual(proplex('PR 5.035'),proplex('PR 5.035.70'));
assert.ok(!proplex('ШТ-58'));
assert.ok(materialPhoto('PR 5.035').model);
console.log('PROPLEX 65 sections / 13 illustrations OK');
const dimensions=(await Promise.all([0,1,2].map(async n=>(await import('../client/js/proplexDims'+n+'.js')).default))).flat();
assert.equal(dimensions.filter(Boolean).length,58);
for(const [i,item] of catalog.entries()){
 const expected=!!item.polys && !['7789','782','227','228','229','254','255'].includes(item.sku[0]);
 assert.equal(!!dimensions[i],expected,item.sku[0]);
 if(expected)assert.equal(Buffer.from(dimensions[i],'base64').subarray(1,4).toString(),'PNG');
}

import {sectionOf,productSections} from '../client/js/proplex.js';
import {wallNote,inserts} from '../client/js/steelInsert.js';
assert.ok(sectionOf('ШТ-58').example);
const parts=productSections([{sku:'L 1.063'},{sku:'L 2.077'},{sku:'ШТ-58'}]);
assert.ok(parts.has(0)&&parts.has(1)&&parts.has(56));
assert.match(inserts(1,[{role:'reinf_sash',sku:'81804207-15',thickness_mm:'1.5'}])[0].label,/1,5/);
assert.match(wallNote('ПРОПЛЕКС-Basis'),/2,5/);
assert.equal(wallNote('ПРОПЛЕКС-Hit'),'');
const variants=[1.5,2].map(thickness_mm=>inserts(0,[{role:'reinf_frame',sku:'81804207',thickness_mm}])[0]);
assert.notDeepEqual(variants[0].part,variants[1].part);
assert.equal(variants[1].gauge,'2,0 мм');
assert.match(variants[0].dimensions,/31,5/);
for(let i=0;i<catalog.length;i++)if(catalog[i].steel)inserts(i);
assert.ok(materialPhoto('СМ-4,2×13',false,'Саморез со сверлом').src);
