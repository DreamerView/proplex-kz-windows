import {jointOptions} from './facadeJoints.js';
export {jointOptions,jointLabels} from './facadeJoints.js';
import {walls} from './facadeSections.js';
// Учебная параметрическая геометрия. Единицы модели условные, НЕ размеры реза.
// Числа и артикулы расчёта остаются в Engine, справочнике и результатах расчёта.
export const parts = {
  inner:['Внутреннее уплотнение','#344650'],outer:['Уплотнение прижима','#26343c'],
  pad:['Подкладка','#d49c47'],spacer:['Дистанционная рамка','#678693'],washer:['Шайба','#92aabc'],
  post:['Стойка','#a8b8c6'], rail:['Ригель','#7294b0'], joint:['Соединитель','#c69051'],
  pin:['Кнопка','#197993'],iso:['Винт ISO 4762','#1a7898'],socket:['Шлиц','#284354'],
  glass:['Заполнение','#9dd7e6'], seal:['Уплотнение','#354451'], thermal:['Термоизолятор','#d3a960'],
  press:['Прижим','#b5c4cf'], cap:['Крышка','#72818e'], block:['Опора стекла','#5f8969'],
  screw:['Крепёж','#586773'], sleeve:['Вставка стойки','#c69051'], bracket:['Кронштейн','#a5a9b1'],
  building:['Основание / перекрытие','#d3cfc7'], membrane:['Примыкание / мембрана','#827eac'],
  drain:['Путь воды (условно)','#168dbd'], insert:['Рама вставного изделия','#719890']
};
// Оглавление GF50 уже ведётся в Manuals.js; страницы обозначают источник для сверки,
// не являются утверждением о точном соответствии учебной геометрии.
export const nodes = [
  {id:'assembly',group:'Каркас',title:'Устройство фасада',detail:'Несущий каркас, заполнение, внутренний и наружный контуры, прижим и крышка.',keys:['post','rail','joint','glass','seal','thermal','press','cap','block','screw'],pages:[6,7,99,100,107],action:'profiles',actionLabel:'Профили, заполнения и узлы'},
  {id:'intersection',group:'Каркас',title:'Стойка — ригель',detail:'Сквозной профиль и примыкающие торцы. Выбор соединителя зависит от конкретного ригеля и схемы сопряжения.',keys:['post','rail','joint','screw'],pages:[30,64,109,110,111],action:'profiles',actionLabel:'Настроить соединение'},
  {id:'splice',group:'Каркас',title:'Стык стойки по высоте',detail:'Две части стойки, внутренняя вставка, крепление и компенсация перемещений. Зазор и опирание — по проекту.',keys:['post','sleeve','screw'],pages:[27,76,84],action:'splice',actionLabel:'Отметки стыков'},
  {id:'glazing',group:'Остекление',title:'Прижим и крышка',detail:'Стеклопакет расположен между контурами уплотнения, прижим закреплён на несущем профиле, декоративная крышка закрывает прижим.',keys:['post','glass','seal','thermal','screw','press','cap'],pages:[6,33,46,47,49,100,107],action:'profiles',actionLabel:'Выбрать профили и заполнение'},
  {id:'support',group:'Остекление',title:'Опирание стеклопакета',detail:'Опора передаёт вес заполнения на ригель. Количество, расположение и допустимую нагрузку проверить отдельно.',keys:['rail','glass','block','seal'],pages:[3,39,56,61,114],action:'review',actionLabel:'Проверить комплект'},
  {id:'drainage',group:'Остекление',title:'Дренаж и вентиляция',detail:'Путь воды из фальца через предусмотренные системой каналы наружу. Схема показывает направление, не место сверления.',keys:['post','rail','glass','seal','press','drain'],pages:[3,50,100],action:'review',actionLabel:'Проверка и каталог'},
  {id:'head',group:'Примыкания',title:'Верхнее примыкание',detail:'Связь стойки со строительным основанием. Кронштейн, анкеры, герметизация и перемещения — по проекту.',keys:['post','building','bracket','screw','membrane'],pages:[42,71,90,102,116],action:'review',actionLabel:'Проверка и каталог'},
  {id:'sill',group:'Примыкания',title:'Нижнее примыкание',detail:'Вариант опорного узла у основания. Проверяются передача нагрузки, гидроизоляция и отвод воды.',keys:['post','building','bracket','screw','membrane'],pages:[42,71,85,101,105,115],action:'review',actionLabel:'Проверка и каталог'},
  {id:'jamb',group:'Примыкания',title:'Боковое примыкание',detail:'Сопряжение наружной стойки со стеной с учётом проектного зазора и герметизации.',keys:['post','building','bracket','membrane','screw'],pages:[103],action:'review',actionLabel:'Проверка и каталог'},
  {id:'slab',group:'Примыкания',title:'Узел у перекрытия',detail:'Связь каркаса с торцом перекрытия. Несущая и подвижная опоры выбираются инженером; противопожарное заполнение — отдельное проектное решение.',keys:['post','building','bracket','membrane','screw'],pages:[104,118,119,120,121],action:'review',actionLabel:'Проверка и каталог'},
  {id:'corner',group:'Примыкания',title:'Угловое сопряжение',detail:'Два направления фасада. Форма соединителя, угол и уплотнение зависят от серии и проекта.',keys:['post','rail','glass','joint','seal'],pages:[43,44,96,97,112,113],action:'review',actionLabel:'Проверка и каталог'},
  {id:'opening',group:'Примыкания',title:'Вставное окно или дверь',detail:'Заполнение проёма отдельной системой. Адаптер, крепёж, водоотвод и открывание сверяются с обеими сериями.',keys:['post','rail','insert','glass','seal'],pages:[4,99],action:'grid',actionLabel:'К сетке и проёмам'}
];
export const sources = [
  ['ALUTECH ALT F50 · монтаж и сборка','https://alutech-group.com/upload/iblock/dda/alt-f50-montage-web.pdf'],
  ['ALUTECH ALT F50 · технический каталог','https://alutech-group.com/upload/iblock/3c7/50-tk-alt-f50-web.pdf'],
  ['Schüco FWS 50 · система и документация','https://www.schueco.com/kz/fabricators/products/facades/mullion-transom-facades/fws-50']
];
export function realParts(geo,cuts,extras,code) {
  const bars=geo?.facade_bars||[], list=(role)=>[...new Set([
    ...bars.flatMap(b=>role==='frame'&&b.dir==='v'?[b.sku]:role==='mullion'&&b.dir==='h'?[b.sku]:role==='fac_press'?[b.press_sku]:role==='fac_cap'?[b.cap_sku]:[]),
    ...(bars.length?[]:cuts||[]).filter(c=>c.role===role).map(c=>c.sku)
  ].filter(Boolean))];
  const rails=list('mullion');
  return {post:list('frame'),rail:rails,press:list('fac_press'),cap:list('fac_cap'),
    joint:code==='GF50-STD'&&jointOptions(rails).includes(extras?.gf50_joint)?[extras.gf50_joint==='4001'?'GF50.4001.00':extras.gf50_joint]:[]};
}
// Каждый примитив — параллелепипед. Полые профили состоят из стенок,
// а не из сплошного бруска; разнос деталей контролируется только видом.
export function scene(id, {explode=0, through='v', joint='4001', profiles={}, member=null}={}) {
  const boxes=[],e=Math.max(0,Math.min(1,Number(explode)||0));
  const box=(key,x,y,z,w,d,h,dx=0,dy=0,dz=0)=>boxes.push({key,x:x+dx*e,y:y+dy*e,z:z+dz*e,w,d,h});
  const back=profiles.post?profiles.post.depth*.56:44;
  const tube=(key,x,y,z,w,d,h,dir='v',dx=0,dy=0,dz=0)=>{
    const spec=profiles[key];
    if(spec && dir!=='d'){
      const scale=(dir==='v'?w:h)/spec.width;
      if(member){
        const q=member(spec,x+dx*e,y+dy*e,z+dz*e,dir==='v'?h:w,.56);
        if(q){boxes.push(q);return}
      }
      for(const wall of walls(spec)){
        const u=wall.x*scale,v=wall.y*scale,b=wall.w*scale,r=wall.d*scale;
        if(dir==='v')box(key,x+u,y+v,z,b,r,h,dx,dy,dz);
        else box(key,x,y+v,z+u,w,r,b,dx,dy,dz);
      }
      return;
    }
    const t=3;
    if(dir==='v'){box(key,x,y,z,t,d,h,dx,dy,dz);box(key,x+w-t,y,z,t,d,h,dx,dy,dz);box(key,x+t,y,z,w-2*t,t,h,dx,dy,dz);box(key,x+t,y+d-t,z,w-2*t,t,h,dx,dy,dz);}
    else if(dir==='d'){box(key,x,y,z,w,d,t,dx,dy,dz);box(key,x,y,z+h-t,w,d,t,dx,dy,dz);box(key,x,y,z+t,t,d,h-2*t,dx,dy,dz);box(key,x+w-t,y,z+t,t,d,h-2*t,dx,dy,dz);}
    else{box(key,x,y,z,w,d,t,dx,dy,dz);box(key,x,y,z+h-t,w,d,t,dx,dy,dz);box(key,x,y,z+t,w,t,h-2*t,dx,dy,dz);box(key,x,y+d-t,z+t,w,t,h-2*t,dx,dy,dz);}
  };
  const post=(z=0,h=220)=>tube('post',-14,0,z,28,44,h);
  const rail=(x=-140,w=126,z=98,dx=0,dz=0)=>tube('rail',x,4,z,w,40,25,'h',dx,0,dz);
  const connector=(side=1,z=104)=>{if(!joint)return;const x=side>0?10:-28,limit=profiles.rail?profiles.rail.depth*.5-9:22;box('joint',x,12,z,18,Math.min(limit,joint==='4001'?22:10),joint==='4001'?13:8,side*23,-8,0);box('screw',side>0?11:-15,16,z+4,4,4,5,side*23,-12,10);};
  const pane=(x,z,w,h)=>{box('glass',x,-12,z,w,5,h,0,-30,0);box('glass',x,-23,z,w,5,h,0,-30,0);box('seal',x,-17,z,w,3,3,0,-30,0);box('seal',x,-17,z+h-3,w,3,3,0,-30,0);};
  const coverings=(z,h)=>{for(const x of [-14,10]){box('seal',x,-5,z,4,5,h,0,-8,0);box('seal',x,-28,z,4,5,h,0,-45,0);}box('thermal',-4,-26,z,8,26,h,0,-14,0);box('press',-14,-34,z,28,5,h,0,-64,0);for(let a=z+12;a<z+h;a+=47)box('screw',-2,-33,a,4,4,4,0,-78,0);box('cap',-15,-43,z,30,5,h,0,-100,0);box('cap',-15,-38,z,3,5,h,0,-100,0);box('cap',12,-38,z,3,5,h,0,-100,0);};
  const cross=()=>{if(through==='h'){tube('rail',-140,4,98,280,40,25,'h');post(0,98);post(123,97);box('joint',-9,11,91,18,21,39,0,-20,0);}else{post();rail(-140,126,98,-25);rail(14,126,98,25);connector(-1);connector(1);}};
  if(id==='assembly'||id==='intersection'){cross();if(id==='assembly'){pane(-130,128,114,82);pane(16,128,114,82);box('block',-65,-5,123,30,22,5,0,-10,0);box('block',48,-5,123,30,22,5,0,-10,0);coverings(4,212);}}
  else if(id==='splice'){tube('post',-14,0,0,28,44,100);tube('post',-14,0,108,28,44,101,'v',0,0,40);box('sleeve',-10,15,66,20,back-18,76,0,-23,0);box('screw',-13,16,83,6,6,6,-20,0,0);box('screw',10,16,128,6,6,6,20,0,40);}
  else if(id==='glazing'){post(0,180);pane(-112,8,100,164);pane(12,8,100,164);coverings(0,180);}
  else if(id==='support'){rail(-115,230,24);pane(-100,55,200,120);box('block',-72,-10,49,35,26,6,0,-12,0);box('block',38,-10,49,35,26,6,0,-12,0);}
  else if(id==='drainage'){post();rail(-140,126,98);pane(-130,128,114,82);box('seal',-140,-5,123,126,5,4);box('press',-140,-28,98,126,5,25,0,-30,0);box('drain',-120,-13,124,108,3,3,0,-8,0);box('drain',-12,-13,42,3,3,85,0,-8,0);box('drain',-12,-30,42,3,20,3,0,-8,0);}
  else if(['head','sill','slab','jamb'].includes(id)){
    const head=id==='head',sill=id==='sill',jamb=id==='jamb',z=head?185:sill?12:94;
    post(head?0:sill?22:0,head?180:sill?185:220);
    box('building',jamb?40:-100,back+4,head?206:sill?-18:78,jamb?65:200,72,jamb?220:head||sill?24:42);
    box('bracket',-35,back-12,z,70,42,6,0,10,0);box('bracket',-35,back-12,z-22,8,42,22,0,10,0);
    box('screw',-24,back+16,z+6,8,8,8,0,10,20);box('screw',18,back+16,z+6,8,8,8,0,10,20);
    box('membrane',jamb?15:-48,-3,jamb?0:head?190:sill?4:120,jamb?25:96,back+10,jamb?220:5,0,-22,0);
  } else if(id==='corner'){post();rail(-125,111,98);tube('rail',-14,back,98,28,100,25,'d',0,20,0);pane(-120,130,108,78);box('glass',8,back,130,5,105,78,20,0,0);connector(-1);box('seal',-14,-5,0,4,5,220,0,-8,0);}
  else if(id==='opening'){tube('post',-116,0,0,28,44,220);tube('post',88,0,0,28,44,220);rail(-88,176,195);rail(-88,176,0);for(const x of [-82,72])tube('insert',x,-12,28,10,30,163,'v',0,-25,0);for(const z of [28,181])tube('insert',-72,-12,z,144,30,10,'h',0,-25,0);pane(-70,40,140,138);}
  return boxes;
}

