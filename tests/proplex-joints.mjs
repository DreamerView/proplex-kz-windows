import assert from 'node:assert/strict';
import {connectorGap,pipeAdapter} from '../client/js/construction.js';
import {jointFaces,jointProfile,adapterProfile} from '../client/js/connectorSections.js';
import {bayAngle} from '../client/js/bayTurn.js';
for(const [sku,axis,adapter,rows] of [
 ['PR 5.056',[36,30,28],'PR 5.022',[[85,68.8,5.6],[90,66,8],[105,59.1,14.6],[120,53.4,19.9],[135,48.5,24.5],[150,44.1,28.6],[165,40,32.3],[180,36,36]]],
 ['PR 5.068.70',[39,37,33],'PR 5.015.70',[[90,76,6],[105,67.4,13.7],[120,60.4,19.9],[135,54.3,25.3],[150,48.9,30.2],[165,43.9,34.7],[180,39,39]]]
]){
 const a={id:1,sku,conn_kind:'bay',conn_axis:axis[0],conn_axis_out:axis[1],conn_axis_in:axis[2]};
 const addons=[a,{id:2,sku:'АД-ЭРК',conn_kind:'adapter'},{id:3,sku:adapter,conn_kind:'adapter',addon_size:15}];
 assert.equal(pipeAdapter(a,addons).id,3);
 for(const [angle,x,y] of rows){
   assert.equal(bayAngle({sku,angle}),angle);
   for(const [measure,d] of [['in',y],['out',x],['axis',axis[0]]])
    assert.equal(connectorGap({addons},{article_id:1,angle,measure}),2*d);
 }
 const j={adapter:true,adapter_sku:adapter,axis};
 assert.notDeepEqual(adapterProfile(j,true).part,adapterProfile(j,false).part);
}
for(const [sku,kind,across] of [['PR 5.044','h',44],['352','h',48],['159','strip',15.6],['PR 5.021','plate',21],['PR 5.021.70','plate',21],['PR 5.056','bay',56],['PR 5.068.70','bay',68]]){
 const s=jointProfile({sku,kind});
 assert.equal(s.across,across);
 if(kind==='h'){
  assert.equal(s.offset,-5);
  assert.deepEqual(jointProfile({sku,kind,flip:true}),s);
  assert.equal(jointProfile({sku,kind,flip:false}).offset,5);
 }
 for(const v of [true,false]){
  const out=[];
  jointFaces(out,s,v,10,50,200,0,.4,.4,'#fff','#fff','#fff','x','g');
  assert.equal(out.filter(x=>x.cls==='f-cap').length,2);
  assert.ok(out.length>10&&!/NaN|undefined/.test(JSON.stringify(out)));
 }
}
console.log('PROPLEX 58/70: 45 angular deductions and 7 section contours OK');

import {sameBlockSeries,jointFits} from '../client/js/connectorSections.js';
import {connSection,connElementIcon,expanderPreview} from '../client/js/profileIcons.js';
const basis={material:'pvc',brand:'ПРОПЛЕКС',depth_mm:58,id:2};
for(const d of [58,70]){
 const sys={...basis,depth_mm:d};
 assert.equal(sameBlockSeries(sys,basis),d===58);
 assert.ok(!sameBlockSeries(sys,{...sys,brand:'Другой'}));
 assert.ok(!jointFits(sys,{fit_depth:d===58?70:58,fit_brand:sys.brand}));
 assert.ok(!jointFits(sys,{system_id:99}));
 assert.ok(!jointFits(sys,{sku:'СП-Н'}));
 assert.ok(jointFits(sys,{sku:'159',fit_brand:sys.brand}));
 for(const [sku,kind] of d===58?[['PR 5.044','h'],['PR 5.058','corner'],['PR 5.056','bay']]:[['352','h'],['355','corner'],['PR 5.068.70','bay']]){
   const o={sku,kind,depth:d,gap:18,width:45,frameIndex:d===58?0:4,size:d};
   assert.ok(!connSection(o).includes('joint-metal'));
   assert.ok(connSection({...o,steel:true}).includes('joint-metal'));
 }
 const plate=connElementIcon('plate',{sku:d===58?'PR 5.021':'PR 5.021.70'});
 assert.ok(plate.includes('evenodd') && !plate.includes('NaN'));
 assert.notEqual(plate,connElementIcon('strip',{sku:'159'}));
}
for(const sku of ['PR 5.035','PR 5.035.70','545','546','147','362']){
 const a={sku,fit_brand:basis.brand,metal:{}};
 assert.notEqual(expanderPreview(a,true),expanderPreview(a,false));
}
console.log('Selection by series and metal previews OK');
