import assert from 'node:assert/strict';
import {steelRows} from '../client/js/engineering.js';
const row={span:2000,length:1950,sku:'ST',fit:true,j:4,floor:3};
const rows=steelRows([row,{...row,bar:1},{...row,length:2100},{...row,j:null},{...row,minWhite:2200},{...row,fit:false},{...row,bar:2}],[{source:'steel',no:1,test:{need:4.001}}]);
assert.deepEqual(rows.map(x=>x.state),['ok','error','error','check','skip','error','check']);
assert.equal(rows[1].need,4.001);
assert.equal(steelRows([{...row,bar:1,floor:5}],[{source:'steel',no:1,test:{need:2}}])[0].need,5);
console.log('Steel limits and omissions OK');
