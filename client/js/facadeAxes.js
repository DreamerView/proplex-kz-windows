import {layout, getNode} from './construction.js';

const copy = value => JSON.parse(JSON.stringify(value));
const round = n => Math.round(n * 10) / 10;

// Work from the drawing tree, including local subdivisions, even if the last
// calculation failed. Layout normalises sizes in place, so always use a copy.
export function facadeAxes(cv) {
  const root = copy(cv.root), boxes = layout(root,cv.width,cv.height);
  const lines = new Map(), cells = [];
  for(const [path,box] of Object.entries(boxes)){
    const node = getNode(root,path);
    if(node.join) return null;
    if(!node.split){
      cells.push({...box,path,opening:node.sash==='void'});
      continue;
    }
    const dir = node.split, vertical = dir==='v';
    let pos = vertical ? box.x : box.y;
    for(const size of node.sizes.slice(0,-1)){
      pos += size;
      const key = dir+pos;
      if(!lines.has(key)) lines.set(key,{key,dir,pos,parts:[]});
      lines.get(key).parts.push(vertical ? [box.y,box.y+box.h] : [box.x,box.x+box.w]);
    }
  }
  const list = [...lines.values()].sort((a,b)=>a.dir===b.dir?a.pos-b.pos:a.dir==='v'?-1:1);
  return {root,boxes,cells,list,width:cv.width,height:cv.height};
}

function rekey(values, transform){
  const result = {};
  for(const [key,value] of Object.entries(values||{})){
    const next = transform(key);
    if(Object.hasOwn(result,next)) throw Error('На новой оси уже есть настройки. Проверьте привязки узлов.');
    result[next] = value;
  }
  return result;
}

export function moveAxis(model,key,position,design={}){
  const axis = model.list.find(x=>x.key===key);
  if(!axis) throw Error('Выберите ось.');
  const v=axis.dir==='v', dest=Number(position), origin=axis.pos;
  const total=v?model.width:model.height;
  if(!Number.isInteger(dest)||dest<=0||dest>=total) throw Error('Введите целую отметку внутри габарита в мм.');
  if(model.list.some(a=>a.dir===axis.dir && a!==axis && (a.pos-origin)*(a.pos-dest)<=0))
    throw Error('На пути есть другая ось. Сначала переместите её.');
  const root=copy(model.root);
  const map=n=>n===origin?dest:n;
  const near = [];
  for(const [path,box] of Object.entries(model.boxes)){
    const node = getNode(root,path);
    const start=v?box.x:box.y, end=start+(v?box.w:box.h);
    if(!node.split && (start===origin || end===origin)){
      const after=map(end)-map(start);
      if(after<230 && after<end-start) throw Error('Поле сузится до '+after+' мм. Оставьте от 230 мм.');
      near.push({before:end-start,after,opening:node.sash==='void'});
    }
    if(node.split!==axis.dir)continue;
    let p=start;
    node.sizes=node.sizes.map(size=>{
      const a=map(p);
      p+=size;
      return map(p)-a;
    });
  }
  const next=copy(design);
  if(next.depth)next.depth=rekey(next.depth,k=>k===key?axis.dir+dest:k);
  if(next.cross)next.cross=rekey(next.cross,k=>{
    const xy=k.split('@'), idx=v?0:1;
    if(xy.length===2 && +xy[idx]===origin)xy[idx]=String(dest);
    return xy.join('@');
  });
  const changes = [...new Set(near.map(a=>a.before+' → '+a.after))];
  return {root,design:next,changes,affected:near.length,openings:near.filter(a=>a.opening).length,
    cells:model.cells.map(c=>({...c,x:v?map(c.x):c.x,y:v?c.y:map(c.y),
      w:v?map(c.x+c.w)-map(c.x):c.w,h:v?c.h:map(c.y+c.h)-map(c.y)}))};
}

export function spliceSummary(raw,height,bars=[],splices=[]){
  const value=String(raw||'').trim();
  if(!value)return '';
  const parts=value.split(/[ ,;]+/);
  if(parts.length>40 || parts.some(p=>!/^\d{1,5}$/.test(p)||+p<1||+p>=height))
    return 'Укажите до 40 целых отметок внутри высоты от низа, в мм.';
  const levels=parts.map(Number).sort((a,b)=>a-b);
  if(new Set(levels).size!==levels.length)return 'Есть повторяющиеся отметки. Уберите дубликаты.';
  const all=[0,...levels,height];
  let text='Участки снизу вверх, мм · '+levels.concat(height).map((n,i)=>n-all[i]).join(' + ');
  const posts=bars.filter(b=>b.dir==='v');
  if(posts.length){
    const missing=levels.filter(n=>!splices.some(s=>+s.level===n));
    text+=' · Стыков '+splices.length+' · Макс. рез стойки '+round(Math.max(...posts.map(b=>b.len)))+' мм';
    if(missing.length)text+=' · Нет стыков на отметках '+missing.join(', ')+'. Проверьте узлы.';
  }
  return text;
}

// Compare distances to the actual segments, not their infinite extensions.
export function closestAxis(lines,x,y,threshold){
  let selected=null, best=threshold;
  for(const axis of lines){
    const [across,along]=axis.dir==='v'?[x,y]:[y,x];
    for(const [start,end] of axis.parts){
      const distance=Math.hypot(across-axis.pos,Math.max(start-along,0,along-end));
      if(distance<best){best=distance;selected=axis.key;}
    }
  }
  return selected;
}
