const categories={frame:'Основные профили',sash:'Основные профили',sash_out:'Основные профили',mullion:'Основные профили',
  bead:'Штапики',addon:'Доборы и соединители',fac_cap:'Крышки и прижимы',fac_press:'Крышки и прижимы',
  threshold:'Пороги',threshold_pvc:'Пороги',kit:'Комплектующие'};
export function profileFolder(s,k,group){
  const brand=String(s.brand||'').trim().replace(/\s+/g,' ')||'Общие';
  const system=[s.material==='alu'?'Алюминий':'ПВХ',/^(?:proplex|проплекс)$/i.test(brand)?'Proplex':brand,s.name||'Без серии'];
  if(k.startsWith('reinf_'))return ['Армирование',...system];
  return ['Профильные системы',...system,categories[k]||(group==='Профильные системы'?'Другие профили':group)];
}
