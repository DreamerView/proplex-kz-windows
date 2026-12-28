import assert from 'node:assert/strict';
import Fill from '../client/js/components/FillSelect.js';
import {doroFit} from '../client/js/components/DoroCheck.js';
import {basisImage, materialPhoto} from '../client/js/materialPhoto.js';
for(const [range,expected] of [
  [[16,32,'ПВХ'],Array.from({length:17},(_,i)=>i+16)],
  [[6,24,'CS45',doroFit('DORO-CS45',0).spans],[6,10,16,20,24]],
  [[22,38,'AWD',doroFit('DORO-AWD65-63',0).spans],[22,24,26,28,30,32,34,36,38]],
  [[20,24,'Общее',[]],[]]
]){
 const ctx={range,q:'',glass:Array.from({length:42},(_,i)=>({thickness:i,name:'Пакет'}))};
 for(const m of ['fits','fillTag','packType']) ctx[m]=Fill.methods[m].bind(ctx);
 ctx.compatible=Fill.computed.compatible.call(ctx);
 assert.deepEqual(Fill.computed.thicknesses.call(ctx),expected);
 assert.deepEqual(Fill.computed.tree.call(ctx).flatMap(g=>g.subs.flatMap(s=>s.items.map(x=>x.thickness))),expected);
}
assert.ok(basisImage('PR 5.035').endsWith('/5_035.jpg'));
assert.equal(basisImage('PR 5.035.70'),'');
for(const n of ['Привод','Ножницы','Петля верхняя','Зацеп откидной','Ответная планка']){
 assert.match(materialPhoto('sample',false,n).kind,/Пример/);
}
