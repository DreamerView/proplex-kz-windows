import {walls} from './facadeSections.js';
// PDF 109–111. X Monticelli, X Master, длина сухаря, X1…X5 в мм.
export const joints=[
 [null,null,36.5,10,24.5],[35,49.3,33,10,23],[55,69.3,53,10,38],[74.8,89,72.8,10,37,55],
 [89.5,103.8,87.5,10,44,70],[99.5,113.8,97.5,10,49,80],[109.5,123.8,107.5,10,54,90],
 [110.5,124.8,108.5,10,54,91],[125,139.3,123,10,45,78,105],[124.5,138.8,122.5,10,45,78,105],
 [138.5,152.8,136.5,10,48,88,119],[155.6,169.9,153.5,10,55,94,131],[153.5,167.8,151.5,10,53,94,129],
 [163.5,177.8,161.5,10,60,101,143],[177.5,191.8,175.5,10,53,88,123,157]
];
export const jointLabels={'4001':'Сухарь GF50.4001 · 90°','5507':'Monticelli MAKALU 5507','PP0455.50':'Master PP0455.50'};

export function jointDetail(rail,type){
  if(!/^GF50\.20(?:0[3-9]|1[0-7])\.XX$/.test(rail))return null;
  const [x5507,xMaster,length,...marks]=joints[Number(rail.slice(5,9))-2003];
  if(type==='4001')return {type,rail,sku:'GF50.4001.00',sheet:'7-3',page:111,length,marks,iso:marks.length,wn:4};
  if((type!=='5507'&&type!=='PP0455.50')||x5507===null)return null;
  const master=type==='PP0455.50';
  return {type,rail,sku:type,sheet:master?'7-2':'7-1',page:master?110:109,length:null,marks:[master?xMaster:x5507],iso:0,wn:2};
}

export function jointOptions(rails){
  if(!rails?.length)return [];
  return ['4001','5507','PP0455.50'].filter(type=>rails.every(sku=>jointDetail(sku,type)));
}

// Engine::gf50Joint работает по двум торцам каждого фактического отрезка.
// Не размножаем комплект по количеству изделий в заказе.
export function jointTotals(bars,type){
  const rows=new Map();
  let ends=0,iso=0,wn=0;
  for(const b of bars||[]){
    if(b.dir!=='h')continue;
    const d=jointDetail(b.sku,type);
    if(!d)return null;
    if(!rows.has(b.sku))rows.set(b.sku,{...d,ends:0});
    rows.get(b.sku).ends+=2;ends+=2;iso+=2*d.iso;wn+=2*d.wn;
  }
  return ends?{rows:[...rows.values()],ends,iso,wn}:null;
}

export function guideSteps(d){
  if(!d)return [];
  const block=d.type==='4001';
  return [
    ['Деталь',block?'Сухарь 4001. Длина заготовки зависит от артикула ригеля.':'Кнопочный соединитель. Золотым показан корпус, синим — кнопка.'],
    ['Крепление',block?'Сухарь примыкает к стойке. Винты ISO 4762 выделены синим.':'Сравните корпус и положение кнопки с исходным рисунком. Крепёж WN127 указан в комплекте.'],
    ['Ригель',block?'На схеме виден вход сухаря в полость ригеля.':'Проверьте соответствие ответного отверстия кнопке по листу '+d.sheet+'.'],
    ['В сборе','Узел с одной стороны стойки. Вернитесь на предыдущий шаг, чтобы рассмотреть скрытые детали.']
  ];
}

// Условная пространственная схема одного торца. Значения X из разных
// листов имеют собственные базы отсчёта и не используются для сверления.
export function jointScene(specs,detail,step){
  const {post,rail}=specs;
  if(!detail||!rail||rail.sku!==detail.rail||!post)return [];
  const boxes=[];
  const box=(key,x,y,z,w,d,h,shear=0)=>boxes.push({key,x,y,z,w,d,h,shear});
  const round=(key,x,cy,cz,w,r)=>boxes.push({key,x,y:cy-r,z:cz-r,w,d:2*r,h:2*r,round:true});
  if(step>=1)for(const a of walls(post))box('post',a.x-50,a.y,-54,a.w,a.d,108);
  if(detail.type==='4001'){
    // Сечение GF50.4001.00, 45,2 × 38,8. Заготовка вытянута по глубине.
    const L=detail.length,y=Math.min(25,rail.depth-3-L);
    const strip=(x,z,w,h,shear=0)=>box('joint',x,y,z,w,L,h,shear);
    strip(0,-14,2.6,28);
    for(const s of [-1,1]){
      const pair=(x,z,w,h,shear=0)=>strip(s===1?x:x+h*shear,s===1?z:-z-h,w,h,s*shear);
      pair(0,14,5.5,2.6);
      pair(3,16.6,2.5,6);
      pair(5.5,20.1,30,2.5);
      pair(35.1,12,3,8.1,-1);
      pair(32.5,9,4,4.6);
      pair(35,9,3.8,3);
      pair(33.5,5,2.3,4);
    }
    if(step>0)for(const offset of detail.marks){
      const cy=y+offset;
      round('iso',-9,cy,0,12,2.7);round('iso',2.6,cy,0,4.8,4.4);round('socket',7.4,cy,0,.4,2);
    }
  }else{
    const master=detail.type==='PP0455.50';
    const cy=rail.depth-16;
    if(!master){
      box('joint',0,cy-9,-22,15,18,44);
      box('joint',15,cy-8,-21,2,16,42);
      for(const s of [-1,1]){
        box('joint',1,cy-10,s*19-1.5,15,1,3);
        box('socket',17,cy-5,s*14-3,1,10,6);
      }
      round('joint',16,cy,0,3,7);
      round('pin',19,cy,0,10,5);
    }else{
      round('joint',0,cy,0,19,10);
      round('pin',19,cy,0,11,5);
      for(const s of [-1,1]){
        box('joint',0,cy-8,s*19-3.5,18,16,7);
        box('joint',0,cy-8,s*12-4,5,16,8);
        box('joint',5,cy-8,s*15-1.2,13,16,2.4);
        round('socket',17,cy,s*19,1.5,2.8);
      }
    }
  }
  if(step>=2)for(const a of walls(rail))box('rail',step===2?62:0,a.y,a.x-25,93,a.d,a.w);
  return boxes;
}
