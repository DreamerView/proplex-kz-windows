import assert from 'node:assert/strict';
import {packages,glassSummary,proof} from '../client/js/smartTech.js';
const list=[24,32,6,24.5,24].map((thickness,i)=>({thickness,id:i+1,active:i!==4}));
assert.deepEqual(packages(list,{bead_table:1,glass_min:8},[[6,25]],[{from:6,to:24}],2),[list[0]]);
const a={geometry:{cells:[{parts:[{glass:{formula:'4-16-4',beads:[{sku:'B'}],seal_sku:'S'}}]}]},totals:{price_total:10,weight_kg:5},release_check:{stop:[],review:[]}};
assert.match(glassSummary(a)[0],/B.*S/);
assert.equal(proof(a,a).kg,0);assert.throws(()=>proof(a,{}));
console.log('smart tech OK');

import {checkSet} from '../client/js/smartTech.js';
const calc={geometry:{cells:[{path:'',sash:{n:1},hw_kit:{grip:{offset:-200,plan:{},note:'test'}}}]},engineering:{leaves:[{n:1,selected_set:2}]}};
assert.throws(()=>checkSet(calc,[''],1,0));assert.throws(()=>checkSet(calc,[''],2,-50));
assert.match(checkSet(calc,[''],2,-200)[0],/-200/);
