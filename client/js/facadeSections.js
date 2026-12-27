// GF50, листы 3-3…3-16. Полный габарит с выступом, мм.
// Стенки и пазы упрощены по сечениям из catalogSections. Только для показа.
const posts={1004:82,1005:102,1006:122,1007:137,1008:147,1009:157,1011:172,1013:187,1014:202,1016:212,1017:227};
const rails=[24,36,56,81,101,121,136,146,156,156,171,171,186,201,201,211,226];

export function profileSpec(code,key,sku,dimensions=[]){
  if(code!=='GF50-STD')return null;
  const match=/^GF50\.(\d{4})\.XX$/.exec(sku);
  if(!match)return null;
  const n=Number(match[1]), depth=key==='post'?posts[n]:key==='rail'?rails[n-2001]:null;
  if(!depth)return null;
  for(const dims of dimensions){
    if(!dims)continue;
    const values=String(dims).split(/[xх×]/i).map(v=>Number(v.trim().replace(',','.')));
    if(values.length!==2||values[0]!==50||values[1]!==depth)return null;
  }
  return {sku,key,width:50,depth,nose:key==='post'?16:11,open:n===2001};
}

// Поперечник в плоскости XY. Y=0 — концы усиков со стороны заполнения.
// Детали соединителя, показанные внутри профиля в каталоге, не экструдируются.
export function walls({key,depth,nose,open}){
  const out=[];
  const strip=(x,y,w,d)=>out.push({x,y,w,d});
  const pair=(x,y,w,d)=>{strip(x,y,w,d);strip(50-x-w,y,w,d)};
  if(key==='post'){
    pair(20,0,2,22);
    strip(22,14,6,2);
    pair(8,22,14,2);
    pair(8,16,2,6);
    pair(0,16,8,2);
    pair(0,18,2,depth-20);
    pair(2,19,5,2);
    pair(6,19,1,3);
    strip(0,depth-2,50,2);
  }else{
    pair(20,0,2.5,nose);
    strip(0,nose,50,2);
    pair(0,nose-3,1.5,3);
    pair(8,nose-3,1.5,3);
    pair(7,nose-4,3.5,1);
    if(!open)pair(0,nose+2,2,depth-nose-4);
    else pair(0,nose+2,2,depth-nose-2);
    if(!open)strip(0,depth-2,50,2);
  }
  return out;
}

export function profileSegment(spec,length=100){
  return walls(spec).map(q=>({...q,key:spec.key,z:0,h:length}));
}

// Подсветка рассчитанных отрезков. Размеры прямоугольников не заменяют длины реза.
export function placement(bars,key,sku){
  const dir=key==='post'?'v':key==='rail'?'h':'';
  if(!dir||!sku||!bars?.length)return null;
  const rows=[];
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity,count=0;
  for(const b of bars){
    const {x,y,w,h}=b;
    if(![x,y,w,h].every(Number.isFinite)||w<=0||h<=0)return null;
    const selected=b.sku===sku&&b.dir===dir;
    if(selected)count++;
    rows.push({x,y,w,h,selected});
    x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x+w);y1=Math.max(y1,y+h);
  }
  if(!count)return null;
  const pad=Math.max(x1-x0,y1-y0)*.035;
  return {rows:rows.sort((a,b)=>Number(a.selected)-Number(b.selected)),count,
    viewBox:[x0-pad,y0-pad,x1-x0+pad*2,y1-y0+pad*2].join(' ')};
}
