import test from 'node:test';
import assert from 'node:assert/strict';
import {choiceSummary,pickable,hardwareIssue,filterChoices,colorHex} from '../client/js/hardwareChoice.js';
const list=[{value:'',label:'Авто'},{value:1,label:'Петли',detail:'ABC-1'},{value:2,label:'Замок',disabled:true,reason:'Не подходит'}];
test('explicit auto, numeric IDs, multi, unavailable and mixed',()=>{
 assert.equal(choiceSummary(list,''),'Авто');
 assert.equal(choiceSummary(list,'1'),'Петли');
 assert.equal(choiceSummary(list,[1,2],true),'Петли, Замок');
 assert.equal(choiceSummary(list,3),'Недоступный вариант');
 assert.equal(choiceSummary(list,1,false,true),'Разные значения');
 assert.equal(choiceSummary(list,[],true),'Не выбрано');
});
test('disabled and absent are not selectable; auto is valid',()=>{
 assert.equal(pickable(list,''),true);assert.equal(pickable(list,'1'),true);
 assert.equal(pickable(list,2),false);assert.equal(pickable(list,3),false);
});
test('axis and profile access across all selected sashes',()=>{
 const h={id:1,required_axis:13};
 const context={system:{hw_axis:13,name:'Basis'},node:{},product:{},access:{hardware:[1]}};
 assert.equal(hardwareIssue(h,[context]),'');
 assert.match(hardwareIssue(h,[context,{...context,node:{hw_params:{axis:9}}}]),/9 мм/);
 assert.match(hardwareIssue(h,[{...context,node:{hw_params:{prof:'k9'}}}]),/9 мм/);
 assert.match(hardwareIssue(h,[{...context,access:{hardware:[2]}}]),/Не подключено/);
 assert.equal(hardwareIssue(h,[{...context,access:{hardware:[]}}]),'');
 assert.equal(hardwareIssue({...h,required_axis:0},[{...context,node:{hw_params:{axis:9}}}]),'');
});
test('search by SKU or name, strict color swatch',()=>{
 assert.deepEqual(filterChoices(list,'abc-1'),[list[1]]);
 assert.deepEqual(filterChoices(list,'замок'),[list[2]]);
 assert.equal(colorHex('#ffffff'),'#ffffff');assert.equal(colorHex('url(foo)'),'');
});
