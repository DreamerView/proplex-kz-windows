import assert from 'node:assert/strict';
import {paramSku} from '../client/js/hardwareChoice.js';
const items=[{cam:'v',sku:'Z1'},{cam:'v',sku:'Z1'},{slot:'drive',sku:'D2'},{slot:'handle',sku:'H3'}];
assert.equal(paramSku('cam',items),'Z1');
assert.equal(paramSku('grip',items),'H3');
assert.equal(paramSku('backset',items),'D2');
assert.equal(paramSku('cam'),'');
assert.equal(paramSku('foo',items),'');
console.log('OK: calculated SKU, duplicates, missing parts');
