import {sectionFor,sectionList,sectionModel} from './kitSections.js';
import {chapters,geometry,ease,clamp,layers} from './kitMotion.js';
const colors={mill:0x83acbc,post:0xb3bdc6,rail:0xbac5cd,steel:0x728598,glass:0x86cbe1,metal:0xb0bdc8,cap:0x899cac,press:0xd1d8df,seal:0x202834,thermal:0x394854,rubber:0x17202c,bolt:0xc6d4e1,spacer:0xd6dce0,plastic:0xf6f8fc,bead:0xf7fafc,hinge:0xb8c0cd,dark:0x3d5061,block:0x236b78,building:0x9e9d9a,bracket:0xabb8bd,membrane:0x314052,joint:0xcaab79,sleeve:0x8493a4,screw:0x617481,iso:0x516b79,socket:0x192e40,insert:0x4a6778,drain:0x009ec9,water:0xd5ffff,weld:0x06e5dd,pin:0x209ab0};
const pool=new WeakMap();
function drawModel(ctx,g,focus,light,rot){
 const W=ctx.canvas.width,H=ctx.canvas.height,w=Math.ceil(.575*W),h=H,left=W-w;
 let buf=pool.get(ctx.canvas);
 if(!buf||buf.width!==w||buf.height!==h){buf={width:w,height:h,depth:new Float32Array(w*h)};pool.set(ctx.canvas,buf)}
 const img=ctx.getImageData(left,0,w,h),data=img.data,Z=buf.depth;
 Z.fill(1e6);
 const yaw=(g.yaw+rot)*Math.PI/180,pitch=g.pitch*Math.PI/180,ca=Math.cos(yaw),sa=Math.sin(yaw),cb=Math.cos(pitch),sb=Math.sin(pitch);
 let X=Infinity,Y=Infinity,R=-Infinity,B=-Infinity;
 const faces=[];
 for(const q of g.boxes){
  const {x,y,z,d,w:dx,h:dz,key}=q,co=Math.cos(q.spin||0),si=Math.sin(q.spin||0);
  function p(i,j,k){
   if(g.upright)[i,k]=[k,i];
   const a=co*i-si*j,b=si*i+co*j,u=a*ca-b*sa,v=a*sa+b*ca,l=-k*cb-v*sb;
   X=Math.min(X,u);R=Math.max(R,u);Y=Math.min(Y,l);B=Math.max(B,l);return [u,l,v*cb-k*sb]
  }
  function face(pts,shade,cut=false){
   const [a,b,c]=pts,det=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
   if(Math.abs(det)<1e-9)return;
   const rgb=colors[key]||0x96acbc,amt=key===focus&&q.active!==false?light*(['post','rail','membrane'].includes(key)?.47:.89):0;
   const color=[16,8,0].map((n,k)=>((rgb>>n&255)*(1-amt)+[16,224,218][k]*amt)*shade);
   faces.push({pts,color,key,cut,glass:key==='glass',dep:pts.reduce((s,a)=>s+a[2],0)/pts.length,round:q.round});
  }
   if(q.lathe){
    const N=12;
    const lathePoint=([u,r],j)=>{
      const a=j*2*Math.PI/N+q.turn;
      const radius=q.axisY && r>10 && j%2===0 ? r-3 : r;
      const b=radius*Math.cos(a),c=radius*Math.sin(a);
      return q.axisY?p(x+b,u,z+c):p(x+q.dir*u,y+b,z+c);
    };
    const strips=q.lathe.map(h=>Array.from({length:N},(_,i)=>lathePoint(h,i)));
    face(strips[0],1.09,true);
    for(let n=1;n<strips.length;n++){
      const a=strips[n-1],b=strips[n];
      for(let j=0;j<N;j++){
        const k=(j+1)%N;
        face([a[j],a[k],b[k],b[j]],.77+.29*Math.sin(q.turn+(j+.5)*Math.PI*2/N)+(n%3===1?.11:0));
      }
    }
    face(strips.at(-1),.84,true);
    continue;
   }
  if(q.rings){
   const front=[],rear=[];
   const point=([j,k,offset=0],end)=>{
    if(q.miterCut){
     const [side,shift]=q.miterCut,u=(end?dx:k)+shift;
     return side?p(u,j,k):p(k,j,u);
    }
    return q.vertical?p(x+j,y+k,z+(end?dz:0)):p(x+(end?dx:offset),y+j,z+k);
   };
   for(const ring of q.rings){
    const a=ring.map(u=>point(u,false)),b=ring.map(u=>point(u,true));front.push(b);rear.push(a);
    a.forEach((u,i)=>{
     const n=(i+1)%a.length,[j,k]=ring[i],[l,m]=ring[n],d=Math.hypot(l-j,m-k);
     if(d>1e-8)face([u,a[n],b[n],b[i]],.56+.36*Math.abs(l-j)/d);
    });
   }
   const col=key==='joint'?(key===focus?[70,218,207]:[221,190,139]):key==='thermal'?[43,231,211]:key==='steel'?[170,196,216]:key===focus?[244-130*light,249,251]:[244,248,250];
   for(const rings of [front,rear])faces.push({pts:rings.flat(),rings,color:col,key,cut:true});
   continue;
  }
  if(q.round){
   const end=[];
   for(let i=0;i<24;i++){
    const at=(l,k)=>p(l,y+d*(1+Math.cos(k*Math.PI/12))/2,z+dz*(1+Math.sin(k*Math.PI/12))/2);
    end.push(at(x+dx,i));face([at(x,i),at(x+dx,i),at(x+dx,i+1),at(x,i+1)],.83+.32*Math.sin(i*Math.PI/12))
   }
   face(end,1.06,true);continue;
  }
  let v;
  if(q.mitre){
   const [side,lo,hi,e]=q.mitre;
   const at=(a,u,j)=>side?p(u+e,j,a):p(a,j,u+e);
   v=[y,y+d].flatMap(j=>[at(lo,lo,j),at(lo,150,j),at(hi,150,j),at(hi,hi,j)]);
   face(v.slice(0,4),.89);face(v.slice(4),.69);
   for(let i=0;i<4;i++){const n=(i+1)%4;face([v[i],v[n],v[n+4],v[i+4]],[.61,1,.88,.73][i],i===1)}
   continue;
  }
  v=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]].map(([i,j,k])=>p(x+i*dx+(q.shear||0)*k*dz,y+j*d,z+k*dz));
  const a=yaw+(q.spin||0);
  if(Math.cos(a)>0)face([v[0],v[1],v[5],v[4]],.77);else face([v[2],v[3],v[7],v[6]],.72);
  if(-Math.sin(a)*cb-(q.shear||0)*sb>0)face([v[1],v[2],v[6],v[5]],1.08,true);else face([v[0],v[3],v[7],v[4]],.64,true);
  face([v[4],v[5],v[6],v[7]],1.14,true);
 }
 const S=Math.min(W*.49/(R-X),H*.71/(B-Y))*g.zoom,cx=W*.721-left-(R+X)*S/2,cy=H*.52-(B+Y)*S/2;
 const pos=a=>[a[0]*S+cx,a[1]*S+cy,a[2]*S];
 function scan(f){
  const paths=(f.rings||[f.pts]).map(r=>r.map(pos)),[r,g,b]=f.color;
  const edges=[];let lo=h,hi=0;
  for(const path of paths)path.forEach((p,i)=>{
   let a=p,l=path[(i+1)%path.length];if(l[1]<a[1])[a,l]=[l,a];
   let n=l[1]-a[1];if(n<.00001)return;
   lo=Math.min(lo,a[1]);hi=Math.max(hi,l[1]);
   edges.push([a[1],l[1],a[0],(l[0]-a[0])/n,a[2],(l[2]-a[2])/n]);
  });
  const metal=!['rubber','seal','plastic','bead','building','glass','membrane'].includes(f.key);
  const glass=f.glass,concrete=f.key==='building';
  for(let j=Math.max(0,Math.ceil(lo));j<Math.min(h,hi);j++){
   const xs=[];
   for(const e of edges)if(j>=e[0]&&j<e[1])xs.push([e[2]+(j-e[0])*e[3],e[4]+(j-e[0])*e[5]]);
   xs.sort((a,b)=>a[0]-b[0]);
   const yy=j/h;
   for(let k=0;k+1<xs.length;k+=2){
    const [x,z]=xs[k],[end,d]=xs[k+1],dz=(d-z)/(end-x),l=Math.max(0,Math.ceil(x)),m=Math.min(w,end);
    for(let i=l,idx=j*w+l;i<m;i++,idx++){
     const dep=z+(i-x)*dz;
     if(dep>Z[idx]+.0001)continue;
     let q=idx*4,xx=i/w,edge=Math.min(i-x,end-i,j-lo,hi-j),rim=Math.max(0,1-edge/(.001*W));
     const pos=xx+.42*yy+.32*sa;
     const band=Math.max(0,1-Math.abs(pos-.56)*5),shine=Math.max(0,1-Math.abs(pos-.77)*28);
     if(glass){
      const glint=pos>.34&&pos<.405||pos>.8&&pos<.82||pos>.825&&pos<.838;
      const alpha=f.cut?.62:.26,add=(.7+.38*(1-yy)+.26*band)*alpha,white=(glint?14:0)+60*rim;
      data[q]=data[q]*(1-alpha)+r*add+white;data[q+1]=data[q+1]*(1-alpha)+g*add+white;data[q+2]=data[q+2]*(1-alpha)+b*add+white;
     }else{
      const k=.96-.22*yy+.14*xx+(metal?.26*band+.08*shine:.07*band);
      let gleam=rim*(f.cut?26:42);
      if(concrete)gleam+=((Math.imul(i,1772731)^Math.imul(j,373857))%31)-15;
      data[q]=r*k+gleam;data[q+1]=g*k+gleam;data[q+2]=b*k+gleam;Z[idx]=dep;
     }
    }
   }
  }
 }
 for(const f of faces)if(!f.glass)scan(f);
 // Contact shading between adjacent extrusions, in screen space.
 const n=Math.max(2,Math.round(.005*W)),steps=[1,-1,w,-w,n,-n,w*n,-w*n,n*(w+1),n*(w-1),-n*(w+1),-n*(w-1)];
 for(let idx=0;idx<Z.length;idx++){
  let z=Z[idx];if(z>9e5)continue;
  let shadows=0;
  for(let i=0;i<12;i++){let d=z-Z[idx+steps[i]];if(d>(i<4?3:n*1.35)&&d<.21*W)shadows+=i<4?.09:.063}
  if(shadows){let j=4*idx,l=1-shadows;data[j]*=l;data[j+1]*=l;data[j+2]*=l}
 }
 for(const f of faces.filter(x=>x.glass).sort((a,b)=>b.dep-a.dep))scan(f);
 ctx.putImageData(img,left,0);
 if(g.section&&Math.abs(g.yaw+rot+90)<.01&&Math.abs(g.pitch)<.01){
  const scale=1600/W,fmt=n=>String(n).replace('.',',');
  const x=(X*S+cx+left)*scale,y=(Y*S+cy)*scale,r=x+(R-X)*S*scale*((g.section.body||g.section.W)/g.section.W),b=(B*S+cy)*scale;
  ctx.save();ctx.strokeStyle='#a1faf4';ctx.lineWidth=2;ctx.font='600 25px "Segoe UI", Arial, sans-serif';ctx.textAlign='center';ctx.fillStyle='#cafffa';
  const line=(u,v,i,j)=>{ctx.moveTo(u,v);ctx.lineTo(i,j)};
  ctx.beginPath();
  for(const i of [x,r]){line(i,b+7,i,b+48);line(i-6,b+43,i+6,b+31)}
  line(x,b+37,r,b+37);
  for(const i of [y,b]){line(x-7,i,x-48,i);line(x-43,i+6,x-31,i-6)}
  line(x-37,y,x-37,b);ctx.stroke();
  ctx.fillText(fmt(g.section.body||g.section.W)+' мм',(x+r)/2,b+70);
  ctx.translate(x-50,(y+b)/2);ctx.rotate(-Math.PI/2);ctx.fillText(fmt(g.section.H)+' мм',0,0);ctx.restore()
 }
}
const pad=n=>String(n).padStart(2,'0');
export function render(ctx,id,s,t,manual,rot=0){
 const item=id==='section'?sectionFor(s.section):null;
  const g=item?sectionModel(item,manual??ease((t-.10)/.58)):geometry(id,s,t,manual),light=manual==null?ease((t-.25)/.13)*(1-ease((t-.66)/.21)):.85;
  const [name,...labels]=item?['Сечение',item.name.split(' · ')[0],item.sku,'']:chapters[id],W=ctx.canvas.width,H=ctx.canvas.height;
  const [title,desc,focus]=g.note||labels;
 ctx.save();ctx.setTransform(W/1600,0,0,H/900,0,0);
 let bg=ctx.createRadialGradient(1140,324,20,1100,365,1200);
 bg.addColorStop(0,'#869fac');bg.addColorStop(.47,'#495f73');bg.addColorStop(1,'#192536');ctx.fillStyle=bg;ctx.fillRect(0,0,1600,900);
 const shift=22*ease(t);
 for(let i=0;i<6;i++){
  const x=730+i*187-shift;
  let sky=ctx.createLinearGradient(x,0,x+184,0);
  sky.addColorStop(0,'#152b4014');sky.addColorStop(.04,'#ecffff0c');sky.addColorStop(.85,'#b2d9ff06');sky.addColorStop(1,'#0f202e17');
  ctx.fillStyle=sky;ctx.fillRect(x,0,187,900);
 }
 ctx.save();ctx.translate(1160,758);ctx.scale(1,.14);
 let shadow=ctx.createRadialGradient(0,0,4,0,0,343);
 shadow.addColorStop(0,'#07172a5a');shadow.addColorStop(1,'#07172a00');ctx.fillStyle=shadow;ctx.fillRect(-350,-350,700,700);ctx.restore();
 drawModel(ctx,g,focus,g.note ? .65 : light,rot);
 function text(str,x,y,size,weight=400,c='#f6fcff',width=610){
  ctx.fillStyle=c;ctx.font=weight+' '+size+'px "Segoe UI", Arial, sans-serif';ctx.fillText(str,x,y,width)
 }
 const mint='#6beee3',muted='#c1d4e2',dim='#b5c9db';
 ctx.fillStyle=mint;ctx.fillRect(85,66,5,28);
 text('WINPROPLEX',106,89,25,700);text('KIT',278,89,25,400,mint);
 const number=Object.keys(chapters).indexOf(id)+1;
 if(item){
  const fmt=n=>String(n).replace('.',',');
  text('СЕЧЕНИЕ   '+pad(s.filmNumber||item.number)+'   /   '+(s.filmTotal||sectionList.length),1302,88,20,600,'#e2f0f7');
  text((s.fromOrder?'ИЗДЕЛИЕ    /    ':'')+item.series.toUpperCase()+'    /    '+(item.key==='metal'?'АЛЮМИНИЙ':item.key==='steel'?'СТАЛЬ':'ПВХ'),86,222,23,600,mint);
  const first=title.length>18?title.lastIndexOf(' '):-1;
  text(first<0?title:title.slice(0,first),82,306,60,700,'white',583);
  if(first>=0)text(title.slice(first+1),82,372,60,700,'white',583);
  text(item.sku,85,first<0?379:441,43,500,'#e6f0f6');
  let note=item.body?'Выступ показан по пропорциям чертежа':item.thermal.length?'Бирюзовым выделены термовставки':item.sku==='207'?'Полки 23 и 25 мм':item.name.split(' · ')[1]||'';
  text(note,86,505,26,400,muted,580);
  ctx.fillStyle='#c9ecff56';ctx.fillRect(86,555,560,1.5);ctx.fillStyle=mint;ctx.fillRect(86,554,70+65*ease(t),3);
  text(item.body?'Корпус без выступа':item.estimated?'Габарит по базе профилей':'Габарит сечения',86,607,24,400,muted);
  text(fmt(item.body||item.W)+' × '+fmt(item.H)+' мм',83,680,56,600,'white',559);
  text('Каталог '+item.series+'    /    PDF, стр. '+item.page,86,790,23,600,'#d8e5ef');
  text(item.draft?'Версия 03 для согласования. Контур оцифрован.':'Контур оцифрован по чертежу. Для изготовления нужен оригинал.',86,828,19,400,dim,652);
  ctx.fillStyle=mint;ctx.fillRect(0,896,t*1600,4);ctx.restore();return
 }
 text('УЗЕЛ   '+pad(number)+'    /    '+Object.keys(chapters).length,1355,88,20,600,'#e2f0f7');
 const group=id==='glass'?'ОСТЕКЛЕНИЕ':number>=20?'ПВХ':number>=17?'АЛЮМИНИЙ':'ФАСАД';
 text(group+'     /     '+name.toUpperCase(),86,237,21,600,mint,595);
 const words=title.split(' '),lines=[''];
 for(const word of words){let i=lines.length-1;ctx.font='700 64px "Segoe UI", Arial, sans-serif';if(lines[i]&&ctx.measureText(lines[i]+' '+word).width>590)lines.push(word);else lines[i]+=(lines[i]?' ':'')+word}
 lines.forEach((l,i)=>text(l,82,317+70*i,64,700,'white',602));
 const info=[''];ctx.font='400 29px "Segoe UI", Arial, sans-serif';
 for(const word of desc.split(' ')){let i=info.length-1;if(ctx.measureText(info[i]+' '+word).width>560)info.push(word);else info[i]+=(info[i]?' ':'')+word}
 const y=lines.length*70+307;
 ctx.globalAlpha=.26+.74*ease(t/.22);info.forEach((l,i)=>text(l,86,y+39*i+10*(1-ease(t/.2)),29,400,'#e6f0f6'));
 ctx.globalAlpha=1;
 let a=s.w&&s.h?s.w+' × '+s.h+' мм':'—',al='Габарит изделия',b=s.depths?s.depths+' мм':'—',bl='Заполнение';
 if(['glazing','seal','glass','bead'].includes(id)){
   a=b;al='Толщина заполнения';b=s.formula||'—';bl='Формула';
 }else if(['rail','post','intersection','assembly','splice','support','drainage','jamb','corner','sill','head','slab','opening'].includes(id)){
   const p=['rail','intersection','support','drainage'].includes(id)?s.rail:s.post;
   if(id==='intersection'){a=s.joint?.sku||'—';al='Соединитель';b=p?.sku||'—';bl='Ригель'}
   else if(id==='assembly'){b=String(s.bars||'—');bl='Участков каркаса'}
   else{a=p?.sku||'—';al='Профиль';b=p?p.width+' × '+(p.body||p.depth)+' мм':'—';bl=p?.body?'Корпус без выступа':'Габарит сечения'}
 }else if(['pvc','steel','weld','mullion'].includes(id)){b=s.frame||'—';bl='Рама'}
 if(id==='glazing'&&sectionFor(s.press)&&sectionFor(s.cap)){al='Прижим';a=s.press||'—';bl='Крышка';b=s.cap||'—'}
 if(id==='seal'&&s.seal){b=s.seal;bl='Уплотнитель ригеля'}
 if(id==='glass'&&s.glassW>0&&s.glassH>0)text('Размер стеклопакета    '+s.glassW+' × '+s.glassH+' мм',86,730,23,500,muted);
 if(['pvc','steel','weld','mullion','threshold','thermal'].includes(id)&&g.model){
  a=g.model;al=id==='mullion'?'Импост':'Профиль';
  const q=sectionFor(g.model);if(q){bl='Габарит сечения';b=q.W+' × '+q.H+' мм'}
 }
 if(g.note){
   a=g.model;al='Импост';b=g.connector;bl='Соединитель';
   text((g.step===5?'Сборка':('Шаг '+(g.step+1)+' из 5'))+'    /    '+(g.upright?'Рама':'Импост')+'   '+g.host,86,735,24,600,mint);
 }
 const reveal=ease((t-.1)/.22);
 ctx.globalAlpha=.38+.62*reveal;
 ctx.fillStyle='#c9ecff56';ctx.fillRect(86,579,560,1.5);ctx.fillStyle=mint;ctx.fillRect(86,578,60+65*reveal,3);
 for(const [i,val,label] of [[0,a,al],[1,b,bl]]){
  const x=86+i*292;text(label,x,624,23,400,muted,265);text(val,x,677+8*(1-reveal),36,600,'white',252)
 }
 ctx.globalAlpha=1;
 let extra=g.model&&!([s.frame,s.joint?.sku,...s.skus||[]].includes(g.model))?'   ·   Пример '+g.model:'';
 const mq=[s.post?.sku,s.rail?.sku,s.press,s.cap].some(x=>x?.startsWith('MQ-MK50'));
 if(s.facade&&!s.rail&&!s.post&&id!=='glass')extra='   ·   Пример D’oro GF50';
 if(['glass','bead','glazing','seal'].includes(id)&&(!s.formula||!s.mm||layers(s).join('-')!==s.formula))extra+='   ·   Слои условные';
 if(!s.demo&&s.facade&&!!s.post!==!!s.rail&&id!=='glass')extra+='   ·   Неполные данные, пример GF50';
 if(id==='steel')extra+='   ·   Вкладыш 207, 31,5 × 23 / 25 мм';
 if(id==='glazing'&&(!sectionFor(s.press)||!sectionFor(s.cap)))extra='   ·   Пример прижима и крышки GF50';
 if(mq&&id!=='glass')extra='   ·   MQ-MK50, версия 03 для согласования'+(!s.post||!s.rail?' · Пример':'');
 if(s.skus?.some(k=>sectionFor(k)?.draft)&&!mq&&id!=='glass')extra+=' · Каталог 03 для согласования';
 if(g.note)extra=(g.cutaway?'   ·   Разрез':'')+(g.example?'   ·   Пример PROPLEX':'')+'   ·   Фреза и пластина показаны условно';
 text((s.demo?'Демонстрация':s.scope||'Изделие')+'    /    '+(s.sys||'WinProplex'),86,796,23,600,'#d8e5ef',720);
 text('Схема узла без монтажных размеров'+extra,86,832,20,400,dim,1020);
 ctx.fillStyle='#e0fbff22';ctx.fillRect(0,896,1600,4);ctx.fillStyle=mint;ctx.fillRect(0,896,t*1600,4);
 ctx.restore()
}
