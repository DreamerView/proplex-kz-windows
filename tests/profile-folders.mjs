import assert from 'node:assert/strict';
import {profileFolder as path} from '../client/js/profileFolders.js';
const s={material:'pvc',brand:' PROPLEX ',name:'58'};
for (const [k,leaf] of Object.entries({frame:'Основные профили',mullion:'Основные профили',bead:'Штапики',addon:'Доборы и соединители',seal_glass:'Уплотнители',kit:'Комплектующие'}))
 assert.deepEqual(path(s,k,'Уплотнители'),['Профильные системы','ПВХ','Proplex','58',leaf]);
assert.deepEqual(path(s,'reinf_mullion'),['Армирование','ПВХ','Proplex','58']);
assert.deepEqual(path({brand:'Alhaus',name:'75',material:'alu'},'fac_cap'),['Профильные системы','Алюминий','Alhaus','75','Крышки и прижимы']);
console.log('PVC and AL folders, roles and reinforcement OK');
