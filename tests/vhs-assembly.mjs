import assert from 'node:assert/strict';
import {assemblyScheme,sashKit} from '../client/js/hwkit/assembly.js';
import {vhsPhoto,vhsDetail} from '../client/js/hwkit/vhs.js';

for(const side of ['r','l']){
 const x=side==='r'?14:586, end=side==='r'?49:551;
 const items=[['VCD-8','corner',155,35],['VAK','v_lock',153],['VY-13','striker'],['VKKE','microlift'],['VKEK-13','microlift'],['VUM-13','hinge_top'],['VUMF','hinge_top'],['VKP9016','cover']]
   .map(([sku,slot,len,len2])=>({sku,slot,len,len2,qty:1,name:sku+' Деталь',mount:/^V(Y|KEK|UMF)/.test(sku)?'frame':'sash'}));
 const sash={x:0,y:0,w:600,h:1200,handle:{x,y:600},parts:[[x,14,end,14,'VCD-8'],[x,14,x,169,'VCD-8'],[x,1186,x,1033,'VAK']],locks:[[x,1129,{sku:'VAK',k:'VY-13'}]]};
 const cell={type:'tilt_turn_'+side,sash,hw_kit:{items}};
 const k=sashKit(cell), a=assemblyScheme(k);
 assert.equal(k.kit.find(i=>i.sku==='VCD-8').opt.Lb,35);
 assert.ok(k.kit.find(i=>i.sku==='VKKE').place[0]<0);
 assert.equal(k.kit.filter(i=>i.sku==='VKP9016').length,2);
 assert.ok(a.list.every(i=>i.drawn&&!i.name.includes(i.sku)));
 for(const item of a.list)assert.ok(a.points.some(p=>p.no===item.no&&Number.isFinite(p.x+p.y)));
 const point=a.points.find(p=>p.no===1);
 assert.equal(point.x<a.W/2,side==='r');
 assert.match(a.list[0].name,/155×35 мм/);
 assert.match(a.list[1].name,/153 мм/);
 assert.doesNotMatch(a.svg,/NaN|undefined/);
 const turn=sashKit({...cell,type:'turn_'+side,sash:{...sash,parts:[],locks:[]},hw_kit:{items:[items[5],{sku:'VAM',name:'Ножницы',slot:'hinge_top',qty:1}]}});
 assert.ok(turn.kit.find(i=>i.sku==='VAM').place);
 assert.ok(turn.kit.find(i=>i.sku==='VUM-13').hinge);
 assert.ok(assemblyScheme(turn).list.every(r=>r.drawn));
}
for(const sku of ['VKK-07','VKK-02','VY-9','VY-13','VAK'])assert.ok(vhsDetail(sku)&&vhsPhoto(sku).src!==vhsDetail(sku));
console.log('VHS assembly OK');
