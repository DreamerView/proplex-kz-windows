// PROPLEX 2023, §3.3, §4.3. Section envelopes and screw schedule are
// catalogue values. Connector relief and cutter are illustrative, never CAM data.
import {sectionFor,remap} from './kitSections.js';

export const isJoint=id=>id==='mullion'||id==='mullionFrame';
const circle=(y,z,r)=>Array.from({length:20},(_,i)=>[y+r*Math.cos(i*Math.PI/10),z+r*Math.sin(i*Math.PI/10)]);

// Clip every loop at the same plane, retaining the rear chamber walls.
// This keeps fasteners visible as the profiles come together.
function sliceLoops(loops,axis,depth){
 return loops.map(loop=>loop.flatMap((p,i)=>{
   const q=loop[(i+1)%loop.length],a=p[axis]-depth,b=q[axis]-depth;
   const out=a>=0?[p]:[];
   if(a*b<0)out.push(p.map((v,j)=>v+(q[j]-v)*a/(a-b)));
   return out;
 })).filter(loop=>loop.length>=3);
}

export function pvcJoint(id,s,t,manual){
 const upright=id==='mullionFrame', list=[s.frame,...(s.skus||[])].map(sectionFor).filter(q=>q?.key==='plastic');
 const support=list.find(q=>/рама/i.test(q.name));
 const actual=list.find(q=>/импост/i.test(q.name)&&(!support||q.W===support.W));
 const wide=(support?.W||actual?.W||s.depth)===70;
 const bar=actual||sectionFor(wide?(support?.name.includes('Comfort')?'PR 3.070.4':'PR 3.070'):'PR 3.082');
 const host=upright?(support||sectionFor(wide?'PRN 1.070':'PR 1.063')):bar;
 const connector=wide?'PR_V070':'PR_V082.01';
 const {W,H}=bar, cx=wide?41:29, channel=wide?14:13.6, shoulder=wide?17:13;
 const boxes=[], add=(key,x,y,z,w,d,h,opt={})=>boxes.push({key,x,y,z,w,d,h,...opt});
 const phase=(a,b)=>{const f=Math.max(0,Math.min(1,(t-a)/(b-a)));return f*f*(3-2*f)};
 const spread=manual??(1-phase(.47,.66)), joint=manual??(1-phase(.23,.33));
 const screw=manual??(1-phase(.335,.465)), base=manual??(1-phase(.67,.805)), last=manual??(1-phase(.815,.94));
 const mill=manual==null&&t<.23;
 const seat=-20, plate=seat+51*spread+17*joint, x=seat+51*spread+62*joint;
 const fixed=-host.H-58*spread;
 // X runs along the incoming member, Z along the uninterrupted member.
 add('plastic',fixed,0,-100,host.H,W,200,{vertical:true,rings:remap(host.rings,(u,v)=>[host.H-v,u]),sku:host.sku});
 const travel=phase(.015,.215), zTool=-H/2-25+(H+50)*travel;
 const y0=shoulder-.1, y1=shoulder+.5;
 // The outer nose stops at the gasket lip. The milled core seats further in.
 // Split long section edges at the shoulder, including the voids.
 const endAt=y=>y<y0?20:y<y1?20-20*(y-y0)/(y1-y0):0;
 const cut=(y,z)=>{
   if(!mill)return endAt(y);
   const r=18+endAt(y), d=Math.max(0,z-zTool);
   return d<r?Math.max(0,Math.sqrt(r*r-d*d)-18):0;
 };
 const rings=remap(bar.rings,(u,v)=>[u,H-v]).map(loop=>loop.flatMap(([y,z],i)=>{
   const [yy,zz]=loop[(i+1)%loop.length], knots=[0];
   for(const br of [y0,y1])if((br-y)*(br-yy)<0)knots.push((br-y)/(yy-y));
   if(mill)for(let n=1;n<Math.abs(z-zz)/3;n++)knots.push(n*3/Math.abs(z-zz));
   return knots.sort((a,b)=>a-b).map(f=>{const a=y+f*(yy-y),b=z+f*(zz-z);return [a,b,cut(a,b-H/2)]});
 }));
 add('plastic',x,0,-H/2,118,W,H,{rings,sku:bar.sku,milled:true});
 if(mill){
   add('mill',x-18,-6,zTool,76,W+12,76,{lathe:[[-6,6],[-4,6],[-4,38],[shoulder,38],[shoulder,18],[W+2,18],[W+2,6],[W+6,6]],axisY:true,turn:travel*17});
 }
 const holes=[[-10,-31],[10,-31],[-10,31],[10,31]];
 const loop=[[0,2],[2,0],[27,0],[29,2],[29,70],[27,72],[2,72],[0,70]];
 const holesAt=[...holes,[0,channel],[0,-channel],[0,0]];
 add('joint',plate-4,cx-14.5,-36,4,29,72,{rings:[loop,...holesAt.map(([y,z])=>circle(y+14.5,z+36,2.55))],sku:connector});
 for(const z of [-23,21])add('joint',plate,cx-14.5,z,2,29,2);
 add('joint',plate,cx-3.7,-3.7,2,7.4,7.4,{rings:[circle(3.7,3.7,3.7),circle(3.7,3.7,2.4)]});
 // A countersunk head, visible thread crests and lead point. Positive direction
 // goes into the mullion. Negative direction enters the carrier through the wings.
 const fasten=(head,y,z,d,len,dir,f)=>{
   const r=d/2,lathe=[[0,2*r],[.8,2*r],[r+1,.75*r]];
   for(let i=4;i<len-4;i+=2.5)lathe.push([i,.74*r],[i+.9,r],[i+1.3,.74*r]);
   lathe.push([len-3,.74*r],[len,.04]);
   add('bolt',head,y,z,len,d,d,{lathe,dir,turn:f*13,fastener:d+'×'+len});
 };
 for(const dz of [-channel,channel])fasten(plate-4-48*screw,cx,dz,4,40,1,screw);
 for(const [dy,dz] of holes)fasten(plate+34*base,cx+dy,dz,4,25,-1,base);
 fasten(fixed-77*last,cx,0,5,70,1,last);
 // Separate milling setup. Do not pass the cutter through the connector.
 if(mill)boxes.splice(0,boxes.length,...boxes.filter(q=>q.key==='mill'||q.milled));
 const reveal=manual==null?phase(.52,.655)*(1-phase(.91,.975)):0;
 if(reveal>0){
   for(const q of boxes)if(q.key==='plastic'){
     q.rings=sliceLoops(q.rings,q.vertical?1:0,(W-10)*reveal);
   }
 }
 const step=manual!=null?5:t<.23?0:t<.47?1:t<.66?2:t<.81?3:4;
 const notes=[
  ['Фрезеровка торца','Профильная фреза выбирает торец импоста под рельеф '+(upright?'рамы.':'непрерывного импоста.'),'mill'],
  ['Соединитель','Два шурупа 4×40 входят через пластину в каналы импоста.','bolt'],
  ['Посадка импоста',upright?'Обработанный торец с соединителем садится в фальц рамы.':'Горизонтальный импост садится в фальц импоста. Вертикальный профиль остаётся целым.','joint'],
  ['Фиксация пластины','Четыре самореза 4×25 проходят через боковые отверстия соединителя.','bolt'],
  ['Стяжка узла','Центральный саморез 5×70 входит с обратной стороны '+(upright?'рамы.':'сквозного импоста.'),'bolt'],
  ['Состав узла','Соединитель, два шурупа 4×40, четыре самореза 4×25 и один 5×70.','joint']
 ];
 for(const q of boxes)if(q.fastener)q.active=step===5||q.fastener===({1:'4×40',3:'4×25',4:'5×70'})[step];
 return {boxes,cutaway:reveal>.05,model:bar.sku,host:host.sku,connector,upright,step,note:notes[step],example:!actual||upright&&!support,
   yaw:mill?(upright?-42:47):(upright?-34:34)-10*phase(.56,.98)-(upright?0:62)*reveal,
   pitch:mill?(upright?-23:22):(upright?13:21)+9*phase(.2,.72),zoom:mill ? .88:1.02};
}
