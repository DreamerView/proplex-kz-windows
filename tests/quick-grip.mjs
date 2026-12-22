import assert from 'node:assert/strict';
import QuickGrip,{GripSummary,GripCuts,GripFields} from '../client/js/components/QuickGrip.js';
import {issueSettings} from '../client/js/issueSettings.js';
const cell=(path,n,offset,plan)=>({path,sash:{n},hw_kit:{hardware_id:7,items:[{sku:'VIL',slot:'ext'}],grip:{center:n===1?800:900,offset,plan}}});
const cells=[cell('',1,100,{ext:'VIL'}),cell('1',2,-50,null),{path:'2'}];
const edits=[];
const vm={cells,quantity:3,...QuickGrip.data(),$emit:(_,e)=>edits.push(e)};
for(const [k,get] of Object.entries(QuickGrip.computed))Object.defineProperty(vm,k,{get});
assert.equal(vm.count,3);assert.deepEqual(vm.rejected,[2]);assert.equal(vm.path,'');
const fields={get grips(){return vm.targets.map(c=>c.hw_kit.grip)},get locked(){return vm.locked},
 $emit:(_,v)=>QuickGrip.methods.setValues.call(vm,v)};
const apply=(valueAsNumber,absolute=false)=>GripFields.methods.read.call(fields,{valueAsNumber},absolute);
apply(125);assert.equal(edits[0].path,'');vm.pick='*';assert.equal(vm.offset,'');
apply(-75.5);assert.deepEqual(edits.slice(1).map(e=>e.value),[-75.5,-75.5]);
apply(NaN);vm.locked=true;apply(0);assert.equal(edits.length,3);
vm.locked=false;apply(650,true);
assert.deepEqual(edits.slice(3).map(e=>e.value),[-150,-250]);
apply(1600,true);assert.equal(edits.length,5);
GripFields.methods.toggle.call(fields,false);
assert.deepEqual(edits.slice(5).map(e=>e.value),[0,0]);
const r={geometry:{cells},bom:[{sku:'VIL',src:{type:'hw_article',id:42}}]};
assert.equal(GripSummary.computed.lines.call({groups:[{r,q:3}]}).length,2);
assert.deepEqual(issueSettings('Ручка 1 · проверить VIL',r).map(x=>x.href),['/catalog/hardware?sku=VIL&article=42','/hw-kits/7?tab=nodes&node=ext']);
assert.equal(issueSettings('Нет штапика',r,5)[0].href,'/bases?sys=5&tab=glass');
assert.deepEqual(issueSettings('Прочее',null),[]);
for(const offset of [-150,150]){
 const p={drive:'VGR-3',stock:1320,length:992,top:165,bottom:163,ext:'VIL',blank:500,add:300};
 const [drive,ext]=GripCuts.computed.rails.call({p,offset});
 assert.equal(drive.keep+drive.top+drive.bottom,p.stock);
 assert.equal(ext.top,offset>0?200:0);
 assert.equal(ext.bottom,offset<0?200:0);
 assert.equal(ext.top+ext.keep+ext.bottom,p.blank);
}
console.log('Quick grip and settings OK');
