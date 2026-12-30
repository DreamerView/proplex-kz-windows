import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mountSummary, incompleteReason} from '../client/js/quickFlow.js';
const view=readFileSync(new URL('../client/js/views/ConstructorView.js',import.meta.url),'utf8');
const mount=(...groups)=>mountSummary({bom:groups.map(group=>({group,section:'install',qty:1}))});
assert.equal(mount('Откосы').label,'Откосы');
assert.equal(mount('Откосы','Работа: монтаж').label,'Монтаж и откосы');
assert.equal(mount('Монтаж: услуги').detail,'услуги');
assert.equal(mount().detail,'');
assert.equal(incompleteReason({warnings:['Проверить нагрузку']}),'');
assert.ok(incompleteReason({no_price:['ABC']}));
assert.ok(incompleteReason({warnings:['Створка 1 · нет ножниц на выбранную ширину']}));
assert.ok(incompleteReason({bom:[{qty:1, pending_pick:true,sku:'Test'}]}).includes('Test'));
assert.match(view,/Весь расчёт/);


assert.equal(view.match(/@click="save\(\)"/g).length,1);
assert.equal(view.match(/@click="openWorkOrder"/g).length,1);

// Controls use the classic OV order, with the active object's settings below the tools.
function ordered(markers) {
  let prev=-1;
  for (const marker of markers) {
    const i=view.indexOf(marker,prev+1);
    assert.ok(i>prev,'Missing or misplaced '+marker);
    prev=i;
  }
}
ordered(['class="quick-material"', 'class="quick-templates"', 'class="qc-item-name"', 'class="qc-contact"',
  'class="qc-destination"', 'class="qc-price"', 'popovertarget="quickPrice"', '</teleport>',
  '<quick-profile ', 'class="qc-glazing"', 'class="ctor-bar__chips qc-ribbon"', 'class="stage"']);
ordered(['class="panel panel--compact ctor-side"', 'class="qc-views qc-view-dock"', 'class="qc-sides-switch"',
  '@click="undo"', '@click="redo"', 'class="qc-primary-grid"', '{{q.label}}', 'class="qc-piece-actions qc-object-row"',
  'aria-label="Инструменты чертежа"', 'aria-controls="qc-additional"', 'id="qc-settings"', 'class="tool qc-density"',
  'class="qf-selection"', 'class="sash-pick"', 'class="qc-commit"', '@click="saveOwn"', '@click="openKp"',
  'qc-list-spec', '@click="openReview"', '>Раскрой</button>', '@click="openWorkOrder"', '@click="save()"', '</aside>']);
assert.doesNotMatch(view,/qf-options|qf-checkout|qf-closed/);
assert.match(view,/iconsOnly:v\?\.iconsOnly===true/);
assert.match(view,/qc-incomplete.*priceProblem.*problemIndex/);
assert.match(view,/Сохранить и открыть заказ/);
import {profileSections} from '../client/js/quickFlow.js';
const rows=['1:9','1:13','2','check:CS'].map((value,i)=>({value,label:i<2?'ПРОПЛЕКС-Basis 58 мм паз '+value.slice(2):'CS45',group:i<2?'PROPLEX':'Другое'}));
assert.deepEqual(profileSections(rows,'Basis 13').flatMap(g=>g.rows),[rows[1]]);
assert.deepEqual(profileSections(rows,'',['1:9','2'],['1:9','1:13','99'],'1:13').flatMap(g=>g.rows.map(r=>r.value)),['1:13','1:9','2','check:CS']);
assert.equal(profileSections(rows,'zzz').length,0);

assert.match(view,/aria-controls="qf-items-list"/);
assert.ok(view.indexOf('id="qc-canvas"')<view.indexOf('class="fg-issues no-print"'));
assert.equal((view.match(/class="qc-item-name"/g)||[]).length,1);

import {kitNotice,missingSlots} from '../client/js/quickFlow.js';
const parts=[{slot:'drive'},{slot:'scissors'}];
const sample={geometry:{cells:[{type:'tilt_turn_l',sash:{n:2},hw_kit:{hardware_id:8,items:[parts[0]]}}]}};
assert.equal(kitNotice(sample,{}),'');
assert.match(kitNotice(sample,{8:parts}),/Створка 2.*ножницы/);
assert.deepEqual(missingSlots('turn',parts,[parts[0]]),[]);
assert.deepEqual(missingSlots('door_passive',parts,[]),[]);
assert.deepEqual(missingSlots('tilt_turn',parts,parts),[]);
assert.match(view,/lazyPanel\('схему сборки'/);
assert.match(view,/turnWait\.value=true/);
const assembly=readFileSync(new URL('../client/js/components/SashAssembly.js',import.meta.url),'utf8');
assert.doesNotMatch(assembly,/--fs|listStyle/);
assert.match(assembly,/Детали и артикулы/);


assert.match(view,/num\(multiTotal.sum,2\)/);
assert.match(view,/num\(sumAll,2\)/);
assert.match(view,/Монтаж выключен. В сумму входят только откосы/);
assert.match(view,/v-if="mayOpenWorkOrder".*openWorkOrder.*workOrderReadOnly/);
assert.match(view,/if \(saving.value \|\| !mayOpenWorkOrder.value\) return;/);
console.log('Quick flow, profiles and hardware status OK');
