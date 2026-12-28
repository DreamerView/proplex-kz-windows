import assert from 'node:assert/strict';
import {profileFolder as path} from '../client/js/profileFolders.js';
const s={material:'pvc',brand:' PROPLEX ',name:'58'};
for (const [k,leaf] of Object.entries({frame:'Основные профили',mullion:'Основные профили',bead:'Штапики',addon:'Доборы и соединители',seal_glass:'Уплотнители',kit:'Комплектующие'}))
 assert.deepEqual(path(s,k,'Уплотнители'),['Профильные системы','ПВХ','Proplex','58',leaf]);
assert.deepEqual(path(s,'reinf_mullion'),['Армирование','ПВХ','Proplex','58']);
assert.deepEqual(path({brand:'Alhaus',name:'75',material:'alu'},'fac_cap'),['Профильные системы','Алюминий','Alhaus','75','Крышки и прижимы']);
console.log('PVC and AL folders, roles and reinforcement OK');

import {sharedSeries} from '../client/js/profileFolders.js';
const resolve=sharedSeries([s,{...s,name:'70'},{brand:'Alhaus',material:'alu'}]);
assert.deepEqual(path(resolve({fit_brand:'ПРОПЛЕКС',fit_depth:58}),'addon'),['Профильные системы','ПВХ','Proplex','Общие · 58 мм','Доборы и соединители']);
assert.equal(resolve({fit_brand:'Alhaus'}).material,'alu');
assert.equal(resolve({fit_brand:'Alhaus',system_id:99}),undefined);
assert.equal(resolve({}),undefined);
