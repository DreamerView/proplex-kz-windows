import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(root,p),'utf8');
const ctor = read('client/js/views/ConstructorView.js');
const order = read('client/js/views/OrderView.js');
const drawing = read('client/js/views/DrawingView.js');
const part = (s,a,b) => { const i=s.indexOf(a),j=s.indexOf(b,i+1); assert(i>=0&&j>i); return s.slice(i,j); };
const r = value => ({value});
const computed = f => ({get value(){return f();}});
function mock({allowed=true,view=true,locked=false,oid=null,home=null,target='',dealer=false}={}){
  const orderId=r(oid),calcHome=r(home),lockOrderId=r(locked?oid||home:null),orderLocked=r(locked),saving=r(false),meta={order_id:target};
  const actions=[],router={push:p=>actions.push(['open',p])}, P=p=>p;
  const can=k=>k==='orders'?allowed:k==='orders.view'?view:false;
  const save=(asNew,back)=>actions.push(['save',asNew,back,meta.order_id]);
  const fn=new Function('computed','dealer','can','orderId','calcHome','lockOrderId','orderLocked','saving','meta','router','P','save',
    part(ctor,'const mayOpenWorkOrder','async function save(asNew')+'; return {openWorkOrder,mayOpenWorkOrder};');
  return {...fn(computed,dealer,can,orderId,calcHome,lockOrderId,orderLocked,saving,meta,router,P,save),actions,meta};
}
for(const [opts,expected] of [[{},['save',false,true,'new']],[{target:4},['save',false,true,4]],[{oid:7,locked:true},['open','/orders/7']],[{allowed:false,home:9},['open','/orders/9']]]){
  const m=mock(opts);m.openWorkOrder();assert.deepEqual(m.actions,[expected]);
}
for(const opts of [{allowed:false,view:false},{dealer:true}]) {const m=mock(opts);m.openWorkOrder();assert.deepEqual(m.actions,[]);}
let creates=0,updates=0;
const meta={order_id:'new'},orders=r([]),dealClient=r(null),dealStatus=r('draft'),objNew=r(false),orderId=r(null),orderInfo=r(null);
const capi={createOrder:async()=>({data:{id:42,number:'D-42',status:'draft'}}),updateOrder:async()=>{updates++;}};
const f=new Function('capi','meta','orders','dealClient','dealStatus','objNew','orderId','orderInfo',part(ctor,'async function saveTarget','const mayOpenWorkOrder')+';return saveTarget;');
const saveTarget=f({...capi,createOrder:async()=>{creates++;return capi.createOrder();}},meta,orders,dealClient,dealStatus,objNew,orderId,orderInfo);
assert.equal(await saveTarget('new'),42);assert.equal(meta.order_id,42);
assert.equal(await saveTarget(meta.order_id),42);assert.equal(creates,1);assert.equal(updates,0);
const helpers=new Function(part(order,'const itemSize','const canCost')+';return {itemSize,itemArea,itemHardware};')();
const it={quantity:3,snapshot:{description:{size:'1300 × 1400 мм',hardware:'HOPO; Петля; Ручка'},totals:{area_m2:1.82}}};
assert.equal(helpers.itemSize(it),'1300 × 1400 мм');assert.equal(helpers.itemArea(it),5.46);
assert.deepEqual(helpers.itemHardware(it),{short:'HOPO; Петля',more:1});
assert.equal(helpers.itemArea({quantity:2,snapshot:{geometry:{width:1000,height:2000}}}),4);assert.equal(helpers.itemArea({}),null);
assert(drawing.includes('workOrderLink')&&drawing.includes('sourceCalc'));
assert(ctor.includes('if (!edited && target && (back || !orderId.value))'));
console.log('order workflow: new/existing/locked/read-only/dealer, retry, area and hardware passed');
