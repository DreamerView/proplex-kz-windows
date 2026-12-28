// Presentation only. Read returned amounts, never add an installation fee or a markup.
export function mountSummary(result) {
  const groups = new Set((result?.bom || []).filter(r => r.section === 'install' && +r.qty > 0).map(r => r.group));
  const slopes = groups.delete('Откосы');
  const names = { 'Работа: монтаж':'работа', 'Монтаж: материалы':'материалы', 'Монтаж: услуги':'услуги' };
  const included = [...groups].map(g => names[g] || g);
  return {
    label: slopes ? (groups.size ? 'Монтаж и откосы' : 'Откосы') : 'Монтаж',
    detail: [...included, ...(slopes ? ['откосы'] : [])].join(', ')
  };
}

export function incompleteReason(result) {
  if (!result) return '';
  if (result.no_price?.length) return 'Есть позиции без цены';
  const part = result.bom?.find(b => +b.qty > 0 && (b.pending_pick || b.no_art || b.no_price));
  if (part) return 'Проверить состав · ' + (part.sku || part.name || part.group);
  const missing = /нет (?:детал(?:и|ей)|ножниц|верхней петли|среднего запора)|неполный комплект|не подобран основной запор|деталь не посчитана/i;
  return result.warnings?.find(w => missing.test(w)) || result.issues?.find(i => missing.test(i.text))?.text || '';
}

// Keep one visible entry for each system/axis. Do not suggest systems outside the active material.
export function profileSections(rows,query,pins=[],recent=[],current='') {
  const words=query.toLowerCase().trim().split(/\s+/);
  const priority=new Map([['Выбрано',[current]],['Закреплённые',pins],['Недавно выбраны',recent]]);
  const groups=new Map(), seen=new Set();
  function add(title,r){
    if(!r || seen.has(r.value))return;
    seen.add(r.value);
    if(!groups.has(title))groups.set(title,[]);
    groups.get(title).push(r);
  }
  const matches=new Map(rows.filter(r=>words.every(w=>[r.group,r.short,r.label,r.code].join(' ').toLowerCase().includes(w))).map(r=>[r.value,r]));
  for(const [name,keys] of priority)for(const key of keys)add(name,matches.get(key));
  for(const row of matches.values())add(row.group,row);
  return Array.from(groups,([title,rows])=>({title,rows}));
}

// The kit editor's existing presence check. No dimensional limits or substitutions here.
export function missingSlots(opening,catalog=[],picked=[]) {
  const need=opening==='door_passive'?[]:['drive',...(opening==='tilt_turn'?['scissors']:[])];
  return need.filter(slot=>catalog.some(r=>r.slot===slot) && !picked.some(r=>r.slot===slot));
}
export function kitNotice(result,available) {
  for(const cell of result?.geometry?.cells || []){
    const kit=cell.hw_kit;
    if(!kit?.items?.length || !cell.sash || cell.no_hw || cell.passive || !/^tilt_turn(?:_[lr])?$/.test(cell.type))continue;
    const missing=missingSlots('tilt_turn',available[kit.hardware_id]||[],kit.items);
    if(missing.length)return 'Створка '+cell.sash.n+' · неполный комплект фурнитуры · '+missing.map(k=>k==='drive'?'привод':'ножницы').join(', ');
  }
  return '';
}
