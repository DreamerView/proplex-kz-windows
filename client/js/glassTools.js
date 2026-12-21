import {layout,getNode,unitAt,connectorGap,isDoor} from './construction.js';
const copy=x=>JSON.parse(JSON.stringify(x));
const round=x=>Math.round(x*10)/10;
const child=(p,i)=>p?p+'.'+i:String(i);
const problem=m=>{throw Error(m)};
const varies='Поля имеют разные схемы деления. Для одинаковых пакетов совместите ряды и уберите проёмы.';
// A rectangle is defined by two cells, in construction coordinates (also in exterior view).
export function paneRectangle(g,first,last){
  const cells=g.cells, a=cells.find(c=>c.path===first), b=cells.find(c=>c.path===last);
  if(!a||!b)problem('Выберите два угловых стеклопакета.');
  const centre=(c,k,d)=>Number(c[k])+Number(c[d])/2;
  const end=(c,k,d)=>Number(c[k])+Number(c[d]);
  const inside=(c,k,d)=>centre(c,k,d)>=Math.min(a[k],b[k])&&centre(c,k,d)<=Math.max(end(a,k,d),end(b,k,d));
  const paths=cells.filter(c=>inside(c,'x','w')&&inside(c,'y','h')).map(c=>c.path);
  if(paths.length<2)problem('Выберите другой угол области.');
  return paths;
}

function scopedCells(g,paths){
  if(!paths)return g.cells;
  const keys=new Set(paths), cells=g.cells.filter(c=>keys.has(c.path));
  if(keys.size<2||cells.length!==keys.size)problem('Заново выделите не менее двух полей.');
  if(cells.some(c=>c.void||c.parts?.length!==1||!c.parts[0].glass||c.parts[0].glass.kind==='panel'||/^door|^void/.test(c.type)))
    problem('Выделите только стеклопакеты, без дверей, панелей и проёмов.');
  return cells;
}

// Check the actual server geometry before committing either tool, including both passes.
export function verifyPaneScope(before,after,paths,dir){
  if(!paths)return;
  const chosen=new Set(paths), next=new Map(after.cells.map(c=>[c.path,c]));
  scopedCells(after,paths);
  const same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
  const rect=['x','y','w','h'];
  for(const c of before.cells){
    const d=next.get(c.path);
    const keys=!chosen.has(c.path)?rect:dir==='v'?['y','h']:dir==='h'?['x','w']:[];
    if(!d||!same(c,d,[...keys,'type','void'])||c.parts?.length!==d.parts?.length||
       c.parts?.some((p,i)=>!same(p.glass,d.parts[i].glass,[...keys,'id','kind'])||!same(p.rect,d.parts[i].rect,keys)))
      problem('Изменились соседние поля или заполнения. Сдвиг отменён.');
  }
}

