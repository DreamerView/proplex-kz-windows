import assert from 'node:assert/strict';
import {commonInsert} from '../client/js/engineering.js';
const loads=[2,6].map((required,i)=>({no:i+1,source:'steel',j:3,sku:'A',upgrade:{required}}));
const bars={1:{group:'S',length:1300},2:{group:'S',length:1900}};
const model={steel:true,options:{bars,sets:{S:[{id:1,j:6,estimate:true,stock:6000},{id:2,j:7,stock:1600},{id:3,j:9,stock:6000}]}}};
assert.equal(commonInsert(loads,model).id,3);
assert.equal(commonInsert(loads,model,1),null);
loads[1].manual=true;assert.equal(commonInsert(loads,model),null);
console.log('Common steel by length, stiffness, coverage OK');
