import {layout,getNode} from './construction.js';
// Общий выбор и изменение размера импостов. Координаты — мм изделия, не экранные пиксели.
export const mullionKey = m => m.key || `m:${m.path}:${m.i}`;

// Пересечение отрезка движения указателя с зоной захвата профиля (включая касание).
function intersects(a,b,r) {
  let lo=0,hi=1;
  for (const [v,d,min,max] of [[a.x,b.x-a.x,r.x,r.x+r.width],[a.y,b.y-a.y,r.y,r.y+r.height]]) {
    if (!d) { if (v<min || v>max) return false; continue; }
    let t1=(min-v)/d,t2=(max-v)/d;
    if(t1>t2) [t1,t2]=[t2,t1];
    lo=Math.max(lo,t1);hi=Math.min(hi,t2);
    if(lo>hi)return false;
  }
  return true;
}
export function sweepMullions(bars,dir,a,b,rect,keys=[]) {
  const out=new Set(keys);
  for(const m of bars) {
    const im=String(m.key||'').startsWith('im:');
    if(m.dir!==dir || (!im && (m.path===undefined || m.inner)))continue;
    if(intersects(a,b,rect(m)))out.add(mullionKey(m));
  }
  return [...out];
}
// Длина секции меняется через одну границу; если обе входят в группу, расстояние между ними сохраняется.
export function groupDimMove(bars,selected,e) {
  if(e.total || e.inner || e.d?.frame || e.d?.addon || e.d?.ro || e.d?.more)return null;
  const dir=e.axis==='x'?'v':'h';
  const group=bars.filter(m=>m.path!==undefined && m.dir===dir && selected.includes(mullionKey(m)));
  if(group.length<2)return null;
  const at=(m)=>Math.round(dir==='v'?m.x1:m.y1);
  const left=group.some(m=>at(m)===Math.round(e.a));
  const right=group.some(m=>at(m)===Math.round(e.b));
  if(!left&&!right)return null;
  if(left&&right)return {error:'Обе границы размера выбраны. Для изменения расстояния между ними снимите выделение с одной границы.'};
  const delta=Math.round(e.value-(e.b-e.a))*(right?1:-1);
  return {dir,delta};
}

// Планируем на копии дерева. Исходное изделие не меняем, пока все размеры не проверены.
export function planMullionMoves(root,W,H,list) {
      const fail = (message='Часть конструкции не может быть меньше 150 мм — импосты не сдвинуты') => ({error:message});
      const copy=JSON.parse(JSON.stringify(root)), before=layout(copy,W,H), groups=new Map();
      const edge=(rects,m)=>{
        const path=m.path===''?String(m.i):m.path+'.'+m.i,r=rects[path];
        return r ? m.dir==='v'?r.x+r.w:r.y+r.h : NaN;
      };
      const seen=new Set();
      for(const [x,d] of list){
        const key=mullionKey(x.m);
        if(seen.has(key))return fail('Импост уже входит в группу');
        seen.add(key);
        if(!Number.isInteger(d))return fail('Введите целое смещение в мм');
        const target=edge(before,x.m)+d;
        if(!Number.isFinite(target))return fail('Не удалось определить ось импоста');
        const group=groups.get(x.m.path)||[];
        group.push({m:x.m,target});groups.set(x.m.path,group);
      }
      const changed=[];
      for(const [path,group] of [...groups].sort(([a],[b])=>a.length-b.length)){
        const rects=layout(copy,W,H),node=getNode(copy,path);
        if(!node?.split||node.join||!Array.isArray(node.sizes))return fail('Этот узел нельзя перемещать как импост');
        const sizes=node.children.map((_,i)=>{
          const rr=rects[path===''?String(i):path+'.'+i];
          return node.split==='v'?rr.w:rr.h;
        });
        for(const {m,target} of group){
          if(m.dir!==node.split||m.i<0||m.i>=sizes.length-1)return fail('Выбранные импосты изменились. Выберите их повторно.');
          const delta=target-edge(rects,m);
          sizes[m.i]+=delta;sizes[m.i+1]-=delta;
        }
        if(sizes.some(v=>!Number.isFinite(v)||v<150))return fail();
        node.sizes=sizes;changed.push([path,sizes]);
      }
      const after=layout(copy,W,H);
      for(const group of groups.values())for(const {m,target} of group){
        if(!Number.isFinite(edge(after,m))||Math.abs(edge(after,m)-target)>.5)return fail('Нельзя сохранить общий сдвиг этих импостов. Измените группу.');
      }
      for(const [path,r] of Object.entries(after)){
        const old=before[path];
        if(old && ((old.w>=150&&r.w<150)||(old.h>=150&&r.h<150)))return fail();
      }
      return {changes:changed};
}
