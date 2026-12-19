import assert from 'node:assert/strict';
import {materialTarget} from '../client/js/quickMaterial.js';
const systems = [
  { id:1, name:'Basis',depth_mm:58 },
  { id:2, name:'CS45', material:'alu',depth_mm:45,glass_spans:[[6,6],[24,24]] },
  { id:3, name:'AWD 65', material:'alu',depth_mm:65,glass_spans:[[24,24],[32,32]] },
  { id:4, name:'T',material:'alu',kind:'door',code:'DORO-AWD65-T',depth_mm:65 },
  { id:5, name:'Z',material:'alu',kind:'door',code:'DORO-AWD65-Z',depth_mm:65 },
  { id:6, name:'Door',kind:'door',depth_mm:58 },
  { id:7, name:'AL раздвижная',material:'alu',depth_mm:115 },
  { id:8, name:'Фасад',kind:'facade',material:'alu' }
];
function pick(i,root,remembered,mm=32){
  const before=JSON.stringify(root);
  const s=systems[i-1];
  const next=materialTarget(systems,s,root,s.material!=='alu',remembered,mm);
  assert.equal(JSON.stringify(root),before);
  return next?.id;
}
const w={split:'v',sizes:[600,800],children:[{sash:'fixed'},{sash:'tilt_turn_l'}]};
assert.equal(pick(1,w),3);
assert.equal(pick(1,w,2,24),2);
assert.equal(pick(1,w,undefined,6),2);
assert.equal(pick(2,w,1),1);
assert.equal(pick(6,{sash:'door_in_l'},4),5);
assert.equal(pick(6,{sash:'door_out_r'},5),4);
assert.equal(pick(5,{sash:'door_in_r'}),6);
assert.equal(pick(8,{}),undefined);
assert.equal(pick(1,{join:true}),undefined);
assert.equal(pick(1,{children:[{system_id:2}]}),undefined);
assert.equal(pick(7,{sash:'slide_r'}),undefined);
assert.equal(pick(1,{sash:'slide_l'}),7);
console.log('12 material switch cases OK');
