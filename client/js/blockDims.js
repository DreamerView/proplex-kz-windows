// Отдельные высотные цепочки двух крайних рам. Все координаты в мм изделия.
export function sideFrames(g,tree,outside){
  if(!tree?.join || tree.split!=='v' || tree.children.some(c=>c.join) ||
     g.frames?.length!==tree.children.length || g.mullions?.some(m=>m.dir==='h')) return null;
  const frames=[...g.frames].sort((a,b)=>a.x-b.x);
  if(outside)frames.reverse();
  function side(f,left){
    const a=Math.round(f.y),b=Math.round(f.y+f.h),H=g.height;
    const name=(left?'Левый':'Правый')+' блок · '+(tree.children[+f.path]?.balcony?'дверь':'рама');
    const row=(start,end,kind,title)=>({a:start,b:end,frame:f,kind,title:name+' · '+title,ro:false});
    return [...(a>0?[row(0,a,'top','отступ сверху')]:[]),
      row(a,b,'height','высота рамы'),
      ...(b<H?[row(b,H,'bottom','отступ снизу до габарита')]:[])];
  }
  return {left:side(frames[0],true),right:side(frames.at(-1),false)};
}
export function resizeSide(d,value,H){
  const f=d.frame;
  const top=d.kind==='top';
  const h=d.kind==='height'?value:top?f.y+f.h-value:H-f.y-value;
  if(h<300 || h>(top?f.y+f.h:H-f.y))return null;
  return {path:f.path,side:top?'top':'bottom',h:Math.round(h)};
}
