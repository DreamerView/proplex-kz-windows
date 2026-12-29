import assert from 'node:assert/strict';
import { groupRules, fixing, finish, screws, outcome, conditions } from '../client/js/hwkit/ruleGroups.js';

const slotInfo = { drive:{name:'Привод'}, corner:{name:'Угловые передачи'}, extra:{name:'Прочее'} };
const order = ['drive','corner','extra'];
const kit = { params:[{code:'pin',name:'Цапфа',vals:'std=Обычная|sec=Противовзломная'}], options:[], items:[
  {id:1, slot:'corner', name:'Угол', sku:'A10', opt:'pin=sec', opening:'turn,tilt_turn', screws:'0', a_screws:2, mount_on:'frame'},
  {id:2, slot:'drive', name:'Привод', sku:'B10', opening:'any', h_from:500, h_to:880, w_from:0, color_by:'handle'},
  {id:3, slot:'legacy', name:'Защёлка', sku:'D12', opening:'door'},
  {id:4, slot:'drive', name:'Штульп', sku:'R12', opening:'door_passive'}
]};
const before = JSON.stringify(kit);
const groups = (overrides={},opening='turn') => groupRules(kit,order,slotInfo,{opening},{search:'',all:false,...overrides});
assert.deepEqual(groups().map(g=>g.key),['drive','corner']);
assert.equal(groups()[0].rows[0].range,'FFB от 0 мм · FFH 500–880 мм');
assert.deepEqual(groups({},'door_passive')[0].rows.map(r=>r.it.id),[4]);
assert.deepEqual(groups({all:true}).map(g=>g.key),order);
for(const search of ['a10',' УГОЛ ','pin=SEC','передачи']) assert.equal(groups({search})[0].rows[0].it.id,1);
assert.equal(groups({group:'corner',search:'b10'}).length,0);
assert.equal(groups({group:'drive',all:true})[0].rows.length,2);
const [a,b] = kit.items;
assert.equal(screws(a),2);
assert.equal(fixing(a),'На раму');
assert.equal(finish(b),'По ручке');
assert.match(conditions(a,kit),/Противовзломная/);
assert.equal(outcome(a,{items:[],why:{1:'h'}}),'Не входит · высота');
assert.equal(outcome(a,{items:[{id:'1',qty:'3'}]}),'В составе · 3 шт');
assert.equal(before,JSON.stringify(kit));
console.log('Hardware groups, search, openings, materials and server outcome OK');