// Orthographic projection; faces are ordered by depth; selected part can be isolated.
// Model is controlled entirely in memory, never sent to /calc.
export function projectScene(boxes,{yaw=35,pitch=20,hidden=[],focus=''}={}) {
  const a=yaw*Math.PI/180,b=pitch*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
  const p=(x,y,z)=>{const u=x*ca-y*sa,v=x*sa+y*ca;return [u,-z*cb-v*sb,v*cb-z*sb];};
  const faces=[],vertices=[];
  for(const q of boxes){
    if(hidden.includes(q.key))continue;
    const {x,y,z,w,d,h,shear=0,lean=0}=q;
    const face=(points,shade,circle=false,smooth=false)=>{
      const c=parts[q.key][1],rgb=[1,3,5].map(i=>Math.max(0,Math.min(255,Math.round((focus===q.key?[227,153,67][(i-1)/2]:parseInt(c.slice(i,i+2),16))*shade))));
      faces.push({key:q.key,points,depth:points.reduce((s,x)=>s+x[2],0)/4,rgb,color:'rgb('+rgb.join(',')+')',dim:!!focus&&focus!==q.key,circle,smooth});
    };
    if(q.round||q.roundY){
      // Цилиндр вдоль X. Круглая торцевая грань обрезается в локальных координатах.
      const alongY=!!q.roundY,origin=alongY?y:x,span=alongY?d:w,normal=alongY?ca:sa;
      const at=(v,t)=>alongY?p(x+w*(1+Math.cos(t))/2,v,z+h*(1+Math.sin(t))/2):p(v,y+d*(1+Math.cos(t))/2,z+h*(1+Math.sin(t))/2);
      const step=Math.PI/14;
      for(let i=0;i<28;i++){
        const t=i*step,ny=Math.cos(t+step/2),nz=Math.sin(t+step/2);
        const quad=[at(origin,t),at(origin+span,t),at(origin+span,t+step),at(origin,t+step)];
        vertices.push(quad[0],quad[1]);
        if(nz*sb-ny*(alongY?sa:ca)*cb>0)face(quad,.82+.26*nz-.12*ny,false,true);
      }
      const xx=normal>0?origin:origin+span;
      if(Math.abs(normal*cb)>1e-8)face(alongY?[p(x,xx,z),p(x+w,xx,z),p(x+w,xx,z+h),p(x,xx,z+h)]:[p(xx,y,z),p(xx,y+d,z),p(xx,y+d,z+h),p(xx,y,z+h)],1.03,true);
      continue;
    }
    const v=[[x,y,z],[x+w,y,z],[x+w,y+d,z],[x,y+d,z],[x,y,z+h],[x+w,y,z+h],[x+w,y+d,z+h],[x,y+d,z+h]].map(([i,j,k])=>p(i+shear*(k-z),j+lean*(k-z),k));
    vertices.push(...v);
    const side=-sa*cb-shear*sb,front=ca*cb+lean*sb;
    for(const [idx,shade,visible] of [[[0,1,5,4],.82,front],[[1,2,6,5],.92,side],[[2,3,7,6],.82,-front],[[3,0,4,7],.72,-side],[[0,1,2,3],.65,-sb],[[4,5,6,7],1.13,sb]]){
      if(visible>1e-8)face(idx.map(i=>v[i]),shade);
    }
  }
  faces.sort((a,b)=>b.depth-a.depth);
  return {faces,bounds:vertices.length?[Math.min(...vertices.map(v=>v[0])),Math.min(...vertices.map(v=>v[1])),Math.max(...vertices.map(v=>v[0])),Math.max(...vertices.map(v=>v[1]))]:[0,0,1,1]};
}
