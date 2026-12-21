import {layout,getNode} from './construction.js';

// Через две соседние глухие ячейки проводим одну поперечину.
// Координаты — от левого верхнего угла, как в facade_design.cross.
export function crossPlan(c,bar,x,y,cells,nodes){
  if(!bar || !c?.root || c.root.join)return null;
  const vertical=bar.dir==='v', axis=+bar.axis;
  const dir=vertical?'h':'v';
  const point=vertical?y:x;
  const hit=nodes.find(n=>Math.abs((vertical?n.x:n.y)-axis)<.1 && Math.abs((vertical?n.y:n.x)-point)<=25);
  if(hit){
    if(hit.x<=0||hit.y<=0||hit.x>=c.width||hit.y>=c.height)return null;
    return {id:hit.id,dir,through:hit.through,at:vertical?hit.y:hit.x};
  }
  const at=Math.round(point/10)*10;
  const bounds=layout(JSON.parse(JSON.stringify(c.root)),c.width,c.height);
  const fields=[];
  for(const {path} of cells){
    const r=bounds[path];
    if(!r)continue;
    const start=vertical?r.y:r.x, span=vertical?r.h:r.w;
    const edge=vertical?r.x:r.y, end=edge+(vertical?r.w:r.h);
    if(at<=start || at>=start+span || Math.min(Math.abs(edge-axis),Math.abs(end-axis))>.05)continue;
    const first=at-start;
    const node=getNode(c.root,path);
    if(first<230 || span-first<230 || node?.sash!=='fixed' || node.split || node.inner)return null;
    fields.push({path,sizes:[first,span-first],side:Math.abs(edge-axis)<.05});
  }
  if(fields.length!==2 || fields[0].side===fields[1].side || cells.length+2>144)return null;
  return {id:vertical?axis+'@'+at:at+'@'+axis,at,dir,fields};
}

export function insertCross(root,plan){
  const copy=JSON.parse(JSON.stringify(root));
  for(const f of plan.fields){
    const n=getNode(copy,f.path);
    if(!n || n.sash!=='fixed' || n.split)throw Error('Поле изменилось. Выберите профиль снова.');
    const children=[{...n},JSON.parse(JSON.stringify(n))];
    for(const key of Object.keys(n))delete n[key];
    Object.assign(n,{split:plan.dir,sizes:[...f.sizes],children});
  }
  return copy;
}
