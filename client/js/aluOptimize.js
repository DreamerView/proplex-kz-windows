// Trial configurations only. Recalculate each with the same catalogue and markup.
export function reinforce(c,r,choose=a=>a.options.find(o=>!o.analog)){
 const out=JSON.parse(JSON.stringify(c)), changes=[],seen=new Set();
 if(out.root.join)return null;
 out.extras??={};
 for(const a of Object.values(r.facade_choices||{})){
  if(seen.has(a.group)||a.system!==r.alu_review?.code)continue;
  const next=choose(a);
  if(!next||!a.options.some(o=>o.sku===next.sku))continue;
  if(a.system==='GF50-STD')out.extras['gf50_'+a.role]=next.sku;
  else if(a.system.startsWith('AH-MQMK50-')&&next.depth){
    const old=out.extras.facade_design;
    if(old?.system&&old.system!==a.system)continue;
    out.extras.facade_design={...old,system:a.system,depth:{...old?.depth,[a.group]:next.setting}};
  }else continue;
  seen.add(a.group);
  changes.push([a.from,next.sku,next.dims,next.analog?'ориентир':''].filter(Boolean).join(' → '));
 }
 return changes.length?{out,changes}:null;
}
export function singleCut(c,r){
 const out=JSON.parse(JSON.stringify(c));
 out.cut_pairs??={};
 for(const cut of r.cuts)if(cut.article_id&&cut.pieces>1)out.cut_pairs[cut.article_id]=1;
 return out;
}

// Repetition is safe only on a simple, uncustomized grid of fixed lights.
export function extraPosts(c,r,factor=2){
 const root=c.root, design=c.extras?.facade_design;
 if(r.geometry?.kind!=='facade'||root.split!=='v'||c.shape||root.join||
    Object.keys(root).some(k=>!['split','children','sizes'].includes(k))||
    Object.keys(design?.depth||{}).length||Object.keys(design?.cross||{}).length||
    root.children.length*factor>64||r.geometry.cells.length*factor>144||
    (root.sizes?.length&&root.sizes.length!==root.children.length)||root.sizes?.some(w=>w<230*factor)||(!root.sizes?.length&&c.width/root.children.length<230*factor))return null;
 const plain=n=>n.split ? n.split==='h'&&Object.keys(n).every(k=>['split','children','sizes'].includes(k))&&n.children.every(plain)
    : n.sash==='fixed'&&Object.keys(n).every(k=>['sash','glass_id','glass_opts'].includes(k));
 if(!root.children.every(plain))return null;
 const out=JSON.parse(JSON.stringify(c));
 out.root.children=root.children.flatMap(n=>Array.from({length:factor},()=>JSON.parse(JSON.stringify(n))));
 out.root.sizes=(root.sizes||[]).flatMap(w=>Array.from({length:factor},(_,i)=>(Math.round(w*10*(i+1)/factor)-Math.round(w*10*i/factor))/10));
 return out;
}

export function gfPosts(c,r){
 if(r.alu_review?.code!=='GF50-STD'||c.root.join||c.extras?.facade_design?.depth&&Object.keys(c.extras.facade_design.depth).length)return [];
 const posts=[...new Set((r.geometry.facade_bars||[]).filter(b=>b.dir==='v').map(b=>b.sku))];
 const order=[1004,1005,1006,1007,1008,1009,1011,1013,1014,1016,1017].map(n=>'GF50.'+n+'.XX');
 const i=order.indexOf(posts[0]);
 if(posts.length!==1||i<0)return [];
 return [i-1,i+1].filter(j=>order[j]).map(j=>{
  const out=JSON.parse(JSON.stringify(c));out.extras??={};out.extras.gf50_frame=order[j];
  return [j<i?'Стойка меньшей глубины':'Стойка большей глубины',out,posts[0]+' → '+order[j],'profiles'];
 });
}

// Only ordinary rectangular grids. Preserve opening count, warn when light widths change.
export function layoutTrials(c,r){
 const a=r.alu_review;
 if(!a?.failed||c.shape||!c.root||c.item||r.geometry.kind==='facade')return [];
 const copy=x=>JSON.parse(JSON.stringify(x));
 const fixed=x=>x.sash==='fixed'&&Object.keys(x).every(k=>['sash','glass_id'].includes(k));
 const simple=x=>!!x.split&&Object.keys(x).every(k=>['split','sizes','children'].includes(k));
 const trials=[];
 function push(root,title,detail){const out=copy(c);out.root=root;trials.push([title,out,detail,'grid'])}
 const n=c.root;
 if(simple(n)&&n.split==='h'&&n.children.length===2&&fixed(n.children[0])){
  const [top,low]=n.children;
  if(simple(low)&&low.split==='v'&&low.children.length===3&&fixed(low.children[0])&&fixed(low.children[2])&&low.children[1].shtulp){
   const root=copy(low);
   root.children=root.children.map(x=>({split:'h',sizes:copy(n.sizes||[]),children:[copy(top),x]}));
   push(root,'Стойки до верха','Верхняя фрамуга делится на три поля. Проверьте стыки, проход и порог.');
  }
 }
 const idx=n.join?n.children.findIndex(x=>x.split==='v'):-1;
 const grid=idx>=0?n.children[idx]:n;
 const safeColumn=x=>simple(x)&&x.split==='h'&&x.children.length===2&&x.children.every(fixed);
 if(!simple(grid)||grid.split!=='v'||grid.children.length!==3||
    !safeColumn(grid.children[0])||!safeColumn(grid.children[2]))return trials;
 const mid=grid.children[1];
 if(!safeColumn(mid)&&!(simple(mid)&&mid.split==='h'&&mid.children.length===2&&fixed(mid.children[0])&&
   /^tilt_turn_[rl]$/.test(mid.children[1].sash)&&Object.keys(mid.children[1]).every(k=>['sash','glass_id'].includes(k))))return trials;
 const w=idx>=0?n.sizes?.[idx]:c.width;
 for(const count of (safeColumn(mid)?[5,7]:[7,9])){
  if(!w||w/count<310)continue;
  const root=copy(n),g=idx>=0?root.children[idx]:root;
  const midWidth=safeColumn(mid)?w/count:540;
  const side=(w-midWidth)/(count-1);
  g.sizes=Array.from({length:count},(_,i)=>Math.round((i===(count-1)/2?midWidth:side)*10)/10);
  g.children=Array.from({length:count},(_,i)=>copy(grid.children[i===(count-1)/2?1:i<count/2?0:2]));
  push(root,'Переразбивка · '+count+' колонок','Изменятся ширина полей и стеклопакеты.'+(safeColumn(mid)?'':' Ширина центрального поля около 540 мм. Сверьте размеры створки и фурнитуру.'));
 }
 return trials;
}
