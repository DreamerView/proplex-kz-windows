import assert from 'node:assert/strict';
import {markSheets,assemblySheet} from '../client/js/workshop.js';
import {makeCartPlan} from '../client/js/productionCarts.js';
const glass={w:400,h:650,formula:'4-16-4'};
const p={item_id:9,mark:'02/1',qty:2,instances:['02/1#1','02/1#2'],
 geometry:{cells:[{path:'',sash:{n:1},type:'door_in_l',parts:[{glass},{glass}]},{path:'0',parts:[{glass}]}]},
 sashes:[{n:1,door:true,parts_frame:[{sku:'RE',qty:2}],parts_sash:[{sku:'DR',qty:1}]}],
 bars:[{role:'frame',len:1520,sku:'F',angle:'45/45'}],
 fills:[{...glass,cell:'',part:2},{...glass,cell:0},{...glass,cell:'',part:1}]};
const run=()=>markSheets([p],77,makeCartPlan([p])).map(assemblySheet);
let [a,b]=run();
assert.equal(a.unmatched,false);
assert.deepEqual(a.tags.get(''),['G3','G1']);
assert.deepEqual(a.tags.get('0'),['G2']);
assert.equal(a.panes[0].field,'Д1');
assert.equal(b.panes[1].code,'G77-9-2-2');
assert.ok(a.profiles[0].cart);
assert.equal(a.hardware[0].list[1].parts,'RE × 2');
p.fills[0].part=1;
assert.ok(run()[0].unmatched&&!run()[0].tags.has(''));
p.fills[0].part=2;p.fills[0].w=401;
assert.ok(run()[0].unmatched&&!run()[0].panes[0].match);
p.instances=[];
assert.equal(run()[0].panes[0].code,'');
assert.equal(run()[0].qty,2);
console.log('Assembly map, root, duplicate sizes, sub-panes, cart, labels and incomplete data OK');
