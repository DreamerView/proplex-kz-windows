const categories={frame:'Основные профили',sash:'Основные профили',sash_out:'Основные профили',mullion:'Основные профили',
  bead:'Штапики',addon:'Доборы и соединители',fac_cap:'Крышки и прижимы',fac_press:'Крышки и прижимы',
  threshold:'Пороги',threshold_pvc:'Пороги',kit:'Комплектующие'};
export function profileFolder(s,k,group){
  const brand=String(s.brand||'').trim().replace(/\s+/g,' ')||'Общие';
  const system=[s.material==='alu'?'Алюминий':'ПВХ',/^(?:proplex|проплекс)$/i.test(brand)?'Proplex':brand,s.name||'Без серии'];
  if(k.startsWith('reinf_'))return ['Армирование',...system];
  return ['Профильные системы',...system,categories[k]||(group==='Профильные системы'?'Другие профили':group)];
}

const brandKey=s=>String(s||'').toLowerCase().trim().replace(/^проплекс$/,'proplex');
export function sharedSeries(systems){
  const brands=new Map();
  for(const s of systems){
    const key=brandKey(s.brand);
    if(!key)continue;
    if(!brands.has(key))brands.set(key,[]);
    brands.get(key).push(s);
  }
  return r=>{
    if(r.system_id||!r.fit_brand)return;
    const list=brands.get(brandKey(r.fit_brand))||[];
    const same=list.filter(s=>!+r.fit_depth||+s.depth_mm===+r.fit_depth);
    const match=same.length?same:list;
    if(!match.length||new Set(match.map(s=>s.material||'pvc')).size>1)return;
    return {...match[0],name:+r.fit_depth?'Общие · '+r.fit_depth+' мм':'Для всех серий'};
  };
}
