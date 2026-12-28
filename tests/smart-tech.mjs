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

import {compareCost,verifySteel} from '../client/js/smartTech.js';
a.totals.cost_total=42;assert.equal(compareCost(a,{...a,totals:{cost_total:37}}),-5);
assert.throws(()=>compareCost(a,{...a,no_price:['S']}));
const steel=(sku,j)=>({engineering:{reinforcement:[{sku,j,bar:1,profile:'M',fit:true,floor:2}]}});
assert.throws(()=>verifySteel(steel('a',3),steel('b',2),'b'));
assert.equal(verifySteel(steel('a',3),steel('b',3),'b').length,1);

import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../client/js/views/ConstructorView.js',import.meta.url),'utf8');
assert.match(src,/glassSummary as techGlazing/);
assert.match(src,/in techGlazing\(result\)/);
assert.doesNotMatch(src,/\b(?:const|function) techGlazing\b/);
assert.match(src,/tryGlass, techGlazing, trials/);

import {doorScope,setLimits} from '../client/js/smartTech.js';
assert.ok(!doorScope('Двустворчатая дверь',false,75));
assert.ok(!doorScope('Одностворчатая дверь',true,75));
assert.ok(!doorScope('обычный профиль 50/55',false,75));
assert.ok(doorScope('обычный профиль 50/55',false,55));
assert.equal(setLimits(calc,['']).length,1);
Object.assign(calc.engineering.leaves[0],{kg:40,hardware_kg:80});
assert.equal(setLimits(calc,['']).length,0);