// Boundaries carry displacements. Each chosen pane requires right - left = target - glass.
// A continuous bar has ONE displacement, even if it borders several independent rows.
function balanceArea(cv,g,dir,paths){
  const selected=new Set(paths),dim=dir==='v'?'w':'h', pos=dir==='v'?'x':'y';
  const [lo,hi]=glassRange(g,dir,paths);
  const out=copy(cv), boxes=layout(copy(cv.root),cv.width,cv.height);
  const cells=new Map(g.cells.map(c=>[c.path,c]));
  const fixed={lock:true}, edges=[], splits=[], bars=[];
  const conflict='Общий импост затрагивает соседние поля. Выделите целые ряды или колонки до границы проёма.';
  function visit(node,path,left,right){
    const box=boxes[path];
    if(!node.split){
      if(!selected.has(path)){left.lock=right.lock=true;return}
      if(/^(door|void)/.test(node.sash)||node.balcony)problem('Исключите дверь из области.');
      const p=cells.get(path).parts[0],glass=+p.glass[dim],raw=p.rect?.[dim];
      edges.push({left,right,len:g.kind==='facade'&&Math.abs(raw-glass)<1?+raw:glass});
      return;
    }
    if(node.split!==dir){
      node.children.forEach((n,i)=>visit(n,child(path,i),left,right));
      return;
    }
    const bounds=[left];
    node.children.forEach((n,i)=>{
      const end=i===node.children.length-1?right:{lock:!!(node.join||node.shtulp)};
      if(end!==right)bars.push({end,at:round(boxes[child(path,i)][pos]+boxes[child(path,i)][dim]),box});
      visit(n,child(path,i),bounds[i],end);
      bounds.push(end);
    });
    splits.push({node,path,bounds});
  }
  visit(out.root,'',fixed,fixed);
  if(edges.length!==selected.size)problem('Выделение устарело. Повторите выбор.');
  if(lo===hi)return {out,changes:0};
  // In tree order the left edge is already known. Follow a complete run to a locked edge.
  let target;
  for(const {left,right,len} of edges){
    const n=(left.n||0)+1,total=(left.total||0)+len;
    if(right.lock){target=total/n;break}
    right.n=n;right.total=total;
  }
  if(!(target>0))problem(conflict);
  for(const {left,right,len} of edges){
    const delta=(left.delta||0)+target-len;
    if(right.lock||right.delta!=null){
      if(Math.abs(delta-(right.delta||0))>1.001)problem(conflict);
    }else right.delta=delta;
  }
  let changes=0;
  for(const {node,path,bounds} of splits){
    if(!bounds.some(b=>Math.abs(b.delta||0)>.049))continue;
    if(node.join||node.shtulp)problem(conflict);
    node.sizes=node.children.map((_,i)=>{
      const size=boxes[child(path,i)][dim];
      const next=round(size+round(bounds[i+1].delta||0)-round(bounds[i].delta||0));
      if(next!==round(size)){if(next<150)problem('После сдвига поле меньше 150 мм.');changes++}
      return next;
    });
  }
  const updated=layout(copy(out.root),out.width,out.height);
  for(const c of g.cells)if(!selected.has(c.path)&&['x','y','w','h'].some(k=>Math.abs(boxes[c.path][k]-updated[c.path][k])>.001))problem(conflict);
  const design=out.extras?.facade_design;
  if(design&&changes){
    const across=dir==='v'?'y':'x',size=dir==='v'?'h':'w';
    for(const kind of ['depth','cross']){
      if(!design[kind])continue;
      const next={};
      for(const [key,value] of Object.entries(design[kind])){
        const xy=key.split('@'),i=dir==='v'?0:1;
        const at=kind==='depth'?(key.startsWith(dir)?+key.slice(1):NaN):+xy[i];
        const loc=+xy[1-i];
        const hits=bars.filter(b=>b.at===at&&(kind==='depth'||(loc>=b.box[across]&&loc<=b.box[across]+b.box[size])));
        const destinations=new Set(hits.map(b=>round(at+(b.end.delta||0))));
        if(!hits.length){if(Object.hasOwn(next,key))problem(conflict);next[key]=value;continue}
        for(const dest of destinations){
          xy[i]=dest;
          const name=dest===at?key:kind==='depth'?dir+dest:xy.join('@');
          if(Object.hasOwn(next,name)||dest!==at&&bars.some(b=>b.at===dest&&!round(b.end.delta||0)))problem('Совпали настройки осей. Проверьте узлы.');
          next[name]=value;
        }
      }
      design[kind]=next;
    }
  }
  return {out,changes};
}

export function glassRange(g,dir,paths=null){
  const values=scopedCells(g,paths).flatMap(c=>(c.parts||[]).map(p=>+p.glass?.[dir==='v'?'w':'h']));
  if(!values.length||values.some(x=>!(x>0)))problem('Проверьте заполнения.');
  return [Math.min(...values),Math.max(...values)];
}

