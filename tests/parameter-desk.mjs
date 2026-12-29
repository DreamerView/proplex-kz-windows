import assert from 'node:assert/strict';
import { parameters, referencesParam, detailRows, limits } from '../client/js/hwkit/parameterRules.js';

const hidden = {code:'axis',vals:'9=9 мм|13=13 мм',per_sash:0,name:'Ось'};
const kit = {hardware:{kind:'window'},params:[hidden],items:[
  {id:1,sku:'AA',opt:'axis=9|prof=r hand=R',w_from:0,h_to:1450,kg_from:30,kg_to:85},
  {id:2,sku:'BB',opt:'prof=v axis!=9'},
  {id:3,sku:'CC',opt:'myaxis=9'}
]};
assert.ok(referencesParam(kit.items[0],'prof'));
assert.ok(!referencesParam(kit.items[2],'axis'));
assert.ok(referencesParam(kit.items[1],'axis'));
assert.equal(limits(kit.items[0]),'FFB от 0 мм · FFH до 1450 мм · Масса 30–85 кг');
assert.equal(limits({w_from:0,w_to:0}),'FFB 0–0 мм');
const res = {items:[{id:'2',qty:2},{id:3,qty:1}],why:{1:'w',2:''}};
const rows = detailRows(kit,res,'axis','related','');
assert.deepEqual(rows.map(r=>r.item.id),[2,1]);
assert.equal(rows[0].hit.qty,2);
assert.match(rows[1].reason,/ширина/);
assert.deepEqual(detailRows(kit,res,'axis','included','').map(x=>x.item.id),[2,3]);
assert.equal(detailRows(kit,null,'axis','included','').length,0);
assert.equal(detailRows(kit,res,'axis','all',' cc ')[0].item.id,3);
assert.equal(parameters(kit,{opening:'turn'},['turn'])[0].scope,'Набор');
assert.deepEqual(parameters(kit,{opening:'tilt'},['tilt']).map(x=>x.key),['axis','opening']);
assert.deepEqual(parameters({...kit,hardware:{kind:'door'},params:[]},{opening:'door'},['door']).map(x=>x.key),['opening','hand','dir']);
console.log('Parameter desk OK');
