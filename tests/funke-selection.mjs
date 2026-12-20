import assert from 'node:assert/strict';
import {jointFits} from '../client/js/connectorSections.js';
import {materialPhoto} from '../client/js/materialPhoto.js';
const helios={brand:'Funke',id:9,depth_mm:'70'};
for(const conn_kind of ['h','plate','strip','bay','pipe','corner','adapter']){
  assert.equal(jointFits(helios,{conn_kind}),false);
  assert.equal(jointFits(helios,{conn_kind,system_id:9}),false);
}
assert.equal(jointFits(helios,{fit_brand:'Funke',fit_depth:70}),true);
assert.equal(jointFits({...helios,depth_mm:58},{conn_kind:'h',fit_depth:58,fit_brand:'Funke'}),true);
for(const sku of ['FN-58-R','FN-70-S','FN-70-I','FN-58-SH24']){
  const photo=materialPhoto(sku,false,'Профиль (протянутый уплотнитель)');
  assert.match(photo.kind,/Схема Funke/);
  assert.match(decodeURIComponent(photo.src),/#1c2631/);
  assert.doesNotMatch(decodeURIComponent(materialPhoto(sku).src),/#1c2631/);
}
