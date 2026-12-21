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
    !root.sizes?.length||root.sizes.some(w=>w<230*factor))return null;
 const plain=n=>n.split ? n.split==='h'&&Object.keys(n).every(k=>['split','children','sizes'].includes(k))&&n.children.every(plain)
    : n.sash==='fixed'&&Object.keys(n).every(k=>['sash','glass_id','glass_opts'].includes(k));
 if(!root.children.every(plain))return null;
 const out=JSON.parse(JSON.stringify(c));
 out.root.children=root.children.flatMap(n=>Array.from({length:factor},()=>JSON.parse(JSON.stringify(n))));
 out.root.sizes=root.sizes.flatMap(w=>Array.from({length:factor},(_,i)=>(Math.round(w*10*(i+1)/factor)-Math.round(w*10*i/factor))/10));
 return out;
}