// Each subtree needs n identical panes plus a fixed deduction for profiles and rebates.
// Perpendicular rows share the same span. The last pane absorbs only rounding of the total.
export function balance(cv,g,dir,paths=null){
  if(paths)return balanceArea(cv,g,dir,paths);
  if(g.cells.some(c=>c.void||/^(door|void)/.test(c.type)||isDoor(getNode(cv.root,c.path)?.sash)))problem('Есть дверь или проём. Нажмите «Область» и выберите два угла остекления.');
  const out=copy(cv), boxes=layout(out.root,out.width,out.height),cells=new Map(g.cells.map(c=>[c.path,c]));
  const dim=dir==='v'?'w':'h', pos=dir==='v'?'x':'y', moved=new Map();
  let changes=0;
  function read(node,path){
    const box=boxes[path];
    if(!node.split){
      const cell=cells.get(path),p=cell?.parts?.[0];
      if(!p||cell.void||cell.parts.length!==1||p.glass?.kind==='panel'||!(p.glass?.[dim]>0))problem('Выберите конструкцию с одним стеклопакетом в каждом поле, без проёмов и панелей.');
      // Facade machining uses the clear aperture before rounding glass down to mm.
      const raw=p.rect?.[dim], measured=p.glass[dim];
      const pane=g.kind==='facade' && Math.abs(raw-measured)<1 ? raw : measured;
      return {n:1,d:round(box[dim]-pane),put(span){
        if(span<150 && span<box[dim])problem('Получается слишком узкое поле.');
      }};
    }
    if(node.shtulp)problem('Штульп нельзя смещать как импост.');
    const gaps=node.children.map((_,i)=>node.join && i<node.children.length-1?Number(node.gaps?.[i]??0):0);
    if(node.join && node.split===dir){
      const links=(g.connectors||[]).filter(j=>j.path===path);
      if(gaps.some(a=>!Number.isFinite(a)||a<0)||!gaps.slice(0,-1).every((gap,i)=>links.some(j=>j.i===i && j.dir===dir &&
        ['strip','h','plate','bridge'].includes(j.kind) && !+j.axis && !+j.angle && Math.abs((dir==='v'?j.w:j.h)-gap)<0.1)))
        problem('По этой оси можно перемещать только прямые стыки с известным зазором.');
    }
    if(node.join && node.split!==dir && node.children.some((_,i)=>node.perp?.[i]?.s>0))problem('У рам разная высота или ширина. Сначала проверьте отступы блоков.');
    const parts=node.children.map((ch,i)=>read(ch,child(path,i)));
    if(node.split!==dir){
      const first=parts[0];
      if(parts.some(p=>p.n!==first.n||Math.abs(p.d-first.d)>first.n))problem(varies);
      return {n:first.n,d:first.d,put(span,start){for(const p of parts)p.put(span,start)}};
    }
    const n=parts.reduce((s,p)=>s+p.n,0),d=parts.reduce((s,p)=>s+p.d,0)+gaps.reduce((s,a)=>s+a,0);
    return {n,d,put(span,start){
      const target=(span-d)/n;
      let old=box[pos],newPos=start,sum=0;
      const sizes=parts.map((p,i)=>{
        sum+=p.n*target+p.d;
        const end=i===parts.length-1?start+span:round(start+sum);
        const size=round(end-newPos);
        if(node.join && size<300)problem('После сдвига соединителя рама будет меньше 300 мм.');
        if(size<150)problem('После выравнивания часть рамы меньше 150 мм.');
        p.put(size,newPos);
        old=round(old+node.sizes[i]+gaps[i]);
        newPos=round(end+gaps[i]);
        sum+=gaps[i];
        if(i<parts.length-1 && g.kind==='facade'){
          if(moved.has(old)&&moved.get(old)!==end)problem('Общая ось расходится по рядам. Проверьте раскладку.');
          moved.set(old,end);
        }
        if(size!==node.sizes[i])changes++;
        return size;
      });
      node.sizes=sizes;
    }};
  }
  const [min,max]=glassRange(g,dir);
  if(min===max)return {out,changes:0};
  read(out.root,'').put(boxes[''][dim],0);
  const design=out.extras?.facade_design;
  if(design && moved.size){
    for(const k of ['depth','cross']){
      const next={};
      for(const [key,value] of Object.entries(design[k]||{})){
        const xy=key.split('@'),i=dir==='v'?0:1;
        let dest=key;
        if(k==='depth'&&key.startsWith(dir)&&key.length>1&&moved.has(+key.slice(1)))dest=dir+moved.get(+key.slice(1));
        if(k==='cross'&&xy.length===2&&moved.has(+xy[i])){xy[i]=moved.get(+xy[i]);dest=xy.join('@')}
        if(Object.hasOwn(next,dest))problem('Совпали настройки осей. Проверьте узлы.');
        next[dest]=value;
      }
      if(design[k])design[k]=next;
    }
  }
  return {out,changes};
}

