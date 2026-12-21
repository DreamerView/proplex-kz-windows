import {layout,getNode,unitAt,connectorGap} from './construction.js';
const copy=x=>JSON.parse(JSON.stringify(x));
const round=x=>Math.round(x*10)/10;
const child=(p,i)=>p?p+'.'+i:String(i);
const problem=m=>{throw Error(m)};
const varies='Поля имеют разные схемы деления. Для одинаковых пакетов совместите ряды и уберите проёмы.';
export function glassRange(g,dir){
  const values=g.cells.flatMap(c=>(c.parts||[]).map(p=>+p.glass?.[dir==='v'?'w':'h']));
  if(!values.length||values.some(x=>!(x>0)))problem('Проверьте заполнения.');
  return [Math.min(...values),Math.max(...values)];
}

// Each subtree needs n identical panes plus a fixed deduction for profiles and rebates.
// Perpendicular rows share the same span. The last pane absorbs only rounding of the total.
export function balance(cv,g,dir){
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
