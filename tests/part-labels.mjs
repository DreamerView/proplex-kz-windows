import assert from 'node:assert/strict';
import {paramSku} from '../client/js/hardwareChoice.js';
const items=[{cam:'v',sku:'Z1'},{cam:'v',sku:'Z1'},{slot:'drive',sku:'D2'},{slot:'handle',sku:'H3'}];
assert.equal(paramSku('cam',items),'Z1');
assert.equal(paramSku('grip',items),'H3');
assert.equal(paramSku('backset',items),'D2');
assert.equal(paramSku('cam'),'');
assert.equal(paramSku('foo',items),'');
console.log('OK: calculated SKU, duplicates, missing parts');

import {readFileSync} from 'node:fs';
for(const file of ['hwkit/ParamTiles','components/HardwareChoice','views/HwKitsView','components/SashAssembly']){
 const source=readFileSync(new URL('../client/js/'+file+'.js',import.meta.url),'utf8');
 assert.doesNotMatch(source,/<img |v-html="(?:paramIcon|slotIcon|openingIcon|handIcon|mountIcon)|<material-photo/);
 assert.match(source,/sku/i);
}
console.log('Text hardware menus, variants, assembly and replacement OK');