export function edgeAt(cv,point){
  const {root,width,height}=copy(cv),path=unitAt(root,width,height,point.x,point.y);
  if(path==null)problem('Выберите сторону рамы рядом со стыком.');
  const b=layout(root,width,height)[path],x=point.x-b.x,y=point.y-b.y;
  const dir=Math.min(y,b.h-y)/b.h<=Math.min(x,b.w-x)/b.w?'v':'h';
  return {path,dir,at:Math.round(dir==='v'?x:y),box:b};
}

export function straight(list){
  const order=['strip','h','plate','bridge'];
  return list.filter(a=>order.includes(a.conn_kind)&&!+a.conn_axis&&a.active!==0)
    .sort((a,b)=>Number(a.sku?.startsWith('EST-JOIN-'))-Number(b.sku?.startsWith('EST-JOIN-'))||order.indexOf(a.conn_kind)-order.indexOf(b.conn_kind));
}

export function cutFrame(cv,catalog,path,dir,at,article){
  if(!article)problem('В справочнике нет прямого соединителя для этой серии.');
  const out=copy(cv),boxes=layout(out.root,out.width,out.height),box=boxes[path];
  const base=getNode(out.root,path),span=dir==='v'?box.w:box.h;
  if(!base||base.join||base.system_id&&+base.system_id!==+out.system_id)problem('Выберите раму основной серии.');
  const cn={article_id:article.id},gap=connectorGap(catalog,cn);
  if(!Number.isFinite(at)||!(gap>=0)||at<300+gap/2||span-at<300+gap/2)problem('Оставьте не менее 300 мм на каждый контур с учётом соединителя.');
  const left=round(at-gap/2),right=round(span-gap-left);
  function divide(node,offset,len){
    if(node.shtulp||node.join||node.balcony||node.addons?.length||node.sill)problem('Уберите штульп, добор или индивидуальную привязку блока перед делением.');
    if(!node.split){
      if((node.sash||'fixed')!=='fixed'||node.inner)problem('Рез пересекает створку или проём. Выберите ось между полями.');
      return [copy(node),copy(node)];
    }
    if(node.split!==dir){
      const pairs=node.children.map(n=>divide(n,offset,len));
      return [0,1].map(i=>({...node,children:pairs.map(p=>p[i])}));
    }
    const ends=[0];for(const size of node.sizes)ends.push(round(ends.at(-1)+size));
    const k=ends.findIndex(x=>Math.abs(x-offset)<0.05);
    const j=k<0?ends.findIndex(x=>x>offset)-1:k;
    if(j<0||j>=node.children.length||k===0)problem('Выберите точку внутри контура.');
    const pair=k<0?divide(node.children[j],offset-ends[j],node.sizes[j]):null;
    function side(start,end,a,b,replace){
      const children=node.children.slice(start,end),sizes=node.sizes.slice(start,end);
      if(replace)children[replace===pair[0]?children.length-1:0]=replace;
      sizes[0]=round(ends[start+1]-a);
      sizes[sizes.length-1]=round(b-Math.max(a,ends[end-1]));
      if(sizes.some(x=>x<150))problem('Рез слишком близко к импосту. Выберите его ось.');
      const obj=children.length===1?{...children[0]}:{...node,children,sizes};
      for(const key of ['frame_art','system_id','glass_id'])if(node[key]!=null && obj[key]==null)obj[key]=node[key];
      for(const key of ['m_arts','pilasters','mullions','m_types','m_conn']){
        if(!node[key]||children.length===1)continue;
        const slots=Object.entries(node[key]).filter(([i])=>+i>=start&&+i<end-1);
        obj[key]=Array.isArray(node[key])?node[key].slice(start,end-1):Object.fromEntries(slots.map(([i,v])=>[+i-start,v]));
      }
      return obj;
    }
    return [side(0,k<0?j+1:j,0,offset-gap/2,pair?.[0]),side(j,node.children.length,offset+gap/2,len,pair?.[1])];
  }
  const children=divide(base,at,span);
  const join={split:dir,join:true,children,sizes:[left,right],gaps:[gap],connectors:[cn]};
  if(path==='')out.root=join;
  else{
    const keys=path.split('.'),idx=+keys.pop();
    getNode(out.root,keys.join('.')).children[idx]=join;
  }
  return {out,left,right,gap,key:'j:'+path+':0'};
}
